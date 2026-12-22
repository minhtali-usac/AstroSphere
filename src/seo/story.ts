// Trang riêng của «Chuyện trời Việt» và của từng chặng, sinh lúc build từ chính dist/index.html (plugin `seoPages` trong
// vite.config.ts): cùng một ứng dụng, chỉ khác tiêu đề, mô tả, ảnh xem trước và phần giới thiệu bằng chữ. Nhờ vậy dán
// đường dẫn vào Facebook, Zalo… hiện đúng chặng, và công cụ tìm kiếm có trang riêng cho mỗi chặng.
// Ứng dụng đọc địa chỉ và mở đúng chặng ở src/main.ts và src/story/address.ts.

import type { Lang } from '../i18n/locale.ts';
import { storyPath, STOP_SLUG } from '../story/paths.ts';
import type { StopId } from '../story/stops.ts';
import { esc, SITE, type Page } from './pages.ts';

export interface StoryContent {
  ui: { title: string; stopOf: string };
  map: { kicker: string; lede: string };
  stops: Record<string, { title: string; hook: string; when: string }>;
}

/** Ảnh xem trước (scripts/capture-story-cards.mjs), trong public/. */
export const storyCard = (stop: StopId | null): string => `shots/chuyen-troi-viet/${stop ?? 'hanh-trinh'}.jpg`;

/** Thay đúng một chỗ; index.html đổi cấu trúc thì build dừng lại thay vì lặng lẽ ra trang sai. */
function swap(html: string, re: RegExp, to: string): string {
  if (!re.test(html)) throw new Error(`story pages: không thấy ${re} trong index.html`);
  return html.replace(re, () => to);
}

export function storyPages(index: string, text: Record<Lang, StoryContent>, hasImage: (rel: string) => boolean): Page[] {
  const stops = [null, ...(Object.keys(STOP_SLUG.vi) as StopId[])];
  return (['vi', 'en'] as const).flatMap((lang) =>
    stops.map((stop, n): Page => {
      const { ui, map, stops: all } = text[lang];
      const s = stop && all[stop];
      const url = SITE + storyPath(lang, stop);
      const alt = { vi: SITE + storyPath('vi', stop), en: SITE + storyPath('en', stop) };
      const title = s ? `${s.title} | ${ui.title}` : `${ui.title} | AstroSphere`;
      const no = ui.stopOf.replace('{n}', String(n)).replace('{total}', String(stops.length - 1));
      const lead = s ? s.hook + (/[.?!]$/.test(s.hook) ? '' : '.') : map.lede;
      const desc = s ? `${lead} ${no}: ${s.when}.` : map.lede;
      const card = hasImage(storyCard(stop)) ? { src: storyCard(stop), w: 1200, h: 630, alt: title } : null;
      const ld = {
        '@context': 'https://schema.org',
        '@type': 'LearningResource',
        name: s ? s.title : ui.title,
        description: desc,
        url,
        inLanguage: lang,
        isAccessibleForFree: true,
        ...(card && { image: `${SITE}/${card.src}` }),
        isPartOf: s ? { '@type': 'CreativeWork', name: ui.title, url: SITE + storyPath(lang, null) } : { '@type': 'WebApplication', name: 'AstroSphere', url: `${SITE}/` },
        author: { '@type': 'Organization', name: lang === 'vi' ? 'CLB Thiên văn USAC' : 'USAC Astronomy Club' },
      };
      const list = Object.values(all).map((x) => `<li>${esc(x.title)}: ${esc(x.when)}</li>`);
      const meta = (html: string, key: string, value: string) => swap(html, new RegExp(`(?<=<meta\\s+(?:name|property)="${key}"\\s+content=")[^"]*`), esc(value));
      let html = swap(index, /<html lang="vi">/, `<html lang="${lang}">`);
      html = swap(html, /<title>[^<]*<\/title>/, `<title>${esc(title)}</title>\n    <link rel="canonical" href="${url}" />`);
      for (const [k, v] of [
        ['description', desc],
        ['og:type', 'article'],
        ['og:title', title],
        ['og:description', desc],
        ['og:url', url],
        ['og:locale', lang === 'vi' ? 'vi_VN' : 'en_US'],
        ['og:locale:alternate', lang === 'vi' ? 'en_US' : 'vi_VN'],
        ['twitter:title', title],
      ])
        html = meta(html, k, v);
      if (card)
        for (const [k, v] of [
          ['og:image', `${SITE}/${card.src}`],
          ['og:image:width', String(card.w)],
          ['og:image:height', String(card.h)],
          ['og:image:alt', card.alt],
          ['twitter:card', 'summary_large_image'],
        ])
          html = meta(html, k, v);
      for (const [k, v] of [['vi', alt.vi], ['en', alt.en], ['x-default', alt.vi]])
        html = swap(html, new RegExp(`(?<=<link rel="alternate" hreflang="${k}" href=")[^"]*`), v);
      if (lang === 'en') html = swap(html, /\/manifest\.webmanifest/, '/manifest.en.webmanifest');
      html = swap(html, /(?<=<script type="application\/ld\+json">)[\s\S]*?(?=<\/script>)/, JSON.stringify(ld).replace(/</g, '\\u003c'));
      html = swap(
        html,
        /(?<=<section id="site-intro" class="sr-only">)[\s\S]*?(?=<\/section>)/,
        `<div lang="${lang}"><h2>${esc(s ? s.title : ui.title)}</h2><p>${esc(desc)}</p>${s ? `<p>${esc(ui.title)}: ${esc(map.lede)}</p>` : `<ol>${list.join('')}</ol>`}</div>`,
      );
      return { file: `${storyPath(lang, stop).slice(1)}index.html`, url, html, alt };
    }),
  );
}
