// Run locally on a trusted, newly hydrated Relax Lab workspace. Pages only
// exports the declaration set and reads the reviewed, archived CheckReports.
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
import { aelBin, repoRoot } from '../../../engine.ts';
import { packageGraph } from './dependencies.mjs';

const replay = process.argv[4] === '--replay';
assert.equal(
  process.argv.length,
  replay ? 5 : 4,
  'usage: verify.mjs <hydrated-relax-lab> <report-dir> [--replay]',
);
const root = realpathSync(process.argv[2]);
const out = resolve(process.argv[3]);
const here = fileURLToPath(new URL('.', import.meta.url));
const registry = JSON.parse(
  readFileSync(new URL('../../../showcase-registry.json', import.meta.url)),
);
const pin = registry.upstreams['makepad/relax'].upstreamSha;
const cli = resolve(aelBin(repoRoot()));
const { AEL_BASE: _, ...env } = process.env;
Object.assign(env, { AEL_NO_DAEMON: '1', CARGO_NET_OFFLINE: 'true' });
const options = { cwd: root, encoding: 'utf8', env, maxBuffer: 32 << 20 };
const command = (tool, ...args) => execFileSync(tool, args, options).trim();
const read = (file) => JSON.parse(readFileSync(file, 'utf8'));
const save = (file, data) => writeFileSync(file, `${JSON.stringify(data, null, 2)}\n`);
// In replay mode, derive the expected plans and notes again. Never write to
// the supplied results or execute their runners.
function record(file, data) {
  if (replay) assert.deepEqual(read(file), data, `Archived file differs: ${file}`);
  else save(file, data);
}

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
        `Changed input ${name}`,
      );
    }
  }
  const extra = command('git', 'ls-files', '--others', '--exclude-standard', '-z')
    .split('\0')
    .filter((path) => path && !path.startsWith('.ael/') && !path.startsWith('ael-checks/'));
  assert.deepEqual(extra, [], 'Use a fresh checkout');
}

checkCheckout();
assert.ok(out !== root && !out.startsWith(root + sep), 'Store reports outside the checkout');
if (!replay) mkdirSync(out);
if (!existsSync(join(root, 'Cargo.lock'))) command('cargo', 'generate-lockfile', '--offline');
const dependencies = packageGraph(
  JSON.parse(
    command('cargo', 'metadata', '--locked', '--offline', '--format-version', '1', '--no-deps'),
  ),
  JSON.parse(command(cli, '--root', root, 'inspect', '--all', '--json')),
);
record(join(out, 'dependencies.json'), dependencies);
console.log(
  `Checked ${dependencies.members} Cargo members and ${dependencies.edges.length} component dependencies.`,
);
const context = {
  upstream: pin,
  host: `${process.platform}-${process.arch}`,
  profile: 'release',
  cargo: command('cargo', '-V'),
  rustc: command('rustc', '-vV'),
  node: process.version,
};
record(join(out, 'tools.json'), context);
mkdirSync(join(root, 'target'), { recursive: true });
save(join(root, 'target/ael-relax-lab-tools.json'), context);
const inputs = [
  'Cargo.lock',
  'target/ael-relax-lab-tools.json',
  ...readdirSync(join(root, 'ael-checks'))
    .sort()
    .map((file) => `ael-checks/${file}`),
  ...command('git', 'ls-files', '-z', '--', 'Cargo.toml', ':(glob)**/Cargo.toml')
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

const differential = [
  check(
    'operation.types::check_types',
    'types',
    'five_type_pairs',
    'types',
    'compare five valid and invalid type pairs',
  ),
  check(
    'operation.types::check_borrows',
    'borrows',
    'five_borrow_pairs',
    'borrows',
    'compare five valid and invalid borrow pairs',
  ),
  check(
    'operation.codegen::execute',
    'output',
    'host_integer_rows',
    'codegen',
    'compare 263 native and JIT rows with a BigInt reference',
  ),
];
const isolation = check(
  'invariant.domain_statics',
  'isolation',
  'two_live_domains_during_reload',
  'isolation',
  'observe two live domains across edits and rollback',
);
const all = [...differential, isolation];

function invoke(expected, ...args) {
  const result = spawnSync(
    cli,
    ['--root', root, 'assurance', ...args, '--require-complete', '--json'],
    options,
  );
  if (result.error) throw result.error;
  assert.equal(result.status, expected, result.stderr || result.stdout.slice(-1800));
  return JSON.parse(result.stdout);
}

function assess(name, previous) {
  const full = Boolean(previous);
  const checks = full ? all : differential;
  const exit = full ? 0 : 1;
  const plan = join(out, `${name}-plan.json`);
  const directory = join(out, name);
  const selection = { version: 1, inputs, checks };
  record(plan, selection);
  console.log(`${name} · checking the declared properties and selected runners`);
  const audit = invoke(exit, 'audit', '--plan', plan, '--expect', join(here, 'expectations.json'));
  record(join(out, `${name}-audit.json`), audit);
  assert.equal(audit.declared_checks, all.length);
  assert.equal(audit.selected_checks, checks.length);
  assert.equal(audit.expectations, all.length);
  assert.equal(audit.matched_expectations, checks.length);
  assert.deepEqual(
    audit.findings.map((f) => [f.rule, f.expectation]),
    full ? [] : [['missing_selection', 'isolation']],
  );

  let snapshot;
  if (replay) {
    console.log(`${name} · replaying ${checks.length} observations without running Relax`);
    assert.deepEqual(read(join(directory, 'plan.json')), selection);
    snapshot = invoke(exit, 'verify', directory);
    assert.deepEqual(snapshot, read(join(directory, 'report.json')));
  } else {
    console.log(
      full
        ? 'Rechecking receipts and running the domain probe.'
        : 'Running compiler comparisons. A first release build can take several minutes.',
    );
    const reuse = full ? ['--reuse', join(out, 'original')] : [];
    snapshot = invoke(exit, 'collect', '--plan', plan, '--out', directory, ...reuse);
    console.log(`${name} · replaying ${checks.length} observations`);
    assert.deepEqual(invoke(exit, 'verify', directory), snapshot);
  }
  const report = snapshot.assurance;
  assert.ok(report, 'Structural checks failed');
  assert.equal(report.passed, full);
  assert.equal(report.observations.length, checks.length);
  assert.equal(report.coverage.scopes, all.length);
  assert.equal(report.coverage.supported_scopes, checks.length);
  assert.equal(report.coverage.critical_gaps, full ? 0 : 1);
  for (const { validity, record } of report.observations) {
    assert.equal(validity, 'current');
    assert.equal(record.result, 'supports', `${record.obligation} · ${record.artifact}`);
  }
  assert.equal(report.claims.length, all.length);
  for (const { claim } of all) {
    const status = report.claims.find((c) => c.claim === claim)?.status;
    assert.equal(
      status,
      !full && claim === isolation.claim ? 'unverified' : 'verified_within_scope',
    );
  }
  const receipts = read(join(directory, 'receipts.json'));
  assert.equal(receipts.length, checks.length);
  for (const [i, receipt] of receipts.entries()) {
    const reused = full && i < differential.length;
    assert.equal(receipt.reason, reused ? 'reusable' : 'new');
    assert.equal(receipt.executed_at_revision, reused ? previous.revision : report.revision);
  }

  const delivery = command(
    process.execPath,
    join(repoRoot(), 'scripts/assurance/delivery.mjs'),
    '--run',
    directory,
    '--request',
    '热更新会改写另一个运行域的数据吗？选定的编译结果与 rustc 一致吗？',
    '--changes',
    full
      ? '复用三项编译器对照，增加双域观察和一次故意写错域的对照实验。'
      : '检查类型、借用和生成代码的结果，尚未观察另一个运行域。',
    ...all.flatMap(({ claim }) => ['--claim', claim]),
  );
  assert.deepEqual(JSON.parse(delivery).report, snapshot);
  record(join(out, `${name}-delivery.json`), JSON.parse(delivery));
  return report;
}

const baseline = assess('original');
assess('full', baseline);
checkCheckout();
console.log('Both runs replayed. The full report supports all four declared lab scopes.');
