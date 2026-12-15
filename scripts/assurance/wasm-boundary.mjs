import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';

test('WASI release excludes native dependency families and socket imports', () => {
  const tree = execFileSync('cargo', [
    'tree', '--locked', '--offline', '--target', 'wasm32-wasip1', '-p', 'ael-wasm',
    '--edges', 'normal', '--prefix', 'none', '--format', '{p}',
  ], { encoding: 'utf8' });
  const names = new Set(tree.trim().split('\n').map((line) => line.split(' ')[0]));
  for (const name of ['ael-wasm', 'ael-model', 'ael-kcl', 'kcl-runner']) assert.ok(names.has(name), name);
  for (const name of names) {
    assert.doesNotMatch(name, /^(?:ael-(?:ast|engine|cli)|tree-sitter|gix|tokio|axum|socket2|mio)(?:-|$)/);
  }
  const wasm = new WebAssembly.Module(readFileSync('target/wasm32-wasip1/wasm-release/ael-wasm.wasm'));
  const imports = WebAssembly.Module.imports(wasm);
  assert.ok(imports.some((entry) => entry.name === 'fd_write'));
  for (const entry of imports) {
    assert.equal(entry.module, 'wasi_snapshot_preview1');
    assert.doesNotMatch(entry.name, /^sock_/);
  }
  assert.ok(WebAssembly.Module.exports(wasm).some((e) => e.name === '_start' && e.kind === 'function'));
});
