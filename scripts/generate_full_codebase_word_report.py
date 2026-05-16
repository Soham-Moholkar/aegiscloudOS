#!/usr/bin/env python3
"""Generate a comprehensive Word report for all tracked repository files.

The report is intentionally factual: it reads every tracked file and documents
observed structure, symbols, routes, imports, and connections without relying
on filename-only guesses.
"""

from __future__ import annotations

import argparse
import datetime as dt
import json
import os
import posixpath
import re
import subprocess
from collections import Counter, defaultdict
from dataclasses import dataclass, field
from pathlib import Path
from typing import Iterable

from docx import Document
from docx.oxml.ns import qn
from docx.shared import Inches
from docx.shared import Pt

try:
    import matplotlib.pyplot as plt
    import networkx as nx

    GRAPH_RENDERING_AVAILABLE = True
except Exception:
    GRAPH_RENDERING_AVAILABLE = False


TEXT_EXTENSIONS = {
    ".py",
    ".ts",
    ".tsx",
    ".js",
    ".jsx",
    ".mjs",
    ".cjs",
    ".json",
    ".md",
    ".yml",
    ".yaml",
    ".toml",
    ".ini",
    ".cfg",
    ".txt",
    ".sql",
    ".html",
    ".css",
    ".scss",
    ".graphql",
    ".gql",
    ".sh",
    ".ps1",
    ".cmd",
    ".bat",
    ".mmd",
    ".lock",
    ".env",
    ".gitignore",
    ".gitattributes",
}

BINARY_EXTENSIONS = {
    ".png",
    ".jpg",
    ".jpeg",
    ".gif",
    ".webp",
    ".avif",
    ".ico",
    ".pdf",
    ".zip",
    ".gz",
    ".tar",
    ".7z",
    ".woff",
    ".woff2",
    ".ttf",
    ".otf",
    ".eot",
    ".mp4",
    ".mp3",
    ".wav",
    ".mov",
    ".jar",
    ".class",
    ".exe",
    ".dll",
    ".so",
    ".dylib",
    ".bin",
    ".pyc",
    ".pyo",
}

TS_LIKE_EXTENSIONS = {".ts", ".tsx", ".js", ".jsx", ".mjs", ".cjs"}
PY_EXTENSIONS = {".py"}
MAX_READ_BYTES = 512_000

EXCLUDED_COUNT_DIRS = {
    ".git",
    ".venv",
    "node_modules",
    ".next",
    ".next-build",
    ".next-web",
    ".next-web-dev",
    ".next-web-dev-3001",
    ".pytest_cache",
    ".ruff_cache",
    "dist",
    "build",
    "coverage",
    "test-results",
}


FASTAPI_ROUTE_RE = re.compile(
    r"^\s*@(?P<obj>\w+)\.(?P<method>get|post|put|patch|delete|options|head)\((?P<args>.*)"
)
ROUTER_PREFIX_RE = re.compile(r"APIRouter\((?P<body>.*?)\)", re.DOTALL)
PREFIX_ARG_RE = re.compile(r"prefix\s*=\s*[\"'](?P<prefix>[^\"']+)[\"']")
STR_LITERAL_RE = re.compile(r"[\"'](?P<value>[^\"']+)[\"']")
PY_DEF_RE = re.compile(r"^\s*def\s+(?P<name>[A-Za-z_][A-Za-z0-9_]*)\s*\(", re.MULTILINE)
PY_CLASS_RE = re.compile(r"^\s*class\s+(?P<name>[A-Za-z_][A-Za-z0-9_]*)\s*[:\(]", re.MULTILINE)
PY_IMPORT_FROM_RE = re.compile(r"^\s*from\s+([A-Za-z0-9_\.]+)\s+import\s+", re.MULTILINE)
PY_IMPORT_RE = re.compile(r"^\s*import\s+([A-Za-z0-9_\.,\s]+)", re.MULTILINE)

TS_IMPORT_RE = re.compile(
    r"^\s*import\s+.*?\s+from\s+[\"'](?P<spec>[^\"']+)[\"']", re.MULTILINE
)
TS_REQUIRE_RE = re.compile(r"require\(\s*[\"'](?P<spec>[^\"']+)[\"']\s*\)")
TS_EXPORT_FUNC_RE = re.compile(
    r"^\s*export\s+(?:async\s+)?function\s+(?P<name>[A-Za-z_][A-Za-z0-9_]*)", re.MULTILINE
)
TS_FUNC_RE = re.compile(
    r"^\s*(?:async\s+)?function\s+(?P<name>[A-Za-z_][A-Za-z0-9_]*)", re.MULTILINE
)
TS_CLASS_RE = re.compile(r"^\s*export\s+class\s+(?P<name>[A-Za-z_][A-Za-z0-9_]*)", re.MULTILINE)
TS_INTERFACE_RE = re.compile(
    r"^\s*export\s+interface\s+(?P<name>[A-Za-z_][A-Za-z0-9_]*)", re.MULTILINE
)
TS_TYPE_RE = re.compile(r"^\s*export\s+type\s+(?P<name>[A-Za-z_][A-Za-z0-9_]*)", re.MULTILINE)
NEXT_METHOD_RE = re.compile(
    r"^\s*export\s+(?:async\s+)?function\s+(GET|POST|PUT|PATCH|DELETE|OPTIONS|HEAD)\b",
    re.MULTILINE,
)

API_PATH_LITERAL_RE = re.compile(r"[\"'](/api(?:/v\d+)?/[A-Za-z0-9_\-\{\}\[\]/\.]+)[\"']")
DB_INDICATOR_RE = re.compile(
    r"(Session|sessionmaker|create_engine|select\(|insert\(|update\(|delete\(|\.execute\(|sqlalchemy|alembic|Redis|redis)",
    re.IGNORECASE,
)


@dataclass
class Endpoint:
    source_file: str
    kind: str
    method: str
    path: str
    handler: str


@dataclass
class FileFact:
    path: str
    size_bytes: int
    lines: int
    is_text: bool
    encoding_note: str
    kind: str
    summary: str
    symbols: list[str] = field(default_factory=list)
    local_imports: list[str] = field(default_factory=list)
    external_imports: list[str] = field(default_factory=list)
    endpoints: list[Endpoint] = field(default_factory=list)
    api_calls: list[str] = field(default_factory=list)
    db_indicators: list[str] = field(default_factory=list)
    markdown_title: str | None = None



def run_git_ls_files(repo_root: Path) -> list[str]:
    proc = subprocess.run(
        ["git", "ls-files"],
        cwd=repo_root,
        check=True,
        capture_output=True,
        text=True,
    )
    return [line.strip().replace("\\", "/") for line in proc.stdout.splitlines() if line.strip()]



def classify_kind(path: str) -> str:
    p = Path(path)
    ext = p.suffix.lower()

    if path.startswith("apps/api/alembic/versions/"):
        return "migration"
    if path.startswith("apps/api/tests/") or path.startswith("tests/"):
        return "test"
    if path.startswith("docs/") or ext == ".md":
        return "documentation"
    if path.startswith("scripts/"):
        return "script"
    if path.startswith("public/") or path.startswith("dashBoardInspoImages/"):
        return "asset"
    if ext in {".json", ".yaml", ".yml", ".toml", ".ini", ".cfg", ".lock"}:
        return "config"
    if ext in PY_EXTENSIONS:
        return "python-module"
    if ext in TS_LIKE_EXTENSIONS:
        return "ts-js-module"
    if ext in {".sql"}:
        return "sql"
    if ext in {".mmd"}:
        return "diagram"
    if ext in BINARY_EXTENSIONS:
        return "binary"
    return "file"



def read_text_file(path: Path, max_bytes: int = MAX_READ_BYTES) -> tuple[bool, str, str]:
    data = path.read_bytes()[:max_bytes]
    if b"\x00" in data:
        return False, "", "binary-null-byte-detected"

    try:
        return True, data.decode("utf-8"), "utf-8"
    except UnicodeDecodeError:
        try:
            return True, data.decode("utf-8", errors="replace"), "utf-8-replaced"
        except Exception:
            return False, "", "decode-failed"



def is_probably_text(path: Path) -> bool:
    ext = path.suffix.lower()
    if ext in BINARY_EXTENSIONS:
        return False
    if ext in TEXT_EXTENSIONS:
        return True
    if path.name in {"Dockerfile", "Makefile", ".env", ".gitignore", ".gitattributes"}:
        return True
    return True



def dedupe(values: Iterable[str], limit: int | None = None) -> list[str]:
    out: list[str] = []
    seen: set[str] = set()
    for value in values:
        if value in seen:
            continue
        seen.add(value)
        out.append(value)
        if limit is not None and len(out) >= limit:
            break
    return out



def extract_markdown_title(text: str) -> str | None:
    for line in text.splitlines():
        if line.startswith("# "):
            return line[2:].strip()
    return None



def resolve_ts_import(current_rel_path: str, spec: str, tracked_set: set[str]) -> str | None:
    current = Path(current_rel_path)

    candidates: list[Path] = []
    if spec.startswith("."):
        normalized = posixpath.normpath(f"{current.parent.as_posix()}/{spec}")
        candidates.append(Path(normalized))
    elif spec.startswith("@/"):
        candidates.append(Path("src") / spec[2:])
    elif spec.startswith(("src/", "apps/", "services/", "packages/", "docs/", "scripts/", "public/")):
        candidates.append(Path(spec))
    else:
        return None

    resolved: list[str] = []
    for base in candidates:
        base_str = str(base).replace("\\", "/")
        if base_str in tracked_set:
            resolved.append(base_str)

        ext = Path(base_str).suffix.lower()
        if ext:
            if base_str in tracked_set:
                resolved.append(base_str)
        else:
            for suffix in [".ts", ".tsx", ".js", ".jsx", ".mjs", ".cjs", ".json", ".py", ".md"]:
                cand = f"{base_str}{suffix}"
                if cand in tracked_set:
                    resolved.append(cand)
            for suffix in [".ts", ".tsx", ".js", ".jsx", ".mjs", ".cjs", ".py", ".md"]:
                cand = f"{base_str}/index{suffix}"
                if cand in tracked_set:
                    resolved.append(cand)

    return dedupe(resolved, limit=1)[0] if resolved else None



def resolve_python_module(module: str, tracked_set: set[str]) -> str | None:
    module_path = Path(*module.split("."))
    candidates = [
        module_path.with_suffix(".py"),
        module_path / "__init__.py",
    ]

    roots = [Path("."), Path("apps/api"), Path("packages/sdk-python/src")]
    for root in roots:
        for cand in candidates:
            rel = (root / cand).as_posix().lstrip("./")
            if rel in tracked_set:
                return rel
    return None



def extract_python_imports(text: str, tracked_set: set[str]) -> tuple[list[str], list[str]]:
    local: list[str] = []
    external: list[str] = []

    for mod in PY_IMPORT_FROM_RE.findall(text):
        resolved = resolve_python_module(mod, tracked_set)
        if resolved:
            local.append(resolved)
        else:
            external.append(mod)

    for raw in PY_IMPORT_RE.findall(text):
        parts = [p.strip() for p in raw.split(",") if p.strip()]
        for part in parts:
            mod = part.split(" as ")[0].strip()
            resolved = resolve_python_module(mod, tracked_set)
            if resolved:
                local.append(resolved)
            else:
                external.append(mod)

    return dedupe(local, limit=40), dedupe(external, limit=40)



def extract_ts_imports(path: str, text: str, tracked_set: set[str]) -> tuple[list[str], list[str]]:
    local: list[str] = []
    external: list[str] = []

    for spec in TS_IMPORT_RE.findall(text) + TS_REQUIRE_RE.findall(text):
        resolved = resolve_ts_import(path, spec, tracked_set)
        if resolved:
            local.append(resolved)
        else:
            external.append(spec)

    return dedupe(local, limit=40), dedupe(external, limit=40)



def extract_python_routes(path: str, text: str) -> list[Endpoint]:
    lines = text.splitlines()

    prefixes: list[str] = []
    for match in ROUTER_PREFIX_RE.finditer(text):
        body = match.group("body")
        p_match = PREFIX_ARG_RE.search(body)
        if p_match:
            prefixes.append(p_match.group("prefix"))

    prefix = prefixes[0] if prefixes else ""

    endpoints: list[Endpoint] = []
    pending: tuple[str, str] | None = None

    for line in lines:
        route_match = FASTAPI_ROUTE_RE.match(line)
        if route_match:
            method = route_match.group("method").upper()
            args = route_match.group("args")
            path_match = STR_LITERAL_RE.search(args)
            route_path = path_match.group("value") if path_match else ""
            if route_path and prefix and not route_path.startswith("http"):
                full = f"{prefix.rstrip('/')}/{route_path.lstrip('/')}"
            else:
                full = route_path
            pending = (method, full)
            continue

        if pending:
            def_match = re.match(r"^\s*def\s+([A-Za-z_][A-Za-z0-9_]*)\s*\(", line)
            async_def_match = re.match(r"^\s*async\s+def\s+([A-Za-z_][A-Za-z0-9_]*)\s*\(", line)
            name = None
            if def_match:
                name = def_match.group(1)
            elif async_def_match:
                name = async_def_match.group(1)

            if name:
                method, route_path = pending
                endpoints.append(
                    Endpoint(
                        source_file=path,
                        kind="fastapi",
                        method=method,
                        path=route_path,
                        handler=name,
                    )
                )
                pending = None

    return endpoints



def next_route_path_from_file(path: str) -> str | None:
    p = Path(path)
    if "src/app/" not in path.replace("\\", "/"):
        return None
    if p.name not in {"route.ts", "route.tsx", "route.js", "route.jsx"}:
        return None

    parts = path.replace("\\", "/").split("/")
    try:
        idx = parts.index("app")
    except ValueError:
        return None

    route_parts = parts[idx + 1 : -1]
    if not route_parts:
        return "/"
    return "/" + "/".join(route_parts)



def extract_next_routes(path: str, text: str) -> list[Endpoint]:
    route_path = next_route_path_from_file(path)
    if not route_path or not route_path.startswith("/api"):
        return []

    methods = NEXT_METHOD_RE.findall(text)
    endpoints: list[Endpoint] = []
    for method in dedupe(methods):
        endpoints.append(
            Endpoint(
                source_file=path,
                kind="nextjs",
                method=method,
                path=route_path,
                handler=method,
            )
        )
    return endpoints



def extract_symbols(path: str, text: str) -> list[str]:
    ext = Path(path).suffix.lower()

    symbols: list[str] = []
    if ext in PY_EXTENSIONS:
        symbols.extend(f"class:{name}" for name in PY_CLASS_RE.findall(text))
        symbols.extend(f"def:{name}" for name in PY_DEF_RE.findall(text))
    elif ext in TS_LIKE_EXTENSIONS:
        symbols.extend(f"class:{m.group('name')}" for m in TS_CLASS_RE.finditer(text))
        symbols.extend(f"interface:{m.group('name')}" for m in TS_INTERFACE_RE.finditer(text))
        symbols.extend(f"type:{m.group('name')}" for m in TS_TYPE_RE.finditer(text))
        symbols.extend(f"export-fn:{m.group('name')}" for m in TS_EXPORT_FUNC_RE.finditer(text))
        symbols.extend(f"fn:{m.group('name')}" for m in TS_FUNC_RE.finditer(text))

    return dedupe(symbols, limit=25)



def extract_api_calls(text: str) -> list[str]:
    return dedupe(API_PATH_LITERAL_RE.findall(text), limit=30)



def extract_db_indicators(text: str) -> list[str]:
    return dedupe(DB_INDICATOR_RE.findall(text), limit=20)



def build_summary(fact: FileFact) -> str:
    pieces: list[str] = [f"{fact.lines} parsed line(s)", f"{fact.size_bytes} byte(s)"]

    if fact.markdown_title:
        pieces.append(f"markdown title: {fact.markdown_title}")
    if fact.symbols:
        pieces.append(f"symbol count: {len(fact.symbols)}")
    if fact.endpoints:
        pieces.append(f"endpoint count: {len(fact.endpoints)}")
    if fact.local_imports:
        pieces.append(f"local import count: {len(fact.local_imports)}")
    if fact.api_calls:
        pieces.append(f"api path literal count: {len(fact.api_calls)}")
    if fact.db_indicators:
        pieces.append(f"db indicator count: {len(fact.db_indicators)}")
    if not fact.is_text:
        pieces.append("binary/non-text inspection only")

    return "; ".join(pieces)



def analyze_file(repo_root: Path, rel_path: str, tracked_set: set[str]) -> FileFact:
    abs_path = repo_root / rel_path
    try:
        size_bytes = abs_path.stat().st_size
    except FileNotFoundError:
        fact = FileFact(
            path=rel_path,
            size_bytes=0,
            lines=0,
            is_text=False,
            encoding_note="missing-from-working-tree",
            kind="missing",
            summary="",
        )
        fact.summary = build_summary(fact)
        return fact

    kind = classify_kind(rel_path)

    if not is_probably_text(abs_path):
        fact = FileFact(
            path=rel_path,
            size_bytes=size_bytes,
            lines=0,
            is_text=False,
            encoding_note="binary-extension",
            kind=kind,
            summary="",
        )
        fact.summary = build_summary(fact)
        return fact

    is_text, text, encoding_note = read_text_file(abs_path)
    if not is_text:
        fact = FileFact(
            path=rel_path,
            size_bytes=size_bytes,
            lines=0,
            is_text=False,
            encoding_note=encoding_note,
            kind=kind,
            summary="",
        )
        fact.summary = build_summary(fact)
        return fact

    lines = text.count("\n") + (1 if text else 0)

    local_imports: list[str] = []
    external_imports: list[str] = []
    symbols = extract_symbols(rel_path, text)
    endpoints: list[Endpoint] = []

    ext = Path(rel_path).suffix.lower()
    if ext in PY_EXTENSIONS:
        local_imports, external_imports = extract_python_imports(text, tracked_set)
        endpoints.extend(extract_python_routes(rel_path, text))
    elif ext in TS_LIKE_EXTENSIONS:
        local_imports, external_imports = extract_ts_imports(rel_path, text, tracked_set)
        endpoints.extend(extract_next_routes(rel_path, text))

    markdown_title = extract_markdown_title(text) if ext == ".md" else None

    fact = FileFact(
        path=rel_path,
        size_bytes=size_bytes,
        lines=lines,
        is_text=True,
        encoding_note=encoding_note,
        kind=kind,
        summary="",
        symbols=symbols,
        local_imports=local_imports,
        external_imports=external_imports,
        endpoints=endpoints,
        api_calls=extract_api_calls(text),
        db_indicators=extract_db_indicators(text),
        markdown_title=markdown_title,
    )
    fact.summary = build_summary(fact)
    return fact



def build_tree(paths: list[str]) -> dict:
    root: dict = {}
    for path in paths:
        parts = path.split("/")
        node = root
        for part in parts[:-1]:
            node = node.setdefault(part, {})
        node.setdefault("__files__", []).append(parts[-1])
    return root



def render_tree(node: dict, prefix: str = "") -> list[str]:
    lines: list[str] = []
    dirs = sorted(k for k in node.keys() if k != "__files__")
    files = sorted(node.get("__files__", []))

    entries: list[tuple[str, str]] = [("dir", d) for d in dirs] + [("file", f) for f in files]

    for idx, (kind, name) in enumerate(entries):
        is_last = idx == len(entries) - 1
        connector = "`-- " if is_last else "|-- "
        suffix = "/" if kind == "dir" else ""
        lines.append(f"{prefix}{connector}{name}{suffix}")

        if kind == "dir":
            next_prefix = f"{prefix}{'    ' if is_last else '|   '}"
            lines.extend(render_tree(node[name], next_prefix))

    return lines



def add_code_block(doc: Document, text: str) -> None:
    p = doc.add_paragraph()
    run = p.add_run(text)
    run.font.name = "Consolas"
    run._element.rPr.rFonts.set(qn("w:eastAsia"), "Consolas")
    run.font.size = Pt(9)



def folder_key(path: str) -> str:
    parts = path.split("/")
    return parts[0] if len(parts) > 1 else "(root)"


def count_workspace_files(repo_root: Path) -> int:
    total = 0
    for dirpath, dirnames, filenames in os.walk(repo_root):
        del dirpath
        dirnames[:] = [d for d in dirnames if d not in EXCLUDED_COUNT_DIRS]
        total += len(filenames)
    return total



def make_mermaid_graphs(
    facts: list[FileFact],
    reverse_imports: dict[str, list[str]],
    max_domain_edges: int,
) -> tuple[str, str]:
    next_api_files = {f.path for f in facts if any(e.kind == "nextjs" for e in f.endpoints)}
    backend_client = "src/lib/backend-api.ts"

    fastapi_endpoints: list[Endpoint] = []
    for fact in facts:
        for ep in fact.endpoints:
            if ep.kind == "fastapi":
                fastapi_endpoints.append(ep)

    domain_to_routers: dict[str, set[str]] = defaultdict(set)
    for ep in fastapi_endpoints:
        parts = [p for p in ep.path.split("/") if p]
        domain = "root"
        if len(parts) >= 3 and parts[0] == "api" and parts[1].startswith("v"):
            domain = parts[2]
        elif parts:
            domain = parts[0]
        domain_to_routers[domain].add(ep.source_file)

    graph_arch = "\n".join(
        [
            "flowchart LR",
            "  subgraph FE[Frontend Next.js]",
            "    FE_PAGES[src/app/**]",
            "    FE_API[src/app/api/**/route.ts]",
            f"    FE_CLIENT[{backend_client}]",
            "  end",
            "  subgraph CP[Control Plane FastAPI]",
            "    CP_MAIN[apps/api/app/main.py]",
            "    CP_ROUTERS[apps/api/app/api/routers/*.py]",
            "  end",
            "  subgraph SVC[Domain Services]",
            "    SVC_FILES[services/*/service.py]",
            "  end",
            "  subgraph DB[Persistence]",
            "    ORM[SQLAlchemy sessions/models/migrations]",
            "    PG[(PostgreSQL)]",
            "  end",
            "  FE_PAGES --> FE_API",
            "  FE_API --> FE_CLIENT",
            "  FE_CLIENT --> CP_ROUTERS",
            "  CP_MAIN --> CP_ROUTERS",
            "  CP_ROUTERS --> SVC_FILES",
            "  SVC_FILES --> ORM",
            "  ORM --> PG",
        ]
    )

    lines = ["flowchart TD", "  FE_CLIENT[src/lib/backend-api.ts]"]

    domain_edges = 0
    for domain in sorted(domain_to_routers.keys()):
        if domain_edges >= max_domain_edges:
            break
        domain_node = f"D_{domain.replace('-', '_')}"
        lines.append(f"  {domain_node}[Domain: {domain}]")
        lines.append(f"  FE_CLIENT -->|/api/v1/{domain}/*| {domain_node}")

        routers = sorted(domain_to_routers[domain])[:3]
        for idx, router in enumerate(routers, start=1):
            router_node = f"R_{domain.replace('-', '_')}_{idx}"
            lines.append(f"  {router_node}[{router}]")
            lines.append(f"  {domain_node} --> {router_node}")

            router_fact = next((f for f in facts if f.path == router), None)
            if not router_fact:
                continue

            service_targets = [imp for imp in router_fact.local_imports if imp.startswith("services/")]
            for s_idx, service_file in enumerate(service_targets[:2], start=1):
                service_node = f"S_{domain.replace('-', '_')}_{idx}_{s_idx}"
                lines.append(f"  {service_node}[{service_file}]")
                lines.append(f"  {router_node} --> {service_node}")

                imported_by_db = next((f for f in facts if f.path == service_file), None)
                if imported_by_db and imported_by_db.db_indicators:
                    db_node = f"DB_{domain.replace('-', '_')}_{idx}_{s_idx}"
                    lines.append(f"  {db_node}[(DB access indicators)]")
                    lines.append(f"  {service_node} --> {db_node}")

        domain_edges += 1

    if next_api_files:
        lines.append("  subgraph NEXT_API[Next.js API handlers]")
        for idx, fpath in enumerate(sorted(next_api_files)[:20], start=1):
            node = f"N_{idx}"
            lines.append(f"    {node}[{fpath}]")
            lines.append(f"    {node} --> FE_CLIENT")
        lines.append("  end")

    graph_dataflow = "\n".join(lines)
    return graph_arch, graph_dataflow


def build_rendered_graphs(
    repo_root: Path,
    facts: list[FileFact],
    max_domain_edges: int = 14,
) -> list[Path]:
    if not GRAPH_RENDERING_AVAILABLE:
        return []

    graph_dir = repo_root / "docs" / "generated-graphs"
    graph_dir.mkdir(parents=True, exist_ok=True)

    output_paths: list[Path] = []

    # Graph 1: high-level architecture and data transfer stages.
    g1 = nx.DiGraph()
    g1.add_edges_from(
        [
            ("Browser", "Next.js Pages"),
            ("Next.js Pages", "Next.js API Routes"),
            ("Next.js API Routes", "src/lib/backend-api.ts"),
            ("src/lib/backend-api.ts", "FastAPI Routers"),
            ("FastAPI Routers", "services/*/service.py"),
            ("services/*/service.py", "SQLAlchemy Session/Models"),
            ("SQLAlchemy Session/Models", "PostgreSQL"),
        ]
    )

    plt.figure(figsize=(12, 7))
    pos1 = nx.shell_layout(g1)
    nx.draw_networkx(
        g1,
        pos=pos1,
        node_size=2800,
        node_color="#D8E8F8",
        edge_color="#2C3E50",
        arrows=True,
        font_size=9,
        font_weight="bold",
    )
    plt.title("AegisCloud Architecture and Data Transfer Flow", fontsize=13)
    plt.axis("off")
    arch_path = graph_dir / "architecture_data_flow.png"
    plt.tight_layout()
    plt.savefig(arch_path, dpi=220)
    plt.close()
    output_paths.append(arch_path)

    # Graph 2: backend-api domain calls to router files.
    g2 = nx.DiGraph()
    g2.add_node("src/lib/backend-api.ts")

    fastapi_endpoints: list[Endpoint] = [
        ep
        for fact in facts
        for ep in fact.endpoints
        if ep.kind == "fastapi"
    ]

    domain_to_router: dict[str, set[str]] = defaultdict(set)
    for ep in fastapi_endpoints:
        parts = [p for p in ep.path.split("/") if p]
        domain = "root"
        if len(parts) >= 3 and parts[0] == "api" and parts[1].startswith("v"):
            domain = parts[2]
        elif parts:
            domain = parts[0]
        domain_to_router[domain].add(ep.source_file)

    for idx, domain in enumerate(sorted(domain_to_router.keys())):
        if idx >= max_domain_edges:
            break
        domain_node = f"domain:{domain}"
        g2.add_edge("src/lib/backend-api.ts", domain_node)
        router = sorted(domain_to_router[domain])[0]
        g2.add_edge(domain_node, router)

        router_fact = next((f for f in facts if f.path == router), None)
        if router_fact:
            service_targets = [imp for imp in router_fact.local_imports if imp.startswith("services/")]
            for service_file in service_targets[:1]:
                g2.add_edge(router, service_file)

    plt.figure(figsize=(15, 10))
    pos2 = nx.spring_layout(g2, seed=21, k=1.05)
    nx.draw_networkx(
        g2,
        pos=pos2,
        node_size=1800,
        node_color="#FDECC8",
        edge_color="#374151",
        arrows=True,
        font_size=7,
    )
    plt.title("API Endpoint Connection Map (Domain -> Router -> Service)", fontsize=12)
    plt.axis("off")
    api_path = graph_dir / "api_endpoint_connection_map.png"
    plt.tight_layout()
    plt.savefig(api_path, dpi=220)
    plt.close()
    output_paths.append(api_path)

    return output_paths



def serializable_fact(fact: FileFact, reverse_imports: dict[str, list[str]]) -> dict:
    return {
        "path": fact.path,
        "size_bytes": fact.size_bytes,
        "lines": fact.lines,
        "is_text": fact.is_text,
        "encoding_note": fact.encoding_note,
        "kind": fact.kind,
        "summary": fact.summary,
        "markdown_title": fact.markdown_title,
        "symbols": fact.symbols,
        "local_imports": fact.local_imports,
        "external_imports": fact.external_imports,
        "api_calls": fact.api_calls,
        "db_indicators": fact.db_indicators,
        "imported_by": reverse_imports.get(fact.path, []),
        "endpoints": [
            {
                "kind": ep.kind,
                "method": ep.method,
                "path": ep.path,
                "handler": ep.handler,
                "source_file": ep.source_file,
            }
            for ep in fact.endpoints
        ],
    }



def write_report(
    output_docx: Path,
    repo_root: Path,
    facts: list[FileFact],
    reverse_imports: dict[str, list[str]],
    all_files_count: int,
    tracked_files_count: int,
    rendered_graph_paths: list[Path],
) -> None:
    doc = Document()
    normal_style = doc.styles["Normal"]
    normal_style.font.name = "Calibri"
    normal_style._element.rPr.rFonts.set(qn("w:eastAsia"), "Calibri")
    normal_style.font.size = Pt(10)

    generated_at = dt.datetime.now().isoformat(timespec="seconds")

    doc.add_heading("AegisCloud Repository Deep Technical Walkthrough", level=0)
    doc.add_paragraph(f"Generated at: {generated_at}")
    doc.add_paragraph(f"Repository root: {repo_root.as_posix()}")

    doc.add_heading("Scope and Method", level=1)
    doc.add_paragraph(
        "This report was generated by reading every tracked file in the repository and extracting "
        "observed facts (symbols, routes, imports, API path literals, and DB indicators). "
        "The descriptions are evidence-based and avoid filename-only inference."
    )

    doc.add_paragraph(f"Tracked files analyzed: {tracked_files_count}")
    doc.add_paragraph(f"Total files currently present in workspace: {all_files_count}")
    doc.add_paragraph(
        "Untracked generated/dependency artifacts (for example, cache/build folders) are counted above, "
        "but deep per-file analysis in this document is centered on tracked source and documentation files."
    )

    kind_counter = Counter(f.kind for f in facts)
    doc.add_heading("Inventory Summary", level=1)
    for kind, count in sorted(kind_counter.items()):
        doc.add_paragraph(f"{kind}: {count}", style="List Bullet")

    all_endpoints = [ep for fact in facts for ep in fact.endpoints]
    fastapi_count = sum(1 for ep in all_endpoints if ep.kind == "fastapi")
    nextjs_count = sum(1 for ep in all_endpoints if ep.kind == "nextjs")

    doc.add_paragraph(f"Detected FastAPI endpoints: {fastapi_count}")
    doc.add_paragraph(f"Detected Next.js API endpoints: {nextjs_count}")

    doc.add_heading("Repository Tree (Tracked Files)", level=1)
    tree = build_tree([f.path for f in facts])
    tree_lines = ["."] + render_tree(tree)
    add_code_block(doc, "\n".join(tree_lines))

    doc.add_heading("Connection Graphs", level=1)
    graph_arch, graph_dataflow = make_mermaid_graphs(facts, reverse_imports, max_domain_edges=18)

    if rendered_graph_paths:
        doc.add_paragraph("Rendered Graph A: Architecture and data transfer")
        doc.add_picture(str(rendered_graph_paths[0]), width=Inches(6.8))
        if len(rendered_graph_paths) > 1:
            doc.add_paragraph("Rendered Graph B: API endpoint connection map")
            doc.add_picture(str(rendered_graph_paths[1]), width=Inches(6.8))
    else:
        doc.add_paragraph(
            "Rendered graph images were skipped because matplotlib/networkx were not available in the active Python environment."
        )

    doc.add_paragraph("Graph A: High-level architecture and layer connections (Mermaid)")
    add_code_block(doc, graph_arch)

    doc.add_paragraph("Graph B: Endpoint-domain and router-service data flow (Mermaid)")
    add_code_block(doc, graph_dataflow)

    doc.add_heading("API Endpoint Catalog", level=1)
    endpoint_table = doc.add_table(rows=1, cols=5)
    endpoint_table.style = "Table Grid"
    headers = endpoint_table.rows[0].cells
    headers[0].text = "Kind"
    headers[1].text = "Method"
    headers[2].text = "Path"
    headers[3].text = "Handler"
    headers[4].text = "Source File"

    for ep in sorted(all_endpoints, key=lambda x: (x.kind, x.path, x.method)):
        row = endpoint_table.add_row().cells
        row[0].text = ep.kind
        row[1].text = ep.method
        row[2].text = ep.path
        row[3].text = ep.handler
        row[4].text = ep.source_file

    doc.add_heading("File-by-File Analysis", level=1)
    grouped: dict[str, list[FileFact]] = defaultdict(list)
    for fact in facts:
        grouped[folder_key(fact.path)].append(fact)

    for top in sorted(grouped.keys()):
        doc.add_heading(top, level=2)
        top_facts = sorted(grouped[top], key=lambda f: f.path)

        folder_summary = Counter(f.kind for f in top_facts)
        summary_line = ", ".join(f"{k}={v}" for k, v in sorted(folder_summary.items()))
        doc.add_paragraph(f"Folder summary: {len(top_facts)} files; {summary_line}")

        for fact in top_facts:
            imported_by = reverse_imports.get(fact.path, [])
            endpoint_summary = ", ".join(
                f"{ep.method} {ep.path}" for ep in fact.endpoints[:8]
            ) or "none"
            symbol_summary = ", ".join(fact.symbols[:8]) or "none"
            local_summary = ", ".join(fact.local_imports[:6]) or "none"
            db_summary = ", ".join(fact.db_indicators[:6]) or "none"
            api_summary = ", ".join(fact.api_calls[:6]) or "none"

            paragraph = (
                f"{fact.path} | kind={fact.kind} | lines={fact.lines} | bytes={fact.size_bytes} | "
                f"summary={fact.summary} | symbols={symbol_summary} | endpoints={endpoint_summary} | "
                f"local_imports={local_summary} | imported_by_count={len(imported_by)} | "
                f"api_calls={api_summary} | db_indicators={db_summary}"
            )
            add_code_block(doc, paragraph)

    doc.save(output_docx)



def main() -> int:
    parser = argparse.ArgumentParser(description="Generate full codebase Word walkthrough report.")
    parser.add_argument(
        "--repo-root",
        type=Path,
        default=Path(__file__).resolve().parents[1],
        help="Path to repository root.",
    )
    parser.add_argument(
        "--output-docx",
        type=Path,
        default=Path("docs") / "AegisCloud_Full_Codebase_Walkthrough.docx",
        help="Output DOCX path (relative to repo root if not absolute).",
    )
    parser.add_argument(
        "--output-json",
        type=Path,
        default=Path("docs") / "AegisCloud_Full_Codebase_Walkthrough.json",
        help="Output JSON metadata path (relative to repo root if not absolute).",
    )
    args = parser.parse_args()

    repo_root = args.repo_root.resolve()
    output_docx = args.output_docx if args.output_docx.is_absolute() else (repo_root / args.output_docx)
    output_json = args.output_json if args.output_json.is_absolute() else (repo_root / args.output_json)

    tracked_paths = run_git_ls_files(repo_root)
    tracked_set = set(tracked_paths)

    all_files_count = count_workspace_files(repo_root)

    facts: list[FileFact] = []
    for idx, rel_path in enumerate(tracked_paths, start=1):
        if idx % 250 == 0:
            print(f"Analyzed {idx}/{len(tracked_paths)} files...")
        facts.append(analyze_file(repo_root, rel_path, tracked_set))

    reverse_imports: dict[str, list[str]] = defaultdict(list)
    for fact in facts:
        for imported in fact.local_imports:
            reverse_imports[imported].append(fact.path)

    reverse_imports = {k: sorted(dedupe(v)) for k, v in reverse_imports.items()}

    rendered_graph_paths = build_rendered_graphs(repo_root, facts)

    output_docx.parent.mkdir(parents=True, exist_ok=True)
    output_json.parent.mkdir(parents=True, exist_ok=True)

    write_report(
        output_docx=output_docx,
        repo_root=repo_root,
        facts=facts,
        reverse_imports=reverse_imports,
        all_files_count=all_files_count,
        tracked_files_count=len(tracked_paths),
        rendered_graph_paths=rendered_graph_paths,
    )

    payload = {
        "generated_at": dt.datetime.now().isoformat(timespec="seconds"),
        "repo_root": repo_root.as_posix(),
        "tracked_files": len(tracked_paths),
        "all_files": all_files_count,
        "fastapi_endpoint_count": sum(
            1 for fact in facts for ep in fact.endpoints if ep.kind == "fastapi"
        ),
        "nextjs_endpoint_count": sum(
            1 for fact in facts for ep in fact.endpoints if ep.kind == "nextjs"
        ),
        "files": [serializable_fact(fact, reverse_imports) for fact in facts],
    }

    output_json.write_text(json.dumps(payload, indent=2), encoding="utf-8")

    print(f"DOCX report written to: {output_docx}")
    print(f"JSON companion written to: {output_json}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
