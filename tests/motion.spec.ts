import { expect, test } from '@playwright/test';

// First contact, rebound, second contact and rest for both cats.
const landingPhases = [.36, .58, .79, 1];

test.describe('首页入场', () => {
  test.beforeEach(async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'no-preference' });
    // Hold the first frame even when loading outlasts the entrance.
    await page.addInitScript(() => {
      const sheet = new CSSStyleSheet();
      sheet.replaceSync(`[data-arriving] :is(.hero *, .demo),
        [data-arriving] .hero *::before, [data-arriving] .hero *::after { animation-play-state: paused !important; }`);
      document.adoptedStyleSheets.push(sheet);
    });
  });

  test('睡猫、字标、文字、按钮和终端依次入场，切换语言跳过，每次刷新重播', async ({ page }) => {
    await page.goto('./');
    const root = page.locator('html');
    await expect(root).toHaveAttribute('data-arriving', '');
    const timing = await page.evaluate(() => {
      const starts = (selector: string) => document.querySelector(selector)!.getAnimations()
        .filter(a => a instanceof CSSAnimation && a.effect!.getTiming().iterations === 1)
        .map(a => a.effect!.getTiming().delay);
      const demo = document.querySelector('.demo')!.getAnimations()[0];
      return {
        delays: ['.art', '.letters', '.intro h1', '.intro p', '.actions', '.demo'].flatMap(starts),
        end: demo.effect!.getComputedTiming().endTime,
      };
    });
    expect(timing.delays).toEqual([0, 120, 330, 380, 450, 530]);
    expect(timing.end).toBeCloseTo(950);
    await page.keyboard.press('Tab');
    await expect(root).not.toHaveAttribute('data-arriving');
    await expect(page.locator('.demo')).toHaveCSS('opacity', '1');
    await page.locator('header [data-site-language]').click();
    await expect(page).toHaveURL('./en/');
    await expect(root).not.toHaveAttribute('data-arriving');
    for (let i = 0; i < 2; i++) {
      await page.reload();
      await expect(root).toHaveAttribute('data-arriving', '');
    }
    await page.locator('header [data-site-language]').click();
    await expect(page).toHaveURL('./');
    await expect(root).not.toHaveAttribute('data-arriving');
  });

  test('首个 Z 飘起时两侧字母让位，两个小 Z 依次跟上，字标占位和文本不变', async ({ page }) => {
    await page.goto('./');
    await page.evaluate(() => document.fonts.ready);
    const frames = await page.locator('.sleepcat').evaluate(mark => {
      const letters = mark.querySelector('.letters')!;
      const z = letters.querySelector('.sleep-z')!;
      const animations = mark.getAnimations({ subtree: true });
      return [0, 250, 440, 850].map(time => {
        for (const animation of animations) animation.currentTime = time;
        const large = getComputedStyle(z, '::before');
        const pose = new DOMMatrix(large.transform);
        return {
          text: letters.textContent, width: mark.getBoundingClientRect().width,
          a: z.previousElementSibling!.getBoundingClientRect().x,
          y: z.nextElementSibling!.getBoundingClientRect().x,
          top: pose.m42, scale: Math.hypot(pose.m11, pose.m12),
          visible: [large, getComputedStyle(z, '::after'), getComputedStyle(mark, '::after')].map(s => Number(s.opacity) > 0),
        };
      });
    });
    const [start, rising, opening, end] = frames;
    expect(frames.every(f => f.text === 'lazyclash' && f.width === end.width)).toBe(true);
    expect(frames.map(f => f.visible)).toEqual([
      [false, false, false], [true, false, false], [true, true, false], [true, true, true],
    ]);
    expect(start.a).toBe(rising.a);
    expect(start.y).toBe(rising.y);
    expect(start.a - end.a).toBeCloseTo(end.y - start.y, 1);
    for (const [previous, next] of [[rising, opening], [opening, end]]) {
      expect(next.a).toBeLessThan(previous.a);
      expect(next.y).toBeGreaterThan(previous.y);
      expect(next.top).toBeLessThan(previous.top);
      expect(next.scale).toBeGreaterThan(previous.scale);
    }
    expect(end.top).toBeCloseTo(0);
    expect(end.scale).toBeCloseTo(1);
  });

  function zCenters(mark: Element) {
    const z = mark.querySelector('.sleep-z')!;
    return [mark, z, z].map((node, i) => {
      const rect = node.getBoundingClientRect();
      const style = getComputedStyle(node, i === 2 ? '::before' : '::after');
      return {
        x: rect.x + parseFloat(style.left) + parseFloat(style.width) / 2,
        y: rect.y + parseFloat(style.top) + parseFloat(style.height) / 2,
      };
    });
  }

  function nudges(mark: Element) {
    return mark.getAnimations({ subtree: true }).filter(a =>
      a.effect instanceof KeyframeEffect && a.effect.pseudoElement === '::after' && a.effect.composite === 'add').length;
  }

  test('掠过任一小 Z 时两个小 Z 顺势偏移后回到呼吸原位，大 Z 和猫耳不动', async ({ page }) => {
    await page.setViewportSize({ width: 1728, height: 878 });
    await page.goto('./');
    await page.keyboard.press('Escape');
    const mark = page.locator('.sleepcat');
    await mark.evaluate(async mark => {
      await document.fonts.ready;
      // Freeze breathing away from zero so we can distinguish addition from replacement.
      for (const a of mark.getAnimations({ subtree: true })) {
        if (a.effect!.getTiming().iterations === Infinity) { a.pause(); a.currentTime = 1500; }
      }
    });
    const [tiny, middle, large] = await mark.evaluate(zCenters);
    for (const [i, point] of [tiny, middle].entries()) {
      const direction = i === 0 ? 1 : -1;
      // Approach from above so positioning for the second pass misses both Zs.
      await page.mouse.move(tiny.x, large.y);
      await page.mouse.move(point.x - direction * 32, large.y);
      await page.mouse.move(point.x - direction * 32, point.y);
      expect(await mark.evaluate(nudges)).toBe(0);
      await page.mouse.move(point.x, point.y, { steps: 5 });
      const frames = await mark.evaluate(mark => {
        const z = mark.querySelector('.sleep-z')!;
        const active = mark.getAnimations({ subtree: true }).filter(a => !(a instanceof CSSAnimation));
        return [0, 100, 550].map(t => {
          for (const a of active) a.currentTime = t;
          const large = getComputedStyle(z, '::before');
          return {
            small: [mark, z].map(el => parseFloat(getComputedStyle(el, '::after').translate)),
            large: [large.translate, large.transform], box: mark.getBoundingClientRect().x,
          };
        });
      });
      const [before, moved, after] = frames;
      expect((moved.small[0] - before.small[0]) * direction).toBeCloseTo(5, 0);
      expect((moved.small[1] - before.small[1]) * direction).toBeCloseTo(3.5, 0);
      expect(moved.large).toEqual(before.large);
      expect(moved.box).toBe(before.box);
      expect(after).toEqual(before);
      await expect(mark.locator('.mascot')).not.toHaveAttribute('data-twitch');
      await page.mouse.move(point.x + direction, point.y);
      expect(await mark.evaluate(nudges)).toBe(0);
    }
    await page.mouse.move(large.x - 40, large.y);
    await page.mouse.move(large.x, large.y, { steps: 5 });
    expect(await mark.evaluate(nudges)).toBe(0);
    // Neither endpoint is over the glyph during a single fast crossing.
    await page.mouse.move(middle.x + 42, middle.y - 16);
    expect(await mark.evaluate(nudges)).toBe(0);
    await page.mouse.move(middle.x - 42, middle.y + 16);
    expect(await mark.evaluate(nudges)).toBe(2);
  });

  test('鼠标在小 Z 内连续反向时从当前位置跟随，不等待上一轮结束', async ({ page }) => {
    await page.goto('./');
    await page.keyboard.press('Escape');
    const mark = page.locator('.sleepcat');
    const resting = await mark.evaluate(async mark => {
      await document.fonts.ready;
      for (const a of mark.getAnimations({ subtree: true })) {
        if (a.effect!.getTiming().iterations === Infinity) { a.pause(); a.currentTime = 0; }
      }
      return [mark, mark.querySelector('.sleep-z')!].map(el => parseFloat(getComputedStyle(el, '::after').translate) || 0);
    });
    const [, point] = await mark.evaluate(zCenters);
    await page.mouse.move(point.x - 32, point.y);
    let last = resting;
    for (const direction of [1, -1, 1, -1, 1]) {
      await page.mouse.move(point.x + direction * 4, point.y);
      expect(await mark.evaluate(nudges)).toBe(2);
      const [start, peak] = await mark.evaluate(mark => {
        const active = mark.getAnimations({ subtree: true }).filter(a =>
          a.effect instanceof KeyframeEffect && a.effect.composite === 'add');
        return [0, 90].map(t => {
          for (const a of active) { a.pause(); a.currentTime = t; }
          return [mark, mark.querySelector('.sleep-z')!].map(el => parseFloat(getComputedStyle(el, '::after').translate) || 0);
        });
      });
      for (const i of [0, 1]) {
        expect(start[i]).toBeCloseTo(last[i], 2);
        expect((peak[i] - resting[i]) * direction).toBeGreaterThan(3);
      }
      last = peak;
    }
  });

  test('入场、滚动和归位时小 Z 不响应鼠标，滚动或减少动态效果立即中断偏移', async ({ page }) => {
    await page.goto('./en/');
    const mark = page.locator('.sleepcat');
    const brush = async () => {
      const [, point] = await mark.evaluate(zCenters);
      await page.mouse.move(point.x + 32, point.y);
      await page.mouse.move(point.x, point.y, { steps: 3 });
      return mark.evaluate(nudges);
    };
    const scroll = (top: number) => page.evaluate(async top => {
      scrollTo({ top, behavior: 'instant' });
      await new Promise(requestAnimationFrame);
    }, top);
    expect(await brush()).toBe(0);
    await page.keyboard.press('Escape');
    expect(await brush()).toBe(2);
    await scroll(10);
    expect(await mark.evaluate(nudges)).toBe(0);
    expect(await brush()).toBe(0);
    await scroll(400);
    await scroll(0);
    expect(await brush()).toBe(0);
    await expect(mark.locator('.mascot')).not.toHaveAttribute('data-glide');
    await expect.poll(brush).toBe(2);
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await expect(mark).toHaveAttribute('data-paused', '');
    expect(await mark.evaluate(nudges)).toBe(0);
    expect(await brush()).toBe(0);
  });

  test('入场、滚动和归位期间摸猫不触发抖耳或摆尾，开启减少动态效果立即中断', async ({ page }) => {
    await page.goto('./');
    await page.evaluate(() => document.fonts.ready);
    const cat = page.locator('.mascot');
    const stroke = async () => {
      const box = (await cat.locator('.flight').boundingBox())!;
      await page.mouse.move(box.x + box.width * .50, box.y + box.height * .5);
      await page.mouse.move(box.x + box.width * .82, box.y + box.height * .34);
      return cat.evaluate(cat => [cat.hasAttribute('data-twitch'), cat.hasAttribute('data-brush')]);
    };
    const scroll = (top: number) => page.evaluate(async top => {
      scrollTo({ top, behavior: 'instant' });
      await new Promise(requestAnimationFrame);
    }, top);
    expect(await stroke()).toEqual([false, false]);
    await page.keyboard.press('Escape');
    expect(await stroke()).toEqual([true, true]);
    await scroll(10);
    await expect(cat).not.toHaveAttribute('data-brush');
    await expect(cat).not.toHaveAttribute('data-twitch');
    expect(await stroke()).toEqual([false, false]);
    await scroll(400);
    await scroll(0);
    await expect(cat).toHaveAttribute('data-glide', 'rest');
    expect(await stroke()).toEqual([false, false]);
    await expect(cat).not.toHaveAttribute('data-glide');
    expect(await stroke()).toEqual([true, true]);
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await expect(cat).not.toHaveAttribute('data-brush');
    await expect(cat).not.toHaveAttribute('data-twitch');
    await expect(cat.locator('.tail')).toBeHidden();
    expect(await stroke()).toEqual([false, false]);
  });

  test('睡猫入场时前爪落地、回弹、再次落地并趴稳', async ({ page }) => {
    await page.goto('./');
    const [landing, rebound, touch, rest] = await page.locator('.mascot .art').evaluate((art, phases) => {
      const arrival = art.getAnimations().find(a => a.effect!.getTiming().iterations === 1)!;
      return phases.map(phase => {
        arrival.currentTime = phase * 680;
        const { height, bottom } = art.getBoundingClientRect();
        return { height, bottom };
      });
    }, landingPhases);
    expect(landing.height).toBeLessThan(rest.height * .92);
    expect(rebound.bottom).toBeLessThan(rest.bottom - 3);
    expect(rebound.height).toBeGreaterThan(rest.height);
    expect(touch.height).toBeGreaterThan(landing.height);
    expect(touch.height).toBeLessThan(rest.height);
  });

  test('从指南返回及点击返回顶部跳过整段入场，刷新 #top 重播', async ({ page }) => {
    await page.goto('./#top');
    await expect(page.locator('html')).toHaveAttribute('data-arriving', '');
    await page.locator('.guide-link').click();
    await page.getByRole('link', { name: 'lazyclash 首页' }).click();
    const root = page.locator('html');
    await expect(root).not.toHaveAttribute('data-arriving');
    await page.evaluate(() => scrollTo({ top: 360, behavior: 'instant' }));
    await page.locator('.nav-cat').click();
    await expect(page).toHaveURL('./#top');
    await expect.poll(() => page.evaluate(() => scrollY)).toBe(0);
    await expect(root).not.toHaveAttribute('data-arriving');
    await page.reload();
    await expect(root).toHaveAttribute('data-arriving', '');
  });

  test('轻微滚动立即结束入场，回到顶部不重播字标', async ({ page }) => {
    await page.goto('./en/');
    await expect(page.locator('html')).toHaveAttribute('data-arriving', '');
    // Stay before the small Zs start fading, regardless of hero height.
    await page.locator('.mascot').evaluate(cat => {
      const distance = cat.getBoundingClientRect().bottom - document.querySelector('.topbar')!.clientHeight;
      scrollTo({ top: Math.round(distance * .05), behavior: 'instant' });
    });
    await expect(page.locator('html')).not.toHaveAttribute('data-arriving');
    await expect(page.locator('.flight')).not.toHaveCSS('transform', 'none');
    const visible = await page.locator('.sleepcat').evaluate(mark => {
      const z = mark.querySelector('.sleep-z')!;
      return [getComputedStyle(z, '::before'), getComputedStyle(z, '::after'), getComputedStyle(mark, '::after')].map(s => s.opacity);
    });
    expect(visible).toEqual(['1', '1', '1']);
    await page.evaluate(() => scrollTo({ top: 0, behavior: 'instant' }));
    await expect(page.locator('.flight')).toHaveCSS('transform', 'none');
    await expect(page.locator('html')).not.toHaveAttribute('data-arriving');
    await expect(page.locator('.sleepcat')).not.toHaveAttribute('data-rejoin');
  });

  // Each step is a fraction of the cat's full journey to the header.
  async function sampleZs(mark: Element, steps: number[]) {
    await document.fonts.ready;
    const z = mark.querySelector('.sleep-z')!;
    const distance = mark.querySelector('.mascot')!.getBoundingClientRect().bottom -
      document.querySelector('.topbar')!.clientHeight;
    const frames = [];
    for (const p of steps) {
      scrollTo({ top: Math.round(p * distance), behavior: 'instant' });
      await new Promise(requestAnimationFrame);
      const large = getComputedStyle(z, '::before');
      const pose = new DOMMatrix(large.transform);
      const slot = z.getBoundingClientRect();
      const cat = mark.querySelector('.flight')!.getBoundingClientRect();
      frames.push({
        animation: large.animationName, opacity: Number(large.opacity), small: Number(getComputedStyle(z, '::after').opacity),
        scale: Math.hypot(pose.m11, pose.m12), x: pose.m41, y: pose.m42,
        gap: z.nextElementSibling!.getBoundingClientRect().left - z.previousElementSibling!.getBoundingClientRect().right,
        xWithinCat: (slot.left + slot.width / 2 + pose.m41 - cat.left) / cat.width,
      });
    }
    return frames;
  }

  for (const [width, height] of [[1728, 878], [390, 844]]) {
    test(`Z 随滚动离开字标，跟向猫耳后淡出，停住时保持进度（${width}px）`, async ({ page }) => {
      await page.setViewportSize({ width, height });
      await page.goto('./');
      await page.keyboard.press('Escape');
      const frames = await page.locator('.sleepcat').evaluate(sampleZs, [0, .09, .2, .25, .25, .31, .38, .08]);
      const [start, fading, drop, follow, stop, fade, gone, back] = frames;
      expect(fading.small).toBeGreaterThan(0);
      expect(fading.small).toBeLessThan(1);
      expect(fading.gap).toBe(start.gap);
      expect(drop.small).toBe(0);
      expect(drop.y).toBeGreaterThan(0);
      expect(follow).toEqual(stop);
      expect(follow.gap).toBeLessThan(drop.gap);
      expect(follow.scale).toBeLessThan(drop.scale);
      expect(fade.x).toBeLessThan(follow.x);
      expect(fade.xWithinCat).toBeGreaterThan(0);
      expect(fade.xWithinCat).toBeLessThan(.6);
      expect(fade.opacity).toBeGreaterThan(0);
      expect(fade.opacity).toBeLessThan(1);
      expect(gone.gap).toBeLessThan(follow.gap);
      expect(gone.opacity).toBe(0);
      expect(back).toMatchObject({ opacity: 0, small: 0, gap: gone.gap });
    });
  }

  test('Z 退到一半就折返时继续收拢，睡猫归位前不会倒飞回字标', async ({ page }) => {
    await page.goto('./');
    const frames = await page.locator('.sleepcat').evaluate(sampleZs, [.23, .17, .07, 0]);
    const [out, turn, near, rest] = frames;
    expect(turn.gap).toBeLessThan(out.gap);
    expect(near.gap).toBeLessThanOrEqual(turn.gap);
    expect(near.opacity).toBeLessThan(turn.opacity);
    expect(frames.slice(0, 3).every(f => f.animation === 'none')).toBe(true);
    expect(rest.opacity).toBe(0);
    expect(rest.animation).not.toBe('none');
  });

  test('慢滑返回时保持 layclash，停顿或反向滑动都等睡猫归位才飘出 Z', async ({ page }) => {
    await page.setViewportSize({ width: 1728, height: 878 });
    await page.goto('./');
    const frames = await page.locator('.sleepcat').evaluate(async mark => {
      await document.fonts.ready;
      const z = mark.querySelector('.sleep-z')!;
      const cat = mark.querySelector('.mascot')!;
      const bar = document.querySelector('.topbar')!;
      const hidden = Math.ceil(cat.getBoundingClientRect().top - bar.clientHeight);
      const frames = [];
      for (const from of [hidden, innerHeight]) {
        for (const top of [from, 90, 100, 1, 0]) {
          scrollTo({ top, behavior: 'instant' });
          await new Promise(requestAnimationFrame);
          // Let any prematurely started animation run past its end.
          for (const a of mark.getAnimations({ subtree: true })) {
            if (a.effect!.getTiming().iterations === 1) a.finish();
          }
          const styles = [getComputedStyle(z, '::before'), getComputedStyle(z, '::after'), getComputedStyle(mark, '::after')];
          frames.push({
            top, opacity: styles.map(s => Number(s.opacity)),
            shift: getComputedStyle(z.previousElementSibling!).translate,
          });
        }
      }
      return frames;
    });
    for (const frame of frames) {
      expect(frame.opacity).toEqual(frame.top === 0 ? [1, 1, 1] : [0, 0, 0]);
      expect(frame.shift).toBe(frame.top === 0 ? 'none' : frames[0].shift);
    }
    expect(frames[0].shift).not.toBe('none');
  });

  test('睡猫从导航栏返回时 Z 再次飘入，反向滚动立即恢复完整字标', async ({ page }) => {
    await page.goto('./');
    const mark = page.locator('.sleepcat');
    const frames = await mark.evaluate(async mark => {
      await document.fonts.ready;
      const z = mark.querySelector('.sleep-z')!;
      const sample = () => ({
        opacity: getComputedStyle(z, '::before').opacity,
        gap: z.nextElementSibling!.getBoundingClientRect().left - z.previousElementSibling!.getBoundingClientRect().right,
      });
      const scroll = async (top: number) => {
        scrollTo({ top, behavior: 'instant' });
        await new Promise(requestAnimationFrame);
      };
      const distance = mark.querySelector('.mascot')!.getBoundingClientRect().bottom -
        document.querySelector('.topbar')!.clientHeight;
      const step = Math.round(distance * .1);
      await scroll(step);
      const full = sample();
      await scroll(innerHeight);
      await scroll(0);
      const start = sample();
      for (const a of mark.getAnimations({ subtree: true })) a.currentTime = 500;
      const midway = sample();
      await scroll(step);
      const cancelled = sample();
      await scroll(0);
      return { full, start, midway, cancelled, rest: sample() };
    });
    expect(frames.start.opacity).toBe('0');
    expect(frames.midway.opacity).toBe('1');
    expect(frames.start.gap).toBeLessThan(frames.midway.gap);
    expect(frames.midway.gap).toBeGreaterThan(frames.full.gap * .7);
    expect(frames.cancelled).toEqual(frames.full);
    expect(frames.rest).toEqual(frames.full);
    await expect(page.locator('html')).not.toHaveAttribute('data-arriving');
  });

  test('直接访问和刷新安装区都跳过入场', async ({ page }) => {
    await page.goto('./#install');
    await expect(page.locator('html')).not.toHaveAttribute('data-arriving');
    await expect(page.locator('#install')).toBeInViewport();
    await page.reload();
    await expect(page.locator('html')).not.toHaveAttribute('data-arriving');
    await expect(page.locator('#install')).toBeInViewport();
  });
});

test('页脚返回箭头随视口显现，悬停只移动图标，点击后睡猫归位', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await page.goto('./');
  const arrow = page.locator('.back-top');
  const fades = await page.evaluate(() => CSS.supports('animation-timeline: view()'));
  await expect(arrow).toHaveCSS('opacity', fades ? '0' : '1');
  await page.evaluate(() => scrollTo({ top: document.body.scrollHeight, behavior: 'instant' }));
  await expect(arrow).toHaveCSS('opacity', '1');
  const box = await arrow.boundingBox();
  await arrow.hover();
  await expect(arrow.locator('svg')).toHaveCSS('translate', '0px -3px');
  expect(await arrow.boundingBox()).toEqual(box);
  await arrow.click();
  await expect(page.locator('#top')).toBeFocused();
  await expect.poll(() => page.evaluate(() => scrollY)).toBe(0);
  await expect(page.locator('.nav-cat')).toBeHidden();
  await expect(page.locator('.sleepcat button')).toBeVisible();
});

test('首页和指南初始配色直接就绪，切换时图标与背景渐变，连点可反向', async ({ page }) => {
  await page.emulateMedia({ colorScheme: 'dark', reducedMotion: 'no-preference' });
  for (const path of ['./', './guide/start/']) {
    await page.goto(path);
    const root = page.locator('html');
    const button = page.locator('header .theme-toggle');
    await expect(root).not.toHaveAttribute('data-theme-shift');
    await expect(button.locator('.sun')).toHaveCSS('opacity', '1');
    await expect(button.locator('.moon')).toHaveCSS('opacity', '0');
    const motion = await button.evaluate((el: HTMLButtonElement) => {
      const transitions = (target: Element) => target.getAnimations().filter(a => a instanceof CSSTransition);
      const before = getComputedStyle(document.body).backgroundColor;
      el.click();
      const background = transitions(document.body).find(a => a.transitionProperty === 'background-color')!;
      background.currentTime = Number(background.effect!.getTiming().duration) / 2;
      const halfway = getComputedStyle(document.body).backgroundColor;
      const icons = ['.sun', '.moon'].map(selector =>
        transitions(el.querySelector(selector)!).map(a => a.transitionProperty));
      const terminal = document.querySelector('.terminal');
      const demo = terminal && transitions(terminal).some(a => a.transitionProperty === 'background-color');
      el.click();
      return { before, halfway, icons, demo };
    });
    expect(motion.halfway).not.toBe(motion.before);
    for (const icon of motion.icons) expect(icon).toEqual(expect.arrayContaining(['opacity', 'transform']));
    if (path === './') expect(motion.demo).toBe(true);
    await expect(root).toHaveAttribute('data-theme', 'dark');
    await expect(root).not.toHaveAttribute('data-theme-shift');
    await expect(page.locator('body')).toHaveCSS('background-color', motion.before);
  }
});

for (const [width, height] of [[1280, 800], [390, 844], [320, 568]]) {
  test(`睡猫沿弧线缩入导航，反向滚动沿原路返回（${width}px）`, async ({ page }) => {
    await page.setViewportSize({ width, height });
    await page.emulateMedia({ reducedMotion: 'no-preference' });
    await page.goto('./');
    const frames = await page.evaluate(async () => {
      await document.fonts.ready;
      const rect = (selector: string) => document.querySelector(selector)!.getBoundingClientRect();
      const end = rect('.mascot').bottom - rect('.topbar').height;
      const frames = [];
      for (const p of [0, .25, .5, .75, .99, 1, .75, .5, .25, 0]) {
        scrollTo({ top: Math.ceil(end * p), behavior: 'instant' });
        await new Promise(requestAnimationFrame);
        const cat = rect('.flight');
        const dock = rect('.nav-cat');
        const bar = getComputedStyle(document.querySelector('.topbar')!);
        frames.push({
          x: cat.left + cat.width / 2, y: cat.top + cat.height / 2, width: cat.width,
          dx: cat.left + cat.width / 2 - (dock.left + dock.width / 2),
          dy: cat.top + cat.height / 2 - (dock.top + dock.height / 2),
          clear: cat.bottom < rect('.intro h1').top,
          docs: rect('.guide-link').left, language: rect('.language').left,
          bar: rect('.topbar').top,
          glass: Number(bar.getPropertyValue('--glass')),
          shadow: bar.boxShadow,
          flying: getComputedStyle(document.querySelector('.flight')!).visibility === 'visible',
          home: getComputedStyle(document.querySelector('.nav-cat')!).visibility === 'visible',
        });
      }
      return frames;
    });
    const [start, first, mid, late, near, docked] = frames;
    expect(frames.slice(6)).toEqual(frames.slice(0, 4).reverse());
    for (const [i, frame] of frames.entries()) {
      expect(frame.bar).toBe(0);
      expect(frame.language).toBe(start.language);
      expect(frame.home).toBe(frame === docked);
      expect(frame.flying).toBe(!frame.home);
      if (frame.flying) expect(frame.clear).toBe(true);
      if (i > 0 && i < 5) {
        expect(frame.x).toBeLessThan(frames[i - 1].x);
        expect(frame.y).toBeLessThan(frames[i - 1].y);
        expect(frame.width).toBeLessThan(frames[i - 1].width);
      }
    }
    expect(mid.dx / start.dx).toBeLessThan(mid.dy / start.dy);
    expect(start.glass).toBe(0);
    expect(mid.glass).toBeCloseTo(.5, 1);
    expect(docked.glass).toBe(1);
    expect(new Set([start.shadow, mid.shadow, docked.shadow]).size).toBe(3);
    expect(first.docs).toBe(start.docs);
    expect(late.docs).toBeGreaterThan(mid.docs);
    expect(near.docs).toBe(docked.docs);
    expect(Math.abs(near.dx)).toBeLessThan(1);
    expect(Math.abs(near.dy)).toBeLessThan(5);
  });
}

test('睡猫落地后轻弹一次并飘出小 Z，反向滚动立即停止，落点附近不反复触发', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await page.goto('./');
  const landing = await page.evaluate(async phases => {
    await document.fonts.ready;
    const link = document.querySelector('.nav-cat')!;
    const cat = link.querySelector('span')!;
    const end = Math.ceil(document.querySelector('.mascot')!.getBoundingClientRect().bottom -
      document.querySelector('.topbar')!.clientHeight);
    const scroll = async (top: number) => {
      scrollTo({ top, behavior: 'instant' });
      await new Promise(requestAnimationFrame);
    };
    await scroll(end);
    const animations = cat.getAnimations({ subtree: true });
    const at = (time: number) => {
      for (const a of animations) { a.pause(); a.currentTime = time; }
      const rect = cat.getBoundingClientRect();
      return { top: rect.top, height: rect.height, link: link.getBoundingClientRect().top,
        z: Number(getComputedStyle(cat, '::after').opacity) };
    };
    const duration = Number(cat.getAnimations()[0].effect!.getTiming().duration);
    const frames = [.15, ...phases].map(phase => at(phase * duration));
    await scroll(end - 3);
    const cancelled = cat.getAnimations({ subtree: true }).length === 0;
    await scroll(end);
    const repeated = link.hasAttribute('data-land');
    await scroll(0);
    await scroll(end);
    return { frames, cancelled, repeated, rearmed: link.hasAttribute('data-land') };
  }, landingPhases);
  const [peak, paws, bounce, touch, rest] = landing.frames;
  expect(peak.top).toBeLessThan(bounce.top);
  expect(bounce.top).toBeLessThan(rest.top - 3);
  expect(bounce.height).toBeGreaterThan(rest.height);
  expect(paws.height).toBeLessThan(touch.height);
  expect(touch.height).toBeLessThan(rest.height);
  expect(paws.z).toBe(0);
  expect(rest.z).toBeGreaterThan(.9);
  expect(landing.frames.every(frame => frame.link === rest.link)).toBe(true);
  expect(landing).toMatchObject({ cancelled: true, repeated: false, rearmed: true });
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await expect(page.locator('.nav-cat')).not.toHaveAttribute('data-land');
});

test('两只睡猫滑得越快压得越低、弹得越高、归位越快，快速滑动时有上限', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await page.goto('./');
  const samples = await page.evaluate(async ([contact, rebound]) => {
    await document.fonts.ready;
    const end = Math.ceil(document.querySelector('.mascot')!.getBoundingClientRect().bottom -
      document.querySelector('.topbar')!.clientHeight);
    const scroll = async (top: number) => {
      scrollTo({ top, behavior: 'instant' });
      await new Promise(requestAnimationFrame);
    };
    const land = async (from: number, to: number, selector: string) => {
      await scroll(from);
      // Let momentum from positioning the page expire before the last step.
      await new Promise(resolve => setTimeout(resolve, 150));
      await scroll(to);
      const cat = document.querySelector(selector)!;
      const animation = cat.getAnimations().find(a => a instanceof CSSAnimation && a.effect!.getTiming().iterations === 1)!;
      const duration = Number(animation.effect!.getTiming().duration);
      animation.pause();
      animation.currentTime = contact * duration;
      const height = new DOMMatrix(getComputedStyle(cat).transform).m22;
      animation.currentTime = rebound * duration;
      const lift = -new DOMMatrix(getComputedStyle(cat).transform).m42;
      return { height, lift, duration };
    };
    const nav = [], hero = [];
    for (const step of [1, 40, 90, 120]) {
      nav.push(await land(end - step, end, '.nav-cat span'));
      hero.push(await land(step, 0, '.mascot .art'));
    }
    return [nav, hero];
  }, landingPhases);
  for (const [slow, medium, fast, capped] of samples) {
    expect(slow.duration).toBeCloseTo(780);
    expect(medium.duration).toBeCloseTo(630);
    expect(fast.duration).toBeCloseTo(480);
    expect(slow.lift).toBeGreaterThan(0);
    expect(slow.lift).toBeLessThan(medium.lift);
    expect(medium.lift).toBeLessThan(fast.lift);
    expect(slow.height).toBeGreaterThan(medium.height);
    expect(medium.height).toBeGreaterThan(fast.height);
    expect(capped).toEqual(fast);
  }
});

test('大睡猫归位时保持可见，复用入场回弹，反向滚动立即接管', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await page.goto('./');
  const result = await page.locator('.mascot .art').evaluate(async (art, phases) => {
    await document.fonts.ready;
    const scroll = async (top: number) => {
      scrollTo({ top, behavior: 'instant' });
      await new Promise(requestAnimationFrame);
    };
    await scroll(innerHeight);
    await scroll(0);
    const landing = art.getAnimations().find(a => a instanceof CSSAnimation && a.effect!.getTiming().iterations === 1)!;
    const duration = Number(landing.effect!.getTiming().duration);
    landing.pause();
    const frames = [0, ...phases].map(phase => {
      landing.currentTime = phase * duration;
      const style = getComputedStyle(art);
      const pose = new DOMMatrix(style.transform);
      return { opacity: style.opacity, y: pose.m42, height: pose.m22 };
    });
    landing.currentTime = phases[1] * duration;
    // Reverse before the small Zs have fully faded and a new landing is armed.
    const distance = art.closest('.mascot')!.getBoundingClientRect().bottom - document.querySelector('.topbar')!.clientHeight;
    await scroll(Math.round(distance * .1));
    const cancelled = !art.getAnimations().includes(landing);
    await scroll(0);
    return { frames, cancelled, repeated: art.closest('.mascot')!.hasAttribute('data-glide') };
  }, landingPhases);
  const [start, paws, bounce, touch, rest] = result.frames;
  expect(result.frames.every(frame => frame.opacity === '1')).toBe(true);
  expect(start).toEqual(rest);
  expect(paws.height).toBeLessThan(.92);
  expect(bounce.y).toBeLessThan(-3);
  expect(bounce.height).toBeGreaterThan(1);
  expect(touch.height).toBeGreaterThan(paws.height);
  expect(touch.height).toBeLessThan(1);
  expect(result).toMatchObject({ cancelled: true, repeated: false });
});

test('大睡猫随滚动方向倾斜，回到顶部后两个 Z 依次浮现，轻拍接管摆尾', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await page.goto('./');
  const result = await page.locator('.sleepcat').evaluate(async mark => {
    await document.fonts.ready;
    const cat = mark.querySelector<HTMLElement>('.mascot')!;
    const art = cat.querySelector('.art')!;
    const scroll = async (top: number) => {
      scrollTo({ top, behavior: 'instant' });
      await new Promise(requestAnimationFrame);
      for (const a of art.getAnimations()) if (a instanceof CSSTransition) a.finish();
      return parseFloat(getComputedStyle(art).rotate);
    };
    // Turn back after the small Zs disappear but before the large one leaves.
    const distance = cat.getBoundingClientRect().bottom - document.querySelector('.topbar')!.clientHeight;
    const down = await scroll(Math.round(distance * .13));
    const up = await scroll(10);
    await scroll(0);
    const landing = art.getAnimations().find(a => a instanceof CSSAnimation && a.effect!.getTiming().iterations === 1)!;
    const duration = Number(landing.effect!.getTiming().duration);
    for (const a of mark.getAnimations({ subtree: true })) a.currentTime = duration * .35;
    const z = [mark, mark.querySelector('.sleep-z')!].map(el => Number(getComputedStyle(el, '::after').opacity));
    const curled = getComputedStyle(cat.querySelector('.tip')!).transform !== 'none';
    cat.querySelector('button')!.click();
    return { down, up, z, curled, sway: cat.dataset.sway, gliding: cat.hasAttribute('data-glide') };
  });
  expect(result.down).toBeGreaterThan(0);
  expect(result.up).toBeLessThan(0);
  expect(result.z[0]).toBeGreaterThan(0);
  expect(result.z[1]).toBe(0);
  expect(result).toMatchObject({ curled: true, sway: 'single', gliding: false });
});

test('两个小 Z 错峰浮动，比猫的呼吸稍快，最小的 Z 飘得更远', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await page.goto('./');
  await page.keyboard.press('Escape');
  const motion = await page.locator('.sleepcat').evaluate(mark => {
    const animations = mark.getAnimations({ subtree: true });
    const em = parseFloat(getComputedStyle(mark).fontSize);
    const small = [mark, mark.querySelector('.sleep-z')!].map(el => getComputedStyle(el, '::after'));
    const at = (time: number) => {
      for (const a of animations) a.currentTime = time;
      return small.map(style => parseFloat(style.translate.split(' ')[1]) / em);
    };
    const peak = 3200 * .43;
    return {
      breath: getComputedStyle(mark.querySelector('.art')!).animationDuration,
      timing: small.map(style => [style.animationDuration, style.animationDelay]),
      start: at(0), first: at(peak), second: at(peak + 500), falling: at(2400), later: at(3000),
    };
  });
  expect(motion.breath).toBe('4s');
  expect(motion.timing).toEqual([['3.2s', '0s'], ['3.2s', '0.5s']]);
  expect(motion.start[0] - motion.first[0]).toBeCloseTo(.14, 3);
  expect(motion.start[1] - motion.second[1]).toBeCloseTo(.1, 3);
  for (const i of [0, 1]) expect(motion.later[i]).toBeGreaterThan(motion.falling[i]);
});

test('离开首屏后呼吸和小 Z 一同暂停，返回时继续', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await page.goto('./');
  const cat = page.locator('.sleepcat');
  const states = () => cat.evaluate(mark => mark.getAnimations({ subtree: true }).map(a => a.playState));
  await expect.poll(states).toEqual(['running', 'running', 'running']);
  await page.evaluate(() => scrollTo({ top: document.body.scrollHeight, behavior: 'instant' }));
  await expect.poll(states).toEqual(['paused', 'paused', 'paused']);
  await page.evaluate(() => scrollTo({ top: 0, behavior: 'instant' }));
  await expect.poll(states).toEqual(['running', 'running', 'running']);
});

test('睡猫随滚动交接，导航和日月共享湖景过渡，减少动态效果时立即换色', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await page.goto('./');
  await page.evaluate(async () => {
    await document.fonts.ready;
    const cat = document.querySelector('.mascot')!.getBoundingClientRect();
    scrollTo({ top: cat.top + cat.height / 2 - document.querySelector('.topbar')!.clientHeight, behavior: 'instant' });
  });
  const shortcut = page.locator('.nav-cat');
  const flight = page.locator('.flight');
  await expect(shortcut).toBeHidden();
  await expect(flight).not.toHaveCSS('transform', 'none');
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await expect(flight).toHaveCSS('transform', 'none');
  await expect(shortcut).toBeHidden();
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await page.evaluate(() => scrollTo({ top: document.body.scrollHeight, behavior: 'instant' }));
  await expect(shortcut).toBeVisible();
  const root = page.locator('html');
  const bar = page.locator('.topbar');
  await expect(bar).toHaveAttribute('data-lake', '');
  const y = await page.evaluate(() => scrollY);
  await bar.locator('.theme-toggle').click();
  await expect(root).toHaveAttribute('data-theme-shift', 'lake');
  await expect(root).toHaveAttribute('data-theme', 'light');
  expect(await page.evaluate(() => scrollY)).toBe(y);
  await page.locator('[data-sky-toggle]').click();
  await expect(root).toHaveAttribute('data-theme', 'dark');
  await expect(root).not.toHaveAttribute('data-theme-shift');
  await expect(page.locator('.lakebed')).toHaveAttribute('data-sky', 'night');
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await bar.locator('.theme-toggle').click();
  await expect(root).not.toHaveAttribute('data-theme-shift');
  await expect(page.locator('.lakebed')).toHaveAttribute('data-sky', 'day');
  expect(await bar.evaluate(el => el.getAnimations({ subtree: true }).length)).toBe(0);
});

test('手动离开原锚点后切换语言，按当前章节的阅读比例恢复位置', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('./guide/start/#安装-lazyclash');
  await page.evaluate(async () => {
    await document.fonts.ready;
    const top = (id: string) => document.getElementById(id)!.getBoundingClientRect().top;
    scrollBy(0, (top('安装位置与-path') + top('升级客户端')) / 2);
  });
  await page.locator('header [data-site-language]').click();
  await expect(page).toHaveURL(/\/en\/guide\/start\/#install-location-and-path$/);
  await expect.poll(() => page.evaluate(() => {
    const top = (id: string) => document.getElementById(id)!.getBoundingClientRect().top;
    return Math.abs(top('install-location-and-path') + top('update-the-client'));
  })).toBeLessThan(4);
  await page.goto('./#demo');
  await page.locator('#install').evaluate(el => el.scrollIntoView());
  await page.locator('header [data-site-language]').click();
  await expect(page).toHaveURL(/\/en\/#install$/);
});

test('湖边换色先恢复安装区的对比度，天空继续经过黄昏', async ({ page }) => {
  await page.emulateMedia({ colorScheme: 'dark', reducedMotion: 'no-preference' });
  await page.goto('./#lake');
  const toggle = page.locator('[data-sky-toggle]');
  await expect(toggle).toBeInViewport();
  await expect(page.locator('.topbar')).toHaveAttribute('data-lake', '');
  const times = await toggle.evaluate((button: HTMLButtonElement) => {
    button.click();
    return document.body.getAnimations().filter(a => a instanceof CSSTransition)
      .filter(a => a.transitionProperty === 'background-color')
      .map(a => a.effect!.getTiming().duration);
  });
  expect(times).toEqual([450]);
  await expect(toggle).toHaveAttribute('data-moving', '');
  await expect(page.locator('body')).toHaveCSS('background-color', 'rgb(248, 250, 251)');
  await expect(toggle).not.toHaveAttribute('data-moving');
  await expect(page.locator('.lakebed')).toHaveAttribute('data-sky', 'day');
});

test('从首屏开始演示时逐步滚动，滚轮接管后不会继续模拟操作', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto('./');
  const entry = await page.evaluate(async () => {
    await document.fonts.ready;
    const demo = document.querySelector<HTMLElement>('#demo')!;
    const terminal = demo.querySelector<HTMLElement>('.terminal')!;
    const width = terminal.getBoundingClientRect().width;
    demo.querySelector<HTMLButtonElement>('[data-tour=nodes]')!.click();
    return { before: width, after: terminal.getBoundingClientRect().width, scroll: scrollY };
  });
  expect(entry.scroll).toBe(0);
  expect(entry.after).toBeCloseTo(entry.before, 0);
  await expect.poll(() => page.evaluate(() => scrollY)).toBeGreaterThan(0);
  await page.mouse.wheel(0, -100);
  await expect(page.locator('.tours')).not.toHaveAttribute('data-playing');
  await expect(page.locator('.tour-caption')).toBeHidden();
});

test('首次安装进度可暂停、恢复，退出时清空导入状态', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await page.clock.install({ time: new Date('2026-12-01T10:00:00Z') });
  await page.clock.pauseAt(new Date('2026-12-01T10:00:01Z'));
  await page.goto('./#demo/start');
  const progress = page.locator('.setup-screen .transfer progress');
  const pause = page.locator('[data-tour-pause]');
  await page.clock.runFor(1850);
  await expect(progress).toHaveJSProperty('value', 10);
  await pause.click();
  await page.clock.runFor(5000);
  await expect(progress).toHaveJSProperty('value', 10);
  await pause.click();
  await page.clock.runFor(300);
  await expect(progress).toHaveJSProperty('value', 35);
  await page.clock.runFor(6750);
  await expect(page.locator('[data-pane="3"]')).toHaveAttribute('data-import', 'busy');
  await page.locator('[data-tour=start]').click();
  await page.clock.runFor(15000);
  await expect(page.locator('[data-pane="3"]')).not.toHaveAttribute('data-import');
  await expect(page.locator('[data-sub-input]')).toHaveText('订阅链接或配置文件路径');
  await expect(page.locator('.sub-card:visible')).toHaveCount(2);
  await expect(page.locator('.tour-result')).toBeHidden();
  await page.locator('[data-tour=start]').click();
  await expect(page.locator('.setup-screen')).toHaveAttribute('data-stage', 'checking');
  await page.clock.runFor(1000);
  await page.keyboard.press('Enter');
  await expect(progress).toBeVisible();
  await page.clock.runFor(4150);
  await expect(page.locator('[data-setup=start]')).toBeFocused();
  await page.keyboard.press('ArrowLeft');
  await expect(page.locator('[data-setup=import]')).toBeFocused();
  await page.keyboard.press('Enter');
  await page.clock.runFor(800);
  await expect(page.locator('.sub-empty')).toBeVisible();
});

test('终端湖景仅在关于页播放，支持切换昼夜、摸猫和减少动态效果', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await page.clock.install({ time: new Date('2026-12-01T10:00:00Z') });
  await page.clock.pauseAt(new Date('2026-12-01T10:00:01Z'));
  await page.goto('./#demo');
  const logo = page.locator('.sections .app-name');
  const lake = page.locator('.about-lake');
  const overlay = page.locator('.demo-overlay');
  await expect(lake).toBeHidden();
  await logo.click();
  await expect(lake).toBeInViewport();
  await expect(overlay).toHaveAttribute('data-about', 'night');
  const frame = () => lake.evaluate((canvas: HTMLCanvasElement) => {
    const pixels = canvas.getContext('2d')!.getImageData(0, 0, canvas.width, canvas.height).data;
    return pixels.reduce((hash, pixel) => (Math.imul(hash, 31) + pixel) | 0, 0);
  });
  const initial = await frame();
  await page.clock.runFor(650);
  expect(await frame()).not.toBe(initial);
  await page.keyboard.press('s');
  await page.clock.runFor(1500);
  await expect(overlay).toHaveAttribute('data-about', 'day');
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.clock.runFor(300);
  const still = await frame();
  await page.clock.runFor(600);
  expect(await frame()).toBe(still);
  await page.keyboard.press('z');
  expect(await frame()).not.toBe(still);
  await page.clock.runFor(1050);
  expect(await frame()).toBe(still);
  await page.keyboard.press('q');
  await expect(lake).toBeHidden();
  await expect(logo).toBeFocused();
  await page.keyboard.press('a');
  await expect(overlay).toHaveAttribute('data-about', 'night');
});

test('窄屏演示任务可中途反向，折叠后恢复完整的按钮和焦点', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await page.goto('./');
  const toggle = page.locator('.tour-toggle');
  const toolbar = page.locator('.window-bar');
  const height = await toolbar.evaluate((el: HTMLElement) => el.offsetHeight);
  const partial = await toggle.evaluate((button: HTMLButtonElement) => {
    button.click();
    const bar = button.closest<HTMLElement>('.window-bar')!;
    const motion = bar.getAnimations()[0];
    motion.currentTime = 90;
    const middle = bar.offsetHeight;
    button.click();
    return middle;
  });
  expect(partial).toBeGreaterThan(height);
  await expect(toolbar).not.toHaveAttribute('data-folding');
  await expect(page.locator('.tours')).toBeHidden();
  expect(await toolbar.evaluate((el: HTMLElement) => el.offsetHeight)).toBe(height);
  await toggle.click();
  await expect(toolbar).not.toHaveAttribute('data-folding');
  expect(await toolbar.evaluate((el: HTMLElement) => el.offsetHeight)).toBeGreaterThan(partial);
  await expect(page.locator('.tours button:visible')).toHaveCount(5);
  const expand = page.locator('#expand');
  await expand.click();
  await page.keyboard.press('Escape');
  await expect(page.locator('#demo-window')).toBeHidden();
  await expect(expand).toBeFocused();
  await expect(toggle).toHaveAttribute('aria-expanded', 'true');
});

test('湖景在关键帧之间绘制水波和渐变，低动态模式下立即静止', async ({ page }) => {
  await page.emulateMedia({ colorScheme: 'dark', reducedMotion: 'no-preference' });
  await page.clock.install({ time: new Date('2026-01-01T00:00:00Z') });
  await page.goto('./#lake');
  await expect(page.locator('.land canvas')).toBeInViewport();
  await page.clock.pauseAt(new Date('2026-01-01T00:00:10Z'));
  await page.clock.runFor(64);
  const sample = () => page.evaluate(() => {
    const canvas = document.querySelector<HTMLCanvasElement>('.water canvas')!;
    const data = canvas.getContext('2d')!.getImageData(0, 0, canvas.width, canvas.height).data;
    let water = 0;
    for (const value of data) water = (Math.imul(water, 31) + value) | 0;
    const sky = document.querySelector<HTMLElement>('.shore')!.style.getPropertyValue('--sky');
    return { water, sky };
  });
  const waves = new Set<number>();
  for (let i = 0; i < 10; i++) {
    await page.clock.runFor(40);
    waves.add((await sample()).water);
  }
  expect(waves.size).toBeGreaterThan(7);
  await page.evaluate(() => document.querySelector<HTMLButtonElement>('[data-sky-toggle]')!.click());
  const skies = new Set<string>();
  for (let i = 0; i < 20; i++) {
    await page.clock.runFor(20);
    skies.add((await sample()).sky);
  }
  expect(skies.size).toBeGreaterThan(14);
  await expect(page.locator('.lakebed')).toHaveAttribute('data-sky', 'night');
  await page.clock.runFor(800);
  await expect(page.locator('.lakebed')).toHaveAttribute('data-sky', 'day');
  // The browser dispatches the media query change outside Playwright's clock.
  await page.evaluate(() => {
    matchMedia('(prefers-reduced-motion: reduce)').addEventListener('change', () => {
      document.body.dataset.motionChanged = '';
    }, { once: true });
  });
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await expect(page.locator('body')).toHaveAttribute('data-motion-changed', '');
  const still = await sample();
  await page.clock.runFor(500);
  expect(await sample()).toEqual(still);
});
