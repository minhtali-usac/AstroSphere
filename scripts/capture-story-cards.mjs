// Chụp ảnh xem trước 1200×630 cho đường dẫn riêng của «Chuyện trời Việt» và từng chặng (src/seo/story.ts): cảnh thật
// trong ứng dụng, bỏ hết nút và chữ. Ghi vào public/shots/chuyen-troi-viet/. Chạy lại khi đổi cảnh của một chặng.
//
//   npm run dev -- --port 5183 --strictPort (nền), rồi
//   PLAYWRIGHT=<đường dẫn playwright/index.mjs> node scripts/capture-story-cards.mjs
// Biến: CARDS_URL (http://localhost:5183/), ONLY=<mã chặng,…>, GPU=1 để dùng card đồ hoạ.
import { mkdirSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const PW = process.env.PLAYWRIGHT ?? '/opt/node-tools/node_modules/playwright/index.mjs';
const { chromium } = await import(pathToFileURL(PW).href);
const BASE = process.env.CARDS_URL ?? 'http://localhost:5183/';
const OUT = resolve(dirname(fileURLToPath(import.meta.url)), '../public/shots/chuyen-troi-viet');
mkdirSync(OUT, { recursive: true });

/** Mỗi ảnh: chặng thứ mấy, nhịp thứ mấy, và vài số của góc máy đổi cho vừa khung ngang (nếu cần). */
const CARDS = {
  'hanh-trinh': [4, 4],
  tuarua: [0, 0, { az: 80, alt: 8, fov: 40 }],
  cay: [1, 3],
  muong: [2, 0, { az: 92, alt: 6, fov: 42 }],
  bamoc: [3, 0, { dist: 1300, alt: -8, az: 335 }],
  nhatnam: [4, 0, { dist: 9, ty: 1.2, alt: -5, az: 300, fov: 52 }],
  nam724: [5, 4],
  nam1188: [6, 0, { az: 118, alt: 7, fov: 44 }],
  nam1448: [7, 0, { az: 268, alt: 6, fov: 44 }],
  nam1620: [8, 0, { az: 84, alt: 7, fov: 44 }],
  nam1817: [9, 0, { az: 118, alt: 6, fov: 42 }],
  docuc: [10, 3],
  nam1881: [11, 1],
};
const only = process.env.ONLY?.split(',');
const jobs = Object.entries(CARDS).filter(([id]) => !only || only.includes(id));
const browser = await chromium.launch({ args: process.env.GPU ? ['--use-angle=d3d11', '--enable-gpu'] : ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
await Promise.all(
  Array.from({ length: 4 }, async () => {
    for (let job = jobs.shift(); job; job = jobs.shift()) {
      const [id, [stop, beat, look]] = job;
      const ctx = await browser.newContext({ locale: 'vi-VN', viewport: { width: 1200, height: 630 }, reducedMotion: 'reduce' });
      await ctx.addInitScript(() => localStorage.setItem('astrosphere.guide.v1', '{"hello":true}'));
      const page = await ctx.newPage();
      await page.goto(`${BASE}chuyen-troi-viet/?quality=fixed`);
      await page.waitForFunction(() => window.__story, null, { timeout: 60000 });
      await page.addStyleTag({ content: '.story > :not(.story-stage), .story .label-layer { visibility: hidden !important; } .story * { cursor: none !important; }' });
      await page.evaluate(([s, b]) => window.__story.go(s, b), [stop, beat]);
      await page.waitForFunction(() => !window.__story.state.busy, null, { timeout: 60000 });
      if (look) await page.evaluate((l) => window.__story.look(l), look);
      await page.waitForTimeout(1200);
      await page.screenshot({ path: resolve(OUT, `${id}.jpg`), type: 'jpeg', quality: 86 });
      console.log(id);
      await ctx.close();
    }
  }),
);
await browser.close();
