import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';

export const runner = resolve('target/release/relax');
const clean = Object.fromEntries(
  Object.entries(process.env).filter(([k]) => !k.startsWith('RELAX_')),
);

// Associate the exact --extern value with the runner's transitive dependencies.
// The standalone rustc comparisons must keep their original search paths.
const dependencyFlags = new Map();

export function run(bin, args, { cwd = process.cwd(), status = 0, timeout = 120_000 } = {}) {
  if (bin === 'rustc' && args.includes('--extern')) {
    const flags = args.flatMap((arg, i) =>
      args[i - 1] === '--extern' ? (dependencyFlags.get(arg) ?? []) : [],
    );
    args = [...args, ...flags];
  }
  const result = spawnSync(bin, args, {
    cwd,
    encoding: 'utf8',
    timeout,
    maxBuffer: 16 << 20,
    env: {
      ...clean,
      CARGO_TARGET_DIR: join(cwd, 'target'),
      CARGO_NET_OFFLINE: 'true',
      RELAX_OFFLINE: '1',
      RELAX_STD: resolve('libs/relax/compiler/std'),
    },
  });
  if (result.error) throw result.error;
  assert.equal(result.status, status, `${bin} · ${(result.stdout + result.stderr).slice(-3000)}`);
  return result;
}

// Use the exact library Cargo linked into the runner, even in a warm target directory.
export function build() {
  const { stdout } = run(
    'cargo',
    [
      'build',
      '--release',
      '--locked',
      '--offline',
      '-p',
      'relax-runner',
      '--bin',
      'relax',
      '--message-format=json',
    ],
    { timeout: 3600_000 },
  );
  const events = stdout
    .trim()
    .split('\n')
    .map((row) => JSON.parse(row));
  assert.ok(events.some((e) => e.reason === 'build-finished' && e.success));
  assert.ok(events.some((e) => e.reason === 'compiler-artifact' && e.executable === runner));
  const { library, dependencies } = compilerArtifacts(events);
  dependencyFlags.set(
    `relax_compiler=${library}`,
    dependencies.flatMap((dir) => ['-L', `dependency=${dir}`]),
  );
  return library;
}

// Cargo may put each crate in its own directory. Only link artifacts from
// this build. Scanning a warm target can mix incompatible crate versions.
export function compilerArtifacts(events) {
  const artifacts = events.filter((e) => e.reason === 'compiler-artifact');
  const libs = artifacts
    .filter((e) => e.target.name === 'relax_compiler')
    .flatMap((e) => e.filenames.filter((path) => path.endsWith('.rlib')));
  assert.equal(libs.length, 1);
  const [library] = libs;
  const dirs = new Set();
  for (const { filenames, target } of artifacts) {
    for (const file of filenames) {
      if (file.endsWith('.rlib') || target.kind.includes('proc-macro')) dirs.add(dirname(file));
    }
  }
  // The probe already includes the compiler's own directory.
  dirs.delete(dirname(library));
  return { library, dependencies: [...dirs] };
}

export function project(t, source) {
  const cwd = mkdtempSync(join(tmpdir(), 'relax-pair-'));
  t.after(() => rmSync(cwd, { recursive: true, force: true }));
  mkdirSync(join(cwd, 'src'));
  writeFileSync(
    join(cwd, 'Cargo.toml'),
    '[package]\nname="paired"\nversion="0.0.0"\nedition="2021"\n\n[workspace]\n',
  );
  writeFileSync(join(cwd, 'src/main.rs'), source);
  return cwd;
}

const main = 'src/main.rs';
function rustcErrors(cwd, status) {
  const { stderr } = run(
    'rustc',
    ['--edition=2021', '--emit=metadata', '--error-format=json', main],
    { cwd, status },
  );
  return stderr
    .split('\n')
    .filter(Boolean)
    .map((line) => JSON.parse(line))
    .filter((d) => d.level === 'error' && d.code)
    .map((d) => {
      const spans = d.spans.filter((s) => s.is_primary);
      assert.equal(spans.length, 1);
      assert.equal(spans[0].file_name, main);
      return [d.code.code, spans[0].line_start, spans[0].column_start];
    });
}

function relaxErrors(cwd, status) {
  const { stdout, stderr } = run(runner, ['check', '--quiet', 'paired'], { cwd, status });
  const output = stdout + stderr;
  assert.match(output, /1 crates type- and borrow-checked/);
  assert.deepEqual(
    [...output.matchAll(/, (\d+) errors?$/gm)].map((m) => Number(m[1])),
    [status],
  );
  // Relax emits compact type diagnostics and multiline borrow diagnostics.
  const errors = [];
  for (const match of output.matchAll(/^(.+\/src\/main\.rs):(\d+):(\d+): (E\d{4}):/gm))
    errors.push([match[4], Number(match[2]), Number(match[3])]);
  for (const match of output.matchAll(
    /^error\[(E\d{4})\]:[^\n]*\n\s*--> .+\/src\/main\.rs:(\d+):(\d+)/gm,
  ))
    errors.push([match[1], Number(match[2]), Number(match[3])]);
  return errors;
}

// Each pair changes one line. A shared mistake by both compilers must also pass
// the independent expected verdict, diagnostic code and primary source line.
export function compareChecks(t, pairs) {
  assert.equal(pairs.length, 5);
  assert.equal(new Set(pairs.map(([name]) => name)).size, pairs.length);
  build();
  for (const [name, code, good, bad, ...body] of pairs) {
    const line = body.indexOf('$') + 2;
    assert.ok(line >= 2 && body.lastIndexOf('$') === line - 2);
    assert.notEqual(good, bad);
    for (const status of [0, 1]) {
      const lines = body.map((s) => (s === '$' ? (status ? bad : good) : s));
      const cwd = project(t, `fn main() {\n    ${lines.join('\n    ')}\n}\n`);
      const rustc = rustcErrors(cwd, status);
      const relax = relaxErrors(cwd, status);
      for (const diagnostics of [rustc, relax]) {
        assert.deepEqual(
          diagnostics.map(([id, row]) => [id, row]),
          status ? [[code, line]] : [],
          name,
        );
      }
      console.log(name, status ? 'rejected' : 'accepted', { rustc, relax });
    }
  }
}
