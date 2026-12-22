// Trang riêng của «Chuyện trời Việt» và của từng chặng, sinh lúc build từ chính dist/index.html (plugin `seoPages` trong
// vite.config.ts): cùng một ứng dụng, chỉ khác tiêu đề, mô tả, ảnh xem trước và phần giới thiệu bằng chữ. Nhờ vậy dán
// đường dẫn vào Facebook, Zalo… hiện đúng chặng, và công cụ tìm kiếm có trang riêng cho mỗi chặng. Chỉ có tiếng Việt.
// Ứng dụng đọc địa chỉ và mở đúng chặng ở src/main.ts và src/story/address.ts.

import { storyPath, STOP_SLUG } from '../story/paths.ts';
import type { StopId } from '../story/stops.ts';
import { esc, SITE, type Page } from './pages.ts';

export interface StoryContent {
  ui: { title: string; stopOf: string };
  map: { lede: string };
  stops: Record<string, { title: string; hook: string; when: string }>;
}

/** Ảnh xem trước (scripts/capture-story-cards.mjs), trong public/. */
export const storyCard = (stop: StopId | null): string => `shots/chuyen-troi-viet/${stop ?? 'hanh-trinh'}.jpg`;

/** Thay đúng một chỗ; index.html đổi cấu trúc thì build dừng lại thay vì lặng lẽ ra trang sai. */
function swap(html: string, re: RegExp, to: string): string {
  if (!re.test(html)) throw new Error(`story pages: không thấy ${re} trong index.html`);
  return html.replace(re, () => to);
}

export function storyPages(index: string, { ui, map, stops }: StoryContent, hasImage: (rel: string) => boolean): Page[] {
  const ids = [null, ...(Object.keys(STOP_SLUG) as StopId[])];
  return ids.map((stop, n): Page => {
    const s = stop && stops[stop];
    const url = SITE + storyPath(stop);
    const title = s ? `${s.title} | ${ui.title}` : `${ui.title} | AstroSphere`;
    const no = ui.stopOf.replace('{n}', String(n)).replace('{total}', String(ids.length - 1));
    const desc = s ? `${s.hook}${/[.?!]$/.test(s.hook) ? '' : '.'} ${no}: ${s.when}.` : map.lede;
    const image = hasImage(storyCard(stop)) ? `${SITE}/${storyCard(stop)}` : null;
    const ld = {
      '@context': 'https://schema.org',
      '@type': 'LearningResource',
      name: s ? s.title : ui.title,
      description: desc,
      url,
      inLanguage: 'vi',
      isAccessibleForFree: true,
      ...(image && { image }),
      isPartOf: s ? { '@type': 'CreativeWork', name: ui.title, url: SITE + storyPath(null) } : { '@type': 'WebApplication', name: 'AstroSphere', url: `${SITE}/` },
      author: { '@type': 'Organization', name: 'CLB Thiên văn USAC' },
    };
    const meta: [string, string][] = [
      ['description', desc],
      ['og:type', 'article'],
      ['og:title', title],
      ['og:description', desc],
      ['og:url', url],
      ['twitter:title', title],
    ];
    if (image) meta.push(['og:image', image], ['og:image:width', '1200'], ['og:image:height', '630'], ['og:image:alt', title], ['twitter:card', 'summary_large_image']);
    let html = swap(index, /<title>[^<]*<\/title>/, `<title>${esc(title)}</title>\n    <link rel="canonical" href="${url}" />`);
    for (const [k, v] of meta) html = swap(html, new RegExp(`(?<=<meta\\s+(?:name|property)="${k}"\\s+content=")[^"]*`), esc(v));
    // Trang không có bản tiếng Anh: bỏ các thẻ trỏ sang ngôn ngữ khác của trang chủ.
    html = swap(html, /\s*<meta property="og:locale:alternate"[^>]*>/, '');
    html = swap(html, /(\s*<link rel="alternate" hreflang="[^>]*>)+/, '');
    html = swap(html, /(?<=<script type="application\/ld\+json">)[\s\S]*?(?=<\/script>)/, JSON.stringify(ld).replace(/</g, '\\u003c'));
    const more = s ? `<p>${esc(ui.title)}: ${esc(map.lede)}</p>` : `<ol>${Object.values(stops).map((x) => `<li>${esc(x.title)}: ${esc(x.when)}</li>`).join('')}</ol>`;
    html = swap(html, /(?<=<section id="site-intro" class="sr-only">)[\s\S]*?(?=<\/section>)/, `<div lang="vi"><h2>${esc(s ? s.title : ui.title)}</h2><p>${esc(desc)}</p>${more}</div>`);
    return { file: `${storyPath(stop).slice(1)}index.html`, url, html };
  });
}
