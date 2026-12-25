import { expect, test, type Locator, type Page } from '@playwright/test';

async function open(page: Page, path = './') {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.clock.install();
  await page.goto(path);
  await page.evaluate(() => document.fonts.ready);
  await expect(page.locator('.overview [data-node]')).not.toBeEmpty();
}

test('桌面跳转到安装区时导航不会截住上一段的链接', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  for (const width of [1024, 1280, 1440, 1920]) {
    await page.setViewportSize({ width, height: 900 });
    await page.goto('./');
    await page.evaluate(() => document.fonts.ready);
    await page.locator('.hero .primary').click();
    const bar = (await page.locator('.topbar').boundingBox())!;
    const link = (await page.locator('.facts a').first().boundingBox())!;
    expect(link.y + link.height).toBeLessThanOrEqual(bar.y + bar.height);
    await expect(page.locator('#install')).toBeInViewport({ ratio: 1 });
  }
});

test('键盘从首屏进入终端有即时反馈，切到安装后所有任务都交还焦点', async ({ page }) => {
  await page.setViewportSize({ width: 1366, height: 768 });
  await open(page);
  const install = page.locator('#install');
  await expect(page.locator('.hero code')).toHaveCount(0);
  await expect(page.locator('.hero .primary')).toHaveText('立即安装');
  await expect(page.locator('.hero .secondary')).toHaveAttribute('href', '#demo');
  await page.locator('.hero .primary').focus();
  await page.keyboard.press('Tab');
  await expect(page.locator('.hero .secondary')).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(page.locator('#demo')).toBeFocused();
  await expect(page.locator('.demo-message')).toContainText('按 1–7 切页');
  for (const id of ['start', 'nodes', 'profile', 'trace', 'shell']) {
    await page.locator('[data-tour="' + id + '"]').click();
    await page.clock.runFor(1100);
    await expect(page.locator('.tour-caption')).toBeVisible();
    await page.locator('.hero .primary').click();
    await page.clock.runFor(12000);
    await expect(install).toBeFocused();
    await expect(page.locator('.tour-caption')).toBeHidden();
    await expect(page.locator('.tour-result')).toBeHidden();
    await expect(install.locator('.steps')).toBeInViewport({ ratio: 1 });
    await expect(install.locator('code:visible').first()).toBeInViewport({ ratio: 1 });
  }
});

test('聚焦演示后可直接用键盘跳到使用说明', async ({ page }) => {
  await open(page);
  await page.locator('.hero .secondary').click();
  await page.keyboard.press('Tab');
  const skip = page.getByRole('link', { name: '跳过演示' });
  await expect(skip).toBeFocused();
  await expect(skip).toBeInViewport();
  await page.keyboard.press('Enter');
  await expect(page.locator('#usage')).toBeFocused();
  await expect(page.locator('#usage')).toBeInViewport();
});

test('从安装区播放首次使用引导，返回指南后可以再次体验', async ({ page }) => {
  await page.setViewportSize({ width: 1366, height: 860 });
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.clock.install({ time: new Date('2026-12-01T10:00:00Z') });
  await page.clock.pauseAt(new Date('2026-12-01T10:00:01Z'));
  await page.goto('./#install');
  const link = page.getByRole('link', { name: '看完整演示', exact: true });
  await expect(link).toHaveAttribute('href', '#demo/start');
  await expect(link.locator('svg')).toBeVisible();
  await expect(link).toHaveCSS('text-decoration-line', 'none');
  await link.hover();
  await expect(link).toHaveCSS('text-decoration-line', 'underline');
  await link.click();
  await expect(page).toHaveURL(/#demo\/start$/);
  await expect(page.locator('.tour-caption')).toContainText('安装 Mihomo');
  const setup = page.locator('.setup-screen');
  const profiles = page.locator('[data-pane="3"]');
  const download = setup.locator('[data-setup=download]');
  await expect(setup).toHaveAttribute('data-stage', 'checking');
  await expect(setup.getByText('正在查询版本…')).toBeVisible();
  await expect(download).toBeDisabled();
  await expect(page.locator('.about-lake')).toBeHidden();
  await page.clock.runFor(1000);
  await expect(setup).toHaveAttribute('data-stage', 'source');
  await expect(setup.locator('.setup-side')).toBeVisible();
  const panels = setup.locator('.setup-panels');
  const initial = (await panels.boundingBox())!;
  async function expectStableForm() {
    const box = (await panels.boundingBox())!;
    expect(Math.abs(box.y - initial.y)).toBeLessThan(1);
    expect(Math.abs(box.height - initial.height)).toBeLessThan(1);
  }
  await expect(setup.getByText('稳定版', { exact: false })).toBeVisible();
  await expect(download).toBeFocused();
  await page.keyboard.press('Tab');
  const pause = page.locator('[data-tour-pause]');
  await expect(setup.locator('[data-setup=source]')).toBeFocused();
  await expect(pause).toHaveAttribute('aria-label', '继续演示');
  await page.locator('.theme-toggle').click();
  await page.clock.runFor(6000);
  await expect(setup).toHaveAttribute('data-stage', 'source');
  await pause.click();
  await page.clock.runFor(1350);
  await expect(setup).toHaveAttribute('data-stage', 'download');
  await expectStableForm();
  await expect(setup.locator('.transfer progress')).toHaveJSProperty('value', 60);
  await expect(setup.locator('.setup-hints')).toBeHidden();
  await page.clock.runFor(1000);
  await expect(setup).toHaveAttribute('data-stage', 'verify');
  await expectStableForm();
  await page.clock.runFor(850);
  await expect(setup).toHaveAttribute('data-stage', 'geo');
  await expectStableForm();
  await expect(setup.locator('.geo progress:visible')).toHaveCount(4);
  await page.clock.runFor(2050);
  await expect(setup).toHaveAttribute('data-stage', 'result');
  await expectStableForm();
  await expect(setup.locator('[data-setup=start]')).toBeFocused();
  await expect(setup.locator('[data-result-hint]')).toContainText('Enter 启动内核');
  await page.clock.runFor(500);
  await expect(setup.locator('[data-setup=import]')).toBeFocused();
  await expect(setup.locator('[data-result-hint]')).toContainText('Enter 导入订阅');
  await page.clock.runFor(600);
  await expect(setup).toBeHidden();
  await expect(profiles.getByText('暂无订阅')).toBeVisible();
  await expect(profiles.locator('.sub-card:visible')).toHaveCount(0);
  await page.clock.runFor(700);
  await expect(profiles.locator('[data-sub-input]')).toHaveText('https://subscription.example');
  await page.clock.runFor(900);
  await expect(profiles.getByText('导入中')).toBeVisible();
  await page.clock.runFor(700);
  await expect(profiles.locator('.sub-card:visible')).toHaveCount(1);
  await expect(profiles.locator('[data-updated]:visible')).toHaveText('刚刚');
  await expect(page.locator('.demo-message')).toContainText('已导入');
  await page.clock.runFor(13500);
  await expect(page.locator('.tour-result')).toContainText('示例内核运行中');
  await expect(profiles).not.toHaveAttribute('data-import');
  await expect(page.locator('[data-proxy-state]')).toContainText('退出后开启');
  await page.locator('[data-guide]').click();
  await expect(page.locator('h2[id="安装内核"]')).toBeInViewport();
  await page.locator('a[href$="#demo/start"]').click();
  await expect(page.locator('.tour-caption')).toContainText('安装 Mihomo');
});

test('放大演示播放完成后可直接跳到安装区', async ({ page }) => {
  await open(page, './#demo');
  await page.locator('#expand').click();
  await page.locator('[data-tour=trace]').click();
  await page.clock.runFor(1800);
  await expect(page.locator('.tours')).toHaveCSS('--progress', '0.5');
  await page.clock.runFor(7000);
  await page.locator('[data-tour-install]').click();
  await expect(page.locator('#demo-window')).toBeHidden();
  await expect(page.locator('#install')).toBeFocused();
  await expect(page.locator('#install .command:visible')).toBeInViewport({ ratio: 1 });
});

test('测速演示可返回发起任务的快速开始或快捷键章节', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.clock.install();
  for (const [article, section] of [
    ['guide/start/', '启动并选择节点'],
    ['en/guide/start/', 'start-and-select-a-node'],
    ['guide/shortcuts/', '按延迟选择节点'],
  ]) {
    await page.goto('./' + article);
    await page.locator('a[href$="#demo/nodes"]').click();
    await expect(page.locator('.tours')).toHaveAttribute('data-playing', 'nodes');
    await page.clock.runFor(12000);
    await page.locator('[data-guide]').click();
    expect(new URL(page.url()).pathname).toBe('/' + article);
    await expect(page.locator('h2[id="' + section + '"]')).toBeInViewport();
  }
});

test('打字中暂停并切换主题和窗口大小，继续后从原输入接着播放', async ({ page }) => {
  await page.clock.install({ time: new Date('2026-12-01T10:00:00Z') });
  await page.clock.pauseAt(new Date('2026-12-01T10:00:01Z'));
  await page.goto('./#demo/trace');
  await page.clock.runFor(2010);
  const search = page.getByRole('searchbox', { name: '搜索连接' });
  await expect(search).toHaveValue('gi');
  await page.getByRole('button', { name: '暂停演示' }).click();
  await page.locator('.theme-toggle').click();
  await page.locator('#expand').click();
  await page.clock.runFor(8000);
  await expect(search).toHaveValue('gi');
  await expect(page.locator('.tour-caption')).toContainText('2/4');
  await page.getByRole('button', { name: '继续演示' }).press('Enter');
  await page.clock.runFor(7000);
  await expect(search).toHaveValue('github');
  await expect(page.locator('.tour-result')).toContainText('DomainSuffix(github.com)');
});

test('演示暂停时冻结整组测速，继续后高亮目标，退出后清理待测读数', async ({ page }) => {
  await open(page, './#demo/nodes');
  const pause = page.locator('[data-tour-pause]');
  const pending = page.locator('[data-pending]');
  await page.clock.runFor(2290);
  await pause.click();
  const remaining = await pending.count();
  expect(remaining).toBeGreaterThan(0);
  await page.clock.runFor(5000);
  await expect(pending).toHaveCount(remaining);
  await expect(page.locator('.px-grid[data-highlight] [data-pending]').first()).toBeVisible();
  await expect(page.locator('[data-px=test][aria-busy]')).not.toHaveAttribute('data-highlight');
  await pause.click();
  await page.clock.runFor(3700);
  await expect(pending).toHaveCount(0);
  await expect(page.locator('.px-member[data-highlight]')).toHaveAttribute('data-node-option', 'true');
  await page.clock.runFor(6600);
  await expect(page.locator('.tour-result')).toContainText('洛杉矶 04 → 香港 01');
  await page.locator('[data-dismiss]').click();
  await page.locator('[data-tour=nodes]').click();
  await page.clock.runFor(2100);
  await pause.click();
  await page.keyboard.press('Escape');
  await page.clock.runFor(10000);
  await expect(page).toHaveURL(/#demo$/);
  await expect(pending).toHaveCount(0);
  await expect(page.locator('.tour-caption, .tour-result').filter({ visible: true })).toHaveCount(0);
});

test('演示测速时单次点击取消不会重新开始', async ({ page }) => {
  await open(page, './#demo/nodes');
  await page.clock.runFor(2590);
  const cancel = page.getByRole('button', { name: 'PROXY 取消延迟测试' });
  await expect(cancel).toBeVisible();
  await cancel.click();
  expect(await page.locator('[data-pending], [data-px=test][aria-busy]').count()).toBe(0);
  await expect(page.locator('.tour-caption')).toBeHidden();
  await page.clock.runFor(5000);
  await expect(page.locator('.tour-result')).toBeHidden();
  for (const via of ['hint', 'key']) {
    await page.locator('[data-tour=nodes]').click();
    await page.clock.runFor(2450);
    await expect(cancel).toBeVisible();
    if (via === 'key') await page.keyboard.press('Shift+T');
    else await page.locator('.hint [data-key="T"]').click();
    expect(await page.locator('[data-pending], [data-px=test][aria-busy]').count()).toBe(0);
    await expect(page.locator('.tour-caption')).toBeHidden();
  }
});

test('暂停后可以滚动阅读、切换窗口和点击空白，继续时保留进度', async ({ page }) => {
  await open(page, './#demo/trace');
  await page.clock.runFor(2250);
  const pause = page.locator('[data-tour-pause]');
  await pause.click();
  await page.mouse.move(10, 150);
  await page.mouse.wheel(0, 28);
  await page.mouse.click(10, 150);
  for (const key of ['Shift', 'Control', 'Meta', 'Alt', 'PageDown', 'PageUp']) await page.keyboard.press(key);
  await page.clock.runFor(8000);
  await expect(page.locator('.tour-caption')).toContainText('2/4');
  await expect(page).toHaveURL(/#demo\/trace$/);
  await pause.click();
  await page.clock.runFor(6400);
  await expect(page.locator('.tour-result')).toContainText('DomainSuffix(github.com)');
});

test('打字过程中接管终端会立即停止自动输入', async ({ page }) => {
  await page.clock.install({ time: new Date('2026-12-01T10:00:00Z') });
  await page.clock.pauseAt(new Date('2026-12-01T10:00:01Z'));
  await page.goto('./#demo/trace');
  await page.clock.runFor(2010);
  const search = page.getByRole('searchbox', { name: '搜索连接' });
  await expect(search).toHaveValue('gi');
  await search.press('a');
  await page.clock.runFor(5000);
  await expect(search).toHaveValue('gia');
  await expect(page.locator('.tour-caption')).toBeHidden();
  await expect(page.getByRole('dialog')).toBeHidden();
});

test('重置演示同时清除跨页面状态、筛选和未完成的测速，保留主题', async ({ page }) => {
  await open(page);
  const requests: string[] = [];
  page.on('request', request => requests.push(request.url()));
  await page.locator('.theme-toggle').click();
  await page.locator('#demo').press('1');
  await page.locator('[data-action="proxy"]').click();
  await page.locator('[data-action="tun"]').click();
  await page.getByRole('button', { name: '模拟开启' }).click();
  await page.keyboard.press('3');
  await page.locator('[data-sub="1"]').click();
  await page.locator('[data-update-all]').click();
  await page.keyboard.press('4');
  await page.locator('[data-end-all]').click();
  await page.getByRole('button', { name: '确认关闭' }).click();
  await page.keyboard.press('5');
  await page.locator('[data-pane="5"] input').fill('example');
  await page.locator('.sections [data-page="6"]').click();
  await page.locator('[data-clear-logs]').click();
  await page.locator('.sections [data-page="2"]').click();
  await page.getByRole('button', { name: 'PROXY 整组延迟测试', exact: true }).click();
  await page.getByRole('button', { name: '首尔 02', exact: true }).click();
  await page.locator('#reset-demo').click();
  await page.clock.runFor(3000);
  const demo = page.locator('#demo');
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'light');
  await expect(demo).toHaveAttribute('data-profile', '0');
  await expect(demo).toHaveAttribute('data-mode', 'rule');
  await expect(demo).toHaveAttribute('data-count', '3');
  await expect(demo).toHaveAttribute('data-proxy', 'false');
  await expect(demo).toHaveAttribute('data-tun', 'false');
  await expect(page.locator('.group-info')).toContainText('新加坡 02');
  await expect(page.locator('[data-age]')).toHaveText('2 小时前');
  await expect(page.locator('[data-pane="5"] input')).toHaveValue('');
  await expect(page.locator('.demo-log-list > div')).toHaveCount(64);
  await expect(page.locator('[data-pending]')).toHaveCount(0);
  await page.keyboard.press('3');
  await page.locator('[data-sub="1"]').click();
  await expect(demo).toHaveAttribute('data-node', '新加坡 01');
  expect(requests).toEqual([]);
});

test.describe('手机演示', () => {
  test.use({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });

  test('首次使用等整组测速完成，聚焦并选用实测延迟最低的节点', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.clock.install({ time: new Date('2026-12-01T10:00:00Z') });
    await page.clock.pauseAt(new Date('2026-12-01T10:00:01Z'));
    await page.goto('./#demo/start');
    const demo = page.locator('#demo');
    const group = demo.locator('[data-px-profile="0"] [data-group-name="PROXY"]');
    const winner = group.locator('[data-name="东京 02"]');
    // Keep the initial readings, but make Tokyo win the new test. AUTO is a group.
    for (const [name, ms] of [['香港 01', '38'], ['东京 02', '20'], ['AUTO', '7']]) {
      await group.locator('[data-name="' + name + '"] [data-px=delay]').evaluate(
        (el, value) => el.setAttribute('data-delay', value), ms);
    }
    await page.clock.runFor(15250);
    await expect(group.locator('[data-px=test]')).toHaveAttribute('aria-busy', 'true');
    await expect(demo).toHaveAttribute('data-node', '洛杉矶 04');
    await page.clock.runFor(2200);
    await expect(group.locator('[data-pending]')).toHaveCount(0);
    await expect(page.locator('.tour-caption')).toContainText('选择延迟最低的节点');
    await expect(winner).toHaveAttribute('data-highlight', '');
    await expect(winner).toBeInViewport({ ratio: 1 });
    const choice = winner.locator('[data-px=choose]');
    await expect(choice).toBeFocused();
    await expect(choice).toHaveAttribute('aria-pressed', 'false');
    await page.clock.runFor(750);
    await expect(choice).toHaveAttribute('aria-pressed', 'true');
    await expect(group.locator('.px-current')).toHaveText('东京 02');
    await page.clock.runFor(4000);
    await expect(demo).toHaveAttribute('data-node', '东京 02');
    await expect(demo).toHaveAttribute('data-proxy', 'true');
    await expect(page.locator('.tour-result')).toBeVisible();
  });

  test('中英文安装区的完整演示链接窄屏单独换行，点按后完整显示安装表单', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.clock.install();
    for (const [path, name] of [['./#install', '看完整演示'], ['./en/#install', 'Watch the full demo']]) {
      for (const [width, height] of [[320, 568], [390, 844], [568, 320], [844, 390]]) {
        await page.setViewportSize({ width, height });
        await page.goto(path);
        const link = page.locator('#install').getByRole('link', { name, exact: true });
        const box = (await link.boundingBox())!;
        const guides = (await page.locator('#install .guides').boundingBox())!;
        expect(box.height).toBeGreaterThanOrEqual(44);
        expect(box.x + box.width).toBeLessThanOrEqual(width);
        if (width < 600) {
          expect(box.y).toBeGreaterThanOrEqual(guides.y + guides.height);
          expect(box.x).toBeCloseTo(guides.x);
          expect(box.width).toBeLessThan(guides.width);
        } else {
          expect(box.x).toBeGreaterThan(guides.x + guides.width);
          expect(box.y + box.height / 2).toBeCloseTo(guides.y + guides.height / 2);
        }
        await link.tap();
        await page.clock.runFor(900);
        await expect(page.locator('.tours')).toHaveAttribute('data-playing', 'start');
        await expect(page.locator('.setup-screen .environment')).toBeVisible();
        await expect(page.locator('.setup-side')).toBeHidden();
        await expect(page.locator('[data-setup=download]')).toBeInViewport({ ratio: 1 });
        expect(await page.locator('.setup-body').evaluate(el => el.scrollHeight - el.clientHeight)).toBeLessThanOrEqual(1);
        await expect(page.locator('.touch-nav')).toBeInViewport({ ratio: 1 });
      }
    }
  });

  test('体验演示只短暂提示首次使用，点按才显示安装表单，停止后可以重播', async ({ page }) => {
    await open(page);
    const tasks = page.locator('.tours');
    const start = tasks.locator('[data-tour=start]');
    const setup = page.locator('.setup-screen');
    await expect(tasks).toBeHidden();
    await page.locator('.hero .secondary').tap();
    await expect(tasks).toHaveAttribute('data-suggest', 'start');
    await expect(start).toHaveAttribute('aria-pressed', 'false');
    await expect(start.locator('.start')).toBeVisible();
    await expect(start.locator('.stop')).toBeHidden();
    await expect(start).not.toHaveCSS('box-shadow', 'none');
    await expect(tasks.locator('[data-tour=nodes]')).toHaveCSS('box-shadow', 'none');
    await page.clock.runFor(4000);
    await expect(tasks).not.toHaveAttribute('data-suggest');
    await expect(start).toHaveCSS('box-shadow', 'none');
    await expect(page).toHaveURL(/#demo$/);
    await expect(tasks).not.toHaveAttribute('data-playing');
    await expect(page.locator('.terminal')).toHaveAttribute('data-page', '2');
    await expect(setup).toBeHidden();

    await start.tap();
    await expect(page).toHaveURL(/#demo\/start$/);
    await expect(start.locator('.stop')).toBeVisible();
    await expect(start.locator('.start')).toBeHidden();
    await page.clock.runFor(900);
    await expect(setup).toBeVisible();
    await expect(page.locator('#demo-setup-title')).toHaveText('安装 Mihomo 内核');
    await start.tap();
    await expect(page).toHaveURL(/#demo$/);
    await expect(setup).toBeHidden();
    await expect(tasks.getByRole('button', { pressed: false })).toHaveCount(5);
    await expect(start).toBeFocused();
    await page.keyboard.press('Enter');
    await page.clock.runFor(900);
    await expect(setup).toBeVisible();
    await page.locator('[data-tour-pause]').press('Escape');
    await expect(start).toBeFocused();
    await expect(setup).toBeHidden();
  });

  test('轻触接管不偏移节点、连接详情和引导的退出按钮', async ({ page }) => {
    await open(page, './#demo/nodes');
    await page.clock.runFor(7300);
    const row = page.locator('.px-member[data-highlight]');
    await expect(row).toHaveAttribute('data-name', '香港 01');
    await row.locator('[data-px=choose]').tap();
    await expect(page.locator('#demo')).toHaveAttribute('data-node', '香港 01');
    await expect(page.locator('.tour-caption')).toBeHidden();
    await page.goto('./#demo/trace');
    await page.clock.runFor(7500);
    await page.locator('.sheet-actions button').first().tap();
    await expect(page.locator('.demo-overlay')).toBeHidden();
    await page.goto('./#demo/start');
    await page.clock.runFor(2200);
    await page.locator('[data-setup=cancel]').tap();
    await expect(page.locator('.setup-screen')).toHaveAttribute('data-stage', 'source');
    await expect(page.locator('[data-source-hint]')).toContainText('已取消安装');
    await page.locator('[data-setup=download]').tap();
    await expect(page.locator('.setup-screen')).toHaveAttribute('data-stage', 'download');
    await expect(page.locator('.terminal')).toHaveAttribute('data-page', '1');
  });

  test('接管排序后只打开当前代理组的菜单，不会误点代理集合', async ({ page }) => {
    await open(page, './#demo/nodes');
    await page.clock.runFor(5900);
    const order = page.locator('.px-head [data-px=more][data-highlight]');
    await expect(order).toHaveText('ms');
    await order.tap();
    await expect(page.locator('#sheet-title')).toHaveText('PROXY');
    await page.getByRole('button', { name: '按名称排序' }).tap();
    await expect(order).toHaveCount(0);
    await expect(page.locator('.px-head [data-px=more]:visible').first()).toHaveText('A-Z');
    await page.clock.runFor(5000);
    await expect(page.locator('.tour-result')).toBeHidden();
  });

  test('横屏在内嵌窗口内显示首次引导、测速和切换结果', async ({ page }) => {
    await page.setViewportSize({ width: 844, height: 390 });
    await open(page, './#demo/start');
    await page.clock.runFor(1100);
    for (const target of ['.setup-main', '[data-setup=download]', '.touch-nav', '.tour-caption']) {
      await expect(page.locator(target)).toBeInViewport({ ratio: 1 });
    }
    await page.goto('./#demo/nodes');
    await page.clock.runFor(2600);
    await expect(page.locator('.px-grid[data-highlight] [data-name="香港 01"]')).toBeInViewport({ ratio: 1 });
    await page.clock.runFor(9500);
    for (const target of ['.group-info', '.touch-nav', '.tour-result']) {
      await expect(page.locator(target)).toBeInViewport({ ratio: 1 });
    }
  });

  test('播放中从竖屏旋到横屏，顶部导航不会挡住演示工具栏', async ({ page }) => {
    await open(page, './#demo/trace');
    await page.clock.runFor(2300);
    await page.setViewportSize({ width: 844, height: 390 });
    const pause = page.locator('[data-tour-pause]');
    await pause.tap();
    await expect(page.locator('.tours')).toHaveAttribute('data-paused', '');
    await expect(page.locator('.touch-nav')).toBeInViewport({ ratio: 1 });
    await pause.tap();
    await page.clock.runFor(5000);
    await expect(page.locator('.tour-result')).toBeInViewport({ ratio: 1 });
    await page.locator('#expand').tap();
    await expect(page.locator('#demo-window')).toBeVisible();
  });

  test('平板旋转时保留演示工具栏，暂停后移到其他内容不会被拉回', async ({ page }) => {
    await page.setViewportSize({ width: 820, height: 1180 });
    await open(page, './#demo/nodes');
    await page.clock.runFor(2100);
    await page.locator('[data-tour-pause]').tap();
    await page.setViewportSize({ width: 1180, height: 820 });
    const toolbar = page.locator('.window-bar');
    await expect(toolbar).toBeInViewport({ ratio: 1 });
    await expect.poll(async () => (await toolbar.boundingBox())!.y).toBeGreaterThanOrEqual(56);
    await page.locator('#usage').evaluate(el => el.scrollIntoView());
    await expect(toolbar).not.toBeInViewport();
    await page.clock.runFor(100);
    await page.setViewportSize({ width: 820, height: 1180 });
    await page.clock.runFor(100);
    await expect(toolbar).not.toBeInViewport();
    await expect(page.locator('.tours')).toHaveAttribute('data-paused', '');
    await expect(page).toHaveURL(/#demo\/nodes$/);
  });

  test('小尺寸英文横屏仍可在同一屏查看代理链、规则和导航', async ({ page }) => {
    await page.setViewportSize({ width: 568, height: 320 });
    await open(page, './en/#demo/trace');
    await page.clock.runFor(7000);
    for (const selector of ['.tour-result', '.touch-nav', '.sheet-actions']) {
      await expect(page.locator(selector)).toBeInViewport({ ratio: 1 });
    }
    const fields = page.locator('dd[data-emphasis]');
    await expect(fields).toHaveCount(2);
    for (const field of await fields.all()) await expect(field).toBeInViewport({ ratio: 1 });
  });

  test('宽屏触摸设备也能轻触测速、排序、节点读数和暂停', async ({ page }) => {
    await page.setViewportSize({ width: 1024, height: 1366 });
    await open(page, './#demo/nodes');
    await page.clock.runFor(2500);
    const group = page.locator('.px-group:visible').first();
    for (const control of [group.locator('[data-px=test]'), group.locator('[data-px=sort]'),
      group.locator('[data-px=delay]').first(), group.locator('[data-px=jump]').first(),
      page.locator('[data-tour-pause]'), page.locator('#expand')]) {
      const box = (await control.boundingBox())!;
      expect(box.height).toBeGreaterThanOrEqual(44);
      expect(box.width).toBeGreaterThanOrEqual(44);
    }
    await group.locator('[data-px=test]').tap();
    expect(await group.locator('[data-pending]').count()).toBe(0);
    await expect(page.locator('.tour-caption')).toBeHidden();
    await page.locator('.sections [data-page="1"]').tap();
    await page.locator('.network-row').first().getByText('终端代理').tap({ force: true });
    await expect(page.locator('[data-action=proxy]')).toBeChecked();
  });

  test('竖屏平板按可用空间展开两组，保留底部导航', async ({ page }) => {
    for (const width of [768, 820, 834, 912]) {
      await page.setViewportSize({ width, height: 1100 });
      await page.goto('./#demo');
      await page.evaluate(() => document.fonts.ready);
      await expect(page.locator('.px-grid:visible')).toHaveCount(2);
      await expect(page.locator('.px-group:visible')).toHaveCount(4);
      const screen = page.locator('.screen');
      await expect.poll(() => screen.evaluate(el => el.scrollHeight - el.clientHeight)).toBe(0);
      expect(await screen.evaluate(el => el.querySelector('.px-pane')!.clientHeight / el.clientHeight)).toBeGreaterThan(.7);
      await expect(page.locator('.touch-nav')).toBeInViewport({ ratio: .99 });
    }
  });

  test('从测速接续追踪期间切页和暂停均保持两行工具栏', async ({ page }) => {
    await page.clock.install();
    await page.emulateMedia({ reducedMotion: 'reduce' });
    for (const width of [320, 375, 390]) {
      await page.setViewportSize({ width, height: width === 320 ? 568 : 844 });
      await page.goto('./#demo/nodes');
      await page.clock.runFor(12000);
      await page.locator('[data-next]').tap();
      const height = () => page.locator('.window-bar').evaluate(el => el.clientHeight);
      const playing = await height();
      expect(playing).toBeLessThan(100);
      await page.locator('[data-tour-pause]').tap();
      expect(await height()).toBe(playing);
      await page.locator('[data-tour-pause]').tap();
      await page.clock.runFor(900);
      await expect(page.locator('.terminal')).toHaveAttribute('data-page', '4');
      expect(await height()).toBe(playing);
    }
  });

  test('直接浏览时优先滚动网页，进入演示后才滚动节点，离屏恢复预览', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.goto('./');
    const screen = page.locator('.screen');
    await page.locator('#demo').scrollIntoViewIfNeeded();
    await expect(screen).toHaveCSS('overflow-y', 'hidden');
    await screen.getByRole('button', { name: '东京 02', exact: true }).tap();
    await expect(screen).toHaveCSS('overflow-y', 'auto');
    await page.locator('#install').evaluate(el => el.scrollIntoView());
    await expect(screen).toHaveCSS('overflow-y', 'hidden');
    await page.locator('.hero .secondary').tap();
    await expect(screen).toHaveCSS('overflow-y', 'auto');
    await page.locator('#expand').tap();
    await expect(screen).toHaveCSS('overflow-y', 'auto');
  });

  test('整行开关和站名可轻触，放大后能用底部导航', async ({ page }) => {
    await open(page);
    await page.locator('#demo').press('1');
    const label = page.locator('.network-row').first();
    // Tap the text coordinates. A transparent extension of the button receives the hit.
    const tapText = async (text: Locator) => {
      await text.scrollIntoViewIfNeeded();
      const box = (await text.boundingBox())!;
      await page.touchscreen.tap(box.x + box.width / 2, box.y + box.height / 2);
    };
    await tapText(label.getByText('终端代理'));
    await expect(label.getByRole('switch')).toBeChecked();
    await tapText(label.getByText('退出后开启'));
    await expect(label.getByRole('switch')).not.toBeChecked();
    await tapText(page.locator('.probes span').first());
    await expect(page.locator('[data-site="GitHub"]')).toHaveText(/ms$/);
    await page.locator('#expand').tap();
    const nav = page.locator('.touch-nav');
    await expect(nav).toBeInViewport({ ratio: .99 });
    await nav.getByText('连接').tap();
    await expect(page.locator('[data-pane="4"]')).toBeVisible();
    await nav.getByText('更多').tap();
    await page.locator('.sections [data-page="6"]').tap();
    await expect(page.locator('.demo-log-list')).toBeVisible();
    await page.locator('#expand').tap();
    await expect(nav).toBeVisible();
    await expect(page.locator('.shortcut-bar')).toBeHidden();
  });

  test('触屏底栏可切页，代理组支持排序和定位，操作热区不会覆盖节点', async ({ page }) => {
    await open(page);
    await page.locator('.hero .secondary').tap();
    const group = page.locator('.px-group:visible').first();
    const more = group.getByRole('button', { name: 'PROXY 更多操作' });
    await expect(page.locator('.demo-message')).toBeHidden();
    await expect(page.locator('.touch-nav')).toBeInViewport({ ratio: .99 });
    for (const control of [more, group.locator('[data-px="test"]'), group.locator('[data-px="delay"]').first()]) {
      const target = await control.boundingBox();
      expect(target!.height).toBeGreaterThanOrEqual(44);
      expect(target!.width).toBeGreaterThanOrEqual(44);
    }
    await more.tap();
    await page.getByRole('button', { name: '按延迟排序' }).tap();
    await expect(group.locator('.px-member.active')).toHaveCSS('order', '0');
    await more.tap();
    await page.getByRole('button', { name: '定位当前节点' }).tap();
    await expect(group.getByRole('button', { name: '香港 01', exact: true })).toBeFocused();
    await page.locator('.touch-nav').getByText('概览').tap();
    await expect(page.locator('#toggle-traffic')).toBeVisible();
  });

  test('从指南打开演示，窄屏标题不会截断，结果可以直接定位回原章节', async ({ page }) => {
    await page.setViewportSize({ width: 320, height: 568 });
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.clock.install();
    await page.goto('./guide/troubleshoot/');
    await page.locator('a[href$="#demo/trace"]').click();
    await page.clock.runFor(4200);
    const caption = page.locator('.tour-caption');
    await expect(caption).toContainText('查看规则和代理链');
    expect(await caption.evaluate(el => el.scrollWidth <= el.clientWidth)).toBe(true);
    await page.clock.runFor(1900);
    await expect(page.locator('.tour-result')).toBeInViewport({ ratio: .99 });
    await page.locator('[data-guide]').click();
    await expect(page.locator('h2[id="查看规则和代理链"]')).toBeInViewport();
  });

  test('手机上手动开始测速，放大和旋转后保留延迟与高亮节点，重置恢复代理组', async ({ page }) => {
    await open(page);
    await page.clock.runFor(12000);
    await expect(page.locator('.tour-caption, .tour-result').filter({ visible: true })).toHaveCount(0);
    await expect(page.locator('.group-info')).toContainText('新加坡 02');
    await page.locator('.hero .secondary').tap();
    const toolbarHeight = () => page.locator('.window-bar').evaluate(el => el.clientHeight);
    const initial = await toolbarHeight();
    const group = page.locator('[data-px-profile="0"] [data-group-name="PROXY"]');
    const delay = group.locator('[data-name="东京 02"] [data-px="delay"]');
    // Change the fixture winner and give AUTO an even lower latency.
    await delay.evaluate(el => el.setAttribute('data-delay', '18'));
    await group.locator('[data-name="香港 01"] [data-px="delay"]').evaluate(el => el.setAttribute('data-delay', '38'));
    await group.locator('[data-name="AUTO"] [data-px="delay"]').evaluate(el => el.setAttribute('data-delay', '7'));
    await page.locator('[data-tour="nodes"]').tap();
    const playing = await toolbarHeight();
    expect(playing).toBeLessThan(initial);
    await page.clock.runFor(12000);
    expect(await toolbarHeight()).toBe(playing);
    await expect(group.locator('[data-px=sort]')).toHaveText('ms');
    const before = await group.locator('[data-name="洛杉矶 04"] [data-px="delay"]').getAttribute('data-ms');
    const ms = await delay.getAttribute('data-ms');
    expect(ms).toMatch(/^\d+$/);
    const result = page.locator('.tour-result [role="status"]');
    expect(Number(before)).toBeGreaterThan(Number(ms));
    await expect(result).toHaveText('洛杉矶 04 → 东京 02 · ' + before + ' → ' + ms + ' ms');
    await expect(page.locator('.group-info')).toContainText('东京 02');
    await expect(page.locator('.group-info')).toBeInViewport({ ratio: 1 });
    await expect(page.locator('[data-highlight]')).toHaveClass('group-info');
    const expand = page.locator('#expand');
    for (const current of ['放大', '还原']) {
      await expect(expand.locator('span')).toHaveText(current);
      await expect(expand.locator('span')).toBeVisible();
      await expand.tap();
      await expect(result).toBeInViewport({ ratio: .99 });
      await expect(result).toContainText(ms + ' ms');
      await expect(page.locator('.group-info')).toBeInViewport({ ratio: 1 });
      if (current === '放大') {
        const viewport = page.viewportSize()!;
        expect(await page.locator('#demo-window').boundingBox()).toMatchObject({ x: 0, y: 0, ...viewport });
        for (const [width, height] of [[844, 390], [390, 844]]) {
          await page.setViewportSize({ width, height });
          await expect(page.locator('#demo-window')).toBeVisible();
          await expect(result).toBeInViewport({ ratio: .99 });
          await expect(page.locator('.group-info')).toBeInViewport({ ratio: 1 });
        }
      }
    }
    await page.locator('#reset-demo').tap();
    await expect(page.locator('.tour-result')).toBeHidden();
    await expect(page.locator('.group-info')).toContainText('新加坡 02');
    await expect(page.locator('.terminal')).toHaveAttribute('data-page', '2');
    await expect(page.locator('.px-grid:visible')).toHaveCount(1);
    await expect(page.locator('.px-grid:visible .active')).toContainText('香港 01');
  });
});
