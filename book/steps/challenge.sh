node -e '
  const copy = require(process.argv[1])
  copy.commitments[0].forbidden_outcome = "The invoice is empty."
  console.log(JSON.stringify(copy))
' "$lab/reviewed.json" > "$lab/candidate.json"

ael assurance intent --plan plan.json --intents "$lab/candidate.json" \
  --require-complete
ael assurance intent --plan plan.json --intents "$lab/candidate.json" \
  --baseline "$lab/reviewed.json" --require-complete || test "$?" -eq 1
