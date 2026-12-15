// The deployed site lives under a repository prefix. Resolve links from this file.
const docsRoot = new URL('.', document.currentScript.src);
const modal = document.querySelector('dialog');
const field = modal.querySelector('input');
const matches = modal.querySelector('.matches');
let index;

function search() {
  if (!index) return;
  const q = field.value.trim().toLowerCase();
  const words = q.split(/\s+/);
  const hits = index
    .map((entry) => {
      const label = `${entry.title} ${entry.section}`.toLowerCase();
      const text = entry.text.toLowerCase();
      const score = words.every((term) => label.includes(term) || text.includes(term))
        ? 1 + Number(label.includes(q)) * 4 + Number(text.includes(q)) * 2 + Number(!entry.section)
        : 0;
      return { entry, score };
    })
    .filter(({ score }) => score)
    .sort((a, b) => b.score - a.score)
    .slice(0, 15);
  matches.replaceChildren();
  for (const { entry } of hits) {
    const link = document.createElement('a');
    link.href = new URL(entry.href, docsRoot);
    const name = document.createElement('strong');
    name.textContent = entry.section ? `${entry.title} / ${entry.section}` : entry.title;
    const text = document.createElement('span');
    const start = Math.max(0, entry.text.toLowerCase().indexOf(q) - 38);
    text.textContent =
      (start ? '…' : '') +
      entry.text.slice(start, start + 125) +
      (entry.text.length > start + 125 ? '…' : '');
    link.append(name, text);
    link.addEventListener('click', () => modal.close());
    matches.append(link);
  }
  if (!hits.length) matches.textContent = 'No matching sections';
}
async function openSearch() {
  modal.showModal();
  field.select();
  if (!index) {
    matches.textContent = 'Loading…';
    try {
      const response = await fetch(new URL('search.json', docsRoot));
      if (!response.ok) throw new Error('Index unavailable');
      index = await response.json();
    } catch {
      matches.textContent = 'Search is unavailable. Use the documentation directory.';
      return;
    }
  }
  search();
}
field.addEventListener('input', search);
document.querySelector('.search').addEventListener('click', openSearch);
document.addEventListener('keydown', (event) => {
  if (event.key === '/' && !event.metaKey && !event.altKey && !event.ctrlKey && !modal.open) {
    event.preventDefault();
    openSearch();
  }
});
modal.querySelector('form').addEventListener('submit', (event) => {
  if (document.activeElement === field) {
    event.preventDefault();
    matches.querySelector('a')?.click();
  }
});
for (const button of document.querySelectorAll('[data-run]')) {
  button.addEventListener('click', () => {
    for (const choice of document.querySelectorAll('[data-run]')) {
      choice.setAttribute('aria-pressed', String(button === choice));
    }
    for (const section of document.querySelectorAll('[data-sample]')) {
      section.hidden = section.dataset.sample !== button.dataset.run;
    }
  });
}
if (navigator.clipboard) {
  for (const pre of document.querySelectorAll('article pre')) {
    const button = document.createElement('button');
    button.type = 'button';
    button.textContent = 'Copy';
    const code = pre.querySelector('code');
    if (!code) continue;
    button.addEventListener('click', async () => {
      try {
        await navigator.clipboard.writeText(code.textContent);
        button.textContent = 'Copied';
      } catch {
        button.textContent = 'Select text';
        const range = document.createRange();
        range.selectNodeContents(code);
        window.getSelection().removeAllRanges();
        window.getSelection().addRange(range);
      }
      setTimeout(() => {
        button.textContent = 'Copy';
      }, 1800);
    });
    pre.prepend(button);
  }
}
