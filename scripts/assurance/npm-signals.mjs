import assert from 'node:assert/strict';
import { spawn, spawnSync } from 'node:child_process';
import { once } from 'node:events';
import { copyFileSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';

test('npm wrapper preserves exit codes and forwards termination signals', async (t) => {
  const root = mkdtempSync(join(tmpdir(), 'ael-npm-'));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  const scope = join(root, 'node_modules', '@0xff-ai');
  const launcher = join(scope, 'ael', 'bin');
  const suffix = process.platform === 'linux' ? '-gnu' : '';
  const native = join(scope, ['ael', process.platform, process.arch].join('-') + suffix, 'bin');
  for (const dir of [launcher, native]) mkdirSync(dir, { recursive: true });
  const wrapper = join(launcher, 'ael.mjs');
  copyFileSync('npm/ael/bin/ael.js', wrapper);
  writeFileSync(join(native, 'ael'),
    '#!/bin/sh\nif [ "$1" = exit ]; then exit "$2"; fi\necho "$$"\nexec sleep 30\n',
    { mode: 0o755 });
  for (const code of [0, 1, 2, 3, 37]) {
    const result = spawnSync(process.execPath, [wrapper, 'exit', String(code)], { timeout: 10000 });
    assert.equal(result.status, code, result.stderr?.toString());
    assert.equal(result.signal, null);
  }
  for (const signal of ['SIGINT', 'SIGTERM', 'SIGHUP']) {
    const proc = spawn(process.execPath, [wrapper], { stdio: ['ignore', 'pipe', 'inherit'] });
    const closed = once(proc, 'exit');
    let pid;
    try {
      const [ready] = await once(proc.stdout, 'data', { signal: AbortSignal.timeout(10000) });
      pid = Number(ready.toString().trim());
      assert.ok(Number.isSafeInteger(pid) && pid > 1);
      const exited = once(proc, 'exit', { signal: AbortSignal.timeout(10000) });
      assert.ok(proc.kill(signal));
      assert.deepEqual(await exited, [null, signal]);
      assert.throws(() => process.kill(pid, 0), { code: 'ESRCH' });
      pid = undefined;
    } finally {
      if (proc.exitCode === null && proc.signalCode === null) proc.kill('SIGKILL');
      if (pid > 1) {
        try { process.kill(pid, 'SIGKILL'); }
        catch (error) { if (error.code !== 'ESRCH') throw error; }
      }
      await closed;
    }
  }
});
