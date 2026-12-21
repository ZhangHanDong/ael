// Run outside the candidate checkout for an independently managed comparison.
// A digest pin protects the reference identity. It does not isolate process privileges.
import assert from 'node:assert/strict';
import { execFileSync, spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { mkdirSync, mkdtempSync, readFileSync, realpathSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { parseArgs } from 'node:util';

const { values } = parseArgs({
  options: {
    reference: { type: 'string' },
    'legacy-reference': { type: 'boolean', default: false },
    sha256: { type: 'string' },
    candidate: { type: 'string' },
  },
});
const usage = 'usage: bootstrap.mjs --reference PATH [--legacy-reference] --sha256 HEX --candidate PATH';
assert.ok(values.reference && values.candidate && values.sha256, usage);
const reference = realpathSync(values.reference);
const candidate = realpathSync(values.candidate);
const digest = (path) => createHash('sha256').update(readFileSync(path)).digest('hex');
assert.match(values.sha256, /^[a-f0-9]{64}$/);
assert.equal(digest(reference), values.sha256, 'reference binary does not match the operator pin');
const candidateHash = digest(candidate);
assert.notEqual(values.sha256, candidateHash, 'expected a distinct candidate build');

const spec = (territory) => String.raw`import ael
import ael.impl
import ael.ref
ael.Component("store") { title = "Store", statement = "Order units." }
impl.Bind(ref.component("store")) { ${territory} = [impl.glob("src/**")] }
ael.Requirement("quantity") { title = "Order size", statement = "The first four count toward 64." }
impl.Bind(ref.requirement("quantity")) {
    obligations = [impl.Obligation("total") {
        property = "Trial plus balance equals 64."
        scopes = ["split"]
        critical = True
        requires = [impl.Verify {
            method = "order_check"
            verifier = impl.file("checks/total.txt")
            argument = "Check the sum after splitting the order."
            independent_review = True
            mutations = ["extra_four"]
        }]
    }]
}
`;

function exercise(binary, pinCommand) {
  const cwd = mkdtempSync(join(tmpdir(), 'ael-bootstrap-'));
  const env = {
    ...process.env,
    AEL_NO_DAEMON: '1',
    GIT_CONFIG_NOSYSTEM: '1',
    GIT_CONFIG_GLOBAL: '/dev/null',
  };
  for (const key of ['AEL_BASE', 'GIT_DIR', 'GIT_WORK_TREE', 'GIT_INDEX_FILE']) delete env[key];
  const save = (file, body) => writeFileSync(join(cwd, file), body);
  const invoke = (args, code, stdin) => {
    const out = spawnSync(binary, args, {
      cwd,
      env,
      input: stdin,
      encoding: 'utf8',
      timeout: 60_000,
    });
    if (out.error) throw out.error;
    assert.equal(out.signal, null);
    assert.equal(out.status, code, args.join(' ') + ' ' + out.stderr);
    return out.stdout;
  };
  try {
    execFileSync('git', ['init', '-q'], { cwd, env });
    for (const dir of ['.ael', 'checks', 'src']) mkdirSync(join(cwd, dir));
    save(
      '.ael/kcl.mod',
      '[package]\nname="store"\nedition="v0.13.3"\nversion="0.1.0"\n[dependencies]\nael={path=".gen/ael"}\npacks={path=".gen/packs"}\n',
    );
    save('.ael/.gitignore', '.gen/\n');
    // The pinned legacy reference predates component globs in impl.Bind.code.
    save('.ael/system.k', spec(pinCommand === 'lock' ? 'owns' : 'code'));
    save('checks/total.txt', 'Require a combined total of 64.\n');
    save('src/lib.rs', 'pub fn balance(trial:u32)->u32 {64-trial}\n');
    invoke([pinCommand], 0);
    const assessment = (code, bundle) => {
      const flags = ['assurance', '--require-complete', '--json'];
      if (bundle) flags.push('--evidence', '-');
      const report = JSON.parse(invoke(flags, code, JSON.stringify(bundle))).assurance;
      assert.equal(report.passed, code === 0);
      assert.equal(report.require_complete, true);
      assert.equal(report.coverage.critical_gaps, code);
      assert.equal(report.coverage.supported_scopes, 1 - code);
      assert.equal(report.claims.length, 1);
      assert.equal(report.claims[0].claim, 'requirement.quantity');
      return report;
    };
    const before = assessment(1);
    const record = {
      claim: 'requirement.quantity',
      obligation: 'total',
      scope: 'split',
      method: 'order_check',
      verifier: 'file:checks/total.txt',
      result: 'supports',
      artifact: 'test/sum',
      producer: 'worker',
      reviewer: 'peer',
      mutations: { extra_four: 'killed' },
    };
    const cases = [];
    const check = (name, records, status, gap) => {
      const code = status === 'verified_within_scope' ? 0 : 1;
      const report = records
        ? assessment(code, { version: 1, revision: before.revision, records })
        : before;
      const claim = report.claims[0];
      assert.equal(claim.status, status, name);
      const test = claim.obligations[0].scopes[0].checks[0];
      if (gap) assert.ok(test.gaps.includes(gap), name);
      if (name === 'stale') assert.equal(report.coverage.stale_records, 1);
      cases.push({ name, code, status, gaps: test.gaps, stale: report.coverage.stale_records });
    };
    check('empty', null, 'unverified', 'missing_evidence');
    check('supported', [record], 'verified_within_scope');
    check(
      'self_review',
      [{ ...record, reviewer: record.producer }],
      'inconclusive',
      'independent_review_required',
    );
    check(
      'survivor',
      [{ ...record, mutations: { extra_four: 'survived' } }],
      'inconclusive',
      'mutation_survived',
    );
    const counterexample = { ...record, artifact: 'test/overflow', result: 'refutes' };
    check('refuted', [counterexample], 'refuted');
    check('conflict', [record, counterexample], 'conflicting_evidence');
    save('src/lib.rs', 'pub fn balance(_trial:u32)->u32 {64}\n');
    check('stale', [record], 'unverified', 'missing_evidence');
    return cases;
  } finally {
    rmSync(cwd, { recursive: true, force: true });
  }
}

const expected = exercise(reference, values['legacy-reference'] ? 'lock' : 'pin');
const observed = exercise(candidate, 'pin');
assert.deepEqual(observed, expected);
assert.equal(digest(reference), values.sha256);
assert.equal(digest(candidate), candidateHash);
console.log(
  JSON.stringify({
    version: 1,
    reference: values.sha256,
    candidate: candidateHash,
    cases: observed,
    passed: true,
  }),
);
