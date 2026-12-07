// Kiểm tra nghiệm thu: tám mô hình trực quan SGK không làm nghẽn luồng chính khi đang chạy.
//
// Lỗi đã gặp (12/2026): mỗi khung hình xin requestAnimationFrame hai lần, số vòng lặp nhân đôi sau mỗi khung; sau vài
// giây trang bận 100%, giật và không nhận cú bấm trên mọi máy. Kiểm tra này mở từng mô hình, bấm chạy, đo 3 giây:
//  - số lần gọi rAF mỗi giây ≤ 300 (một vòng lặp trên màn hình ≤ 240 Hz, cộng vòng lặp khác của trang);
//  - thời gian chạy mã ≤ 40 % thời gian đo; không có tác vụ dài quá 200 ms; không có lỗi JavaScript.
//
// Dùng giao thức DevTools trực tiếp (Node ≥ 22, không cần Playwright): chỉ cần một Chromium.
//   npx vite --port 5173 --strictPort (nền), rồi CHROME=<đường dẫn chrome> node docs/redesign/uat/sgk-labs.mjs
// Biến môi trường: CHROME (bắt buộc nếu không có PLAYWRIGHT), PLAYWRIGHT (lấy Chromium của Playwright),
// UAT_URL (mặc định http://127.0.0.1:5173/?lang=vi).
import { spawn } from 'node:child_process';
import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const URL = process.env.UAT_URL ?? 'http://127.0.0.1:5173/?lang=vi';
let CHROME = process.env.CHROME;
if (!CHROME) {
  const PW = process.env.PLAYWRIGHT ?? '/opt/node-tools/node_modules/playwright/index.mjs';
  CHROME = (await import(PW)).chromium.executablePath();
}
const PORT = 9333;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const chrome = spawn(
  CHROME,
  ['--headless=new', `--remote-debugging-port=${PORT}`, `--user-data-dir=${mkdtempSync(join(tmpdir(), 'sgk-labs-'))}`, '--window-size=1440,900', '--no-first-run', '--lang=vi-VN', 'about:blank'],
  { stdio: 'ignore' },
);

const results = [];
const check = (name, ok, detail = '') => {
  results.push(!!ok);
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${detail ? `  (${detail})` : ''}`);
};

try {
  let targets = [];
  for (let i = 0; i < 50 && !targets.length; i++) {
    try {
      targets = (await (await fetch(`http://127.0.0.1:${PORT}/json/list`)).json()).filter((t) => t.type === 'page');
    } catch {
      /* Chromium chưa sẵn sàng */
    }
    if (!targets.length) await sleep(200);
  }
  const ws = new WebSocket(targets[0].webSocketDebuggerUrl);
  await new Promise((r) => (ws.onopen = r));
  let seq = 0;
  const waiting = new Map();
  const errors = [];
  ws.onmessage = (m) => {
    const d = JSON.parse(m.data);
    if (d.method === 'Runtime.exceptionThrown') errors.push(d.params.exceptionDetails.exception?.description?.split('\n')[0] ?? 'exception');
    if (d.id && waiting.has(d.id)) {
      waiting.get(d.id)(d);
      waiting.delete(d.id);
    }
  };
  const send = (method, params = {}) =>
    new Promise((r) => {
      const id = ++seq;
      waiting.set(id, r);
      ws.send(JSON.stringify({ id, method, params }));
    });
  const ev = async (expression) => {
    const r = await send('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true });
    if (r.result?.exceptionDetails) throw new Error(r.result.exceptionDetails.exception?.description ?? 'evaluate failed');
    return r.result?.result?.value;
  };
  const metrics = async () => Object.fromEntries((await send('Performance.getMetrics')).result.metrics.map((m) => [m.name, m.value]));

  await send('Page.enable');
  await send('Runtime.enable');
  await send('Performance.enable');
  await send('Page.addScriptToEvaluateOnNewDocument', {
    source: `
      localStorage.setItem('astrosphere.guide.v1', '{"hello":true}');
      localStorage.setItem('astrosphere.mode.v1', '"full"');
      window.__raf = 0; window.__long = [];
      const raf = window.requestAnimationFrame.bind(window);
      window.requestAnimationFrame = (cb) => raf((t) => { window.__raf++; cb(t); });
      new PerformanceObserver((l) => { for (const e of l.getEntries()) window.__long.push(Math.round(e.duration)); }).observe({ type: 'longtask' });
    `,
  });
  await send('Page.navigate', { url: URL });
  await sleep(4000);

  const labButtons = `[...document.querySelectorAll('button')].filter((b) => (b.getAttribute('aria-label') || '').startsWith('Mở mô hình'))`;
  await ev(`[...document.querySelectorAll('button')].find((b) => (b.getAttribute('aria-label') || b.textContent).startsWith('USACodex')).click()`);
  await sleep(1500);
  await ev(`document.querySelector('.cdx-tile--sgk').click()`);
  await sleep(1500);
  const n = await ev(`${labButtons}.length`);
  check('tám mô hình trong bảng chọn', n === 8, `${n}`);

  for (let i = 0; i < n; i++) {
    const title = await ev(`(() => { const b = ${labButtons}[${i}]; b.click(); return b.getAttribute('aria-label'); })()`);
    await sleep(800);
    await ev(`(() => { const p = document.querySelector('.sgk-lab__play'); if (p && p.getAttribute('aria-pressed') !== 'true') p.click(); })()`);
    // Để lỗi kiểu nhân đôi kịp lộ ra (sau ~1 giây đã có hàng nghìn vòng lặp).
    await sleep(1500);
    await ev(`window.__raf = 0; window.__long.length = 0`);
    const a = await metrics();
    await sleep(3000);
    const b = await metrics();
    const s = await ev(`({ raf: window.__raf, longMax: Math.max(0, ...window.__long), playing: document.querySelector('.sgk-lab__play')?.getAttribute('aria-pressed') })`);
    const script = (b.ScriptDuration - a.ScriptDuration) / (b.Timestamp - a.Timestamp);
    const rate = s.raf / (b.Timestamp - a.Timestamp);
    check(
      `${title}: luồng chính không nghẽn`,
      s.playing === 'true' && rate <= 300 && script <= 0.4 && s.longMax <= 200,
      `rAF ${Math.round(rate)}/s, mã ${Math.round(script * 100)} %, tác vụ dài nhất ${s.longMax} ms`,
    );
    await ev(`[...document.querySelectorAll('button')].find((b) => (b.getAttribute('aria-label') || '').startsWith('Rời mô hình'))?.click()`);
    await sleep(800);
  }
  check('không có lỗi JavaScript', errors.length === 0, errors.slice(0, 3).join(' | '));
  ws.close();
} finally {
  chrome.kill();
}

const failed = results.filter((ok) => !ok).length;
console.log(failed ? `SGK LABS FAIL (${failed})` : 'SGK LABS PASS');
process.exit(failed ? 1 : 0);
