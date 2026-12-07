import { describe, expect, it } from 'vitest';
import codexEn from '../i18n/codex.en.json';
import codexVi from '../i18n/codex.vi.json';
import games from '../i18n/games.vi.json';
import { buildPages, inline, renderLines, sitemap, slugify, SITE, PAGE_DIRS, type CodexContent, type GamesContent, type Shots } from './pages';

const pages = buildPages(codexVi as CodexContent, codexEn as CodexContent, games as unknown as GamesContent);
const byFile = new Map(pages.map((p) => [p.file, p]));

describe('trang tĩnh cho công cụ tìm kiếm', () => {
  it('slug bỏ dấu tiếng Việt', () => {
    expect(slugify('Xích đạo trời')).toBe('xich-dao-troi');
    expect(slugify('Độ cao thiên cực = vĩ độ')).toBe('do-cao-thien-cuc-vi-do');
    expect(slugify('Giờ thiên văn LST và GST')).toBe('gio-thien-van-lst-va-gst');
  });

  it('mỗi bài USACodex có một trang mỗi ngôn ngữ, địa chỉ không trùng', () => {
    const n = Object.keys(codexVi.entries).length;
    expect(pages.filter((p) => /^codex\/.+\/index\.html$/.test(p.file))).toHaveLength(n);
    expect(pages.filter((p) => /^en\/codex\/.+\/index\.html$/.test(p.file))).toHaveLength(n);
    expect(new Set(pages.map((p) => p.file)).size).toBe(pages.length);
    expect(new Set(pages.map((p) => p.url)).size).toBe(pages.length);
    for (const p of pages) {
      expect(p.file).toMatch(/^[a-z0-9/-]+\/index\.html$/);
      expect(PAGE_DIRS.some((d) => p.file.startsWith(d))).toBe(true);
      expect(p.url.startsWith(`${SITE}/`)).toBe(true);
    }
  });

  it('có mục lục USACodex và trang SGK cho mọi mô hình', () => {
    expect(byFile.has('codex/index.html')).toBe(true);
    expect(byFile.has('en/codex/index.html')).toBe(true);
    expect(byFile.has('sgk/index.html')).toBe(true);
    for (const lab of Object.values(games.labs.items)) expect(byFile.has(`sgk/${slugify(lab.title)}/index.html`)).toBe(true);
  });

  it('mỗi trang có tiêu đề, mô tả, canonical, JSON-LD hợp lệ và không còn đánh dấu thô', () => {
    for (const p of pages) {
      const { html } = p;
      expect(html).toMatch(/<title>[^<]+<\/title>/);
      expect(html).toMatch(/<meta name="description" content="[^"]{20,}"/);
      expect(html).toContain(`<link rel="canonical" href="${p.url}" />`);
      expect(html.match(/<h1>/g)).toHaveLength(1);
      const ld = html.match(/<script type="application\/ld\+json">(.+?)<\/script>/)![1];
      expect(() => JSON.parse(ld)).not.toThrow();
      const text = html.replace(/<script[\s\S]*?<\/script>/g, '').replace(/<math[\s\S]*?<\/math>/g, '');
      expect(text, p.file).not.toMatch(/\*\*|\\\(|\\\)|^\$\$|undefined|\[object/m);
      expect(text, p.file).not.toMatch(/katex-error|ParseError/);
      // Mọi liên kết nội bộ tới trang tĩnh phải trỏ tới trang có thật.
      for (const [, href] of html.matchAll(/href="(\/(?:codex|en|sgk)\/[^"]*)"/g)) expect(byFile.has(`${href.slice(1)}index.html`), href).toBe(true);
    }
  });

  it('trang hai ngôn ngữ trỏ hreflang vào nhau', () => {
    const vi = pages.find((p) => p.file === `codex/${slugify(codexVi.entries.equator.title)}/index.html`)!;
    expect(vi.alt?.en).toBe(`${SITE}/en/codex/${slugify(codexEn.entries.equator.title)}/`);
    expect(vi.html).toContain(`hreflang="en" href="${vi.alt!.en}"`);
    expect(vi.html).toContain('href="/?lang=vi&codex=equator"');
  });

  it('cú pháp dòng giống hộp thoại: đậm, công thức MathML, thoát HTML', () => {
    expect(inline('a **b** <c>')).toBe('a <strong>b</strong> &lt;c&gt;');
    expect(inline('\\(x^2\\)')).toContain('<math');
    const body = renderLines(['$$ Chú thích :: a = b', '$$ c', 'đoạn', '- một', '- hai']);
    expect(body).toMatch(/^<div class="formula-grid"><figure class="formula"><figcaption>Chú thích<\/figcaption>.*<\/figure><figure/);
    expect(body).toContain('</div><p>đoạn</p><ul><li>một</li><li>hai</li></ul>');
  });

  it('dùng ảnh chụp từ ứng dụng khi có: hình đánh số, ảnh mạng xã hội, số liệu, ảnh từng bước SGK', () => {
    const shots: Shots = {
      codex: {
        vi: {
          polaris: {
            fig: { src: '/shots/codex/vi/polaris-fig.png', w: 300, h: 211, caption: 'Polaris giữa các sao' },
            sim: { src: '/shots/codex/vi/polaris-sim.jpg', w: 1248, h: 589 },
            facts: [['Cấp sao m', '1,98']],
            factsSrc: 'Nguồn: HYG',
          },
        },
        en: {},
      },
      sgk: { sky: [{ src: '/shots/sgk/sky-1.jpg', w: 729, h: 455 }] },
    };
    const all = buildPages(codexVi as CodexContent, codexEn as CodexContent, games as unknown as GamesContent, shots);
    const pol = all.find((p) => p.file === `codex/${slugify(codexVi.entries.polaris.title)}/index.html`)!.html;
    expect(pol).toContain('<img src="/shots/codex/vi/polaris-fig.png" width="300" height="211"');
    expect(pol).toContain('<strong>Hình 1.</strong> Polaris giữa các sao');
    expect(pol).toContain('<strong>Hình 2.</strong>');
    expect(pol).toContain(`<meta property="og:image" content="${SITE}/shots/codex/vi/polaris-sim.jpg" />`);
    expect(pol).toContain('<th scope="row">Cấp sao m</th><td>1,98</td>');
    const sky = all.find((p) => p.file === `sgk/${slugify(games.labs.items.sky.title)}/index.html`)!.html;
    expect(sky).toContain('src="/shots/sgk/sky-1.jpg"');
    expect(sky.match(/<details>/g)).toHaveLength(games.labs.items.sky.steps.length);
    // Không có ảnh thì không có thẻ <img> nào ngoài biểu trưng.
    const plainPage = pages.find((p) => p.file === 'codex/index.html')!.html;
    expect(plainPage.match(/<img /g)).toHaveLength(1);
  });

  it('bài trước / bài tiếp theo thứ tự chương', () => {
    const first = codexVi.categories[0].entries;
    const second = pages.find((p) => p.file === `codex/${slugify(codexVi.entries[first[1] as keyof typeof codexVi.entries].title)}/index.html`)!.html;
    expect(second).toContain(`href="/codex/${slugify(codexVi.entries[first[0] as keyof typeof codexVi.entries].title)}/"`);
    expect(second).toContain('Chương 1 · ');
    expect(second).toContain('Bài 1.2');
  });

  it('sitemap gồm ứng dụng và mọi trang', () => {
    const xml = sitemap(pages);
    expect(xml.match(/<loc>/g)).toHaveLength(pages.length + 3);
    expect(xml).toContain(`<loc>${SITE}/?lang=en</loc>`);
    expect(xml).not.toContain('&codex');
  });
});
