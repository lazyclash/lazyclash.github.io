import { initOverrides } from './demo-overrides';
import { glyph, loading } from './demo-icons';
import { lang, t } from '../i18n/client';
import { demo, notify, showContextMenu, showConnectionDetails, showSheet, type ContextAction } from './demo-ui';
import { searchPattern } from './demo-tools';

export function initSubscriptions(onChange: () => void, updateHints: () => void) {
  const pane = demo.querySelector<HTMLElement>('[data-pane="3"]')!;
  const cards = [...pane.querySelectorAll<HTMLButtonElement>('[data-sub]')];
  const active = () => cards[Number(demo.dataset.profile)];
  const overrides = initOverrides(active, sync);
  let hovered: HTMLButtonElement | null = null;
  const refreshActive = demo.querySelector<HTMLButtonElement>('[data-refresh-profile]')!;
  const refreshAll = pane.querySelector<HTMLButtonElement>('[data-update-all]')!;
  const pending = new Set<HTMLButtonElement>();
  let refreshTimer = 0;

  function showRefresh(button: HTMLButtonElement, busy: boolean) {
    if (busy === button.hasAttribute('aria-busy')) return;
    if (busy) {
      button.setAttribute('aria-busy', 'true');
      loading(button);
    } else {
      button.removeAttribute('aria-busy');
      glyph(button, '↻');
    }
  }

  function sync() {
    const sub = active();
    demo.toggleAttribute('data-direct-rule', sub.hasAttribute('data-direct'));
    showRefresh(refreshActive, pending.has(sub));
    showRefresh(refreshAll, pending.size === cards.length);
    for (const card of cards) {
      card.setAttribute('aria-pressed', String(card === sub));
      showRefresh(card.parentElement!.querySelector<HTMLButtonElement>('.sub-actions button')!, pending.has(card));
    }
    for (const [from, to] of [['[data-title]', '[data-subtitle]'], ['[data-title]', '[data-inline-name]'],
      ['.host', '[data-source]'],
      ['[data-updated]', '[data-age]'], ['[data-used]', '[data-usage]'], ['[data-date]', '[data-expires]']]) {
      demo.querySelector(to)!.textContent = sub.querySelector(from)!.textContent;
    }
    demo.querySelector<HTMLProgressElement>('.quota progress')!.value = sub.querySelector('progress')!.value;
  }
  function choose(card: HTMLButtonElement) {
    if (card === active()) return;
    demo.dataset.profile = card.dataset.sub;
    sync();
    onChange();
    notify(t('已选用 ') + card.getAttribute('aria-label'));
  }
  function update(...targets: HTMLButtonElement[]) {
    for (const card of targets) pending.add(card);
    sync();
    if (refreshTimer) return;
    refreshTimer = window.setTimeout(() => {
      refreshTimer = 0;
      for (const card of pending) card.querySelector('[data-updated]')!.textContent = t('刚刚');
      pending.clear();
      sync();
      notify(t('示例订阅已更新'));
    }, 420);
  }
  function settings(card: HTMLButtonElement) {
    showSheet(t('订阅设置'), [
      [t('名称'), card.getAttribute('aria-label')!], [t('描述'), t('示例订阅')],
      [t('订阅地址'), t('已隐藏')], ['User-Agent', t('使用默认值')],
      [t('使用代理更新'), t('已关闭')], [t('上次更新'), card.querySelector('[data-updated]')!.textContent!],
    ]);
  }
  function menu(card: HTMLButtonElement, anchor: HTMLElement | { x: number; y: number } = card) {
    const title = card.getAttribute('aria-label')!;
    const actions: ContextAction[] = [];
    if (card !== active()) actions.push({ label: t('选用'), icon: '✓', run: () => choose(card) });
    actions.push(
      { label: t('编辑'), icon: '▤', run: () => overrides.source(card) },
      { label: t('外部编辑'), icon: '⍈', run: () => notify(t('此项仅供预览，请在终端中操作。')) },
      { label: t('覆写'), icon: '≋', run: () => overrides.open(card) },
      { label: t('更新'), icon: '↻', run: () => update(card) },
      { label: t('设置'), icon: '⚙︎', run: () => settings(card) },
      {
        label: t('删除…'), icon: '×',
        danger: true,
        run: () => showSheet(t('删除…'), title + '\n' + t('此项仅供预览，请在终端中操作。'), [{ label: t('取消') }]),
      },
    );
    showContextMenu(actions, anchor, card);
  }
  const sample = () => showSheet(t('导入订阅'), t('点击卡片切换示例订阅，也可以按 m 或点击 ⋯，再选择「选用」。按 Enter 打开订阅设置。\n请在本机终端中导入自己的订阅。'));
  const actions = new Map<HTMLElement, string>();
  function bind(button: HTMLButtonElement, label: string, run: (event: MouseEvent) => void) {
    actions.set(button, label);
    button.addEventListener('click', run);
  }
  pane.querySelectorAll<HTMLButtonElement>('.sub-bar button').forEach(b => bind(b, t('导入说明'), sample));
  bind(pane.querySelector('[data-summary]')!, t('运行时订阅'), overrides.runtime);
  bind(pane.querySelector('[data-global-override]')!, t('全局覆写'), () => overrides.open());
  bind(refreshAll, t('更新全部'), () => update(...cards));
  refreshActive.addEventListener('click', () => update(active()));
  for (const card of cards) {
    const [refresh, more] = card.parentElement!.querySelectorAll<HTMLButtonElement>('.sub-actions button');
    // Keyboard and assistive activations have no pointer click count.
    bind(card, t('设置'), event => event.detail ? choose(card) : settings(card));
    card.parentElement!.addEventListener('contextmenu', event => {
      event.preventDefault();
      menu(card, { x: event.clientX, y: event.clientY });
    });
    card.addEventListener('pointerenter', event => {
      if (event.pointerType !== 'mouse') return;
      hovered = card;
      updateHints();
    });
    card.addEventListener('pointerleave', event => {
      if (event.pointerType !== 'mouse') return;
      hovered = null;
      updateHints();
    });
    bind(refresh, t('更新'), () => update(card));
    bind(more, t('菜单'), () => menu(card, more));
  }
  const ages = cards.map(card => card.querySelector('[data-updated]')!.textContent);
  demo.addEventListener('demo-reset', () => {
    window.clearTimeout(refreshTimer);
    refreshTimer = 0;
    pending.clear();
    hovered = null;
    delete demo.dataset.dnsOverride;
    cards.forEach((card, index) => {
      delete card.dataset.direct;
      card.querySelector('[data-updated]')!.textContent = ages[index];
    });
    sync();
  });
  sync();

  function key(event: KeyboardEvent) {
    const element = document.activeElement as HTMLElement;
    const card = element.closest('.sub-card')?.querySelector<HTMLButtonElement>('[data-sub]') ?? active();
    if (event.key === 'm' || event.key === 'ContextMenu' || (event.key === 'F10' && event.shiftKey)) {
      if (!element.closest('.sub-card')) return false;
      menu(card);
    }
    else if (event.key === 'a') sample();
    else if (element.matches('[data-sub]') && ['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'k', 'h', 'j', 'l', 'Home', 'End'].includes(event.key)) {
      const columns = cards.filter(c => c.getBoundingClientRect().top === cards[0].getBoundingClientRect().top).length;
      const index = cards.indexOf(card);
      const step = ['ArrowLeft', 'h'].includes(event.key) ? (index % columns ? -1 : 0)
        : ['ArrowRight', 'l'].includes(event.key) ? ((index + 1) % columns ? 1 : 0)
        : ['ArrowUp', 'k'].includes(event.key) ? -columns : columns;
      const next = event.key === 'Home' ? 0 : event.key === 'End' ? cards.length - 1 : index + step;
      cards[next]?.focus();
    }
    else return false;
    return true;
  }
  function hints(control: HTMLElement) {
    if (pane.dataset.import === 'busy') return [t('Esc 取消导入')];
    if (pane.dataset.import && pane.dataset.import !== 'saved') return [t('Esc 结束输入'), t('Tab 控件')];
    const action = actions.get(control);
    const items = [t('↑↓←→ 选择'), t('Esc 返回'), t('Tab 操作')];
    if (action) items.unshift('Enter ' + action);
    if (control.closest('.sub-card') && action !== t('菜单')) items.push(t('m 菜单'));
    if (hovered && hovered !== active()) items.unshift(t('单击 选用'));
    return items;
  }
  return { focus: () => active().focus({ preventScroll: true }), key, hints, sync };
}

export function initConnections() {
  const pane = demo.querySelector<HTMLElement>('[data-pane="4"]')!;
  const input = pane.querySelector('input')!;
  const options = [...pane.querySelectorAll<HTMLButtonElement>('.tool-search [aria-pressed]')];
  const empty = pane.querySelector<HTMLElement>('.tool-empty')!;
  const rows = [...pane.querySelectorAll<HTMLButtonElement>('.conn-entry')];
  const columns = [...pane.querySelectorAll<HTMLButtonElement>('[data-sort]')];
  const labels = columns.map(column => column.textContent!);
  const opened = pane.querySelector<HTMLButtonElement>('[data-opened]')!;
  const closed = pane.querySelector<HTMLButtonElement>('[data-closed]')!;
  const pause = pane.querySelector<HTMLButtonElement>('[data-freeze]')!;
  const closeAll = pane.querySelector<HTMLButtonElement>('[data-end-all]')!;
  const finished = new Set<HTMLButtonElement>();
  let history = false;
  let frozen = false;
  let seconds = 1;
  let sortBy = -1;
  let descending = false;
  const visible = () => rows.filter(row => !row.hidden).sort((a, b) => Number(a.style.order) - Number(b.style.order));
  let selected = rows[0];
  rows.forEach(row => row.addEventListener('focus', () => { selected = row; }));
  const focus = () => (selected && !selected.hidden ? selected : visible()[0] ?? (history ? closed : opened)).focus();

  function tick() {
    rows.forEach((row, i) => {
      if (finished.has(row)) return;
      row.querySelector('[data-elapsed]')!.textContent = (i + 1 + Math.floor(seconds / 60)) + 'm' + String(seconds % 60).padStart(2, '0') + 's';
    });
    pane.querySelector('[data-rx]')!.textContent = demo.querySelector('#total-down')!.textContent;
    pane.querySelector('[data-tx]')!.textContent = demo.querySelector('#total-up')!.textContent;
  }
  setInterval(() => {
    if (pane.hidden || document.hidden || frozen || demo.dataset.running === 'false') return;
    seconds++;
    tick();
  }, 1000);

  function sync() {
    const { mode, running, node, auto, global } = demo.dataset;
    const stopped = running === 'false';
    if (stopped) frozen = false;
    const count = stopped ? 0 : rows.length - finished.size;
    demo.dataset.count = String(count);
    opened.textContent = t('活动中 ') + count;
    closed.textContent = t('已关闭 ') + finished.size;
    opened.setAttribute('aria-pressed', String(!history));
    closed.setAttribute('aria-pressed', String(history));
    pause.disabled = stopped || history;
    closeAll.disabled = !count || history;
    pause.textContent = frozen ? t('恢复') : t('暂停');
    const [sensitive, word, regex] = options.map(option => option.getAttribute('aria-pressed') === 'true');
    const query = input.value.trim();
    const pattern = searchPattern(query, sensitive, word, regex);
    input.setAttribute('aria-invalid', String(!pattern));
    for (const row of rows) {
      const info = row.dataset;
      if (!frozen && !finished.has(row)) {
        const group = mode === 'global' ? 'GLOBAL' : mode === 'direct' ? 'DIRECT' : info.chain;
        const selected = group === 'GLOBAL' ? global : group === 'AUTO' ? auto : node;
        row.querySelector('[data-via]')!.textContent = group === 'DIRECT' ? group : group + ' → ' + selected;
        info.matched = mode === 'direct' ? t('直连模式') : mode === 'global' ? t('全局模式') : info.rule;
      }
      const [host, port] = row.getAttribute('aria-label')!.split(':');
      const [rule, payload] = info.matched!.split(/[()]/);
      const fields = [host, port, '127.0.0.1', info.sourcePort, info.ip, row.children[1].textContent,
        'HTTP', info.process, rule, payload ?? '', info.matched, ...row.children[2].textContent!.split(' → ')];
      row.hidden = (!history && stopped) || finished.has(row) !== history || !fields.some(field => pattern?.test(field!));
    }
    const size = visible().length;
    pane.querySelector('[data-count-label]')!.textContent = query ? size + ' / ' + (history ? finished.size : count) : '';
    empty.hidden = size > 0;
    empty.textContent = !pattern ? t('正则表达式无效') : stopped && !history ? t('启动内核后显示连接') :
      query ? t('未找到匹配的连接') : history ? t('暂无已关闭的连接') : t('暂无活动连接');
    if (!frozen) tick();
  }

  function sort(index: number, reverse = false) {
    // A third click on a column restores the original order.
    if (index === sortBy && !reverse && descending !== (index >= 3)) index = -1;
    descending = index === sortBy ? !descending : index >= 3;
    sortBy = index;
    const value = (row: HTMLButtonElement) => row.children[index].textContent!;
    const compare = (a: HTMLButtonElement, b: HTMLButtonElement) => {
      if (index === 3 || index === 4) {
        const speed = (row: HTMLButtonElement) => parseFloat(value(row)) * (value(row).includes('KiB') ? 1024 : 1);
        return speed(a) - speed(b);
      }
      return value(a).localeCompare(value(b), 'zh', { numeric: true });
    };
    if (index === -1) rows.forEach(row => row.style.removeProperty('order'));
    else [...rows].sort((a, b) => descending ? compare(b, a) : compare(a, b))
      .forEach((row, i) => { row.style.order = String(i); });
    columns.forEach((column, i) => {
      column.setAttribute('aria-pressed', String(index === i));
      if (index === i) glyph(column, descending ? '▼' : '▲', { prefix: labels[i] + ' ' });
      else column.textContent = labels[i];
    });
  }
  function close(entries: HTMLButtonElement[]) {
    entries.forEach(entry => finished.add(entry));
    frozen = false;
    sync();
    focus();
  }

  function confirmCloseAll() {
    const entries = rows.filter(row => !finished.has(row));
    if (!entries.length) return;
    showSheet(t('关闭全部连接'), t('即将关闭 ') + entries.length + t(' 条示例连接。'), [
      { label: t('取消') },
      { label: t('确认关闭'), danger: true, run: () => close(entries) },
    ]);
  }
  function detail(row: HTMLButtonElement) {
    // Reviewing from the toolbar returns to the selected connection too.
    row.focus({ preventScroll: true });
    const [target, protocol, via, down, up, duration] = [...row.children].map(el => el.textContent!);
    showConnectionDetails([
      [t('目标'), target], [t('状态'), history ? (lang === 'en' ? 'Closed' : t('已关闭')) : frozen ? t('暂停 · 活动中') : t('实时 · 活动中')],
      [t('代理链'), via, true], [t('规则'), row.dataset.matched!, true], [t('网络 / 入站'), protocol.toLowerCase() + ' / HTTP'],
      [t('进程'), row.dataset.process!], [t('来源'), '127.0.0.1:' + row.dataset.sourcePort], [t('解析 IP'), row.dataset.ip!],
      [t('↓ 速度'), down], [t('↑ 速度'), up], [t('时长'), duration],
    ], [{ label: t('返回') }, ...(history ? [] : [{ label: t('关闭连接'), danger: true, run: () => close([row]) }])]);
  }
  for (const option of options) option.addEventListener('click', () => {
    option.setAttribute('aria-pressed', String(option.getAttribute('aria-pressed') !== 'true'));
    sync();
  });
  columns.forEach((column, i) => column.addEventListener('click', () => sort(i)));
  rows.forEach(row => row.addEventListener('click', () => detail(row)));
  input.addEventListener('input', sync);
  pause.addEventListener('click', () => { frozen = !frozen; sync(); });
  opened.addEventListener('click', () => { history = false; sync(); opened.focus(); });
  closed.addEventListener('click', () => { history = true; sync(); closed.focus(); });
  closeAll.addEventListener('click', confirmCloseAll);
  sync();

  function key(event: KeyboardEvent) {
    const k = event.key;
    if (document.activeElement === input) {
      if (k !== 'Escape' && k !== 'Enter' && k !== 'ArrowDown') return false;
      focus();
      return true;
    }
    const items = visible();
    const pos = Math.max(0, items.indexOf(selected));
    if (k === '/') input.focus();
    else if (k === 'v') (history ? opened : closed).click();
    else if (k === 'p') pause.click();
    else if (k === 'x' && !history && items[pos]) detail(items[pos]);
    else if (k === 's') sort((sortBy + 1) % columns.length);
    else if (k === 'S' && sortBy >= 0) sort(sortBy, true);
    else if (['ArrowDown', 'j', 'ArrowUp', 'k', 'Home', 'End', 'PageDown', 'PageUp'].includes(k)) {
      const height = items[0]?.offsetHeight || 1;
      const step = Math.max(1, Math.floor(pane.closest('.screen')!.clientHeight / height));
      const delta = k === 'Home' ? -items.length : k === 'End' ? items.length
        : k === 'PageDown' ? step : k === 'PageUp' ? -step : k === 'j' || k === 'ArrowDown' ? 1 : -1;
      items[Math.min(items.length - 1, Math.max(0, pos + delta))]?.focus();
    }
    else return false;
    return true;
  }
  function hints(control: HTMLElement) {
    const hasRows = visible().length > 0;
    const items = [t('/ 搜索')];
    if (control.matches('.conn-entry')) items.unshift(t('Enter 详情'));
    if (hasRows) items.push(t('↑↓ 选择'));
    items.push(t('Esc 导航'), t('Tab 控件'), history ? t('v 活动中') : t('v 已关闭'));
    if (hasRows) items.push(t('s 排序'));
    if (!pause.disabled) items.push(frozen ? t('p 恢复') : t('p 暂停'));
    if (!history && hasRows) items.push(t('x 核对目标'));
    return items;
  }
  // A guided tour starts from the live, unfiltered list with every sample connection.
  function reset() {
    selected = rows[0];
    history = frozen = false;
    sort(-1);
    seconds = 1;
    finished.clear();
    input.value = '';
    options.forEach(option => option.setAttribute('aria-pressed', 'false'));
    sync();
  }
  return { focus, key, sync, reset, hints };
}
