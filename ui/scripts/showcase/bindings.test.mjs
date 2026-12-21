import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { currentBindings } from './bindings.mjs';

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
