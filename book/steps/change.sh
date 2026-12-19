ael contract split.mjs
node --input-type=module <<'JS'
import { readFileSync, writeFileSync } from 'node:fs';
const file = 'split.mjs';
const old = readFileSync(file, 'utf8');
const faulty = old.replace('return total - pilot;',
  'return pilot === total ? 0 : total;');
if (old === faulty) throw Error('Unexpected starting point');
writeFileSync(file, faulty);
JS
git diff -- split.mjs
ael check --strict
node --test full.mjs
