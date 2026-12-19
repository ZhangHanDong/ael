node --input-type=module -e '
  import { remaining } from "./split.mjs"
  console.log(remaining(64, 4), remaining(64, 64))
'
node --test pilot.mjs full.mjs
