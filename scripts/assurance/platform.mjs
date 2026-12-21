import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { test } from 'node:test';

test('production manifests respect layer direction and library ownership', () => {
  const { packages } = JSON.parse(execFileSync('cargo', [
    'metadata', '--locked', '--offline', '--format-version', '1', '--no-deps',
  ], { encoding: 'utf8' }));
  const languages = [
    'c', 'csharp', 'cuda', 'gdscript', 'go', 'java', 'luau', 'python', 'rust', 'solidity', 'typescript',
  ];
  const packs = languages.map(language => 'ael-lang-' + language);
  const edges = {
    'ael-ast': [],
    'ael-project-npm': ['ael-ast'],
    'ael-langs': ['ael-ast', ...packs],
    'ael-model': [],
    'ael-kcl': ['ael-model'],
    'ael-engine': ['ael-ast', 'ael-kcl', 'ael-langs', 'ael-model'],
    'ael-cli': ['ael-engine', 'ael-model'],
    'ael-wasm': ['ael-kcl', 'ael-model'],
  };
  // Keep the grammar list independent of the observed manifests. A renamed
  // dependency still has to match its canonical package and owning language.
  const parsers = new Map([['ael-ast', ['tree-sitter']]]);
  for (const language of languages) {
    const name = 'ael-lang-' + language;
    edges[name] = ['ael-ast'];
    if (language === 'solidity' || language === 'typescript') edges[name].push('ael-project-npm');
    const grammar = language === 'csharp' ? 'c-sharp' : language;
    parsers.set(name, ['tree-sitter', 'tree-sitter-' + grammar]);
  }
  const members = new Set(packages.map((pkg) => pkg.name));
  assert.deepEqual(members, new Set([...Object.keys(edges), 'ael-testkit']));
  for (const { name, dependencies } of packages) {
    if (name === 'ael-testkit') continue;
    const direct = new Set(dependencies.filter((dep) => dep.kind !== 'dev').map((dep) => dep.name));
    // Cargo reports canonical names even for a renamed dependency.
    assert.deepEqual([...direct].filter((dep) => members.has(dep)).sort(), edges[name], name);
    const parserDeps = [...direct].filter(dep => /^tree-sitter(?:-|$)/.test(dep)).sort();
    assert.deepEqual(parserDeps, parsers.get(name) ?? [], name + ' parser dependencies');
    for (const dep of direct) {
      if (/^kcl(?:-|$)/.test(dep)) assert.equal(name, 'ael-kcl', dep);
      if (/^(?:axum|tokio)(?:-|$)/.test(dep)) assert.equal(name, 'ael-cli', dep);
    }
  }
});
