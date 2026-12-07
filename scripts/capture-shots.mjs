// Chụp ảnh minh họa cho trang tĩnh (src/seo/pages.ts) từ chính ứng dụng: với mỗi bài USACodex, ở từng ngôn ngữ,
// chụp hình minh họa của bài và khung mô phỏng sau khi bấm «Xem trong mô phỏng»; với mỗi mô hình SGK, chụp từng
// bước «Khám phá từng bước». Ghi ảnh vào public/shots/ và số liệu kèm theo (chú thích, bảng số liệu, kích thước) vào
// src/seo/shots.json. Chạy lại khi nội dung hay giao diện đổi; trang tĩnh chỉ dùng ảnh nào có thật.
//
// Chạy: npm run build && npx vite preview --port 4174 --strictPort (nền), rồi
//   PLAYWRIGHT=<đường dẫn tới playwright/index.mjs> npm run shots
// Tùy chọn: SHOTS_URL (mặc định http://localhost:4174), ONLY=<mã bài,mã bài> để chụp lại vài bài.

import { mkdirSync, readFileSync, writeFileSync, existsSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const PW = process.env.PLAYWRIGHT ?? '/opt/node-tools/node_modules/playwright/index.mjs';
const { chromium } = await import(pathToFileURL(PW).href);
const BASE = process.env.SHOTS_URL ?? 'http://localhost:4174';
const ONLY = process.env.ONLY ? new Set(process.env.ONLY.split(',')) : null;
const OUT = resolve(ROOT, 'public/shots');
const DATA = resolve(ROOT, 'src/seo/shots.json');

const codexVi = JSON.parse(readFileSync(resolve(ROOT, 'src/i18n/codex.vi.json'), 'utf8'));
const games = JSON.parse(readFileSync(resolve(ROOT, 'src/i18n/games.vi.json'), 'utf8'));
const ids = Object.keys(codexVi.entries);
const data = existsSync(DATA) ? JSON.parse(readFileSync(DATA, 'utf8')) : { codex: { vi: {}, en: {} }, sgk: {} };

const INIT = (allIds) => {
  try {
    localStorage.setItem('astrosphere.mode.v1', JSON.stringify('full'));
    localStorage.setItem('astrosphere.guide.v1', JSON.stringify({ hello: true }));
    localStorage.setItem('astrosphere.hint.v1', JSON.stringify(true));
    localStorage.setItem('astrosphere.history.v1', JSON.stringify({ intro: true }));
    // Mọi bài đã khám phá và đã đọc: không có hoạt ảnh mở khóa đè lên hình.
    localStorage.setItem('astrosphere.codex.v1', JSON.stringify({ discovered: allIds, read: allIds }));
  } catch {
    /* bộ nhớ bị chặn */
  }
};

const save = () => writeFileSync(DATA, `${JSON.stringify(data, null, 2)}\n`);

const browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });

async function context(lang, scale, height = 760) {
  const ctx = await browser.newContext({
    locale: lang === 'vi' ? 'vi-VN' : 'en-US',
    viewport: { width: 1280, height },
    deviceScaleFactor: scale,
    reducedMotion: 'reduce',
    colorScheme: 'dark',
  });
  await ctx.addInitScript(INIT, ids);
  return ctx;
}

const rel = (p) => `/shots/${p}`;
function target(p) {
  const f = resolve(OUT, p);
  mkdirSync(dirname(f), { recursive: true });
  return f;
}

/** Mã hóa ảnh PNG thành WebP bằng chính Chromium (canvas), không cần thư viện ảnh. */
let encoder = null;
async function webp(png, file, quality) {
  encoder ??= await (await browser.newContext()).newPage();
  const url = await encoder.evaluate(
    async ([b64, q]) => {
      const img = new Image();
      img.src = `data:image/png;base64,${b64}`;
      await img.decode();
      const c = document.createElement('canvas');
      c.width = img.naturalWidth;
      c.height = img.naturalHeight;
      c.getContext('2d').drawImage(img, 0, 0);
      return c.toDataURL('image/webp', q);
    },
    [png.toString('base64'), quality],
  );
  if (!url.startsWith('data:image/webp')) throw new Error('Chromium không mã hóa được WebP');
  writeFileSync(target(file), Buffer.from(url.slice(url.indexOf(',') + 1), 'base64'));
}

async function size(el) {
  const b = await el.boundingBox();
  return { w: Math.round(b.width), h: Math.round(b.height) };
}

// ------------------------------------------------------------------------------------------- USACodex
for (const lang of ['vi', 'en']) {
  const ctx = await context(lang, 2);
  const page = await ctx.newPage();
  for (const id of ids) {
    if (ONLY && !ONLY.has(id)) continue;
    const rec = {};
    try {
    await page.goto(`${BASE}/?lang=${lang}&quality=fixed&codex=${id}`);
    await page.waitForSelector('#cdx-page-title', { timeout: 30000 });
    await page.waitForFunction(() => document.querySelectorAll('.view__canvas canvas').length >= 2, null, { timeout: 30000 });
    await page.waitForTimeout(600);

    const fig = await page.$('.cdx-figure[data-visual]');
    if (fig) {
      const svg = await fig.$('svg');
      const file = `codex/${lang}/${id}-fig.webp`;
      await webp(await (svg ?? fig).screenshot(), file, 0.9);
      rec.fig = { src: rel(file), ...(await size(svg ?? fig)), caption: (await fig.$eval('figcaption', (n) => n.textContent.trim())) || '' };
    }
    const facts = await page.$$eval('.cdx-facts:not(.cdx-facts--formula) dl', (dls) =>
      dls.flatMap((dl) => [...dl.querySelectorAll('dt')].map((dt) => [dt.textContent.trim(), dt.nextElementSibling?.textContent.trim() ?? ''])),
    );
    if (facts.length) {
      rec.facts = facts;
      rec.factsSrc = await page.$eval('.cdx-facts__src', (n) => n.textContent.trim()).catch(() => '');
    }

    const sim = await page.$('.cdx-page__sim button');
    if (sim) {
      await sim.click();
      await page.waitForFunction(() => !document.getElementById('dlg-codex')?.open);
      // Ảnh minh họa không cần nút điều khiển và lời nhắc thao tác; thẻ thông tin chỉ giữ cho bài về một thiên thể.
      await page.addStyleTag({
        content: `.view__tools, .view__hint${facts.length ? '' : ', .infocard'} { visibility: hidden !important; }`,
      });
      await page.waitForTimeout(2500);
      const views = await page.$('.views');
      const file = `codex/${lang}/${id}-sim.webp`;
      await webp(await views.screenshot({ scale: 'css' }), file, 0.8);
      rec.sim = { src: rel(file), ...(await size(views)) };
    }
    } catch (err) {
      console.error('LỖI', lang, id, err.message.split('\n')[0]);
      continue;
    }
    data.codex[lang][id] = rec;
    save();
    console.log(lang, id, Object.keys(rec).join(' '));
  }
  await ctx.close();
}

// ------------------------------------------------------------------------------------------- SGK (chỉ tiếng Việt)
{
  // Cao hơn để cả khung mô hình nằm gọn dưới thanh tiêu đề của hộp USACodex.
  const ctx = await context('vi', 1.5, 1500);
  const page = await ctx.newPage();
  for (const [labId, lab] of Object.entries(games.labs.items)) {
    if (ONLY && !ONLY.has(labId)) continue;
    await page.goto(`${BASE}/?lang=vi&quality=fixed&codex=sgk`);
    const card = page.locator('.sgk-labcard', { has: page.locator('.sgk-labcard__title', { hasText: lab.title }) });
    await card.first().click();
    await page.waitForSelector('.sgk-lab__view canvas');
    // Hộp USACodex cao tối đa ~800 px: cho nó giãn hết chiều cao để mọi khung của mô hình nằm trọn trong ảnh.
    await page.addStyleTag({
      content:
        '#dlg-codex{max-height:none!important;height:auto!important;margin-top:0!important;top:0!important}' +
        '#dlg-codex .cdx__body,#dlg-codex .cdx-main,#dlg-codex .cdx-games{max-height:none!important;height:auto!important;overflow:visible!important}',
    });
    const steps = [];
    const n = lab.steps?.length ?? 0;
    for (let i = 0; i < Math.max(1, n); i++) {
      if (i > 0) await page.locator('.sgk-lab__stepbtns button').last().click();
      // Bấm «Bước sau» làm hộp thoại cuộn theo tiêu điểm: cuộn về đầu để thanh tiêu đề không che hình.
      await page.evaluate(() => {
        for (let el = document.querySelector('.sgk-lab__view'); el; el = el.parentElement) el.scrollTop = 0;
      });
      await page.waitForTimeout(900);
      const clip = await page.$$eval('.sgk-lab__view', (vs) => {
        const rs = vs.map((v) => v.getBoundingClientRect());
        const x = Math.min(...rs.map((r) => r.left));
        const y = Math.min(...rs.map((r) => r.top));
        return { x, y, width: Math.max(...rs.map((r) => r.right)) - x, height: Math.max(...rs.map((r) => r.bottom)) - y };
      });
      const file = `sgk/${labId}-${i + 1}.webp`;
      await webp(await page.screenshot({ clip }), file, 0.8);
      steps.push({ src: rel(file), w: Math.round(clip.width), h: Math.round(clip.height) });
    }
    data.sgk[labId] = steps;
    save();
    console.log('sgk', labId, steps.length);
  }
  await ctx.close();
}

await browser.close();
writeFileSync(DATA, `${JSON.stringify(data, null, 2)}\n`);
console.log('wrote', DATA);
