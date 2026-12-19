cp "$kit/plan.json" "$kit/expectations.json" .
node -e '
  const plan = require("./plan.json")
  plan.checks = plan.checks.slice(0, 1)
  console.log(JSON.stringify(plan))
' > "$lab/partial.json"
