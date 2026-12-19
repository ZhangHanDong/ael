ael assurance verify "$runs/both" --require-complete
ael assurance history "$runs"
printf '%s\n' "$runs/both/report.json"
