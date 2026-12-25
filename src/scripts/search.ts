const root = document.querySelector('site-search')!;
const trigger = root.querySelector<HTMLButtonElement>('[data-open-modal]')!;
const dialog = root.querySelector('dialog')!;
const input = dialog.querySelector('input')!;
const clear = dialog.querySelector<HTMLButtonElement>('[data-clear]')!;
const more = dialog.querySelector<HTMLButtonElement>('[data-more]')!;
const body = dialog.querySelector<HTMLElement>('.search-body')!;
const popular = body.querySelector<HTMLElement>('.popular-guides')!;
const direct = body.querySelector('.search-direct')!;
const status = body.querySelector('.search-status')!;
const list = body.querySelector('.search-results')!;
const english = document.documentElement.lang === 'en';

const shortcuts = new Map<string, HTMLAnchorElement>();
for (const link of root.querySelector<HTMLTemplateElement>('#guide-shortcuts')!.content.querySelectorAll('a')) {
  for (const query of link.dataset.queries!.split('|')) shortcuts.set(query, link);
}
function normalize(value: string) {
  return value.normalize('NFKC').trim().toLowerCase().replace(/[?!。.,]+$/u, '').trim().replace(/\s+/g, ' ');
}
// Preserve the object of "stop": the current shell proxy and Mihomo are different.
function question(query: string) {
  if (english) return query.replace(/^(?:please |how (?:to|(?:do|can|should) i) |where (?:do|can) i )/, '')
    .replace(/\b(?:the|my|a) /g, '');
  return query.replace(/^(?:请问\s*)?(?:我(?:该|要|应该)?)?(?:怎么(?:样)?|怎样|如何|哪里能|在哪(?:里)?)?\s*/, '')
    .replace(/(?:怎么办|怎么做|呢|吗|呀|啊)$/, '').replace(/([\p{Script=Han}]) +(?=\p{Script=Han})/gu, '$1');
}

type Section = { url: string; title: string; excerpt: string };
type Page = { url: string; meta: { title: string }; excerpt: string; sub_results: Section[] };
type Hit = { data(): Promise<Page> };
type Index = { search(query: string): Promise<{ results: Hit[] }> };

let index: Promise<Index> | undefined;
async function loadIndex(): Promise<Index> {
  const url = import.meta.env.BASE_URL + 'pagefind/pagefind.js';
  const api = await import(/* @vite-ignore */ url);
  // Keep Starlight's search weights. Short queries such as "port is in use"
  // should favor an exact heading over a reference page with many similar terms.
  await api.options({
    baseUrl: import.meta.env.BASE_URL,
    excerptLength: 24,
    ranking: { pageLength: .1, termFrequency: .1, termSaturation: 2, termSimilarity: 9 },
  });
  return api;
}

// Pagefind excerpts mark the matching terms. Render everything else as text.
function resultLink(page: Page, section?: Section) {
  const link = document.createElement('a');
  link.href = section?.url ?? page.url;
  const title = document.createElement('strong');
  title.textContent = section?.title ?? page.meta.title;
  link.append(title);
  if (section) {
    const parent = document.createElement('span');
    parent.textContent = page.meta.title;
    link.append(parent);
  }
  const snippet = document.createElement('small');
  const parts = (section ?? page).excerpt.split(/<\/?mark>/);
  // A section excerpt often starts with the very heading shown above it.
  const plain = parts.join('');
  let skip = plain.startsWith(title.textContent + '. ') ? title.textContent.length + 2 :
    plain.startsWith(title.textContent + ' ') ? title.textContent.length + 1 : 0;
  for (const [i, part] of parts.entries()) {
    const text = part.slice(skip);
    skip = Math.max(0, skip - part.length);
    if (!text) continue;
    if (i % 2 === 0) snippet.append(text);
    else {
      const mark = document.createElement('mark');
      mark.textContent = text;
      snippet.append(mark);
    }
  }
  if (snippet.hasChildNodes()) link.append(snippet);
  return link;
}

// Keep Pagefind's page order. Within each page prefer matching headings over
// incidental words in the body, and never repeat an existing direct link.
function resultsFor(page: Page, query: string, shortcut?: HTMLAnchorElement) {
  const sections = page.sub_results.filter(s => !s.url.endsWith('#_top'));
  const headings = sections.filter(s => normalize(s.title).includes(query));
  if (headings.length) {
    return headings.filter(s => new URL(s.url, location.href).href !== shortcut?.href)
      .slice(0, 3).map(section => resultLink(page, section));
  }
  const match = sections.find(s => normalize(s.excerpt.replace(/<\/?mark>/g, '')).includes(query));
  return [resultLink(page, match)];
}

let generation = 0;
let timer: number;
let pendingKey = '';
function finish() {
  if (!direct.children.length && !list.children.length) {
    status.textContent = english ? 'No results. Try fewer words.' : '没有找到相关内容，试试更短的关键词。';
    popular.hidden = false;
  } else {
    status.textContent = '';
  }
}
function unavailable() {
  status.textContent = english ? 'Full-text search is unavailable. Try a common task below.' : '全文搜索暂时不可用，可以先从常用入口查找。';
  popular.hidden = false;
  more.hidden = true;
}

async function search(query: string, shortcut: HTMLAnchorElement | undefined, id: number) {
  if (import.meta.env.DEV) {
    const preview = root.querySelector<HTMLTemplateElement>('#preview-guides')!;
    for (const item of preview.content.querySelectorAll('a')) {
      if (normalize(item.textContent + ' ' + item.dataset.headings).includes(query)) list.append(item.cloneNode(true));
    }
    finish();
    return;
  }
  const api = await (index ??= loadIndex());
  if (id !== generation) return;
  let { results } = await api.search(query);
  if (id !== generation) return;
  let retry: HTMLElement | undefined;
  if (!results.length && !shortcut) {
    const core = question(query).replace(/^(?:查看|查询|查找|检查|了解|显示)(?:我的)?|^(?:check|view|find|see|show) /, '');
    if (core.length >= 2 && core !== query) {
      results = (await api.search(core)).results;
      if (id !== generation) return;
      if (results.length) {
        retry = document.createElement('div');
        retry.className = 'guide-retry';
        const term = document.createElement('strong');
        term.textContent = core;
        retry.append(english ? 'Results for ' : '关键词搜索结果 ', term);
        list.append(retry);
      }
    }
  }

  async function next() {
    const focusNext = document.activeElement === more;
    more.disabled = true;
    const pages = await Promise.all(results.splice(0, 5).map(hit => hit.data()));
    if (id !== generation) return;
    const links = retry ? pages.map(page => resultLink(page)) : pages.flatMap(page => resultsFor(page, query, shortcut));
    (retry ?? list).append(...links);
    if (focusNext) links[0]?.focus();
    more.hidden = !results.length;
    more.disabled = false;
    finish();
  }
  more.onclick = () => next().catch(() => { if (id === generation) unavailable(); });
  await next();
}

function update() {
  const id = ++generation;
  window.clearTimeout(timer);
  pendingKey = '';
  const query = normalize(input.value);
  const shortcut = shortcuts.get(query) ?? shortcuts.get(question(query));
  body.scrollTop = 0;
  direct.replaceChildren(...(shortcut ? [shortcut] : []));
  list.replaceChildren();
  status.textContent = '';
  more.hidden = true;
  more.onclick = null;
  clear.hidden = !input.value;
  popular.hidden = !!query;
  if (!query) return;
  if (!shortcut) status.textContent = english ? 'Searching…' : '正在搜索…';
  timer = window.setTimeout(async () => {
    try {
      await search(query, shortcut, id);
      if (id === generation && pendingKey && input === document.activeElement && list.children.length) {
        navigate(pendingKey);
      }
    } catch {
      if (id === generation) unavailable();
    }
  }, 120);
}

// Use real links for keyboard navigation, including native Tab and modified clicks.
function navigate(key: string) {
  const links = [...body.querySelectorAll('a')].filter(link => !link.closest('[hidden]'));
  if (!links.length) {
    pendingKey = key;
    return;
  }
  if (key === 'Enter') return links[0].click();
  const current = links.findIndex(link => link === document.activeElement);
  const next = key === 'ArrowDown' ? current + 1 : current < 0 ? links.length - 1 : current - 1;
  (links[next] ?? input).focus();
}
dialog.addEventListener('keydown', event => {
  pendingKey = '';
  if (event.isComposing || event.altKey || event.metaKey || event.ctrlKey || event.shiftKey) return;
  if (event.target !== input && !(event.target instanceof HTMLAnchorElement)) return;
  if (event.key === 'ArrowDown' || event.key === 'ArrowUp' ||
      (event.key === 'Enter' && event.target === input && (direct.children.length || popular.hidden))) {
    event.preventDefault();
    navigate(event.key);
  }
});
input.addEventListener('input', event => {
  if (!(event instanceof InputEvent && event.isComposing)) update();
});
input.addEventListener('compositionend', update);
function reset() {
  input.value = '';
  update();
}
clear.addEventListener('click', () => { reset(); input.focus(); });
trigger.addEventListener('click', () => dialog.showModal());
trigger.disabled = false;
dialog.addEventListener('close', reset);
dialog.addEventListener('click', event => {
  if (event.target === dialog || (event.target instanceof Element && event.target.closest('a, [data-close-modal]'))) {
    dialog.close();
  }
});
window.addEventListener('keydown', event => {
  if (event.isComposing || event.altKey || event.shiftKey || !(event.ctrlKey || event.metaKey) || event.key !== 'k') return;
  event.preventDefault();
  if (dialog.open) dialog.close();
  else dialog.showModal();
});
