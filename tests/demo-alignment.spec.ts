import { expect, test } from '@playwright/test';

// Measure the active terminal font independently of the controls' CSS.
function cellWidth(el: HTMLElement) {
  const probe = document.createElement('span');
  probe.style.cssText = 'position: absolute; visibility: hidden; width: 100ch';
  el.append(probe);
  const width = probe.getBoundingClientRect().width / 100;
  probe.remove();
  return width;
}

for (const en of [false, true]) {
  const lang = en ? 'en' : 'zh';
  const url = en ? './en/#demo' : './#demo';
  const tr = (zh: string, english: string) => en ? english : zh;

  test(lang + ' · 代理搜索框占内容区一半，最多 60 格，结果数在框外', async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto(url);
    const demo = page.locator('#demo');
    await demo.press('2');
    await page.keyboard.press('/');
    const row = demo.locator('.px-search-row');
    const input = row.locator('input');
    const summary = row.locator('.px-summary');
    await expect(input).toBeFocused();
    await expect(summary).toHaveText(tr('全部组 · 4 组 · 16 项', 'All groups · Groups 4 · Nodes 16'));
    for (const width of [1440, 1024, 390, 320, 1440]) {
      await page.setViewportSize({ width, height: 900 });
      const cell = await row.evaluate(cellWidth);
      const bounds = () => row.evaluate((el, cell) => {
        const field = el.querySelector('.px-search')!.getBoundingClientRect();
        const count = el.querySelector('.px-summary')!.getBoundingClientRect();
        return {
          available: el.getBoundingClientRect().width / cell, cells: field.width / cell,
          offset: (count.left - field.right) / cell, overflow: el.scrollWidth - el.clientWidth,
        };
      }, cell);
      const before = await bounds();
      expect(before.cells).toBeCloseTo(Math.min(60, Math.floor(before.available / 2)), 1);
      expect(before.offset).toBeCloseTo(1, 1);
      expect(before.overflow).toBe(0);
      if (width === 320) await expect(input).toHaveAttribute('placeholder', tr('搜索…', 'Search…'));
      if (width === 1440) await expect(input).toHaveAttribute('placeholder', tr('搜索代理组或节点…', 'Search proxy groups or nodes…'));
      await input.fill('01');
      await expect(summary).toHaveText(/3( 项)?$/);
      expect(await bounds()).toEqual(before);
      if (width === 390) {
        const total = await summary.textContent();
        await demo.getByRole('button', { name: 'PROXY', exact: true }).click();
        await expect(summary).toHaveText(total!);
        await input.fill('02');
        await expect(demo.locator('[data-px="back"]')).toBeHidden();
      }
      await row.locator('[data-clear-search]').click();
      await expect(input).toHaveValue('');
      expect(await bounds()).toEqual(before);
    }
  });

  test(lang + ' · 订阅栏最多 72 格，连接、规则、日志搜索不随计数变宽', async ({ page }) => {
    await page.goto(url);
    const demo = page.locator('#demo');
    for (const width of [1440, 940, 568]) {
      await page.setViewportSize({ width, height: width === 568 ? 320 : 844 });
      await demo.press('3');
      const cell = await demo.locator('.console').evaluate(cellWidth);
      const cells = await demo.locator('.sub-bar button').first().evaluate(el => el.getBoundingClientRect().width) / cell;
      expect(cells).toBeLessThanOrEqual(72.1);
      if (width === 1440) expect(cells).toBeCloseTo(72, 1);
      for (const n of [4, 5, 6]) {
        await demo.press(String(n));
        const field = demo.locator('[data-pane="' + n + '"] .tool-search');
        const size = () => field.evaluate(el => el.getBoundingClientRect().width);
        const before = await size();
        expect(before / cell).toBeLessThanOrEqual(60.1);
        if (width === 1440) expect(before / cell).toBeCloseTo(60, 1);
        await field.locator('input').fill('github');
        expect(await size()).toBe(before);
        await field.locator('input').fill('');
        expect(await size()).toBe(before);
        expect(await field.evaluate(el => el.getBoundingClientRect().top >=
          el.closest('.pane')!.querySelector('.page-actions')!.getBoundingClientRect().bottom)).toBe(true);
      }
    }
  });

  test(lang + ' · 订阅覆写可预览、撤销和跨更新保留，全局覆写适用于两个订阅', async ({ page }) => {
    await page.setViewportSize({ width: en ? 320 : 1366, height: 844 });
    await page.goto(url);
    const demo = page.locator('#demo');
    const key = (k: string) => page.keyboard.press(k);
    const sheet = demo.locator('.sheet');
    const act = (name: string) => sheet.getByRole('button', { name, exact: true }).click();
    const item = (name: string) => demo.getByRole('menuitem', { name, exact: true });
    const inspect = () => demo.locator('[data-summary]').click();
    const direct = 'DOMAIN-SUFFIX,cloudflare.com,DIRECT';
    const open = async () => {
      await demo.press('3');
      await demo.locator('[data-sub][aria-pressed=true]').press('m');
      await item(tr('覆写', 'Override')).click();
    };
    await demo.press('3');
    await key('Enter');
    await expect(sheet).toContainText(tr('使用代理更新', 'Update via proxy'));
    await expect(sheet).not.toContainText(/24 小时|24 hours/);
    await key('Escape');
    await open();
    await act(tr('添加前置规则', 'Prepend rule'));
    await expect(sheet).toContainText('+ ' + direct);
    await key('Escape');
    await inspect();
    await expect(sheet).toContainText(tr('运行时订阅', 'Runtime config'));
    await expect(sheet).not.toContainText(direct);
    await key('Escape');
    await open();
    await act(tr('添加前置规则', 'Prepend rule'));
    await act(tr('保存', 'Save'));
    await demo.locator('[data-update-all]').click();
    await inspect();
    await expect(sheet).toContainText(direct);
    await expect(sheet).toContainText('ipv6: true');
    await key('Escape');
    await key('5');
    await expect(demo.locator('.tool-row:visible').first()).toContainText('cloudflare.com');
    await key('3');
    await demo.locator('[data-global-override]').click();
    await act(tr('启用覆写', 'Enable override'));
    await expect(sheet).toContainText('ipv6: false');
    await act(tr('保存', 'Save'));
    await demo.locator('[data-sub="1"]').click();
    await inspect();
    await expect(sheet).toContainText('ipv6: false');
    await expect(sheet).not.toContainText(direct);
    await key('Escape');
    await demo.locator('.sub-card').first().locator('.sub-actions button').last().click();
    await expect(item(tr('选用', 'Use'))).toBeFocused();
    await key('Enter');
    await inspect();
    await expect(sheet).toContainText('ipv6: false');
    await expect(sheet).toContainText(direct);
    await key('Escape');
    await open();
    await act(tr('移除前置规则', 'Remove rule'));
    await act(tr('保存', 'Save'));
    await inspect();
    await expect(sheet).not.toContainText(direct);
    await key('Escape');
    await demo.locator('#reset-demo').click();
    await demo.press('3');
    await inspect();
    await expect(sheet).toContainText('ipv6: true');
  });

  test(lang + ' · 终端代理启动确认、日志级别与设置分区快捷键', async ({ page }) => {
    await page.goto(url);
    const demo = page.locator('#demo');
    const key = (k: string) => page.keyboard.press(k);
    const toggle = demo.locator('[data-action="proxy"]');
    await demo.press('1');
    for (const k of ['ArrowDown', 'ArrowDown', 'Enter', 'Tab', 'Tab', 'Enter']) await key(k);
    await expect(toggle).toBeChecked();
    await toggle.click();
    await demo.locator('[data-action="core"]').click();
    await toggle.click();
    await expect(demo.locator('.sheet-actions button').first()).toBeFocused();
    await key('Enter');
    await expect(demo).toHaveAttribute('data-running', 'false');
    await toggle.click();
    await demo.getByRole('button', { name: tr('启动并开启', 'Start and enable') }).click();
    await expect(toggle).toBeChecked();
    await expect(demo).toHaveAttribute('data-running', 'true');
    await key('6');
    await key('l');
    await expect(demo.getByRole('menuitem')).toHaveCount(4);
    await demo.locator('.demo-log-list').evaluate(el => { el.scrollTop = 0; });
    await key('End');
    await key('Enter');
    await expect(demo.locator('[data-pane="6"] select')).toHaveValue('ERROR');
    await key('7');
    await key('/');
    await expect(demo.getByRole('menuitem')).toHaveCount(4);
    await key('Escape');
    await demo.locator('[data-setting="advanced"]').click();
    await expect(demo.locator('.sheet')).toContainText(tr('代理延迟测试', 'Proxy Latency Test'));
    await key('Escape');
    await demo.locator('[data-setting="about"]').click();
    await expect(demo.locator('.sheet')).toContainText('lazyclash dev');
  });
}

test('连接暂停时保留流量和代理链，搜索可单独匹配来源端口、地址和协议', async ({ page }) => {
  await page.goto('./#demo');
  const demo = page.locator('#demo');
  await demo.press('4');
  await page.keyboard.press('p');
  const total = demo.locator('[data-rx]');
  const before = await total.innerText();
  const search = demo.locator('[data-pane="4"] input');
  await expect.poll(() => demo.locator('#total-down').textContent()).not.toBe(before);
  for (const [query, count] of [['127.0.0.1', 3], ['TCP', 2], ['42000', 1]] as const) {
    await search.fill(query);
    await expect(demo.locator('.conn-entry:visible')).toHaveCount(count);
    await expect(total).toHaveText(before);
  }
  await search.press('Enter');
  await page.keyboard.press('1');
  await demo.locator('[data-pane="1"] [data-mode="direct"]').click();
  await page.keyboard.press('4');
  const chain = demo.locator('.conn-entry:visible [data-via]');
  await expect(chain).toContainText('PROXY');
  await page.keyboard.press('p');
  await expect(chain).toHaveText('DIRECT');
  await expect(total).not.toHaveText(before);
});
