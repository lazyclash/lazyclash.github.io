import { trackDemo } from '../site-events';
import { guideLink } from '../i18n/locale';
import { lang, t } from '../i18n/client';
import { demo, terminal, showSheet, showAbout, dismissContextMenu, dismissSheet, notify } from './demo-ui';
import { initOverview } from './demo-overview';
import { initProxies } from './demo-proxies';
import { initSubscriptions, initConnections } from './demo-records';
import { initTools, ruleHints } from './demo-tools';
import { restoreDemo } from './language-state';
import { initTours } from './tours';
import { glyph, initIcons } from './demo-icons';

initIcons(terminal);
const dialog = demo.querySelector('dialog')!;
const quiet = matchMedia('(prefers-reduced-motion: reduce)');
const settle = 'cubic-bezier(.2, .7, .25, 1)';
const expand = demo.querySelector<HTMLButtonElement>('#expand')!;
const pages = [...demo.querySelectorAll<HTMLButtonElement>('.sections [data-page]')];
const guides = document.querySelectorAll<HTMLAnchorElement>('.demo-tips [data-guide-page]');
const jumps = [...demo.querySelectorAll<HTMLButtonElement>('[data-jump]')];
const panes = [...demo.querySelectorAll<HTMLElement>('[data-pane]')];
const menu = demo.querySelector<HTMLButtonElement>('.menu-toggle')!;
const screen = demo.querySelector<HTMLElement>('.screen')!;
const hints = demo.querySelector<HTMLElement>('.hint')!;
const iconStyleToggle = demo.querySelector<HTMLButtonElement>('[data-action=icons]');
const iconStyleLabel = iconStyleToggle?.querySelector<HTMLElement>('[data-icon-style-label]');
const iconFontNote = demo.querySelector<HTMLElement>('[data-icon-font-note]');
const iconStyleMenu = demo.querySelector<HTMLElement>('[data-icon-style-menu]');
const iconStylePopover = demo.querySelector<HTMLElement>('[data-icon-style-popover]');
const iconChoices = [...demo.querySelectorAll<HTMLButtonElement>('[data-icon-choice]')];
let iconFontNoteTimer = 0;
function hideIconFontNote() {
  window.clearTimeout(iconFontNoteTimer);
  if (iconFontNote) iconFontNote.hidden = true;
}
function scheduleFontNoteDismissal() {
  window.clearTimeout(iconFontNoteTimer);
  if (!iconFontNote || iconFontNote.hidden) return;
  iconFontNoteTimer = window.setTimeout(() => {
    if (!iconFontNote.matches(':focus-within') && !iconFontNote.querySelector('a:hover')) hideIconFontNote();
  }, 4200);
}
function showIconFontNote() {
  if (!iconFontNote) return;
  iconFontNote.hidden = false;
  scheduleFontNoteDismissal();
}
// Give people time to follow the link without taking focus from the demo.
iconFontNote?.addEventListener('focusout', scheduleFontNoteDismissal);
iconFontNote?.querySelector('a')?.addEventListener('pointerleave', scheduleFontNoteDismissal);
function syncIconStyleToggle() {
  if (!iconStyleToggle || !iconStyleLabel) return;
  const mdi = demo.dataset.icons === 'mdi';
  const style = mdi ? 'Nerd Fonts' : t('基础');
  const label = t('切换图标样式') + ' · ' + style;
  iconStyleLabel.textContent = style;
  iconStyleToggle.setAttribute('aria-label', label);
  iconStyleToggle.setAttribute('title', label);
  iconChoices.forEach(choice => choice.setAttribute('aria-checked', String((choice.dataset.iconChoice === 'mdi') === mdi)));
  if (!mdi) hideIconFontNote();
}
syncIconStyleToggle();
new MutationObserver(syncIconStyleToggle).observe(demo, { attributeFilter: ['data-icons'] });
function closeIconStyleMenu(focus = false) {
  if (!iconStylePopover || !iconStyleToggle) return;
  iconStylePopover.hidden = true;
  iconStyleToggle.setAttribute('aria-expanded', 'false');
  if (focus) iconStyleToggle.focus({ preventScroll: true });
}
function toggleIconStyleMenu() {
  if (!iconStylePopover || !iconStyleToggle) return;
  const open = iconStylePopover.hidden;
  if (open) hideIconFontNote();
  iconStylePopover.hidden = !open;
  iconStyleToggle.setAttribute('aria-expanded', String(open));
  if (open) iconChoices.find(choice => choice.getAttribute('aria-checked') === 'true')?.focus({ preventScroll: true });
}
function chooseIconStyle(style: 'basic' | 'mdi') {
  if (demo.dataset.icons !== style) demo.dataset.icons = style;
  // Nerd Fonts is already selected on first visit. Allow it to reveal setup too.
  if (style === 'mdi') showIconFontNote();
  closeIconStyleMenu(true);
}
iconChoices.forEach(choice => choice.addEventListener('click', () => chooseIconStyle(choice.dataset.iconChoice as 'basic' | 'mdi')));
demo.addEventListener('show-icon-note', showIconFontNote);
document.addEventListener('click', event => {
  if (iconStylePopover && !iconStylePopover.hidden && !iconStyleMenu?.contains(event.target as Node)) closeIconStyleMenu();
});
iconStyleMenu?.addEventListener('focusout', event => {
  if (!iconStyleMenu.contains(event.relatedTarget as Node | null)) closeIconStyleMenu();
});
demo.addEventListener('demo-reset', hideIconFontNote);
// Let a swipe pass through the preview until the visitor opts into the demo.
// A tap produces a click, a swipe doesn't. Never intercept touchmove.
const activate = () => demo.classList.add('interactive');
demo.addEventListener('click', activate);
demo.addEventListener('click', event => {
  if (event.isTrusted && event.target instanceof Element && event.target.closest('button, input, select, [role="button"]')) {
    trackDemo();
  }
}, true);
demo.addEventListener('keydown', activate);
document.querySelector('.hero [href="#demo"]')!.addEventListener('click', activate);
let inView = false;
new IntersectionObserver(([entry]) => {
  if (inView && !entry.isIntersecting && !dialog.open) {
    demo.classList.remove('interactive');
    dismissContextMenu(false);
  }
  inView = entry.isIntersecting;
  demo.toggleAttribute('data-offscreen', !inView);
}).observe(demo);

const returnRule = document.createElement('button');
returnRule.type = 'button';
returnRule.hidden = true;
glyph(returnRule, '‹', { suffix: t('‹ 返回规则').slice(1) });
demo.querySelector('.px-pane .page-actions')!.prepend(returnRule);
let rule: HTMLElement | null = null;
const initialPage = Number(terminal.dataset.page);
let page = initialPage;
let fromOverview = false;
const views = new Map<number, { control?: HTMLElement; scroll: number }>();
screen.addEventListener('focusin', event => {
  const control = event.target as HTMLElement;
  if (panes[page - 1].contains(control)) views.set(page, { control, scroll: screen.scrollTop });
});

const proxies = initProxies(demo, updateHints);
const toolsKey = initTools(demo, showSheet);
const connections = initConnections();
const subscriptions = initSubscriptions(sync, updateHints);
const overview = initOverview(sync, proxies);
overview.update();

function sync() {
  proxies.sync();
  overview.update();
  connections.sync();
}
demo.addEventListener('proxy-change', connections.sync);

function resetDemo() {
  dismissContextMenu(false);
  dismissSheet();
  terminal.classList.remove('hints-hidden');
  Object.assign(demo.dataset, { running: 'true', mode: 'rule', profile: '0', proxy: 'false', tun: 'false' });
  rule = null;
  // Each pane owns its sample data, pending measurements and filters.
  demo.dispatchEvent(new Event('demo-reset'));
  connections.reset();
  views.clear();
  showPage(initialPage);
  notify(t('演示已重置'));
}

function setMenu(open: boolean) {
  terminal.classList.toggle('menu-open', open);
  menu.setAttribute('aria-expanded', String(open));
  jumps.at(-1)!.setAttribute('aria-expanded', String(open));
  screen.inert = open;
}

function navigate() {
  if (menu.offsetWidth) menu.focus({ preventScroll: true });
  else pages[page - 1].focus({ preventScroll: true });
}

function showPage(number: number, content = true, focus = true) {
  dismissContextMenu(false);
  const playing = !!demo.querySelector('.tours[data-playing]');
  const previous = views.get(page);
  if (previous) previous.scroll = screen.scrollTop;
  if (number !== page) {
    const saved = page === 2 ? proxies.leave() : undefined;
    if (saved && previous) {
      previous.scroll = saved.scroll;
      previous.control = saved.from ?? undefined;
    }
    returnRule.hidden = true;
  }
  fromOverview = false;
  page = number;
  setMenu(!content && !!menu.offsetWidth);
  terminal.dataset.page = String(number);
  for (const guide of guides) guide.hidden = guide.dataset.guidePage !== terminal.dataset.page;
  jumps.forEach(button => button.setAttribute('aria-pressed',
    String(button.dataset.jump === 'more' ? number > 4 : button.dataset.jump === String(number))));
  panes.forEach((pane, i) => { pane.hidden = i !== page - 1; });
  pages.forEach((button, i) => {
    button.setAttribute('aria-pressed', String(i === page - 1));
    button.tabIndex = i === page - 1 ? 0 : -1;
  });
  if (content && focus && !playing) demo.dispatchEvent(new Event('demo-page'));
  if (page === 4) connections.sync();
  const saved = playing ? undefined : views.get(page);
  screen.scrollTop = saved?.scroll ?? 0;
  if (!focus) return updateHints();
  if (!content) return pages[page - 1].focus({ preventScroll: true });
  const control = saved?.control;
  if (control?.getClientRects().length && !control.matches(':disabled')) {
    control.focus({ preventScroll: true });
    return updateHints();
  }
  if (page === 1) overview.focus();
  if (page === 2) proxies.focus();
  if (page === 3) subscriptions.focus();
  if (page === 4) connections.focus();
  if (page >= 5) {
    const target = panes[page - 1].querySelector<HTMLElement>(
      '.tool-row:not([hidden]) .demo-rule, .demo-log-list, [data-setting="language"]');
    if (target?.offsetWidth) target.focus();
    else if (panes[page - 1].querySelector('input')?.offsetWidth) panes[page - 1].querySelector('input')!.focus();
    else navigate();
  }
  updateHints();
}

function toggleMenu() {
  const open = !terminal.classList.contains('menu-open');
  setMenu(open);
  if (open) pages[page - 1].focus({ preventScroll: true });
  else navigate();
}
pages.forEach((button, i) => {
  button.tabIndex = i === page - 1 ? 0 : -1;
  button.addEventListener('click', () => showPage(i + 1));
});
menu.addEventListener('click', toggleMenu);
jumps.forEach(button => button.addEventListener('click', () => {
  if (button.dataset.jump === 'more') toggleMenu();
  else showPage(Number(button.dataset.jump));
}));
demo.querySelector('.menu-shade')!.addEventListener('click', toggleMenu);
// Keep filter examples useful when the action buttons share a narrow row.
const fitFilters = new ResizeObserver(entries => {
  for (const { target, contentRect } of entries) {
    if (!(target instanceof HTMLInputElement) || !contentRect.width) continue;
    const hint = target.dataset.hint ??= target.placeholder;
    const cells = hint.replace(/[\u4e00-\u9fff、]/g, '  ').length;
    // The terminal's JetBrains Mono font uses a 0.6em cell.
    const cell = parseFloat(getComputedStyle(target).fontSize) * .6;
    target.placeholder = (cells + 1) * cell <= contentRect.width ? hint : t('搜索…');
  }
});
for (const input of demo.querySelectorAll('.tool-search input')) fitFilters.observe(input);

new ResizeObserver(() => {
  if (!menu.offsetWidth) setMenu(false);
  updateHints();
}).observe(terminal);

demo.addEventListener('show-proxy', event => {
  rule = document.activeElement as HTMLElement;
  showPage(2);
  returnRule.hidden = false;
  proxies.open((event as CustomEvent<string>).detail);
});
returnRule.addEventListener('click', () => {
  showPage(5);
  rule?.focus();
});

function toggleHints() { terminal.classList.toggle('hints-hidden'); }
demo.addEventListener('toggle-hints', toggleHints);
function help() {
  showSheet(t('演示快捷键'), [
    ['1–7', t('概览、代理、订阅、连接、规则、日志、设置')],
    ['↑ ↓ ← →', t('移动焦点，或进入规则对应的代理组')],
    ['Tab / Shift+Tab', t('下一个或上一个控件')],
    ['Enter / Esc', t('确认或返回')],
    ['/', t('搜索，或在设置中选择分区')],
    ['t / Shift+T', t('测试当前节点或整组的延迟')],
    ['f / s', t('定位当前成员或切换排序')],
    [t('订阅卡片'), t('单击选用，Enter 打开设置，m 打开菜单')],
    ['p / v', t('暂停连接列表或切换已关闭的连接')],
    ['c', t('查看连接')],
    ['g', t('刷新概览、订阅、规则或设置')],
    ['PgUp / PgDn', t('列表翻页')],
    ['Ctrl+T', t('切换快捷键提示')],
    ['q', t('退出演示，回到首页')],
  ], [{ label: t('返回') }, {
    label: terminal.classList.contains('hints-hidden') ? t('显示底栏') : t('隐藏底栏'), run: toggleHints,
  }]);
  const fonts = document.createElement('a');
  fonts.href = guideLink(lang, 'start', 'nerd-fonts');
  fonts.textContent = t('配置 Nerd Fonts');
  demo.querySelector('.sheet-body')!.append(fonts);
}

function quit() {
  if (dialog.open) restore();
  else document.querySelector<HTMLHeadingElement>('.hero h1')!.focus();
}
function openSettings(field: 'version' | 'proxy') {
  showPage(7, true, false);
  fromOverview = true;
  demo.querySelector<HTMLElement>(`[data-setting="${field}"]`)!.focus();
}
const actions: Record<string, () => void> = {
  manage: () => openSettings('version'),
  icons: toggleIconStyleMenu,
  network: () => openSettings('proxy'),
  profiles: () => showPage(3),
  proxies: () => {
    const group = overview.group();
    showPage(2);
    if (group) proxies.open(group);
  },
  about: showAbout, help, hints: toggleHints, quit,
};
demo.addEventListener('click', event => {
  const button = (event.target as HTMLElement).closest<HTMLButtonElement>('button[data-action]');
  if (!button) return;
  actions[button.dataset.action!]?.();
});

// Keep the browser window controls outside the simulated terminal's key map.
// Animate the actual dialog so focus, scroll and the active tour stay intact.
let zoom: Animation | undefined;
function windowTransform(from: DOMRect, to: DOMRect) {
  return `translate(${from.left - to.left}px, ${from.top - to.top}px) scale(${from.width / to.width}, ${from.height / to.height})`;
}

function restore() {
  if (quiet.matches) return dialog.close();
  if (dialog.hasAttribute('data-closing')) return;
  const current = dialog.getBoundingClientRect();
  zoom?.cancel();
  dialog.dataset.closing = '';
  const bounds = dialog.getBoundingClientRect();
  zoom = dialog.animate([current, demo.getBoundingClientRect()].map(rect => ({
    transform: windowTransform(rect, bounds),
  })), { duration: 240, easing: settle });
  zoom.onfinish = () => dialog.close();
}

function setExpanded(value: boolean) {
  const before = terminal.getBoundingClientRect();
  const scrollTop = screen.scrollTop;
  const activeControl = tourFocus();
  const label = value ? t('还原演示') : t('放大演示');
  expand.setAttribute('aria-label', label);
  expand.querySelector('span')!.textContent = value ? t('还原') : t('放大');
  if (value) {
    demo.style.minHeight = demo.offsetHeight + 'px';
    dialog.append(terminal);
    dialog.showModal();
    if (!quiet.matches) {
      const transform = windowTransform(before, dialog.getBoundingClientRect());
      zoom = dialog.animate([{ transform }, { transform: 'none' }], { duration: 360, easing: settle });
    }
  } else {
    zoom?.cancel();
    delete dialog.dataset.closing;
    dialog.before(terminal);
    demo.style.removeProperty('min-height');
  }
  screen.scrollTop = scrollTop;
  if (value || document.activeElement !== document.getElementById('install')) {
    (activeControl ?? expand).focus({ preventScroll: true });
  }
}
demo.querySelector('[data-tour-install]')!.addEventListener('click', () => {
  if (dialog.open) dialog.close();
});
expand.addEventListener('click', () => dialog.open ? restore() : setExpanded(true));
dialog.addEventListener('cancel', event => {
  event.preventDefault();
  restore();
});
dialog.addEventListener('close', () => setExpanded(false));

const shortcuts = [
  [t('Enter 控件'), t('↑↓ 卡片'), t('←/Esc 返回'), t('Tab 下一项')],
  proxies.hints,
  subscriptions.hints,
  connections.hints,
  ruleHints,
  (current: HTMLElement) => {
    const items = [t('/ 搜索'), t('↑↓ 浏览'), t('Esc 导航'), t('Tab 控件'), t('v 换行')];
    const pause = demo.querySelector<HTMLButtonElement>('[data-pause-logs]')!;
    const key = current === pause ? 'Enter/f' : current.matches('.demo-log-list') ? t('f/空格') : 'f';
    if (!pause.disabled) items.push(key + ' ' + pause.textContent);
    return [...items, t('l 级别')];
  },
  [t('Enter 选择'), t('/ 分区'), t('↑↓ 移动'), t('←→ 换栏'), t('Esc 返回'), t('Tab 下一项')],
];
let previousHints = '';
function updateHints() {
  const current = document.activeElement as HTMLElement;
  const navigation = current === demo || current.closest('.sections, .menu-toggle') ||
    (!terminal.contains(current) && page === 1);
  terminal.classList.toggle('navigating', !!navigation);
  const editing = current instanceof HTMLInputElement;
  terminal.classList.toggle('editing', editing);
  const pageHints = shortcuts[page - 1];
  let items: string[];
  const hovered = page === 1 && demo.querySelector('button.ov-heading:hover');
  const heading = hovered || (page === 1 && current.matches('button.ov-heading') && current);
  if (heading) items = [(hovered ? t('单击') : 'Enter') + ' ' + (heading.getAttribute('data-hint') ?? heading.getAttribute('aria-label')), t('Tab 下一项'), t('Esc 返回')];
  else if (navigation) items = menu.offsetWidth && !terminal.classList.contains('menu-open')
    ? [t('Enter 菜单'), t('Tab 控件'), t('1–7 内容'), t('A 关于')] : [t('↑↓ 切页'), t('→/Enter 内容'), t('A 关于')];
  else if (editing && page !== 2) items = [t('Enter 结果'), t('Esc 退出搜索')];
  else items = typeof pageHints === 'function' ? pageHints(current) : pageHints;
  const identity = page + items.join();
  if (identity === previousHints) return;
  previousHints = identity;
  hints.replaceChildren(...items.map(item => {
    const split = item.indexOf(' ');
    const keys = item.slice(0, split);
    const key = keys === '/' ? keys : keys.split('/')[0];
    const label = item.slice(split + 1);
    const clickable = ['/', '?', '→', 'o', 't', 'T', 's', 'f', 'v', 'p', 'm', 'x', 'l', 'Esc', 'Enter'].includes(key);
    const el = document.createElement(clickable ? 'button' : 'span');
    const badge = document.createElement('kbd');
    badge.textContent = keys;
    el.append(badge, ' ' + label);
    if (el instanceof HTMLButtonElement) {
      el.type = 'button';
      el.tabIndex = -1;
      el.dataset.key = key;
      if (label === t('搜索').trim()) el.setAttribute('aria-label', t('搜索') + pages[page - 1].textContent);
      el.addEventListener('mousedown', event => event.preventDefault());
      el.addEventListener('click', () => {
        const target = document.activeElement as HTMLElement;
        if (key === 'Enter' && target instanceof HTMLButtonElement && !hints.contains(target)) target.click();
        else target.dispatchEvent(new KeyboardEvent('keydown', {
          key: key === 'Esc' ? 'Escape' : key === '→' ? 'ArrowRight' : key, bubbles: true, cancelable: true,
        }));
      });
    }
    return el;
  }));
  hints.scrollLeft = 0;
}
quiet.addEventListener('change', () => {
  if (!quiet.matches) return;
  zoom?.cancel();
  if (dialog.hasAttribute('data-closing')) dialog.close();
});
// Read :hover after the browser has updated the heading's pointer state.
function updateHeadingHints() {
  requestAnimationFrame(updateHints);
}
for (const heading of demo.querySelectorAll('button.ov-heading')) {
  heading.addEventListener('pointerenter', updateHeadingHints);
  heading.addEventListener('pointerleave', updateHeadingHints);
}
demo.addEventListener('focusin', updateHints);
demo.addEventListener('click', updateHints);
updateHints();

function handleKey(event: KeyboardEvent): boolean {
  const key = event.key;
  const target = event.target as HTMLElement;
  if (event.defaultPrevented || event.isComposing || event.metaKey || event.altKey) return false;
  if (event.ctrlKey) {
    if (key !== 't') return false;
    toggleHints();
    return true;
  }
  if (['Tab', ' ', 'Enter'].includes(key) && target.closest('.window-bar, .skip-demo')) return false;
  if (key === 'Tab' && target === demo) return false;
  const editing = target instanceof HTMLInputElement || target instanceof HTMLSelectElement;
  const inMenu = terminal.classList.contains('menu-open');
  if (key === 'Escape' && iconFontNote?.contains(target)) {
    hideIconFontNote();
    iconStyleToggle?.focus({ preventScroll: true });
    return true;
  }
  if (iconStylePopover && !iconStylePopover.hidden && iconStyleMenu?.contains(target)) {
    if (key === 'Escape') { closeIconStyleMenu(true); return true; }
    const index = iconChoices.indexOf(target as HTMLButtonElement);
    if (index !== -1 && (key === 'ArrowDown' || key === 'ArrowUp' || key === 'Home' || key === 'End')) {
      const next = key === 'Home' ? 0 : key === 'End' ? iconChoices.length - 1 :
        (index + (key === 'ArrowDown' ? 1 : -1) + iconChoices.length) % iconChoices.length;
      iconChoices[next]?.focus({ preventScroll: true });
      return true;
    }
  }
  // Escape on the restore button should leave the enlarged window without
  // collapsing the selected proxy group underneath it.
  if (key === 'Escape' && dialog.open && target === expand) { restore(); return true; }
  if (!editing) {
    if (/^[1-7]$/.test(key)) { showPage(Number(key)); return true; }
    if (key === '?') { help(); return true; }
    if (key === 'q') { quit(); return true; }
    // The hero links to the demo root. Keep its quick search available.
    if (inMenu || (target === demo && key !== '/') || target.closest('.sections, .menu-toggle')) {
      if (key.toLowerCase() === 'a' || (key === 'Enter' && target.matches('.app-name'))) { showAbout(); return true; }
      if (inMenu && ['Escape', 'ArrowLeft', 'h'].includes(key)) { toggleMenu(); return true; }
      if (key === 'Tab' && (inMenu || (!event.shiftKey && target !== demo))) { showPage(page); return true; }
      const step = key === 'ArrowDown' || key === 'j' ? 1 : key === 'ArrowUp' || key === 'k' ? -1 : 0;
      if (step || key === 'Home' || key === 'End') {
        if (menu.offsetWidth && !inMenu) toggleMenu();
        else {
          const next = key === 'Home' ? 1 : key === 'End' ? pages.length : page + step;
          showPage(Math.min(pages.length, Math.max(1, next)), false);
        }
        return true;
      }
      if (['Enter', ' ', 'ArrowRight', 'l'].includes(key)) {
        if (menu.offsetWidth && !inMenu) toggleMenu();
        else showPage(page);
        return true;
      }
      return inMenu && key !== 'Tab';
    }
    if (key === 'Backspace' && !returnRule.hidden) { returnRule.click(); return true; }
    if (target.closest('.modes')) {
      const direction = key === 'ArrowLeft' || key === 'h' ? -1 : key === 'ArrowRight' || key === 'l' ? 1 : 0;
      if (direction) {
        const buttons = [...target.closest('.modes')!.querySelectorAll<HTMLButtonElement>('button:enabled')];
        const index = buttons.indexOf(target as HTMLButtonElement);
        buttons[(index + direction + buttons.length) % buttons.length]?.focus();
        return true;
      }
    }
    if (key === 'c') { showPage(4); return true; }
    if (key === 'g' && [1, 3, 5, 7].includes(page)) {
      if (!event.repeat) {
        if (page === 5 || page === 7) toolsKey(page, event);
        else if (page === 3) subscriptions.sync();
        else sync();
        notify(t('已刷新示例数据'));
      }
      return true;
    }
  }
  if (page === 1 && overview.key(event)) return true;
  if (page === 2 && proxies.key(event)) return true;
  if (page === 3 && subscriptions.key(event)) return true;
  if (page === 4 && connections.key(event)) return true;
  if (page >= 5 && toolsKey(page, event)) return true;
  if (editing) return false;
  if (key === 'Escape' && dialog.open && !fromOverview) { restore(); return true; }
  if (key === 'Escape' || key === 'ArrowLeft' || key === 'h') {
    if (fromOverview) showPage(1);
    else navigate();
    return true;
  }
  return false;
}
demo.addEventListener('keydown', event => {
  if (handleKey(event)) {
    if (event.isTrusted) trackDemo();
    event.preventDefault();
    updateHints();
  }
});

const restored = restoreDemo(demo);
syncIconStyleToggle();
if (restored) {
  subscriptions.sync();
  sync();
  if (restored.group && restored.group !== 'GLOBAL') overview.showSelection(restored.group);
  showPage(restored.page, true, false);
}

const tourFocus = initTours({
  refresh: sync, resetProxies: proxies.reset, resetConnections: connections.reset,

  chooseProxy: name => proxies.choose('PROXY', name), controlMeasurement: proxies.controlMeasurement,
  showSelection: overview.showSelection, resetDemo,
});
