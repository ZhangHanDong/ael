#!/usr/bin/env bash
# Combine the pinned upstream and example spec, then apply any local overlay
# patch atomically so the spec, lock and additional tests stay together.
set -euo pipefail

dest=${1:?usage: hydrate-pages-demo.sh <destination> [showcase-id]}
registry="$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")" && pwd)/showcase-registry.json"

fetch() {
  local root=$1 repository=$2 rev=$3
  git -C "$root" init --quiet
  git -C "$root" fetch --quiet --depth=1 --no-tags "$repository" "$rev"
  git -C "$root" checkout --quiet --detach FETCH_HEAD
  test "$(git -C "$root" rev-parse HEAD)" = "$rev"
}

mkdir -p "$dest"
specs=$(mktemp -d)
trap 'rm -rf "$specs"' EXIT

node -e '
// Variants have independent declarations and archived runs at the same commit.
const entries = Object.entries(require(process.argv[1]).upstreams)
  .flatMap(([repo, item]) => [item, ...(item.variants ?? [])].map(({ showcaseId, overlay }) =>
    [repo, { showcaseId, overlay, upstreamSha: item.upstreamSha }]));
const selected = entries.filter(([, item]) => !process.argv[2] || item.showcaseId === process.argv[2]);
if (!selected.length) throw new Error("Unknown showcase " + process.argv[2]);
for (const [repository, { upstreamSha, overlay, showcaseId }] of selected)
  console.log(showcaseId, repository, upstreamSha, overlay.local ?? "-", overlay.subdirectory ?? "-", overlay.patch ?? "");
' "$registry" "${2:-}" | while read -r id repository rev local_dir spec patch; do
  mkdir "$dest/$id"
  source_url="https://github.com/$repository.git"
  if [[ "$repository" == makepad/relax && -n "${AEL_RELAX_SOURCE:-}" ]]; then
    source_url=$(cd -- "$AEL_RELAX_SOURCE" && pwd -P)
  fi
  fetch "$dest/$id" "$source_url" "$rev"
  if [[ "$local_dir" != - ]]; then
    # Keep the overlay beside its runner. Hydration never executes the checkout.
    example="${registry%/*}/$local_dir"
    mkdir "$dest/$id/.ael" "$dest/$id/ael-checks"
    cp "$example"/overlay/{kcl.mod,system.k,ael.pins} "$dest/$id/.ael/"
    cp "$example"/checks/* "$dest/$id/ael-checks/"
  else
    if [[ ! -d "$specs/.git" ]]; then
      fetch "$specs" https://github.com/0xff-ai/ael-examples.git "$(node -p "require(process.argv[1]).specSha" "$registry")"
    fi
    cp -R "$specs/$spec" "$dest/$id/.ael"
  fi
  if [[ -n "$patch" ]]; then
    git -C "$dest/$id" apply --whitespace=error "${registry%/*}/$patch"
  fi
  if [[ -f "$dest/$id/.ael/ael.lock" && ! -f "$dest/$id/.ael/ael.pins" ]]; then
    mv "$dest/$id/.ael/ael.lock" "$dest/$id/.ael/ael.pins"
  fi
  # Patches address the original text. Translate only the fresh copy after applying them.
  node "${registry%/*}/showcase/bindings.mjs" "$dest/$id/.ael"
done
