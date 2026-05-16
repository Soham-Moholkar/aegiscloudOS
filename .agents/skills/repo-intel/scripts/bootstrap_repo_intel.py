#!/usr/bin/env python
from __future__ import annotations

import ast
import json
import os
import posixpath
import re
import subprocess
from collections import defaultdict
from copy import deepcopy
from datetime import datetime, timezone
from pathlib import Path, PurePosixPath
from typing import Any


REPO_ROOT = Path(__file__).resolve().parents[4]
INTEL_DIR = REPO_ROOT / ".repo-intel"
INDEX_PATH = INTEL_DIR / "index.json"
MAP_PATH = INTEL_DIR / "map.md"
TOUCHED_PATH = INTEL_DIR / "touched.json"
LEDGER_PATH = INTEL_DIR / "ledger.md"

HTTP_METHODS = {"GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS", "HEAD"}
TS_SOURCE_SUFFIXES = {".ts", ".tsx", ".js", ".jsx", ".mjs", ".cjs"}
PYTHON_SUFFIXES = {".py"}
MARKDOWN_KEEP = {"README.md", "AGENTS.md", "SKILL.md"}
CONFIG_KEEP = {
    ".gitignore",
    "Run-AegisCloud.cmd",
    "components.json",
    "docker-compose.yml",
    "docker-compose.yaml",
    "eslint.config.mjs",
    "next.config.ts",
    "package.json",
    "playwright.config.ts",
    "pnpm-workspace.yaml",
    "postcss.config.mjs",
    "pyproject.toml",
    "vitest.config.ts",
}
LOCKFILE_NAMES = {
    "package-lock.json",
    "pnpm-lock.yaml",
    "poetry.lock",
    "requirements.lock",
    "uv.lock",
    "yarn.lock",
}
SKIP_DIR_NAMES = {
    ".git",
    ".next",
    ".next-build",
    ".next-web",
    ".next-web-dev",
    ".next-web-dev-3001",
    ".mypy_cache",
    ".pytest_cache",
    ".repo-intel",
    ".ruff_cache",
    ".runtime",
    ".venv",
    "__pycache__",
    "build",
    "coverage",
    "dist",
    "logs",
    "node_modules",
    "test-results",
    "tmp",
    "venv",
}
SKIP_SUFFIXES = {
    ".avif",
    ".bin",
    ".d.ts.map",
    ".dll",
    ".dylib",
    ".eot",
    ".exe",
    ".gif",
    ".ico",
    ".jar",
    ".jpeg",
    ".jpg",
    ".map",
    ".min.css",
    ".min.js",
    ".pdf",
    ".png",
    ".pyc",
    ".so",
    ".svg",
    ".tsbuildinfo",
    ".ttf",
    ".webp",
    ".woff",
    ".woff2",
    ".zip",
}
TS_IMPORT_PATTERNS = [
    re.compile(r'import(?:\s+type)?(?:[\s\S]*?)from\s*["\']([^"\']+)["\']', re.MULTILINE),
    re.compile(r'export(?:\s+type)?(?:[\s\S]*?)from\s*["\']([^"\']+)["\']', re.MULTILINE),
    re.compile(r'import\(\s*["\']([^"\']+)["\']\s*\)'),
    re.compile(r'require\(\s*["\']([^"\']+)["\']\s*\)'),
]
TS_ROUTE_HANDLER_PATTERN = re.compile(
    r"export\s+(?:async\s+)?function\s+(GET|POST|PUT|PATCH|DELETE|OPTIONS|HEAD)\s*\(",
)
FETCH_CALL_PATTERN = re.compile(
    r"""(?x)
    (?:\bfetch|\bportalBackendFetch)\s*
    (?:<[^>]+>)?
    \(\s*["']([^"']+)["']
    """
)
HTTP_CLIENT_PATTERN = re.compile(
    r"""(?x)
    \b(?:requests|httpx)\.(?:get|post|put|patch|delete|request)\s*
    \(\s*["']([^"']+)["']
    """
)
MARKDOWN_HEADING_PATTERN = re.compile(r"^#\s+(.+?)\s*$", re.MULTILINE)
TEMPLATE_EXPR_PATTERN = re.compile(r"\$\{[^}]+\}")


def now_iso() -> str:
    return datetime.now(timezone.utc).replace(microsecond=0).isoformat()


def try_git_output(*args: str) -> tuple[bool, str]:
    result = subprocess.run(
        ["git", *args],
        cwd=REPO_ROOT,
        capture_output=True,
        text=True,
        check=False,
    )
    return result.returncode == 0, result.stdout


def git_output(*args: str, check: bool = True) -> str:
    ok, stdout = try_git_output(*args)
    if check and not ok:
        raise RuntimeError("git command failed")
    return stdout


def split_nul(payload: str) -> list[str]:
    return [item for item in payload.split("\0") if item]


def current_head_commit() -> str:
    ok, stdout = try_git_output("rev-parse", "HEAD")
    head = stdout.strip()
    if ok and head:
        return head
    return "working-tree"


def read_text(relative_path: str) -> str:
    return (REPO_ROOT / relative_path).read_text(encoding="utf-8", errors="ignore")


def normalize_posix(path: str) -> str:
    normalized = posixpath.normpath(path.replace("\\", "/"))
    if normalized == ".":
        return ""
    while normalized.startswith("./"):
        normalized = normalized[2:]
    return normalized


def join_url_parts(*parts: str) -> str:
    cleaned = [part.strip("/") for part in parts if part]
    if not cleaned:
        return "/"
    return "/" + "/".join(part for part in cleaned if part)


def should_index_path(relative_path: str) -> bool:
    path = PurePosixPath(relative_path)
    if any(part in SKIP_DIR_NAMES for part in path.parts):
        return False
    if path.name in LOCKFILE_NAMES:
        return False
    if path.name in CONFIG_KEEP or path.name in MARKDOWN_KEEP or path.name == "Dockerfile":
        return True
    if path.match("**/tsconfig*.json"):
        return True
    if path.suffix in TS_SOURCE_SUFFIXES | PYTHON_SUFFIXES | {".ps1", ".cmd"}:
        return True
    if relative_path.endswith(".d.ts"):
        return False
    if any(relative_path.endswith(suffix) for suffix in SKIP_SUFFIXES):
        return False
    return False


def filesystem_candidate_files() -> list[str]:
    # Fall back to a cheap filesystem walk when git metadata is unavailable.
    files: set[str] = set()
    for root, dirs, filenames in os.walk(REPO_ROOT):
        dirs[:] = [directory for directory in dirs if directory not in SKIP_DIR_NAMES]
        root_path = Path(root)
        for filename in filenames:
            relative_path = normalize_posix((root_path / filename).relative_to(REPO_ROOT).as_posix())
            if relative_path and should_index_path(relative_path):
                files.add(relative_path)
    return sorted(files)


def list_candidate_files(*, include_untracked: bool = False) -> list[str]:
    ok, tracked_payload = try_git_output("ls-files", "-z")
    if not ok:
        return filesystem_candidate_files()
    tracked = split_nul(tracked_payload)
    files = {normalize_posix(path) for path in tracked if should_index_path(normalize_posix(path))}
    if include_untracked:
        ok_untracked, untracked_payload = try_git_output("ls-files", "--others", "--exclude-standard", "-z")
        if ok_untracked:
            files.update(
                normalize_posix(path)
                for path in split_nul(untracked_payload)
                if should_index_path(normalize_posix(path))
            )
    return sorted(path for path in files if path)


def load_package_aliases(candidate_files: list[str]) -> dict[str, str]:
    aliases: dict[str, str] = {}
    for relative_path in candidate_files:
        if PurePosixPath(relative_path).name != "package.json":
            continue
        try:
            payload = json.loads(read_text(relative_path))
        except json.JSONDecodeError:
            continue
        package_name = payload.get("name")
        if not isinstance(package_name, str) or not package_name:
            continue
        package_dir = PurePosixPath(relative_path).parent.as_posix()
        for target in (
            f"{package_dir}/src/index.ts",
            f"{package_dir}/src/index.tsx",
            f"{package_dir}/src/index.js",
            f"{package_dir}/src/index.jsx",
        ):
            if (REPO_ROOT / target).exists():
                aliases[package_name] = target
                break
        else:
            aliases[package_name] = package_dir
    return aliases


def path_to_module(relative_path: str, prefix: str = "") -> str | None:
    if prefix:
        if not relative_path.startswith(prefix):
            return None
        tail = relative_path[len(prefix) :]
    else:
        tail = relative_path
    if not tail.endswith(".py"):
        return None
    normalized = normalize_posix(tail)
    parts = normalized[:-3].split("/")
    if not parts:
        return None
    if parts[-1] == "__init__":
        parts = parts[:-1]
    return ".".join(part for part in parts if part)


def build_python_module_lookup(candidate_files: list[str]) -> dict[str, str]:
    lookup: dict[str, str] = {}
    for relative_path in candidate_files:
        if not relative_path.endswith(".py"):
            continue
        for prefix in ("apps/api/", "packages/sdk-python/src/", ""):
            module_name = path_to_module(relative_path, prefix)
            if module_name:
                lookup[module_name] = relative_path
    return lookup


def preferred_python_module(relative_path: str) -> str | None:
    for prefix in ("apps/api/", "packages/sdk-python/src/", ""):
        module_name = path_to_module(relative_path, prefix)
        if module_name:
            return module_name
    return None


def resolve_python_module(module_name: str, module_lookup: dict[str, str]) -> str | None:
    if module_name in module_lookup:
        return module_lookup[module_name]
    probe = module_name
    while "." in probe:
        probe = probe.rsplit(".", 1)[0]
        if probe in module_lookup:
            return module_lookup[probe]
    return None


def resolve_relative_python_module(current_module: str | None, module: str | None, level: int) -> str | None:
    if level == 0:
        return module
    if not current_module:
        return module
    parts = current_module.split(".")
    base = parts[:-1]
    if level > 1:
        trim = min(level - 1, len(base))
        base = base[: len(base) - trim]
    if module:
        return ".".join(base + module.split("."))
    return ".".join(base)


def candidate_source_targets(base: str) -> list[str]:
    base = normalize_posix(base)
    if not base:
        return []
    candidates = [base]
    for suffix in (".ts", ".tsx", ".js", ".jsx", ".mjs", ".cjs", ".py", ".json"):
        candidates.append(f"{base}{suffix}")
    for suffix in ("/index.ts", "/index.tsx", "/index.js", "/index.jsx", "/__init__.py"):
        candidates.append(f"{base}{suffix}")
    ordered: list[str] = []
    seen: set[str] = set()
    for candidate in candidates:
        normalized = normalize_posix(candidate)
        if normalized and normalized not in seen:
            seen.add(normalized)
            ordered.append(normalized)
    return ordered


def resolve_ts_import(
    importer_path: str,
    import_target: str,
    package_aliases: dict[str, str],
) -> str | None:
    target = import_target.strip()
    if not target or target.startswith("node:"):
        return None
    base: str | None = None
    if target.startswith("./") or target.startswith("../"):
        importer_dir = PurePosixPath(importer_path).parent.as_posix()
        base = normalize_posix(posixpath.join(importer_dir, target))
    elif target.startswith("@/"):
        base = normalize_posix(posixpath.join("src", target[2:]))
    else:
        alias_match = next(
            (
                alias
                for alias in sorted(package_aliases, key=len, reverse=True)
                if target == alias or target.startswith(f"{alias}/")
            ),
            None,
        )
        if alias_match:
            alias_base = package_aliases[alias_match]
            tail = target[len(alias_match) :].lstrip("/")
            base = normalize_posix(posixpath.join(alias_base, tail))
    if not base:
        return None
    for candidate in candidate_source_targets(base):
        if (REPO_ROOT / candidate).exists() and should_index_path(candidate):
            return candidate
    return None


def extract_ts_imports(
    relative_path: str,
    content: str,
    package_aliases: dict[str, str],
) -> list[str]:
    imports: set[str] = set()
    for pattern in TS_IMPORT_PATTERNS:
        for match in pattern.finditer(content):
            target = next(group for group in match.groups() if group)
            resolved = resolve_ts_import(relative_path, target, package_aliases)
            if resolved:
                imports.add(resolved)
    return sorted(imports)


def extract_ts_api_calls(content: str) -> list[str]:
    api_calls: set[str] = set()
    for match in FETCH_CALL_PATTERN.finditer(content):
        raw_path = match.group(1)
        prefix = content[max(0, match.start() - 40) : match.start()]
        path = canonical_route_path(raw_path.split("?")[0])
        if not path.startswith("/"):
            continue
        if "portalBackendFetch" in prefix:
            api_calls.add(join_url_parts("/api/v1", path))
        elif path.startswith("/api/"):
            api_calls.add(path)
        elif path.startswith("/portal") or path.startswith("/observe") or path.startswith("/auth"):
            api_calls.add(join_url_parts("/api/v1", path))
    for match in re.finditer(
        r'(?:\bfetch|\bportalBackendFetch)\s*(?:<[^>]+>)?\(\s*`([^`]+)`',
        content,
    ):
        raw_path = TEMPLATE_EXPR_PATTERN.sub("{param}", match.group(1))
        prefix = content[max(0, match.start() - 40) : match.start()]
        path = canonical_route_path(raw_path.split("?")[0])
        if not path.startswith("/"):
            continue
        if "portalBackendFetch" in prefix:
            api_calls.add(join_url_parts("/api/v1", path))
        elif path.startswith("/api/"):
            api_calls.add(path)
        elif path.startswith("/portal") or path.startswith("/observe") or path.startswith("/auth"):
            api_calls.add(join_url_parts("/api/v1", path))
    return sorted(api_calls)


def canonical_route_path(path: str) -> str:
    # Normalize dynamic route syntax across Next.js, FastAPI, and template literals.
    normalized = TEMPLATE_EXPR_PATTERN.sub("{param}", path)
    normalized = re.sub(r"\[[^/\]]+\]", "{param}", normalized)
    normalized = re.sub(r"\{[^/}]+\}", "{param}", normalized)
    normalized = re.sub(r"(?:\{param\})+", "{param}", normalized)
    normalized = re.sub(r"(?<!/)\{param\}$", "", normalized)
    normalized = re.sub(r"/{2,}", "/", normalized)
    if normalized != "/" and normalized.endswith("/"):
        normalized = normalized[:-1]
    return normalized or "/"


def next_app_route_path(relative_path: str) -> str | None:
    if not relative_path.startswith("src/app/"):
        return None
    path = PurePosixPath(relative_path)
    if path.name not in {"page.tsx", "layout.tsx", "loading.tsx", "route.ts"}:
        return None
    parts = list(path.relative_to("src/app").parts[:-1])
    if not parts:
        return "/"
    return "/" + "/".join(parts)


def route_flavor(relative_path: str) -> str | None:
    path = PurePosixPath(relative_path)
    if relative_path.startswith("src/app/api/") and path.name == "route.ts":
        return "next-api"
    if relative_path.startswith("src/app/") and path.name == "page.tsx":
        return "next-page"
    if relative_path.startswith("src/app/") and path.name == "layout.tsx":
        return "next-layout"
    if relative_path.startswith("src/app/") and path.name == "loading.tsx":
        return "next-loading"
    if relative_path.startswith("apps/api/app/api/routers/") and path.suffix == ".py":
        return "fastapi-router"
    return None


def extract_ts_routes(relative_path: str, content: str, kind: str) -> list[str]:
    route_path = next_app_route_path(relative_path)
    if not route_path:
        return []
    if route_flavor(relative_path) == "next-api":
        methods = sorted(set(TS_ROUTE_HANDLER_PATTERN.findall(content)))
        return [f"{method} {route_path}" for method in methods]
    if route_flavor(relative_path) in {"next-page", "next-layout", "next-loading"}:
        return [f"PAGE {route_path}"]
    return []


def literal_string(node: ast.AST | None) -> str | None:
    if isinstance(node, ast.Constant) and isinstance(node.value, str):
        return node.value
    return None


def expr_name(node: ast.AST | None) -> str | None:
    if isinstance(node, ast.Name):
        return node.id
    if isinstance(node, ast.Attribute):
        return node.attr
    return None


def db_root_name(node: ast.AST | None) -> str | None:
    if isinstance(node, ast.Name):
        return node.id
    if isinstance(node, ast.Attribute):
        return db_root_name(node.value)
    return None


class PythonSignalVisitor(ast.NodeVisitor):
    def __init__(self, *, relative_path: str, module_lookup: dict[str, str]) -> None:
        self.relative_path = relative_path
        self.module_lookup = module_lookup
        self.current_module = preferred_python_module(relative_path)
        self.imports: set[str] = set()
        self.db_access: set[str] = set()
        self.fastapi_routes: set[str] = set()
        self.router_prefix = ""

    def visit_Import(self, node: ast.Import) -> None:
        for alias in node.names:
            resolved = resolve_python_module(alias.name, self.module_lookup)
            if resolved:
                self.imports.add(resolved)
        self.generic_visit(node)

    def visit_ImportFrom(self, node: ast.ImportFrom) -> None:
        module_name = resolve_relative_python_module(self.current_module, node.module, node.level)
        if not module_name:
            self.generic_visit(node)
            return
        base_resolved = resolve_python_module(module_name, self.module_lookup)
        if base_resolved:
            self.imports.add(base_resolved)
        for alias in node.names:
            resolved = resolve_python_module(f"{module_name}.{alias.name}", self.module_lookup)
            if resolved:
                self.imports.add(resolved)
        self.generic_visit(node)

    def visit_Assign(self, node: ast.Assign) -> None:
        for target in node.targets:
            if isinstance(target, ast.Name) and target.id == "__tablename__":
                table_name = literal_string(node.value)
                if table_name:
                    self.db_access.add(table_name)
            if (
                isinstance(target, ast.Name)
                and target.id == "router"
                and isinstance(node.value, ast.Call)
                and expr_name(node.value.func) == "APIRouter"
            ):
                for keyword in node.value.keywords:
                    if keyword.arg == "prefix":
                        self.router_prefix = literal_string(keyword.value) or self.router_prefix
        self.generic_visit(node)

    def visit_Call(self, node: ast.Call) -> None:
        call_name = expr_name(node.func)
        if call_name in {"select", "joinedload", "selectinload"} and node.args:
            target_name = expr_name(node.args[0])
            if target_name:
                self.db_access.add(target_name)
        if (
            isinstance(node.func, ast.Attribute)
            and node.func.attr in {"query", "get"}
            and db_root_name(node.func.value) in {"db", "session"}
            and node.args
        ):
            target_name = expr_name(node.args[0])
            if target_name:
                self.db_access.add(target_name)
        if (
            isinstance(node.func, ast.Attribute)
            and node.func.attr in {"scalar", "scalars", "execute"}
            and db_root_name(node.func.value) in {"db", "session"}
            and node.args
            and isinstance(node.args[0], ast.Call)
            and expr_name(node.args[0].func) == "select"
            and node.args[0].args
        ):
            target_name = expr_name(node.args[0].args[0])
            if target_name:
                self.db_access.add(target_name)
        if (
            isinstance(node.func, ast.Attribute)
            and isinstance(node.func.value, ast.Name)
            and node.func.value.id == "router"
            and node.func.attr.upper() in HTTP_METHODS
        ):
            route_path = literal_string(node.args[0]) if node.args else None
            mount = "" if PurePosixPath(self.relative_path).name == "health.py" else "/api/v1"
            full_path = join_url_parts(mount, self.router_prefix, route_path or "")
            self.fastapi_routes.add(f"{node.func.attr.upper()} {full_path}")
        self.generic_visit(node)


def extract_python_signals(
    relative_path: str,
    content: str,
    module_lookup: dict[str, str],
) -> dict[str, list[str] | str | None]:
    try:
        tree = ast.parse(content)
    except SyntaxError:
        return {
            "imports": [],
            "defines_routes": [],
            "db_access": [],
            "calls_apis": [],
            "docstring": None,
        }
    visitor = PythonSignalVisitor(relative_path=relative_path, module_lookup=module_lookup)
    visitor.visit(tree)
    http_calls = sorted({match.split("?")[0] for match in HTTP_CLIENT_PATTERN.findall(content)})
    return {
        "imports": sorted(visitor.imports),
        "defines_routes": sorted(visitor.fastapi_routes),
        "db_access": sorted(visitor.db_access),
        "calls_apis": http_calls,
        "docstring": ast.get_docstring(tree),
    }


def markdown_heading(content: str) -> str | None:
    match = MARKDOWN_HEADING_PATTERN.search(content)
    return match.group(1).strip() if match else None


def classify_path(relative_path: str) -> str:
    path = PurePosixPath(relative_path)
    if relative_path == "AGENTS.md":
        return "guide"
    if path.name == "SKILL.md":
        return "skill"
    if relative_path.startswith(".agents/skills/") and path.suffix == ".py":
        return "script"
    if path.parts[:3] == ("apps", "api", "alembic") and "versions" in path.parts:
        return "migration"
    if route_flavor(relative_path) in {"next-api", "next-page", "next-layout", "next-loading"}:
        return "route"
    if relative_path == "apps/api/app/main.py":
        return "controller"
    if route_flavor(relative_path) == "fastapi-router":
        return "controller"
    if relative_path.startswith("apps/api/tests/") or relative_path.startswith("tests/") or path.name.startswith("test_"):
        return "test"
    if "schema" in path.stem or "schemas" in path.parts:
        return "schema"
    if "model" in path.stem:
        return "model"
    if relative_path.startswith("src/components/ui/"):
        return "component"
    if relative_path.startswith("src/components/"):
        return "component"
    if relative_path.startswith("src/hooks/") or path.stem.startswith("use"):
        return "hook"
    if relative_path.startswith("src/content/"):
        return "schema"
    if relative_path.startswith("src/lib/"):
        return "util"
    if relative_path.startswith("services/") and path.name == "service.py":
        return "service"
    if relative_path.startswith("services/") and path.name == "models.py":
        return "model"
    if relative_path.startswith("services/"):
        return "util"
    if relative_path.startswith("packages/") and "/src/" in relative_path:
        return "util"
    if relative_path.startswith("packages/") and path.name == "package.json":
        return "config"
    if relative_path.startswith("scripts/") or path.suffix in {".ps1", ".cmd"}:
        return "script"
    if path.name == "package.json" or path.match("**/tsconfig*.json"):
        return "config"
    if path.name == "README.md":
        return "guide"
    return "config"


def first_sentence(text: str | None) -> str | None:
    if not text:
        return None
    cleaned = " ".join(text.strip().split())
    if not cleaned:
        return None
    match = re.match(r"(.+?[.!?])(?:\s|$)", cleaned)
    sentence = match.group(1) if match else cleaned
    return sentence[:180]


def path_label(relative_path: str) -> str:
    path = PurePosixPath(relative_path)
    parent = path.parent.name if path.parent.name else "root"
    stem = path.stem.replace("_", " ").replace("-", " ")
    return f"{parent} {stem}".strip()


def make_summary(
    *,
    relative_path: str,
    kind: str,
    defines_routes: list[str],
    calls_apis: list[str],
    db_access: list[str],
    content: str,
    docstring: str | None,
) -> str:
    route_path = next_app_route_path(relative_path)
    flavor = route_flavor(relative_path)
    if relative_path == "AGENTS.md":
        return "Project guidance that routes work through `.repo-intel` before broad exploration."
    if relative_path == ".agents/skills/repo-intel/SKILL.md":
        return "Repo-local skill that bootstraps and refreshes the thin repo-intel index."
    if relative_path == "apps/api/app/main.py":
        return "FastAPI application entrypoint that installs middleware and mounts the control-plane routers."
    if flavor == "fastapi-router":
        if defines_routes:
            return f"FastAPI router with {len(defines_routes)} endpoint(s); first route: {defines_routes[0]}."
        return "FastAPI router module."
    if flavor == "next-api":
        methods = ", ".join(route.split(" ", 1)[0] for route in defines_routes) or "route handlers"
        return f"Next.js route handler for {route_path or '/'} ({methods})."
    if flavor == "next-page":
        return f"Next.js page for {route_path or '/'}."
    if flavor == "next-layout":
        return f"Next.js layout for {route_path or '/'}."
    if flavor == "next-loading":
        return f"Next.js loading state for {route_path or '/'}."
    if kind == "service":
        domain = PurePosixPath(relative_path).parent.name.replace("_", " ")
        return f"Backend service logic for the {domain} domain."
    if kind == "model":
        domain = PurePosixPath(relative_path).parent.name.replace("_", " ")
        return f"Persistence models for the {domain} domain."
    if kind == "util" and relative_path == "src/lib/backend-api.ts":
        return f"Frontend backend client with {len(calls_apis)} observed API path(s)."
    if kind == "component":
        return f"React component for {path_label(relative_path)}."
    if kind == "schema":
        return f"Schema or content module for {path_label(relative_path)}."
    if relative_path.startswith("packages/") and "/src/" in relative_path:
        package_name = PurePosixPath(relative_path).parts[1]
        return f"Source module inside the {package_name} package."
    if kind == "config" and relative_path == "package.json":
        return "Root workspace manifest for the monorepo scripts and frontend runtime."
    if kind == "config" and relative_path.startswith("packages/") and PurePosixPath(relative_path).name == "package.json":
        return f"Package manifest for {PurePosixPath(relative_path).parts[1]}."
    if kind == "migration":
        return "Database migration for the control-plane schema."
    if kind == "hook":
        return f"Hook module for {path_label(relative_path)}."
    if kind == "script":
        return f"Repository script for {path_label(relative_path)}."
    if kind in {"skill", "guide"}:
        heading = markdown_heading(content)
        if heading:
            return f"Guidance document: {heading}."
    doc_summary = first_sentence(docstring)
    if doc_summary:
        return doc_summary
    if db_access:
        return f"{kind.replace('-', ' ').capitalize()} touching {', '.join(db_access[:3])}."
    return f"{kind.replace('-', ' ').capitalize()} for {path_label(relative_path)}."


def analyze_path(
    relative_path: str,
    *,
    head_commit: str,
    package_aliases: dict[str, str],
    module_lookup: dict[str, str],
) -> dict[str, Any]:
    kind = classify_path(relative_path)
    content = read_text(relative_path)
    imports: list[str] = []
    defines_routes: list[str] = []
    calls_apis: list[str] = []
    db_access: list[str] = []
    docstring: str | None = None

    if PurePosixPath(relative_path).suffix in TS_SOURCE_SUFFIXES:
        imports = extract_ts_imports(relative_path, content, package_aliases)
        defines_routes = extract_ts_routes(relative_path, content, kind)
        calls_apis = extract_ts_api_calls(content)
    elif relative_path.endswith(".py"):
        signals = extract_python_signals(relative_path, content, module_lookup)
        imports = list(signals["imports"])
        defines_routes = list(signals["defines_routes"])
        calls_apis = list(signals["calls_apis"])
        db_access = list(signals["db_access"])
        docstring = signals["docstring"]
    elif PurePosixPath(relative_path).name == "package.json":
        try:
            payload = json.loads(content)
        except json.JSONDecodeError:
            payload = {}
        scripts = payload.get("scripts", {})
        if isinstance(scripts, dict):
            calls_apis = [f"script:{name}" for name in sorted(scripts)]

    summary = make_summary(
        relative_path=relative_path,
        kind=kind,
        defines_routes=defines_routes,
        calls_apis=calls_apis,
        db_access=db_access,
        content=content,
        docstring=docstring,
    )
    confidence = "observed" if imports or defines_routes or calls_apis or db_access or docstring else "inferred"
    return {
        "path": relative_path,
        "kind": kind,
        "summary": summary,
        "imports": sorted(set(imports)),
        "imported_by": [],
        "defines_routes": sorted(set(defines_routes)),
        "calls_apis": sorted(set(calls_apis)),
        "db_access": sorted(set(db_access)),
        "related_files": [],
        "confidence": confidence,
        "last_verified_commit": head_commit,
    }


def rebuild_relationships(entries: dict[str, dict[str, Any]]) -> None:
    reverse_imports: dict[str, set[str]] = defaultdict(set)
    defined_api_map: dict[str, set[str]] = defaultdict(set)
    called_api_map: dict[str, set[str]] = defaultdict(set)
    test_files = [path for path, entry in entries.items() if entry.get("kind") == "test"]

    for relative_path, entry in entries.items():
        entry["imports"] = sorted(path for path in set(entry.get("imports", [])) if path in entries)
        for imported in entry["imports"]:
            reverse_imports[imported].add(relative_path)
        for route in entry.get("defines_routes", []):
            _, _, route_path = route.partition(" ")
            if route_path:
                defined_api_map[canonical_route_path(route_path)].add(relative_path)
        for api_path in entry.get("calls_apis", []):
            if api_path.startswith("/"):
                called_api_map[canonical_route_path(api_path)].add(relative_path)

    for relative_path, entry in entries.items():
        imported_by = sorted(reverse_imports.get(relative_path, set()))
        related_files = set(entry.get("imports", [])) | set(imported_by)
        for route in entry.get("defines_routes", []):
            _, _, route_path = route.partition(" ")
            related_files.update(called_api_map.get(canonical_route_path(route_path), set()))
        for api_path in entry.get("calls_apis", []):
            if api_path.startswith("/"):
                related_files.update(defined_api_map.get(canonical_route_path(api_path), set()))
        path = PurePosixPath(relative_path)
        if path.name == "service.py":
            sibling = path.with_name("models.py").as_posix()
            if sibling in entries:
                related_files.add(sibling)
        if path.name == "models.py":
            sibling = path.with_name("service.py").as_posix()
            if sibling in entries:
                related_files.add(sibling)
        stem = path.stem.replace("route", "").replace("page", "").strip("_-")
        if stem:
            for test_file in test_files:
                if stem in PurePosixPath(test_file).stem:
                    related_files.add(test_file)
        entry["imported_by"] = imported_by
        entry["related_files"] = sorted(
            path for path in related_files if path in entries and path != relative_path
        )[:24]


def build_index(candidate_files: list[str], *, head_commit: str) -> dict[str, Any]:
    package_aliases = load_package_aliases(candidate_files)
    module_lookup = build_python_module_lookup(candidate_files)
    entries: dict[str, dict[str, Any]] = {}
    for relative_path in candidate_files:
        entries[relative_path] = analyze_path(
            relative_path,
            head_commit=head_commit,
            package_aliases=package_aliases,
            module_lookup=module_lookup,
        )
    rebuild_relationships(entries)
    ordered_entries = {path: entries[path] for path in sorted(entries)}
    return {
        "schema_version": 1,
        "generated_at": now_iso(),
        "head_commit": head_commit,
        "entry_count": len(ordered_entries),
        "entries": ordered_entries,
    }


def update_index_entries(
    existing_index: dict[str, Any],
    *,
    candidate_files: list[str],
    target_paths: set[str],
    head_commit: str,
) -> dict[str, Any]:
    package_aliases = load_package_aliases(candidate_files)
    module_lookup = build_python_module_lookup(candidate_files)
    current_candidates = set(candidate_files)
    entries = {
        path: deepcopy(entry)
        for path, entry in existing_index.get("entries", {}).items()
        if path in current_candidates
    }
    for relative_path in sorted(target_paths):
        if relative_path not in current_candidates:
            entries.pop(relative_path, None)
            continue
        try:
            entries[relative_path] = analyze_path(
                relative_path,
                head_commit=head_commit,
                package_aliases=package_aliases,
                module_lookup=module_lookup,
            )
        except Exception:
            previous = deepcopy(entries.get(relative_path, {}))
            if previous:
                previous["confidence"] = "stale"
                previous["last_verified_commit"] = previous.get("last_verified_commit", head_commit)
                entries[relative_path] = previous
    rebuild_relationships(entries)
    ordered_entries = {path: entries[path] for path in sorted(entries)}
    return {
        "schema_version": 1,
        "generated_at": now_iso(),
        "head_commit": head_commit,
        "entry_count": len(ordered_entries),
        "entries": ordered_entries,
    }


def load_index() -> dict[str, Any]:
    return json.loads(INDEX_PATH.read_text(encoding="utf-8"))


def summarize_top_level_structure(entries: dict[str, dict[str, Any]]) -> list[str]:
    sections = []
    for prefix, label in [
        ("src/", "`src/`: Next.js application routes, components, and frontend helpers."),
        ("apps/api/", "`apps/api/`: FastAPI control-plane app, routers, DB wiring, and tests."),
        ("services/", "`services/`: backend domain services, models, and shared utilities."),
        ("packages/", "`packages/`: SDKs, contracts, and shared library modules."),
        ("scripts/", "`scripts/`: local developer automation and launch scripts."),
        ("docs/", "`docs/`: human documentation and architecture guides."),
    ]:
        if any(path.startswith(prefix) for path in entries):
            sections.append(label)
    return sections


def suggested_first_files(entries: dict[str, dict[str, Any]]) -> list[str]:
    candidates = [
        "AGENTS.md",
        ".repo-intel/map.md",
        "package.json",
        "src/app/layout.tsx",
        "src/lib/backend-api.ts",
        "apps/api/app/main.py",
        "apps/api/app/api/routers/portal.py",
        "services/portal/service.py",
    ]
    return [path for path in candidates if path in entries or path == ".repo-intel/map.md"]


def render_map(index: dict[str, Any]) -> str:
    entries: dict[str, dict[str, Any]] = index.get("entries", {})
    next_pages = [
        route.partition(" ")[2]
        for path, entry in entries.items()
        if route_flavor(path) == "next-page"
        for route in entry.get("defines_routes", [])
    ]
    next_api_routes = [
        route
        for path, entry in entries.items()
        if route_flavor(path) == "next-api"
        for route in entry.get("defines_routes", [])
    ]
    fastapi_routes = [
        route
        for path, entry in entries.items()
        if route_flavor(path) == "fastapi-router"
        for route in entry.get("defines_routes", [])
    ]
    service_domains = sorted(
        {
            PurePosixPath(path).parts[1]
            for path, entry in entries.items()
            if (
                path.startswith("services/")
                and len(PurePosixPath(path).parts) > 2
                and not PurePosixPath(path).parts[1].endswith(".py")
                and entry.get("kind") in {"service", "model", "schema", "util"}
            )
        }
    )
    package_modules = sorted(
        {
            PurePosixPath(path).parts[1]
            for path in entries
            if path.startswith("packages/")
        }
    )
    lines = [
        "# Repo Intel Map",
        "",
        f"- Generated: {index['generated_at']}",
        f"- Head commit: {index['head_commit']}",
        f"- Indexed files: {index['entry_count']}",
        "",
        "## Purpose",
        "- Thin repo-intel layer for a mixed monorepo with a Next.js frontend, a FastAPI control plane, backend domain services, and SDK packages.",
        "- Use this map and `index.json` to route yourself to the right files quickly, then verify the real source before editing.",
        "",
        "## Top-Level Structure",
    ]
    lines.extend(f"- {line}" if not line.startswith("`") else f"- {line}" for line in summarize_top_level_structure(entries))
    lines.extend(
        [
            "",
            "## Likely Entry Points",
        ]
    )
    for relative_path in [
        "AGENTS.md",
        "package.json",
        "src/app/layout.tsx",
        "src/app/app/layout.tsx",
        "src/lib/backend-api.ts",
        "apps/api/app/main.py",
        "services/portal/service.py",
        "services/telemetry/service.py",
    ]:
        entry = entries.get(relative_path)
        if entry:
            lines.append(f"- `{relative_path}`: {entry['summary']}")
    lines.extend(
        [
            "",
            "## Major Domains / Modules",
            "- Frontend app surface: `src/app`, `src/components`, and `src/lib`.",
            f"- Backend service domains: {', '.join(service_domains[:12]) if service_domains else 'not detected'}.",
            f"- Package modules: {', '.join(package_modules[:12]) if package_modules else 'not detected'}.",
            "",
            "## Key Request / Data Flows",
            "- Browser routes and server components render from `src/app/*` and compose `src/components/*`.",
            "- Next.js handlers in `src/app/api/*` enforce same-origin and session rules before proxying to backend helpers.",
            "- `src/lib/backend-api.ts` centralizes many frontend-to-backend calls into `/api/v1/*` FastAPI routes.",
            "- FastAPI routers in `apps/api/app/api/routers/*` delegate to `services/*` for persistence and domain logic.",
            "- Database access concentrates around `apps/api/app/db/*`, `services/database.py`, and `services/*/models.py`.",
            "",
            "## Route Surface",
        ]
    )
    if next_pages:
        lines.append(f"- Next.js pages ({len(next_pages)}): {', '.join(sorted(next_pages)[:12])}")
    if next_api_routes:
        lines.append(
            f"- Next.js API handlers ({len(next_api_routes)}): {', '.join(sorted(next_api_routes)[:10])}"
        )
    if fastapi_routes:
        lines.append(f"- FastAPI endpoints ({len(fastapi_routes)}): {', '.join(sorted(fastapi_routes)[:12])}")
    lines.extend(
        [
            "",
            "## Risky / Shared Areas",
            "- `src/lib/app-session.ts` and `src/lib/route-security.ts`: request/session boundary checks.",
            "- `src/lib/backend-api.ts`: shared client for portal and observe API paths.",
            "- `apps/api/app/core/security.py`: backend boundary hardening and runtime validation.",
            "- `apps/api/app/db/session.py` and `services/database.py`: persistence wiring.",
            "- `services/auth/service.py`, `services/portal/service.py`, and `services/telemetry/service.py`: cross-cutting business logic.",
            "",
            "## Suggested First Files To Inspect",
        ]
    )
    for relative_path in suggested_first_files(entries):
        if relative_path == ".repo-intel/map.md":
            lines.append("- `.repo-intel/map.md`: current human-readable routing overview.")
            continue
        entry = entries.get(relative_path)
        if entry:
            lines.append(f"- `{relative_path}`: {entry['summary']}")
    return "\n".join(lines) + "\n"


def write_json(path: Path, payload: dict[str, Any]) -> None:
    path.write_text(json.dumps(payload, indent=2, sort_keys=False) + "\n", encoding="utf-8")


def append_ledger(line: str) -> None:
    if not LEDGER_PATH.exists():
        LEDGER_PATH.write_text("# Repo Intel Ledger\n\n", encoding="utf-8")
    with LEDGER_PATH.open("a", encoding="utf-8") as handle:
        handle.write(f"- {line}\n")


def write_bundle(index: dict[str, Any], *, touched_payload: dict[str, Any], ledger_line: str) -> None:
    INTEL_DIR.mkdir(parents=True, exist_ok=True)
    write_json(INDEX_PATH, index)
    MAP_PATH.write_text(render_map(index), encoding="utf-8")
    write_json(TOUCHED_PATH, touched_payload)
    append_ledger(ledger_line)


def bootstrap() -> dict[str, Any]:
    head_commit = current_head_commit()
    candidate_files = list_candidate_files(include_untracked=True)
    index = build_index(candidate_files, head_commit=head_commit)
    touched_payload = {
        "schema_version": 1,
        "updated_at": now_iso(),
        "head_commit": head_commit,
        "last_refresh": {
            "reason": "bootstrap",
            "change_source": "git" if head_commit != "working-tree" else "filesystem",
            "changed_files": [],
            "neighbor_files": [],
            "refreshed_files": [],
            "index_size": index["entry_count"],
        },
    }
    ledger_line = (
        f"{index['generated_at']} bootstrap at {head_commit[:12]} indexed "
        f"{index['entry_count']} files."
    )
    write_bundle(index, touched_payload=touched_payload, ledger_line=ledger_line)
    return index


def main() -> int:
    bootstrap()
    print(f"Wrote {INDEX_PATH.relative_to(REPO_ROOT)} and {MAP_PATH.relative_to(REPO_ROOT)}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
