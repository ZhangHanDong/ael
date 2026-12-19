ael assurance audit --plan "$lab/partial.json" \
  --expect expectations.json --require-complete || test "$?" -eq 1
ael assurance collect --plan "$lab/partial.json" \
  --out "$runs/pilot" --require-complete || test "$?" -eq 1
