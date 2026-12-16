// A fork-local, read-only preview. Only --prepare writes a separate worktree.
// Always compare commits, so an unfinished task in the caller's tree stays put.
import { spawnSync } from 'node:child_process';
import { lstatSync, realpathSync } from 'node:fs';
import { basename, dirname, isAbsolute, join, relative, resolve, sep } from 'node:path';
import { parseArgs } from 'node:util';

const upstream = 'https://github.com/0xff-ai/ael.git';
const tracking = 'refs/remotes/upstream/main';
function options() {
  return parseArgs({
    options: {
      offline: { type: 'boolean' },
      json: { type: 'boolean' },
      prepare: { type: 'string' },
      pick: { type: 'string' },
      list: { type: 'boolean' },
      help: { type: 'boolean' },
    },
  }).values;
}

function run(args, allowed = [0]) {
  const result = spawnSync('git', args, { encoding: 'utf8', maxBuffer: 32 << 20 });
  if (result.error) throw result.error;
  if (!allowed.includes(result.status))
    throw new Error(result.stderr.trim() || `git ${args[0]} failed`);
  return result;
}
const git = (...args) => run(args).stdout.trimEnd();
const paths = (a, b) =>
  run(['diff', '--no-renames', '--name-only', '-z', a, b, '--']).stdout.split('\0').filter(Boolean);

function fetchMain() {
  if (!git('remote').split('\n').includes('upstream')) {
    git('remote', 'add', '-t', 'main', 'upstream', upstream);
    git('remote', 'set-url', '--push', 'upstream', 'DISABLED');
  }
  const url = git('remote', 'get-url', 'upstream');
  if (!/^(?:https:\/\/github\.com\/|git@github\.com:)0xff-ai\/ael(?:\.git)?$/.test(url))
    throw new Error('Unexpected upstream URL. No remote was replaced.');
  git('fetch', '--no-tags', '--no-recurse-submodules', 'upstream', `refs/heads/main:${tracking}`);
}

// Both names occur in AEL history. A verifier can be an entire file or one symbol.
function boundFiles(ref) {
  const files = new Set();
  const manifests = git('ls-tree', '--name-only', ref, '--', '.ael/ael.lock', '.ael/ael.pins');
  if (!manifests) throw new Error(`Cannot identify protected verifiers at ${ref}`);
  for (const path of manifests.split('\n')) {
    const pins = JSON.parse(git('show', `${ref}:${path}`));
    for (const entity of Object.values(pins.entities)) {
      for (const file of Object.keys(entity.verifier_files ?? {})) files.add(file);
      for (const entry of Object.values(entity.verifier_symbols ?? {})) {
        if (typeof entry.file !== 'string') throw new Error(`Unknown verifier layout in ${path}`);
        files.add(entry.file);
      }
    }
  }
  return files;
}

function preview(values) {
  if (values.list && (values.prepare !== undefined || values.pick !== undefined))
    throw new Error('Use --list by itself to inspect individual changes.');
  if (!values.offline) fetchMain();
  const fork = git('rev-parse', '--verify', 'HEAD^{commit}');
  const latest = git('rev-parse', '--verify', `${tracking}^{commit}`);
  const base = git('merge-base', fork, latest);
  const [ahead, behind] = git('rev-list', '--left-right', '--count', `${fork}...${latest}`)
    .split(/\s+/)
    .map(Number);
  let target = latest;
  const options = [];
  if (values.pick !== undefined) {
    if (!/^[a-f0-9]{7,64}$/.test(values.pick)) throw new Error('Supply an upstream commit hash.');
    target = git('rev-parse', '--verify', `${values.pick}^{commit}`);
    if (run(['merge-base', '--is-ancestor', target, latest], [0, 1]).status !== 0)
      throw new Error('The selected commit is outside upstream/main.');
    const parents = git('rev-list', '--parents', '-n1', target).split(' ').slice(1);
    if (parents.length !== 1) throw new Error('Select a single-parent upstream commit.');
    if (run(['merge-base', '--is-ancestor', target, fork], [0, 1]).status === 0)
      throw new Error('The selected commit is already in the fork.');
    options.push(`--merge-base=${parents[0]}`);
  }
  const pins = boundFiles(fork);
  const report = {
    fork,
    upstream: latest,
    base,
    ahead,
    behind,
    ...compare(fork, target, options, pins),
  };
  if (values.list) {
    // Every patch is compared to the same fork HEAD. A clean textual merge
    // may still require earlier changes, review and tests.
    const entries = git(
      'log',
      '--reverse',
      '--no-merges',
      '--format=%H%x00%P%x00%s',
      `${fork}..${latest}`,
    );
    report.picks = entries
      ? entries.split('\n').flatMap((line) => {
          const [sha, parent, title] = line.split('\0');
          if (!parent) return [];
          const result = compare(fork, sha, [`--merge-base=${parent}`], pins);
          return [
            {
              target: sha,
              title: title.replace(/\p{Cc}/gu, ' '),
              status: result.status,
              files: result.files,
            },
          ];
        })
      : [];
  }
  return report;
}

function compare(fork, target, options, pins) {
  const result = run(
    ['merge-tree', '--write-tree', '--name-only', '-z', ...options, fork, target],
    [0, 1],
  );
  const [tree, ...entries] = result.stdout.split('\0');
  const conflicts = entries.slice(0, entries.indexOf(''));
  if (
    !/^(?:[a-f0-9]{40}|[a-f0-9]{64})$/.test(tree) ||
    Boolean(result.status) !== Boolean(conflicts.length)
  )
    throw new Error('Could not read the Git merge preview.');
  const changed = paths(fork, tree);
  const needsReview = changed.filter((file) => file.startsWith('.ael/') || pins.has(file));
  const automation = changed.filter((file) => file.startsWith('.github/workflows/'));
  const status = conflicts.length
    ? 'conflicts'
    : !changed.length
      ? 'current'
      : needsReview.length || automation.length
        ? 'review'
        : 'clean';
  return {
    target,
    status,
    files: changed.length,
    conflicts,
    protected: needsReview,
    workflows: automation,
    delivery: changed.filter(
      (file) =>
        file.startsWith('ui/src/delivery/') ||
        file === 'ui/src/main.tsx' ||
        file.startsWith('ui/scripts/site/delivery') ||
        file === 'ui/scripts/build-docs.mjs' ||
        file.startsWith('scripts/assurance/delivery') ||
        file === 'ui/src/Workbench.tsx' ||
        file === 'ui/src/app/subjects/Assurance.tsx' ||
        file === 'ui/src/app/subjects/Check.tsx' ||
        /^ui\/src\/review\/(?:assurance|inspection|intent)\.ts$/.test(file),
    ),
    tree: result.status ? null : tree,
  };
}

function prepare(report, values) {
  const root = realpathSync(git('rev-parse', '--show-toplevel'));
  const requested = resolve(values.prepare);
  const path = join(realpathSync(dirname(requested)), basename(requested));
  const rel = relative(root, path);
  if (
    (!isAbsolute(rel) && !rel.startsWith(`..${sep}`)) ||
    lstatSync(path, { throwIfNoEntry: false })
  )
    throw new Error('Use a new directory outside this checkout.');
  const branch = `sync/${values.pick ? 'pick-' : 'main-'}${report.target.slice(0, 12)}`;
  git('worktree', 'add', '-b', branch, path, report.fork);
  const inReview = ['-C', path, '-c', 'rerere.enabled=false'];
  const args = values.pick ? ['cherry-pick', '--no-commit'] : ['merge', '--no-ff', '--no-commit'];
  git(...inReview, ...args, report.target);
  if (git(...inReview, 'write-tree') !== report.tree)
    throw new Error(`Staged result differs from the preview. Inspect ${path}`);
  return { path, branch };
}

try {
  const values = options();
  if (values.help) {
    console.log(
      'node scripts/upstream/sync.mjs [--offline] [--json] [--list | [--pick <sha>] [--prepare <new-directory>]]',
    );
  } else {
    const report = preview(values);
    if (values.prepare !== undefined && report.status === 'clean')
      report.worktree = prepare(report, values);
    if (values.json) console.log(JSON.stringify(report, null, 2));
    else {
      console.log(
        `Fork ${report.fork.slice(0, 10)} · upstream/main ${report.upstream.slice(0, 10)}`,
      );
      console.log(`${report.ahead} fork commits · ${report.behind} upstream commits`);
      console.log(
        report.target.slice(0, 10) +
          ' · ' +
          report.status +
          ' · ' +
          report.files +
          ' changed files',
      );
      if (report.picks) {
        for (const item of report.picks)
          console.log(`${item.target.slice(0, 10)}  ${item.status.padEnd(10)}  ${item.title}`);
      } else
        for (const key of ['conflicts', 'protected', 'workflows', 'delivery']) {
          if (report[key].length)
            console.log(`${key} (${report[key].length})\n  ${report[key].join('\n  ')}`);
        }
      if (report.worktree) console.log(`Staged for review in ${report.worktree.path}`);
    }
    if (report.status === 'conflicts' || report.status === 'review') process.exitCode = 1;
  }
} catch (error) {
  console.error(error.message);
  process.exitCode = 2;
}
