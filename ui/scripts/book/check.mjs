import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { readdirSync, readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';

export const root = resolve(import.meta.dirname, '../../..');
export const read = (path) => readFileSync(join(root, path), 'utf8');
export const baseline = 'aeaf71fff1173b7cb91d1069d6044428726c9131';
const upstream = 'ef0849c288663d8b48f5d5e0448cccb51a74fe92';
const packs = '4601933ebd962638d8a6786d136166516876c675';
const packSource = `https://github.com/0xff-ai/ael/blob/${packs}/`;
const source = `https://github.com/ZhangHanDong/ael/blob/${baseline}/`;
const deliveryRevision = '60a0895f42f9738e0d9f5ebe47c659adc56c922e';
const deliverySource = `https://github.com/ZhangHanDong/ael/blob/${deliveryRevision}/`;
const reportRevision = '64cec35a1bf48a89de4899681abcbec7a9f609eb';
const reportSource = `https://github.com/ZhangHanDong/ael/blob/${reportRevision}/`;
const reportRows = new Set(['reader', 'buttons', 'older', 'selection', 'archive', 'checklist']);
const original = `https://github.com/0xff-ai/ael/blob/${upstream}/`;
const rows = (text) => [
  ...text.matchAll(
    /^\| ([\w-]+) \| [^|\n]+ \| \[([\w./-]+):(\d+)–(\d+)\]\[([\w-]+)\] \| (\w+) \|$/gm,
  ),
];
const files = new Map();

function sourceFor(id) {
  if (id.startsWith('delivery-')) return [deliverySource, deliveryRevision];
  if (id.startsWith('pack-')) return [packSource, packs];
  if (id.startsWith('up-')) return [original, upstream];
  if (reportRows.has(id)) return [reportSource, reportRevision];
  return [source, baseline];
}

function registry(text) {
  const urls = new Map();
  const cited = new Map();
  for (const [, key, url] of text.matchAll(/^\[([\w-]+)\]: (https:\/\/\S+)$/gm)) {
    assert(!urls.has(key), `duplicate reference ${key}`);
    urls.set(key, url);
  }
  assert.equal(urls.get('baseline'), `https://github.com/ZhangHanDong/ael/tree/${baseline}`);
  assert.equal(urls.get('original'), `https://github.com/0xff-ai/ael/tree/${upstream}`);
  for (const [, id, file, lo, hi, key, tier] of rows(text)) {
    assert.equal(id, key);
    assert.equal(tier, 'Verified', 'unknown evidence tier');
    assert(!cited.has(id), `duplicate source ${id}`);
    const [prefix, revision] = sourceFor(id);
    const object = `${revision}:${file}`;
    assert.equal(urls.get(id), `${prefix}${file}#L${lo}-L${hi}`, `misattributed source ${id}`);
    if (!files.has(object)) {
      const body = execFileSync('git', ['show', object], {
        cwd: root,
        encoding: 'utf8',
      });
      files.set(object, body.replace(/\n$/, '').split('\n').length);
    }
    assert(
      Number(lo) > 0 && Number(lo) <= Number(hi) && Number(hi) <= files.get(object),
      `invalid source range ${file}:${lo}`,
    );
    cited.set(id, `${file}:${lo}`);
  }
  assert.equal(
    [...urls.values()].filter((url) =>
      [source, original, packSource, reportSource, deliverySource].some((prefix) =>
        url.startsWith(prefix),
      ),
    ).length,
    cited.size,
    'every citation needs a registered range',
  );
  return { urls, cited };
}

function chapter(md, lang, slug, refs) {
  const which = `${lang}/${slug}`;
  const headings = [...md.matchAll(/^#{2,3} .+ \{#([a-z0-9-]+)\}$/gm)].map((m) => m[1]);
  assert.equal(headings.length, md.match(/^#{2,3} /gm)?.length, `${which} section ID`);
  assert.equal(new Set(headings).size, headings.length, `${which} duplicate section`);
  assert(md.includes(lang === 'zh' ? '> **定位**' : '> **Use this chapter**'), `${which} reader`);
  assert(
    md.includes(lang === 'zh' ? '**版本演化**' : '**Version notes**') &&
      md.includes(`[AEL ${baseline.slice(0, 7)}][baseline]`),
    `${which} baseline`,
  );
  assert(md.includes('{{#include ../../SOURCES.md:links}}'), `${which} sources`);
  assert.doesNotMatch(md, /TODO:|\bTBD\b|# 待写|详见第\s*\d+\s*章(?!「)/, which);
  assert.equal((md.match(/^\x60{3}/gm) ?? []).length % 2, 0, `${which} fence`);
  const diagrams = md.match(/^\x60{3}mermaid\n/gm)?.length;
  assert(diagrams > 0, `${which} missing diagram`);
  const citations = new Set();
  const links = [];
  for (const [, label, key] of md.matchAll(/\[([^\]\n]+)\]\[([\w-]+)\]/g)) {
    assert(refs.urls.has(key), `${which} unknown reference ${key}`);
    if (refs.cited.has(key) && /:\d+$/.test(label)) {
      assert.equal(label, refs.cited.get(key), `${which} inaccurate citation`);
      citations.add(key);
    }
    links.push(key.replace(/-(en|zh)$/, ''));
  }
  assert(citations.size >= 3, `${which} cited lines`);
  if (slug === 'overview') {
    assert(md.includes(`[0xff-ai/ael ${upstream.slice(0, 7)}][original]`), `${which} upstream`);
    assert(
      links.some((id) => id.startsWith('up-')),
      `${which} upstream citations`,
    );
  }
  for (const [url] of md.matchAll(/https?:\/\/[^\s)]+/g))
    assert([...refs.urls.values()].includes(url), `${which} unregistered URL ${url}`);
  const targets = [...md.matchAll(/\]\(([^)]+)\)/g)].map((m) => m[1]);
  const includes = [...md.matchAll(/^\{\{#include ([^}]+)\}\}$/gm)].map((m) => m[1]);
  const snippets = [...md.matchAll(/^\x60{3}(\w+)\n([\s\S]*?)^\x60{3}$/gm)]
    .filter((x) => x[1] !== 'mermaid')
    .map((x) => x[2]);
  return { headings, targets, includes, diagrams, links, snippets };
}

function crosslinks(pages) {
  for (const [slug, { targets }] of pages)
    for (const path of targets) {
      const [name, section] = path.split('#');
      assert(
        name.endsWith('.md') && pages.get(name.slice(0, -3))?.headings.includes(section),
        `${slug} bad link ${path}`,
      );
    }
}

// Exercise the checks in memory. The committed book and the repository spec stay untouched.
function controls(text, refs, sample) {
  assert.throws(() => registry(text.replace('| Verified |', '| Assumed |')), /evidence tier/);
  assert.throws(() => registry(text.replace(original, source)), /misattributed source/);
  assert.throws(() => registry(text.replace(packSource, original)), /misattributed source/);
  assert.throws(() => registry(text.replace(reportSource, source)), /misattributed source/);
  assert.throws(() => registry(text.replace(deliverySource, source)), /misattributed source/);
  const verify = (md) => chapter(md, 'zh', 'intent', refs);
  for (const [from, to] of [
    ['> **定位**', ''],
    ['版本演化', ''],
    ['#included', '#claim'],
    ['mermaid', 'none'],
    ['[inventory]', '[absent]'],
    ['# 多出来', 'TODO: 多出来'],
  ]) {
    assert.throws(() => verify(sample.replaceAll(from, to)), `missed mutation ${from}`);
  }
  assert.throws(() => verify(`${sample}\nhttps://invalid.example/\n`), /unregistered URL/);
  assert.throws(
    () => crosslinks(new Map([['intent', { targets: ['missing.md#read'] }]])),
    /bad link/,
  );
}

export function checkBook() {
  const text = read('book/SOURCES.md');
  const refs = registry(text);
  controls(text, refs, read('book/zh/src/intent.md'));
  const editions = [];
  for (const lang of ['zh', 'en']) {
    const dir = `book/${lang}/src/`;
    const pages = new Map();
    let words = 0;
    const toc = read(`${dir}SUMMARY.md`);
    for (const [, title, slug] of toc.matchAll(/\[([^\]]+)\]\(([a-z]+)\.md\)/g)) {
      const md = read(`${dir + slug}.md`);
      assert(md.startsWith(`# ${title}\n`), `${slug} mismatched title`);
      pages.set(slug, chapter(md, lang, slug, refs));
      const body = md
        .split('\n---\n')[0]
        .replace(/\x60{3}[\s\S]*?\x60{3}|\]\(.+?\)|\]\[.+?\]|\{#.*?\}/g, ' ');
      words += (body.match(lang === 'zh' ? /\p{Script=Han}/gu : /[A-Za-z][A-Za-z'-]*/g) ?? [])
        .length;
    }
    const chapters = (toc.match(/^- \[/gm) ?? []).length;
    assert.equal(chapters, 13);
    assert.equal(pages.size, chapters + 3, 'preface and two appendices');
    assert.deepEqual([...pages.keys()].slice(1, 4), ['intent', 'overview', 'workbench']);
    assert.deepEqual(
      [...pages.keys()].map((name) => `${name}.md`).sort(),
      readdirSync(join(root, dir))
        .filter((f) => f.endsWith('.md') && f !== 'SUMMARY.md')
        .sort(),
    );
    crosslinks(pages);
    const [min, max] = lang === 'zh' ? [12000, 18000] : [7000, 11000];
    if (words < min || words > max) console.warn(`${lang} outside editorial target`, min, max);
    console.log(
      lang,
      pages.size,
      'pages,',
      words,
      lang === 'zh' ? 'Han characters' : 'words',
      refs.cited.size,
      'verified source ranges',
    );
    editions.push([...pages]);
  }
  assert.deepEqual(
    editions[0],
    editions[1],
    'edition order, sections, links and commands must agree',
  );
  return new Map(editions[0]);
}
