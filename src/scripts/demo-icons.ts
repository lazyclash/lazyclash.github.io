import { cards, glyphs, pages } from '../demo-icons';

function icon(code: number, variant = '') {
  const ns = 'http://www.w3.org/2000/svg';
  const svg = document.createElementNS(ns, 'svg');
  svg.classList.add('mdi');
  if (variant) svg.classList.add(variant);
  svg.setAttribute('aria-hidden', 'true');
  const use = document.createElementNS(ns, 'use');
  use.setAttribute('href', '#mdi-' + code.toString(16));
  svg.append(use);
  return svg;
}

// Decorative symbols never become part of a translated label or menu value.
export type Mark = keyof typeof glyphs;
export function symbol(mark: Mark) {
  const slot = document.createElement('i');
  slot.className = 'demo-symbol';
  slot.setAttribute('aria-hidden', 'true');
  slot.dataset.basic = mark;
  slot.append(icon(glyphs[mark]));
  return slot;
}

export function loading(el: HTMLElement) {
  const spinner = document.createElement('i');
  spinner.className = 'demo-spinner';
  spinner.setAttribute('aria-hidden', 'true');
  el.replaceChildren(spinner);
}

// Only call this for known UI slots. Names, logs and measured values stay text.
type GlyphOptions = { prefix?: string; suffix?: string; mark?: keyof typeof glyphs };
export function glyph(el: Element, value: string, options: GlyphOptions = {}) {
  const { prefix = '', suffix = '', mark = value } = options;
  const code = Object.hasOwn(glyphs, mark) && glyphs[mark as keyof typeof glyphs];
  if (!code) {
    el.textContent = prefix + value + suffix;
    return;
  }
  if (el.textContent === prefix + value + suffix && el.firstElementChild?.classList.contains('basic-glyph')) return;
  const basic = document.createElement('i');
  basic.className = 'basic-glyph';
  basic.textContent = value;
  el.replaceChildren(prefix, basic, icon(code), suffix);
}

export function selectArrows(el: Element) {
  const arrows = document.createElement('i');
  arrows.className = 'select-arrows';
  arrows.setAttribute('aria-hidden', 'true');
  arrows.append(icon(glyphs['select-down'], 'mdi-closed'), icon(glyphs['select-up'], 'mdi-open'));
  el.append(arrows);
}

export function status(el: Element, mark: '●' | '○' | '◌', text: string) {
  el.replaceChildren(icon(glyphs[mark]), text);
}

export function initIcons(terminal: HTMLElement) {
  for (const button of terminal.querySelectorAll<HTMLElement>('.sections [data-page], [data-jump]:not([data-jump=more])')) {
    const [normal, active] = pages[Number(button.dataset.page ?? button.dataset.jump) - 1];
    const label = button.querySelector('span') ?? button;
    if (active) label.prepend(icon(normal, 'mdi-idle'), icon(active, 'mdi-selected'));
    else label.prepend(icon(normal));
  }
  terminal.querySelector('[data-jump=more]')?.prepend(icon(glyphs['⋯']));
  for (const title of terminal.querySelectorAll<HTMLElement>('[data-card-icon]')) {
    title.prepend(icon(cards[title.dataset.cardIcon as keyof typeof cards], 'card-icon'));
  }
  for (const el of terminal.querySelectorAll('[data-glyph]')) glyph(el, el.textContent!.trim());
  for (const button of terminal.querySelectorAll('[data-px=providers], [data-collections]')) {
    button.prepend(symbol('▦'));
  }
  for (const select of terminal.querySelectorAll('.tool-pane select')) {
    const picker = document.createElement('span');
    picker.className = 'tool-select';
    select.before(picker);
    picker.append(select);
    selectArrows(picker);
  }
  for (const search of terminal.querySelectorAll('.tool-search, .member-search')) {
    const input = search.querySelector('input')!;
    search.querySelector('[data-clear-search]')!.addEventListener('click', () => {
      input.value = '';
      input.dispatchEvent(new Event('input'));
      input.focus();
    });
  }
  const hints = terminal.querySelector('[data-setting=hints] > span')!;
  glyph(hints, 'ⓘ', { prefix: hints.textContent!.slice(0, -1) });
}
