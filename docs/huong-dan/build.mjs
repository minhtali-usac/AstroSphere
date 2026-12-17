// Dựng «AstroSphere — Hướng dẫn sử dụng» thành PDF.
//
//   1. Chụp ảnh minh họa từ chính ứng dụng, có khung và số chú thích (shots.mjs) → img/*.jpg + img/shots.json.
//   2. Ghép manual.html: thay mỗi <figure data-shot="…"> bằng ảnh, số hình và chú giải; đánh số chương, mục;
//      dựng mục lục.
//   3. In PDF bằng Chromium (page.pdf) hai lượt: lượt đầu để biết mỗi mục nằm ở trang nào (đọc bảng đích /Dests
//      của chính tệp PDF), lượt sau điền số trang vào mục lục.
//
// Chạy (từ gốc kho mã):
//   npm run build
//   npx vite preview --port 4175 --strictPort          (để chạy nền)
//   PLAYWRIGHT=<đường dẫn tới playwright/index.mjs> node docs/huong-dan/build.mjs
// Tùy chọn:
//   --no-shots          không chụp lại, dùng ảnh đã có trong img/ (khi chỉ sửa chữ)
//   --only=id,id        chỉ chụp lại vài ảnh (mã ảnh trong shots.mjs)
//   MANUAL_URL          địa chỉ bản xem thử (mặc định http://localhost:4175)

import { execSync } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { captureAll, saveMeta } from './shots.mjs';

const HERE = dirname(fileURLToPath(import.meta.url));
const ROOT = resolve(HERE, '../..');
const IMG = resolve(HERE, 'img');
const OUT_DIR = resolve(HERE, 'build');
const PDF = resolve(HERE, 'AstroSphere-Huong-dan-su-dung.pdf');
const args = process.argv.slice(2);
const noShots = args.includes('--no-shots');
const onlyArg = args.find((a) => a.startsWith('--only='));
const only = onlyArg ? new Set(onlyArg.slice(7).split(',')) : null;
const BASE = process.env.MANUAL_URL ?? 'http://localhost:4175';

const { chromium } = process.env.PLAYWRIGHT ? await import(pathToFileURL(process.env.PLAYWRIGHT).href) : await import('playwright');

// ------------------------------------------------------------------------------------------- 1. Ảnh
const META_FILE = resolve(IMG, 'shots.json');
let meta = existsSync(META_FILE) ? JSON.parse(readFileSync(META_FILE, 'utf8')) : {};
if (!noShots) {
  try {
    await fetch(BASE);
  } catch {
    console.error(`Không mở được ${BASE}. Chạy «npm run build» rồi «npx vite preview --port 4175 --strictPort» trước.`);
    process.exit(1);
  }
  const fresh = await captureAll({ chromium, base: BASE, outDir: IMG, only });
  meta = saveMeta(IMG, fresh, meta);
}

// ------------------------------------------------------------------------------------------- 2. Ghép HTML
const esc = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const strip = (s) => s.replace(/<[^>]+>/g, '').replace(/\s+/g, ' ').trim();
const slug = (s) =>
  strip(s)
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/đ/g, 'd')
    .replace(/Đ/g, 'D')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');

// Bỏ mọi chú thích HTML (trừ hai dấu chỗ <!--BASE-->, <!--TOC-->) để ví dụ trong chú thích không bị xử lý như nội dung.
let html = readFileSync(resolve(HERE, 'manual.html'), 'utf8').replace(/<!--(?!BASE-->|TOC-->)[\s\S]*?-->/g, '');

let version = 'không rõ';
try {
  version = execSync('git log -1 --format=%h', { cwd: ROOT }).toString().trim();
} catch {
  /* không có git */
}
const today = new Date();
html = html
  .replaceAll('{{VERSION}}', version)
  .replaceAll('{{DATE}}', `${String(today.getDate()).padStart(2, '0')}/${String(today.getMonth() + 1).padStart(2, '0')}/${today.getFullYear()}`);

// Hình: <figure data-shot="id" class="…">Chú thích</figure>
let figNo = 0;
const missingShots = [];
html = html.replace(/<figure data-shot="([^"]+)"([^>]*)>([\s\S]*?)<\/figure>/g, (_, id, attrs, caption) => {
  const m = meta[id];
  figNo += 1;
  const cls = (attrs.match(/class="([^"]*)"/) ?? [])[1] ?? '';
  if (!m) {
    missingShots.push(id);
    return `<figure class="shot shot--missing ${cls}" id="hinh-${figNo}"><div class="shot__missing">Thiếu ảnh «${esc(id)}»</div><figcaption><b>Hình ${figNo}.</b> ${caption.trim()}</figcaption></figure>`;
  }
  const callouts = m.marks.length
    ? `<ol class="callouts">${m.marks.map((k) => `<li><span class="callouts__n">${k.n}</span>${esc(k.label)}</li>`).join('')}</ol>`
    : '';
  return `<figure class="shot ${cls}" id="hinh-${figNo}"><img src="img/${m.file}" width="${m.w}" height="${m.h}" alt="${esc(strip(caption))}"><figcaption><b>Hình ${figNo}.</b> ${caption.trim()}</figcaption>${callouts}</figure>`;
});

// Nhóm hình đặt cạnh nhau: <div class="shots-row">…</div> giữ nguyên (CSS lo phần còn lại).

// Đánh số chương (h1 trong section.chapter) và mục (h2), gắn id, gom cho mục lục.
const toc = [];
let ch = 0; // chương
let ap = 0; // phụ lục (A, B, …)
let sec = 0;
let cur = '';
html = html.replace(/<(h1|h2)([^>]*)>([\s\S]*?)<\/\1>/g, (all, tag, attrs, inner) => {
  if (/data-notoc/.test(attrs)) return all;
  const appendix = tag === 'h1' && /data-appendix/.test(attrs);
  let num = '';
  if (tag === 'h1') {
    sec = 0;
    if (appendix) cur = String.fromCharCode(65 + ap++);
    else cur = String(++ch);
    num = appendix ? `Phụ lục ${cur}` : cur;
  } else {
    sec += 1;
    num = `${cur}.${sec}`;
  }
  const idMatch = attrs.match(/id="([^"]+)"/);
  const id = idMatch ? idMatch[1] : `${tag === 'h1' ? 'chuong' : 'muc'}-${num.replace(/[^0-9A-Za-z]+/g, '-')}-${slug(inner)}`.slice(0, 80);
  const rest = attrs.replace(/\s*id="[^"]*"/, '').replace(/\s*data-appendix/, '');
  toc.push({ level: tag === 'h1' ? 1 : 2, id, num, title: strip(inner), appendix });
  // Khoảng trắng cuối nhãn số để dấu trang PDF đọc thành «Chương 1 Giới thiệu», «1.1 …».
  const label = tag === 'h1' ? `<span class="h-num">${appendix ? num : `Chương ${num}`} </span>` : `<span class="h-num">${num} </span>`;
  return `<${tag} id="${id}"${rest}>${label}${inner}</${tag}>`;
});

function tocHtml(pages) {
  const rows = toc.map((t) => {
    const pg = pages?.[t.id] ?? '000';
    return `<li class="toc__${t.level === 1 ? 'ch' : 'sec'}"><a href="#${t.id}"><span class="toc__num">${t.num}</span><span class="toc__title">${esc(t.title)}</span><span class="toc__dots"></span><span class="toc__pg">${pg}</span></a></li>`;
  });
  return `<ol class="toc">${rows.join('')}</ol>`;
}

const HEAD_BASE = `<base href="${pathToFileURL(HERE).href}/">`;
const page = (pages) => html.replace('<!--BASE-->', HEAD_BASE).replace('<!--TOC-->', tocHtml(pages));

// ------------------------------------------------------------------------------------------- 3. PDF
/** Đọc bảng đích /Dests của PDF do Chromium (Skia) viết: tên → số trang (tính từ 1). */
function destPages(buf) {
  const s = buf.toString('latin1');
  const objs = new Map();
  for (const m of s.matchAll(/(?:^|\n)(\d+) 0 obj\s*([\s\S]*?)endobj/g)) objs.set(m[1], m[2]);
  const root = s.match(/\/Root (\d+) 0 R/)?.[1];
  const cat = objs.get(root) ?? '';
  // Thứ tự trang: đi cây /Pages theo /Kids.
  const order = [];
  const walk = (ref) => {
    const o = objs.get(ref) ?? '';
    if (/\/Type\s*\/Pages\b/.test(o)) {
      const kids = o.match(/\/Kids\s*\[([^\]]*)\]/)?.[1] ?? '';
      for (const k of kids.matchAll(/(\d+) 0 R/g)) walk(k[1]);
    } else order.push(ref);
  };
  walk(cat.match(/\/Pages (\d+) 0 R/)?.[1]);
  const pageOf = new Map(order.map((r, i) => [r, i + 1]));
  const destsRef = cat.match(/\/Dests (\d+) 0 R/)?.[1];
  const dests = objs.get(destsRef) ?? '';
  const out = {};
  for (const m of dests.matchAll(/\/([^\s[/]+)\s*\[(\d+) 0 R/g)) {
    const name = m[1].replace(/#([0-9A-Fa-f]{2})/g, (_, x) => String.fromCharCode(parseInt(x, 16)));
    out[name] = pageOf.get(m[2]);
  }
  return { pages: out, count: order.length };
}

mkdirSync(OUT_DIR, { recursive: true });
const browser = await chromium.launch();
/** `final`: thêm dấu trang (outline) và cấu trúc thẻ cho PDF. Hai tùy chọn này khiến Chromium ghi đích liên kết dạng
 *  tường minh thay vì bảng /Dests, nên các lượt đo trang in không kèm chúng (bố cục trang không đổi). */
async function render(htmlText, final = false) {
  const file = resolve(OUT_DIR, 'manual.html');
  writeFileSync(file, htmlText);
  const p = await browser.newPage();
  await p.goto(pathToFileURL(file).href, { waitUntil: 'load' });
  await p.evaluate(() => document.fonts.ready);
  const buf = await p.pdf({ format: 'A4', preferCSSPageSize: true, printBackground: true, outline: final, tagged: final });
  await p.close();
  return buf;
}

let pages = null;
let buf;
for (let pass = 1; pass <= 3; pass++) {
  buf = await render(page(pages));
  const got = destPages(buf);
  const next = Object.fromEntries(toc.map((t) => [t.id, got.pages[t.id] ?? '?']));
  const same = pages && toc.every((t) => pages[t.id] === next[t.id]);
  console.log(`lượt ${pass}: ${got.count} trang`);
  if (same) break;
  pages = next;
}
const measured = destPages(buf).count;
buf = await render(page(pages), true);
await browser.close();
const finalCount = (buf.toString('latin1').match(/\/Type\s*\/Page\b/g) ?? []).length;
if (finalCount !== measured) console.warn(`Số trang bản cuối (${finalCount}) khác lượt đo (${measured}): kiểm tra lại mục lục.`);
writeFileSync(PDF, buf);
const unresolved = toc.filter((t) => pages[t.id] === '?').map((t) => t.id);
if (unresolved.length) console.warn('Không tìm được trang cho:', unresolved.join(', '));
if (missingShots.length) console.warn('Thiếu ảnh:', missingShots.join(', '));
console.log(`Đã ghi ${PDF} (${figNo} hình, ${toc.length} mục lục).`);
