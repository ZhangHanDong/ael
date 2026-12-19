ael assurance audit --plan plan.json \
  --expect expectations.json --require-complete
ael assurance collect --plan plan.json --reuse "$runs/pilot" \
  --out "$runs/both" --require-complete
cat "$runs/both/receipts.json"
