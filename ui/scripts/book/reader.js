(() => {
  const zh = document.documentElement.lang.startsWith('zh');
  const edition = document.querySelector('.edition');
  function keepSection() {
    const hash = location.hash;
    edition.hash =
      /^#[a-z0-9-]+$/.test(hash) &&
      document.getElementById(hash.slice(1))?.matches('main h2,main h3')
        ? hash
        : '';
  }
  keepSection();
  window.addEventListener('hashchange', keepSection);

  // Use literal substrings for Chinese, identifiers and code as well as English.
  const dialog = document.createElement('dialog');
  const search = zh ? '搜索本书' : 'Search book';
  dialog.className = 'book-search';
  dialog.setAttribute('aria-label', search);
  dialog.innerHTML = `<form method="dialog"><input type="search" aria-label="${search}" placeholder="${search}" autocomplete="off" autofocus>
    <button type="submit">${zh ? '关闭' : 'Close'}</button></form><div class="matches"></div>`;
  document.body.append(dialog);
  const input = dialog.querySelector('input');
  const list = dialog.querySelector('.matches');
  const normalize = (text) => text.normalize('NFKC').toLowerCase();
  function results() {
    const query = normalize(input.value.trim());
    const terms = query.split(/\s+/);
    const hits = [];
    for (const entry of window.aelSections) {
      const title = normalize(`${entry.chapter} ${entry.title}`);
      const body = normalize(entry.text);
      if (!query && entry.title) continue;
      if (!terms.every((t) => title.includes(t) || body.includes(t))) continue;
      const score = terms.filter((t) => title.includes(t)).length;
      const pos = terms.map((t) => body.indexOf(t)).find((i) => i >= 0) ?? 0;
      hits.push({ entry, score, pos });
    }
    list.replaceChildren();
    for (const { entry, pos } of hits.sort((a, b) => b.score - a.score)) {
      const link = document.createElement('a');
      link.href = entry.href;
      link.textContent = [entry.chapter, entry.title].filter(Boolean).join(' · ');
      if (query) {
        const snippet = document.createElement('span');
        const start = Math.max(0, pos - (zh ? 18 : 35));
        const length = zh ? 72 : 135;
        snippet.textContent =
          (start ? '…' : '') +
          entry.text.slice(start, start + length).trim() +
          (start + length < entry.text.length ? '…' : '');
        link.append(snippet);
      }
      link.addEventListener('click', () => dialog.close());
      list.append(link);
    }
    if (!hits.length) list.textContent = zh ? '没有找到相符的章节' : 'No matching sections';
    list.scrollTop = 0;
  }
  function openSearch() {
    dialog.showModal();
    input.select();
    results();
  }
  document.querySelector('#find-book').addEventListener('click', openSearch);
  input.addEventListener('input', results);
  dialog.addEventListener('keydown', (event) => {
    event.stopPropagation();
    if (event.key === 'Enter' && event.target === input) {
      event.preventDefault();
      list.querySelector('a')?.click();
    }
    if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      event.preventDefault();
      if (event.target === input) list.querySelector('a')?.focus();
      else if (event.key === 'ArrowDown') event.target.nextElementSibling?.focus();
      else (event.target.previousElementSibling ?? input).focus();
    }
  });
  document.addEventListener('keydown', (event) => {
    if (dialog.open || event.target.closest('input, textarea, [contenteditable]')) return;
    if (
      event.key === '/' ||
      ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'k')
    ) {
      event.preventDefault();
      openSearch();
    }
  });

  const demo = document.querySelector('[data-order-demo]');
  if (!demo) return;
  const t = (cn, en) => (zh ? cn : en);
  demo.innerHTML = `<label>${t('首批数量', 'First batch')} <b></b>
    <input aria-label="${t('首批数量', 'First batch')}" type="range" min="0" max="64" value="4"></label>
    <label><input type="checkbox" checked> ${t('未买满时，再买 64 条', 'Order another 64 unless the allocation is full')}</label>
    <output aria-live="polite"><strong></strong><span></span></output>`;
  const slider = demo.querySelector('input[type=range]');
  const copy = demo.querySelector('input[type=checkbox]');
  function update() {
    const pilot = Number(slider.value);
    const next = copy.checked && pilot < 64 ? 64 : 64 - pilot;
    const sum = pilot + next;
    const extra = sum - 64;
    demo.querySelector('b').textContent = pilot;
    demo.querySelector('strong').textContent = `${pilot} + ${next} = ${sum}`;
    const amount = (sum * 3000).toLocaleString('en-US');
    const verdict = extra
      ? t(`多买 ${extra} 条`, `${extra} extra`)
      : t('符合总量', 'Within approval');
    demo.querySelector('output span').textContent = `¥${amount} · ${verdict}`;
    demo.classList.toggle('over', extra > 0);
  }
  demo.addEventListener('input', update);
  // mdBook handles the arrow keys for chapter navigation outside form controls.
  demo.addEventListener('keydown', (event) => event.stopPropagation());
  update();
})();
