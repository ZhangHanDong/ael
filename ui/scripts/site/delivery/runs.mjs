// Static, reviewed reports only. Never scan a developer's evidence directory.
import { createHash } from 'node:crypto';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { gunzipSync } from 'node:zlib';
import reports from '../../../src/delivery/archive-digests.json' with { type: 'json' };

export function publishExamples(docs) {
  const out = join(docs, 'runs');
  mkdirSync(out, { recursive: true });
  for (const [name, hash] of Object.entries(reports)) {
    const source = new URL(`./${name}.json.gz`, import.meta.url);
    const report = gunzipSync(readFileSync(source), { maxOutputLength: 16 << 20 });
    if (createHash('sha256').update(report).digest('hex') !== hash)
      throw new Error(`Unexpected archived report for ${name}`);
    writeFileSync(join(out, `${name}.json`), report);
  }
}
