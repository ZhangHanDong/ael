// Static, reviewed reports only. Never scan a developer's evidence directory.
import { createHash } from 'node:crypto';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { gunzipSync } from 'node:zlib';
import reports from '../../../src/delivery/archive-digests.json' with { type: 'json' };

export function checkedExample(name) {
  const source = new URL(`./${name}.json.gz`, import.meta.url);
  const report = gunzipSync(readFileSync(source), { maxOutputLength: 16 << 20 });
  if (createHash('sha256').update(report).digest('hex') !== reports[name])
    throw new Error(`Unexpected archived report for ${name}`);
  return report;
}

export function publishExamples(docs) {
  const out = join(docs, 'runs');
  mkdirSync(out, { recursive: true });
  for (const name of Object.keys(reports)) {
    writeFileSync(join(out, `${name}.json`), checkedExample(name));
  }
}
