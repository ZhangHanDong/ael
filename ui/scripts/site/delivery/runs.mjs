// Static, reviewed reports only. Never scan a developer's evidence directory.
import { createHash } from 'node:crypto';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { gunzipSync } from 'node:zlib';

const reports = {
  ael: '6b195c2d1ded178b9a3ae53ad87742f603ecec8de6ed4edc738beed42936bb54',
  tokio: '21cc54e243a19e749489834bd8b21dcbb1d9bd672553fd2db499b1c56ca3dadc',
  'tokio-before': 'f9aeb4033418c5622a040533a775ce335a5040ec8be58c23a4ba16a412a60d86',
};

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
