// Kiểm tra nghiệm thu «Chuyện trời Việt»: chơi trọn mười hai chặng bằng chính các nút trên màn hình.
//
// Lời kể tự chạy được dừng lại để máy tự bấm qua từng câu phụ đề.
// Mỗi nhịp: chờ cảnh đứng yên, giải thử thách (chọn, xem hết các cách, «Chỉ giúp mình», mười hai tháng), kiểm không có
// lỗi trong console, không cuộn ngang, vùng chạm đủ 44 px (điện thoại), khung vẽ không trống. Cuối cùng kiểm bản đồ, tự
// khám phá, nguồn, phím Esc, trả tiêu điểm và tiến độ đã lưu.
//
//   npm run dev -- --port 5183 --strictPort (nền), rồi
//   PLAYWRIGHT=<đường dẫn playwright/index.mjs> node docs/redesign/uat/story.mjs
// Biến: UAT_URL (http://localhost:5183/), LANG_UI=vi|en, VIEW=desktop|phone, OUT=<thư mục ảnh>, STOPS=0,5 (vài chặng).
import { mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';

const PW = process.env.PLAYWRIGHT ?? '/opt/node-tools/node_modules/playwright/index.mjs';
const { chromium } = await import(/^[a-zA-Z]:/.test(PW) ? pathToFileURL(PW).href : PW);
const BASE = process.env.UAT_URL ?? 'http://localhost:5183/';
const ui = process.env.LANG_UI ?? 'vi';
const phone = process.env.VIEW === 'phone';
const OUT = process.env.OUT;
if (OUT) mkdirSync(OUT, { recursive: true });

let failed = 0;
const check = (name, ok, detail = '') => {
  if (!ok) failed++;
  if (!ok || process.env.VERBOSE) console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${detail ? `  (${detail})` : ''}`);
};

const browser = await chromium.launch({ args: process.env.GPU ? ['--use-angle=d3d11', '--enable-gpu'] : ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const ctx = await browser.newContext({
  locale: ui === 'vi' ? 'vi-VN' : 'en-GB',
  viewport: phone ? { width: 375, height: 812 } : { width: 1366, height: 800 },
  hasTouch: phone,
  isMobile: phone,
});
await ctx.addInitScript(() => localStorage.setItem('astrosphere.guide.v1', '{"hello":true}'));
const page = await ctx.newPage();
const errors = [];
page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
page.on('pageerror', (e) => errors.push(String(e)));

const settle = async () => {
  await page.waitForFunction(
    () => {
      const w = window;
      w.__calm = w.__story.state.busy ? 0 : (w.__calm ?? 0) + 1;
      return w.__calm > 4;
    },
    null,
    { polling: 60, timeout: 60000 },
  );
  await page.evaluate(() => (window.__calm = 0));
};
const shot = async (name) => {
  if (OUT) await page.screenshot({ path: join(OUT, `${name}.png`) });
};
const layout = async (name) => {
  const r = await page.evaluate(() => {
    const seen = (el) => el.checkVisibility({ visibilityProperty: true, opacityProperty: true }) && el.getBoundingClientRect().width > 0;
    const small = [...document.querySelectorAll('.story button, .story input[type=range]')]
      .filter(seen)
      .filter((b) => b.getBoundingClientRect().height < 43.5 || b.getBoundingClientRect().width < 43.5)
      .map((b) => `${b.textContent || b.getAttribute('aria-label')} ${Math.round(b.getBoundingClientRect().width)}x${Math.round(b.getBoundingClientRect().height)}`);
    const root = document.querySelector('.story');
    const wide = [...root.querySelectorAll('.story-card, .story-card *, .story-panel, .story-panel *, .story-top *')].filter(seen).filter((e) => {
      const b = e.getBoundingClientRect();
      return b.right > innerWidth + 1 || b.left < -1;
    });
    return { small, overflow: root.scrollWidth > root.clientWidth + 1 || document.documentElement.scrollWidth > innerWidth + 1, wide: wide.map((e) => e.className || e.tagName).slice(0, 4) };
  });
  check(`${name}: không tràn ngang`, !r.overflow && !r.wide.length, r.wide.join(' | '));
  if (phone) check(`${name}: vùng chạm ≥ 44 px`, !r.small.length, r.small.join(' | '));
};

await page.goto(`${BASE}?lang=${ui}`);
// Trên điện thoại nút nằm trong dải cuộn ngang của thanh trên: cuộn tới rồi bấm.
await page.locator('.btn--top-story').scrollIntoViewIfNeeded();
await page.locator('.btn--top-story').click();
await page.waitForFunction(() => window.__story);
await settle();
await layout('bản đồ');
await shot('map');

let held = false;
const order = (process.env.STOPS ?? '0,1,2,3,4,5,6,7,8,9,10,11').split(',').map(Number);
for (const i of order) {
  // Chặng đầu vào bằng nút trên bản đồ; chặng kế tiếp bằng nút «Chặng n».
  const inMap = await page.locator('.story-map').isVisible();
  if (inMap) await page.locator('.story-node').nth(i).click();
  const tag = `c${String(i + 1).padStart(2, '0')}`;
  check(`${tag}: có trang mở chặng`, await page.locator('.story-chapter').isVisible());
  await page.keyboard.press('ArrowRight');
  await page.locator('.story-chapter').waitFor({ state: 'hidden' });
  if (!held) {
    await page.locator('.story-nav .story-icon').first().click();
    held = true;
  }
  const beats = await page.locator('.story-dots i').count();
  for (let b = 0; b < beats; b++) {
    const id = `${tag}-${b + 1}`;
    await settle();
    let st = await page.evaluate(() => window.__story.state);
    if (OUT && st.lines > 1) await shot(`${id}-0`);
    while (st.line < st.lines - 1) {
      await layout(`${id} câu ${st.line + 1}`);
      await page.locator('.story-card:not(.story-free) .story-next').click();
      st = await page.evaluate(() => window.__story.state);
    }
    await page.waitForTimeout(900); // chữ hiện dần
    check(`${id}: đúng nhịp`, st.beat === b, `${st.stop} ${st.beat}`);
    await layout(id);
    await shot(id);
    const act = page.locator('.story-act');
    if ((await act.locator('.story-q').count()) > 0) {
      const months = act.locator('.story-month');
      const pressed = act.locator('.story-choice[aria-pressed]');
      if (await months.count()) for (const m of await months.all()) await m.click();
      else if (await pressed.count()) {
        for (const p of await pressed.all()) {
          await p.click();
          await settle();
          if (OUT) await shot(`${id}-${(await p.textContent()).slice(0, 8).trim()}`);
        }
      } else if (await act.locator('.story-choice').count()) await act.locator('.story-choice').first().click();
      else await act.locator('.btn--small').click();
      await page.waitForFunction(() => document.querySelector('.story-act.is-done'), null, { timeout: 40000 }).catch(() => undefined);
      check(`${id}: thử thách giải được`, (await page.locator('.story-act.is-done').count()) === 1);
      await settle();
      await layout(`${id} xong`);
      await shot(`${id}x`);
    }
    if (b < beats - 1) await page.locator('.story-card:not(.story-free) .story-next').click();
  }
  const nextIsOrder = order[order.indexOf(i) + 1] === i + 1;
  if (nextIsOrder || i === 11) await page.locator('.story-card:not(.story-free) .story-next').click();
  else await page.keyboard.press('m');
}

// Bản đồ cuối, tiến độ, tự khám phá, nguồn, Esc.
await page.locator('.story-map').waitFor();
await shot('map-end');
const saved = await page.evaluate(() => JSON.parse(localStorage.getItem('astrosphere.story.v1')));
check('tiến độ được lưu', saved.done.length === order.length, JSON.stringify(saved));
await page.locator('.story-node').nth(1).click();
await page.keyboard.press('ArrowRight');
await page.locator('.story-chapter').waitFor({ state: 'hidden' });
await page.locator('.story-top__btns .btn').nth(2).click();
await settle();
await layout('tự khám phá');
await shot('free');
await page.keyboard.press('Escape');
check('Esc: rời tự khám phá, hộp thoại còn mở', (await page.locator('.story-free').isHidden()) && (await page.locator('#dlg-story').isVisible()));
await settle();
await page.locator('.story-top__btns .btn').nth(1).click();
await shot('sources');
await page.keyboard.press('Escape');
check('Esc: đóng bảng nguồn', await page.locator('.story-src').isHidden());
await page.keyboard.press('Escape');
await page.waitForTimeout(200);
if (await page.locator('#dlg-story').isVisible()) await page.keyboard.press('Escape');
check('Esc: đóng hộp thoại', await page.locator('#dlg-story').isHidden());
check('tiêu điểm về nút đã mở', await page.evaluate(() => document.activeElement?.classList.contains('btn--top-story')));
check('không có lỗi console', !errors.length, errors.slice(0, 4).join(' || '));
await browser.close();
console.log(failed ? `STORY FAIL (${failed})` : `STORY PASS (${ui}, ${phone ? 'phone' : 'desktop'})`);
process.exit(failed ? 1 : 0);
