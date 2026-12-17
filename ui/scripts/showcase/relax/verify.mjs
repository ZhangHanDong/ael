// The two plans run against the same pinned source and reviewed overlay.
// This command executes upstream code. The static Pages build never calls it.
import assert from 'node:assert/strict';
import { execFileSync, spawnSync } from 'node:child_process';
import {
  existsSync,
  mkdirSync,
  readdirSync,
  readFileSync,
  realpathSync,
  writeFileSync,
} from 'node:fs';
import { join, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { aelBin, repoRoot } from '../../engine.ts';
import { requireCases } from './checks/common.mjs';

assert.equal(process.argv.length, 4, 'usage: verify.mjs <hydrated-relax> <new-report-dir>');
const root = realpathSync(process.argv[2]);
const out = resolve(process.argv[3]);
const here = fileURLToPath(new URL('.', import.meta.url));
const registry = JSON.parse(readFileSync(new URL('../../showcase-registry.json', import.meta.url)));
const pin = registry.upstreams['makepad/relax'].upstreamSha;
const cli = resolve(aelBin(repoRoot()));
const { AEL_BASE: _, ...env } = process.env;
Object.assign(env, { AEL_NO_DAEMON: '1', CARGO_NET_OFFLINE: 'true', RELAX_OFFLINE: '1' });
const options = { cwd: root, encoding: 'utf8', env, maxBuffer: 32 << 20 };
const command = (tool, ...args) => execFileSync(tool, args, options).trim();
const save = (file, data) => writeFileSync(file, `${JSON.stringify(data, null, 2)}\n`);

function checkCheckout() {
  assert.equal(command('git', 'rev-parse', 'HEAD'), pin, 'Unexpected Relax commit');
  command('git', 'diff', '--exit-code', '--quiet', 'HEAD', '--');
  for (const [source, destination] of [
    ['overlay', '.ael'],
    ['checks', 'ael-checks'],
  ]) {
    const files = readdirSync(join(here, source));
    assert.deepEqual(
      readdirSync(join(root, destination))
        .filter((f) => destination !== '.ael' || f !== '.gen')
        .sort(),
      files.sort(),
    );
    for (const name of files) {
      assert.ok(
        readFileSync(join(here, source, name)).equals(readFileSync(join(root, destination, name))),
        `Changed overlay file ${name}`,
      );
    }
  }
  const extra = command('git', 'ls-files', '--others', '--exclude-standard', '-z')
    .split('\0')
    .filter((path) => path && !path.startsWith('.ael/') && !path.startsWith('ael-checks/'));
  assert.deepEqual(extra, [], 'Use a freshly hydrated checkout');
}

checkCheckout();
assert.ok(!out.startsWith(root + sep), 'Store reports outside the checkout');
mkdirSync(out);
if (!existsSync(join(root, 'Cargo.lock'))) command('cargo', 'generate-lockfile', '--offline');
// node_test fingerprints Node. Include the nested toolchain, host, checkout and
// non-Rust fixture files explicitly so a reused verdict cannot lose this context.
const context = {
  upstream: pin,
  host: `${process.platform}-${process.arch}`,
  profile: 'release',
  cargo: command('cargo', '-V'),
  rustc: command('rustc', '-vV'),
  python: command('python3', '--version'),
  node: process.version,
};
mkdirSync(join(root, 'target'), { recursive: true });
save(join(root, 'target/ael-relax-tools.json'), context);
save(join(out, 'tools.json'), context);
const fixtures = 'libs/relax/compiler/tests';
const inputs = [
  'Cargo.lock',
  'ael-checks/common.mjs',
  'target/ael-relax-tools.json',
  ...command(
    'git',
    'ls-files',
    '-z',
    '--',
    'Cargo.toml',
    ':(glob)**/Cargo.toml',
    `${fixtures}/live`,
    `${fixtures}/live_test_results`,
    `${fixtures}/cabi.rs`,
  )
    .split('\0')
    .filter(Boolean),
];

function check(claim, obligation, scope, name, test) {
  const file = `ael-checks/${name}.mjs`;
  return {
    claim,
    obligation,
    scope,
    verifier: `file:${file}`,
    runner: { tool: 'node_test', file, test },
  };
}

const baseline = [
  check(
    'operation.compiler::live_update',
    'publish',
    'multi_file',
    'patch',
    'publish both changes across files',
  ),
  check(
    'operation.compiler::reuse_check',
    'body',
    'body_only',
    'reuse',
    'reuse the unaffected caller after a body edit',
  ),
];
const added = [
  check(
    'operation.compiler::live_update',
    'reject',
    'generic_and_closure',
    'refuse',
    'refuse bad edits and keep the closure usable',
  ),
  check(
    'operation.compiler::live_update',
    'recover',
    'rollback_then_edit',
    'rollback',
    'restore the pair before a later patch',
  ),
  check(
    'operation.compiler::live_update',
    'resume',
    'stack_and_future',
    'async',
    'distinguish stacked and resumed calls from fresh calls',
  ),
  check(
    'operation.compiler::read_verdict',
    'freshness',
    'one_edit_then_fault',
    'verdict',
    'distinguish inherited passes and the reverted run',
  ),
  check(
    'operation.compiler::reuse_check',
    'invalidate',
    'four_input_changes',
    'refresh',
    'invalidate affected checks for four changed inputs',
  ),
  check(
    'operation.backend::c_abi',
    'compare',
    'host_cabi',
    'abi',
    'compare thirteen C ABI outputs with rustc',
  ),
];
const isolation = 'invariant.domain_statics';

function invoke(...args) {
  const result = spawnSync(cli, ['--root', root, 'assurance', ...args, '--json'], options);
  if (result.error) throw result.error;
  // Both strict audits and both project reports must retain the isolation gap.
  assert.equal(result.status, 1, result.stderr || result.stdout.slice(0, 800));
  return JSON.parse(result.stdout);
}

function audit(name, checks, missing) {
  const path = join(out, `${name}-plan.json`);
  save(path, { version: 1, inputs, checks });
  const result = invoke(
    'audit',
    '--plan',
    path,
    '--expect',
    join(here, 'expectations.json'),
    '--require-complete',
  );
  save(join(out, `${name}-audit.json`), result);
  assert.equal(result.declared_checks, 8);
  assert.equal(result.selected_checks, checks.length);
  assert.equal(result.expectations, 8);
  assert.equal(result.matched_expectations, checks.length);
  assert.deepEqual(
    result.findings.map((f) => [f.rule, f.expectation ?? f.claim]).sort(),
    [
      ['unplanned_claim', 'requirement.edit_and_check'],
      ['missing_verifier', isolation],
      ...missing.map((c) => ['missing_selection', c.obligation]),
    ].sort(),
  );
  return path;
}

function assess(name, checks, previous) {
  const directory = join(out, name);
  console.log(`${name} · auditing ${checks.length} selected checks`);
  const plan = audit(name, checks, previous ? [] : added);
  const args = previous ? ['--reuse', join(out, 'original')] : [];
  console.log(
    previous
      ? 'Collecting the remaining evidence and checking which receipts can be reused.'
      : 'Collecting the baseline. The first release build of Relax and its compiler tests can take several minutes.',
  );
  const snapshot = invoke('collect', '--plan', plan, '--out', directory, ...args);
  const report = snapshot.assurance;
  assert.ok(report, 'Structural checks failed');
  assert.equal(report.passed, false);
  console.log(`${name} · replaying the saved evidence`);
  assert.deepEqual(invoke('verify', directory).assurance, report);
  assert.equal(report.observations.length, checks.length);
  for (const { validity, record } of report.observations) {
    assert.equal(validity, 'current');
    assert.equal(record.result, 'supports', `${record.obligation} · ${record.artifact}`);
  }
  const status = (id) => report.claims.find((c) => c.claim === id).status;
  assert.equal(status(isolation), 'unverified');
  for (const claim of new Set([...baseline, ...added].map((c) => c.claim))) {
    const partial = baseline.some((c) => c.claim === claim);
    assert.equal(
      status(claim),
      previous ? 'verified_within_scope' : partial ? 'partially_verified' : 'unverified',
    );
  }
  assert.equal(report.coverage.supported_scopes, checks.length);
  assert.equal(report.coverage.scopes, 9);
  assert.equal(report.coverage.critical_gaps, previous ? 1 : 7);
  const receipts = JSON.parse(readFileSync(join(directory, 'receipts.json')));
  assert.equal(receipts.length, checks.length);
  for (const [i, receipt] of receipts.entries()) {
    const reused = previous && i < baseline.length;
    assert.equal(receipt.reason, reused ? 'reusable' : 'new');
    assert.equal(receipt.executed_at_revision, reused ? previous.revision : report.revision);
  }
  // Keep the same four operations in both task notes. The surrounding
  // CheckReport still includes the independent, unverified domain requirement.
  const claims = new Set([...baseline, ...added].map((check) => check.claim));
  const delivery = command(
    process.execPath,
    join(repoRoot(), 'scripts/assurance/delivery.mjs'),
    '--run',
    directory,
    '--request',
    '热重载后跑的是哪一版？缓存与原生调用的结果还可信吗？',
    '--changes',
    previous
      ? '复用两项基础检查，补查拒绝、回滚、挂起调用、测试结果归属、缓存失效和 C ABI。'
      : '只检查多文件修改和依赖函数体变化后的缓存复用。',
    ...[...claims].flatMap((id) => ['--claim', id]),
  );
  assert.deepEqual(JSON.parse(delivery).report, snapshot);
  writeFileSync(join(out, `${name}-delivery.json`), `${delivery}\n`);
  console.log(name, {
    task: `${checks.length}/8`,
    project: report.coverage,
    passed: report.passed,
  });
  return report;
}

// Demonstrate the upstream selector's zero exit on both empty and incomplete
// selections. Only the exact-name guard failing is a successful control.
function controls() {
  const script = `${fixtures}/live/run_cases.py`;
  const binary = join(root, 'target/release/relax');
  const missing = 'ael_absent_control';
  const records = [];
  for (const expected of [[missing], ['multi_file', missing]]) {
    const text = command('python3', script, '--makepad', binary, '--only', expected.join(','));
    if (expected.length === 1) assert.equal(text, 'live cases: 0 pass, 0 fail, 0 xfail, 0 xpass');
    else requireCases(text, ['multi_file']);
    assert.throws(
      () => requireCases(text, expected),
      /Every requested case must pass exactly once/,
    );
    records.push({ expected, exit: 0, output: text, accepted: false });
  }
  save(join(out, 'controls.json'), records);
}

const first = assess('original', baseline);
controls();
assess('full', [...baseline, ...added], first);
checkCheckout();
console.log('Both reports replayed. Cross-domain isolation remains unverified.');
