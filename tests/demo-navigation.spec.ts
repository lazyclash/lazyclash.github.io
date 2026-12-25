import { expect, test } from '@playwright/test';

for (const en of [false, true]) {
  const lang = en ? 'en' : 'zh';
  test.describe(lang + ' · 终端键盘与焦点', () => {
    test.use({ viewport: { width: 1440, height: 900 }, reducedMotion: 'reduce' });
    test.beforeEach(async ({ page }) => {
      await page.goto(en ? './en/#demo' : './#demo');
    });

    test('侧边栏与窄屏菜单独占输入，首尾不循环', async ({ page }) => {
      const demo = page.locator('#demo');
      const key = (k: string) => page.keyboard.press(k);
      const selected = demo.locator('.sections [aria-pressed=true]');
      await demo.press('4');
      await key('Escape');
      await key('p');
      await expect(demo.locator('[data-freeze]')).toHaveText(en ? 'Pause' : '暂停');
      await key('Home');
      await key('k');
      await expect(selected).toHaveAttribute('data-page', '1');
      await key('End');
      await key('ArrowDown');
      await expect(selected).toHaveAttribute('data-page', '7');
      await page.setViewportSize({ width: 390, height: 844 });
      await demo.press('4');
      await key('Escape');
      await key('ArrowDown');
      await expect(selected).toHaveAttribute('data-page', '4');
      await expect(selected).toBeFocused();
      await key('p');
      await key('/');
      await expect(selected).toBeFocused();
      await expect(demo.locator('[data-freeze]')).toHaveText(en ? 'Pause' : '暂停');
      await key('Space');
      await expect(demo.locator('.conn-entry').first()).toBeFocused();
    });

    test('概览快捷入口按原路返回，下拉菜单仅切换查看的组', async ({ page }) => {
      const demo = page.locator('#demo');
      await demo.press('1');
      await page.keyboard.press('Space');
      await expect(demo.locator('[data-action=manage]')).toBeFocused();
      for (const action of ['manage', 'network']) {
        const heading = demo.locator('[data-action=' + action + ']');
        await heading.click();
        await expect(demo.locator('[data-pane="7"]')).toBeVisible();
        await page.keyboard.press('Escape');
        await expect(heading).toBeFocused();
      }
      const group = demo.locator('[data-action=group]');
      const node = await demo.getAttribute('data-node');
      await group.press('Enter');
      await expect(demo.getByRole('menuitem', { name: 'AUTO' })).toBeFocused();
      await page.keyboard.press('ArrowDown');
      await page.keyboard.press('Enter');
      await expect(group).toHaveText('PROXY');
      await expect(group).toBeFocused();
      await expect(demo).toHaveAttribute('data-node', node!);
      await group.click();
      await expect(demo.getByRole('menuitem', { name: 'PROXY' })).toBeFocused();
      await page.keyboard.press('Escape');
      await expect(group).toHaveAttribute('aria-expanded', 'false');
      await group.click();
      await group.click();
      await expect(demo.locator('.demo-context-menu')).toBeHidden();
      await group.press('g');
      await expect(demo.locator('.demo-message')).toHaveText(en ? 'Sample data refreshed' : '已刷新示例数据');
    });

    test('切页清理临时代理搜索和测速，恢复原分组', async ({ page }) => {
      const demo = page.locator('#demo');
      const key = (k: string) => page.keyboard.press(k);
      const group = demo.locator('[data-px-profile="0"] [data-group-name=PROXY]');
      const header = group.locator('[data-px=expand]').first();
      await demo.press('2');
      await key('ArrowDown');
      await expect(group.locator('[data-px=choose]').first()).toBeFocused();
      await key('Escape');
      await expect(header).toHaveAttribute('aria-expanded', 'false');
      await expect(header).toBeFocused();
      const modes = demo.locator('[data-pane="2"] .modes button');
      await modes.first().press('l');
      await expect(modes.nth(1)).toBeFocused();
      await expect(demo).toHaveAttribute('data-mode', 'rule');
      await key('Shift+T');
      await expect(demo.locator('[data-pending]')).toHaveCount(0);
      await header.press('Shift+T');
      await expect(demo.locator('[data-pending]').first()).toBeAttached();
      await key('3');
      await expect(demo.locator('[data-pending]')).toHaveCount(0);
      await key('2');
      await expect(header).toBeFocused();
      await key('/');
      await demo.locator('.px-search input').fill('01');
      await key('Enter');
      await key('3');
      await key('2');
      await expect(demo.locator('.px-search')).toBeHidden();
      await expect(header).toBeFocused();
    });

    test('连接筛选、翻页、详情返回和提示跟随实际状态', async ({ page }) => {
      const demo = page.locator('#demo');
      const key = (k: string) => page.keyboard.press(k);
      const rows = demo.locator('.conn-entry');
      const hints = demo.locator('.hint');
      await demo.press('6');
      await key('c');
      await key('PageDown');
      await expect(rows.last()).toBeFocused();
      await key('PageUp');
      await expect(rows.first()).toBeFocused();
      await key('p');
      await expect(hints).toContainText(en ? 'p Resume' : 'p 恢复');
      await key('/');
      const input = demo.locator('[data-pane="4"] input');
      await input.fill('google');
      await key('Escape');
      await expect(input).toHaveValue('google');
      await expect(rows.nth(1)).toBeFocused();
      for (const back of ['ArrowLeft', 'h', 'q', 'Escape']) {
        await key('x');
        await expect(demo.locator('.sheet-body')).toContainText('www.google.com');
        await key(back);
        await expect(rows.nth(1)).toBeFocused();
      }
      await key('v');
      await expect(hints).toContainText(en ? 'v Active' : 'v 活动中');
      await expect(hints.locator('[data-key=x]')).toHaveCount(0);
      await key('h');
      await expect(demo.locator('[data-opened]')).toBeFocused();
      await expect(demo.locator('[data-closed]')).toHaveAttribute('aria-pressed', 'true');
    });

    test('订阅和设置按实际行列移动，切页保留焦点和滚动', async ({ page }) => {
      const demo = page.locator('#demo');
      const key = (k: string) => page.keyboard.press(k);
      const cards = demo.locator('[data-sub]');
      await demo.press('3');
      await key('ArrowDown');
      await expect(cards.first()).toBeFocused();
      await key('End');
      await expect(cards.last()).toBeFocused();
      await key('Home');
      await expect(cards.first()).toBeFocused();
      await key('7');
      await demo.locator('[data-setting=proxy]').press('ArrowDown');
      const desktop = demo.locator('[data-setting=desktop]');
      await expect(desktop).toBeFocused();
      await key('ArrowRight');
      await expect(demo.locator('article').last().locator('button:focus')).toHaveCount(1);
      const screen = demo.locator('.screen');
      await screen.evaluate(el => { el.scrollTop = 36; });
      const top = await screen.evaluate(el => el.scrollTop);
      expect(top).toBeGreaterThan(0);
      await key('3');
      await key('7');
      await expect(demo.locator('article').last().locator('button:focus')).toHaveCount(1);
      expect(await screen.evaluate(el => el.scrollTop)).toBe(top);
      await page.setViewportSize({ width: 390, height: 844 });
      await key('3');
      await key('ArrowDown');
      await expect(cards.last()).toBeFocused();
    });

    test('窄屏规则展开收起提示与当前行一致', async ({ page }) => {
      await page.setViewportSize({ width: 320, height: 740 });
      const demo = page.locator('#demo');
      await demo.press('5');
      const rule = demo.locator('.demo-rule').filter({ hasText: 'CaseSensitive.example.invalid' }).first();
      await rule.focus();
      const hint = demo.locator('.hint [data-key=Enter]');
      await expect(hint).toHaveText(en ? 'Enter Expand' : 'Enter 展开');
      await rule.press('Enter');
      await expect(hint).toHaveText(en ? 'Enter Collapse' : 'Enter 收起');
      await rule.press('h');
      await expect(rule).toHaveAttribute('aria-expanded', 'false');
      await expect(rule).toBeFocused();
    });

    test('规则跳转受焦点限制，日志翻页和返回留在终端内', async ({ page }) => {
      const demo = page.locator('#demo');
      const key = (k: string) => page.keyboard.press(k);
      await demo.press('5');
      const jump = demo.locator('.hint [data-key="→"]');
      await expect(jump).toHaveCount(0);
      await key('/');
      await demo.locator('[data-pane="5"] input').fill('github');
      await key('Enter');
      await expect(jump).toHaveText(en ? '→ Open group' : '→ 代理组');
      const toolbar = demo.locator('[data-collections]');
      await toolbar.press('ArrowRight');
      await expect(toolbar).toBeFocused();
      await demo.locator('.demo-rule:visible').first().focus();
      await jump.click();
      await expect(demo.locator('[data-pane="2"]')).toBeVisible();
      await key('Backspace');
      await expect(demo.locator('.demo-rule:visible').first()).toBeFocused();
      await key('6');
      const list = demo.locator('.demo-log-list');
      await key('Home');
      await expect(demo.locator('[data-pane="6"] .tool-status span')).toHaveText(en ? 'Browsing history' : '浏览历史');
      await key('PageDown');
      expect(await list.evaluate(el => el.scrollTop)).toBeGreaterThan(0);
      await key('PageUp');
      expect(await list.evaluate(el => el.scrollTop)).toBe(0);
      await key('h');
      await expect(demo.locator('.sections [data-page="6"]')).toBeFocused();
    });
  });
}
