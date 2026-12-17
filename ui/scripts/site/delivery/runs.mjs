// Static, reviewed reports only. Never scan a developer's evidence directory.
import { createHash } from 'node:crypto';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { gunzipSync } from 'node:zlib';

const reports = {
  ael: '7775819601a1b56091fccd685a142db024223407e58f543e2d4877db68b97351',
  tokio: 'b19d47a7f848a2f417f5be4b6c83ab1fe689ce35d9737ee912fd25e926d2dc0f',
  'tokio-before': '81e5d3d19e786c22251e8f84b96b1b0518112e06654e7650711f3a82a1b4ead9',
  relax: 'df0af0e96bd8777a5a64e5ccc6e3ef65cf3b137788117bc9673d9f57eb3856a3',
  'relax-before': 'cfce44dc7f685bcba486a2188d28e2d3978e04060dd65ddd748888a0a65a7dbf',
  'relax-lab': 'af5871987967db47ca36570c23d1d74bbea061b9b88c4c29c915d1456c0029fe',
  'relax-lab-before': 'fe332b5b2c15986118efe9a4f40edf4b1a75fa3e30a823a0ea61aeaf877aaa32',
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
