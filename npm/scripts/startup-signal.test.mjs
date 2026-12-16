import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { copyFileSync, mkdirSync, mkdtempSync, readFileSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';

test('a termination signal during native startup reaches the child before the wrapper exits', {
  skip: process.platform === 'win32',
}, (t) => {
  const root = mkdtempSync(join(tmpdir(), 'ael-startup-'));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  const scope = join(root, 'node_modules', '@0xff-ai');
  const wrapper = join(scope, 'ael', 'bin');
  const suffix = process.platform === 'linux' ? '-gnu' : '';
  const host = join(scope, `ael-${process.platform}-${process.arch}${suffix}`, 'bin');
  for (const dir of [wrapper, host]) mkdirSync(dir, { recursive: true });
  copyFileSync('npm/ael/bin/ael.js', join(wrapper, 'ael.mjs'));
  symlinkSync('/bin/sleep', join(host, 'ael'));

  // Make the startup race deterministic. Spawn a real process and deliver a real
  // signal before spawn returns control to the wrapper. No polling delay needed.
  writeFileSync(join(root, 'start.mjs'), `
    import cp from 'node:child_process';
    import { writeFileSync } from 'node:fs';
    import { syncBuiltinESMExports } from 'node:module';
    const spawn = cp.spawn;
    cp.spawn = (...args) => {
      const child = spawn(...args);
      writeFileSync('child.pid', String(child.pid));
      process.kill(process.pid, process.env.TEST_SIGNAL);
      return child;
    };
    syncBuiltinESMExports();
    await import('./node_modules/@0xff-ai/ael/bin/ael.mjs');
  `);
  for (const signal of ['SIGTERM', 'SIGINT', 'SIGHUP']) {
    const pidFile = join(root, 'child.pid');
    rmSync(pidFile, { force: true });
    const result = spawnSync(process.execPath, ['start.mjs', '30'], {
      cwd: root, env: { ...process.env, TEST_SIGNAL: signal }, stdio: 'ignore',
      timeout: 10000, killSignal: 'SIGKILL',
    });
    const pid = Number(readFileSync(pidFile, 'utf8'));
    assert.ok(Number.isSafeInteger(pid) && pid > 1);
    try {
      assert.ifError(result.error);
      assert.equal(result.signal, signal);
      assert.throws(() => process.kill(pid, 0), { code: 'ESRCH' }, `${signal} left a native child running`);
    } catch (error) {
      try { process.kill(pid, 'SIGKILL'); }
      catch (cleanup) { if (cleanup.code !== 'ESRCH') throw cleanup; }
      throw error;
    }
  }
});
