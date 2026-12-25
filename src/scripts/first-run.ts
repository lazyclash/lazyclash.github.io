import { t } from '../i18n/client';
import { clearMessage, demo, dismissContextMenu, dismissSheet, notify, showInstall, terminal } from './demo-ui';
import { glyph } from './demo-icons';
import { installForm } from './install-form';

interface Player {
  wait(ms: number): Promise<void>;
  press(key: string): void;
  pause(): void;
  advance(paused: boolean): void;
  exit(): void;
}

const geoFrames = [
  [50, 25, 0, 0], [100, 50, 0, 0], [100, 100, 50, 50], [100, 100, 80, 100], [100, 100, 100, 100],
];
const geoDuration = 1800;
export const installDuration = 1200 + 1200 + 3 * 350 + geoDuration;

// Playback and manual steps use the same clock. Canceling a transfer wakes
// its current frame, while leaving the tour aborts every remaining wait.
export function firstRun(player: Player, quiet: MediaQueryList) {
  const { wait, press } = player;
  const setup = terminal.querySelector<HTMLElement>('.setup-screen')!;
  const find = <T extends HTMLElement = HTMLElement>(selector: string) => setup.querySelector<T>(selector)!;
  const title = find('#demo-setup-title');
  const parts = [...setup.querySelectorAll<HTMLElement>('[data-during]')];
  const action = (name: string) => find<HTMLButtonElement>('[data-setup="' + name + '"]');
  const currentVersion = terminal.querySelector<HTMLElement>('[data-core-version]')!;
  const stable = currentVersion.textContent!;
  const form = installForm(setup, stable);
  function setVersion(version: string) {
    currentVersion.textContent = version;
    glyph(terminal.querySelector('[data-setting=version] .setting-value')!, '❯', { prefix: 'Mihomo ' + version + ' ' });
  }
  demo.addEventListener('demo-reset', () => setVersion(stable));
  const progress = find<HTMLProgressElement>('.transfer progress');
  const details = action('details');
  const rows = [...setup.querySelectorAll<HTMLElement>('[data-file-size]')];
  const profiles = terminal.querySelector<HTMLElement>('[data-pane="3"]')!;
  const field = profiles.querySelector<HTMLElement>('[data-sub-input]')!;
  const placeholder = field.textContent!;
  const selected = () => profiles.querySelector<HTMLButtonElement>('[data-sub][aria-pressed=true]')!;
  let canceled = false;

  function stage(name: 'checking' | 'source' | 'download' | 'verify' | 'geo' | 'result', heading: string) {
    setup.dataset.stage = name;
    title.textContent = heading;
    for (const part of parts) part.hidden = !part.dataset.during!.split(' ').includes(name);
    find('.setup-body').scrollTop = 0;
  }

  function begin() {
    press('1');
    canceled = false;
    stage('checking', '');
    form.reset();
    showInstall();
  }

  function showFiles(expanded: boolean) {
    details.ariaExpanded = String(expanded);
    find('#setup-files').hidden = !expanded;
    find('[data-next-step]').hidden = expanded;
    form.hints();
  }

  function geoFrame(values: number[], tr: typeof t) {
    const downloaded = values.filter(value => value === 100).length;
    title.textContent = downloaded === rows.length ? tr('正在准备 GeoData') : tr('正在下载 GeoData');
    find('[data-downloaded]').textContent = tr('已下载 %s/4', downloaded);
    rows.forEach((row, i) => {
      const value = values[i];
      const size = Number(row.dataset.fileSize);
      row.querySelector('progress')!.value = value;
      const state = row.querySelector<HTMLElement>('[data-file-state]')!;
      glyph(state, value === 100 ? '✓' : value ? value + '%' : tr('等待中'));
      row.querySelector('[data-file-bytes]')!.textContent = !value ? '' :
        (value < 100 ? (value * size / 100).toFixed(1) + ' / ' : '') + size.toFixed(1) + ' MiB';
      row.querySelector('[data-file-rate]')!.textContent = value && value < 100 ? '5.0 MB/s' : '';
    });
  }

  async function transfer() {
    const { local, version, route, t: tr } = form.selection();
    const elapsed = find('[data-elapsed]');
    const percent = find('[data-percent]');
    const size = find('[data-size]');
    for (const el of setup.querySelectorAll('[data-version]')) el.textContent = version;
    find('[data-method]').textContent = route;
    stage(local ? 'verify' : 'download', local ? tr('正在复制内核') : tr('正在下载 Mihomo'));
    setup.focus({ preventScroll: true });
    elapsed.textContent = tr('已用时 %s', '0:01');
    size.parentElement!.hidden = local;
    if (!local) {
      const frames = quiet.matches ? [60] : [10, 35, 60, 85];
      for (const value of frames) {
        progress.value = value;
        percent.textContent = value + '%';
        size.textContent = (value / 5).toFixed(1) + ' / 20.0 MiB';
        if (value >= 60) elapsed.textContent = tr('已用时 %s', '0:02');
        await wait(1200 / frames.length);
        if (canceled) return;
      }
    }
    progress.value = 100;
    percent.textContent = local ? '' : tr('已下载');
    size.textContent = '20.0 MiB';
    find('.integrity').hidden = local;
    for (const heading of [local ? tr('正在复制内核') : tr('正在解压并检查压缩包'), tr('正在检查可执行文件'), tr('正在安装 Mihomo')]) {
      stage('verify', heading);
      await wait(350);
      if (canceled) return;
    }
    if (!local) {
      stage('geo', tr('正在下载 GeoData'));
      const frames = quiet.matches ? [geoFrames[2]] : geoFrames;
      for (const [index, values] of frames.entries()) {
        geoFrame(values, tr);
        elapsed.textContent = tr('已用时 %s', index < 3 ? '0:03' : '0:04');
        await wait(geoDuration / frames.length);
        if (canceled) break;
      }
    }
    // Downloaded files are only ready once the whole set has been published.
    setVersion(version);
    form.clearDrafts();
    stage('result', tr('安装完成'));
    find('[data-archive]').textContent = local ? '' : '20.0 MiB';
    find('[data-total-time]').textContent = elapsed.textContent;
    details.hidden = canceled || local;
    for (const el of setup.querySelectorAll<HTMLElement>('[data-incomplete], [data-canceled]')) el.hidden = !canceled;
    for (const el of setup.querySelectorAll<HTMLElement>('[data-complete]')) el.hidden = canceled;
    showFiles(canceled);
    action('start').focus({ preventScroll: true });
  }

  async function install() {
    do {
      stage('source', form.selection().t('安装 Mihomo 内核'));
      form.ready(canceled);
      canceled = false;
      await wait(1200);
      await transfer();
    } while (setup.dataset.stage !== 'result');
  }

  function canResume() {
    if (setup.hidden || setup.dataset.stage !== 'source') return true;
    dismissContextMenu();
    const invalid = form.invalidField();
    invalid?.focus();
    return !invalid;
  }

  function activate(name: string) {
    switch (name) {
      case 'language': form.toggleLanguage(); break;
      case 'hints': demo.dispatchEvent(new Event('toggle-hints')); break;
      case 'quit':
        player.exit();
        terminal.querySelector<HTMLButtonElement>('[data-action=quit]')!.click();
        break;
      case 'source': case 'method':
        player.pause();
        form.choose(name);
        break;
      case 'details':
        player.pause();
        showFiles(details.ariaExpanded !== 'true');
        break;
      case 'download': case 'import': player.advance(false); break;
      case 'cancel':
        canceled = true;
        player.advance(true);
        break;
      case 'start':
        player.exit();
        terminal.querySelector<HTMLButtonElement>('[data-action=core]')!.click();
        break;
    }
  }
  // Footer shortcuts must not steal the selected field or its editing position.
  find('.setup-hints').addEventListener('mousedown', event => event.preventDefault());
  setup.addEventListener('click', event => {
    const name = (event.target as Element).closest<HTMLElement>('[data-setup]')?.dataset.setup;
    if (name) activate(name);
  });
  setup.addEventListener('keydown', event => {
    const target = event.target as HTMLElement;
    const { key } = event;
    if (event.isComposing || event.metaKey || event.altKey) return;
    const source = setup.dataset.stage === 'checking' || setup.dataset.stage === 'source';
    const busy = !source && setup.dataset.stage !== 'result';
    if (event.ctrlKey) {
      if (key === 't') {
        event.preventDefault();
        if (!busy && !event.repeat) activate('hints');
      }
      return;
    }
    if (key === 'Escape') {
      event.preventDefault();
      if (busy) activate('cancel');
      else player.exit();
      return;
    }
    if (key === 'Tab') {
      event.preventDefault();
      player.pause();
      const controls = [...setup.querySelectorAll<HTMLElement>('.setup-main :is(button:enabled, input)')]
        .filter(el => el.getClientRects().length);
      const index = controls.indexOf(target);
      const step = event.shiftKey ? -1 : 1;
      controls[index < 0 ? (event.shiftKey ? controls.length - 1 : 0)
        : (index + step + controls.length) % controls.length]?.focus();
      return;
    }
    if (target instanceof HTMLInputElement) {
      if (key === 'Enter') {
        event.preventDefault();
        const invalid = form.invalidField();
        if (invalid) invalid.focus();
        else if (target.dataset.setup === 'address') action('download').focus();
        else action('download').click();
      }
      return;
    }
    if (source && key.toLowerCase() === 'l') {
      event.preventDefault();
      if (!event.repeat) activate('language');
    } else if (!busy && key === 'q') activate('quit');
    else if (key === 'ArrowLeft' || key === 'ArrowRight') {
      event.preventDefault();
      if (target === action('start') || target === action('import')) {
        player.pause();
        action(key === 'ArrowLeft' ? 'import' : 'start').focus();
      }
    } else if (key === 'Enter' || key === ' ') {
      if (target === setup || event.repeat) event.preventDefault();
    }
  });

  function chooseImport() {
    const button = action('import');
    button.focus({ preventScroll: true });
    return button;
  }

  async function paste() {
    dismissSheet();
    press('3');
    profiles.dataset.import = 'empty';
    notify('✓ ' + t('Mihomo 已安装并通过校验'));
    field.parentElement!.focus({ preventScroll: true });
    await wait(550);
    profiles.dataset.import = 'filled';
    field.textContent = 'https://' + selected().querySelector('.host')!.textContent;
  }

  async function save() {
    profiles.dataset.import = 'busy';
    profiles.querySelector<HTMLButtonElement>('.sub-bar button:nth-child(2)')!.focus({ preventScroll: true });
    await wait(650);
    field.textContent = placeholder;
    profiles.dataset.import = 'saved';
    const card = selected();
    card.querySelector('[data-updated]')!.textContent = t('刚刚');
    terminal.querySelector('[data-age]')!.textContent = t('刚刚');
    card.focus({ preventScroll: true });
    notify('✓ ' + t('已导入「%s」', card.getAttribute('aria-label')!));
  }

  function close() {
    dismissContextMenu(false);
    form.clearDrafts();
    dismissSheet();
    if (!profiles.hasAttribute('data-import')) return;
    field.textContent = placeholder;
    delete profiles.dataset.import;
    clearMessage();
  }
  return { begin, install, canResume, chooseImport, paste, save, close };
}
