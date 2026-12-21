import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { currentBindings } from './bindings.mjs';
import { compilerArtifacts } from './relax/lab/checks/common.mjs';
import { packageGraph } from './relax/lab/dependencies.mjs';

test('a component keeps its globs and its concrete anchors in the same binding', () => {
  const source = `impl.Bind(ref.component("queue")) {
    owns = [
        impl.glob("src/queue/**")
        impl.glob("tests/queue/**")
    ]
    code = [impl.symbol("enqueue")]
}
impl.Bind(ref.component("io")) {owns = [impl.glob("src/io/**")]}
impl.Bind(ref.component("queue").operation("push")) {
    code = [impl.file("src/queue/push.rs")]
}`;
  const result = currentBindings(source);
  assert.equal(
    result,
    `impl.Bind(ref.component("queue")) {
    code = [
        impl.glob("src/queue/**")
        impl.glob("tests/queue/**")
    ] + [impl.symbol("enqueue")]
}
impl.Bind(ref.component("io")) {code = [impl.glob("src/io/**")]}
impl.Bind(ref.component("queue").operation("push")) {
    code = [impl.file("src/queue/push.rs")]
}`,
  );
  assert.equal(currentBindings(result), result);
});

test('external packages, decisions and verification limits retain their contents', () => {
  const original = `    packages = ["mio", "react-dom/client"]
    governs = [ref.component("net")]
    verified_by = [impl.file("checks/net.txt")]
    unverified = [impl.Gap {reason = "The text owns = [a] is data."}]
    obligations = [check]`;
  assert.equal(
    currentBindings(original),
    `    code = [impl.package("mio"), impl.package("react-dom/client")]
    affects = [ref.component("net")]
    verifiers = [impl.file("checks/net.txt")]
    gaps = [impl.Gap {reason = "The text owns = [a] is data."}]
    obligations = [check]`,
  );
  assert.throws(() => currentBindings('    packages = ["ok", 1]'));
});

test('only a unique component pin can supply a missing symbol path', () => {
  const source = `impl.Bind(ref.component("net")) {
    owns = [impl.glob("src/**")]
    code = [
        impl.symbol("util::send", purpose = "Send bytes.")
        impl.symbol("recv", file = "src/explicit.rs")
        impl.symbol("close")
        impl.symbol("open")
    ]
}`;
  const entities = {
    'component.net': {
      signatures: {
        'src::net::util::send': { file: 'src/net/util.rs' },
        'src::net::recv': { file: 'src/net.rs' },
        'src::a::close': { file: 'src/a.rs' },
        'src::b::close': { file: 'src/b.rs' },
      },
    },
    'component.app': { signatures: { 'src::open': { file: 'src/app.rs' } } },
  };
  const result = currentBindings(source, entities);
  assert.ok(
    result.includes('impl.symbol("util::send", file = "src/net/util.rs", purpose = "Send bytes.")'),
  );
  assert.ok(result.includes('impl.symbol("recv", file = "src/explicit.rs")'));
  assert.ok(result.includes('impl.symbol("close")'));
  assert.ok(result.includes('impl.symbol("open")'));
  assert.equal(currentBindings(result, entities), result);
});

test('hydrating a local Relax overlay preserves every byte checked by its runner', () => {
  for (const source of ['./relax/overlay/', './relax/lab/overlay/']) {
    const base = new URL(source, import.meta.url);
    const spec = readFileSync(new URL('system.k', base), 'utf8');
    const { entities } = JSON.parse(readFileSync(new URL('ael.pins', base), 'utf8'));
    assert.equal(currentBindings(spec, entities), spec, source);
  }
});

test('the lab checks one owner per Cargo manifest and matches edges to uses', () => {
  const metadata = {
    workspace_root: '/repo',
    workspace_members: ['cli', 'lib'],
    packages: [
      {
        id: 'cli',
        name: 'runner',
        manifest_path: '/repo/tools/Cargo.toml',
        dependencies: [{ path: '/repo/core', name: 'engine' }],
      },
      { id: 'lib', name: 'engine', manifest_path: '/repo/core/Cargo.toml', dependencies: [] },
    ],
  };
  const component = (id, pattern, uses) => ({
    entity: { key: { kind: 'component', id }, body: { Component: { uses } } },
    impl_binding: {
      code: [
        { kind: 'symbol', name: 'run', file: 'tools/src/main.rs' },
        { kind: 'glob', pattern },
      ],
    },
  });
  const tools = component('tools', 'tools/**', [{ kind: 'component', id: 'core' }]);
  const core = component('core', 'core/**', []);
  assert.deepEqual(packageGraph(metadata, { matches: [core, tools] }), {
    members: 2,
    edges: ['tools -> core'],
    witnesses: [{ from: 'runner', to: 'engine', source: 'tools', target: 'core' }],
  });
  assert.throws(() => packageGraph(metadata, { matches: [tools] }), {
    code: 'ERR_ASSERTION',
    actual: 0,
    expected: 1,
  });
  const overlap = component('overlap', 'core/**', []);
  assert.throws(() => packageGraph(metadata, { matches: [tools, core, overlap] }), {
    code: 'ERR_ASSERTION',
    actual: 2,
    expected: 1,
  });
  const missing = component('tools', 'tools/**', []);
  assert.throws(() => packageGraph(metadata, { matches: [core, missing] }), {
    code: 'ERR_ASSERTION',
    actual: ['tools -> core'],
    expected: [],
  });
});

test('Relax Lab links the Cargo artifacts of the runner across shared and per-crate directories', () => {
  const artifact = (name, filenames, kind = 'lib') => ({
    reason: 'compiler-artifact',
    target: { name, kind: [kind] },
    filenames,
  });
  const shared = 'target/release/deps';
  const library = `${shared}/librelax_compiler-hash.rlib`;
  const compiler = artifact('relax_compiler', [library, `${shared}/librelax_compiler-hash.rmeta`]);
  const together = [compiler, artifact('relax_types', [`${shared}/librelax_types.rlib`])];
  assert.deepEqual(compilerArtifacts(together), { library, dependencies: [] });

  const split = [
    ...together,
    artifact('relax_codegen', ['build/codegen/out/librelax_codegen.rlib']),
    artifact('helper', ['build/codegen/out/libhelper.rlib']),
    artifact('derive', ['build/derive/out/libderive.dylib'], 'proc-macro'),
    artifact('build-script-build', ['build/other/out/build-script-build'], 'custom-build'),
    artifact('relax', ['target/release/relax'], 'bin'),
    { reason: 'build-finished', success: true },
  ];
  assert.deepEqual(compilerArtifacts(split), {
    library,
    dependencies: ['build/codegen/out', 'build/derive/out'],
  });
  assert.throws(() => compilerArtifacts([]), assert.AssertionError);
  assert.throws(() => compilerArtifacts([...split, compiler]), assert.AssertionError);
});
