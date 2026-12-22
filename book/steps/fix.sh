ael contract split.mjs
cp "$kit/split.mjs" split.mjs
git diff --exit-code -- split.mjs
ael check --strict
ael assurance verify "$runs/both" --require-complete
ael assurance collect --plan plan.json --out "$runs/fixed" --require-complete
ael assurance history "$runs"
ael assurance diff --from "$runs/bad" --to "$runs/fixed" --json > "$lab/recorded.json"
node -p "require(process.argv[1]).totals" "$lab/recorded.json"
