// Trang tĩnh cho công cụ tìm kiếm, dựng lúc `vite build` (plugin `seoPages` trong vite.config.ts).
//
// Ứng dụng vẽ giao diện bằng JS và chỉ có một địa chỉ; các trang này đưa nội dung USACodex (vi + en) và các mô hình
// trực quan SGK (chỉ vi) ra thành HTML thuần, mỗi bài một địa chỉ, có nút mở đúng bài trong ứng dụng (`?codex=`).
// Tệp này thuần: nhận dữ liệu, trả chuỗi. Không DOM, không đọc tệp. Công thức dựng sẵn bằng KaTeX ở dạng MathML
// (trình duyệt tự vẽ, không cần CSS hay phông KaTeX).

import katex from 'katex';

export const SITE = 'https://astrosphere.clbtvusac.com';

type Lang = 'vi' | 'en';

export interface CodexContent {
  categories: { id: string; title: string; blurb: string; entries: string[] }[];
  entries: Record<string, { title: string; aka?: string; lede: string; body: string[]; related?: string[]; sim?: string }>;
}

export interface LabText {
  title: string;
  badge: string;
  ref: string;
  desc: string;
  steps?: { q: string; a: string }[];
}

export interface GamesContent {
  hub: {
    title: string;
    sub: string;
    lessons: Record<string, string>;
    goals: Record<string, string>;
    badges: Record<string, string>;
    labsTitle: string;
    goalTitle: string;
  };
  labs: { ui: { explore: string }; items: Record<string, LabText> };
}

export interface Page {
  /** Đường dẫn tệp trong dist, vd. `codex/xich-dao-troi/index.html`. */
  file: string;
  /** Địa chỉ đầy đủ (canonical). */
  url: string;
  html: string;
  /** Bản cùng nội dung ở ngôn ngữ kia (cho hreflang trong sitemap). */
  alt?: Partial<Record<Lang, string>>;
}

/** Thư mục chứa trang tĩnh trong dist (service worker không lưu sẵn chúng). */
export const PAGE_DIRS = ['codex/', 'en/', 'sgk/'] as const;

// ------------------------------------------------------------------------------------------- Chữ khung trang
// Giọng văn giáo dục: nói rõ mỗi trang giúp người học điều gì và nên học tiếp thế nào; không quảng cáo.
const CHROME = {
  vi: {
    codexTitle: 'USACodex – Sổ tay kiến thức thiên văn cơ bản',
    codexLede:
      'USACodex là sổ tay kiến thức đi kèm AstroSphere, giúp học sinh, sinh viên và giáo viên tìm hiểu thiên văn học cơ bản theo từng bước: từ thiên cầu và các hệ tọa độ thiên văn, chuyển động nhìn thấy của bầu trời, đến sao sáng, chòm sao và thiên thể sâu. Mỗi bài giải thích một khái niệm, kèm công thức khi cần, và mở được ngay trong mô phỏng để bạn tự quan sát.',
    order: 'Gợi ý cách học: đọc lần lượt từng mục, bắt đầu từ «{first}». Mỗi khái niệm mới đều dựa trên những khái niệm đã học trước đó.',
    home: 'AstroSphere',
    related: 'Tìm hiểu thêm',
    open: 'Quan sát trong mô phỏng',
    openApp: 'Mở mô phỏng AstroSphere',
    inSim: 'Thực hành với mô phỏng',
    other: 'English',
    crumbs: 'Đường dẫn',
    sgkOpen: 'Mở mô hình để thực hành',
    sgkFoot:
      'Mô hình này nằm trong mục «Học theo SGK» của USACodex. Khi dạy trên lớp, giáo viên có thể trình chiếu mô hình, nêu từng câu hỏi trong phần «Khám phá từng bước» để học sinh dự đoán và quan sát, rồi mới cùng xem nhận xét.',
    sgkLink: 'Học theo SGK: mô hình trực quan cho chuyên đề «Trái Đất và Bầu Trời» (Vật lí 10)',
    answer: 'Nhận xét:',
    foot: 'AstroSphere là ứng dụng giáo dục miễn phí do CLB Thiên văn USAC (Trường Đại học Khoa học Tự nhiên – ĐHQG TP.HCM) phát triển, phục vụ việc dạy, học và tự học thiên văn học cơ bản.',
  },
  en: {
    codexTitle: 'USACodex – A handbook of basic astronomy',
    codexLede:
      'USACodex is the handbook that accompanies AstroSphere. It helps students and teachers learn basic astronomy step by step: from the celestial sphere and astronomical coordinate systems, through the apparent motion of the sky, to bright stars, constellations and deep-sky objects. Each article explains one idea, with formulas where needed, and opens in the simulator so you can observe it for yourself.',
    order: 'How to study: read the sections in order, starting with “{first}”. Each new idea builds on the ones that come before it.',
    home: 'AstroSphere',
    related: 'Further reading',
    open: 'Observe it in the simulator',
    openApp: 'Open the AstroSphere simulator',
    inSim: 'Try it in the simulator',
    other: 'Tiếng Việt',
    crumbs: 'Breadcrumb',
    sgkOpen: '',
    sgkFoot: '',
    sgkLink: '',
    answer: '',
    foot: 'AstroSphere is a free educational app developed by the USAC Astronomy Club (University of Science, VNU-HCM) for teaching, learning and independent study of basic astronomy.',
  },
} as const;

const OG_LOCALE: Record<Lang, string> = { vi: 'vi_VN', en: 'en_US' };

// ------------------------------------------------------------------------------------------- Tiện ích chuỗi
export function esc(s: string): string {
  return s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}

/** "Xích đạo trời" → "xich-dao-troi". */
export function slugify(s: string): string {
  return s
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/[đĐ]/g, 'd')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

function math(tex: string, display: boolean): string {
  return katex.renderToString(tex, { displayMode: display, output: 'mathml', throwOnError: false });
}

const INLINE = /(\*\*.+?\*\*|\\\(.+?\\\)|\{\{#[0-9a-fA-F]{3,8}\}\})/g;

/** Cùng cú pháp trong dòng với ui/dialogs.ts: **đậm**, \( TeX \); ô màu {{#…}} bỏ đi (chỉ để trang trí). */
export function inline(text: string): string {
  let out = '';
  for (const part of text.split(INLINE)) {
    if (!part) continue;
    if (part.startsWith('**') && part.endsWith('**')) out += `<strong>${esc(part.slice(2, -2))}</strong>`;
    else if (part.startsWith('\\(') && part.endsWith('\\)')) out += math(part.slice(2, -2).trim(), false);
    else if (part.startsWith('{{#')) continue;
    else out += esc(part);
  }
  return out;
}

/** Cùng cú pháp dòng với renderLines trong ui/dialogs.ts (danh sách, tiêu đề, thẻ công thức, đoạn văn). */
export function renderLines(lines: readonly string[]): string {
  let out = '';
  let open: 'ul' | 'grid' | null = null;
  const close = () => {
    if (open === 'ul') out += '</ul>';
    if (open === 'grid') out += '</div>';
    open = null;
  };
  for (const line of lines) {
    if (line.startsWith('- ')) {
      if (open !== 'ul') {
        close();
        out += '<ul>';
        open = 'ul';
      }
      out += `<li>${inline(line.slice(2))}</li>`;
      continue;
    }
    if (line.startsWith('$$')) {
      if (open !== 'grid') {
        close();
        out += '<div class="formula-grid">';
        open = 'grid';
      }
      const body = line.slice(2).trim();
      const cut = body.indexOf('::');
      const caption = cut >= 0 ? body.slice(0, cut).trim() : '';
      const tex = (cut >= 0 ? body.slice(cut + 2) : body).trim();
      out += `<figure class="formula">${caption ? `<figcaption>${inline(caption)}</figcaption>` : ''}${math(tex, true)}</figure>`;
      continue;
    }
    close();
    if (line.startsWith('### ')) out += `<h3>${inline(line.slice(4))}</h3>`;
    else if (line.startsWith('## ')) out += `<h2>${inline(line.slice(3))}</h2>`;
    else out += `<p>${inline(line)}</p>`;
  }
  close();
  return out;
}

/** JSON trong <script>: không để chuỗi nào đóng thẻ script. */
const ldJson = (data: unknown): string => JSON.stringify(data).replace(/</g, '\\u003c');

/** Bỏ đánh dấu (**, TeX) để làm mô tả thuần chữ. */
function plain(s: string): string {
  return s
    .replace(/\*\*/g, '')
    .replace(/\\\((.+?)\\\)/g, '$1')
    .replace(/\s+/g, ' ')
    .trim();
}

const appUrl = (lang: Lang, codex?: string) => `/?lang=${lang}${codex ? `&codex=${encodeURIComponent(codex)}` : ''}`;
const pathOf = (url: string) => url.slice(SITE.length);

const PUBLISHER = {
  '@type': 'Organization',
  name: 'CLB Thiên văn USAC',
  alternateName: 'USAC Astronomy Club',
  url: `${SITE}/`,
};

// ------------------------------------------------------------------------------------------- Khung trang
interface Shell {
  lang: Lang;
  title: string;
  description: string;
  url: string;
  alt?: Partial<Record<Lang, string>>;
  crumbs: { name: string; url: string }[];
  ld: Record<string, unknown>;
  main: string;
}

function shell(p: Shell): string {
  const c = CHROME[p.lang];
  const other: Lang = p.lang === 'vi' ? 'en' : 'vi';
  const alts = p.alt
    ? (['vi', 'en'] as const)
        .filter((l) => p.alt![l])
        .map((l) => `<link rel="alternate" hreflang="${l}" href="${p.alt![l]}" />`)
        .concat(p.alt.vi ? [`<link rel="alternate" hreflang="x-default" href="${p.alt.vi}" />`] : [])
        .join('\n    ')
    : '';
  const breadcrumb = {
    '@type': 'BreadcrumbList',
    itemListElement: p.crumbs.map((cr, i) => ({ '@type': 'ListItem', position: i + 1, name: cr.name, item: cr.url })),
  };
  const ld = { '@context': 'https://schema.org', '@graph': [p.ld, breadcrumb] };
  const crumbsHtml = p.crumbs
    .map((cr, i) =>
      i === p.crumbs.length - 1 ? `<li aria-current="page">${esc(cr.name)}</li>` : `<li><a href="${esc(pathOf(cr.url))}">${esc(cr.name)}</a></li>`,
    )
    .join('');
  const switchLang = p.alt?.[other]
    ? `<a class="top__lang" href="${esc(pathOf(p.alt[other]!))}" hreflang="${other}" lang="${other}">${esc(c.other)}</a>`
    : '';
  return `<!doctype html>
<html lang="${p.lang}">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1" />
    <meta name="color-scheme" content="dark" />
    <meta name="theme-color" content="#0a0a0a" />
    <title>${esc(p.title)}</title>
    <meta name="description" content="${esc(p.description)}" />
    <link rel="canonical" href="${p.url}" />
    ${alts}
    <meta property="og:type" content="article" />
    <meta property="og:site_name" content="AstroSphere" />
    <meta property="og:title" content="${esc(p.title)}" />
    <meta property="og:description" content="${esc(p.description)}" />
    <meta property="og:url" content="${p.url}" />
    <meta property="og:image" content="${SITE}/og-logo.png" />
    <meta property="og:locale" content="${OG_LOCALE[p.lang]}" />
    <meta name="twitter:card" content="summary" />
    <link rel="icon" type="image/png" href="/favicon.png" />
    <link rel="stylesheet" href="/pages.css" />
    <script type="application/ld+json">${ldJson(ld)}</script>
  </head>
  <body>
    <header class="top">
      <a class="top__brand" href="${appUrl(p.lang)}"><img src="/favicon.png" alt="" width="32" height="32" /> AstroSphere</a>
      ${switchLang}
    </header>
    <nav class="crumbs" aria-label="${esc(c.crumbs)}"><ol>${crumbsHtml}</ol></nav>
    <main class="page">
${p.main}
    </main>
    <footer class="foot">
      <p>${esc(c.foot)}</p>
      <p><a href="${appUrl(p.lang)}">${esc(c.openApp)}</a></p>
    </footer>
  </body>
</html>
`;
}

// ------------------------------------------------------------------------------------------- USACodex
function codexBase(lang: Lang): string {
  return lang === 'vi' ? '/codex/' : '/en/codex/';
}

function codexSlugs(content: CodexContent): Record<string, string> {
  const out: Record<string, string> = {};
  for (const [id, e] of Object.entries(content.entries)) out[id] = slugify(e.title);
  return out;
}

function codexPages(lang: Lang, content: CodexContent, slugs: Record<Lang, Record<string, string>>, withSgk: boolean): Page[] {
  const c = CHROME[lang];
  const base = codexBase(lang);
  const urlOf = (l: Lang, id: string) => `${SITE}${codexBase(l)}${slugs[l][id]}/`;
  const indexUrl = (l: Lang) => `${SITE}${codexBase(l)}`;
  const home = { name: c.home, url: `${SITE}${appUrl(lang)}` };
  const pages: Page[] = [];

  for (const cat of content.categories) {
    for (const id of cat.entries) {
      const e = content.entries[id];
      const url = urlOf(lang, id);
      const alt = { vi: urlOf('vi', id), en: urlOf('en', id) };
      const related = (e.related ?? []).filter((r) => content.entries[r]);
      const main = `      <article>
        <p class="kicker">${esc(cat.title)}</p>
        <h1>${esc(e.title)}</h1>
        ${e.aka ? `<p class="aka">${esc(e.aka)}</p>` : ''}
        <p class="lede">${inline(e.lede)}</p>
        <div class="body">${renderLines(e.body)}</div>
      </article>
      <section class="cta">
        ${e.sim ? `<p><strong>${esc(c.inSim)}:</strong> ${inline(e.sim)}</p>` : ''}
        <a class="btn" href="${appUrl(lang, id)}">${esc(c.open)}</a>
      </section>
      ${
        related.length
          ? `<section class="related"><h2>${esc(c.related)}</h2><ul>${related
              .map((r) => `<li><a href="${base}${slugs[lang][r]}/">${esc(content.entries[r].title)}</a></li>`)
              .join('')}</ul></section>`
          : ''
      }`;
      const description = plain(e.lede);
      pages.push({
        file: `${base.slice(1)}${slugs[lang][id]}/index.html`,
        url,
        alt,
        html: shell({
          lang,
          title: `${e.title} – USACodex | AstroSphere`,
          description,
          url,
          alt,
          crumbs: [home, { name: 'USACodex', url: indexUrl(lang) }, { name: e.title, url }],
          ld: {
            '@type': 'LearningResource',
            name: e.title,
            alternateName: e.aka,
            description,
            url,
            inLanguage: lang,
            learningResourceType: 'Article',
            isAccessibleForFree: true,
            isPartOf: { '@type': 'WebSite', name: 'AstroSphere', url: `${SITE}/` },
            publisher: PUBLISHER,
          },
          main,
        }),
      });
    }
  }

  // Trang mục lục.
  const url = indexUrl(lang);
  const alt = { vi: indexUrl('vi'), en: indexUrl('en') };
  const main = `      <h1>${esc(c.codexTitle)}</h1>
      <p class="lede">${esc(c.codexLede)}</p>
      <p class="note">${esc(c.order.replace('{first}', content.categories[0].title))}</p>
${content.categories
  .map(
    (cat) => `      <section class="cat">
        <h2>${esc(cat.title)}</h2>
        <p>${esc(cat.blurb)}</p>
        <ul class="cards">${cat.entries
          .map((id) => {
            const e = content.entries[id];
            return `<li><a href="${base}${slugs[lang][id]}/"><strong>${esc(e.title)}</strong><span>${esc(plain(e.lede))}</span></a></li>`;
          })
          .join('')}</ul>
      </section>`,
  )
  .join('\n')}
${withSgk ? `      <p class="cta"><a class="btn" href="/sgk/">${esc(c.sgkLink)}</a></p>` : ''}`;
  pages.push({
    file: `${base.slice(1)}index.html`,
    url,
    alt,
    html: shell({
      lang,
      title: `${c.codexTitle} | AstroSphere`,
      description: c.codexLede,
      url,
      alt,
      crumbs: [home, { name: 'USACodex', url }],
      ld: {
        '@type': 'CollectionPage',
        name: c.codexTitle,
        description: c.codexLede,
        url,
        inLanguage: lang,
        isPartOf: { '@type': 'WebSite', name: 'AstroSphere', url: `${SITE}/` },
        publisher: PUBLISHER,
      },
      main,
    }),
  });
  return pages;
}

// ------------------------------------------------------------------------------------------- Học theo SGK (chỉ vi)
function sgkPages(games: GamesContent): Page[] {
  const c = CHROME.vi;
  const { hub, labs } = games;
  const hubUrl = `${SITE}/sgk/`;
  const home = { name: c.home, url: `${SITE}${appUrl('vi')}` };
  const slug = (id: string) => slugify(labs.items[id].title);
  const ids = Object.keys(labs.items);
  const pages: Page[] = [];
  const course = {
    '@type': 'LearningResource',
    educationalLevel: 'Lớp 10',
    teaches: 'Chuyên đề Vật lí 10: Trái Đất và Bầu Trời',
    isAccessibleForFree: true,
    inLanguage: 'vi',
    publisher: PUBLISHER,
  };

  for (const id of ids) {
    const lab = labs.items[id];
    const url = `${SITE}/sgk/${slug(id)}/`;
    const steps = lab.steps ?? [];
    const main = `      <article>
        <p class="kicker">${esc(lab.ref)} · ${esc(hub.badges[lab.badge] ?? '')}</p>
        <h1>${esc(lab.title)}</h1>
        <p class="lede">${inline(lab.desc)}</p>
        ${
          steps.length
            ? `<h2>${esc(labs.ui.explore)}</h2>
        <ol class="steps">${steps.map((s) => `<li><p class="q">${inline(s.q)}</p><p><strong>${esc(c.answer)}</strong> ${inline(s.a)}</p></li>`).join('')}</ol>`
            : ''
        }
      </article>
      <section class="cta">
        <p>${esc(c.sgkFoot)}</p>
        <a class="btn" href="${appUrl('vi', 'sgk')}">${esc(c.sgkOpen)}</a>
      </section>`;
    const description = plain(lab.desc);
    pages.push({
      file: `sgk/${slug(id)}/index.html`,
      url,
      html: shell({
        lang: 'vi',
        title: `${lab.title} – Học theo SGK | AstroSphere`,
        description,
        url,
        crumbs: [home, { name: hub.title, url: hubUrl }, { name: lab.title, url }],
        ld: { ...course, name: lab.title, description, url, learningResourceType: 'Simulation' },
        main,
      }),
    });
  }

  const main = `      <h1>${esc(hub.title)}</h1>
      <p class="lede">${esc(hub.sub)}</p>
${Object.keys(hub.lessons)
  .sort()
  .map((n) => {
    const inLesson = ids.filter((id) => labs.items[id].ref.startsWith(`Bài ${n} `));
    return `      <section class="cat">
        <h2>${esc(hub.lessons[n])}</h2>
        <p><strong>${esc(hub.goalTitle)}:</strong> ${esc(hub.goals[n] ?? '')}</p>
        <ul class="cards">${inLesson
          .map((id) => `<li><a href="/sgk/${slug(id)}/"><strong>${esc(labs.items[id].title)}</strong><span>${esc(plain(labs.items[id].desc))}</span></a></li>`)
          .join('')}</ul>
      </section>`;
  })
  .join('\n')}
      <section class="cta"><a class="btn" href="${appUrl('vi', 'sgk')}">${esc(c.sgkOpen)}</a></section>`;
  pages.push({
    file: 'sgk/index.html',
    url: hubUrl,
    html: shell({
      lang: 'vi',
      title: `${hub.title} | AstroSphere`,
      description: plain(hub.sub),
      url: hubUrl,
      crumbs: [home, { name: hub.title, url: hubUrl }],
      ld: { ...course, '@type': 'CollectionPage', name: hub.title, description: plain(hub.sub), url: hubUrl },
      main,
    }),
  });
  return pages;
}

// ------------------------------------------------------------------------------------------- Toàn bộ + sitemap
export function buildPages(codexVi: CodexContent, codexEn: CodexContent, games: GamesContent): Page[] {
  const slugs = { vi: codexSlugs(codexVi), en: codexSlugs(codexEn) };
  return [...codexPages('vi', codexVi, slugs, true), ...codexPages('en', codexEn, slugs, false), ...sgkPages(games)];
}

export function sitemap(pages: readonly Page[]): string {
  const appAlt = { vi: `${SITE}/?lang=vi`, en: `${SITE}/?lang=en` };
  const rows: { url: string; alt?: Partial<Record<Lang, string>>; xDefault?: string }[] = [
    { url: `${SITE}/`, alt: appAlt, xDefault: `${SITE}/` },
    { url: appAlt.vi, alt: appAlt, xDefault: `${SITE}/` },
    { url: appAlt.en, alt: appAlt, xDefault: `${SITE}/` },
    ...pages.map((p) => ({ url: p.url, alt: p.alt, xDefault: p.alt?.vi })),
  ];
  const xml = (s: string) => esc(s).replace(/'/g, '&apos;');
  const body = rows
    .map((r) => {
      const links = r.alt
        ? (['vi', 'en'] as const)
            .filter((l) => r.alt![l])
            .map((l) => `\n    <xhtml:link rel="alternate" hreflang="${l}" href="${xml(r.alt![l]!)}" />`)
            .join('') + (r.xDefault ? `\n    <xhtml:link rel="alternate" hreflang="x-default" href="${xml(r.xDefault)}" />` : '')
        : '';
      return `  <url>\n    <loc>${xml(r.url)}</loc>${links}\n  </url>`;
    })
    .join('\n');
  return `<?xml version="1.0" encoding="UTF-8"?>
<!-- Sinh lúc build (src/seo/pages.ts). Đừng sửa tay. -->
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">
${body}
</urlset>
`;
}
