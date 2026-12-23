// Render from a local preview so the card always uses the actual hero and PTY assets.
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { chromium } from 'playwright';
import sharp from 'sharp';

export async function renderShareCard(browser, site, lang) {
  const page = await browser.newPage({
    viewport: { width: 1200, height: 630 }, deviceScaleFactor: 2,
    javaScriptEnabled: false, reducedMotion: 'reduce', colorScheme: 'dark',
    locale: lang === 'zh' ? 'zh-CN' : 'en-US',
  });
  try {
    const response = await page.goto(new URL(lang === 'zh' ? './' : 'en/', site).href);
    if (!response.ok()) throw new Error(response.statusText());
    const overview = await readFile(new URL(`../src/assets/share/overview-${lang}.png`, import.meta.url));
    await page.evaluate(async (data) => {
      const hero = document.querySelector('.hero');
      hero.querySelector('.actions').remove();
      const preview = new Image();
      preview.src = 'data:image/png;base64,' + data;
      const frame = document.createElement('div');
      frame.className = 'terminal-frame';
      frame.append(preview);
      document.body.replaceChildren(hero, frame);
      await Promise.all([...document.images].map(img => img.decode()));
      // Each cell in the 116 × 47 PTY occupies 12 × 22 physical pixels.
      if (preview.naturalWidth !== 1392 || preview.naturalHeight !== 1034) {
        throw new Error('Expected a 1392 × 1034 terminal screenshot');
      }
    }, overview.toString('base64'));
    await page.evaluate(async css => {
      const style = document.createElement('style');
      style.textContent = css;
      document.head.append(style);
      await document.fonts.ready;
    }, `
      body {
        display: grid;
        grid-template-columns: 472px 696px;
        align-items: center;
        height: 630px;
        overflow: hidden;
      }
      body .hero {
        display: flex;
        flex-direction: column;
        text-align: center;
        padding: 0;
        width: 100%;
        gap: 2rem;
      }
      .hero .wordmark.sleepcat { font-size: 86px; }
      .hero h1 { margin-top: 0; font-size: 35px; }
      .hero h1:lang(en) { font-size: 32px; }
      .hero .intro p { font-size: 16px; padding-inline: .5rem; text-wrap: balance; }
      .hero .intro p:lang(en) { font-size: 17px; line-height: 1.65; }
      .terminal-frame {
        position: relative;
        overflow: hidden;
        border-radius: 16px;
        outline: 1px solid #82beff55;
        box-shadow: 0 28px 58px -18px #040c1caa;
      }
      .terminal-frame img { display: block; width: 100%; }
    `);
    return await sharp(await page.screenshot()).png({ compressionLevel: 9, adaptiveFiltering: true }).toBuffer();
  } finally {
    await page.close();
  }
}

if (import.meta.main) {
  const site = new URL(process.argv[2] ?? 'http://127.0.0.1:4321/');
  const browser = await chromium.launch({ channel: process.env.PLAYWRIGHT_CHANNEL });
  try {
    for (const lang of ['zh', 'en']) {
      const card = await renderShareCard(browser, site, lang);
      const folder = new URL(lang === 'zh' ? '../public/' : '../public/en/', import.meta.url);
      await mkdir(folder, { recursive: true });
      await writeFile(new URL('share.png', folder), card);
      if (lang === 'zh') {
        const legacyFolder = new URL('../public/zh/', import.meta.url);
        await mkdir(legacyFolder, { recursive: true });
        await writeFile(new URL('share.png', legacyFolder), card);
      }
    }
  } finally {
    await browser.close();
  }
}
