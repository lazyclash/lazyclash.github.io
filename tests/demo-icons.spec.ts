import { test, expect } from '@playwright/test';

test.use({ reducedMotion: 'reduce' });

test('Nerd Fonts 是默认值，可切换基础图标并在重置后恢复推荐样式', async ({ page }) => {
  await page.goto('./zh/#demo/2');
  const demo = page.locator('#demo');
  const iconToggle = demo.locator('[data-action=icons]');
  await expect(iconToggle).toContainText('Nerd Fonts');
  const sort = demo.locator('[data-px=sort]:visible').first();
  const overview = demo.locator('.sections [data-page="1"]');
  await expect(overview.locator('.mdi:visible use')).toHaveAttribute('href', '#mdi-f0a1d');
  await iconToggle.click();
  const iconMenu = demo.locator('[data-icon-style-popover]');
  await expect(iconMenu).toBeVisible();
  await expect(iconMenu.getByRole('menuitemradio', { name: /Nerd Fonts/ })).toBeFocused();
  await expect(iconMenu.getByRole('menuitemradio', { name: /基础图标/ })).toContainText('无本地字体时使用');
  await page.keyboard.press('ArrowDown');
  await expect(iconMenu.getByRole('menuitemradio', { name: /基础图标/ })).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(iconToggle).toContainText('基础');
  await expect(overview.locator('.mdi:visible')).toHaveCount(0);
  await iconToggle.click();
  await iconMenu.getByRole('menuitemradio', { name: /Nerd Fonts/ }).click();
  const fontNote = demo.locator('[data-icon-font-note]');
  await expect(fontNote).toBeVisible();
  await expect(fontNote).toContainText('需要在本地终端安装 Nerd Fonts');
  await expect(fontNote.getByRole('link', { name: '查看字体配置' })).toHaveAttribute('href', '//zh/guide/start/#nerd-fonts');
  await expect(fontNote).toBeHidden({ timeout: 6000 });
  await expect(overview.locator('.mdi:visible use')).toHaveAttribute('href', '#mdi-f0a1d');
  for (const code of ['f04bf', 'f1148', 'f04c5']) {
    await expect(sort.locator('.mdi use')).toHaveAttribute('href', '#mdi-' + code);
    expect(await sort.locator('svg').evaluate(svg => (svg as SVGSVGElement).getBBox().width)).toBeGreaterThan(0);
    if (code !== 'f04c5') await sort.click();
  }
  await overview.click();
  await expect(overview.locator('.mdi:visible use')).toHaveAttribute('href', '#mdi-f056e');
  await demo.press('7');
  const style = demo.locator('[data-setting=icons]');
  await expect(style).toContainText('Nerd Fonts');
  await style.click();
  await expect(style).toContainText('基础');
  await expect(fontNote).toBeHidden();
  await demo.press('2');
  await expect(demo.locator('.mdi:visible')).toHaveCount(0);
  await expect(sort.locator('.basic-glyph')).toHaveText('ms');
  await demo.press('1');
  await expect(demo.locator('[data-adjust]:visible')).toHaveCount(0);
  await demo.locator('#reset-demo').click();
  await expect(iconToggle).toContainText('Nerd Fonts');
  await expect(sort.locator('.mdi:visible')).toHaveCount(1);
});

test('切换语言保留 Nerd Fonts，可从英文设置切回基础样式', async ({ page }) => {
  await page.goto('./zh/#demo/7');
  const style = page.locator('[data-setting=icons]');
  await expect(style).toContainText('Nerd Fonts');
  await page.locator('.topbar [data-site-language]').click();
  await expect(style).toContainText('Nerd Fonts');
  await expect(page.locator('.sections [data-page] .mdi:visible')).toHaveCount(7);
  await style.click();
  await expect(style).toContainText('Basic');
  await expect(page.locator('.terminal .mdi:visible')).toHaveCount(0);
});

test.describe('手机图标', () => {
  test.use({ viewport: { width: 320, height: 720 }, isMobile: true, hasTouch: true, locale: 'en' });
  test('窄屏默认 Nerd Fonts，可切换基础图标并查看字体说明', async ({ page }) => {
    await page.goto('./#demo/2');
    const nav = page.locator('.touch-nav');
    await expect(nav.locator('.mdi:visible')).toHaveCount(5);
    await expect(nav.getByRole('button')).toHaveText(['Overview', 'Proxies', 'Profiles', 'Connections', 'More']);
    expect(await nav.getByRole('button').evaluateAll(items => items.every(el =>
      el.clientHeight >= 44 && el.scrollWidth <= el.clientWidth))).toBe(true);
    await page.locator('[data-action=icons]').tap();
    const iconMenu = page.locator('[data-icon-style-popover]');
    await expect(iconMenu).toBeVisible();
    await expect(iconMenu.getByRole('menuitemradio', { name: /Nerd Fonts/ })).toContainText('Recommended');
    await iconMenu.getByRole('menuitemradio', { name: /Basic icons/ }).tap();
    await expect(nav.locator('.mdi:visible')).toHaveCount(0);
    await nav.locator('[data-jump=more]').tap();
    await page.locator('.sections [data-page="7"]').tap();
    await page.locator('[data-setting=icons]').tap();
    await expect(nav.locator('.mdi:visible')).toHaveCount(5);
    await page.locator('.tools [data-action=help]').tap();
    await page.getByRole('link', { name: 'Set up Nerd Fonts' }).tap();
    await expect(page).toHaveURL(/guide\/start\/#nerd-fonts$/);
    await expect(page.locator('#nerd-fonts')).toBeInViewport();
  });
});
