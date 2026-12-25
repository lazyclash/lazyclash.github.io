import { glyph, selectArrows } from './demo-icons';
import { lang, t } from '../i18n/client';
import { saveLanguageState } from './language-state';
import { baseFor } from '../i18n/locale';
import { notify, showContextMenu, type showSheet } from './demo-ui';

export function searchPattern(query: string, sensitive: boolean, word: boolean, regex: boolean): RegExp | undefined {
  const pattern = regex ? query : query.replace(/[.*+?^$()|[\]{}\\]/g, '\\$&');
  try {
    const match = new RegExp(pattern, sensitive ? 'u' : 'iu');
    if (!word || !pattern) return match;
    return new RegExp('(?<![\\p{L}\\p{N}_])(?:' + match.source + ')(?![\\p{L}\\p{N}_])', match.flags);
  } catch { return undefined; }
}

function bindSearch(demo: HTMLElement, pane: HTMLElement, list: HTMLElement, level?: HTMLSelectElement) {
  const input = pane.querySelector('input')!;
  const toggles = [...pane.querySelectorAll<HTMLButtonElement>('.tool-search [aria-pressed]')];
  const empty = pane.querySelector<HTMLElement>('.tool-empty')!;
  const count = pane.querySelector<HTMLElement>('[data-total]')!;

  function refresh() {
    const [sensitive, word, regex] = toggles.map(button => button.getAttribute('aria-pressed') === 'true');
    const query = input.value.trim();
    const match = searchPattern(query, sensitive, word, regex);
    input.setAttribute('aria-invalid', String(!match));
    const rows = [...list.children].filter((row): row is HTMLElement => {
      if (!row.hasAttribute('data-prepend') || demo.hasAttribute('data-direct-rule')) return true;
      (row as HTMLElement).hidden = true;
      return false;
    });
    let shown = 0;
    rows.forEach((row, i) => {
      if (level) {
        const severity = row.dataset.level!;
        const raw = severity === 'WARN' ? 'warning' : severity.toLowerCase();
        const message = ' ' + row.lastElementChild!.textContent;
        row.hidden = !!(level.value && level.value !== severity) ||
          !(match?.test(raw + message) || (!regex && match?.test(severity + message)));
      } else {
        const rule = row.querySelector<HTMLButtonElement>('.demo-rule')!;
        rule.children[0].textContent = String(i + 1);
        const fields = ['#' + (i + 1), 'index:' + i, rule.children[1].textContent!, row.dataset.type!, rule.dataset.group!];
        row.hidden = !fields.some(field => match?.test(field));
      }
      if (!row.hidden) shown++;
    });
    count.textContent = query || level?.value ? shown + ' / ' + rows.length : level ? t('最近 %s 条', rows.length) : String(rows.length);
    empty.hidden = shown > 0;
    empty.textContent = !match ? t('正则表达式无效') : !rows.length ? t('等待新日志') : level ? t('未找到匹配的日志') : t('未找到匹配的规则');
  }
  const filter = () => {
    refresh();
    list.scrollTop = level ? list.scrollHeight : 0;
    if (!level) selectRule(list, list.querySelector('.tool-row:not([hidden])'));
  };
  input.addEventListener('input', filter);
  demo.addEventListener('demo-reset', () => {
    input.value = '';
    if (level) level.selectedIndex = 0;
    toggles.forEach(button => button.setAttribute('aria-pressed', 'false'));
    list.querySelector('[aria-expanded=true]')?.setAttribute('aria-expanded', 'false');
    filter();
  });
  level?.addEventListener('change', filter);
  for (const button of toggles) button.addEventListener('click', () => {
    button.setAttribute('aria-pressed', String(button.getAttribute('aria-pressed') !== 'true'));
    filter();
  });
  refresh();
  return refresh;
}

// Keep one rule and its target in the tab order. Arrow keys move through the list.
function selectRule(list: HTMLElement, row: Element | null) {
  for (const button of list.querySelectorAll('button')) {
    button.tabIndex = button.parentElement === row ? 0 : -1;
  }
}

function canExpand(rule: Element) {
  const value = rule.children[1];
  return value.scrollWidth > value.clientWidth;
}

export function ruleHints(current: HTMLElement) {
  const items = [t('/ 搜索'), t('↑↓ 浏览'), t('←/Esc 返回')];
  if (current.matches('.demo-rule')) {
    if (current.parentElement!.querySelector('.tool-target:enabled')) items.unshift(t('→ 代理组'));
    if (current.ariaExpanded === 'true') items.unshift(t('Enter 收起'));
    else if (canExpand(current)) items.unshift(t('Enter 展开'));
  }
  return items;
}

function initRules(demo: HTMLElement, pane: HTMLElement) {
  const list = pane.querySelector<HTMLElement>('.demo-rules')!;
  const rules = [...list.querySelectorAll<HTMLButtonElement>('.demo-rule')];
  const targets = [...list.querySelectorAll<HTMLButtonElement>('.tool-target')];
  const collections = pane.querySelector<HTMLButtonElement>('[data-collections]')!;
  const refresh = bindSearch(demo, pane, list);
  function refreshRules() {
    refresh();
    selectRule(list, list.querySelector('.tool-row:not([hidden])'));
  }
  new MutationObserver(refreshRules).observe(demo, { attributeFilter: ['data-direct-rule'] });
  refreshRules();
  list.addEventListener('focusin', event => selectRule(list, (event.target as HTMLElement).closest('.tool-row')));
  collections.addEventListener('click', () => {
    const body = rules.filter(rule => rule.parentElement!.dataset.type === 'RuleSet')
      .map(rule => [rule.children[1].textContent, '→ ' + rule.dataset.group]);
    demo.dispatchEvent(new CustomEvent('demo-sheet', { detail: { title: t('规则集合'), body } }));
  });
  const sync = () => {
    const running = demo.dataset.running !== 'false';
    list.hidden = !running;
    collections.disabled = !running;
    targets.forEach((target, i) => {
      target.disabled = !running || demo.dataset.mode === 'direct' || rules[i].dataset.group === 'DIRECT';
    });
  };
  new MutationObserver(sync).observe(demo, { attributeFilter: ['data-mode', 'data-running'] });
  sync();
  rules.forEach((rule, index) => {
    rule.addEventListener('click', () => {
      const expand = rule.ariaExpanded !== 'true' && canExpand(rule);
      list.querySelector('[aria-expanded=true]')?.setAttribute('aria-expanded', 'false');
      rule.setAttribute('aria-expanded', String(expand));
    });
    targets[index].addEventListener('click', () => {
      rule.focus({ preventScroll: true });
      demo.dispatchEvent(new CustomEvent('show-proxy', { detail: rule.dataset.group }));
    });
  });

  return (key: string, current: HTMLElement) => {
    const visible = rules.filter(rule => !rule.parentElement!.hidden);
    if (key === 'g') {
      refresh();
      return true;
    }
    const rule = current.closest('.tool-row')?.querySelector('button') ?? visible.find(r => r.tabIndex === 0) ?? visible[0];
    if (!rule || list.hidden) return false;
    const index = visible.indexOf(rule);
    if (key === 'ArrowRight' && current === rule) {
      const target = targets[rules.indexOf(rule)];
      if (!target.disabled) target.click();
    }
    else if (key === 'ArrowDown' || key === 'j') visible[Math.min(index + 1, visible.length - 1)].focus();
    else if (key === 'ArrowUp' || key === 'k') visible[Math.max(index - 1, 0)].focus();
    else if (key === 'Home') visible[0].focus();
    else if (key === 'End') visible[visible.length - 1].focus();
    else if (['Escape', 'ArrowLeft', 'h'].includes(key) && list.querySelector('[aria-expanded=true]')) {
      list.querySelector('[aria-expanded=true]')!.setAttribute('aria-expanded', 'false');
    } else return false;
    return true;
  };
}

// Use the terminal menu for keyboard shortcuts. Pointer users keep the native select.
function openOptions(select: HTMLSelectElement, anchor: HTMLElement, current: HTMLElement) {
  const options = [...select.options].filter(option => !option.disabled && !option.hidden);
  showContextMenu(options.map(option => ({
    label: option.text, checked: option.selected,
    run: () => {
      select.selectedIndex = option.index;
      select.dispatchEvent(new Event('change'));
    },
  })), anchor, current);
}

function initLogs(demo: HTMLElement, pane: HTMLElement) {
  const list = pane.querySelector<HTMLElement>('.demo-log-list')!;
  const pause = pane.querySelector<HTMLButtonElement>('[data-pause-logs]')!;
  const clear = pane.querySelector<HTMLButtonElement>('[data-clear-logs]')!;
  const latest = pane.querySelector<HTMLButtonElement>('.tool-status button')!;
  const status = pane.querySelector<HTMLElement>('.tool-status span')!;
  const level = pane.querySelector('select')!;
  const refresh = bindSearch(demo, pane, list, level);
  const pending: HTMLElement[] = [];
  let paused = false;
  let browsing = false;
  let sequence = 0;

  function append(date: Date) {
    const target = ['api.github.com', 'example.com', 'www.google.com', 'github.com'][sequence % 4];
    const severity = sequence % 11 === 3 ? 'ERROR' : sequence % 5 === 1 ? 'WARN' : 'INFO';
    const direct = demo.dataset.mode === 'direct';
    const group = target.includes('google') ? 'AUTO' : target === 'example.com' ? 'DIRECT' : 'PROXY';
    const route = direct ? 'DIRECT' : demo.dataset.mode === 'global' ? 'GLOBAL' : group;
    const node = route === 'AUTO' ? demo.dataset.auto : route === 'GLOBAL' ? demo.dataset.global : demo.dataset.node;
    const match = group === 'AUTO' ? 'RuleSet(google_domain)' : 'DomainSuffix(' + target.replace(/^api\./, '') + ')';
    const row = document.createElement('div');
    const time = document.createElement('time');
    const label = document.createElement('b');
    const text = document.createElement('span');
    row.dataset.level = severity;
    time.textContent = date.toTimeString().slice(0, 8);
    label.textContent = severity;
    label.className = severity.toLowerCase();
    text.textContent = (target === 'example.com' ? '[UDP]' : '[TCP]') + ' 127.0.0.1:' + (32000 + sequence++ % 10000) + ' --> ' + target + ':443' +
      (demo.dataset.mode === 'rule' ? ' match ' + match : '') + ' using ' +
      (route === 'DIRECT' ? route : route + '[' + node + ']') + (severity === 'ERROR' ? ' timeout' : severity === 'WARN' ? ' retry' : '');
    row.append(time, label, text);
    if (paused) {
      pending.push(row);
      if (pending.length > 200) pending.shift();
    } else list.append(row);
  }
  function showStatus() {
    pause.textContent = paused ? t('恢复') : t('暂停');
    pause.disabled = demo.dataset.running === 'false';
    status.textContent = pause.disabled ? t('采集已结束 · 保留上次观测到的记录') : paused ?
      t('已暂停显示') + (pending.length ? t(' · 新增 ') + pending.length : '') : browsing ? t('浏览历史') : t('实时采集 · 跟随最新');
    latest.hidden = !paused && !browsing;
  }
  function update() {
    while (list.childElementCount > 200) list.firstElementChild!.remove();
    refresh();
    if (!paused && !browsing) list.scrollTop = list.scrollHeight;
    showStatus();
  }
  function resume() {
    paused = browsing = false;
    list.append(...pending.splice(0));
    update();
  }
  function reset() {
    paused = browsing = false;
    pending.length = sequence = 0;
    list.classList.remove('truncate');
    list.replaceChildren();
    for (let i = 63; i >= 0; i--) append(new Date(Date.now() - i * 3000));
    update();
  }
  demo.addEventListener('demo-reset', reset);
  reset();
  pause.addEventListener('click', () => { if (paused) resume(); else { paused = true; showStatus(); } });
  clear.addEventListener('click', () => { pending.length = 0; browsing = false; list.replaceChildren(); update(); });
  latest.addEventListener('click', () => { resume(); list.focus(); });
  function trackPosition() {
    if (pane.hidden) return;
    browsing = list.scrollTop + list.clientHeight < list.scrollHeight - 1;
    showStatus();
  }
  list.addEventListener('scroll', trackPosition);
  new ResizeObserver(() => {
    if (!pane.hidden && !browsing && !paused) list.scrollTop = list.scrollHeight;
  }).observe(list);
  new MutationObserver(() => {
    if (pause.disabled !== (demo.dataset.running === 'false')) resume();
  }).observe(demo, { attributeFilter: ['data-running'] });
  setInterval(() => {
    if (pane.hidden || document.hidden || pause.disabled) return;
    append(new Date());
    if (paused) showStatus();
    else update();
  }, 3000);

  return (key: string, current: HTMLElement) => {
    if (key === 'f' || (key === ' ' && current === list)) pause.click();
    else if (key === 'End') resume();
    else if (key === 'v') { list.classList.toggle('truncate'); update(); }
    else if (key === 'l') openOptions(level, level, current);
    else {
      if (key === 'Home') list.scrollTop = 0;
      else if (['PageUp', 'PageDown', 'ArrowUp', 'k', 'ArrowDown', 'j'].includes(key)) {
        const line = parseFloat(getComputedStyle(list).lineHeight);
        const step = key.startsWith('Page') ? Math.max(line, list.clientHeight - line) : line;
        list.scrollTop += (key.endsWith('Up') || key === 'k') ? -step : step;
      } else return false;
      // Home can run before the first resize notification. Stop following
      // immediately, even when scrollTop was already zero and no event fires.
      trackPosition();
    }
    return true;
  };
}

function initSettings(demo: HTMLElement, pane: HTMLElement, sheet: typeof showSheet) {
  const terminal = demo.querySelector('.terminal')!;
  const select = pane.querySelector('select')!;
  const cards = [...pane.querySelectorAll('article')];
  const tabs = [...pane.querySelectorAll<HTMLButtonElement>('.tool-tabs button')];
  const panels = cards[1].querySelectorAll<HTMLElement>('.tool-fields');
  let terminalDefault = false;

  function displayValue(el: Element, text: string) {
    if (el.hasAttribute('data-select')) {
      el.textContent = text;
      selectArrows(el);
    } else if (text.endsWith('❯')) glyph(el, '❯', { prefix: text.slice(0, -1) });
    else if (/^[●○]/.test(text)) glyph(el, text[0], { suffix: text.slice(1) });
    else el.textContent = text;
  }
  for (const el of pane.querySelectorAll('.setting-value')) displayValue(el, el.textContent!);
  for (const toggle of pane.querySelectorAll<HTMLButtonElement>('[data-switch]:enabled')) {
    const control = demo.querySelector<HTMLButtonElement>('.network [data-action="' + toggle.dataset.switch + '"]')!;
    toggle.addEventListener('click', () => control.click());
  }
  for (const adjust of demo.querySelectorAll<HTMLButtonElement>('[data-adjust]')) {
    adjust.addEventListener('click', () => pane.querySelector<HTMLButtonElement>('[data-setting="' + adjust.dataset.adjust + '"]')!.click());
  }

  function sync() {
    const set = (key: string, text: string) => {
      displayValue(pane.querySelector('[data-setting="' + key + '"]')!.lastElementChild!, text);
    };
    const hints = pane.querySelector('[data-setting=hints]')!;
    const enabled = !terminal.classList.contains('hints-hidden');
    hints.setAttribute('aria-checked', String(enabled));
    hints.lastElementChild!.toggleAttribute('data-on', enabled);
    hints.lastElementChild!.setAttribute('aria-label', enabled ? t('已开启') : t('已关闭'));
    set('icons', demo.dataset.icons === 'mdi' ? 'Nerd Fonts' : t('基础'));
    set('theme', document.documentElement.dataset.theme === 'light' ? t('浅色') : t('深色'));
    const stopped = demo.dataset.running === 'false';
    const proxy = demo.dataset.proxy === 'true';
    const tun = demo.dataset.tun === 'true';
    pane.querySelector('[data-switch=proxy]')!.setAttribute('aria-checked', String(proxy));
    pane.querySelector('[data-switch=tun]')!.setAttribute('aria-checked', String(tun));
    set('proxy', proxy ? t('退出后开启') : '');
    set('tun', tun && stopped ? t('启动时开启') : '');
    set('core-status', stopped
      ? '○ ' + t('已停止') + '  ' + t('启动')
      : '● ' + t('运行中') + '  ' + t('重启'));
  }
  const observer = new MutationObserver(sync);
  observer.observe(terminal, { attributeFilter: ['class'] });
  observer.observe(demo, { attributeFilter: ['data-proxy', 'data-tun', 'data-running', 'data-icons'] });
  observer.observe(document.documentElement, { attributeFilter: ['data-theme'] });
  sync();
  select.addEventListener('change', () => {
    if (!select.value) return;
    cards[Number(select.value)].querySelector('button')!.focus();
    select.value = '';
  });
  tabs.forEach((button, i) => button.addEventListener('click', () => {
    tabs.forEach((tab, j) => {
      tab.setAttribute('aria-pressed', String(i === j));
      panels[j].hidden = i !== j;
    });
  }));
  demo.addEventListener('demo-reset', () => {
    terminalDefault = false;
    demo.dataset.icons = 'mdi';
    tabs[0].click();
    sync();
  });
  async function copyAddress(address: string) {
    try {
      await navigator.clipboard.writeText(address);
      notify(t('已复制示例代理地址'));
    } catch {
      sheet(t('复制代理地址'), t('复制失败，请手动复制') + '\n' + address);
    }
  }

  for (const field of pane.querySelectorAll<HTMLButtonElement>('[data-setting]')) {
    field.addEventListener('click', () => {
      const key = field.dataset.setting;
      if (key === 'theme') {
        const light = document.documentElement.dataset.theme === 'light';
        const toggle = () => document.querySelector<HTMLButtonElement>('.topbar .theme-toggle')?.click();
        showContextMenu([
          { label: t('浅色'), checked: light, run: light ? undefined : toggle },
          { label: t('深色'), checked: !light, run: light ? toggle : undefined },
        ], field);
      } else if (key === 'icons') {
        const mdi = demo.dataset.icons === 'mdi';
        showContextMenu([
          { label: 'Nerd Fonts', checked: mdi, run: () => {
            demo.dataset.icons = 'mdi';
            demo.dispatchEvent(new Event('show-icon-note'));
          } },
          { label: t('基础'), checked: !mdi, run: () => { demo.dataset.icons = 'basic'; } },
        ], field);
      } else if (key === 'copy') {
        const address = field.querySelector('.setting-value')!.textContent!;
        void copyAddress(address);
      } else if (key === 'language') {
        const english = lang === 'en';
        sheet(t('语言'), t('切换网站语言将重新载入演示。'), [
          { label: t('返回') },
          { label: english ? '简体中文' : 'English',
            run: () => {
              const url = baseFor(english ? 'zh-CN' : 'en') + '#demo/7';
              saveLanguageState(url);
              location.assign(url);
            } },
        ]);
      }
      else if (key === 'advanced') {
        sheet(t('高级设置'), [
          [t('订阅下载'), t('默认 User-Agent 和下载超时')],
          [t('代理延迟测试'), t('测试地址和单个节点的超时')],
          [t('仅预览'), t('此项仅供预览，请在终端中操作。')],
        ]);
      }
      else if (key === 'about') demo.querySelector<HTMLButtonElement>('[data-action="about"]')!.click();
      else if (key === 'hints') demo.dispatchEvent(new Event('toggle-hints'));
      else if (key === 'proxy') {
        sheet(t('终端代理设置'), [[t('当前终端'), demo.dataset.proxy === 'true' ? t('退出后开启') : t('已关闭')],
          [t('新终端默认启用'), terminalDefault ? t('已开启') : t('已关闭')]], [
          { label: t('取消') },
          { label: terminalDefault ? t('新终端默认关闭') : t('新终端默认开启'), run: () => { terminalDefault = !terminalDefault; } },
        ]);
      } else if (key === 'ports') sheet(t('编辑代理端口'), [[t('混合端口'), '7897'], [t('使用此端口'), t('终端代理、系统代理')]]);
      else if (key === 'desktop') sheet(t('系统代理设置'), [[t('适用范围'), t('跟随当前用户桌面设置的应用')], [t('当前会话'), t('不可用')]]);
      else if (key === 'bypass') sheet(t('绕过规则'), [
        [t('公共规则'), t('终端和系统代理共用')], [t('默认绕过'), 'localhost, 127.0.0.1, ::1'],
        [t('终端代理专用'), t('无 ▸')], [t('系统代理专用'), t('无 ▸')],
      ]);
      else if (key === 'tun') sheet(t('虚拟网卡设置'), t('首次开启需要确认并授权，只影响当前用户的新连接。演示不会更改网络设置。'));
      else demo.dispatchEvent(new CustomEvent('demo-message', { detail: t('此项仅供预览，请在终端中操作。') }));
    });
  }

  return (key: string, current: HTMLElement) => {
    if (key === 'g') {
      sync();
      return true;
    }
    if (key === '/') {
      openOptions(select, pane.querySelector<HTMLElement>('.page-heading > b')!, current);
      return true;
    }
    const tab = tabs.indexOf(current as HTMLButtonElement);
    const left = key === 'ArrowLeft' || key === 'h';
    const right = key === 'ArrowRight' || key === 'l';
    if (tab !== -1 && (left || right)) {
      const next = tabs[(tab + (left ? -1 : 1) + tabs.length) % tabs.length];
      next.focus();
      next.click();
      return true;
    }
    const up = key === 'ArrowUp' || key === 'k';
    const down = key === 'ArrowDown' || key === 'j';
    const card = current.closest('article');
    if (!card || !(up || down || left || right)) return false;
    // Each setting is one row, even when its switch is separately reachable by Tab.
    const column = card.getBoundingClientRect().left;
    const rows = cards.filter(c => {
      const x = c.getBoundingClientRect().left;
      return left ? x < column : right ? x > column : x === column;
    })
      .flatMap(c => [...c.querySelectorAll<HTMLButtonElement>('[data-setting]:enabled, .tool-tabs [aria-pressed=true]')])
      .filter(button => button.offsetWidth);
    if (up || down) {
      const row = current.closest('.setting-pair')?.querySelector('[data-setting]')
        ?? current.closest('.tool-tabs')?.querySelector('[aria-pressed=true]') ?? current;
      const index = rows.indexOf(row as HTMLButtonElement);
      if (index < 0) return false;
      rows[index + (down ? 1 : -1)]?.focus();
    } else {
      const rect = current.getBoundingClientRect();
      let nearest: HTMLElement | undefined;
      let best = Infinity;
      for (const row of rows) {
        const bounds = row.getBoundingClientRect();
        const distance = Math.max(0, bounds.top - rect.bottom, rect.top - bounds.bottom);
        if (distance < best) {
          nearest = row;
          best = distance;
        }
      }
      if (!nearest) return false;
      nearest.focus();
    }
    return true;
  };
}

export function initTools(demo: HTMLElement, sheet: typeof showSheet) {
  const panes = [...demo.querySelectorAll<HTMLElement>('.tool-pane')];
  const handlers = [initRules(demo, panes[0]), initLogs(demo, panes[1]), initSettings(demo, panes[2], sheet)];
  return (page: number, event: KeyboardEvent) => {
    const pane = panes[page - 5];
    const current = event.target as HTMLElement;
    if (!pane || event.isComposing || event.metaKey || event.altKey || event.ctrlKey) return false;
    const input = pane.querySelector('input');
    if (current === input || current instanceof HTMLSelectElement) {
      if (event.key !== 'Escape' && !(current === input && event.key === 'Enter')) return false;
      const target = pane.querySelector<HTMLElement>('.tool-row:not([hidden]) .demo-rule, .demo-log-list, [data-setting="language"]');
      (target ?? pane.querySelector('button'))?.focus();
      return true;
    }
    if (event.key === '/' && input?.offsetWidth) { input.focus(); return true; }
    return handlers[page - 5](event.key, current);
  };
}
