#!/usr/bin/env bash
# Combine the pinned upstream and example spec, then apply any local overlay
# patch atomically so the spec, lock and additional tests stay together.
set -euo pipefail

dest=${1:?usage: hydrate-pages-demo.sh <destination> [showcase-id]}
registry="$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")" && pwd)/showcase-registry.json"

fetch() {
  local root=$1 repository=$2 rev=$3
  git -C "$root" init --quiet
  git -C "$root" fetch --quiet --depth=1 "https://github.com/$repository.git" "$rev"
  git -C "$root" checkout --quiet --detach FETCH_HEAD
}

mkdir -p "$dest"
specs=$(mktemp -d)
trap 'rm -rf "$specs"' EXIT
fetch "$specs" 0xff-ai/ael-examples "$(node -p "require(process.argv[1]).specSha" "$registry")"

node -e '
const entries = Object.entries(require(process.argv[1]).upstreams);
const selected = entries.filter(([, item]) => !process.argv[2] || item.showcaseId === process.argv[2]);
if (!selected.length) throw new Error("Unknown showcase " + process.argv[2]);
for (const [repository, { upstreamSha, overlay, showcaseId }] of selected)
  console.log(showcaseId, repository, upstreamSha, overlay.subdirectory, overlay.patch ?? "");
' "$registry" "${2:-}" | while read -r id repository rev spec patch; do
  mkdir "$dest/$id"
  fetch "$dest/$id" "$repository" "$rev"
  cp -R "$specs/$spec" "$dest/$id/.ael"
  if [[ -n "$patch" ]]; then
    git -C "$dest/$id" apply --whitespace=error "${registry%/*}/$patch"
  fi
  if [[ -f "$dest/$id/.ael/ael.lock" && ! -f "$dest/$id/.ael/ael.pins" ]]; then
    mv "$dest/$id/.ael/ael.lock" "$dest/$id/.ael/ael.pins"
  fi
done
