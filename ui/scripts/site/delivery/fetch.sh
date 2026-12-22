#!/usr/bin/env bash
# Only called for a successful main push to the same repository and SHA.
set -euo pipefail
[[ "$GITHUB_REPOSITORY" == ZhangHanDong/ael && "$GITHUB_SHA" =~ ^[0-9a-f]{40}$ ]]
[[ "$RUN_ID" =~ ^[1-9][0-9]*$ && "$RUN_ATTEMPT" =~ ^[1-9][0-9]*$ ]]

dir=$(mktemp -d "$RUNNER_TEMP/delivery.XXXXXXXX")
trap 'rm -rf "$dir"' EXIT
api="repos/$GITHUB_REPOSITORY/actions"
gh api "$api/runs/$RUN_ID/artifacts?per_page=100" > "$dir/list.json"
jq -e --arg name "ael-delivery-$RUN_ID-$RUN_ATTEMPT" --arg sha "$GITHUB_SHA" --arg run "$RUN_ID" '
  [.artifacts[] | select(.name == $name)] |
  if length == 0 then {missing:true}
  elif length == 1 then .[0] | select(
    (.workflow_run.id | tostring) == $run and .workflow_run.head_sha == $sha and
    .workflow_run.head_branch == "main" and .workflow_run.repository_id == .workflow_run.head_repository_id and
    .expired == false and .size_in_bytes > 0 and .size_in_bytes <= 32768 and
    (.digest | test("^sha256:[0-9a-f]{64}$")) and (.id | type) == "number"
  ) else error("ambiguous delivery summary") end' "$dir/list.json" > "$dir/meta.json"
if jq -e .missing "$dir/meta.json" >/dev/null; then
  # Retrying just a platform job need not have run the producer this attempt.
  echo "::notice::This attempt has no matching CI summary. Publishing without a verdict."
  exit 0
fi
id=$(jq -r .id "$dir/meta.json")
gh api "$api/artifacts/$id/zip" > "$dir/summary.zip"
python3 - "$dir" <<'PY'
import hashlib
import json
import sys
import zipfile
from pathlib import Path

folder = Path(sys.argv[1])
meta = json.loads((folder / "meta.json").read_text())
archive = folder / "summary.zip"
if archive.stat().st_size != meta["size_in_bytes"] or "sha256:" + hashlib.sha256(archive.read_bytes()).hexdigest() != meta["digest"]:
    raise ValueError("CI summary digest or size mismatch")
# Do not extract artifact paths or follow links. Parse a single bounded member.
with zipfile.ZipFile(archive) as bundle:
    if bundle.namelist() != ["summary.json"] or bundle.infolist()[0].file_size > 16384:
        raise ValueError("Unexpected CI summary archive")
    (folder / "summary.json").write_bytes(bundle.read("summary.json"))
PY
node ui/scripts/site/delivery/published.mjs attach "$dir/summary.json"
