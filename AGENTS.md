Consult `.repo-intel/map.md` and the relevant entries in `.repo-intel/index.json` before broad repo exploration.

Use `.repo-intel/` as a routing layer, not as a substitute for reading source.

Shortlist files from the index, then verify the real source before making edits.

If the index is missing, bootstrap it with:
`python .agents/skills/repo-intel/scripts/bootstrap_repo_intel.py`

If source conflicts with the index, trust source and treat the conflicting index entry as stale.

After edits, refresh touched files only with:
`python .agents/skills/repo-intel/scripts/refresh_repo_intel.py`

Do not rescan unrelated folders unless `.repo-intel/` is missing or clearly stale.

Keep summaries compact. Favor file-level routing metadata over verbose prose.
