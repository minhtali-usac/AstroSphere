// Kiểm tra đường dẫn riêng của «Chuyện trời Việt» trên bản build: mở đúng chặng, đổi địa chỉ khi chuyển chặng, đóng thì
// trả lại địa chỉ, tải lại vẫn đúng chỗ, và mở được khi mất mạng.
//
//   npm run build && npx vite preview --port 4173 --strictPort (nền), rồi
//   PLAYWRIGHT=<đường dẫn playwright/index.mjs> node docs/redesign/uat/story-links.mjs
// Biến: UAT_URL (http://localhost:4173), GPU=1, OUT=<thư mục ảnh>.
import { mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';

const PW = process.env.PLAYWRIGHT ?? '/opt/node-tools/node_modules/playwright/index.mjs';
const { chromium } = await import(pathToFileURL(PW).href);
const BASE = (process.env.UAT_URL ?? 'http://localhost:4173').replace(/\/$/, '');
const OUT = process.env.OUT;
if (OUT) mkdirSync(OUT, { recursive: true });
let failed = 0;
const browser = await chromium.launch({ args: process.env.GPU ? ['--use-angle=d3d11', '--enable-gpu'] : ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });

async function run(name, opt, go) {
  const ctx = await browser.newContext({ locale: 'vi-VN', viewport: { width: 1366, height: 800 }, ...opt });
  await ctx.addInitScript(() => localStorage.setItem('astrosphere.guide.v1', '{"hello":true}'));
  const p = await ctx.newPage();
  p.setDefaultTimeout(20000);
  const errors = [];
  p.on('pageerror', (e) => errors.push(String(e)));
  p.on('response', (r) => r.status() >= 400 && errors.push(`${r.status()} ${r.url()}`));
  const ok = (what, pass, detail = '') => {
    if (!pass) failed++;
    console.log(`${pass ? 'PASS' : 'FAIL'}  ${name}: ${what}${pass ? '' : `  (${detail})`}`);
  };
  const at = () => new URL(p.url()).pathname + new URL(p.url()).search;
  const is = async (what, path, title) => {
    const seen = [at(), await p.title(), await p.locator('link[rel="canonical"]').getAttribute('href')];
    ok(what, seen[0] === path && seen[1] === title && (path.includes('?') || seen[2].endsWith(path)), seen.join(' | '));
  };
  try {
    await go({ p, ctx, ok, is, at });
    if (!opt.offline) ok('không có lỗi', !errors.length, errors.join(' ; '));
  } catch (e) {
    ok('chạy hết', false, String(e).slice(0, 300));
  }
  await ctx.close();
}
const shot = (p, n) => (OUT ? p.screenshot({ path: join(OUT, `${n}.png`) }) : undefined);

await Promise.all([
  run('một chặng', {}, async ({ p, ok, is }) => {
    await p.goto(`${BASE}/chuyen-troi-viet/danh-thuc-the-tu-luc-nua-dem/?fbclid=abc`);
    await p.locator('.story-cover').waitFor();
    await is('mở đúng chặng, bỏ tham số lạ', '/chuyen-troi-viet/danh-thuc-the-tu-luc-nua-dem/', 'Đánh thức thế tử lúc nửa đêm | Chuyện trời Việt');
    ok('tên chặng trên trang chờ', (await p.locator('.story-cover').innerText()).includes('Chặng 9/12'));
    await p.waitForTimeout(1600);
    await shot(p, 'cover');
    await p.locator('.story-cover__go').click();
    ok('trang chờ đóng, chặng bắt đầu', (await p.locator('.story-cover').isHidden()) && (await p.locator('.story-top').innerText()).includes('Đánh thức thế tử'));
    await p.keyboard.press('m');
    await is('mở bản đồ', '/chuyen-troi-viet/', 'Chuyện trời Việt | AstroSphere');
    await p.locator('.story-node').nth(1).click();
    await is('sang chặng khác', '/chuyen-troi-viet/cai-cay-va-ong-than-nong/', 'Cái cày và ông Thần Nông | Chuyện trời Việt');
    await p.reload();
    await p.locator('.story-cover').waitFor();
    ok('tải lại vẫn ở chặng ấy', (await p.locator('.story-cover').innerText()).includes('Chặng 2/12'));
    await p.locator('.story-top button').first().click();
    await p.waitForURL((u) => u.pathname === '/');
    await is('đóng thì về ứng dụng', '/?lang=vi', 'AstroSphere - Mô phỏng Thiên cầu và hệ tọa độ thiên văn');
    ok('ứng dụng phía sau đã sẵn sàng', (await p.locator('.view__canvas canvas').count()) >= 2);
  }),
  run('hành trình', { viewport: { width: 375, height: 740 }, isMobile: true, hasTouch: true }, async ({ p, ok, is }) => {
    await p.goto(`${BASE}/chuyen-troi-viet/`);
    await p.locator('.story-map').waitFor();
    await is('mở bản đồ hành trình', '/chuyen-troi-viet/', 'Chuyện trời Việt | AstroSphere');
    await p.goto(`${BASE}/chuyen-troi-viet/nhung-ngoi-sao-khong-co-trong-sach/`);
    await p.locator('.story-cover').waitFor();
    await p.waitForTimeout(1600);
    await shot(p, 'cover-phone');
    ok('không tràn ngang', await p.evaluate(() => document.querySelector('.story').scrollWidth <= innerWidth && document.documentElement.scrollWidth <= innerWidth));
    await p.locator('.story-cover button').nth(1).click();
    await is('xem cả hành trình', '/chuyen-troi-viet/', 'Chuyện trời Việt | AstroSphere');
    ok('nút bản đồ bắt đầu từ chặng 1', (await p.locator('.story-map .story-next').innerText()).includes('chặng 1'));
  }),
  run('tiếng Anh', { locale: 'en-GB' }, async ({ p, ok, at }) => {
    await p.goto(`${BASE}/?lang=en`);
    await p.locator('.btn--top-story').click();
    await p.locator('.story-node').first().click();
    ok('chuyện mở bình thường, địa chỉ giữ nguyên', at() === '/?lang=en' && (await p.locator('.story-top').innerText()).includes('Stop 1/12'), at());
    await p.goto(`${BASE}/chuyen-troi-viet/mot-ngay-hai-thang/`);
    await p.locator('.story-cover').waitFor();
    ok('đường dẫn riêng luôn là tiếng Việt', (await p.locator('.story-cover').innerText()).includes('Chặng 7/12'));
  }),
  run('từ trong ứng dụng', {}, async ({ p, is }) => {
    await p.goto(`${BASE}/?lang=vi&quality=fixed`);
    await p.locator('.btn--top-story').click();
    await p.locator('.story-map').waitFor();
    await is('giữ tham số chất lượng', '/chuyen-troi-viet/?quality=fixed', 'Chuyện trời Việt | AstroSphere');
    await p.keyboard.press('Escape');
    await p.locator('#dlg-story').waitFor({ state: 'hidden' });
    await p.waitForURL((u) => u.pathname === '/'); // sự kiện close đến sau khi hộp đã ẩn một nhịp
    await is('Esc trả lại địa chỉ cũ', '/?lang=vi&quality=fixed', 'AstroSphere - Mô phỏng Thiên cầu và hệ tọa độ thiên văn');
  }),
  run('mất mạng', { offline: false }, async ({ p, ctx, ok }) => {
    await p.goto(`${BASE}/`);
    await p.evaluate(() => navigator.serviceWorker.ready);
    await p.waitForTimeout(1500);
    await ctx.setOffline(true);
    await p.goto(`${BASE}/chuyen-troi-viet/hai-lan-bao-truoc/`);
    await p.locator('.story-cover').waitFor();
    ok('mở thẳng một chặng', (await p.locator('.story-cover').innerText()).includes('Chặng 10/12'));
    await p.locator('.story-cover__go').click();
    await p.waitForTimeout(3500);
    ok('chặng chạy', await p.locator('.story-top').isVisible());
  }),
]);
await browser.close();
console.log(failed ? `STORY LINKS FAIL (${failed})` : 'STORY LINKS PASS');
process.exit(failed ? 1 : 0);
