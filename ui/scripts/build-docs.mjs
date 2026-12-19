// Generated only for Pages. Serve the same handbook and skills that ship in the CLI.
// The public build has an explicit source list and never reads a local run directory.
import { execFileSync } from 'node:child_process';
import { copyFileSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { basename, dirname, join, posix } from 'node:path';
import { fileURLToPath } from 'node:url';
import { aelBin, repoRoot } from './engine.ts';
import { publishExamples } from './site/delivery/runs.mjs';

const root = repoRoot();
const source = join(dirname(fileURLToPath(import.meta.url)), 'site');
const dist = join(root, 'ui/dist-pages');
const docs = join(dist, 'docs');
const repo = 'https://github.com/ZhangHanDong/ael';
const revision = execFileSync('git', ['rev-parse', 'HEAD'], { cwd: root, encoding: 'utf8' }).trim();
const cli = aelBin(root);
const read = (name) => readFileSync(name, 'utf8');
const local = (name) => read(join(source, name));
const escapeHtml = (text) => Bun.escapeHTML(String(text));
const ael = (...args) =>
  execFileSync(cli, args, {
    cwd: root,
    encoding: 'utf8',
    env: { ...process.env, AEL_NO_DAEMON: '1' },
  });

// Use the embedded registry so a new upstream skill cannot silently disappear from Pages.
const skills = ael('skill', 'list')
  .trim()
  .split(/\r?\n/)
  .map((line) => {
    const slug = /^ael-[a-z0-9-]+(?=\s|$)/.exec(line)?.[0];
    if (!slug) throw new Error('Unrecognized skill in the CLI registry');
    return slug;
  });
if (new Set(skills).size !== skills.length) throw new Error('Duplicate skill in the CLI registry');

const groups = {
  'Start here': {
    zh: '中文导读',
    delivery: 'Delivery report',
    tokio: 'Tokio cancellation',
    relax: 'Relax 热重载验证',
    'relax-lab': 'Relax 双域与编译对照',
    'self-check': 'Verify AEL',
  },
  Handbook: {
    overview: 'Overview',
    onboarding: 'Onboarding',
    authoring: 'Authoring',
    assurance: 'Evidence and coverage',
    workflow: 'Workflow',
  },
  'Agent skills': {
    skills: 'Install skills',
    ...Object.fromEntries(skills.map((slug) => [slug, slug])),
  },
  Reference: {
    commands: 'Commands',
    schema: 'Schema',
    rules: 'Rules',
    languages: 'Languages',
    'kcl.mod': 'kcl.mod',
  },
};
const slugs = Object.values(groups).flatMap(Object.keys);
const topics = [...Object.keys(groups.Handbook), ...Object.keys(groups.Reference)];
const handbook = JSON.parse(ael('doc', '--full', '--json', ...topics)).sections;
const pages = new Map(handbook.map(({ topic, markdown }) => [topic, markdown]));
for (const slug of skills) {
  const skill = slug.slice('ael-'.length);
  const body = ael('skill', 'show', skill).replace(/^---\n[\s\S]*?\n---\n+/, '');
  pages.set(slug, body.replace(/^(# .+)$/m, `$1\n\n\`ael skill show ${skill}\``));
}

function fromRepo(file) {
  // Rewrite links in existing Markdown relative to its source directory.
  return read(join(root, file)).replace(/\]\(([^)\s]+)\)/g, (match, link) => {
    if (/^(https?:|#)/.test(link)) return match;
    const dest = posix.join(posix.dirname(file), link);
    if (dest.startsWith('handbook/')) return `](../${dest.slice(9).replace('.md', '/')})`;
    if (dest === 'ui/scripts/showcase/relax/README.md') return '](../relax/)';
    if (dest === 'ui/scripts/showcase/relax/lab/README.md') return '](../relax-lab/)';
    return `](${repo}/blob/${revision}/${dest})`;
  });
}
pages.set('tokio', fromRepo('ui/scripts/showcase/tokio/README.md'));
pages.set('relax', fromRepo('ui/scripts/showcase/relax/README.md'));
pages.set('relax-lab', fromRepo('ui/scripts/showcase/relax/lab/README.md'));
pages.set('self-check', fromRepo('scripts/assurance/README.md'));
pages.set('zh', local('zh.md'));
pages.set('delivery', local('delivery.md'));
pages.set('skills', local('skills.md'));

function directory(prefix, selected = '') {
  return Object.entries(groups)
    .map(
      ([group, entries]) =>
        `<section><h3>${group}</h3>${Object.entries(entries)
          .map(
            ([slug, label]) =>
              `<a href="${prefix}${slug}/"${selected === slug ? ' aria-current="page"' : ''}>${label}</a>`,
          )
          .join('')}</section>`,
    )
    .join('');
}

function frame(slug, title, content) {
  const up = slug ? '../' : '';
  return `<!doctype html>
<html lang="${['zh', 'relax', 'relax-lab'].includes(slug) ? 'zh-Hans' : 'en'}">
<head>
<meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>${escapeHtml(title)} | AEL</title>
<meta name="description" content="Explore how AEL connects software claims to evidence, verification scope and tests. Browse the handbook and agent skills.">
<link rel="stylesheet" href="${up}docs.css">
<script defer src="${up}docs.js"></script>
</head>
<body>
<a class="skip" href="#content">Skip to content</a>
<header><div class="top">
  <a class="brand" href="${up || './'}"><span class="mark" aria-hidden="true"><i></i><i></i><i></i><i></i></span>AEL</a>
  <nav aria-label="Main">
    <a href="${up}../book/">Book</a>
    <a href="${up}assurance/">Handbook</a><a href="${up}skills/">Skills</a><a href="${up}tokio/">Tokio</a>
    <a href="${up}relax/">Relax</a><a href="${up}zh/" lang="zh-Hans">中文</a>
  </nav>
  <button type="button" class="search" aria-label="Search docs" aria-haspopup="dialog">
    <svg viewBox="0 0 20 20" aria-hidden="true"><circle cx="8.5" cy="8.5" r="6"/><path d="M13 13l5 5"/></svg><span>Search docs</span><kbd>/</kbd>
  </button>
  <a class="workbench" href="${up}../">Workbench ↗</a>
</div></header>
${content}
<footer><div class="split"><div><b>AEL</b> &nbsp; Maintained in <a href="${repo}">ZhangHanDong/ael</a></div>
  <div><a href="${repo}/tree/${revision}">${revision.slice(0, 7)}</a> &nbsp; <a href="${up}LICENSE.txt">Apache-2.0</a> &nbsp; <a href="${up}NOTICE.txt">Notices</a></div>
</div></footer>
<dialog aria-label="Search documentation"><form method="dialog">
<input type="search" aria-label="Search the handbook, examples and skills" placeholder="Search commands, claims, skills…" autocomplete="off">
<button type="submit">Close</button></form><div class="matches"></div></dialog>
</body></html>`;
}

function plain(fragment) {
  return fragment
    .replace(/<[^>]*>/g, ' ')
    .replace(
      /&(?:amp|lt|gt|quot|#39);/g,
      (entity) => ({ '&amp;': '&', '&lt;': '<', '&gt;': '>', '&quot;': '"', '&#39;': "'" })[entity],
    )
    .replace(/\s+/g, ' ')
    .trim();
}

function tableForNarrowScreens(table) {
  const labels = [...table.matchAll(/<th(?: [^>]*)?>(.*?)<\/th>/g)].map((m) => plain(m[1]));
  let column = 0;
  const marked = table.replace(/<td( [^>]*)?>/g, (_, attrs) => {
    const label = labels[column++ % labels.length] ?? '';
    return `<td${attrs ?? ''} data-label="${escapeHtml(label)}">`;
  });
  return `<div class="wide">${marked}</div>`;
}

function renderDoc(slug, index) {
  const markdown = pages.get(slug);
  if (!markdown) throw new Error(`No CLI content for ${slug}`);
  let section = 0;
  const html = Bun.markdown
    .html(markdown, {
      headings: { ids: true },
      noHtmlBlocks: true,
      noHtmlSpans: true,
    })
    .replace(/<h([1-6]) id="(?:-\d+)?">/g, (_, level) => `<h${level} id="section-${++section}">`);
  const title = plain(html.match(/<h1[^>]*>(.*?)<\/h1>/)?.[1] ?? '');
  if (!title) throw new Error(`Missing title on ${slug}`);
  const sections = [...html.matchAll(/<h([12]) id="([^"]+)">(.+?)<\/h\1>/g)];
  const headings = [];
  for (const [i, match] of sections.entries()) {
    const [, level, id, label] = match;
    if (level === '2') headings.push(`<a href="#${id}">${label}</a>`);
    index.push({
      title,
      section: level === '1' ? '' : plain(label),
      href: `${slug}/#${id}`,
      text: plain(html.slice(match.index + match[0].length, sections[i + 1]?.index)),
    });
  }
  const intro =
    {
      tokio:
        '<a class="textlink" href="../../?__ael_route=w/tokio/assurance">Open Tokio in the Workbench ↗</a>',
      relax:
        '<a class="textlink" href="../../?__ael_route=w/relax%3Fview%3Ddelivery%23zh">对照两份 Relax 交付报告 ↗</a>',
      'relax-lab':
        '<a class="textlink" href="../../?__ael_route=w/relax-lab%3Fview%3Ddelivery%23zh">查看双域实验报告 ↗</a>',
    }[slug] ?? '';
  const article = html.replace(/<table>[\s\S]*?<\/table>/g, tableForNarrowScreens);
  const body = `<main class="reader" id="content">
    <details class="drawer"><summary>Browse documentation</summary>${directory('../', slug)}</details>
    <nav class="sidebar" aria-label="Documentation">${directory('../', slug)}</nav>
    <article>${intro}${article}</article>
    <aside>${headings.length ? '<h3>On this page</h3>' : ''}${headings.join('')}</aside>
  </main>`;
  mkdirSync(join(docs, slug), { recursive: true });
  writeFileSync(join(docs, slug, 'index.html'), frame(slug, title, body));
}

function landing() {
  const proof = JSON.parse(local('proof.json'));
  const info = {
    plan: 'Declarations alone leave every scope open. Hatched squares mark critical gaps.',
    run: `${proof.samples.run.records - proof.shared} executions produced ${proof.samples.run.records} observations. ${proof.shared} share an execution with another check.`,
    fault:
      'A Python function was misclassified. One ordinary scope lost support, so the complete check failed even with zero critical gaps.',
  };
  const samples = Object.entries(proof.samples)
    .map(([id, sample]) => {
      const { grid, complete, scopes, supported, verified, claims, criticalGaps } = sample;
      const cells = [...grid]
        .map(
          (value) =>
            `<i class="${value === 's' ? 'ok' : value === 'c' ? 'critical' : 'missing'}"></i>`,
        )
        .join('');
      if (
        grid.length !== scopes ||
        grid.split('s').length - 1 !== supported ||
        grid.split('c').length - 1 !== criticalGaps
      )
        throw new Error('Snapshot grid disagrees with coverage');
      return `<section data-sample="${id}" ${id === 'run' ? '' : 'hidden'}>
      <div class="split"><span class="score">${supported}<small> / ${scopes} scopes</small></span><span class="outcome">${complete ? 'Complete' : 'Incomplete'}</span></div>
      <div class="grid" aria-hidden="true">${cells}</div>
      <div class="split stats"><span>${verified} / ${claims} claims supported</span><span>${criticalGaps} critical gaps</span></div>
      <p>${info[id]}</p>
    </section>`;
    })
    .join('');
  const values = {
    samples,
    directory: directory(''),
    source: `${repo}/commit/${proof.commit}`,
    commit: proof.commit.slice(0, 7),
    date: proof.date,
    platform: proof.platform,
  };
  return local('overview.html').replace(/\{\{(\w+)\}\}/g, (_, field) => values[field]);
}

const index = [];
mkdirSync(docs, { recursive: true });
publishExamples(docs);
for (const slug of slugs) renderDoc(slug, index);
for (const file of ['docs.css', 'docs.js', 'proof.json'])
  copyFileSync(join(source, file), join(docs, file));
for (const file of ['LICENSE', 'NOTICE']) copyFileSync(join(root, file), join(docs, `${file}.txt`));
for (const font of ['GeistSans-latin.woff2', 'GeistMono-Variable.woff2', 'GeistSerifVF.woff2']) {
  copyFileSync(join(root, 'ui/src/theme/fonts', font), join(docs, basename(font)));
}
writeFileSync(join(docs, 'index.html'), frame('', 'Evidence × Coverage', landing()));
writeFileSync(join(docs, 'search.json'), JSON.stringify(index));
console.log(`Wrote ${slugs.length} guides and references and ${index.length} search entries.`);
