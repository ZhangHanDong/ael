import { execFileSync, spawn } from 'node:child_process';
import { once } from 'node:events';
import { mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { createInterface } from 'node:readline';
import { expect, test } from '@playwright/test';
import { aelBin, privateRuntimeDir, repoRoot } from '../../scripts/engine';
import { DeliverySnapshot, EvidenceDiff } from '../../src/ael/schema';

const spec = `import ael
import ael.impl
import ael.ref

ael.Component("service") { title = "Service", statement = "Serve events.", satisfies = [ref.requirement("available")] }
impl.Bind(ref.component("service")) { code = [impl.glob("src/**"), impl.file("endpoint.mjs")] }
ael.Requirement("available") { title = "Available", statement = "Respond to events." }
impl.Bind(ref.requirement("available")) {
    obligations = [
        impl.Obligation("availability") {
            critical = True
            property = "A request receives a reply."
            scopes = ["local"]
            requires = [impl.Verify {
                method = "node_test"
                verifier = impl.file("endpoint.mjs")
                argument = "Check the endpoint response."
            }]
        }
    ]
}
`;

test('live delivery distinguishes the recorded run, a change forecast and the next receipt', async ({
  page,
}) => {
  test.setTimeout(90_000);
  const tmp = privateRuntimeDir('ael-run-');
  const cwd = join(tmp, 'workspace');
  const { AEL_BASE: _, ...rest } = process.env;
  const env = {
    ...rest,
    AEL_NO_DAEMON: '1',
    XDG_RUNTIME_DIR: tmp,
    GIT_CONFIG_GLOBAL: '/dev/null',
    GIT_CONFIG_NOSYSTEM: '1',
  };
  const bin = aelBin(repoRoot());
  const write = (path: string, text: string) => writeFileSync(join(cwd, path), text);
  const run = (...args: string[]) =>
    execFileSync(bin, args, { cwd, env, encoding: 'utf8', timeout: 30_000 });
  const git = (...args: string[]) => execFileSync('git', args, { cwd, env, timeout: 10_000 });
  const first = '.cache/assurance/one';
  const plan = ['--plan', 'plan.json', '--require-complete'];
  let stop = async () => {};
  try {
    mkdirSync(join(cwd, '.ael'), { recursive: true });
    mkdirSync(join(cwd, 'src'));
    write(
      '.ael/kcl.mod',
      '[package]\nname = "managed"\nedition = "v0.13.3"\nversion = "0.1.0"\n[dependencies]\nael = { path = ".gen/ael" }\n',
    );
    write('.ael/system.k', spec);
    write('.gitignore', '/.cache/\n/.ael/.gen\n');
    write('src/lib.rs', 'pub fn available()->bool{true}\n');
    write('input.txt', '1');
    write(
      'endpoint.mjs',
      `import {test} from 'node:test';import {readFileSync} from 'node:fs';test('response',()=>{if(!readFileSync('input.txt','utf8').trim()) throw Error('empty')});`,
    );
    write(
      'plan.json',
      JSON.stringify({
        version: 1,
        checks: [
          {
            claim: 'requirement.available',
            obligation: 'availability',
            scope: 'local',
            verifier: 'file:endpoint.mjs',
            inputs: ['input.txt'],
            runner: { tool: 'node_test', file: 'endpoint.mjs', test: 'response' },
          },
        ],
      }),
    );
    git('init', '-q');
    run('pin');
    git('add', '.');
    git(
      '-c',
      'user.name=Test',
      '-c',
      'user.email=test@example.invalid',
      'commit',
      '-qm',
      'Declare the endpoint check',
    );
    run('assurance', 'collect', ...plan, '--out', first);
    const server = spawn(
      bin,
      ['serve', '--host', '127.0.0.1', '--port', '0', '--ui-dir', resolve('e2e/artifacts/dist')],
      { cwd, env, stdio: ['ignore', 'ignore', 'pipe'] },
    );
    const closed = once(server, 'close');
    stop = async () => {
      server.kill('SIGTERM');
      await closed;
    };
    const url = await new Promise<string>((res, fail) => {
      const lines = createInterface({ input: server.stderr });
      const timer = setTimeout(() => fail(new Error('Timed out starting delivery server')), 15_000);
      server.once('error', fail);
      server.once('close', () => {
        clearTimeout(timer);
        fail(new Error('Server stopped'));
      });
      lines.on('line', (line) => {
        const address = /^ael serve listening on (http:\/\/127\.0\.0\.1:\d+)$/.exec(line)?.[1];
        if (address) {
          clearTimeout(timer);
          res(address);
        }
      });
    });
    const errors: string[] = [];
    page.on('pageerror', (e) => errors.push(e.message));
    await page.setViewportSize({ width: 360, height: 844 });
    await page.goto(`${url}/#zh`);
    await expect(page).toHaveURL(/view=delivery#zh$/);
    const verdict = page.getByRole('region', { name: '项目结论' });
    await expect(verdict).toContainText('声明的场景全部通过', { timeout: 20_000 });
    await expect(page.getByText('本机采集的报告', { exact: true })).toBeVisible();
    await expect(page.getByText('受检输入一致 · 工具链待复核')).toBeVisible();
    await page.getByText('完整证据矩阵').click();
    await expect(page.getByText('Last local run · recorded toolchain')).toBeVisible();
    await page.goBack();
    await expect(verdict).toContainText('声明的场景全部通过');
    write('input.txt', '2');
    const change = run('assurance', 'diff', '--from', first, ...plan, '--json');
    const forecast = EvidenceDiff.parse(JSON.parse(change));
    expect(forecast.checks[0]?.disposition).toBe('stale');
    await page.getByRole('button', { name: '刷新记录' }).click();
    await expect(page.getByText('受检输入已变化，当前交付待重验')).toBeVisible();
    await expect(verdict).not.toContainText('声明的场景全部通过');
    await page.getByLabel('证据差异文件').setInputFiles({
      name: 'diff.json',
      mimeType: 'application/json',
      buffer: Buffer.from(change),
    });
    const diff = page.getByRole('region', { name: '证据变化' });
    await expect(diff).toContainText('增量预测');
    await expect(diff).toContainText('已过期');
    await expect(diff).toContainText('逐项已过期 1');
    await expect(diff).toContainText('预计执行 1');
    await expect(verdict).not.toContainText('声明的场景全部通过');
    // Changing the shell layout remounts the reader. Keep its file and filters in
    // this workspace only, even when the automatic verdict is stale.
    const filter = diff.getByRole('searchbox');
    await filter.fill('available');
    await diff.getByRole('checkbox').uncheck();
    const explorer = page.getByRole('navigation', { name: 'Explorer' });
    await page.setViewportSize({ width: 1440, height: 900 });
    await expect(explorer).toBeVisible();
    await expect(diff.getByText('关闭导入的差异')).toBeVisible();
    await expect(filter).toHaveValue('available');
    await expect(diff.getByRole('checkbox')).not.toBeChecked();
    await page.setViewportSize({ width: 360, height: 844 });
    await expect(explorer).toBeHidden();
    await expect(filter).toHaveValue('available');
    await expect(diff).toContainText('逐项已过期 1');
    await expect(verdict).not.toContainText('声明的场景全部通过');
    await diff.getByText('关闭导入的差异').click();
    run('assurance', 'collect', ...plan, '--reuse', first, '--out', '.cache/assurance/two');
    const res = await page.request.get(`${url}/api/w/self/delivery`);
    const two = DeliverySnapshot.parse(await res.json());
    expect(two.latest?.comparison?.totals).toEqual(forecast.totals);
    await page.getByRole('button', { name: '刷新记录' }).click();
    await expect(verdict).toContainText('声明的场景全部通过');
    await expect(diff.getByText('查看本次变更')).toBeVisible();
    await diff.getByText(/相比上一次交付/).click();
    await expect(diff.getByText('实际执行记录')).toBeVisible();
    await expect(filter).toHaveValue('');
    await expect(diff.getByRole('checkbox')).toBeChecked();
    await page.setViewportSize({ width: 1440, height: 900 });
    await expect(explorer).toBeVisible();
    await expect(diff.getByText('实际执行记录')).toBeVisible();
    await page.setViewportSize({ width: 360, height: 844 });
    await expect(explorer).toBeHidden();
    await expect(diff.getByText('实际执行记录')).toBeVisible();
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(
      360,
    );
    write('src/lib.rs', 'pub fn available()->bool{false}\n');
    await expect(page.getByText('受检输入已变化，当前交付待重验')).toBeVisible({ timeout: 20_000 });
    await expect(verdict).not.toContainText('声明的场景全部通过');
    await expect(diff.getByText(/相比上一次交付/)).toHaveCount(0);
    expect(errors).toEqual([]);
  } finally {
    await stop();
    rmSync(tmp, { recursive: true, force: true });
  }
});

test('the graph remains the default for a structural workspace and explicit map links survive', async ({
  page,
}) => {
  await page.goto('/w/redis');
  await expect(page).toHaveURL(/\/w\/redis\/?\?view=graph$/);
  await page.goto('/w/self?view=context&theme=light#zh');
  await expect(page).toHaveURL(/view=graph/);
  expect(new URL(page.url()).hash).toBe('#zh');
  await page.goto('/w/self?spot=operation.ael_engine%3A%3Arun_check');
  await expect(page).toHaveURL(/view=graph/);
  expect(new URL(page.url()).searchParams.get('spot')).toBe('operation.ael_engine::run_check');
});
