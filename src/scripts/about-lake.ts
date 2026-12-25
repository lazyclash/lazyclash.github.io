import { t } from '../i18n/client';
import { pixelLayer, raster } from './lake-pixels';
import { daylight, daytime, lake, regions, render, type Options } from './sleepcat';

// pages/about and sleepcat/fade.go use eight discrete frames per second.
// The sky belongs to this visit. Switching it never changes the site theme.
const backgrounds = [
  '#070b1c', '#171937', '#2c204a', '#412955', '#5e3a60', '#855471',
  '#b78291', '#deb6ae', '#f5d9cf', '#f1eced', '#eff6ff',
];

export function aboutLake(overlay: HTMLElement) {
  const canvas = overlay.querySelector<HTMLCanvasElement>('.about-lake')!;
  const pixels = pixelLayer(canvas);
  const quiet = matchMedia('(prefers-reduced-motion: reduce)');
  const scene: Options = { width: 0, height: 0, light: false, frame: 0, pet: 0, transition: 0 };
  let water = 0;
  let clock = 0;
  let gesture = 0;

  function draw() {
    if (canvas.hidden || !scene.width) return;
    overlay.dataset.about = daytime(scene) ? 'day' : 'night';
    overlay.style.setProperty('--sky-floor', backgrounds[daylight(scene)]);
    pixels.paint(raster([...render(scene), ...lake(scene, water)]));
  }

  function resize() {
    const { clientWidth: w, clientHeight: h } = canvas;
    if (!w || !h) return;
    // The shared web rasterizer supports the stacked terminal layout. On
    // small screens scale the whole grid uniformly to keep the cat intact.
    const unit = Math.min(parseFloat(getComputedStyle(overlay).lineHeight) / 2, w / 56, h / 46);
    const rows = Math.round(h / unit / 2);
    water = Math.min(Math.floor(rows / 5), rows - 19);
    scene.width = Math.round(w / unit);
    scene.height = rows - water;
    pixels.resize(scene.width, 2 * rows);
    draw();
  }

  function tick() {
    scene.frame++;
    if (scene.pet) scene.pet = (scene.pet + 1) % 9;
    if (scene.transition) scene.transition = (scene.transition + 1) % 10;
    draw();
  }

  function schedule() {
    clearInterval(clock);
    if (canvas.hidden || document.hidden || quiet.matches || !visible) return;
    clock = window.setInterval(tick, 125);
  }

  function changeMotion() {
    clearTimeout(gesture);
    scene.pet = scene.transition = 0;
    draw();
    schedule();
  }

  function updateSkyAction() {
    const key = overlay.querySelector<HTMLButtonElement>('button[data-key=s]')!;
    key.textContent = scene.light ? t('夜晚') : t('白天');
    key.setAttribute('aria-label', key.textContent);
  }

  function toggle() {
    scene.light = !scene.light;
    scene.transition = quiet.matches ? 0 : scene.transition ? 10 - scene.transition : 1;
    updateSkyAction();
    draw();
  }

  function pet() {
    scene.pet = quiet.matches ? 4 : 1;
    draw();
    if (quiet.matches) {
      clearTimeout(gesture);
      gesture = window.setTimeout(() => { scene.pet = 0; draw(); }, 900);
    }
  }

  const hit = (event: MouseEvent) => {
    const x = event.offsetX * canvas.width / canvas.clientWidth;
    const y = event.offsetY * canvas.height / canvas.clientHeight;
    return Object.entries(regions(scene)).find(([, r]) =>
      x >= r.x && x < r.x + r.w && y >= r.y && y < r.y + r.h)?.[0];
  };
  canvas.addEventListener('pointermove', event => { canvas.style.cursor = hit(event) ? 'pointer' : ''; });
  canvas.addEventListener('click', event => {
    const target = hit(event);
    if (target === 'cat') pet();
    if (target === 'sky') toggle();
  });
  let visible = false;
  const size = new ResizeObserver(resize);
  const viewport = new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting;
    schedule();
  });

  function open() {
    scene.frame = scene.pet = scene.transition = 0;
    scene.light = document.documentElement.dataset.theme === 'light';
    overlay.dataset.about = daytime(scene) ? 'day' : 'night';
    updateSkyAction();
    canvas.hidden = false;
    size.observe(canvas);
    viewport.observe(canvas);
    quiet.addEventListener('change', changeMotion);
    document.addEventListener('visibilitychange', schedule);
    resize();
  }

  function close() {
    if (canvas.hidden) return;
    canvas.hidden = true;
    delete overlay.dataset.about;
    overlay.style.removeProperty('--sky-floor');
    clearInterval(clock);
    clearTimeout(gesture);
    size.disconnect();
    viewport.disconnect();
    quiet.removeEventListener('change', changeMotion);
    document.removeEventListener('visibilitychange', schedule);
  }
  return { open, close, toggle, pet };
}
