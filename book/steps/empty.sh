ael assurance --json > "$lab/empty.json" || test "$?" -eq 1
node -p "require(process.argv[1]).assurance.coverage" "$lab/empty.json"
