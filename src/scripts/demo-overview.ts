import { glyph, loading, selectArrows, status } from './demo-icons';
import { t } from '../i18n/client';
import { demo, dismissContextMenu, notify, showContextMenu, showSheet, type ContextAction } from './demo-ui';
import type { initProxies } from './demo-proxies';
import { initMemberPicker } from './demo-member-picker';

export function initOverview(sync: () => void, proxies: Pick<ReturnType<typeof initProxies>, 'selection' | 'options' | 'choose'>) {
  const cards = [...demo.querySelectorAll<HTMLElement>('.overview > section')];
  const pane = demo.querySelector<HTMLElement>('[data-pane="1"]')!;
  const probes = pane.querySelector<HTMLElement>('.probes')!;
  const probeNotice = pane.querySelector<HTMLElement>('.probe-notice')!;
  const sites = [...probes.querySelectorAll<HTMLElement>('.ov-pair')].map((row, index) => {
    const button = row.querySelector<HTMLButtonElement>('[data-site]')!;
    return { row, button, label: button.getAttribute('aria-label')!, index, timer: 0 };
  });
  const group = demo.querySelector<HTMLButtonElement>('[data-action="group"]')!;
  const info = pane.querySelector<HTMLElement>('.group-info')!;
  const member = info.querySelector<HTMLButtonElement>('[data-action="member"]')!;
  const picker = initMemberPicker(member, pane.querySelector<HTMLElement>('#route-members')!, proxies);
  const via = info.querySelector<HTMLElement>('[data-route-via]')!;
  const node = info.querySelector<HTMLElement>('[data-node]')!;
  const note = demo.querySelector<HTMLElement>('.route-note')!;
  const core = pane.querySelector<HTMLButtonElement>('[data-action="core"]')!;
  const shell = pane.querySelector<HTMLButtonElement>('[data-action="proxy"]')!;
  const shellState = pane.querySelector<HTMLElement>('[data-proxy-state]')!;
  const tun = pane.querySelector<HTMLButtonElement>('[data-action="tun"]')!;
  const tunState = pane.querySelector<HTMLElement>('#demo-tun-status')!;
  const uptime = demo.querySelector<HTMLElement>('.uptime')!;
  const sidebarUptime = demo.querySelector<HTMLElement>('#demo-uptime')!;
  const modes = [...demo.querySelectorAll<HTMLButtonElement>('button[data-mode]')];
  const measureAll = demo.querySelector<HTMLButtonElement>('[data-action="measure"]')!;
  const seen = demo.querySelector<HTMLElement>('[data-seen]')!;
  const refresh = demo.querySelector<HTMLButtonElement>('[data-action="refresh"]')!;
  let refreshTimer = 0;
  let started = Date.now() - 8374000;
  let selected = '';
  let lastGroup = 'AUTO';
  let siteRoute = '';
  const initialAge = seen.textContent;
  demo.addEventListener('demo-reset', () => {
    selected = siteRoute = '';
    lastGroup = 'AUTO';
    started = Date.now() - 8374000;
    resetRefresh();
    seen.textContent = initialAge;
    sites.forEach(({ row }) => { row.hidden = false; });
    update();
  });

  function timer() {
    if (document.hidden) return;
    const seconds = Math.max(0, Math.floor((Date.now() - started) / 1000));
    const clock = demo.dataset.running === 'false' ? '' :
      [Math.floor(seconds / 3600), Math.floor(seconds / 60) % 60, seconds % 60]
        .map(value => String(value).padStart(2, '0')).join(':');
    uptime.textContent = clock;
    sidebarUptime.textContent = clock ? t('运行时长 ') + clock : '';
  }
  setInterval(timer, 1000);

  function route() {
    const { mode, running } = demo.dataset;
    const stopped = running === 'false';
    info.hidden = stopped || mode === 'direct';
    note.hidden = !info.hidden;
    note.textContent = stopped ? t('所选模式将在下次启动时生效。') : t('所有流量直接连接。');
    picker.close();
    if (info.hidden) return;

    const name = mode === 'global' ? 'GLOBAL' : selected || lastGroup;
    const choice = proxies.selection(name);
    const manual = proxies.options(name).length > 1;
    group.title = mode === 'rule' ? t('查看分组') : '';
    group.disabled = mode !== 'rule';
    group.textContent = name;
    group.setAttribute('aria-label', (group.disabled ? t('代理组 ') : t('查看分组 ')) + name);
    member.hidden = !manual;
    member.dataset.group = name;
    member.setAttribute('aria-label', t('切换成员 ') + (choice.via[0] ?? choice.node));
    node.textContent = choice.node;
    node.title = (choice.via.at(-1) ?? name) === 'AUTO' ? t('自动选择') : '';
    const rest = choice.via.slice(manual ? 1 : 0);
    via.textContent = choice.via.length ? (manual ? ' → ' : '') + rest.map(name => name + ' → ').join('') : '';
    if (manual && !choice.via.length) member.replaceChildren(node);
    else {
      member.textContent = manual ? choice.via[0] : '';
      via.after(node);
    }
    if (!group.disabled) selectArrows(group);
    if (manual) selectArrows(member);
  }

  function update() {
    const stopped = demo.dataset.running === 'false';
    demo.querySelectorAll('.core-label').forEach(el => { status(el, stopped ? '○' : '●', stopped ? t('已停止') : t('运行中')); });
    pane.querySelector<HTMLElement>('[data-core-stopped]')!.hidden = !stopped;
    // This preview stays in the TUI. The prompt hook hasn't applied the request yet.
    const pending = demo.dataset.proxy === 'true';
    shellState.toggleAttribute('data-waiting', pending);
    if (pending) glyph(shellState, '◌', { suffix: t('◌ 退出后开启').slice(1) });
    else shellState.textContent = t('已关闭');
    shell.setAttribute('aria-checked', String(pending));
    const tunOn = demo.dataset.tun === 'true';
    tun.setAttribute('aria-checked', String(tunOn));
    tunState.toggleAttribute('data-waiting', tunOn && stopped);
    if (tunOn && stopped) status(tunState, '◌', t('启动时开启'));
    else tunState.textContent = tunOn ? t('已开启') : t('已关闭');
    for (const button of modes) {
      button.setAttribute('aria-pressed', String(button.dataset.mode === demo.dataset.mode));
      button.disabled = stopped && !pane.contains(button);
    }
    core.title = stopped ? t('启动') : t('停止');
    core.setAttribute('aria-label', core.title);
    glyph(core, core.title, { mark: stopped ? '▶' : '■' });
    refresh.disabled = stopped;
    if (stopped && refreshTimer) resetRefresh();
    updateSites();
    seen.hidden = stopped;
    timer();
    route();
  }

  function toggleCore() {
    const running = demo.dataset.running === 'true';
    demo.dataset.running = String(!running);
    if (!running) started = Date.now();
    sync();
  }
  function toggleProxy() {
    if (demo.dataset.running === 'false' && demo.dataset.proxy !== 'true') {
      showSheet(t('启动内核并开启终端代理？'), t('仅在示例中启动 Mihomo，退出后为当前终端开启代理。'), [
        { label: t('取消') },
        { label: t('启动并开启'), run: () => {
          toggleCore();
          toggleProxy();
        } },
      ]);
      return;
    }
    demo.dataset.proxy = String(demo.dataset.proxy !== 'true');
    update();
    notify(demo.dataset.proxy === 'true' ? t('退出后在当前终端开启代理') : t('已撤销开启请求'));
  }
  demo.addEventListener('toggle-core', toggleCore);
  core.addEventListener('click', toggleCore);
  shell.addEventListener('click', toggleProxy);
  tun.addEventListener('click', () => {
    const enable = demo.dataset.tun !== 'true';
    const title = enable ? t('为当前用户启用虚拟网卡？') : t('关闭当前用户的虚拟网卡？');
    const detail = enable ? t('首次开启需要确认并授权，只影响当前用户的新连接。') : t('关闭后，新连接将恢复原有路由。');
    showSheet(title, detail + t('演示不会更改网络设置。'), [
      { label: t('取消') },
      { label: enable ? t('模拟开启') : t('模拟关闭'), run: () => {
        demo.dataset.tun = String(enable);
        update();
      } },
    ]);
  });
  modes.forEach(button => button.addEventListener('click', () => {
    demo.dataset.mode = button.dataset.mode;
    sync();
  }));
  function openGroupMenu(anchor: HTMLElement | { x: number; y: number }) {
    if (group.disabled) return;
    const actions: ContextAction[] = ['AUTO', 'PROXY', t('办公'), t('负载均衡')].map(name => ({
      label: name,
      checked: name === group.textContent,
      run: () => { selected = name; route(); },
    }));
    showContextMenu(actions, anchor, group);
  }
  group.addEventListener('click', () => {
    if (group.ariaExpanded === 'true') dismissContextMenu();
    else openGroupMenu(group);
  });
  group.addEventListener('contextmenu', event => {
    event.preventDefault();
    openGroupMenu({ x: event.clientX, y: event.clientY });
  });
  member.addEventListener('contextmenu', event => {
    event.preventDefault();
    member.click();
  });
  demo.addEventListener('proxy-change', event => {
    const name = (event as CustomEvent<string>).detail;
    if (name === t('办公') || name === 'PROXY') lastGroup = name;
    updateSites(true);
    route();
  });

  function finishBatch() {
    if (measureAll.hasAttribute('aria-busy') && sites.every(site => !site.timer)) {
      measureAll.removeAttribute('aria-busy');
      glyph(measureAll, '⚡︎');
    }
  }

  function updateSites(nodeChanged = false) {
    const stopped = demo.dataset.running === 'false';
    const current = [demo.dataset.profile, demo.dataset.mode].join('/');
    const clear = stopped || nodeChanged || current !== siteRoute;
    siteRoute = current;
    const count = sites.filter(site => !site.row.hidden).length;
    const empty = count === 0;
    probes.dataset.count = String(count);
    probes.hidden = empty;
    probeNotice.hidden = !stopped && !empty;
    probeNotice.textContent = empty ? t('尚未添加站点') : t('启动内核后可测试站点');
    measureAll.disabled = empty || stopped;
    for (const site of sites) {
      const { row, button } = site;
      button.disabled = stopped;
      if (clear || row.hidden) {
        window.clearTimeout(site.timer);
        site.timer = 0;
        glyph(button, '⚡︎');
        button.className = '';
        button.removeAttribute('aria-busy');
        button.setAttribute('aria-label', site.label);
      }
    }
    finishBatch();
  }

  function measure(site: typeof sites[number]) {
    const { row, button, index } = site;
    if (button.disabled || row.hidden || site.timer) return;
    loading(button);
    button.className = '';
    button.setAttribute('aria-busy', 'true');
    button.setAttribute('aria-label', site.label);
    site.timer = window.setTimeout(() => {
      site.timer = 0;
      const delay = Number(button.dataset.delay) + Math.floor(Math.random() * 12);
      button.textContent = delay + ' ms';
      button.className = delay < 500 ? 'fast' : 'slow';
      button.setAttribute('aria-label', site.label + '，' + button.textContent);
      button.removeAttribute('aria-busy');
      finishBatch();
    }, 350 + 120 * index);
  }
  sites.forEach(site => {
    site.button.addEventListener('click', () => measure(site));
    site.row.addEventListener('contextmenu', event => {
      event.preventDefault();
      const name = site.button.dataset.site!;
      showContextMenu([
        {
          label: t('编辑'),
          run: () => showSheet(t('编辑测试站点'), [
            [t('名称'), name], [t('测试延迟'), site.button.dataset.delay + ' ms'],
          ], [{ label: t('返回') }]),
        },
        {
          label: t('移除'),
          danger: true,
          run: () => {
            site.row.hidden = true;
            updateSites();
            notify(t('站点已移除'));
          },
        },
      ], { x: event.clientX, y: event.clientY }, site.button);
    });
  });
  measureAll.addEventListener('click', () => {
    if (measureAll.hasAttribute('aria-busy')) return;
    measureAll.setAttribute('aria-busy', 'true');
    loading(measureAll);
    sites.forEach(measure);
  });
  demo.querySelector('[data-action="targets"]')!.addEventListener('click', () => {
    showSheet(t('管理测试站点'), t('选择要显示或隐藏的示例站点。'), [
      { label: t('返回') }, ...sites.map(({ row, button }) => ({
        label: (row.hidden ? '○ ' : '✓ ') + button.dataset.site,
        run: () => {
          row.hidden = !row.hidden;
          updateSites();
        },
      })),
    ]);
  });
  function resetRefresh() {
    window.clearTimeout(refreshTimer);
    refreshTimer = 0;
    glyph(refresh, '↻');
    refresh.removeAttribute('aria-busy');
  }
  refresh.addEventListener('click', () => {
    if (refreshTimer) return;
    refresh.setAttribute('aria-busy', 'true');
    loading(refresh);
    refreshTimer = window.setTimeout(() => {
      resetRefresh();
      seen.textContent = t('刚刚');
    }, 420);
  });

  function key(event: KeyboardEvent) {
    const target = document.activeElement as HTMLElement;
    const card = target.closest<HTMLElement>('.overview > section');
    if (!card) return false;
    const k = event.key;
    const i = cards.indexOf(card);
    const inside = card !== target;
    if (k === 'm' || k === 'ContextMenu' || (k === 'F10' && event.shiftKey)) {
      if (target === group || target === member || target.matches('[data-site]')) {
        const bounds = target.getBoundingClientRect();
        target.dispatchEvent(new MouseEvent('contextmenu', {
          bubbles: true, cancelable: true, clientX: bounds.right, clientY: bounds.top,
        }));
        return true;
      }
    }
    const controls = [...card.querySelectorAll<HTMLButtonElement>('button:enabled')].filter(button => button.offsetWidth);
    if ((target === group || target === member) && (k === 'ArrowUp' || k === 'ArrowDown')) target.click();
    else if (k === 'Escape' && inside) card.focus();
    else if ((k === 'Enter' || k === ' ') && !inside) controls[0]?.focus();
    else if (k === 'End' && !inside) cards.at(-1)?.focus();
    else if (k === 'Home' && !inside) cards[0].focus();
    else if (k === 'ArrowDown' || k === 'j') cards[i + 1]?.focus();
    else if (k === 'ArrowUp' || k === 'k') cards[i - 1]?.focus();
    else if ((k === 'ArrowRight' || k === 'l') && !inside) controls[0]?.focus();
    else if (inside && ['ArrowLeft', 'ArrowRight', 'h', 'l'].includes(k)) {
      const direction = k === 'ArrowLeft' || k === 'h' ? -1 : 1;
      const next = controls[controls.indexOf(target as HTMLButtonElement) + direction];
      (next ?? card).focus();
    } else return false;
    return true;
  }
  function showSelection(name = '') {
    if (name === 'PROXY' || name === t('办公')) lastGroup = name;
    selected = name && name !== lastGroup && name !== 'AUTO' ? name : '';
    route();
  }
  return { update, key, showSelection, focus: () => cards[0].focus({ preventScroll: true }), group: () => info.hidden ? '' : group.textContent! };
}
