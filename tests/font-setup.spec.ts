import { expect, test } from '@playwright/test';

const upstream = 'https://github.com/ryanoasis/nerd-fonts';
const version = 'v3.5.1';
const filename = 'JetBrainsMonoNerdFontMono-Regular.ttf';
const font = `${upstream}/raw/refs/tags/${version}/patched-fonts/JetBrainsMono/Ligatures/${filename}`;
const archive = `${upstream}/releases/download/${version}/JetBrainsMono.zip`;
const systems = ['Linux', 'macOS', 'Windows'];

test.use({ reducedMotion: 'reduce' });

for (const root of ['/', '/en/']) {
  const en = root === '/en/';
  const url = root + 'guide/start/#nerd-fonts';

  test(root + ' 本地字体配置可键盘切换，每个系统只有三步', async ({ page }) => {
    const downloads: string[] = [];
    page.on('request', request => {
      if (request.url().startsWith(upstream)) downloads.push(request.url());
    });
    await page.goto(url);
    const block = page.locator('.font-instructions');
    const preview = page.locator('.level-h2:has(#nerd-fonts) + p');
    await expect(preview).toContainText('7');
    await expect(preview).toContainText(en ? 'General → Icon Style → Nerd Fonts' : '通用设置 → 图标样式 → Nerd Fonts');
    await expect(preview).toContainText(en ? 'Use Nerd Fonts' : '使用此样式');
    await expect(preview).not.toContainText('**');
    await expect(block.locator('.local-device')).toContainText(en ? 'computer displaying your terminal' : '显示终端的电脑');
    await expect(block.locator('.local-device')).toContainText('SSH');
    const tabs = block.getByRole('tab');
    await expect(tabs).toHaveText(systems);
    await block.getByRole('tab', { selected: true }).press('Home');
    for (const [i, name] of systems.entries()) {
      const tab = block.getByRole('tab', { name });
      if (i > 0) await page.keyboard.press('ArrowRight');
      await expect(tab).toBeFocused();
      await expect(tab).toHaveAttribute('aria-selected', 'true');
      const panel = block.getByRole('tabpanel');
      await expect(panel).toHaveCount(1);
      await expect(panel).toHaveAccessibleName(name);
      const steps = panel.locator('ol > li');
      await expect(steps).toHaveCount(3);
      await expect(steps.first().getByRole('link')).toHaveAttribute('href', font);
      await expect(steps.first().getByRole('link')).toHaveAttribute('download', filename);
      await expect(steps.first()).toContainText('JetBrainsMono Nerd Font Mono · Regular');
      await expect(steps.first()).toContainText('.ttf');
      const install = en ? ['fc-cache -f', 'Font Book', 'Right-click'] : ['fc-cache -f', '字体册', '右键'];
      await expect(steps.nth(1)).toContainText(install[i]);
      await expect(steps.last()).toContainText('JetBrainsMono Nerd Font Mono');
      await expect(steps.last()).toContainText((en ? ['GNOME Terminal', 'Profiles', 'Windows Terminal'] : ['GNOME', '描述文件', 'Windows 终端'])[i]);
    }
    const extra = block.locator('details');
    await expect(extra.locator('a')).toBeHidden();
    await extra.locator('summary').click();
    await expect(extra.getByRole('link')).toHaveAttribute('href', archive);
    expect(downloads).toHaveLength(0);
    await expect(page).toHaveURL(url);
  });

  test(root + ' 手机字体入口与三个系统页签无裁切', async ({ page }) => {
    await page.setViewportSize({ width: 320, height: 568 });
    await page.goto(root + '#install');
    const notice = page.locator('.font-setup');
    await expect(notice).toBeInViewport({ ratio: 1 });
    await notice.click();
    const block = page.locator('.font-instructions');
    for (const width of [320, 390, 768, 1024, 1440]) {
      await page.setViewportSize({ width, height: 800 });
      for (const name of systems) {
        const tab = block.getByRole('tab', { name });
        await tab.click();
        const link = block.getByRole('tabpanel').getByRole('link');
        await expect(link).toHaveAttribute('href', font);
        expect((await tab.boundingBox())!.height).toBeGreaterThanOrEqual(44);
        expect((await link.boundingBox())!.height).toBeGreaterThanOrEqual(44);
        expect(await block.evaluate(el => [document.documentElement, el, ...el.querySelectorAll('ol, li, a, .tablist-wrapper')]
          .every(child => !child.clientWidth || child.scrollWidth <= child.clientWidth + 1)), name + width).toBe(true);
      }
    }
  });
}

for (const [agent, platform] of [
  ['X11; Linux x86_64', 'Linux'], ['Macintosh; Intel Mac OS X 10_15_7', 'macOS'], ['Windows NT 10.0; Win64; x64', 'Windows'],
]) {
  test('按本地电脑预选字体页签，切换语言时保留手动选择 · ' + platform, async ({ browser, baseURL }) => {
    const page = await browser.newPage({ baseURL, userAgent: 'Mozilla/5.0 (' + agent + ')', reducedMotion: 'reduce' });
    try {
      await page.goto('/guide/start/#nerd-fonts');
      const selected = page.getByRole('tab', { selected: true });
      await expect(selected).toHaveText(platform);
      await expect(page.locator('#nerd-fonts')).toBeInViewport();
      const choice = platform === 'Linux' ? 'Windows' : 'Linux';
      await page.getByRole('tab', { name: choice }).click();
      await page.locator('[data-site-language]').click();
      await expect(page).toHaveURL('/en/guide/start/#nerd-fonts');
      await expect(selected).toHaveText(choice);
    } finally {
      await page.close();
    }
  });
}

test('重复选择演示默认的 Nerd Fonts 可进入教程，键盘阅读时提示不会消失', async ({ page }) => {
  await page.clock.install();
  await page.goto('/#demo');
  const toggle = page.locator('[data-action=icons]');
  await toggle.press('Enter');
  await page.getByRole('menuitemradio', { name: /Nerd Fonts/ }).press('Enter');
  const link = page.locator('[data-icon-font-note] a');
  await expect(link).toBeVisible();
  await page.keyboard.press('Tab');
  await expect(link).toBeFocused();
  await page.clock.runFor(6000);
  await expect(link).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(link).toBeHidden();
  await expect(toggle).toBeFocused();
  await toggle.click();
  await page.getByRole('menuitemradio', { name: /Nerd Fonts/ }).click();
  await link.click();
  await expect(page).toHaveURL('/guide/start/#nerd-fonts');
});

test.describe('无脚本访问', () => {
  test.use({ javaScriptEnabled: false });
  test('仍可从安装区看到三种本地字体安装说明', async ({ page }) => {
    await page.goto('/#install');
    await page.locator('.font-setup').click();
    await expect(page.locator('.font-instructions .platform-name:visible')).toHaveText(systems);
    await expect(page.locator('.font-instructions .download:visible')).toHaveCount(3);
  });
});
