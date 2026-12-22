ael assurance verify "$runs/both" --require-complete \
  --json > "$lab/stale.json" || test "$?" -eq 1
node -p "require(process.argv[1]).assurance.coverage" "$lab/stale.json"
ael assurance impact --from "$runs/both" --plan plan.json
ael assurance diff --from "$runs/both" --plan plan.json --graph-base HEAD \
  --require-complete --json > "$lab/forecast.json"
node -p "require(process.argv[1]).checks.map(c => c.disposition)" "$lab/forecast.json"
