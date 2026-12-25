import { lang } from '../i18n/client';
import { demoText } from '../i18n/demo';
import { selectArrows } from './demo-icons';
import { showContextMenu } from './demo-ui';

type Source = 'stable' | 'specific' | 'local';
type Method = 'direct' | 'mirror' | 'proxy';

// These drafts exist only while the form is open. No filesystem or network access.
export function installForm(setup: HTMLElement, stable: string) {
  const find = <T extends HTMLElement = HTMLElement>(selector: string) => setup.querySelector<T>(selector)!;
  const button = (name: string) => find<HTMLButtonElement>('[data-setup="' + name + '"]');
  const input = (name: string) => find<HTMLInputElement>('input[data-setup="' + name + '"]');
  const tag = input('specific'), path = input('local'), address = input('address');
  const install = button('download');
  const language = button('language');
  const hint = find('[data-result-hint]');
  const details = button('details');
  const fields = [tag, path, address];
  let source: Source = 'stable';
  let method: Method = 'direct';
  let t = demoText(lang);
  let canceled = false;

  for (const choice of [button('source'), button('method')]) selectArrows(choice);
  const sources = () => ({
    stable: setup.dataset.stage === 'checking' ? t('正在查询版本…') : t('稳定版 · %s', stable),
    specific: t('指定版本'), local: t('本地内核'),
  });
  const methods = () => ({ direct: t('直连'), mirror: t('GitHub 加速'), proxy: t('指定代理') });
  const editing = () => fields.includes(document.activeElement as HTMLInputElement);
  function hints() {
    const active = document.activeElement;
    language.textContent = t('L English').slice(editing() ? 2 : 0);
    if (setup.dataset.stage === 'result') {
      const text = active === details ? (details.ariaExpanded === 'true' ? t('收起详情') : t('展开详情'))
        : active === button('import') ? t('导入订阅') : t('启动内核');
      hint.textContent = t('Enter %s · Tab 控件 · Esc 返回概览', text);
    } else {
      hint.textContent = active === install ? t('Enter 安装 · Esc 导航 · Tab 选项')
        : setup.dataset.stage === 'checking' ? t('Esc 返回 · Tab 控件') : t('Tab 控件 · Enter 操作 · Esc 导航');
    }
  }
  setup.addEventListener('focusin', hints);

  function invalidField() {
    if (source === 'local') return /^\/.+/.test(path.value.trim()) ? null : path;
    if (source === 'specific' && !/^v?\d+\.\d+\.\d+([-.][\w.-]+)?$/.test(tag.value.trim())) return tag;
    if (method === 'direct') return null;
    try {
      const url = new URL(address.value);
      if (url.username || url.password || url.search || url.hash || !url.hostname) return address;
      const valid = method === 'mirror' ? /^https?:$/.test(url.protocol)
        : /^(https?|socks5h?):$/.test(url.protocol) && (!url.pathname || url.pathname === '/');
      return valid ? null : address;
    } catch { return address; }
  }

  function update() {
    const local = source === 'local';
    find('#setup-source-value').textContent = sources()[source];
    find('#setup-method-value').textContent = methods()[method];
    find('[data-route]').hidden = local;
    tag.parentElement!.hidden = source !== 'specific';
    path.parentElement!.hidden = !local;
    address.parentElement!.hidden = local || method === 'direct';
    find('[data-address-label]').textContent = method === 'mirror' ? t('加速地址') : t('代理地址');
    address.placeholder = method === 'mirror' ? 'https://mirror.example/' : 'socks5://127.0.0.1:1080';
    find('[data-source-hint]').textContent = canceled ? t('已取消安装，内核尚未安装。')
      : local ? t('填写 Mihomo 可执行文件路径') : source === 'specific' ? t('填写要下载的版本号') : t('也可以使用本机已有的内核');
    install.textContent = local ? t('从本地安装') : t('下载并安装');
    install.disabled = (source === 'stable' && setup.dataset.stage === 'checking') || !!invalidField();
    hints();
  }

  function translate(locale: typeof lang) {
    setup.lang = locale;
    t = demoText(locale);
    for (const el of setup.querySelectorAll<HTMLElement>('[data-setup-label]')) {
      el.textContent = t(el.dataset.setupLabel as Parameters<typeof t>[0]);
    }
    find('#demo-setup-title').textContent = t('安装 Mihomo 内核');
    update();
  }

  function clearDrafts() {
    for (const field of fields) field.value = '';
  }

  function reset() {
    source = 'stable';
    method = 'direct';
    canceled = false;
    clearDrafts();
    translate(lang);
  }

  function choose(name: 'source' | 'method') {
    const labels = name === 'source' ? sources() : methods();
    showContextMenu(Object.entries(labels).map(([id, label]) => ({
      label, checked: id === (name === 'source' ? source : method),
      run() {
        canceled = false;
        if (name === 'source') source = id as Source;
        else if (method !== id) {
          method = id as Method;
          address.value = '';
        }
        update();
        if (name === 'source' && source !== 'stable') input(source).focus();
        if (name === 'method' && method !== 'direct') address.focus();
      },
    })), button(name));
  }
  for (const field of fields) field.addEventListener('input', update);
  function ready(retry: boolean) {
    canceled = retry;
    update();
    if (retry || setup === document.activeElement) install.focus({ preventScroll: true });
  }
  function toggleLanguage() {
    translate(setup.lang === 'en' ? 'zh-CN' : 'en');
  }
  function selection() {
    const version = source === 'specific' ? tag.value.trim().replace(/^v?/, 'v') : stable;
    return { local: source === 'local', version, route: methods()[method], t };
  }
  return { reset, ready, toggleLanguage, choose, hints, invalidField, selection, clearDrafts };
}
