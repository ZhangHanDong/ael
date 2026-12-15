// Only the remote repository is simulated. Both bundles are fresh production
// builds and Chromium runs the released compiler in a real dedicated worker.
import assert from 'node:assert/strict';
import { execFileSync, spawn } from 'node:child_process';
import { once } from 'node:events';
import { copyFileSync, mkdirSync, mkdtempSync, realpathSync, rmSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { createInterface } from 'node:readline';
import { test } from 'node:test';

const ui = resolve('ui');
const fromUI = createRequire(join(ui, 'package.json'));
const { chromium } = fromUI('@playwright/test');
const { preview } = fromUI('vite');
const wasm = resolve('target/wasm32-wasip1/wasm-release/ael-wasm.wasm');
const manifest = '[package]\nname = "demo"\nedition = "v0.13.3"\nversion = "0.1.0"\n[dependencies]\nael = { path = ".gen/ael" }\n';
const spec = (id, title) => 'import ael\nael.Component("' + id + '") { title = "' + title + '", statement = "Browser probe." }\n';

function bundle(out, isStatic) {
  execFileSync(process.execPath, ['node_modules/vite/bin/vite.js', 'build', '--outDir', out], {
    cwd: ui,
    env: { ...process.env, VITE_STATIC_DEMO: isStatic ? '1' : '0', VITE_BASE_PATH: '/', VITE_AEL_WASM_URL: '' },
    timeout: 180_000,
  });
}

async function serve(t, root, assets, runtime) {
  assert.ok(process.env.AEL_BIN, 'AEL_BIN must be the collecting binary');
  const child = spawn(process.env.AEL_BIN, [
    '--root', root, 'serve', '--host', '127.0.0.1', '--port', '0', '--ui-dir', assets,
  ], {
    env: { ...process.env, XDG_RUNTIME_DIR: runtime, AEL_NO_DAEMON: '1' },
    stdio: ['ignore', 'ignore', 'pipe'],
  });
  const stopped = once(child, 'close');
  t.after(async () => {
    child.kill('SIGTERM');
    await stopped;
  });
  return await new Promise((done, fail) => {
    const timer = setTimeout(() => fail(new Error('Timed out starting ael serve')), 30_000);
    const lines = createInterface({ input: child.stderr });
    const errors = [];
    child.once('error', fail);
    child.once('close', () => {
      clearTimeout(timer);
      fail(new Error(errors.join('\n')));
    });
    lines.on('line', (line) => {
      errors.push(line);
      const url = /^ael serve listening on (http:\/\/127\.0\.0\.1:\d+)$/.exec(line)?.[1];
      if (url) {
        clearTimeout(timer);
        done(url);
      }
    });
  });
}

test('local and static maps stay lazy until Chromium compiles a pinned GitHub workspace', async (t) => {
  const dir = realpathSync(mkdtempSync(join(tmpdir(), 'ael-ui-')));
  const repo = join(dir, 'demo');
  const live = join(dir, 'live');
  const pages = join(dir, 'pages');
  t.after(() => rmSync(dir, { force: true, recursive: true }));
  mkdirSync(join(repo, '.ael'), { recursive: true });
  writeFileSync(join(repo, '.ael/kcl.mod'), manifest);
  writeFileSync(join(repo, '.ael/system.k'), spec('local_probe', 'Local probe'));
  execFileSync('git', ['init', '-q', repo]);
  bundle(live, false);
  bundle(pages, true);
  copyFileSync(wasm, join(pages, 'ael-wasm.wasm'));
  execFileSync(process.execPath, [
    'ui/scripts/export-static-demo.mjs', '--workspace', 'self=' + repo, '--out', join(pages, 'demo-data'),
  ], { timeout: 60_000, env: { ...process.env, AEL_NO_DAEMON: '1' } });

  const local = await serve(t, repo, live, dir);
  const site = await preview({
    root: ui, configFile: false, build: { outDir: pages },
    preview: { host: '127.0.0.1', port: 0 }, logLevel: 'error',
  });
  t.after(() => site.close());
  const origin = 'http://127.0.0.1:' + site.httpServer.address().port;
  const browser = await chromium.launch();
  t.after(() => browser.close());
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
  const urls = [];
  const workers = [];
  const errors = [];
  page.on('pageerror', (error) => errors.push(error.message));
  page.on('request', (req) => urls.push(req.url()));
  page.on('worker', (worker) => {
    if (/wasm\.worker/.test(worker.url())) workers.push(worker.url());
  });
  const sha = 'a'.repeat(40);
  const tree = 'https://api.github.com/repos/example/demo/git/trees/' + sha + '?recursive=1';
  const raw = 'https://raw.githubusercontent.com/example/demo/' + sha + '/';
  const files = new Map([
    ['.ael/kcl.mod', manifest],
    ['.ael/system.k', spec('remote_probe', 'Remote probe')],
  ]);
  await page.route('https://**/*', async (route) => {
    const url = route.request().url();
    if (url === tree) return route.fulfill({
      json: { tree: [...files.keys(), 'not-a-spec.rs'].map((path) => ({ path, type: 'blob' })), truncated: false },
    });
    const file = url.startsWith(raw) && files.get(url.slice(raw.length));
    if (file) return route.fulfill({ body: file, contentType: 'text/plain' });
    errors.push(url);
    await route.abort();
  });

  const open = async (url, component) => {
    await page.goto(url);
    await page.getByTestId('graph').locator('[data-atlas-key="component.' + component + '"]').waitFor();
  };
  const modules = () => urls.filter((url) => url.endsWith('.wasm'));
  await open(local + '/w/self?view=graph', 'local_probe');
  assert.ok(urls.some((url) => url.startsWith(local + '/api/w/self/graph')));
  const split = urls.length;
  await open(origin + '/w/self?view=graph', 'local_probe');
  assert.ok(urls.includes(origin + '/demo-data/w/self/graph.json'));
  assert.deepEqual([workers, modules()], [[], []]);

  await open(origin + '/w/gh-' + sha + '-example_demo?view=graph', 'remote_probe');
  assert.deepEqual(modules(), [origin + '/ael-wasm.wasm']);
  assert.equal(workers.length, 1);
  assert.deepEqual(urls.filter((url) => url.startsWith('https://')).sort(),
    [tree, ...[...files.keys()].map((file) => raw + file)].sort());
  assert.deepEqual(urls.slice(split).filter((url) => url.includes('/api/')), []);
  assert.deepEqual(errors, []);
  t.diagnostic('Chromium ' + browser.version() + ' loaded one WASI worker and one module for the remote map.');
});
