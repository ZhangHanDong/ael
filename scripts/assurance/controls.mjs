// Exercise the release entry point with a real CLI and disposable keys.
// All source, Git history and statements in this file belong to a throwaway order.
import assert from 'node:assert/strict';
import { execFileSync, spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import {
  copyFileSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  realpathSync,
  rmSync,
  writeFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';

const cli = realpathSync(process.env.AEL_BIN ?? 'target/debug/ael');
const wrapper = fileURLToPath(new URL('./independent.mjs', import.meta.url));
const hash = (path) => createHash('sha256').update(readFileSync(path)).digest('hex');
const control = (file) => fileURLToPath(new URL(file, import.meta.url));

test('independent release blocks unapproved changes, missing endorsements and a wrong build', (t) => {
  const temp = mkdtempSync(join(tmpdir(), 'ael-approval-'));
  t.after(() => rmSync(temp, { recursive: true, force: true }));
  const root = join(temp, 'checkout');
  const authority = join(temp, 'approved');
  const run = join(temp, 'run');
  const inputs = join(root, 'scripts/assurance');
  const env = {
    ...process.env,
    AEL_NO_DAEMON: '1',
    GIT_CONFIG_NOSYSTEM: '1',
    GIT_CONFIG_GLOBAL: '/dev/null',
  };
  // The child collector starts a separate Node test process with its own reporter.
  for (const name of [
    'AEL_BASE',
    'GIT_DIR',
    'GIT_WORK_TREE',
    'GIT_INDEX_FILE',
    'NODE_TEST_CONTEXT',
  ])
    delete env[name];
  const opts = { cwd: root, encoding: 'utf8', env, timeout: 90_000 };
  const file = (name, body) =>
    writeFileSync(name, typeof body === 'string' ? body : JSON.stringify(body, null, 2));
  const execute = (bin, ...args) => execFileSync(bin, args, opts);
  for (const dir of [authority, inputs, join(root, '.ael'), join(root, 'checks')])
    mkdirSync(dir, { recursive: true });
  execute('git', 'init', '-q');
  file(
    join(root, '.ael/kcl.mod'),
    '[package]\nname="buyer"\nedition="v0.13.3"\nversion="0.1.0"\n[dependencies]\nael={path=".gen/ael"}\npacks={path=".gen/packs"}\n',
  );
  file(join(root, '.ael/.gitignore'), '.gen/\n');
  file(
    join(root, '.ael/system.k'),
    [
      'import ael',
      'import ael.impl',
      'import ael.ref',
      'ael.Component("buyer") { title = "Buyer", statement = "Approve orders.", satisfies = [ref.requirement("order")] }',
      'impl.Bind(ref.component("buyer")) { owns = [impl.glob("checks/**")] }',
      'ael.Requirement("order") { title = "Total", statement = "Order 64." }',
      'impl.Bind(ref.requirement("order")) {',
      '  obligations = [impl.Obligation("total") {',
      '    property = "Trial plus balance equals 64."',
      '    critical = True',
      '    scopes = ["trial"]',
      '    requires = [impl.Verify {',
      '      method = "node_test"',
      '      verifier = impl.file("checks/order.mjs")',
      '      argument = "Add the first four units back to the balance."',
      '    }]',
      '  }]',
      '}',
    ].join('\n'),
  );
  file(
    join(root, 'checks/order.mjs'),
    "import {test} from 'node:test';import assert from 'node:assert/strict';test('total',()=>assert.equal(4+60,64));\n",
  );
  const task = {
    claim: 'requirement.order',
    obligation: 'total',
    scope: 'trial',
    verifier: 'file:checks/order.mjs',
  };
  const expectation = {
    ...task,
    id: 'sum',
    property: 'Trial plus balance equals 64.',
    critical: true,
    method: 'node_test',
    test: 'total',
  };
  const intents = {
    version: 1,
    commitments: [
      {
        id: 'quantity',
        source: {
          reference: 'order',
          revision: 'one',
          excerpt: 'Order 64.',
          claim: 'requirement.order',
        },
        forbidden_outcome: '68 units',
        expectations: [expectation],
      },
    ],
  };
  file(join(inputs, 'plan.json'), {
    version: 1,
    checks: [{ ...task, runner: { tool: 'node_test', file: 'checks/order.mjs', test: 'total' } }],
  });
  file(join(inputs, 'expectations.json'), { version: 1, expectations: [expectation] });
  file(join(inputs, 'intents.json'), intents);
  for (const name of ['plan.json', 'intents.json', 'expectations.json'])
    copyFileSync(join(inputs, name), join(authority, name));
  execute(cli, 'lock');
  execute('git', 'add', '.');
  execute(
    'git',
    '-c',
    'user.name=Test',
    '-c',
    'user.email=test@example.invalid',
    '-c',
    'commit.gpgsign=false',
    'commit',
    '-qm',
    'Fixture',
  );
  const commit = execute('git', 'rev-parse', 'HEAD').trim();
  execute(
    cli,
    'assurance',
    'collect',
    '--require-complete',
    '--out',
    run,
    '--plan',
    join(authority, 'plan.json'),
  );
  const policy = { version: 2 };
  const pubkeys = [];
  for (const role of ['producer', 'reviewer']) {
    const key = join(temp, role + '.key');
    execute('ssh-keygen', '-q', '-t', 'ed25519', '-N', '', '-f', key);
    const statement = join(authority, role);
    file(
      statement,
      execute(
        cli,
        'assurance',
        'statement',
        run,
        '--role',
        role,
        '--intents',
        join(authority, 'intents.json'),
      ),
    );
    execute('ssh-keygen', '-q', '-Y', 'sign', '-n', 'ael-assurance-v2', '-f', key, statement);
    const publicKey = readFileSync(key + '.pub', 'utf8');
    pubkeys.push(publicKey);
    policy[role] = { id: 'test-' + role, public_key: publicKey };
  }
  assert.notEqual(...pubkeys);
  file(join(authority, 'policy.json'), policy);
  const pins = { root, reference: cli, sha256: hash(cli), authority, run, commit };
  const verify = (overrides = {}, shouldPass = false) => {
    const result = spawnSync(
      process.execPath,
      [wrapper, ...Object.entries({ ...pins, ...overrides }).flatMap(([k, v]) => ['--' + k, v])],
      opts,
    );
    if (result.error) throw result.error;
    assert.equal(result.signal, null);
    if (shouldPass) {
      assert.equal(result.status, 0, result.stderr);
      assert.equal(JSON.parse(result.stdout).assurance.passed, true);
    } else {
      assert.notEqual(result.status, 0);
      assert.equal(result.stdout, '');
    }
  };
  verify({}, true);
  verify({ commit: '0'.repeat(40) });
  verify({ sha256: '0'.repeat(64) });
  verify({ authority: inputs });
  file(join(authority, 'intents.json'), { ...intents, commitments: [] });
  verify();
  file(join(authority, 'intents.json'), intents);
  file(join(inputs, 'intents.json'), { ...intents, commitments: [] });
  verify();
  file(join(inputs, 'intents.json'), intents);
  verify({}, true);
  rmSync(join(authority, 'reviewer.sig'));
  verify();
});

test('bootstrap rejects a binary substitution before executing the reference', (t) => {
  const temp = mkdtempSync(join(tmpdir(), 'ael-pin-'));
  t.after(() => rmSync(temp, { recursive: true, force: true }));
  const fake = join(temp, 'unexpected');
  const marker = join(temp, 'ran');
  writeFileSync(fake, '#!/bin/sh\ntouch "' + marker + '"\n', { mode: 0o700 });
  const result = spawnSync(
    process.execPath,
    [control('./bootstrap.mjs'), '--reference', fake, '--sha256', hash(cli), '--candidate', cli],
    { encoding: 'utf8' },
  );
  assert.equal(result.status, 1);
  assert.throws(() => readFileSync(marker), { code: 'ENOENT' });
});

test('a candidate that reports success for missing evidence cannot pass bootstrap', (t) => {
  const temp = mkdtempSync(join(tmpdir(), 'ael-false-pass-'));
  t.after(() => rmSync(temp, { recursive: true, force: true }));
  const candidate = join(temp, 'candidate');
  const marker = join(temp, 'checked');
  writeFileSync(
    candidate,
    [
      '#!/bin/sh',
      'if [ "$1" = lock ]; then exec "$CONTROL_CLI" "$@"; fi',
      'printf "%s" "$1" > "$CONTROL_MARKER"',
      `echo '{"assurance":{"passed":true}}'`,
      'exit 0',
    ].join('\n'),
    { mode: 0o700 },
  );
  const result = spawnSync(
    process.execPath,
    [
      control('./bootstrap.mjs'),
      '--reference',
      cli,
      '--sha256',
      hash(cli),
      '--candidate',
      candidate,
    ],
    { encoding: 'utf8', env: { ...process.env, CONTROL_CLI: cli, CONTROL_MARKER: marker } },
  );
  assert.equal(result.status, 1);
  assert.equal(readFileSync(marker, 'utf8'), 'assurance');
  assert.equal(result.stdout, '');
});
