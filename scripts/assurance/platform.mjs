import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { test } from 'node:test';

test('production manifests respect layer direction and library ownership', () => {
  const { packages } = JSON.parse(execFileSync('cargo', [
    'metadata', '--locked', '--offline', '--format-version', '1', '--no-deps',
  ], { encoding: 'utf8' }));
  const edges = {
    'ael-ast': [],
    'ael-model': [],
    'ael-kcl': ['ael-model'],
    'ael-engine': ['ael-ast', 'ael-kcl', 'ael-model'],
    'ael-cli': ['ael-engine', 'ael-model'],
    'ael-wasm': ['ael-kcl', 'ael-model'],
  };
  const members = new Set(packages.map((pkg) => pkg.name));
  assert.deepEqual(members, new Set([...Object.keys(edges), 'ael-testkit']));
  for (const { name, dependencies } of packages) {
    if (name === 'ael-testkit') continue;
    const direct = new Set(dependencies.filter((dep) => dep.kind !== 'dev').map((dep) => dep.name));
    // Cargo reports canonical names even for a renamed dependency.
    assert.deepEqual([...direct].filter((dep) => members.has(dep)).sort(), edges[name], name);
    for (const dep of direct) {
      if (/^kcl(?:-|$)/.test(dep)) assert.equal(name, 'ael-kcl', dep);
      if (/^tree-sitter(?:-|$)/.test(dep)) assert.equal(name, 'ael-ast', dep);
      if (/^(?:axum|tokio)(?:-|$)/.test(dep)) assert.equal(name, 'ael-cli', dep);
    }
  }
});
