import { expect, test, type Page } from '@playwright/test';
import { spawnSync } from 'node:child_process';
import { readFileSync } from 'node:fs';

const download = 'curl -fsSL https://lazyclash.pages.dev/install.sh | sh';
const downloadEn = 'curl -fsSL https://lazyclash.pages.dev/en/install.sh | sh';

const launch = 'lazyclash';
const zhFlag = ' --lang zh-Hans';
const clone = 'git clone https://github.com/lazyclash/lazyclash.git\ncd lazyclash\n';
const command = clone + 'make build\n./bin/lazyclash';

test.beforeEach(async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('./#install');
});

async function copySource(page: Page) {
  await page.getByRole('radio', { name: '源码' }).check();
  return page.getByRole('button', { name: '复制源码命令' });
}

test('一次复制完整源码命令并保留换行', async ({ page }) => {
  await page.evaluate(() => {
    navigator.clipboard.writeText = async text => { document.body.dataset.copied = text; };
  });
  const button = await copySource(page);
  await button.click();
  await expect(button.getByRole('status')).toHaveText('已复制到剪贴板');
  await expect(page.locator('body')).toHaveAttribute('data-copied', command);
});

test('剪贴板接口不可用或写入被拒绝时，兼容复制保留原始网址和换行', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.evaluate(() => {
    Object.defineProperty(navigator, 'clipboard', { configurable: true, value: undefined });
    document.execCommand = action => {
      if (action !== 'copy') return false;
      const data = new DataTransfer();
      document.dispatchEvent(new ClipboardEvent('copy', { clipboardData: data, cancelable: true }));
      document.body.dataset.copied = data.getData('text/plain');
      return true;
    };
  });
  await page.getByRole('button', { name: '复制在线安装命令' }).click();
  await expect(page.locator('body')).toHaveAttribute('data-copied', download);
  await page.evaluate(() => {
    Object.defineProperty(navigator, 'clipboard', { value: { writeText: async () => { throw new DOMException('Denied'); } } });
  });
  const button = await copySource(page);
  await button.click();
  await expect(page.locator('body')).toHaveAttribute('data-copied', command);
  await expect(button.getByRole('status')).toHaveText('已复制，请在 Linux 终端中运行');
  expect(await page.evaluate(() => window.getSelection()?.toString())).toBe('');
});

test('两种复制方式均被拒绝时只选中源码命令', async ({ page }) => {
  await page.evaluate(() => {
    navigator.clipboard.writeText = async () => { throw new DOMException('Denied'); };
    document.execCommand = () => false;
  });
  const button = await copySource(page);
  await button.click();
  await expect(button.getByRole('status')).toHaveText('请手动复制');
  expect(await page.evaluate(() => window.getSelection()?.toString())).toBe(command);
});

test.describe('手机安装区', () => {
  test.use({ isMobile: true, hasTouch: true, viewport: { width: 320, height: 568 } });

  test('双语复制反馈留在按钮内，失败时选中命令并提示长按', async ({ page }) => {
    await page.clock.install();
    for (const [path, value, success, fallback] of [
      ['./#install', download, '已复制，请在 Linux 终端中运行', '长按复制'],
      ['./en/#install', downloadEn, 'Copied. Run in a Linux terminal.', 'Hold to copy'],
    ]) {
      await page.goto(path);
      await page.evaluate(async () => {
        await document.fonts.ready;
        navigator.clipboard.writeText = async text => { document.body.dataset.copied = text; };
      });
      const panel = page.locator('.compact .panel:visible');
      const button = panel.getByRole('button');
      const status = button.getByRole('status');
      const box = (await button.boundingBox())!;
      expect(Math.min(box.width, box.height)).toBeGreaterThanOrEqual(44);
      const mirror = panel.locator('.mirror summary');
      const before = await mirror.boundingBox();
      const insideButton = () => status.evaluate(el => {
        const rect = el.getBoundingClientRect();
        const button = el.parentElement!.getBoundingClientRect();
        return rect.left >= button.left && rect.right <= button.right &&
          rect.top >= button.top && rect.bottom <= button.bottom && el.scrollWidth <= el.clientWidth + 1;
      });
      await button.tap();
      await expect(page.locator('body')).toHaveAttribute('data-copied', value);
      await expect(status).toHaveText(success);
      expect(await insideButton()).toBe(true);
      expect(await mirror.boundingBox()).toEqual(before);
      await page.clock.runFor(2100);
      await expect(status).toBeEmpty();
      await page.evaluate(() => {
        Object.defineProperty(navigator, 'clipboard', { value: undefined });
        Object.defineProperty(document, 'execCommand', { value: () => false });
      });
      await button.tap();
      await expect(status).toHaveText(fallback);
      expect(await insideButton()).toBe(true);
      expect(await page.evaluate(() => window.getSelection()?.toString())).toBe(value);
    }
  });
});

test('首页提供四种安装方式，默认选中在线安装', async ({ page }) => {
  await page.evaluate(() => {
    navigator.clipboard.writeText = async text => { document.body.dataset.copied = text; };
  });
  const panel = page.getByRole('region', { name: '安装命令' });
  const hero = page.locator('.hero');
  await expect(hero).not.toContainText(/Windows|macOS|计划支持/);
  await expect(page.locator('#install dt')).toHaveText(['Linux', 'Windows', 'macOS']);
  await expect(page.locator('#install dd')).toHaveText(['amd64 / arm64', '计划支持', '计划支持']);
  for (const width of [320, 390, 1440]) {
    await page.setViewportSize({ width, height: 840 });
    await page.locator('#install').evaluate(el => el.scrollIntoView({ block: 'start' }));
    await expect(panel.locator('.methods > label')).toHaveText(['在线安装', 'npm', 'Homebrew', '源码']);
    await expect(panel.locator('.command code:visible')).toHaveText([download]);
    await expect(panel).not.toContainText('安装后运行');
    await expect(panel).not.toContainText(/go install|GOBIN|计划支持/);
    await expect(panel).not.toContainText(/在终端中运行|查看安装脚本|安装位置与 PATH/);
    if (width === 390) {
      const lines = await panel.locator('.command code:visible').evaluate(code =>
        Math.round(code.clientHeight / parseFloat(getComputedStyle(code).lineHeight)));
      expect(lines).toBe(2);
      await panel.getByRole('button', { name: '复制在线安装命令' }).click();
      await expect(page.locator('body')).toHaveAttribute('data-copied', download);
    }
    await expect(panel.getByRole('button')).toHaveCount(1);
    await expect(panel.locator('.panel:visible p')).toHaveCount(0);
    await expect(panel.locator('.command code:visible')).toBeInViewport({ ratio: .99 });
    await expect(panel.locator('.mirror summary')).toBeInViewport({ ratio: .99 });
    expect(await page.evaluate(() => [document.documentElement, ...document.querySelectorAll('#install, #install code, .hero, .hero code')]
      .every(item => item.scrollWidth <= item.clientWidth + 1 || getComputedStyle(item).textOverflow === 'ellipsis'))).toBe(true);
  }
  await expect(panel.getByRole('link', { name: '下载发行包' })).toHaveAttribute(
    'href', 'https://github.com/lazyclash/lazyclash/releases',
  );
  await expect(hero.locator('code')).toHaveCount(0);
  await expect(hero.getByRole('link', { name: '立即安装' })).toHaveAttribute('href', '#install');
});

test('构建生成中英文安装入口及旧中文入口，默认提示语言独立于系统语言', async ({ request }) => {
  for (const [path, locale, message] of [
    ['./en/install.sh', 'zh_CN.UTF-8', 'Expected --lang'],
    ['./install.sh', 'C', '请为 --lang'],
    ['./zh/install.sh', 'C', '请为 --lang'],
  ]) {
    const script = await request.get(path);
    expect(script.ok()).toBe(true);
    const source = readFileSync('scripts/install.sh', 'utf8');
    const lang = path === './en/install.sh' ? 'en' : 'zh-Hans';
    expect(await script.text()).toBe(source.replace(/^main "\$@"$/m, `main --lang ${lang} "$@"`));
    // An invalid option stops at argument parsing, before any network or installation.
    const result = spawnSync('sh', ['-s', '--', '--lang', 'invalid'], {
      input: await script.body(), encoding: 'utf8', env: { LC_ALL: locale, PATH: '/usr/bin:/bin' },
    });
    expect(result.status).toBe(1);
    expect(result.stderr).toContain(message);
  }
});

test('指南支持用键盘切换并单独复制各渠道的安装命令', async ({ page }) => {
  await page.goto('./guide/start/');
  await page.evaluate(() => {
    navigator.clipboard.writeText = async text => { document.body.dataset.copied = text; };
  });
  const panel = page.getByRole('region', { name: '安装命令' });
  const tab = panel.getByRole('radio', { name: '在线安装' });
  await expect(tab).toBeChecked();
  await expect(panel.locator('.after-install code:visible')).toHaveText('lazyclash --lang zh-Hans');
  await expect(panel.getByRole('link', { name: '查看安装脚本' })).toHaveAttribute('href', '/install.sh');
  await panel.getByRole('button', { name: '复制在线安装命令' }).click();
  await expect(page.locator('body')).toHaveAttribute('data-copied', download);
  for (const [name, value] of [['npm', 'npm install -g lazyclash'], ['Homebrew', 'brew install --cask nelvko/tap/lazyclash']]) {
    await panel.locator('input[name=install-method]:checked').press('ArrowRight');
    await expect(panel.getByRole('radio', { name })).toBeChecked();
    await panel.getByRole('button', { name: '复制' + name + '命令' }).click();
    await expect(page.locator('body')).toHaveAttribute('data-copied', value);
    await expect(panel.locator('.after-install code:visible')).toHaveText('lazyclash --lang zh-Hans');
  }
  await panel.locator('input[name=install-method]:checked').press('ArrowRight');
  await expect(panel.getByRole('radio', { name: '源码' })).toBeChecked();
  await expect(panel.locator('.after-install:visible')).toHaveCount(0);
  await panel.getByRole('button', { name: '复制源码命令' }).click();
  await expect(page.locator('body')).toHaveAttribute('data-copied', command + zhFlag);
});

test('窄屏指南的四个安装标签都能切换且不会折行', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 780 });
  await page.getByRole('link', { name: '安装内核' }).click();
  await expect(page.getByRole('heading', { name: '安装内核' })).toBeInViewport();
  const panel = page.getByRole('region', { name: '安装命令' });
  await expect(panel).toBeVisible();
  await expect(panel.getByRole('radio', { name: '在线安装' })).toBeChecked();
  expect(await panel.locator('code:visible').allTextContents()).toEqual([download, launch + zhFlag]);
  for (const width of [320, 390]) {
    await page.setViewportSize({ width, height: 840 });
    const methods = ['在线安装', 'npm', 'Homebrew', '源码'];
    await expect(panel.locator('.methods > label')).toHaveText(methods);
    for (const name of methods) {
      await panel.getByRole('radio', { name }).check();
      await expect(panel.getByRole('button', { name: '复制' + name + '命令' })).toBeVisible();
    }
    expect(await panel.locator('.methods > label').evaluateAll(items => items.every(el => {
      const range = document.createRange();
      range.selectNodeContents(el.lastChild!);
      return range.getClientRects().length === 1;
    }))).toBe(true);
    await expect(panel.getByRole('link', { name: '下载发行包' })).toHaveAttribute(
      'href', 'https://github.com/lazyclash/lazyclash/releases',
    );
    expect(await panel.evaluate(el => [el, ...el.querySelectorAll('code')].every(
      item => item.scrollWidth <= item.clientWidth + 1,
    ))).toBe(true);
  }
  await expect(page.getByRole('heading', { name: '离线安装' })).toBeVisible();
});

test('中英文指南用 gzip 和 install 离线安装，说明旧版升级方式', async ({ page }) => {
  for (const base of ['./guide/', './en/guide/']) {
    await page.goto(base + 'start/');
    const article = page.locator('main');
    await expect(article).toContainText('sha256sum --check --ignore-missing');
    await expect(article).toContainText('gzip -dc -- lazyclash_v*_linux_*64.gz > lazyclash');
    await expect(article).toContainText('install -Dm 0755 -- ./lazyclash "$HOME/.local/bin/lazyclash"');
    await expect(article).toContainText('install -Dm 0755 -o root -g root -- ./lazyclash /usr/local/bin/lazyclash');
    await expect(article).not.toContainText('./install.sh');
    await page.goto(base + 'updates/');
    await expect(article).toContainText('v0.2.0');
    await expect(article).toContainText('.tar.gz');
    await expect(article).not.toContainText('./install.sh');
  }
});

test('安装区独立于湖景，切换安装方式后所有步骤仍在湖景之前', async ({ page }) => {
  for (const width of [320, 390, 768, 1024, 1440]) {
    await page.setViewportSize({ width, height: 844 });
    for (const name of ['在线安装', 'npm', 'Homebrew', '源码']) {
      await page.getByRole('radio', { name }).check();
      const panel = page.locator('.compact .panel:visible');
      await expect(panel.getByRole('button')).toHaveCount(1);
      await expect(panel.locator('code:visible')).toHaveCount(1);
      if (name === '源码') await expect(panel.locator('.command code')).toHaveText(command);
      const layout = await page.evaluate(() => {
        const rect = (selector: string) => document.querySelector(selector)!.getBoundingClientRect();
        const title = rect('#setup-title');
        const commands = rect('#install .installer');
        const steps = rect('#install .steps');
        const lake = rect('footer .shore');
        return {
          columns: title.right <= commands.left,
          aligned: Math.abs(commands.left - rect('.facts article:nth-child(2)').left) < 1,
          gap: lake.top - steps.bottom,
          height: lake.height,
          overflow: document.documentElement.scrollWidth - innerWidth,
        };
      });
      expect(layout.columns).toBe(width >= 1024);
      if (width >= 1024) expect(layout.aligned).toBe(true);
      expect(layout.gap).toBeGreaterThan(0);
      expect(layout.height).toBeLessThanOrEqual(width <= 640 ? 260 : 352);
      expect(layout.overflow).toBeLessThanOrEqual(0);
    }
  }
});

test('首页和快速开始在四种安装命令下都保留本地字体推荐', async ({ page }) => {
  for (const root of ['/', '/en/']) {
    const en = root === '/en/';
    const guide = root + 'guide/start/';
    for (const path of [root + '#install', guide]) {
      await page.goto(path);
      await expect(page.locator('.hero .font-setup')).toHaveCount(0);
      const notice = page.locator('.installer + .font-setup');
      await expect(notice).toHaveAttribute('href', guide + '#nerd-fonts');
      await expect(notice).toContainText(en ? 'Nerd Fonts recommended' : '推荐使用 Nerd Fonts');
      await expect(notice).toContainText(en ? 'same icons' : '与演示相同的图标');
      await expect(notice).toContainText(en ? 'Set up your terminal font' : '配置本地终端字体');
      for (const method of await page.locator('.methods input').all()) {
        await method.check();
        await expect(notice).toBeVisible();
        const bounds = (await notice.boundingBox())!;
        const installer = (await page.locator('.installer').boundingBox())!;
        expect(bounds.y).toBeGreaterThanOrEqual(installer.y + installer.height);
        expect(bounds.height).toBeGreaterThanOrEqual(44);
      }
      await notice.click();
      await expect(page).toHaveURL(guide + '#nerd-fonts');
      await expect(page.locator('#nerd-fonts')).toBeInViewport();
      await expect(page.locator('.font-instructions')).toBeVisible();
    }
  }
});

test('双语首页和指南的发行包链接始终在安装方式右侧，窄屏保留可访问名称', async ({ page }) => {
  for (const path of ['./#install', './en/#install', './guide/start/', './en/guide/start/']) {
    await page.goto(path);
    await page.evaluate(() => document.fonts.ready);
    const name = !path.startsWith('./en/') ? '下载发行包' : 'Download a release';
    const link = page.locator('.methods').getByRole('link', { name });
    await expect(link).toHaveAttribute('href', 'https://github.com/lazyclash/lazyclash/releases');
    await expect(link).toHaveAttribute('title', name);
    for (const width of [320, 355, 390, 420, 490, 520, 620, 1440]) {
      await page.setViewportSize({ width, height: 844 });
      const aligned = await link.evaluate(el => {
        const methods = el.closest('.methods')!;
        const source = methods.querySelector('label:last-of-type')!.getBoundingClientRect();
        const box = el.getBoundingClientRect();
        return box.left > source.right && box.top < source.bottom && box.bottom > source.top &&
          box.width >= 40 && box.height >= 40 && methods.scrollWidth <= methods.clientWidth + 1;
      });
      expect(aligned, path + ' ' + width).toBe(true);
      if (width === 320) await expect(link.locator('> svg')).toBeVisible();
      if (width === 1440) await expect(link.locator('span')).toBeVisible();
    }
  }
});

test('双语首页和指南共用安装命令，只有指南提供单独复制的启动命令、脚本链接和 PATH 入口', async ({ page }) => {
  const guideViewport = page.viewportSize()!;
  for (const path of ['./#install', './en/#install', './guide/start/', './en/guide/start/']) {
    const guide = path.includes('/guide/');
    await page.setViewportSize(guide ? guideViewport : { width: 390, height: 840 });
    await page.goto(path);
    await page.evaluate(() => {
      navigator.clipboard.writeText = async text => { document.body.dataset.copied = text; };
    });
    const panel = page.locator('.methods .panel:visible');
    const lang = !path.startsWith('./en/') ? 'zh-Hans' : 'en';
    await expect(page.locator('.methods > label')).toHaveText(lang === 'en'
      ? ['Online install', 'npm', 'Homebrew', 'Source']
      : ['在线安装', 'npm', 'Homebrew', '源码']);
    const install = lang === 'en' ? downloadEn : download;
    await expect(panel.getByRole('radio')).toHaveCount(0);
    if (!guide) {
      await page.evaluate(() => document.fonts.ready);
      const lines = await panel.locator('.command code:visible').evaluate(code =>
        Math.round(code.clientHeight / parseFloat(getComputedStyle(code).lineHeight)));
      expect(lines, path).toBe(2);
    }
    const commands = guide ? [install, 'lazyclash --lang ' + lang] : [install];
    await expect(panel.getByRole('button')).toHaveCount(commands.length);
    expect(await panel.locator('code:visible').allTextContents()).toEqual(commands);
    for (const [i, value] of commands.entries()) {
      await panel.getByRole('button').nth(i).click();
      await expect(page.locator('body')).toHaveAttribute('data-copied', value);
    }
    if (!guide) {
      await expect(panel.locator('a, .online-heading, .after-install')).toHaveCount(0);
      continue;
    }
    await expect(panel.locator('.script')).toHaveAttribute('href', lang === 'en' ? '/en/install.sh' : '/install.sh');
    expect(await panel.locator('.script').evaluate(el => el.getBoundingClientRect().bottom <
      el.closest('.online')!.querySelector('.command')!.getBoundingClientRect().top)).toBe(true);
    await panel.locator('.after-install a').click();
    await expect(page.locator('h3:target')).toContainText('PATH');
  }
});

test('中英文首页和快速开始页可复制对应语言的在线安装和单行全程加速命令', async ({ page }) => {
  for (const path of ['./#install', './en/#install', './guide/start/', './en/guide/start/']) {
    const zh = !path.startsWith('./en/');
    const lang = zh ? 'zh-Hans' : 'en';
    const mirrorCommand = 'curl -fsSL https://gh-proxy.org/https://raw.githubusercontent.com/lazyclash/lazyclash.github.io/HEAD/scripts/install.sh | sh -s -- --lang ' + lang + ' --mirror https://gh-proxy.org/';
    await page.goto(path);
    await page.setViewportSize({ width: 320, height: 850 });
    await page.evaluate(() => {
      navigator.clipboard.writeText = async text => { document.body.dataset.copied = text; };
    });
    const panel = page.locator('.installer');
    const mirror = panel.locator('.mirror');
    await expect(panel.locator('code').filter({ hasText: zh ? download : downloadEn })).toHaveCount(1);
    await expect(page.locator('code').filter({ hasText: mirrorCommand })).toHaveCount(1);
    await expect(mirror.locator('code:visible')).toHaveCount(0);
    const toggle = mirror.locator('summary');
    await expect(toggle).toHaveAccessibleName(zh ? /加速安装/ : /Use a mirror/);
    expect(await toggle.evaluate(el => el.getBoundingClientRect().height)).toBeGreaterThanOrEqual(44);
    await toggle.press('Enter');
    const installer = mirror.locator(':scope > .command');
    await expect(installer.locator('code')).toBeVisible();
    expect(await installer.locator('code').textContent()).toBe(mirrorCommand);
    await installer.getByRole('button').click();
    await expect(page.locator('body')).toHaveAttribute('data-copied', mirrorCommand);
    await expect(mirror.locator('code')).toHaveCount(1);
    await expect(mirror.getByRole('button')).toHaveCount(1);
    await expect(panel.locator('.mirror-addresses')).toHaveCount(0);
    if (!path.includes('/guide/')) await expect(page.locator('.mirror-addresses')).toHaveCount(0);
    expect(await mirror.evaluate(el => el.scrollWidth <= el.clientWidth + 1)).toBe(true);
    await toggle.click();
    await expect(mirror.locator('code:visible')).toHaveCount(0);
    await panel.getByRole('radio').last().check();
    await expect(mirror).toBeHidden();
  }
});

test('资源下载方式直达安装内核的常驻镜像列表，复制地址无需展开加速安装', async ({ page }) => {
  for (const zh of [true, false]) {
    const root = zh ? '/guide/' : '/en/guide/';
    const title = zh ? '候选镜像地址' : 'Mirror URLs';
    const id = zh ? title : 'mirror-urls';
    await page.setViewportSize({ width: 320, height: 800 });
    await page.goto(root + 'settings/');
    await page.locator('main').getByRole('link', { name: zh ? title : 'mirror URLs', exact: true }).click();
    await expect(page).toHaveURL(root + 'start/#' + id);
    const target = page.locator('h3:target');
    await expect(target).toHaveText(title);
    await expect(target).toBeInViewport();
    expect(await target.evaluate(el => Array.from(document.querySelectorAll('main h2'))
      .filter(h => h.compareDocumentPosition(el) & Node.DOCUMENT_POSITION_FOLLOWING).at(-1)?.id))
      .toBe(zh ? '安装内核' : 'install-the-core');
    const addresses = page.getByRole('group', { name: title });
    await expect(addresses).toBeInViewport({ ratio: .99 });
    await expect(page.locator('.installer .mirror')).not.toHaveAttribute('open');
    await expect(addresses).toContainText(zh ? '第三方' : 'third-party');
    const urls = ['https://gh-proxy.org/', 'https://ghproxy.net/'];
    await expect(addresses.locator('code')).toHaveText(urls);
    await page.evaluate(() => {
      navigator.clipboard.writeText = async text => { document.body.dataset.copied = text; };
    });
    for (const url of urls) {
      const host = new URL(url).hostname;
      const copy = addresses.getByRole('button', { name: zh ? `复制 ${host} 镜像地址` : `Copy ${host} mirror URL` });
      await copy.click();
      await expect(page.locator('body')).toHaveAttribute('data-copied', url);
      await expect(copy.getByRole('status')).toHaveText(zh ? '已复制' : 'Copied');
    }
    expect(await addresses.evaluate(el => el.scrollWidth <= el.clientWidth + 1)).toBe(true);
    await page.locator('.installer input[value="npm"]').check();
    await expect(addresses).toBeVisible();
  }
});

test('窄屏首页和指南按网址分行，手动选择和复制都保留原文', async ({ page }) => {
  for (const path of ['/', '/en/', '/guide/start/', '/en/guide/start/']) {
    await page.goto(path);
    await page.evaluate(async () => {
      await document.fonts.ready;
      navigator.clipboard.writeText = async text => { document.body.dataset.copied = text; };
    });
    const code = page.locator('.installer .command code:visible').first();
    const command = path.startsWith('/en/') ? downloadEn : download;
    for (const width of [280, 320, 360, 375, 390, 400, 401, 414]) {
      await page.setViewportSize({ width, height: 760 });
      const layout = await code.evaluate(el => {
        const selected = getSelection()!;
        selected.selectAllChildren(el);
        const text = selected.toString();
        selected.removeAllRanges();
        return {
          text, lines: Math.round(el.clientHeight / parseFloat(getComputedStyle(el).lineHeight)),
          overflow: el.scrollWidth > el.clientWidth + 1,
        };
      });
      expect(layout, path + width).toMatchObject({ text: command, overflow: false });
      expect(layout.lines, path + width).toBeLessThanOrEqual(width < 320 ? 3 : 2);
    }
    await page.locator('.installer [data-install-copy]:visible').first().click();
    await expect(page.locator('body')).toHaveAttribute('data-copied', command);
  }
});
