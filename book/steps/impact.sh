ael assurance verify "$runs/both" --require-complete \
  --json > "$lab/stale.json" || test "$?" -eq 1
node -p "require(process.argv[1]).assurance.coverage" "$lab/stale.json"
ael assurance impact --from "$runs/both" --plan plan.json
