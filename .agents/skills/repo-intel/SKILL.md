---
name: repo-intel
description: Use a compact repository index to reduce repeated whole-repo exploration before edits. Trigger when working in this repository and you need to orient on routes, module boundaries, request flow, likely edit targets, or cross-file impact before making changes.
---

When working in this repository:

1. Read `.repo-intel/map.md` first when it exists.
2. Read only the relevant entries from `.repo-intel/index.json`.
3. Use the index to shortlist files.
4. Verify real source code before editing.
5. If `.repo-intel/` is missing or empty, run:
   `python .agents/skills/repo-intel/scripts/bootstrap_repo_intel.py`
6. After edits, run:
   `python .agents/skills/repo-intel/scripts/refresh_repo_intel.py`
7. If source conflicts with the index, trust source and treat the conflicting entry as stale.
8. Do not broadly scan unrelated folders unless the index is missing or clearly stale.
9. Keep the index small. Prefer file-level routing metadata over verbose architectural prose.

Artifact roles:

- `index.json`: compact machine-readable file summaries and relationships.
- `map.md`: human-readable repo map for entry points, route surface, data flow, and risky areas.
- `touched.json`: last refresh scope for changed files and immediate neighbors.
- `ledger.md`: short append-only refresh record.
