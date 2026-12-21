import assert from 'node:assert/strict';
import { dirname, matchesGlob, relative } from 'node:path';

// Compare direct path dependencies between workspace members. Include all
// declared targets and features, independent of the current host's build.
export function packageGraph(metadata, graph) {
  const components = graph.matches.filter((m) => m.entity.key.kind === 'component');
  const members = new Set(metadata.workspace_members);
  const packages = metadata.packages.filter((pkg) => members.has(pkg.id));
  assert.ok(packages.length > 0);
  assert.equal(packages.length, members.size);
  const owners = new Map();
  for (const pkg of packages) {
    const path = relative(metadata.workspace_root, pkg.manifest_path);
    const matches = components.filter((m) =>
      m.impl_binding?.code?.some(
        (binding) => binding.kind === 'glob' && matchesGlob(path, binding.pattern),
      ),
    );
    assert.equal(matches.length, 1, `Expected one AEL component for ${path}`);
    owners.set(dirname(pkg.manifest_path), matches[0].entity.key.id);
  }

  const actual = new Set();
  const witnesses = [];
  for (const pkg of packages) {
    const source = owners.get(dirname(pkg.manifest_path));
    for (const dep of pkg.dependencies) {
      const target = owners.get(dep.path);
      if (!target || target === source) continue;
      actual.add(`${source} -> ${target}`);
      witnesses.push({ from: pkg.name, to: dep.name, source, target });
    }
  }
  // The external Node harness has no workspace manifest. It cannot provide
  // Cargo evidence for its own calls into the runner and compiler.
  const modeled = new Set(owners.values());
  const declared = new Set();
  for (const { entity } of components) {
    const from = entity.key.id;
    if (!modeled.has(from)) continue;
    for (const to of entity.body.Component.uses ?? []) {
      if (modeled.has(to.id)) declared.add(`${from} -> ${to.id}`);
    }
  }
  assert.deepEqual([...actual].sort(), [...declared].sort(), 'Cargo paths and AEL uses disagree');
  return { members: members.size, edges: [...actual].sort(), witnesses };
}
