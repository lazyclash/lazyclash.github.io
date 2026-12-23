import { test, expect } from '@playwright/test';

test.use({ reducedMotion: 'reduce' });

test('Nerd Fonts 是默认值，可切换基础图标并在重置后恢复推荐样式', async ({ page }) => {
  await page.goto('./#demo/2');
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
  await expect(fontNote).toContainText('客户端使用 Nerd Fonts 时，需要本地终端支持');
  await expect(fontNote.getByRole('link', { name: '查看字体配置' })).toHaveAttribute('href', '/guide/start/#nerd-fonts');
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
  await page.getByRole('menuitem', { name: '基础', exact: true }).click();
  await expect(style).toContainText('基础');
  await expect(fontNote).toBeHidden();
  await demo.press('2');
  await expect(demo.locator('.mdi:visible')).toHaveCount(0);
  await expect(sort.locator('.basic-glyph')).toHaveText('ms');
  await demo.press('1');
  await expect(demo.locator('[data-adjust]:visible')).toHaveCount(3);
  await expect(demo.locator('.network-status:visible')).toHaveCount(0);
  await expect(demo.locator('[data-adjust] .basic-glyph').first()).toHaveText('⚙︎');
  await demo.locator('#reset-demo').click();
  await expect(iconToggle).toContainText('Nerd Fonts');
  await expect(sort.locator('.mdi:visible')).toHaveCount(1);
});

test('侧边栏的代理、规则和日志图标与 TUI 一致，选中规则时显示实心图标', async ({ page }) => {
  await page.goto('./#demo/2');
  const nav = page.locator('#demo-nav');
  const icon = (id: number) => nav.locator(`[data-page="${id}"] .mdi:visible use`);
  await expect(icon(2)).toHaveAttribute('href', '#mdi-f059f');
  await expect(icon(5)).toHaveAttribute('href', '#mdi-f09be');
  await nav.locator('[data-page="5"]').click();
  await expect(icon(5)).toHaveAttribute('href', '#mdi-f09bb');
  await nav.locator('[data-page="6"]').click();
  await expect(icon(5)).toHaveAttribute('href', '#mdi-f09be');
  await expect(icon(6)).toHaveAttribute('href', '#mdi-f018d');
});

test('切换语言保留 Nerd Fonts，可从英文设置切回基础样式', async ({ page }) => {
  await page.goto('./#demo/7');
  const style = page.locator('[data-setting=icons]');
  await expect(style).toContainText('Nerd Fonts');
  await page.locator('.topbar [data-site-language]').click();
  await expect(style).toContainText('Nerd Fonts');
  await expect(page.locator('.sections [data-page] .mdi:visible')).toHaveCount(7);
  await style.click();
  await page.getByRole('menuitem', { name: 'Basic', exact: true }).click();
  await expect(style).toContainText('Basic');
  await expect(page.locator('.terminal .mdi:visible')).toHaveCount(0);
});

test.describe('手机图标', () => {
  test.use({ viewport: { width: 320, height: 720 }, isMobile: true, hasTouch: true, locale: 'en' });
  test('窄屏默认 Nerd Fonts，可切换基础图标并查看字体说明', async ({ page }) => {
    await page.goto('./en/#demo/2');
    const nav = page.locator('.touch-nav');
    await expect(nav.locator('.mdi:visible')).toHaveCount(5);
    await expect(nav.locator('[data-jump="2"] .mdi:visible use')).toHaveAttribute('href', '#mdi-f059f');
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
    await page.getByRole('menuitem', { name: 'Nerd Fonts', exact: true }).tap();
    await expect(nav.locator('.mdi:visible')).toHaveCount(5);
    await page.locator('.tools [data-action=help]').tap();
    await page.getByRole('link', { name: 'Set up Nerd Fonts' }).tap();
    await expect(page).toHaveURL(/\/en\/guide\/start\/#nerd-fonts$/);
    await expect(page.locator('#nerd-fonts')).toBeInViewport();
  });
});

for (const path of ['./', './en/']) {
  test(path + ' 概览刷新当前订阅，设置页共享开关和下拉图标', async ({ page }) => {
    await page.clock.install();
    await page.goto(path + '#demo/1');
    await page.clock.pauseAt(new Date(Date.now() + 1000));
    const demo = page.locator('#demo');
    await expect(demo.locator('[data-adjust=proxy] use')).toHaveAttribute('href', '#mdi-f0493');
    await expect(demo.locator('.network-status .mdi')).toHaveCount(0);
    await demo.locator('[data-action=group]').click();
    await demo.getByRole('menuitem', { name: 'PROXY', exact: true }).click();
    const picker = demo.locator('#route-members');
    await demo.locator('[data-action=member]').click();
    await picker.locator('input').fill('no-match');
    await expect(picker.getByRole('option')).toHaveCount(0);
    await picker.locator('[data-clear-search]').click();
    await expect(picker.locator('input')).toBeFocused();
    await expect(picker.locator('[aria-selected=true] use')).toHaveAttribute('href', '#mdi-f012c');
    await page.keyboard.press('Escape');
    const refresh = demo.locator('[data-refresh-profile]');
    await refresh.click();
    await expect(refresh.locator('.demo-spinner')).toBeVisible();
    await demo.press('3');
    await expect(demo.locator('.sub-actions .demo-spinner')).toHaveCount(1);
    await page.clock.runFor(500);
    await expect(refresh.locator('use')).toHaveAttribute('href', '#mdi-f0450');
    const age = path === './' ? '刚刚' : 'Just now';
    await expect(demo.locator('[data-age]')).toHaveText(age);
    await expect(demo.locator('[data-sub="0"] [data-updated]')).toHaveText(age);
    await expect(demo.locator('[data-sub="1"] [data-updated]')).not.toHaveText(age);
    await demo.press('7');
    await demo.locator('[data-switch=proxy]').click();
    await expect(demo.locator('[data-action=proxy]')).toBeChecked();
    await expect(demo.locator('[data-switch=desktop]')).toBeDisabled();
    await demo.locator('[data-switch=tun]').click();
    await page.keyboard.press('Escape');
    await expect(demo.locator('[data-switch=tun]')).not.toBeChecked();
    const theme = demo.locator('[data-setting=theme]');
    const arrow = theme.locator('.mdi:visible use');
    await expect(arrow).toHaveAttribute('href', '#mdi-f035d');
    await theme.click();
    await expect(arrow).toHaveAttribute('href', '#mdi-f0360');
    await expect(demo.locator('.demo-context-menu [aria-checked=true] use')).toHaveAttribute('href', '#mdi-f012c');
    await page.keyboard.press('Escape');
    await expect(arrow).toHaveAttribute('href', '#mdi-f035d');
    await page.evaluate(() => {
      Object.defineProperty(navigator, 'clipboard', { value: {
        writeText: async (text: string) => { document.body.dataset.copied = text; },
      } });
    });
    await demo.locator('[data-setting=copy]').click();
    await expect(page.locator('body')).toHaveAttribute('data-copied', 'http://127.0.0.1:7897');
  });

  test(path + ' 菜单图标、集合、排序方向与各页清空搜索控件', async ({ page }) => {
    await page.goto(path + '#demo/3');
    const demo = page.locator('#demo');
    await demo.locator('.sub-actions').nth(1).locator('button').last().click();
    const icons = demo.locator('.demo-context-menu .mdi:visible use');
    expect(await icons.evaluateAll(uses => uses.map(use => use.getAttribute('href')))).toEqual(
      ['f012c', 'f102b', 'f03cc', 'f1542', 'f0450', 'f0493', 'f0156'].map(code => '#mdi-' + code));
    await page.keyboard.press('Escape');
    for (const n of [2, 4, 5, 6]) {
      await demo.press(String(n));
      const pane = demo.locator('[data-pane="' + n + '"]');
      if (n === 2 || n === 5) {
        await expect(pane.locator('.page-actions .demo-symbol use')).toHaveAttribute('href', '#mdi-f0328');
      }
      if (n === 4) {
        const col = pane.locator('[data-sort="3"]');
        await col.click();
        await expect(col).toHaveText(/▼$/);
        await col.click();
        await expect(col).toHaveText(/▲$/);
      }
      if (n === 6) {
        await pane.locator('[data-pause-logs]').click();
        await expect(pane.locator('.tool-status button:visible use')).toHaveAttribute('href', '#mdi-f0045');
      }
      await page.keyboard.press('/');
      const clear = pane.locator('[data-clear-search]');
      const input = pane.locator('input');
      await expect(clear).toBeHidden();
      await input.fill('test');
      await expect(clear.locator('use')).toHaveAttribute('href', '#mdi-f0156');
      await clear.click();
      await expect(clear).toBeHidden();
      await expect(input).toBeFocused();
      await expect(input).toHaveValue('');
    }
  });
}
