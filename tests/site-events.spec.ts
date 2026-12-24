import { expect, test, type Page } from '@playwright/test';
import { onRequest } from '../functions/api/site-event';
import { siteOrigin } from '../src/site-events';

const endpoint = siteOrigin + '/api/site-event';

// Serve the local build under its production origin without contacting Cloudflare.
async function preview(page: Page) {
  const points: string[][] = [];
  const env = { SITE_EVENTS: { writeDataPoint: ({ blobs }: { blobs: string[] }) => points.push(blobs) } };
  await page.route(siteOrigin + '/**', async route => {
    const req = route.request();
    if (req.url() === endpoint) {
      const request = new Request(endpoint, { method: req.method(), headers: await req.allHeaders() });
      expect(req.postData()).toBeNull();
      expect(request.headers.get('referer')).toBe(siteOrigin + '/');
      expect(request.headers.has('cookie')).toBe(false);
      const { status } = onRequest({ request, env });
      await route.fulfill({ status });
    } else {
      const response = await page.request.get(new URL(req.url()).pathname);
      await route.fulfill({ response });
    }
  });
  await page.addInitScript(() => {
    navigator.clipboard.writeText = async () => {};
  });
  return points;
}

test('演示仅首次操作计数，下载按钮单独计数', async ({ page }) => {
  const points = await preview(page);
  await page.goto(siteOrigin + '/?test=private#demo');
  expect(points).toEqual([]);
  await page.locator('#demo').press('3');
  await page.locator('#expand').click();
  await page.keyboard.press('Escape');
  const link = page.locator('.installer a.release');
  await link.evaluate(a => a.addEventListener('click', e => e.preventDefault()));
  await link.click();
  await expect.poll(() => points).toEqual([
    ['demo_start', 'home', 'zh', ''], ['download_click', 'home', 'zh', ''],
  ]);
});

test('直接进入引导演示会记录开始，内部模拟操作不会重复计数', async ({ page }) => {
  const points = await preview(page);
  await page.goto(siteOrigin + '/en/#demo/start');
  await expect.poll(() => points).toEqual([['demo_start', 'home', 'en', '']]);
  await page.locator('#expand').click();
  await expect(page.locator('#demo-window')).toBeVisible();
  expect(points).toHaveLength(1);
});

test('中英文安装方式和快速开始，排除启动命令、镜像地址和复制失败', async ({ page }) => {
  const points = await preview(page);
  await page.goto(siteOrigin + '/en/guide/start/?private=1');
  const expected = [['quickstart_view', 'quickstart', 'en', '']];
  await expect.poll(() => points).toEqual(expected);
  await page.locator('.mirror-addresses button').first().click();
  await page.locator('.after-install button:visible').first().click();
  await page.locator('.installer .mirror summary').click();
  await page.locator('[data-method="mirror"]').click();
  expected.push(['install_copy', 'quickstart', 'en', 'mirror']);
  await expect.poll(() => points).toEqual(expected);
  await page.goto(siteOrigin + '/#install');
  for (const [index, method] of ['online', 'npm', 'homebrew', 'source'].entries()) {
    await page.locator('.installer input[type=radio]').nth(index).check();
    await page.locator('[data-method="' + method + '"]').click();
    expected.push(['install_copy', 'home', 'zh', method]);
    await expect.poll(() => points).toEqual(expected);
  }
  await page.evaluate(() => {
    navigator.clipboard.writeText = async () => { throw new Error('Denied'); };
    Object.defineProperty(document, 'execCommand', { value: () => false });
  });
  await page.locator('[data-method="source"]').click();
  await expect(page.locator('[data-method="source"] [role=status]')).toContainText('手动复制');
  expect(points).toEqual(expected);
});

test('拒绝跨站、任意事件和非法维度，未绑定时不报告成功', () => {
  const send = (headers: Record<string, string>) => onRequest({
    request: new Request(endpoint, { method: 'POST', headers: {
      Origin: siteOrigin, 'X-Event': 'demo_start', 'X-Page': 'home', 'X-Lang': 'zh', ...headers,
    } }), env: {},
  }).status;
  expect(send({ Origin: 'https://example.org' })).toBe(403);
  expect(send({ 'X-Event': 'unknown' })).toBe(400);
  expect(send({ 'X-Event': 'install_copy', 'X-Method': 'arbitrary' })).toBe(400);
  expect(send({ 'X-Page': 'quickstart' })).toBe(400);
  expect(send({ 'X-Lang': 'unknown' })).toBe(400);
  expect(send({})).toBe(503);
});
