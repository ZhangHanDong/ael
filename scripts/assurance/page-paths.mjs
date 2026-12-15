import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, readFileSync, readdirSync, realpathSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';

test('Pages export preserves repository links and redacts host paths', (t) => {
  const root = realpathSync(mkdtempSync(join(tmpdir(), 'ael-page-')));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  const out = join(root, 'public');
  const repo = join(root, 'demo');
  const spec = join(repo, '.ael');
  mkdirSync(spec, { recursive: true });
  writeFileSync(join(spec, 'kcl.mod'),
    '[package]\nname = "demo"\nedition = "v0.13.3"\nversion = "0.1.0"\n[dependencies]\nael = { path = ".gen/ael" }\n');
  const paths = [
    '/Users', '/home', '/tmp', '/private/tmp', '/var/tmp', '/github/workspace',
    '/data', '/data1', '/mnt', '/root', '/workspace', '/workspaces',
  ].map((prefix) => prefix + '/ael-host-canary/secret.rs');
  const text = ['links', join(repo, 'safe.rs'), ...paths].join(' ');
  writeFileSync(join(spec, 'system.k'), 'import ael\nael.Component("demo") { title = "Links", statement = ' +
    JSON.stringify(text) + ' }\n');
  execFileSync('git', ['init', '-q', repo]);
  execFileSync(process.execPath, ['ui/scripts/export-static-demo.mjs', '--workspace', 'self=' + repo, '--out', out],
    { env: { ...process.env, AEL_NO_DAEMON: '1' }, timeout: 60000 });
  const json = (name) => readFileSync(join(out, name), 'utf8');
  const graph = JSON.parse(json('w/self/graph.json'));
  assert.equal(graph.matches[0].entity.statement, 'links safe.rs' + ' [local path]'.repeat(paths.length));
  const files = readdirSync(out, { recursive: true }).filter((path) => path.endsWith('.json'));
  assert.ok(files.includes('w/self/check.json'));
  assert.ok(files.includes('w/self/entity/0.json'));
  for (const file of files) {
    const snapshot = json(file);
    assert.ok(!snapshot.includes(root) && !snapshot.includes('ael-host-canary'), file);
  }
});
