// mdBook supplies navigation, themes, print layout and includes. Render the diagrams
// at build time so both editions also work offline, without a client-side renderer.
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { copyFileSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { chromium } from '@playwright/test';
import { checkBook, read, root } from './check.mjs';

const pages = checkBook();
const out = join(root, process.argv.includes('--pages') ? 'ui/dist-pages/book' : '.cache/ael-book');
const work = mkdtempSync(join(tmpdir(), 'ael-diagrams-'));
const utf8 = (file) => readFileSync(file, 'utf8');
const escapeAttribute = (text) =>
  text.replaceAll('&', '&amp;').replaceAll('"', '&quot;').replaceAll('<', '&lt;');
const diagram = /<pre><code class="language-mermaid">([\s\S]*?)<\/code><\/pre>/g;
const fonts = ['GeistSans-latin', 'GeistSerifVF', 'GeistMono-Variable'];
const type = fonts
  .map(
    (file, i) =>
      `@font-face{font-family:${['Geist', 'GeistSerif', 'GeistMono'][i]};src:url("${file}.woff2") format("woff2");font-weight:100 900;font-display:swap}`,
  )
  .join('\n');

async function prepare(browser) {
  // 'install' writes its own configuration. Use a scratch book, never the manuscript.
  writeFileSync(join(work, 'book.toml'), '[book]\ntitle="Diagrams"\n');
  execFileSync('mdbook-mermaid', ['install', work], { stdio: 'pipe' });
  const page = await browser.newPage();
  await page.addScriptTag({ path: join(work, 'mermaid.min.js') });
  await page.evaluate(() =>
    window.mermaid.initialize({
      startOnLoad: false,
      theme: 'base',
      htmlLabels: false,
      fontFamily: 'Arial, "PingFang SC", "Noto Sans CJK SC", sans-serif',
      themeVariables: {
        primaryColor: '#e4f2e9',
        primaryTextColor: '#102d26',
        primaryBorderColor: '#468471',
        secondaryColor: '#fbe8c1',
        tertiaryColor: '#eff5ef',
        lineColor: '#395e50',
        actorBkg: '#e4f2e9',
        actorBorder: '#468471',
        actorTextColor: '#102d26',
        signalColor: '#254b3f',
        signalTextColor: '#102d26',
        fontSize: '16px',
      },
      flowchart: { htmlLabels: false, nodeSpacing: 25, rankSpacing: 32, padding: 10 },
      sequence: { useMaxWidth: true, actorMargin: 22, width: 105, height: 40, messageMargin: 24 },
    }),
  );
  return page;
}

async function draw(page, encoded, id) {
  return page.evaluate(
    async ({ encoded, id }) => {
      const decoder = new DOMParser().parseFromString(encoded, 'text/html');
      const code = decoder.body.textContent.trim();
      const label = code.match(/accTitle:\s*([^\n]+)/)?.[1];
      if (!label) throw new Error(`${id} needs an accessible description`);
      await window.mermaid.parse(code);
      const { svg } = await window.mermaid.render(id, code);
      const xml = new DOMParser().parseFromString(svg, 'image/svg+xml');
      if (
        xml.querySelector('parsererror,foreignObject,script') ||
        !xml.documentElement.hasAttribute('viewBox')
      )
        throw new Error(`${id} is not a standalone SVG`);
      const [, , w, h] = xml.documentElement.getAttribute('viewBox').split(/\s+/).map(Number);
      xml.documentElement.removeAttribute('style');
      xml.documentElement.setAttribute('width', String(w));
      xml.documentElement.setAttribute('height', String(h));
      return {
        svg: new XMLSerializer().serializeToString(xml),
        label,
        w: Math.ceil(w),
        h: Math.ceil(h),
      };
    },
    { encoded, id },
  );
}

async function indexPage(page, html, file) {
  return page.evaluate(
    ({ html, file }) => {
      const root = new DOMParser().parseFromString(html, 'text/html').querySelector('main');
      for (const cell of root.querySelectorAll('td,th')) cell.append(' ');
      root.querySelector('.book-mark')?.remove();
      const chapter = root.querySelector('h1').textContent;
      const results = [];
      for (const element of root.children) {
        if (element.tagName === 'HR') break;
        if (/^H[123]$/.test(element.tagName)) {
          const first = element.tagName === 'H1';
          results.push({
            chapter,
            title: first ? '' : element.textContent,
            href: first ? file : `${file}#${element.id}`,
            text: '',
          });
        } else if (element.tagName !== 'FIGURE') {
          results.at(-1).text += ` ${element.textContent.replace(/\s+/g, ' ').trim()}`;
        }
      }
      return results;
    },
    { html, file },
  );
}

function decorate(html, lang, file) {
  const zh = lang === 'zh';
  const other = zh ? 'en' : 'zh';
  const href = `../${other}/${file}`;
  const language = zh ? 'en' : 'zh-Hans';
  const search = zh ? '搜索本书' : 'Search book';
  const controls = `<button type="button" id="find-book" class="icon-button" aria-label="${search}" title="${search}" aria-haspopup="dialog"><i class="fa fa-search" aria-hidden="true"></i></button>
    <a class="edition" href="${href}" lang="${language}" hreflang="${language}">${zh ? 'English' : '中文'}</a>`;
  const header = '<div class="right-buttons">';
  assert(html.includes(header) && html.includes('src="book.js"'), 'mdBook toolbar changed');
  html = html
    .replace(header, header + controls)
    .replace(
      '<h1 class="menu-title">The AEL Book</h1>',
      '<div class="menu-title"><a href="../index.html">The AEL Book</a></div>',
    )
    .replace('</head>', `<link rel="alternate" hreflang="${language}" href="${href}">\n</head>`)
    .replace(
      '</body>',
      `<script src="search-data.js"></script>\n<script src="../reader.js"></script>\n</body>`,
    );
  if (zh)
    for (const [from, to] of Object.entries({
      'Toggle Table of Contents': '展开或收起目录',
      'Table of contents': '目录',
      'Change theme': '更换主题',
      'Print this book': '打印本书',
      'Git repository': '代码仓库',
      'Suggest an edit': '建议修改',
      'Page navigation': '章节导航',
      'Previous chapter': '上一章',
      'Next chapter': '下一章',
      'Keyboard shortcuts': '键盘快捷键',
      'Press <kbd>←</kbd> or <kbd>→</kbd> to navigate between chapters':
        '使用 <kbd>←</kbd> 和 <kbd>→</kbd> 切换章节',
      'Press <kbd>?</kbd> to show this help': '按 <kbd>?</kbd> 显示帮助',
      'Press <kbd>Esc</kbd> to hide this help': '按 <kbd>Esc</kbd> 关闭帮助',
    }))
      html = html.replaceAll(from, to);
  return html;
}

async function edition(page, lang) {
  const dst = join(out, lang);
  execFileSync('mdbook', ['build', join(root, 'book', lang), '--dest-dir', dst], {
    stdio: 'inherit',
  });
  const index = [];
  const images = new Map();
  for (const [slug, chapter] of pages) {
    const file = `${slug}.html`;
    const html = utf8(join(dst, file));
    const blocks = [...html.matchAll(diagram)];
    assert.equal(blocks.length, chapter.diagrams, `${lang}/${slug}`);
    for (const [i, [block, code]] of blocks.entries()) {
      const id = `${slug}-${i + 1}`;
      const { svg, label, w, h } = await draw(page, code, id);
      writeFileSync(join(dst, `${id}.svg`), svg);
      images.set(
        block,
        `<figure class="drawing"><a href="${id}.svg"><img src="${id}.svg" width="${w}" height="${h}" alt="${escapeAttribute(label)}"></a></figure>`,
      );
    }
    const rendered = html.replace(diagram, (block) => images.get(block));
    index.push(...(await indexPage(page, rendered, file)));
    writeFileSync(join(dst, file), decorate(rendered, lang, file));
  }
  const print = join(dst, 'print.html');
  const printable = utf8(print).replace(diagram, (block) => {
    assert(images.has(block), 'unrendered print diagram');
    return images.get(block);
  });
  writeFileSync(print, decorate(printable, lang, 'print.html'));
  writeFileSync(join(dst, 'search-data.js'), `window.aelSections = ${JSON.stringify(index)};\n`);
  console.log(lang, images.size, 'offline diagrams,', index.length, 'searchable sections');
}

let browser;
try {
  mkdirSync(out, { recursive: true });
  browser = await chromium.launch();
  const page = await prepare(browser);
  for (const lang of ['zh', 'en']) await edition(page, lang);
  for (const file of fonts)
    copyFileSync(join(root, `ui/src/theme/fonts/${file}.woff2`), join(out, `${file}.woff2`));
  writeFileSync(join(out, 'reader.css'), `${type}\n${read('book/reader.css')}`);
  copyFileSync(join(root, 'ui/scripts/book/reader.js'), join(out, 'reader.js'));
  const landing = read('book/index.html');
  writeFileSync(join(out, 'index.html'), landing);
  for (const file of ['LICENSE', 'NOTICE']) copyFileSync(join(root, file), join(out, file));
  // Package the offline entry point before adding the download link to the site.
  // Include only generated book assets, even in an existing local build directory.
  const archive = join(work, 'ael-book.zip');
  execFileSync(
    'zip',
    [
      '-q',
      '-Xr',
      archive,
      'index.html',
      'reader.css',
      'reader.js',
      'LICENSE',
      'NOTICE',
      ...fonts.map((file) => `${file}.woff2`),
      'zh',
      'en',
    ],
    { cwd: out },
  );
  copyFileSync(archive, join(out, 'ael-book.zip'));
  writeFileSync(
    join(out, 'index.html'),
    landing.replace(
      '<!-- download -->',
      '<a href="ael-book.zip" download><span lang="zh-Hans">离线版</span> · Offline ZIP ↓</a>',
    ),
  );
  console.log('The AEL Book', out);
} finally {
  await browser?.close();
  rmSync(work, { recursive: true, force: true });
}
