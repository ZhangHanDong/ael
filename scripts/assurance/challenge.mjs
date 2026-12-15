// Challenge this fork's register using the public, read-only CLI. All variations
// live outside the checkout. A parser failure never counts as a detected omission.
import assert from 'node:assert/strict';
import { execFileSync, spawnSync } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('../../', import.meta.url));
const cli = resolve(process.env.AEL_BIN ?? join(root, 'target/debug/ael'));
const directory = join(root, 'scripts/assurance');
const plan = join(directory, 'plan.json');
const original = join(directory, 'intents.json');
const register = JSON.parse(readFileSync(original, 'utf8'));
const rows = register.commitments;
const tests = rows.flatMap((c) => c.expectations);
const options = {
  cwd: root,
  encoding: 'utf8',
  timeout: 90_000,
  env: { ...process.env, AEL_NO_DAEMON: '1' },
};
const saved = new Map();
for (const { source } of rows) {
  assert.match(source.revision, /^[0-9a-f]{40}$/);
  const [file, claim, extra] = source.reference.split('#');
  assert.equal(extra, undefined);
  assert.match(file, /^\.ael\/(?:[\w-]+\/)*[\w.-]+\.k$/);
  assert.equal(claim, source.claim);
  const blob = source.revision + ':' + file;
  if (!saved.has(blob)) saved.set(blob, execFileSync('git', ['cat-file', 'blob', blob], options));
  assert.ok(saved.get(blob).includes(source.excerpt), 'excerpt missing in ' + blob);
}

const temp = mkdtempSync(join(tmpdir(), 'ael-register-'));
try {
  const input = join(temp, 'candidate.json');
  function compare(commitments, expectedExit, baseline = false) {
    writeFileSync(input, JSON.stringify({ ...register, commitments }));
    const args = [
      'assurance',
      'intent',
      '--base',
      'HEAD',
      '--require-complete',
      '--json',
      '--plan',
      plan,
      '--intents',
      input,
    ];
    if (baseline) args.push('--baseline', original);
    const result = spawnSync(cli, args, options);
    if (result.error) throw result.error;
    assert.equal(result.status, expectedExit, result.stderr);
    const report = JSON.parse(result.stdout);
    assert.equal(report.passed, expectedExit === 0);
    return report;
  }
  const control = compare(rows, 0, true);
  assert.equal(control.coverage.linked_checks, tests.length);
  assert.equal(control.coverage.linked_obligations, rows.length);
  assert.equal(control.register_digest, control.baseline_digest);
  assert.deepEqual(control.changes, []);
  const ids = rows.map((c) => c.id).sort();

  // Change only what must be rejected. Every runner and every link is still valid.
  const rewrite = compare(
    rows.map((c) => ({ ...c, forbidden_outcome: 'Allow ' + c.forbidden_outcome })),
    1,
    true,
  );
  assert.equal(rewrite.audit.passed, true);
  assert.deepEqual(rewrite.coverage, control.coverage);
  assert.deepEqual(
    rewrite.changes,
    ids.map((id) => ({ id, change: 'changed' })),
  );

  // Substitute every named test in one copy. Require an individual mismatch for each.
  const substitution = compare(
    rows.map((c) => ({
      ...c,
      expectations: c.expectations.map((e) => ({ ...e, test: 'unrelated_' + e.id })),
    })),
    1,
  );
  const mismatches = substitution.audit.findings
    .filter((f) => f.rule === 'test_changed')
    .map((f) => f.expectation)
    .sort();
  assert.deepEqual(mismatches, tests.map((e) => e.id).sort());
  assert.equal(substitution.coverage.linked_checks, 0);

  // Omit complementary halves. Remove dangling distinct_from references so each
  // candidate remains structurally valid and actually reaches the coverage check.
  const omitted = [];
  for (const parity of [0, 1]) {
    const kept = structuredClone(rows.filter((_, i) => i % 2 === parity));
    const remaining = kept.flatMap((c) => c.expectations);
    const names = new Set(remaining.map((e) => e.id));
    for (const e of remaining) {
      if (e.distinct_from) e.distinct_from = e.distinct_from.filter((id) => names.has(id));
    }
    const partial = compare(kept, 1);
    assert.equal(partial.audit.passed, true);
    assert.equal(partial.coverage.linked_checks, remaining.length);
    assert.equal(partial.coverage.linked_obligations, kept.length);
    const key = (e) => JSON.stringify([e.claim, e.obligation, e.scope, e.method, e.verifier]);
    assert.deepEqual(
      partial.unlinked.map(key).sort(),
      tests
        .filter((e) => !names.has(e.id))
        .map(key)
        .sort(),
    );
    omitted.push(...partial.unlinked);
  }
  const restored = compare(rows, 0, true);
  assert.deepEqual(restored, control);
  console.log(
    JSON.stringify({
      version: 1,
      revision: control.revision,
      register_digest: control.register_digest,
      source_excerpts: rows.length,
      rewrites: rewrite.changes,
      mismatches,
      omitted,
      restored: true,
    }),
  );
} finally {
  rmSync(temp, { recursive: true, force: true });
}
