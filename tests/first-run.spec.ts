import { test, expect } from '@playwright/test';

test.beforeEach(async ({ page }) => {
  await page.clock.install({ time: new Date('2026-12-01T10:00:00Z') });
  await page.clock.pauseAt(new Date('2026-12-01T10:00:01Z'));
});

test('查询期间切换语言和底栏不退出，不重置选项或焦点', async ({ page }) => {
  await page.goto('./#demo/start');
  const setup = page.locator('.setup-screen');
  const hints = setup.locator('.setup-hints');
  await page.keyboard.press('Enter');
  await page.keyboard.press('l');
  await expect(setup).toHaveAttribute('data-stage', 'checking');
  await expect(setup).toContainText('Checking version…');
  await page.keyboard.press('Control+t');
  await expect(hints).toBeHidden();
  await page.clock.runFor(800);
  const download = setup.locator('[data-setup=download]');
  await expect(download).toBeFocused();
  await expect(download).toHaveText('Download and install');
  await page.keyboard.press('Control+t');
  await expect(hints).toBeVisible();
  await page.keyboard.press('Tab');
  const source = setup.locator('[data-setup=source]');
  await expect(source).toBeFocused();
  await page.keyboard.press('Enter');
  await page.keyboard.press('ArrowDown');
  await page.keyboard.press('Enter');
  const tag = setup.locator('input[data-setup=specific]');
  await expect(tag).toBeFocused();
  await tag.fill('v1.19.32');
  await page.keyboard.press('Shift+Tab');
  await expect(setup.locator('[data-setup=method]')).toBeFocused();
  await page.keyboard.press('Shift+L');
  await expect(tag).toHaveValue('v1.19.32');
  await expect(source).toContainText('指定版本');
  await setup.locator('[data-setup=method]').click();
  await page.getByRole('menuitem', { name: '指定代理' }).click();
  const address = setup.locator('[data-setup=address]');
  await expect(address).toBeFocused();
  await address.pressSequentially('http://localhost:7890');
  await address.press('Enter');
  await expect(download).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(setup.locator('.transfer')).toContainText('v1.19.32');
  await expect(setup.locator('.transfer')).toContainText('指定代理');
  await page.keyboard.press('Control+t');
  await page.keyboard.press('Tab');
  await expect(setup.locator('[data-setup=cancel]')).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(hints).toBeVisible();
  await expect(setup.locator('[data-source-hint]')).toContainText('已取消安装');
  await expect(address).toHaveValue('http://localhost:7890');
  await page.clock.runFor(10000);
  await expect(download).toBeFocused();
  await page.keyboard.press('Enter');
  await page.clock.runFor(4200);
  await expect(address).toHaveValue('');
  await page.keyboard.press('Enter');
  await expect(page.locator('[data-core-version]')).toHaveText('v1.19.32');
  await expect(page.locator('[data-setting=version]')).toContainText('v1.19.32');
  await page.locator('#reset-demo').click();
  await expect(page.locator('[data-core-version]')).toHaveText('v1.19.33');
});

test('本地内核只模拟复制和校验，键盘输入不触发快捷键', async ({ page }) => {
  await page.goto('./en/#demo/start');
  const setup = page.locator('.setup-screen');
  await setup.locator('[data-setup=source]').click();
  await page.getByRole('menuitem', { name: 'Local core' }).click();
  const path = setup.locator('input[data-setup=local]');
  await expect(path).toBeFocused();
  await expect(setup.locator('[data-setup=method]')).toBeHidden();
  await path.pressSequentially('/opt/lLq/mihomo');
  await expect(path).toHaveValue('/opt/lLq/mihomo');
  await path.press('Enter');
  await expect(setup).toHaveAttribute('data-stage', 'verify');
  await page.clock.runFor(1100);
  await expect(setup).toHaveAttribute('data-stage', 'result');
  await expect(setup.locator('[data-setup=details]')).toBeHidden();
  await expect(setup.locator('[data-setup=start]')).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(setup).toBeHidden();
  await expect(page.locator('#demo')).toHaveAttribute('data-running', 'true');
});

test('GeoData 按文件更新，暂停时冻结，成功后可用键盘查看详情', async ({ page }) => {
  await page.goto('./#demo/start');
  const setup = page.locator('.setup-screen');
  const count = setup.locator('[data-downloaded]');
  await page.clock.runFor(4100);
  await expect(count).toHaveText('已下载 0/4');
  await expect(setup.locator('.geo progress').first()).toHaveJSProperty('value', 50);
  await page.clock.runFor(750);
  await expect(count).toHaveText('已下载 2/4');
  const pause = page.locator('[data-tour-pause]');
  await pause.click();
  await page.clock.runFor(5000);
  await expect(count).toHaveText('已下载 2/4');
  await pause.click();
  await page.clock.runFor(700);
  await expect(count).toHaveText('已下载 4/4');
  await expect(setup.locator('#demo-setup-title')).toHaveText('正在准备 GeoData');
  await page.clock.runFor(400);
  await page.keyboard.press('Shift+Tab');
  await expect(setup.locator('[data-setup=import]')).toBeFocused();
  await page.keyboard.press('Shift+Tab');
  const details = setup.locator('[data-setup=details]');
  await expect(details).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(setup.locator('#setup-files [data-complete]:visible')).toHaveCount(4);
  await page.clock.runFor(6000);
  await page.keyboard.press('Enter');
  await expect(setup.locator('#setup-files')).toBeHidden();
  await page.keyboard.press('Escape');
  await expect(setup).toBeHidden();
  await expect(page.locator('.terminal')).toHaveAttribute('data-page', '1');
});

for (const [path, width] of [['./', 320], ['./en/', 375]] as const) {
  test(path + ' 窄屏保留安装勾号，取消 GeoData 后可继续导入或启动', async ({ page }) => {
    await page.setViewportSize({ width, height: 720 });
    await page.goto(path + '#demo/start');
    const setup = page.locator('.setup-screen');
    await page.clock.runFor(4900);
    await expect(setup.locator('.geo strong [data-glyph]')).toBeVisible();
    await expect(setup.locator('.geo [data-file-bytes]:visible')).toHaveCount(0);
    if (width === 320) await page.keyboard.press('Escape');
    else await setup.locator('[data-setup=cancel]').click();
    await page.clock.runFor(5000);
    await expect(setup).toHaveAttribute('data-stage', 'result');
    await expect(setup.locator('[data-setup=start]')).toBeFocused();
    await expect(setup.locator('[data-incomplete]').last()).toContainText(/设置|Settings/);
    await expect(setup.locator('[data-canceled]:visible')).toHaveCount(4);
    await expect(setup.locator('.ready')).toBeHidden();
    expect(await setup.locator('.setup-body').evaluate(el => el.scrollWidth - el.clientWidth)).toBeLessThanOrEqual(1);
    if (width === 320) {
      await page.keyboard.press('ArrowLeft');
      await page.keyboard.press('Enter');
      await page.clock.runFor(700);
      await expect(page.locator('[data-pane="3"]')).toHaveAttribute('data-import', 'empty');
    } else {
      await page.keyboard.press('Enter');
      await expect(page.locator('#demo')).toHaveAttribute('data-running', 'true');
    }
  });
}
