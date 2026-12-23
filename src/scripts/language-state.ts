import { localeOf } from '../i18n/locale';

// The fixture order is identical in both languages. Transfer indices only,
// never translated names, search strings or anything entered into the demo.
const key = 'lazyclash-language-state';
const examples = () => [...document.querySelectorAll<HTMLInputElement>('input[name="example-site"]')];
const questions = () => [...document.querySelectorAll<HTMLDetailsElement>('#questions details')];
const methods = () => [...document.querySelectorAll<HTMLInputElement>('input[name="install-method"]')];
const groups = () => [...document.querySelectorAll<HTMLElement>('#demo .px-group')];
const members = (group: HTMLElement) => [...group.querySelectorAll<HTMLElement>('.px-member')];

function snapshot(href: URL) {
  const demo = document.querySelector<HTMLElement>('#demo');
  const method = methods().findIndex(input => input.checked);
  if (!demo) return {
    method,
    example: examples().findIndex(input => input.checked),
    fontPlatform: document.querySelector('.font-instructions [role="tab"][aria-selected="true"]')?.textContent?.trim(),
  };
  const { mode, running, proxy } = demo.dataset;
  // A replay needs the original profile or it would switch back to the other one.
  const start = href.hash === '#demo/profile'
    ? demo.querySelector<HTMLElement>('.tours')?.dataset.startProfile : undefined;
  const profile = start ?? demo.dataset.profile;
  const group = demo.querySelector<HTMLElement>('.group-info [data-group]')?.dataset.group;
  return {
    method,
    expanded: questions().map(question => question.open),
    demo: {
      mode, profile, running, proxy,
      dnsOverride: demo.hasAttribute('data-dns-override'),
      direct: [...demo.querySelectorAll('[data-sub]')].map(card => card.hasAttribute('data-direct')),
      iconStyle: demo.dataset.icons === 'mdi' ? 'mdi' : 'basic',
      fromSetup: href.hash === '#demo/nodes' && demo.hasAttribute('data-from-setup'),
      page: Number(demo.querySelector<HTMLElement>('.terminal')?.dataset.page),
      group: groups().findIndex(row => row.dataset.groupName === group),
      choices: groups().map(row => members(row).findIndex(item => item.dataset.name === row.dataset.current)),
    },
  };
}

export function saveLanguageState(url: string) {
  const href = new URL(url, location.href);
  // Only a manual switch sets the preferred language.
  try { localStorage.setItem('lazyclash-language', localeOf(href)); } catch {}
  try {
    sessionStorage.setItem(key, JSON.stringify({ href: href.href, time: Date.now(), state: snapshot(href) }));
  } catch { /* Language links also work without storage. */ }
}

function read(): ReturnType<typeof snapshot> | undefined {
  try {
    const raw = sessionStorage.getItem(key);
    if (!raw) return;
    sessionStorage.removeItem(key);
    const { href, time, state } = JSON.parse(raw);
    if (href === location.href && Date.now() - time < 15000) return state;
  } catch { /* A fresh preview is the fallback. */ }
}

const saved = read();

export function restoreMethod() {
  if (!saved) return;
  const input = methods()[saved.method];
  if (input) input.checked = true;
}

// Prefer an explicit tab selection on a language change. Only the local
// desktop browser can suggest a font platform, regardless of the SSH host.
export function localFontPlatform() {
  if (saved?.fontPlatform) return saved.fontPlatform;
  if (/Windows NT/.test(navigator.userAgent)) return 'Windows';
  if (/Macintosh/.test(navigator.userAgent) && navigator.maxTouchPoints < 2) return 'macOS';
  return 'Linux';
}

export function restoreExample() {
  const example = examples()[saved?.example ?? -1];
  if (example) example.checked = true;
}

export function restoreHome() {
  if (!saved) return;
  questions().forEach((question, i) => {
    if (saved.expanded?.[i]) question.open = true;
  });
}

export function restoreDemo(demo: HTMLElement) {
  const state = saved?.demo;
  if (!state || !Array.isArray(state.choices)) return;
  const { mode, profile, running, proxy, page } = state;
  if (state.iconStyle === 'basic' || state.iconStyle === 'mdi') demo.dataset.icons = state.iconStyle;
  if (state.fromSetup === true) demo.dataset.fromSetup = '';
  if (mode === 'rule' || mode === 'global' || mode === 'direct') demo.dataset.mode = mode;
  if (profile === '0' || profile === '1') demo.dataset.profile = profile;
  if (running === 'true' || running === 'false') demo.dataset.running = running;
  if (proxy === 'true' || proxy === 'false') demo.dataset.proxy = proxy;
  demo.toggleAttribute('data-dns-override', state.dnsOverride === true);
  demo.querySelectorAll('[data-sub]').forEach((card, i) => card.toggleAttribute('data-direct', state.direct?.[i] === true));
  const rows = groups();
  rows.forEach((row, i) => {
    const choice = members(row)[state.choices[i]];
    if (choice?.dataset?.name) row.dataset.current = choice.dataset.name;
  });
  const group = rows[state.group]?.dataset?.groupName;
  return { page: Number.isInteger(page) && page >= 1 && page <= 7 ? page : 1, group };
}
