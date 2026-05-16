#!/usr/bin/env python
from __future__ import annotations

import sys
from collections import defaultdict
from datetime import datetime, timezone
from pathlib import Path


SCRIPT_DIR = Path(__file__).resolve().parent
if str(SCRIPT_DIR) not in sys.path:
    sys.path.insert(0, str(SCRIPT_DIR))

import bootstrap_repo_intel as intel


def load_existing_index() -> dict:
    if not intel.INDEX_PATH.exists():
        return intel.bootstrap()
    return intel.load_index()


def parse_iso_timestamp(value: str | None) -> datetime | None:
    if not value:
        return None
    try:
        return datetime.fromisoformat(value.replace("Z", "+00:00"))
    except ValueError:
        return None


def git_changed_paths(previous_head: str | None) -> tuple[bool, set[str]]:
    changed: set[str] = set()
    current_head = intel.current_head_commit()
    if current_head == "working-tree":
        return False, set()
    if previous_head and previous_head not in {current_head, "working-tree"}:
        changed.update(
            intel.normalize_posix(path)
            for path in intel.git_output("diff", "--name-only", f"{previous_head}..{current_head}", check=False).splitlines()
            if path.strip()
        )
    changed.update(
        intel.normalize_posix(path)
        for path in intel.git_output("diff", "--name-only", "HEAD", "--", check=False).splitlines()
        if path.strip()
    )
    changed.update(
        intel.normalize_posix(path)
        for path in intel.split_nul(intel.git_output("ls-files", "--others", "--exclude-standard", "-z", check=False))
    )
    return True, {path for path in changed if path}


def filesystem_changed_paths(
    candidate_files: list[str],
    *,
    last_refresh_at: str | None,
) -> set[str]:
    changed: set[str] = set()
    last_refresh_time = parse_iso_timestamp(last_refresh_at)
    if last_refresh_time is None:
        return set(candidate_files)
    if last_refresh_time.tzinfo is None:
        last_refresh_time = last_refresh_time.replace(tzinfo=timezone.utc)
    for relative_path in candidate_files:
        try:
            modified_at = datetime.fromtimestamp(
                (intel.REPO_ROOT / relative_path).stat().st_mtime,
                tz=timezone.utc,
            )
        except FileNotFoundError:
            changed.add(relative_path)
            continue
        if modified_at > last_refresh_time.astimezone(timezone.utc):
            changed.add(relative_path)
    return changed


def build_api_maps(entries: dict[str, dict]) -> tuple[dict[str, set[str]], dict[str, set[str]]]:
    defined: dict[str, set[str]] = defaultdict(set)
    called: dict[str, set[str]] = defaultdict(set)
    for path, entry in entries.items():
        for route in entry.get("defines_routes", []):
            _, _, route_path = route.partition(" ")
            if route_path:
                defined[intel.canonical_route_path(route_path)].add(path)
        for api_path in entry.get("calls_apis", []):
            if isinstance(api_path, str) and api_path.startswith("/"):
                called[intel.canonical_route_path(api_path)].add(path)
    return defined, called


def expand_neighbors(changed_paths: set[str], entries: dict[str, dict]) -> set[str]:
    neighbors: set[str] = set()
    defined_api_map, called_api_map = build_api_maps(entries)
    test_files = [path for path, entry in entries.items() if entry.get("kind") == "test"]
    for changed_path in changed_paths:
        entry = entries.get(changed_path)
        if not entry:
            continue
        neighbors.update(entry.get("imports", []))
        neighbors.update(entry.get("imported_by", []))
        for route in entry.get("defines_routes", []):
            _, _, route_path = route.partition(" ")
            neighbors.update(called_api_map.get(intel.canonical_route_path(route_path), set()))
        for api_path in entry.get("calls_apis", []):
            if isinstance(api_path, str) and api_path.startswith("/"):
                neighbors.update(defined_api_map.get(intel.canonical_route_path(api_path), set()))
        path = intel.PurePosixPath(changed_path)
        if path.name == "service.py":
            sibling = path.with_name("models.py").as_posix()
            if sibling in entries:
                neighbors.add(sibling)
        if path.name == "models.py":
            sibling = path.with_name("service.py").as_posix()
            if sibling in entries:
                neighbors.add(sibling)
        stem = path.stem.replace("route", "").replace("page", "").strip("_-")
        if stem:
            for test_file in test_files:
                if stem in intel.PurePosixPath(test_file).stem:
                    neighbors.add(test_file)
    return {path for path in neighbors if path and path not in changed_paths}


def stale_uncertain_dependents(
    existing_entries: dict[str, dict],
    *,
    changed_paths: set[str],
    refreshed_paths: set[str],
    refreshed_index: dict[str, dict],
) -> list[str]:
    # Deleted or heavily changed files can invalidate nearby callers even if they were not refreshed.
    stale_paths: set[str] = set()
    for changed_path in changed_paths:
        previous_entry = existing_entries.get(changed_path)
        if not previous_entry:
            continue
        stale_paths.update(previous_entry.get("imported_by", []))
        stale_paths.update(
            related
            for related in previous_entry.get("related_files", [])
            if related.startswith(("src/app/api/", "apps/api/app/api/routers/", "services/"))
        )
    stale_paths.difference_update(refreshed_paths)
    stale_paths = {path for path in stale_paths if path in refreshed_index.get("entries", {})}
    for path in stale_paths:
        refreshed_index["entries"][path]["confidence"] = "stale"
    return sorted(stale_paths)


def main() -> int:
    existing_index = load_existing_index()
    previous_head = existing_index.get("head_commit")
    previous_touched = {}
    if intel.TOUCHED_PATH.exists():
        try:
            previous_touched = intel.json.loads(intel.TOUCHED_PATH.read_text(encoding="utf-8"))
        except Exception:
            previous_touched = {}
    current_head = intel.current_head_commit()
    current_candidates = intel.list_candidate_files(include_untracked=True)
    current_candidate_set = set(current_candidates)

    used_git, raw_changed = git_changed_paths(previous_head)
    if not used_git:
        raw_changed = filesystem_changed_paths(
            current_candidates,
            last_refresh_at=previous_touched.get("updated_at"),
        )
    changed_paths = {
        path
        for path in raw_changed
        if intel.should_index_path(path) or path in existing_index.get("entries", {})
    }

    if not changed_paths:
        touched_payload = {
            "schema_version": 1,
            "updated_at": intel.now_iso(),
            "head_commit": current_head,
            "last_refresh": {
                "reason": "refresh",
                "change_source": "git" if used_git else "filesystem-mtime",
                "changed_files": [],
                "neighbor_files": [],
                "refreshed_files": [],
                "stale_marked_files": [],
                "index_size": existing_index.get("entry_count", 0),
            },
        }
        intel.write_bundle(
            existing_index,
            touched_payload=touched_payload,
            ledger_line=f"{intel.now_iso()} refresh at {current_head[:12]} found no touched files.",
        )
        print("No touched files; repo intel left unchanged.")
        return 0

    package_aliases = intel.load_package_aliases(current_candidates)
    module_lookup = intel.build_python_module_lookup(current_candidates)
    provisional_entries = {
        path: intel.deepcopy(entry)
        for path, entry in existing_index.get("entries", {}).items()
        if path in current_candidate_set
    }
    for changed_path in sorted(changed_paths):
        if changed_path not in current_candidate_set:
            provisional_entries.pop(changed_path, None)
            continue
        try:
            provisional_entries[changed_path] = intel.analyze_path(
                changed_path,
                head_commit=current_head,
                package_aliases=package_aliases,
                module_lookup=module_lookup,
            )
        except Exception:
            previous = provisional_entries.get(changed_path)
            if previous:
                stale_entry = intel.deepcopy(previous)
                stale_entry["confidence"] = "stale"
                provisional_entries[changed_path] = stale_entry
    intel.rebuild_relationships(provisional_entries)

    neighbor_paths = expand_neighbors(changed_paths, provisional_entries)
    target_paths = changed_paths | neighbor_paths
    refreshed_index = intel.update_index_entries(
        existing_index,
        candidate_files=current_candidates,
        target_paths=target_paths,
        head_commit=current_head,
    )
    stale_marked_paths = stale_uncertain_dependents(
        existing_index.get("entries", {}),
        changed_paths=changed_paths,
        refreshed_paths=target_paths,
        refreshed_index=refreshed_index,
    )

    touched_payload = {
        "schema_version": 1,
        "updated_at": intel.now_iso(),
        "head_commit": current_head,
        "last_refresh": {
            "reason": "refresh",
            "change_source": "git" if used_git else "filesystem-mtime",
            "changed_files": sorted(changed_paths),
            "neighbor_files": sorted(neighbor_paths),
            "refreshed_files": sorted(target_paths),
            "stale_marked_files": stale_marked_paths,
            "index_size": refreshed_index["entry_count"],
        },
    }
    intel.write_bundle(
        refreshed_index,
        touched_payload=touched_payload,
        ledger_line=(
            f"{intel.now_iso()} refresh at {current_head[:12]} updated "
            f"{len(changed_paths)} changed file(s), {len(neighbor_paths)} neighbor(s), "
            f"and marked {len(stale_marked_paths)} dependent file(s) stale."
        ),
    )
    print(
        f"Refreshed {len(target_paths)} file(s): "
        f"{len(changed_paths)} changed, {len(neighbor_paths)} neighbors, "
        f"{len(stale_marked_paths)} stale dependents."
    )
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
