cp "$kit/intents.json" "$lab/reviewed.json"
ael assurance intent --plan plan.json --intents "$lab/reviewed.json" \
  --require-complete
