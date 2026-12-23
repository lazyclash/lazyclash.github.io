import { test, expect } from '@playwright/test';

test.use({ reducedMotion: 'reduce' });

for (const root of ['/', '/en/']) {
  const en = root === '/en/';
  const guide = root + 'guide/';

  test(root + ' 首页和导航保持精简，代理范围对照在权限文档中', async ({ page }) => {
    await page.goto(root);
    await expect(page.locator('#features, .nav-page[href*="#features"], .hero .platform')).toHaveCount(0);
    await expect(page.locator('.samples')).toHaveCount(0);
    await expect(page.locator('.hero a')).toHaveCount(2);
    await expect(page.locator('.hero .intro p')).toHaveCount(1);
    for (const width of [320, 390, 768, 1280]) {
      await page.setViewportSize({ width, height: 800 });
      await page.evaluate(() => document.fonts.ready);
      const lines = await page.locator('.hero .intro p').evaluate(el =>
        Math.round(el.clientHeight / parseFloat(getComputedStyle(el).lineHeight)));
      expect(lines, 'tagline width ' + width).toBe(1);
    }
    await page.goto(guide + 'permissions/');
    await expect(page.locator('.nav-page[href*="#features"]')).toHaveCount(0);
    const table = page.locator('.sl-markdown-content table').filter({ hasText: 'UID' });
    await expect(table.locator('th')).toHaveText(en
      ? ['Method', 'Scope', 'Access'] : ['方式', '生效范围', '所需权限']);
    await expect(table.locator('tbody tr a')).toHaveText(en
      ? ['Shell proxy', 'User TUN', 'Host TUN'] : ['终端代理', '用户 TUN', '整机 TUN']);
    await expect(table.locator('tbody tr td:last-child')).toHaveText(en
      ? ['No sudo', 'One-time sudo authorization', 'Root confirmation in the system instance']
      : ['无需 sudo', '首次用 sudo 授权', 'root 在系统实例中确认']);
    await table.locator('tbody tr a').nth(1).click();
    await expect(page.locator(en ? '#enable-user-tun' : '#用户首次开启')).toBeInViewport();
  });

  test(root + ' 连接示例留在排障指南，仍可用键盘比较规则并进入演示', async ({ page }) => {
    await page.goto(root);
    await page.locator('.trace-tip').click();
    await expect(page.locator(en ? '#check-the-matching-rule' : '#规则为什么这样匹配')).toBeInViewport();
    const sample = page.getByRole('radio', { name: 'GitHub' });
    await sample.focus();
    const route = page.locator('.samples .path:visible');
    await expect(route).toHaveCount(1);
    await expect(route).toContainText('DomainSuffix(github.com)');
    await expect(route).toContainText('PROXY');
    await page.keyboard.press('ArrowRight');
    await expect(route).toContainText('RuleSet(google_domain)');
    await expect(route).toContainText('AUTO');
    await page.keyboard.press('ArrowRight');
    await expect(route).toContainText('DIRECT');
    await expect(route).not.toContainText('PROXY');
    await page.keyboard.press('ArrowRight');
    await expect(sample).toBeChecked();
    await page.locator('.sl-markdown-content [href$="#demo/trace"]').click();
    await expect(page.locator('.tours')).toHaveAttribute('data-playing', 'trace');
    await expect(page.locator('.tour-caption')).toBeInViewport();
  });

  test(root + ' 文档入口包含所有指南和五个可定位的上手步骤', async ({ page }) => {
    await page.goto(root);
    await page.locator('.guide-link').click();
    await expect(page).toHaveURL(guide);
    const navigation = page.locator('nav.sidebar');
    await expect(navigation.locator('summary')).toHaveCount(5);
    const topics = await navigation.locator('a:not([aria-current])').evaluateAll(links =>
      links.map(a => a.getAttribute('href')).sort());
    const cards = await page.locator('main .guide-list a, .start-path .lead a:first-child')
      .evaluateAll(links => links.map(a => a.getAttribute('href')).sort());
    expect(cards).toEqual(topics);
    await expect(page.locator('.start-path ol a')).toHaveCount(5);
    await page.locator('.start-path ol a').last().click();
    await expect(page.locator(en ? '#verify-the-proxy' : '#验证代理是否生效')).toBeInViewport();
    await page.locator('.trail a').click();
    await expect(page).toHaveURL(guide);
    await page.locator('.guide-list a[href$="/nodes/"]').click();
    await page.locator('.sl-markdown-content a[href$="#demo/nodes"]').click();
    await expect(page.locator('.tours')).toHaveAttribute('data-playing', 'nodes');
    await expect(page).toHaveURL(root + '#demo/nodes');
  });

  test(root + ' 小屏可展开常见问题，截图能放大、滚动和退出且焦点不丢失', async ({ page }) => {
    await page.setViewportSize({ width: 360, height: 740 });
    await page.goto(root + '#questions');
    const question = page.locator('#questions details').first();
    await question.locator('summary').press('Enter');
    await expect(question.locator('p')).toBeVisible();
    await question.locator('a').click();
    await expect(page.locator(en ? '#install-the-core' : '#安装内核')).toBeInViewport();
    const image = page.locator('.guide-image');
    await image.scrollIntoViewIfNeeded();
    await image.focus();
    const scrollPosition = await page.evaluate(() => scrollY);
    await page.keyboard.press('Enter');
    const viewer = page.locator('.image-viewer');
    await expect(viewer).toBeVisible();
    await expect(viewer.locator('img')).toBeInViewport({ ratio: .99 });
    await expect(viewer.locator('a')).toHaveAttribute('href', (await image.getAttribute('href'))!);
    await viewer.locator('[data-zoom]').click();
    expect(await viewer.locator('.image-scroll').evaluate(el => el.scrollWidth > el.clientWidth)).toBe(true);
    await page.keyboard.press('Escape');
    await expect(viewer).toBeHidden();
    await expect(image).toBeFocused();
    expect(await page.evaluate(() => scrollY)).toBe(scrollPosition);
    await image.click();
    await expect(viewer.locator('[data-zoom]')).toHaveAttribute('aria-pressed', 'false');
    await viewer.locator('[data-close]').click();
    await expect(viewer).toBeHidden();
  });

  test(root + ' 手机上可先阅读脚本再复制安装命令，两处触控区域独立', async ({ page }) => {
    await page.goto(guide + 'start/');
    await page.evaluate(() => document.fonts.ready);
    for (const width of [320, 360, 390, 430]) {
      await page.setViewportSize({ width, height: 780 });
      const launch = page.locator('.launch.online');
      const script = launch.locator('.script');
      const copy = launch.locator('> .command [data-install-copy]');
      await expect(script).toHaveAttribute('href', root + 'install.sh');
      const linkBox = (await script.boundingBox())!;
      const copyBox = (await copy.boundingBox())!;
      expect(Math.min(linkBox.height, copyBox.height, copyBox.width)).toBeGreaterThanOrEqual(44);
      expect(linkBox.x + linkBox.width).toBeLessThan(copyBox.x);
      const command = launch.locator('> .command code');
      expect((await command.boundingBox())!.y).toBeGreaterThan(copyBox.y + copyBox.height);
      if (width >= 390) {
        const lines = await command.evaluate(el => Math.round(el.clientHeight / parseFloat(getComputedStyle(el).lineHeight)));
        expect(lines).toBe(2);
      }
    }
  });

  test(root + ' 三列表格随窄屏重排，标签取自相应语言的列名', async ({ page }) => {
    await page.setViewportSize({ width: 320, height: 568 });
    await page.goto(guide + 'permissions/');
    const table = page.locator('.sl-markdown-content table').filter({ hasText: '~/.local/share/lazyclash' });
    const headers = await table.locator('th').allTextContents();
    expect(headers.length).toBe(3);
    await expect(table.locator('tbody tr:first-child td').last()).toHaveCSS('display', 'block');
    for (const row of await table.locator('tbody tr').all()) {
      expect(await row.locator('td').evaluateAll(cells => cells.map(c => c.getAttribute('data-column')))).toEqual(headers);
    }
    await expect(table).toContainText('~/.local/share/lazyclash');
    await expect(table).toContainText('/var/lib/lazyclash/lazyclash-mihomo');
    await page.setViewportSize({ width: 1280, height: 800 });
    await expect(table.locator('tbody tr:first-child td').last()).toHaveCSS('display', 'table-cell');
  });
}

test('从英文返回中文时区分快捷键与命令行的同名诊断章节', async ({ page }) => {
  for (const [slug, section] of [['shortcuts', '查看状态与诊断'], ['cli', '状态与诊断']]) {
    await page.goto('/en/guide/' + slug + '/#status-and-diagnostics');
    await page.locator('[data-site-language]').click();
    await expect(page.locator('#' + section)).toBeInViewport();
    expect(decodeURIComponent(new URL(page.url()).hash)).toBe('#' + section);
  }
});

test('切换语言后保持排障章节的示例选择', async ({ page }) => {
  await page.goto('/guide/troubleshoot/#规则为什么这样匹配');
  await page.getByRole('radio', { name: 'Google' }).check();
  await page.locator('header [data-site-language]').click();
  await expect(page).toHaveURL('/en/guide/troubleshoot/#check-the-matching-rule');
  await expect(page.getByRole('radio', { name: 'Google' })).toBeChecked();
  await expect(page.locator('.samples .path:visible')).toContainText('Singapore 02');
});

test('切换语言后保持使用方式位置和展开的问答', async ({ page }) => {
  await page.goto('/#usage');
  await page.locator('header [data-site-language]').click();
  await expect(page).toHaveURL('/en/#usage');
  await page.locator('.nav-page[href="#questions"]').click();
  const summary = page.locator('#questions summary').nth(2);
  await summary.click();
  await page.locator('header [data-site-language]').click();
  await expect(page).toHaveURL('/#questions');
  await expect(summary).toBeInViewport();
  await expect(page.locator('#questions details').nth(2)).toHaveJSProperty('open', true);
});

test.describe('静态页面', () => {
  test.use({ javaScriptEnabled: false });
  test('首页与指南的内部链接均指向本语言已有的页面和锚点', async ({ page, request }) => {
    const xml = await (await request.get('/sitemap-0.xml')).text();
    const paths = Array.from(xml.matchAll(/<loc>([^<]+)<\/loc>/g), match => new URL(match[1]).pathname);
    const anchors = new Map<string, Set<string>>();
    const links: { from: string; to: string; hash: string }[] = [];
    for (const path of paths) {
      const response = await page.goto(path, { waitUntil: 'domcontentloaded' });
      expect(response?.status(), path).toBe(200);
      const { ids, targets } = await page.evaluate(() => ({
        ids: Array.from(document.querySelectorAll('[id]'), el => el.id),
        targets: Array.from(document.links)
          .filter(a => a.origin === location.origin && !a.hasAttribute('hreflang') && a.pathname.endsWith('/'))
          .map(a => ({ from: location.pathname, to: a.pathname, hash: decodeURIComponent(a.hash.slice(1)) })),
      }));
      anchors.set(path, new Set(ids));
      links.push(...targets);
    }
    expect(links.length).toBeGreaterThan(0);
    const broken = links.filter(({ from, to, hash }) =>
      from.startsWith('/en/') !== to.startsWith('/en/') ||
      !anchors.has(to) || (hash && !anchors.get(to)?.has(hash)));
    expect(broken).toEqual([]);
  });
});
