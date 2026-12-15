// Exercise the actual release artifact. No host import should participate in this call.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';

test('WASI plugin hook rejects both empty and populated requests', () => {
  const bytes = readFileSync('target/wasm32-wasip1/wasm-release/ael-wasm.wasm');
  const module = new WebAssembly.Module(bytes);
  const imports = {};
  for (const { module: origin, name, kind } of WebAssembly.Module.imports(module)) {
    assert.equal(kind, 'function');
    (imports[origin] ??= {})[name] = () => assert.fail('unexpected import ' + name);
  }
  const { memory, kcl_plugin_invoke_json_wasm: invoke } = new WebAssembly.Instance(
    module, imports,
  ).exports;
  const offset = memory.grow(1) * 65536;
  const view = new Uint8Array(memory.buffer);
  view.set(new TextEncoder().encode('demo.method\0[]\0{}\0'), offset);
  for (const args of [[0, 0, 0], [offset, offset + 12, offset + 15]]) {
    const ptr = invoke(...args) >>> 0;
    const end = view.indexOf(0, ptr);
    assert.ok(ptr > 0 && end > ptr);
    const result = JSON.parse(new TextDecoder().decode(view.subarray(ptr, end)));
    assert.deepEqual(result, { __kcl_PanicInfo__: 'KCL plugins are disabled in AEL' });
  }
});
