// Run the unchanged cancellation tests against controlled defects in a disposable
// copy of the pinned Tokio tree. Only the expected assertion can kill a mutant.
import assert from 'node:assert/strict';
import { execFileSync, spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { copyFileSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

assert.equal(process.argv.length, 4, 'usage: challenge.mjs <hydrated-tokio> <new-output-dir>');
const upstream = resolve(process.argv[2]);
const output = resolve(process.argv[3]);
const registry = JSON.parse(readFileSync(new URL('../../showcase-registry.json', import.meta.url)));
const revision = registry.upstreams['tokio-rs/tokio'].upstreamSha;
const testPath = 'tokio/tests/fs_write_cancel.rs';
const sourcePath = 'tokio/src/fs/file.rs';
const patch = fileURLToPath(new URL('overlay.patch', import.meta.url));
const sha = (bytes) => createHash('sha256').update(bytes).digest('hex');
const git = (...args) => execFileSync('git', args, { cwd: upstream, maxBuffer: 64 << 20 });
assert.equal(git('rev-parse', 'HEAD').toString().trim(), revision);
mkdirSync(output);
const dir = mkdtempSync(join(tmpdir(), 'ael-tokio-mutants-'));
const source = join(dir, sourcePath);
const testFile = join(dir, testPath);
const results = [];
const single = 'cancel_pending_write';
const multi = 'cancel_pending_write_all_keeps_accepted_prefix';
const buffered = 'let n = buf.copy_from(src);';
const pending = 'let (op, buf) = ready!(Pin::new(rx).poll(cx))?;';
const faults = [
  [
    'write_while_pending',
    single,
    'b"OLD"',
    pending,
    `std::io::Write::write_all(&mut &*me.std, src)?;\n${pending}`,
  ],
  [
    'drop_accepted_write',
    single,
    'b"OLD"',
    buffered,
    `${buffered}\nif src.len() == n { buf.discard_read(); }`,
  ],
  [
    'duplicate_retry',
    single,
    'b"OLDNEW"',
    buffered,
    buffered +
      '\nif me.std.metadata()?.len() > 0 { buf.discard_read(); buf.copy_from(&src.repeat(2)); }',
  ],
  [
    'drop_accepted_prefix',
    multi,
    '&input[..CHUNK]',
    buffered,
    `${buffered}\nif n < src.len() { buf.discard_read(); }`,
  ],
];

function execute(id, test, assertion) {
  const args = [
    'test',
    '--locked',
    '--offline',
    '-p',
    'tokio',
    '--features',
    'full',
    '--test',
    'fs_write_cancel',
    '--',
    '--nocapture',
  ];
  if (test) args.push('--exact', test);
  const run = spawnSync('cargo', args, {
    cwd: dir,
    encoding: 'utf8',
    timeout: 300_000,
    maxBuffer: 16 << 20,
    env: {
      ...process.env,
      CARGO_TARGET_DIR: join(dir, 'target'),
      CARGO_TERM_COLOR: 'never',
      AEL_NO_DAEMON: '1',
      RUST_BACKTRACE: '0',
    },
  });
  const log = `${run.stdout}\n${run.stderr}`;
  writeFileSync(join(output, `${id}.log`), log);
  if (run.error) throw run.error;
  assert.equal(run.signal, null);
  assert.equal(run.status, test ? 101 : 0, `${id} failed to reach the expected verdict`);
  let line;
  if (test) {
    const pattern = `assert_eq!(std::fs::read(temp.path()).unwrap(), ${assertion});`;
    const matches = readFileSync(testFile, 'utf8')
      .split('\n')
      .flatMap((text, i) => (text.trim() === pattern ? [i + 1] : []));
    assert.equal(matches.length, 1);
    line = matches[0];
    assert.ok(log.includes(`test ${test} ... FAILED`));
    assert.ok(log.includes(`panicked at ${testPath}:${line}:`));
    assert.ok(log.includes('assertion `left == right` failed'));
    assert.match(log, /test result: FAILED\. 0 passed; 1 failed;/);
  } else {
    for (const name of [single, multi]) assert.ok(log.includes(`test ${name} ... ok`));
    assert.match(log, /test result: ok\. 2 passed; 0 failed;/);
  }
  results.push({
    id,
    test,
    line,
    result: test ? 'killed' : 'passed',
    source_sha256: sha(readFileSync(source)),
    log_sha256: sha(log),
  });
}

try {
  execFileSync('tar', ['-xf', '-', '-C', dir], { input: git('archive', revision) });
  execFileSync('git', ['apply', `--include=${testPath}`, patch], { cwd: dir });
  copyFileSync(join(upstream, 'Cargo.lock'), join(dir, 'Cargo.lock'));
  const original = readFileSync(source, 'utf8');
  const tests = readFileSync(testFile);
  assert.deepEqual(tests, readFileSync(join(upstream, testPath)));
  const start = original.indexOf('impl AsyncWrite for File {');
  const end = original.indexOf('fn poll_flush(', start);
  assert.ok(start > 0 && end > start);
  const write = original.slice(start, end);
  execute('before');
  for (const [id, test, assertion, needle, fault] of faults) {
    assert.equal(write.split(needle).length, 2, 'ambiguous mutation target');
    writeFileSync(
      source,
      original.slice(0, start) + write.replace(needle, fault) + original.slice(end),
    );
    execute(id, test, assertion);
    assert.deepEqual(readFileSync(testFile), tests);
  }
  writeFileSync(source, original);
  execute('after');
  const report = { version: 1, revision, tests_sha256: sha(tests), results };
  writeFileSync(join(output, 'challenges.json'), `${JSON.stringify(report, null, 2)}\n`);
  console.log(JSON.stringify(report));
} finally {
  rmSync(dir, { recursive: true, force: true });
}
