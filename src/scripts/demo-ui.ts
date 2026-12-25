import { t } from '../i18n/client';
import { repository } from '../i18n/site';
import { symbol, type Mark } from './demo-icons';
import { aboutLake } from './about-lake';
// Shared by the seven panes of the single, local-only terminal preview.
export const demo = document.querySelector<HTMLElement>('#demo')!;
export const terminal = demo.querySelector<HTMLElement>('.terminal')!;
const overlay = demo.querySelector<HTMLElement>('.demo-overlay')!;
const setup = overlay.querySelector<HTMLElement>('.setup-screen')!;
const sheet = overlay.querySelector<HTMLElement>('.sheet')!;
const lake = aboutLake(overlay);
const message = demo.querySelector<HTMLElement>('.demo-message')!;
const workspace = demo.querySelector<HTMLElement>('.workspace')!;
const shortcuts = demo.querySelector<HTMLElement>('.shortcut-bar')!;
const touchNav = demo.querySelector<HTMLElement>('.touch-nav')!;
const contextMenu = demo.querySelector<HTMLElement>('.demo-context-menu')!;
// Sheets cover the console. Playback, results and window controls stay reachable.
const covered = [workspace, shortcuts, touchNav, ...demo.querySelectorAll<HTMLElement>('.tools [data-action=help]')];
let returnTo: HTMLElement | null;
let inspectingConnection = false;
let timer: number;

export function notify(text: string, duration = 2200) {
  window.clearTimeout(timer);
  message.textContent = text;
  message.hidden = false;
  timer = window.setTimeout(() => { message.hidden = true; }, duration);
}

export function clearMessage() {
  window.clearTimeout(timer);
  message.hidden = true;
}

export type SheetBody = string | [label: string, value: string, emphasize?: boolean][];
type Action = { label: string; key?: string; run?: () => void; danger?: boolean; keepOpen?: boolean };

export type ContextAction = {
  icon?: Mark;
  label: string;
  run?: () => void;
  danger?: boolean;
  disabled?: boolean;
  checked?: boolean;
};

let contextReturnTo: HTMLElement | null = null;
let menuAnchor: { element: HTMLElement; top: number } | undefined;

function workspaceTop(element: HTMLElement) {
  return element.getBoundingClientRect().top - workspace.getBoundingClientRect().top;
}

function closeContextMenu(focus = true) {
  if (contextMenu.hidden) return;
  contextMenu.hidden = true;
  contextMenu.replaceChildren();
  contextMenu.removeAttribute('aria-activedescendant');
  const target = contextReturnTo;
  contextReturnTo = null;
  menuAnchor = undefined;
  if (target?.matches('[aria-haspopup][aria-expanded]')) target.ariaExpanded = 'false';
  if (focus && target?.isConnected) target.focus({ preventScroll: true });
}

function focusContextItem(index: number) {
  const items = [...contextMenu.querySelectorAll<HTMLButtonElement>('[role=menuitem]')]
    .filter(item => !item.disabled);
  if (!items.length) return;
  const current = items.indexOf(document.activeElement as HTMLButtonElement);
  const next = index < -100 ? 0 : index > 100 ? items.length - 1 :
    (current < 0 ? 0 : (current + index + items.length) % items.length);
  items[next].focus({ preventScroll: true });
  revealMenuItem(items[next]);
}

function revealMenuItem(item: HTMLElement) {
  const top = item.offsetTop;
  if (top < contextMenu.scrollTop) contextMenu.scrollTop = top;
  else if (top + item.offsetHeight > contextMenu.scrollTop + contextMenu.clientHeight) {
    contextMenu.scrollTop = top + item.offsetHeight - contextMenu.clientHeight;
  }
}

function placeContextMenu(x: number, y: number) {
  const bounds = demo.querySelector<HTMLElement>('.console')!.getBoundingClientRect();
  let left = x - bounds.left;
  let top = y - bounds.top;
  if (left + contextMenu.offsetWidth + 4 > bounds.width) left -= contextMenu.offsetWidth;
  if (top + contextMenu.offsetHeight + 4 > bounds.height) top -= contextMenu.offsetHeight;
  const maxX = Math.max(4, bounds.width - contextMenu.offsetWidth - 4);
  const maxY = Math.max(4, bounds.height - contextMenu.offsetHeight - 4);
  contextMenu.style.left = Math.max(4, Math.min(maxX, left)) + 'px';
  contextMenu.style.top = Math.max(4, Math.min(maxY, top)) + 'px';
}

export function showContextMenu(actions: ContextAction[], position: { x: number; y: number } | HTMLElement,
  returnTo?: HTMLElement | null) {
  if (!actions.length) return;
  closeContextMenu(false);
  const anchor = typeof position === 'object' && 'nodeType' in position ? position as HTMLElement : null;
  if (!overlay.hidden && !setup.contains(anchor)) closeSheet();
  contextReturnTo = returnTo ?? anchor ?? document.activeElement as HTMLElement;
  const trigger = anchor ?? contextReturnTo;
  menuAnchor = { element: trigger, top: workspaceTop(trigger) };
  if (contextReturnTo?.matches('[aria-haspopup][aria-expanded]')) contextReturnTo.ariaExpanded = 'true';
  const buttons = actions.map((action, index) => {
    const button = document.createElement('button');
    button.type = 'button';
    button.role = 'menuitem';
    button.textContent = action.label;
    if (action.icon) button.prepend(symbol(action.icon));
    button.setAttribute('aria-label', action.label);
    if (action.disabled) button.disabled = true;
    if (action.danger) button.dataset.danger = '';
    if (action.checked) {
      button.setAttribute('aria-checked', 'true');
      button.append(symbol('✓'));
    }
    button.addEventListener('click', () => {
      if (button.disabled) return;
      closeContextMenu();
      action.run?.();
    });
    button.addEventListener('pointermove', () => {
      if (!button.disabled) button.focus({ preventScroll: true });
    });
    button.dataset.index = String(index);
    return button;
  });
  contextMenu.replaceChildren(...buttons);
  contextMenu.hidden = false;
  contextMenu.setAttribute('aria-label', t('上下文菜单'));
  const point = anchor ? (() => {
    const rect = anchor.getBoundingClientRect();
    if (anchor.matches('[data-action=group], .setup-screen .field')) {
      const bounds = demo.querySelector('.console')!.getBoundingClientRect();
      const above = rect.bottom + contextMenu.offsetHeight > bounds.bottom && rect.top - bounds.top >= contextMenu.offsetHeight;
      return { x: Math.min(rect.left, bounds.right - contextMenu.offsetWidth - 4),
        y: above ? rect.top - contextMenu.offsetHeight : rect.bottom };
    }
    return { x: rect.right, y: rect.top };
  })() : position as { x: number; y: number };
  placeContextMenu(point.x, point.y);
  const first = buttons.find(button => button.hasAttribute('aria-checked') && !button.disabled)
    ?? buttons.find(button => !button.disabled);
  first?.focus({ preventScroll: true });
  if (first) revealMenuItem(first);
}

export function dismissContextMenu(focus = true) {
  closeContextMenu(focus);
}

export function contextMenuIsOpen() {
  return !contextMenu.hidden;
}

function closeSheet() {
  if (overlay.hidden) return;
  overlay.hidden = true;
  lake.close();
  setup.hidden = true;
  sheet.hidden = false;
  covered.forEach(element => { element.inert = false; });
  if (returnTo?.matches('[aria-haspopup=dialog][aria-expanded]')) returnTo.ariaExpanded = 'false';
  returnTo?.focus({ preventScroll: true });
}

function openOverlay() {
  inspectingConnection = false;
  closeContextMenu(false);
  if (overlay.hidden) {
    returnTo = document.activeElement as HTMLElement;
    if (returnTo?.matches('[aria-haspopup=dialog][aria-expanded]')) returnTo.ariaExpanded = 'true';
  }
  message.hidden = true;
  overlay.hidden = false;
  covered.forEach(element => { element.inert = true; });
}

export function showInstall() {
  openOverlay();
  sheet.hidden = true;
  setup.hidden = false;
  setup.focus({ preventScroll: true });
}

export function showSheet(title: string, body: SheetBody, actions: Action[] = [{ label: t('返回') }]) {
  openOverlay();
  overlay.querySelector('#sheet-title')!.textContent = title;
  const content = overlay.querySelector('.sheet-body')!;
  if (typeof body === 'string') content.textContent = body;
  else {
    const list = document.createElement('dl');
    for (const [label, value, emphasize] of body) {
      const term = document.createElement('dt');
      const definition = document.createElement('dd');
      term.textContent = label;
      definition.textContent = value;
      if (emphasize) {
        term.dataset.emphasis = '';
        definition.dataset.emphasis = '';
      }
      list.append(term, definition);
    }
    content.replaceChildren(list);
  }
  const buttons = actions.map(action => {
    const button = document.createElement('button');
    button.type = 'button';
    button.textContent = action.label;
    button.setAttribute('aria-label', action.label);
    if (action.key) button.dataset.key = action.key;
    if (action.danger) button.dataset.danger = '';
    button.addEventListener('click', () => {
      if (!action.keepOpen) closeSheet();
      action.run?.();
    });
    return button;
  });
  overlay.querySelector('.sheet-actions')!.replaceChildren(...buttons);
  buttons[0].focus({ preventScroll: true });
  content.scrollTop = 0;
  sheet.scrollIntoView({ block: 'nearest' });
}

export function showAbout() {
  showSheet(t('关于 lazyClash'), 'lazyclash dev', [
    { label: t('关闭'), key: 'q' },
    { label: t('白天'), key: 's', keepOpen: true, run: lake.toggle },
    { label: t('摸猫'), key: 'z', keepOpen: true, run: lake.pet },
    { label: t('检查更新'), key: 'u', keepOpen: true, run() {
      const status = sheet.querySelector<HTMLElement>('[role=status]')!;
      status.textContent = t('演示使用开发版，无法与正式版本比较。');
    } },
  ]);
  const tagline = document.createElement('span');
  tagline.className = 'about-tagline';
  tagline.textContent = t('在终端里轻松管理 Mihomo');
  const project = document.createElement('span');
  project.className = 'about-project';
  project.textContent = repository;
  const status = document.createElement('span');
  status.role = 'status';
  sheet.querySelector('.sheet-body')!.append(tagline, project, status);
  lake.open();
}

export function showConnectionDetails(body: SheetBody, actions: Action[]) {
  showSheet(t('连接详情'), body, actions);
  inspectingConnection = true;
}

export function dismissSheet() {
  if (!overlay.hidden) closeSheet();
}

overlay.addEventListener('click', event => { if (event.target === overlay) closeSheet(); });
overlay.addEventListener('keydown', event => {
  event.stopPropagation();
  if (event.defaultPrevented || !setup.hidden) return;
  const { key } = event;
  if (inspectingConnection) {
    if (['Escape', 'ArrowLeft', 'h', 'q'].includes(key)) {
      event.preventDefault();
      closeSheet();
      return;
    }
    if (key === 'ArrowRight' || (event.repeat && (key === 'Enter' || key === ' '))) {
      event.preventDefault();
      return;
    }
    const body = overlay.querySelector('.sheet-body')!;
    const steps: Record<string, number> = {
      j: 32, k: -32, Home: -body.scrollHeight, End: body.scrollHeight,
      PageUp: -body.clientHeight, PageDown: body.clientHeight,
    };
    if (Object.hasOwn(steps, key)) {
      event.preventDefault();
      body.scrollTop += steps[key];
      return;
    }
  }
  const shortcut = [...sheet.querySelectorAll<HTMLButtonElement>('button[data-key]')].find(button => button.dataset.key === key.toLowerCase());
  if (shortcut && !event.ctrlKey && !event.metaKey && !event.altKey) {
    event.preventDefault();
    if (!event.repeat) shortcut.click();
    return;
  }
  if (key === 'Escape') {
    event.preventDefault();
    closeSheet();
    return;
  }
  if (key === 'ArrowUp' || key === 'ArrowDown') {
    event.preventDefault();
    overlay.querySelector('.sheet-body')!.scrollTop += key === 'ArrowUp' ? -32 : 32;
    return;
  }
  const direction = key === 'Tab' ? (event.shiftKey ? -1 : 1) :
    key === 'ArrowLeft' ? -1 : key === 'ArrowRight' ? 1 : 0;
  if (!direction) return;
  event.preventDefault();
  const controls = [...sheet.querySelectorAll<HTMLElement>('button, a')];
  const index = controls.indexOf(document.activeElement as HTMLElement);
  controls[(index + direction + controls.length) % controls.length].focus();
});

contextMenu.addEventListener('keydown', event => {
  event.stopPropagation();
  if (event.key === 'Escape' || event.key === 'Tab') {
    if (event.key !== 'Tab' || !contextReturnTo?.matches('[data-action=group]')) event.preventDefault();
    closeContextMenu();
    return;
  }
  if (event.key === 'ArrowDown' || event.key === 'j') {
    event.preventDefault();
    focusContextItem(1);
  } else if (event.key === 'ArrowUp' || event.key === 'k') {
    event.preventDefault();
    focusContextItem(-1);
  } else if (event.key === 'Home') {
    event.preventDefault();
    focusContextItem(-9999);
  } else if (event.key === 'End') {
    event.preventDefault();
    focusContextItem(9999);
  }
});
contextMenu.addEventListener('contextmenu', event => {
  event.preventDefault();
  closeContextMenu();
});

demo.addEventListener('contextmenu', event => {
  event.preventDefault();
});
document.addEventListener('pointerdown', event => {
  const target = event.target as Node;
  if (contextReturnTo?.matches('[data-action=group]') && contextReturnTo.contains(target)) return;
  if (!contextMenu.hidden && !contextMenu.contains(target)) closeContextMenu();
});
window.addEventListener('resize', () => { if (!contextMenu.hidden) closeContextMenu(false); });
// The menu moves with the terminal, including the last frames of the jump to
// #demo. Only scrolling the trigger's own list separates it from the menu.
workspace.addEventListener('scroll', event => {
  // A queued scroll after keyboard focus, or a following log stream, can
  // fire after the menu opened without moving its trigger.
  if (menuAnchor && event.target instanceof Element && event.target.contains(menuAnchor.element)
    && Math.abs(workspaceTop(menuAnchor.element) - menuAnchor.top) > 1) {
    closeContextMenu();
  }
}, true);

demo.addEventListener('demo-message', event => notify((event as CustomEvent<string>).detail));
demo.addEventListener('demo-sheet', event => {
  const { title, body } = (event as CustomEvent<{ title: string; body: SheetBody }>).detail;
  showSheet(title, body);
});
