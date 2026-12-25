import { expect, test, type Page } from '@playwright/test';
import { sections } from '../src/i18n/locale';

const guidePaths = ['guide/', ...[
  'start', 'pages', 'subscriptions', 'nodes', 'proxy', 'overrides', 'ssh', 'background',
  'permissions', 'updates', 'shortcuts', 'cli', 'settings', 'troubleshoot', 'faq',
].map(slug => 'guide/' + slug + '/')];

async function expectTabIcon(page: Page) {
  const icons = page.locator('link[rel~="icon"]');
  await expect(icons.first()).toHaveAttribute('href', '/icon.png');
  await expect(icons.last()).toHaveAttribute('href', '/sleepcat.svg');
  await expect(icons.last()).toHaveAttribute('type', 'image/svg+xml');
  await expect(icons.last()).toHaveAttribute('sizes', 'any');
}

test.beforeEach(async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
});

for (const locale of ['zh-CN', 'zh-TW', 'en-US', 'fr-FR']) {
  test.describe(locale, () => {
    test.use({ locale });
    test('根地址直接提供中文内容，英文入口保留中文浏览器的语言提示', async ({ page }) => {
      await page.goto('./?from=link#demo/nodes');
      await expect(page).toHaveURL('./?from=link#demo/nodes');
      await expect(page.locator('html')).toHaveAttribute('lang', 'zh-CN');
      await expect(page.locator('.tours')).toHaveAttribute('data-playing', 'nodes');
      await expect(page.locator('link[hreflang="x-default"]')).toHaveAttribute('href', 'https://lazyclash.pages.dev/');
      await expect(page.locator('.language[data-suggested]')).toHaveCount(0);
      await page.goto('./en/');
      await expect(page.locator('html')).toHaveAttribute('lang', 'en');
      await expect(page.locator('.language[data-suggested]')).toHaveCount(locale.startsWith('zh') ? 1 : 0);
      await page.goto('./en/');
      await expect(page.locator('.language[data-suggested]')).toHaveCount(0);
    });
  });
}

test('手动选择保留语言偏好，直接访问始终使用地址对应的语言', async ({ page }) => {
  await page.goto('./guide/start/');
  await page.getByRole('link', { name: 'English' }).click();
  await expect(page).toHaveURL('./en/guide/start/');
  await page.goto('./#demo');
  await expect(page.locator('html')).toHaveAttribute('lang', 'zh-CN');
  await page.goto('./en/');
  await expect(page.locator('.language[data-suggested]')).toHaveCount(0);
  await page.getByRole('link', { name: '简体中文' }).click();
  await expect(page).toHaveURL('./');
  await page.goto('./en/guide/start/');
  await expect(page.locator('h1')).toHaveText('Get started');
  await page.goto('./en/');
  await expect(page).toHaveURL('./en/');
  await expect(page.locator('.language[data-suggested]')).toBeVisible();
});

test('浏览器禁止存储时仍可切换语言', async ({ page }) => {
  await page.addInitScript(() => {
    for (const name of ['localStorage', 'sessionStorage']) {
      Object.defineProperty(window, name, { get() { throw new DOMException('Disabled', 'SecurityError'); } });
    }
  });
  await page.goto('./en/');
  await page.getByRole('link', { name: '简体中文' }).click();
  await expect(page).toHaveURL('./');
  await page.getByRole('link', { name: 'English' }).click();
  await expect(page).toHaveURL('./en/');
});

test('中英文首页在窄屏和布局切换点保留导航，窄屏按需展开五个任务', async ({ page }) => {
  for (const path of ['./', './en/']) {
    await page.goto(path);
    await page.evaluate(() => document.fonts.ready);
    await expect(page.locator('.topbar [href="#install"], .topbar [href="#demo"]')).toHaveCount(0);
    await expect(page.locator('.hero .primary')).toHaveAttribute('href', '#install');
    await expect(page.locator('.tours [data-tour]').first()).toHaveText(path === './en/' ? 'First run' : '首次使用');
    for (const width of [320, 352, 353, 360, 361, 390, 401, 480, 481, 551, 552, 580, 662, 768, 936, 992, 1366]) {
      await page.setViewportSize({ width, height: width === 320 ? 568 : 800 });
      const layout = await page.evaluate(() => {
        const rect = (s: string) => document.querySelector(s)!.getBoundingClientRect();
        const tasks = [...document.querySelectorAll<HTMLElement>('[data-tour]')];
        return {
          footerRows: new Set([...document.querySelectorAll('.lakebed nav a:not(.back-top, .license)')].map(a => a.getBoundingClientRect().top)).size,
          gap: rect('.topbar .language').left - rect('.topbar .repo').right,
          navTargets: [...document.querySelectorAll('.site-nav :is(a, button):not(dialog *)')]
            .filter(el => el.getClientRects().length)
            .every(el => el.clientWidth >= 44 && el.clientHeight >= 44),
          clipped: [document.documentElement, document.querySelector('.window-bar')!,
            document.querySelector('.tours')!, ...tasks].some(el => el.scrollWidth > el.clientWidth + 1),
          collapsed: rect('.tour-toggle').width > 0,
          visibleTasks: tasks.filter(button => button.clientHeight > 0).length,
        };
      });
      await expect(page.locator('.topbar .guide-link')).toHaveText(
        path === './en/' ? 'Docs' : '文档', { useInnerText: true },
      );
      expect(layout.navTargets, path + width).toBe(true);
      expect(layout.footerRows, path + width).toBe(width <= 512 ? 2 : 1);
      expect(layout.gap, path + width).toBeGreaterThan(10);
      expect(layout.clipped, path + width).toBe(false);
      expect(layout.visibleTasks, path + width).toBe(layout.collapsed ? 0 : 5);
      if (layout.collapsed) {
        const toggle = page.locator('.tour-toggle');
        await toggle.click();
        const tasks = page.locator('.tours [data-tour]:visible');
        await expect(tasks).toHaveCount(5);
        expect(await tasks.evaluateAll(els => els.every(el =>
          el.clientHeight >= 44 && el.scrollWidth <= el.clientWidth + 1)), path + width).toBe(true);
        expect(await page.locator('.tours').evaluate(el => el.scrollWidth <= el.clientWidth + 1), path + width).toBe(true);
        await toggle.click();
      }
    }
  }
});

test('英文首屏为完整标题和操作按钮预留空间，终端底栏保持可见', async ({ page }) => {
  await page.goto('./en/');
  await page.evaluate(() => document.fonts.ready);
  await page.locator('.hero .secondary').click();
  for (const width of [992, 1024, 1153, 1184, 1280, 1440]) {
    await page.setViewportSize({ width, height: 900 });
    await page.locator('#demo').evaluate(el => el.scrollIntoView());
    const bounds = await page.evaluate(() => {
      const rect = (selector: string) => document.querySelector(selector)!.getBoundingClientRect();
      const actions = document.querySelector('.hero .actions')!;
      return {
        stacked: rect('.sleepcat').bottom < rect('.intro h1').top,
        offset: Math.abs((rect('.hero .primary').left + rect('.hero .secondary').right - innerWidth) / 2),
        gap: rect('.terminal').top - Math.max(rect('.actions').bottom, rect('.intro').bottom),
        bottom: rect('.shortcut-bar').bottom,
        clipped: actions.scrollWidth > actions.clientWidth,
      };
    });
    expect(bounds.stacked, String(width)).toBe(true);
    expect(bounds.offset, String(width)).toBeLessThan(1);
    expect(bounds.gap, String(width)).toBeGreaterThan(10);
    expect(bounds.bottom, String(width)).toBeLessThanOrEqual(900);
    expect(bounds.clipped).toBe(false);
  }
});

test('侧栏焦点箭头紧随中英文标签的实际宽度，保持在文字左侧', async ({ page }) => {
  await page.setViewportSize({ width: 992, height: 900 });
  for (const path of ['./', './en/']) {
    await page.goto(path);
    await page.evaluate(() => document.fonts.ready);
    await page.locator('#demo').focus();
    await page.keyboard.press('ArrowUp');
    for (let i = 1; i <= 7; i++) {
      const item = page.locator('.sections [aria-pressed=true]');
      await expect(item).toHaveAttribute('data-page', String(i));
      const spacing = await item.locator('span').evaluate(el => {
        const label = el.getBoundingClientRect();
        const marker = getComputedStyle(el, '::before');
        const right = label.right - parseFloat(marker.right);
        return {
          gap: label.left - right,
          inset: right - parseFloat(marker.width) - el.parentElement!.getBoundingClientRect().left,
        };
      });
      expect(spacing.gap).toBeGreaterThan(0);
      expect(spacing.inset).toBeGreaterThan(0);
      await page.keyboard.press('ArrowDown');
    }
  }
});

test('站点地图只列出中文根路径和英文前缀下的首页与指南', async ({ request }) => {
  const sitemap = await request.get('./sitemap-0.xml');
  expect(sitemap.ok()).toBe(true);
  const urls = [...(await sitemap.text()).matchAll(/<loc>([^<]+)<\/loc>/g)].map(match => match[1]);
  const site = 'https://lazyclash.pages.dev/';
  const paths = ['', ...guidePaths];
  expect(urls.sort()).toEqual(paths.flatMap(path => [site + path, site + 'en/' + path]).sort());
});

test('原中文指南地址保留可访问的跳转入口', async ({ page }) => {
  await page.goto('./zh/guide/start/');
  await expect(page).toHaveURL('./guide/start/');
  await expect(page.locator('h1')).toHaveText('快速开始');
});

test('中英文首页和所有指南互相链接，每个章节都有匹配的语言锚点', async ({ page }) => {
  const pairs: Record<string, string> = {};
  for (const path of ['', ...guidePaths]) {
    const headings: string[][] = [];
    for (const root of ['', 'en/']) {
      const response = await page.goto('./' + root + path);
      expect(response?.status()).toBe(200);
      const english = root === 'en/';
      const lang = english ? 'en' : 'zh-CN';
      const other = english ? 'zh-CN' : 'en';
      await expect(page.locator('html')).toHaveAttribute('lang', lang);
      await expectTabIcon(page);
      if (!path) {
        await expect(page).toHaveTitle('lazyclash');
        await expect(page.locator('.intro p')).toHaveText(english
          ? 'Desktop-style controls in your terminal.'
          : '将熟悉的 GUI 操作体验带入终端。');
        await expect(page.locator('.hero')).not.toContainText(/Linux|amd64|arm64|MIT|TUN/);
        await expect(page.locator('.demo-tips .key-tip')).toHaveAttribute('href', new RegExp('/' + root + 'guide/nodes/#'));
        await expect(page.locator('.guide-link')).toHaveAttribute('href', '/' + root + 'guide/');
        await expect(page.locator('meta[property="og:description"]')).toHaveAttribute('content', /Mihomo.*SSH/);
      }
      const url = 'https://lazyclash.pages.dev/' + root + path;
      await expect(page.locator('link[rel=canonical]')).toHaveAttribute('href', url);
      await expect(page.locator('link[hreflang="' + lang + '"]')).toHaveAttribute('href', url);
      const target = '/' + (english ? '' : 'en/') + path;
      await expect(page.locator('a[data-site-language]:visible')).toHaveAttribute('hreflang', other);
      expect(await page.locator('a[data-site-language]:visible').evaluate(a => (a as HTMLAnchorElement).pathname)).toEqual(target);
      await expect(page.locator('meta[property="og:image"]')).toHaveAttribute('content', 'https://lazyclash.pages.dev/' + root + 'share.png');
      await expect(page.locator('meta[property="og:image:alt"]')).toHaveAttribute('content', english ? /sleeping cat/ : /睡猫/);
      await expect(page.locator('meta[name="twitter:card"]')).toHaveAttribute('content', 'summary_large_image');
      headings.push(await page.locator('.sl-markdown-content :is(h2, h3)').evaluateAll(elements => elements.map(el => el.id)));
      if (path && english) {
        await expect(page.locator('.expressive-code button[title="复制到剪贴板"]')).toHaveCount(0);
        await expect(page.locator('nav.sidebar')).toContainText('Troubleshoot connections');
      }
    }
    expect(headings[0]).toHaveLength(headings[1].length);
    headings[0].forEach((id, index) => { pairs[id] = headings[1][index]; });
  }
  expect(pairs).toEqual(sections);
});

test('跨语言切换保留章节、演示任务与主题', async ({ page }) => {
  await page.goto('./guide/start/#安装内核');
  await page.getByRole('button', { name: '切换到浅色模式' }).click();
  await page.getByRole('link', { name: 'English' }).click();
  await expect(page).toHaveURL(/\/en\/guide\/start\/#install-the-core$/);
  await expect(page.locator('#install-the-core')).toBeInViewport();
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'light');
  await page.locator('a[href$="#demo/nodes"]').click();
  await expect(page.locator('.tour-caption')).toContainText('Open Proxies');
  await page.getByRole('link', { name: '简体中文' }).click();
  await expect(page).toHaveURL(/\/#demo\/nodes$/);
  await expect(page.locator('.tour-caption')).toContainText('打开「代理」');
  await page.locator('#reset-demo').click();
  await page.keyboard.press('7');
  await page.locator('[data-setting="language"]').click();
  await page.getByRole('button', { name: 'English' }).click();
  await expect(page).toHaveURL(/\/en\/#demo\/7$/);
  await expect(page.locator('[data-setting="language"]')).toContainText('English');
  await expect(page.locator('[data-setting="theme"]')).toContainText('Light');
});

test('从快速开始进入测速，切换语言后可返回对应的第 4 步', async ({ page }) => {
  await page.clock.install();
  for (const [from, to, section] of [['en/', '', '启动并选择节点'], ['', 'en/', 'start-and-select-a-node']]) {
    await page.goto('./' + from + 'guide/start/');
    await page.locator('a[href$="#demo/nodes"]').click();
    await page.locator('.topbar [data-site-language]').click();
    await expect(page.locator('.tour-caption')).toContainText(to === 'en/' ? 'Open Proxies' : '打开「代理」');
    await page.clock.runFor(12000);
    const guide = page.locator('[data-guide]');
    await expect(guide).toHaveAccessibleName(to === 'en/' ? /Step 4/ : '返回快速开始 · 第 4 步');
    await guide.click();
    expect(new URL(page.url()).pathname).toBe('/' + to + 'guide/start/');
    await expect(page.locator('h2[id="' + section + '"]')).toBeInViewport();
  }
});

test('切换语言后提供对应的安装命令、复制反馈和指南链接', async ({ page }) => {
  await page.goto('./#install');
  await page.getByRole('link', { name: 'English' }).click();
  await expect(page).toHaveURL(/\/en\/#install$/);
  const install = page.locator('#install');
  await expect(install.locator('dt')).toHaveText(['Linux', 'Windows', 'macOS']);
  await expect(install.locator('dd')).toHaveText(['amd64 / arm64', 'Planned', 'Planned']);
  await expect(page.locator('.hero')).not.toContainText(/Windows|macOS|coming soon/i);
  await expect(install.locator('.methods')).not.toContainText(/coming soon/i);
  await expect(install.locator('.methods > label')).toHaveText(['Online install', 'npm', 'Homebrew', 'Source']);
  await expect(install.locator('.after-install')).toHaveCount(0);
  await install.getByRole('radio', { name: 'Source' }).check();
  await page.evaluate(() => {
    navigator.clipboard.writeText = async command => { document.body.dataset.copied = command; };
  });
  const copy = install.getByRole('button', { name: 'Copy Source command' });
  await copy.click();
  await expect(copy.getByRole('status')).toHaveText('Copied to clipboard');
  await expect(page.locator('body')).toHaveAttribute('data-copied', /\.\/bin\/lazyclash$/);
  await install.getByRole('link', { name: 'Import a profile' }).click();
  await expect(page.locator('#import-a-profile')).toBeInViewport();
  await expect(page.locator('.methods > label')).toHaveText(['Online install', 'npm', 'Homebrew', 'Source']);
  await expect(page.locator('.methods .after-install code:visible')).toHaveText('lazyclash --lang en');
  await page.setViewportSize({ width: 320, height: 780 });
  await page.getByRole('radio', { name: 'Source' }).check();
  await expect(page.locator('.methods code:visible')).toContainText('./bin/lazyclash --lang en');
  expect(await page.locator('.methods').evaluate(el => el.scrollWidth <= el.clientWidth + 1)).toBe(true);
  await expect(page.locator('.expressive-code .copy button').first()).toHaveAttribute('title', 'Copy to clipboard');
  await page.getByRole('link', { name: 'lazyclash home' }).click();
  await expect(page).toHaveURL(/\/en\/$/);
});

test('演示下方的指南随当前页切换，窄屏仍可直达章节', async ({ page }) => {
  for (const root of ['', 'en/']) {
    const en = !!root;
    const topics = ['proxy/', 'nodes/#' + (en ? 'test-and-switch' : '测速并切换'), 'subscriptions/',
      'troubleshoot/#' + (en ? 'trace-a-connection' : '查看规则和代理链'),
      'troubleshoot/#' + (en ? 'check-the-matching-rule' : '规则为什么这样匹配'),
      'troubleshoot/#' + (en ? 'read-the-logs' : '查看日志'), 'settings/'];
    await page.goto('./' + root + '#demo');
    const links = page.locator('.demo-tips');
    for (const width of [1280, 390, 320]) {
      await page.setViewportSize({ width, height: 800 });
      for (const [i, path] of topics.entries()) {
        await page.locator('#demo').press(String(i + 1));
        await expect(links.getByRole('link').first()).toHaveAttribute('href', '/' + root + 'guide/' + path);
        await expect(links.locator('kbd')).toBeVisible({ visible: width === 1280 && i === 1 });
        expect(await links.evaluate(el => el.scrollWidth <= el.clientWidth + 1)).toBe(true);
      }
    }
    await page.locator('#demo').press('6');
    await links.getByRole('link', { name: en ? 'Read the logs' : '查看日志' }).click();
    await expect(page.locator(en ? '#read-the-logs' : '#查看日志')).toBeInViewport();
  }
});

test('切换首页、指南和语言时，搜索与右侧按钮保持原位', async ({ page }) => {
  const positions = new Map<number, DOMRectInit[]>();
  for (const path of ['./', './en/', './guide/start/', './en/guide/start/']) {
    const zh = !path.startsWith('./en/');
    const guide = path.includes('guide/');
    await page.goto(path);
    await page.evaluate(() => document.fonts.ready);
    const nav = page.locator('.site-nav');
    const repo = nav.locator('.repo');
    await expect(repo).toHaveText('');
    await expect(repo.locator('svg')).toBeVisible();
    await expect(repo).toHaveAttribute('href', 'https://github.com/lazyclash/lazyclash');
    await expect(repo).toHaveAttribute('target', '_blank');
    await expect(repo).toHaveAccessibleName(zh ? /GitHub 仓库/ : /GitHub repository/);
    await expect(repo).toHaveAttribute('title', /GitHub/);
    const search = nav.locator('[data-open-modal]');
    const fullLabel = zh ? '搜索文档' : 'Search docs';
    await expect(search.locator('span')).toHaveText(zh ? '搜索…' : 'Search…');
    await expect(search).toHaveAccessibleName(new RegExp(`^${fullLabel} (Ctrl|⌘) K$`));
    await expect(nav.locator('site-search dialog')).toHaveAttribute('aria-label', fullLabel);
    await expect(search).toHaveAttribute('aria-keyshortcuts', /^(Control|Meta)\+K$/);
    for (const width of [320, 375, 384, 390, 401, 480, 799, 800, 1280, 1440]) {
      await page.setViewportSize({ width, height: 800 });
      const wide = width >= 800;
      await expect(nav.locator('.language')).toHaveText(zh ? (wide ? 'English' : 'EN') : '中文', { useInnerText: true });
      await expect(search.locator('span')).toBeVisible({ visible: wide });
      await expect(search.locator('kbd').first()).toBeVisible({ visible: wide });
      const items = await page.locator('.site-nav :is(a, button):visible, .sl-menu-button:visible').evaluateAll(
        els => els.map(el => {
          const { x, y, right, width, height } = el.getBoundingClientRect();
          const name = el.hasAttribute('data-open-modal') ? 'search' : el.classList[0];
          return { name, x, y, right, width, height };
        }).sort((a, b) => a.x - b.x));
      expect(items.map(el => el.name)).toEqual([
        ...(guide && !wide ? ['sl-menu-button'] : []),
        guide ? 'brand' : 'guide-link', 'search',
        ...(width >= 992 ? Array(3).fill('nav-page') : []), 'repo', 'language', 'theme-toggle',
      ]);
      const inset = wide ? 24 : width > 400 ? 20 : 14;
      expect(items[0].x).toBe(inset);
      expect(items.at(-1)!.right).toBe(width - inset);
      for (const [i, item] of items.entries()) {
        expect(item.width).toBeGreaterThanOrEqual(44);
        expect(item.height).toBeGreaterThanOrEqual(44);
        expect(item.x).toBeGreaterThanOrEqual(items[i - 1]?.right ?? 0);
      }
      const shared = items.filter(item => item.name !== 'nav-page').slice(-4);
      expect(shared[1].x).toBeGreaterThan(shared[0].right);
      if (!positions.has(width)) positions.set(width, shared);
      else expect(shared, path + ' ' + width).toEqual(positions.get(width));
    }
  }
});

test('首页快捷键打开文档搜索，按当前语言查找并直达指南，关闭时交还焦点', async ({ page }) => {
  for (const [path, key, term, query, heading] of [
    ['', 'Control+k', '端口被占用', '怎么查看日志', '查看日志'],
    ['en/', 'Meta+k', 'port is in use', 'How do I view the logs?', 'read-the-logs'],
  ]) {
    await page.goto('./' + path);
    const trigger = page.locator('site-search [data-open-modal]');
    const dialog = page.locator('site-search dialog');
    const input = dialog.getByRole('textbox');
    await expect(trigger).toBeEnabled();
    await trigger.focus();
    await page.keyboard.press(key);
    await expect(input).toBeFocused();
    await expect(dialog.locator('.popular-guides a:visible')).toHaveCount(6);
    await expect(dialog.locator('.popular-guides a').first()).toHaveAttribute('href', '/' + path + 'guide/start/');
    await input.fill(term);
    await expect(dialog.locator('.popular-guides')).toBeHidden();
    await expect(dialog.locator('.search-results a').first()).toHaveAttribute('href',
      new RegExp('/' + path + 'guide/proxy/'));
    await input.fill(query);
    const shortcut = dialog.locator('.guide-shortcut');
    await expect(shortcut).toHaveAttribute('href', '/' + path + 'guide/troubleshoot/#' + heading);
    await page.keyboard.press('Escape');
    await expect(dialog).toBeHidden();
    await expect(trigger).toBeFocused();
    await trigger.click();
    await expect(input).toBeFocused();
    await expect(input).toHaveValue('');
    await expect(shortcut).toHaveCount(0);
    await input.fill(query);
    await shortcut.click();
    await expect(page.locator('#' + heading)).toBeInViewport();
  }
});

test('演示内的斜杠搜索独立于文档搜索，只有打开文档搜索才请求索引', async ({ page }) => {
  const requests: string[] = [];
  page.on('request', request => {
    if (new URL(request.url()).pathname.startsWith('/pagefind/')) requests.push(request.url());
  });
  await page.goto('./');
  await page.locator('.hero .secondary').click();
  await page.keyboard.press('/');
  const filter = page.getByRole('searchbox', { name: '搜索代理组或节点' });
  await filter.fill('东京 02');
  await expect(page.locator('site-search input')).toHaveCount(1);
  expect(requests).toEqual([]);
  await page.keyboard.press('Control+k');
  const dialog = page.getByRole('dialog', { name: '搜索文档' });
  await expect(dialog.getByRole('textbox')).toBeFocused();
  expect(requests).toEqual([]);
  await dialog.getByRole('textbox').fill('TUN');
  await expect(dialog.locator('.search-results a').first()).toBeVisible();
  expect(requests.length).toBeGreaterThan(0);
  await page.keyboard.press('Escape');
  await expect(filter).toBeFocused();
  await expect(filter).toHaveValue('东京 02');
});

test('方向键选择常用入口和搜索结果，回车直达对应章节', async ({ page }) => {
  await page.goto('./');
  await page.keyboard.press('Control+k');
  const dialog = page.getByRole('dialog', { name: '搜索文档' });
  const input = dialog.getByRole('textbox', { name: '搜索文档' });
  await expect(input).toBeFocused();
  await input.press('ArrowDown');
  await expect(dialog.getByRole('link').first()).toBeFocused();
  await page.keyboard.press('ArrowUp');
  await expect(input).toBeFocused();
  await input.fill('查看日志');
  await input.dispatchEvent('keydown', { key: 'Enter', isComposing: true });
  await expect(input).toBeFocused();
  await input.press('ArrowDown');
  await expect(dialog.locator('.guide-shortcut')).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(page.locator('#查看日志')).toBeInViewport();

  await page.keyboard.press('Control+k');
  const result = dialog.locator('.search-results a').first();
  await input.fill('端口被占用');
  await expect(result).toHaveAttribute('href', /\/guide\/proxy\/#.+/);
  await expect(result.locator('mark').first()).toBeVisible();
  await input.press('Enter');
  await expect(page.locator('#端口被占用怎么办')).toBeInViewport();
});

test('索引迟到时不覆盖新查询，清空和退出后不会自动跳转', async ({ page }) => {
  const path = '**/pagefind/pagefind.js';
  let resume!: () => void;
  const paused = new Promise<void>(resolve => { resume = resolve; });
  await page.route(path, async route => { await paused; await route.continue(); });
  await page.goto('./en/');
  await page.keyboard.press('Meta+k');
  const dialog = page.getByRole('dialog', { name: 'Search docs' });
  const input = dialog.getByRole('textbox', { name: 'Search docs' });
  const request = page.waitForRequest(path);
  await input.fill('port is in use');
  await input.press('Enter');
  await request;
  await input.fill('logs');
  await expect(dialog.locator('.guide-shortcut')).toHaveText(/Read the logs/);
  resume();
  await expect(dialog.locator('.search-results a').first()).toBeVisible();
  await expect(input).toHaveValue('logs');
  await expect(dialog.locator('a[href$="#read-the-logs"]')).toHaveCount(1);
  await input.fill('Mihomo');
  const more = dialog.getByRole('button', { name: 'More results' });
  await expect(more).toBeVisible();
  const links = dialog.locator('.search-results a');
  const count = await links.count();
  await more.click();
  await expect(links.nth(count)).toBeFocused();
  await dialog.getByRole('button', { name: 'Clear search' }).click();
  await expect(input).toBeFocused();
  await expect(links).toHaveCount(0);
  await expect(dialog.locator('.popular-guides')).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(page).toHaveURL('./en/');
});

test('索引不可用仍可从常用入口和直达链接打开指南', async ({ page }) => {
  await page.route('**/pagefind/pagefind.js', route => route.abort());
  await page.goto('./guide/start/');
  await page.locator('site-search [data-open-modal]').click();
  const dialog = page.getByRole('dialog');
  const input = dialog.getByRole('textbox');
  await input.fill('任意查询');
  await expect(dialog.getByRole('status')).toContainText('全文搜索暂时不可用');
  await expect(dialog.getByRole('link')).toHaveCount(6);
  await input.fill('查看日志');
  await expect(dialog.getByRole('status')).toContainText('全文搜索暂时不可用');
  await input.press('Enter');
  await expect(page.locator('#查看日志')).toBeInViewport();
});

test('Pagefind 按当前语言检索，并将常见问题排在匹配的指南中', async ({ page }) => {
  for (const [path, query, guide] of [
    ['', '端口被占用', 'proxy'], ['', '连不上', 'troubleshoot'], ['', '代理不生效', 'proxy'],
    ['en/', 'port is in use', 'proxy'], ['en/', 'trace a connection', 'troubleshoot'],
  ]) {
    await page.goto('./' + path + 'guide/start/');
    await page.locator('site-search [data-open-modal]').click();
    const dialog = page.getByRole('dialog');
    await dialog.getByRole('textbox').fill(query);
    const results = dialog.getByRole('link');
    await expect(results.first()).toHaveAttribute('href', new RegExp('/' + path + 'guide/' + guide + '/'));
    const urls = await results.evaluateAll(links => links.map(el => (el as HTMLAnchorElement).pathname));
    expect(urls.every(url => url.startsWith('/' + path + 'guide/'))).toBe(true);
  }
});

test('常用说法优先直达相关章节，清空输入后移除推荐', async ({ page }) => {
  for (const lang of ['', 'en/']) {
    const english = lang === 'en/';
    await page.goto('./' + lang + 'guide/start/');
    await page.locator('site-search [data-open-modal]').click();
    const dialog = page.getByRole('dialog');
    const input = dialog.getByRole('textbox');
    const first = dialog.getByRole('link').first();
    for (const [zh, en, guide, id] of [
      ['安装字体', 'install fonts', 'start', 'nerd-fonts'],
      ['图标方框', 'missing icons', 'start', 'nerd-fonts'],
      ['添加前置规则', 'add a rule', 'overrides', '让一个域名直连'],
      ['没有节点', 'no nodes', 'faq', '启动后为什么没有节点'],
      ['远程使用', 'use ssh', 'ssh', '打开远端界面'],
      ['检查更新', 'check for updates', 'updates', '检查两个版本'],
      ['停止内核', 'stop core', 'background', '停止重启和自启'],
      ['代理没生效', 'proxy not working', 'proxy', '终端代理不生效curl-仍显示远端地址'],
      ['代理链', 'proxy chain', 'troubleshoot', '查看规则和代理链'],
      ['查看日志', 'view logs', 'troubleshoot', '查看日志'],
      ['切换节点', 'switch nodes', 'shortcuts', '按延迟选择节点'],
      ['站点延迟', 'site latency', 'troubleshoot', '站点多久能响应'],
      ['关闭代理', 'stop proxy', 'proxy', '关闭当前终端代理'],
      ['怎么切换节点？', 'How can I switch nodes?', 'shortcuts', '按延迟选择节点'],
      ['怎么查看日志', 'How do I view the logs?', 'troubleshoot', '查看日志'],
      ['关闭代理？', 'how to turn off proxy', 'proxy', '关闭当前终端代理'],
      ['请问怎么关闭内核呢？', 'How do I stop Mihomo?', 'background', '停止重启和自启'],
    ] as const) {
      await input.fill(english ? en : zh);
      await expect(first).toHaveAttribute('href', '/' + lang + 'guide/' + guide + '/#' + (english ? sections[id] : id));
    }
    await dialog.getByRole('button', { name: english ? 'Clear search' : '清空搜索' }).click();
    await expect(dialog.locator('.guide-shortcut')).toHaveCount(0);
    await input.fill(english ? 'turn off proxy' : '关闭终端代理');
    await expect(first).toHaveClass('guide-shortcut');
    await first.click();
    await expect(page.locator(english ? '#turn-off-the-shell-proxy' : '#关闭当前终端代理')).toBeInViewport();
  }
});

test('自然问句全文无结果时用关键词重试，保留输入和语言', async ({ page }) => {
  for (const [path, query, keyword, guide] of [
    ['', '请问我该怎么查询我的虚拟网卡呢？', '虚拟网卡', 'permissions'],
    ['en/', 'How do I check my subscription usage?', 'subscription usage', 'subscriptions'],
  ]) {
    await page.goto('./' + path + 'guide/start/');
    await page.locator('site-search [data-open-modal]').click();
    const dialog = page.getByRole('dialog');
    const input = dialog.getByRole('textbox');
    await input.fill(query);
    const retry = dialog.locator('.guide-retry');
    await expect(retry.locator(':scope > strong')).toHaveText(keyword);
    await expect(retry.locator('a').first()).toHaveAttribute('href', '/' + path + 'guide/' + guide + '/');
    await expect(input).toHaveValue(query);
    await expect(dialog.locator('.search-status')).toBeHidden();
    await input.fill('lazyclash');
    await expect(retry).toHaveCount(0);
    await expect(dialog.locator('.search-results a').first()).toBeVisible();
  }
});

test('英文概览卡片标题和代理设置入口与终端一致', async ({ page }) => {
  await page.goto('./en/#demo');
  await page.locator('#demo').press('1');
  for (const title of ['Proxy Settings', 'Routing Mode', 'Live Traffic']) {
    const card = page.getByRole('region', { name: title, exact: true });
    await expect(card.getByText(title, { exact: true })).toBeVisible();
  }
  await page.getByRole('button', { name: 'Open proxy settings', exact: true }).click();
  await expect(page.locator('[data-pane="7"] article').getByText('Proxy Settings', { exact: true })).toBeVisible();
});

test('英文代理设置和内核管理的设置项与弹窗名称一致', async ({ page }) => {
  await page.goto('./en/#demo');
  await page.locator('#demo').press('7');
  const settings = page.locator('[data-pane="7"]');
  const access = settings.locator('article').filter({ hasText: 'Proxy Settings' });
  await expect(access.getByText('Unavailable', { exact: true })).toBeVisible();
  await expect(access.locator('[data-setting="bypass"]').getByText('Default ❯')).toBeVisible();
  await access.getByText('Bypass Rules', { exact: true }).click();
  await expect(page.locator('#sheet-title')).toHaveText('Bypass Rules');
  await expect(page.locator('.sheet-body').getByText('None ▸', { exact: true })).toHaveCount(2);
  await expect(page.getByText('Shared rules', { exact: true })).toBeVisible();
  await page.keyboard.press('Escape');
  for (const label of ['Terminal Proxy', 'System Proxy', 'TUN Mode']) {
    await access.getByText(label, { exact: true }).click();
    await expect(page.locator('#sheet-title')).toHaveText(label + ' Settings');
    await page.keyboard.press('Escape');
  }
  const management = settings.locator('article').filter({ hasText: 'Core Management' });
  for (const label of ['Core Version', 'Start on Boot']) {
    await expect(management).toContainText(label);
  }
});

test('英文内核配置的三个页签沿用 Mihomo 设置名称', async ({ page }) => {
  await page.goto('./en/#demo');
  await page.locator('#demo').press('7');
  const core = page.locator('[data-pane="7"] article').filter({ hasText: 'Core Settings' });
  for (const [tab, labels] of [
    ['Ports & Access', ['Allow LAN', 'User Authentication', 'External Control (API)']],
    ['Connections & DNS', ['TCP Concurrency', 'TCP Keep Alive', 'Unified Delay', 'Cache Fake-IP Mappings']],
    ['Runtime & Resources', ['Log Level', 'Process Matching Mode', 'ETag Support', 'Auto Update GEO', 'GEO File Loading Mode']],
  ] as const) {
    await core.getByRole('button', { name: tab, exact: true }).click();
    const fields = core.locator('.tool-fields:visible');
    for (const label of labels) await expect(fields.getByText(label)).toBeVisible();
  }
});

test('英文五个演示支持纯键盘接续、查看指南和退出', async ({ page }) => {
  await page.clock.install();
  await page.goto('./en/#demo/start');
  const next = page.locator('[data-next]');
  const guide = page.locator('[data-guide]');
  const result = page.locator('.tour-result');
  for (const [id, summary, target] of [
    ['start', 'Sample core running', 'start/#install-the-core'],
    ['nodes', 'Los Angeles 04 → Hong Kong 01', 'shortcuts/#choose-a-node-by-latency'],
    ['trace', 'DomainSuffix(github.com) → PROXY → Hong Kong 01', 'troubleshoot/#trace-a-connection'],
    ['shell', 'Quit lazyclash with q', 'proxy/#current-shell'],
    ['profile', 'Using Travel.yaml', 'subscriptions/#select-update-or-delete-a-profile'],
    ['nodes', 'Hong Kong 03 → Singapore 01', 'shortcuts/#choose-a-node-by-latency'],
  ]) {
    await expect(page).toHaveURL(new RegExp('#demo/' + id + '$'));
    await page.clock.runFor(id === 'start' ? 22000 : 18000);
    await expect(result).toContainText(summary);
    await expect(next).toBeFocused();
    await page.keyboard.press('Tab');
    await expect(guide).toBeFocused();
    await expect(guide).toHaveAttribute('href', '/en/guide/' + target);
    await page.keyboard.press('Shift+Tab');
    await expect(next).toBeFocused();
    if (summary.includes('Singapore')) break;
    await page.keyboard.press('Enter');
  }
  await page.keyboard.press('Escape');
  await expect(result).toBeHidden();
  await expect(page.locator('[data-tour=nodes]')).toBeFocused();
  await page.locator('[data-tour=trace]').click();
  await page.clock.runFor(9000);
  await expect(page.getByRole('dialog', { name: 'Connection details' })).toBeVisible();
  await page.locator('#reset-demo').click();
  await expect(page.getByRole('dialog')).toBeHidden();
  await expect(page.locator('.group-info')).toContainText('Singapore 02');
});

test('中英文 404 页面在项目子路径下可用', async ({ page }) => {
  for (const root of ['', 'en/']) {
    const missing = await page.goto('./' + root + 'missing/page/');
    expect(missing?.status()).toBe(404);
    await expectTabIcon(page);
    await expect(page.locator('h1:visible')).toContainText(root === 'en/' ? 'Page not found' : '找不到这个页面');
    await expect(page.locator('img[src$="/lake.png"]')).toHaveJSProperty('naturalWidth', 1200);
    await page.locator('.primary:visible').click();
    expect(new URL(page.url()).pathname).toBe('/' + root);
  }
});

test.describe('中英文窄屏', () => {
  test.use({ isMobile: true, hasTouch: true, viewport: { width: 320, height: 568 } });

  test('触屏展开五个任务时工具与底部导航保持可用', async ({ page }) => {
    for (const path of ['./', './en/']) {
      for (const [width, height] of [[320, 568], [480, 360], [568, 320], [844, 390], [936, 800]]) {
        await page.setViewportSize({ width, height });
        await page.goto(path);
        await page.locator('.hero .secondary').tap();
        const tasks = page.locator('.tours [data-tour]:visible');
        await expect(tasks).toHaveCount(5);
        const boxes = await tasks.evaluateAll(items => items.map(item => item.getBoundingClientRect()));
        expect(boxes.every(box => box.width >= 44 && box.height >= 44)).toBe(true);
        expect(await tasks.evaluateAll(items => items.every(item => item.scrollWidth <= item.clientWidth + 1))).toBe(true);
        if (width !== 320) expect(new Set(boxes.map(box => box.top)).size).toBe(1);
        if (width === 936) {
          const tools = (await page.locator('.tools').boundingBox())!;
          expect(boxes[4].right).toBeLessThan(tools.x);
        } else {
          const nav = page.locator('.touch-nav');
          await expect(nav).toBeInViewport({ ratio: .99 });
          expect(await nav.locator('button').evaluateAll(items => items.every(item =>
            item.clientWidth >= 44 && item.clientHeight >= 44 && item.scrollWidth <= item.clientWidth + 1))).toBe(true);
        }
        await expect(page.locator('.tours')).not.toHaveAttribute('data-playing');
      }
    }
  });

  test('长英文结果为右侧工具留出实际宽度，播放结束后仍可放大', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.clock.install();
    await page.goto('./en/#demo/start');
    await page.clock.runFor(22000);
    for (const width of [320, 375, 390, 393, 430, 480]) {
      await page.setViewportSize({ width, height: 844 });
      const result = (await page.locator('.tour-result p').boundingBox())!;
      const tools = (await page.locator('.tools').boundingBox())!;
      expect(result.x + result.width).toBeLessThanOrEqual(tools.x);
      await page.locator('#expand').tap({ trial: true });
    }
  });

  test('手机文档无需展开菜单即可切换语言', async ({ page }) => {
    await page.goto('./en/guide/proxy/#current-shell');
    const link = page.getByRole('link', { name: '简体中文' });
    await expect(link).toBeInViewport({ ratio: 1 });
    await link.tap();
    await expect(page.locator('#当前终端')).toBeInViewport();
    await expect(page.getByRole('link', { name: 'English' })).toBeInViewport({ ratio: 1 });
  });

  test('手机首页与指南都能搜索，取消后可打开目录并切换配色', async ({ page }) => {
    await page.goto('./');
    for (const path of ['./', './guide/']) {
      await expect(page).toHaveURL(path);
      const nav = page.locator('.site-nav');
      await nav.getByRole('button', { name: /搜索文档/ }).tap();
      const dialog = page.getByRole('dialog', { name: '搜索文档' });
      await dialog.getByRole('textbox').fill('查看日志');
      await expect(dialog.locator('.guide-shortcut')).toBeInViewport();
      await dialog.getByRole('button', { name: '取消' }).tap();
      await expect(dialog).toBeHidden();
      if (path === './') await nav.locator('.guide-link').tap();
    }
    await page.locator('.site-nav .theme-toggle').tap();
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'light');
    await page.locator('.sl-menu-button').tap();
    const menu = page.locator('#starlight__sidebar');
    await expect(menu).toBeVisible();
    await expect(menu.locator('.language, .theme-toggle, .repo')).toHaveCount(0);
    await menu.getByRole('link', { name: '排查连接' }).tap();
    await expect(page).toHaveURL('./guide/troubleshoot/');
  });

  test('七个演示页面、结果和安装区在手机上可操作', async ({ page }) => {
    await page.clock.install();
    for (const width of [320, 390, 600, 768]) {
      await page.goto('./en/#demo');
      await page.setViewportSize({ width, height: width === 320 ? 568 : 844 });
      await page.locator('#demo').focus();
      for (let i = 1; i <= 7; i++) {
        await page.keyboard.press(String(i));
        await expect(page.locator('.terminal')).toHaveAttribute('data-page', String(i));
        const overflow = await page.locator('html, .terminal, .screen, .window-bar, .hero, .actions').evaluateAll(
          elements => elements.filter(el => el.scrollWidth > el.clientWidth + 1).map(el => el.className));
        expect(overflow).toEqual([]);
        await expect(page.locator('.pane:visible')).not.toContainText(/[\u4e00-\u9fff]/);
      }
      const toggle = page.locator('.tour-toggle');
      await expect(toggle).toHaveAttribute('aria-expanded', 'false');
      await toggle.tap();
      await page.locator('[data-tour=trace]').tap();
      await page.clock.runFor(8000);
      const result = page.locator('.tour-result');
      await expect(result).toBeInViewport({ ratio: .99 });
      const controls = await result.locator('a, button').evaluateAll(els => els.map(el => el.getBoundingClientRect().top));
      expect(Math.max(...controls) - Math.min(...controls), String(width)).toBeLessThan(4);
      await result.locator('[data-dismiss]').tap();
      await page.goto('./en/#install');
      await expect(page.locator('#install')).toBeInViewport({ ratio: .99 });
    }
  });
});

test.describe('英文无脚本预览', () => {
  test.use({ javaScriptEnabled: false });
  test('语言链接、终端截图和源码说明无需脚本', async ({ page }) => {
    await page.goto('./en/');
    await expect(page.locator('site-search [data-open-modal]')).toBeHidden();
    await expect(page.getByRole('link', { name: '简体中文' })).toHaveAttribute('href', '/');
    await expect(page.locator('.preview')).toHaveAttribute('src', /overview-en\./);
    await expect(page.locator('.preview')).toBeVisible();
    await expect(page.locator('[id="demo/start"]')).toHaveCount(1);
    await page.setViewportSize({ width: 390, height: 844 });
    await expect(page.locator('.terminal')).toBeHidden();
    await expect(page.locator('#install .command code:visible')).not.toContainText('--lang');
    await expect(page.locator('#install .command code:visible')).toHaveCount(1);
    await expect(page.locator('#install')).not.toContainText('After installation, run');
    await page.locator('.guide-link').click();
    await expect(page.locator('h1')).toHaveText('Guides');
    await page.locator('.start-path .lead a').first().click();
    await expect(page.locator('h1')).toHaveText('Get started');
    await expect(page.locator('site-search [data-open-modal]')).toBeHidden();
    await expect(page.locator('.methods')).toContainText('--lang en');
  });
});

test('切换语言保留手动演示的页面、订阅、节点和模式，重置仍使用初始示例', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto('./#demo');
  const demo = page.locator('#demo');
  await demo.press('3');
  await demo.locator('[data-sub="1"]').click();
  await page.keyboard.press('2');
  await page.getByRole('button', { name: 'PROXY 整组延迟测试', exact: true }).click();
  await page.getByRole('button', { name: '首尔 02', exact: true }).click();
  await demo.locator('button[data-mode="global"]:visible').click();
  await page.keyboard.press('4');
  await page.locator('.topbar [data-site-language]').click();
  await expect(page).toHaveURL(/\/en\/#demo$/);
  await expect(demo.locator('.terminal')).toHaveAttribute('data-page', '4');
  await expect(demo).toHaveAttribute('data-profile', '1');
  await expect(demo).toHaveAttribute('data-mode', 'global');
  await expect(demo).toHaveAttribute('data-node', 'Seoul 02');
  await expect(demo.locator('[data-subtitle]')).toHaveText('Travel.yaml');
  await demo.locator('#reset-demo').click();
  await expect(demo).toHaveAttribute('data-profile', '0');
  await expect(demo).toHaveAttribute('data-mode', 'rule');
  await expect(demo).toHaveAttribute('data-node', 'Hong Kong 01');
});

test('首页和指南切换语言均保留源码安装，只恢复一次', async ({ page }) => {
  for (const path of ['./#install', './guide/start/#安装-lazyclash']) {
    await page.goto(path);
    await page.getByRole('radio', { name: '源码' }).check();
    await page.locator('header [data-site-language]').click();
    await expect(page.getByRole('radio', { name: 'Source' })).toBeChecked();
    await expect(page.locator('.methods .panel:visible')).toContainText('git clone');
    await page.reload();
    await expect(page.getByRole('radio', { name: 'Online install' })).toBeChecked();
  }
});
