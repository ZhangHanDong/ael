node --input-type=module -e '
  import { remaining } from "./split.mjs"
  console.log(4 + remaining(64, 4))
'
ael assurance collect --plan plan.json --out "$runs/bad" \
  --require-complete || test "$?" -eq 1
node -p "require(process.argv[1]).assurance.claims.map(c => c.status)" \
  "$runs/bad/report.json"
