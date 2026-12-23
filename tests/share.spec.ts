import { expect, test } from '@playwright/test';
import sharp from 'sharp';
import { renderShareCard } from '../scripts/share-cards.mjs';

test.use({ javaScriptEnabled: false });

test('官网提供字体和图标的许可证', async ({ request }) => {
  const response = await request.get('./licenses.txt');
  expect(response.ok()).toBe(true);
  const licenses = await response.text();
  for (const name of ['fredoka', 'jetbrains-mono', '@lucide/astro', '@mdi/svg']) {
    expect(licenses).toContain(name);
  }
});

test('中英文分享图与生成脚本均保留对应语言终端的原始像素', async ({ browser, baseURL, request }) => {
  const terminals: Buffer[] = [];
  for (const lang of ['en', 'zh']) {
    const response = await request.get(lang === 'zh' ? './share.png' : './en/share.png');
    expect(response.ok()).toBe(true);
    expect(response.headers()['content-type']).toContain('image/png');

    // Skip the rounded corners and compare the interior at native resolution.
    const inset = 32;
    const interior = { width: 1392 - 2 * inset, height: 1034 - 2 * inset };
    const source = await sharp(`src/assets/share/overview-${lang}.png`)
      .extract({ left: inset, top: inset, ...interior }).removeAlpha().raw().toBuffer();
    terminals.push(source);
    const generated = await renderShareCard(browser, baseURL, lang);
    for (const [name, card] of [['static', await response.body()], ['generated', generated]] as const) {
      const image = sharp(card);
      expect(await image.metadata(), `${lang} ${name}`).toMatchObject({ format: 'png', width: 2400, height: 1260 });
      const terminal = await image.extract({ left: 944 + inset, top: 114 + inset, ...interior })
        .removeAlpha().raw().toBuffer();
      expect(terminal.equals(source), `${lang} ${name}`).toBe(true);
    }
  }
  expect(terminals[0].equals(terminals[1])).toBe(false);
});

test('分享抓取无需执行脚本，首页和指南均输出唯一且匹配页面语言的卡片', async ({ page, request }) => {
  const site = 'https://lazyclash.pages.dev/';
  const sitemap = await request.get('./sitemap-0.xml');
  expect(sitemap.ok()).toBe(true);
  const urls = [...(await sitemap.text()).matchAll(/<loc>([^<]+)<\/loc>/g)].map(match => match[1]);
  expect(urls).toContain(site);
  expect(urls).toContain(site + 'en/');

  for (const url of urls) {
    await test.step(url, async () => {
      const path = url.slice(site.length);
      const response = await page.goto('./' + path, { waitUntil: 'domcontentloaded' });
      expect(response?.status()).toBe(200);
      const home = path === '' || path === 'en/';
      const image = site + (path.startsWith('en/') ? 'en/' : '') + 'share.png';
      const head = page.locator('head');
      const title = home
        ? 'lazyclash · ' + (path === 'en/' ? 'A terminal client for Mihomo' : '终端里的 Mihomo 客户端')
        : await page.locator('h1').first().innerText();
      await expect(page).toHaveTitle(home ? 'lazyclash' : title + ' | lazyclash');
      const description = await head.locator('meta[name="description"]').getAttribute('content');
      const alt = await head.locator('meta[property="og:image:alt"]').getAttribute('content');
      expect(title.trim()).toBeTruthy();
      expect(description?.trim()).toBeTruthy();
      expect(alt).toMatch(path.startsWith('en/') ? /sleeping cat/ : /睡猫/);

      for (const [key, value] of Object.entries({
        'og:type': home ? 'website' : 'article',
        'og:url': url,
        'og:title': title,
        'og:description': description,
        'og:image': image,
        'og:image:type': 'image/png',
        'og:image:width': '2400',
        'og:image:height': '1260',
        'twitter:card': 'summary_large_image',
        'twitter:title': title,
        'twitter:description': description,
        'twitter:image': image,
        'twitter:image:alt': alt,
      })) {
        const attr = key.startsWith('og:') ? 'property' : 'name';
        const meta = head.locator(`meta[${attr}="${key}"]`);
        expect(await meta.count(), key).toBe(1);
        expect(await meta.getAttribute('content'), key).toBe(value);
      }
    });
  }
});
