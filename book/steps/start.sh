kit="$PWD/scripts/book/orders"
lab=$(mktemp -d "${TMPDIR:-/tmp}/ael-order.XXXXXXXX")
runs="$lab/runs"
mkdir "$lab/orders" "$runs"
cd "$lab/orders"
git init -q
cp "$kit/split.mjs" "$kit/pilot.mjs" "$kit/full.mjs" .
git add split.mjs pilot.mjs full.mjs
git -c commit.gpgSign=false -c user.name=Reader -c user.email=reader@example.invalid \
  commit -qm 'Start with two observable cases'
ael init --name orders
