// Trang tĩnh cho công cụ tìm kiếm, dựng lúc `vite build` (plugin `seoPages` trong vite.config.ts).
//
// Ứng dụng vẽ giao diện bằng JS và chỉ có một địa chỉ; các trang này đưa nội dung USACodex (vi + en) và các mô hình
// trực quan SGK (chỉ vi) ra thành một cuốn sổ tay HTML thuần: chương và bài đánh số, hình minh họa và ảnh chụp từ
// chính mô phỏng (scripts/capture-shots.mjs → public/shots/, src/seo/shots.json), công thức, số liệu, bài trước/tiếp,
// và nút mở đúng bài trong ứng dụng (`?codex=`).
// Tệp này thuần: nhận dữ liệu, trả chuỗi. Không DOM, không đọc tệp. Công thức dựng sẵn bằng KaTeX ở dạng MathML
// (trình duyệt tự vẽ, không cần CSS hay phông KaTeX).

import katex from 'katex';

export const SITE = 'https://astrosphere.clbtvusac.com';

type Lang = 'vi' | 'en';

export interface CodexContent {
  categories: { id: string; title: string; blurb: string; entries: string[] }[];
  entries: Record<string, { title: string; aka?: string; lede: string; body: string[]; related?: string[]; sim?: string }>;
  ui: { factsTitle: string; formulaTitle: string };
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
    goalTitle: string;
  };
  labs: { ui: { explore: string; reveal: string }; items: Record<string, LabText> };
}

/** Một ảnh chụp từ ứng dụng (đường dẫn gốc, kích thước CSS). */
export interface Shot {
  src: string;
  w: number;
  h: number;
  caption?: string;
}

export interface CodexShots {
  fig?: Shot;
  sim?: Shot;
  facts?: [string, string][];
  factsSrc?: string;
}

export interface Shots {
  codex: Record<Lang, Record<string, CodexShots>>;
  sgk: Record<string, Shot[]>;
}

export const NO_SHOTS: Shots = { codex: { vi: {}, en: {} }, sgk: {} };

export interface Page {
  /** Đường dẫn tệp trong dist, vd. `codex/xich-dao-troi/index.html`. */
  file: string;
  /** Địa chỉ đầy đủ (canonical). */
  url: string;
  html: string;
  /** Bản cùng nội dung ở ngôn ngữ kia (cho hreflang trong sitemap). */
  alt?: Partial<Record<Lang, string>>;
}

/** Thư mục chứa trang tĩnh và ảnh của chúng trong dist (service worker không lưu sẵn). */
export const PAGE_DIRS = ['codex/', 'en/', 'sgk/', 'shots/', 'chuyen-troi-viet/'] as const;

// ------------------------------------------------------------------------------------------- Chữ khung trang
// Giọng văn giáo dục: nói rõ mỗi trang giúp người học điều gì và nên học tiếp thế nào; không quảng cáo.
const CHROME = {
  vi: {
    codexTitle: 'USACodex – Sổ tay kiến thức thiên văn cơ bản',
    codexLede:
      'USACodex là sổ tay kiến thức đi kèm AstroSphere, giúp học sinh, sinh viên và giáo viên tìm hiểu thiên văn học cơ bản theo từng bước: từ thiên cầu và các hệ tọa độ thiên văn, chuyển động nhìn thấy của bầu trời, đến sao sáng, chòm sao và thiên thể sâu. Mỗi bài giải thích một khái niệm, kèm hình minh họa, ảnh chụp từ mô phỏng và công thức khi cần, và mở được ngay trong mô phỏng để bạn tự quan sát.',
    order: 'Gợi ý cách học: đọc lần lượt từng chương, bắt đầu từ «{first}». Mỗi khái niệm mới đều dựa trên những khái niệm đã học trước đó.',
    chapter: 'Chương {n}',
    lesson: 'Bài {n}',
    figure: 'Hình {n}.',
    home: 'AstroSphere',
    related: 'Tìm hiểu thêm',
    practice: 'Quan sát trong mô phỏng',
    practiceLead:
      'Mở bài này trong AstroSphere, rồi tự xoay bầu trời, đổi vĩ độ hoặc cho thời gian trôi để kiểm chứng điều vừa đọc.',
    open: 'Mở bài này trong AstroSphere',
    simAlt: 'Ảnh chụp mô phỏng AstroSphere',
    heroCaption: 'Giản đồ chân trời (trái) và thiên cầu (phải) trong AstroSphere: hai khung nhìn luôn đồng bộ với nhau.',
    formulaSummary: 'Tóm tắt công thức',
    prev: 'Bài trước',
    next: 'Bài tiếp',
    toc: 'Mục lục',
    openApp: 'Mở mô phỏng AstroSphere',
    other: 'English',
    crumbs: 'Đường dẫn',
    pager: 'Chuyển bài',
    sgkOpen: 'Mở mô hình để thực hành',
    sgkFoot:
      'Mô hình này nằm trong mục «Học theo SGK» của USACodex. Khi dạy trên lớp, giáo viên có thể trình chiếu mô hình, nêu từng câu hỏi trong phần «Khám phá từng bước» để học sinh dự đoán và quan sát, rồi mới cùng xem nhận xét.',
    sgkLead: 'Đọc câu hỏi, quan sát hình chụp từ mô hình và tự đưa ra dự đoán trước khi mở nhận xét.',
    sgkLink: 'Học theo SGK: mô hình trực quan cho chuyên đề «Trái Đất và Bầu Trời» (Vật lí 10)',
    sgkPrev: 'Mô hình trước',
    sgkNext: 'Mô hình tiếp',
    step: 'Bước {n}',
    stepAlt: '{title} – bước {n}',
    foot: 'AstroSphere là ứng dụng giáo dục miễn phí do CLB Thiên văn USAC (Trường Đại học Khoa học Tự nhiên – ĐHQG TP.HCM) phát triển, phục vụ việc dạy, học và tự học thiên văn học cơ bản.',
  },
  en: {
    codexTitle: 'USACodex – A handbook of basic astronomy',
    codexLede:
      'USACodex is the handbook that accompanies AstroSphere. It helps students and teachers learn basic astronomy step by step: from the celestial sphere and astronomical coordinate systems, through the apparent motion of the sky, to bright stars, constellations and deep-sky objects. Each article explains one idea with diagrams, screenshots from the simulator and formulas where needed, and opens in the simulator so you can observe it for yourself.',
    order: 'How to study: read the chapters in order, starting with “{first}”. Each new idea builds on the ones that come before it.',
    chapter: 'Chapter {n}',
    lesson: 'Article {n}',
    figure: 'Figure {n}.',
    home: 'AstroSphere',
    related: 'Further reading',
    practice: 'Observe it in the simulator',
    practiceLead: 'Open this article in AstroSphere, then rotate the sky, change the latitude or let time run to check what you have just read.',
    open: 'Open this article in AstroSphere',
    simAlt: 'Screenshot of the AstroSphere simulator',
    heroCaption: 'The horizon diagram (left) and the celestial sphere (right) in AstroSphere: the two views always stay in sync.',
    formulaSummary: 'Formula summary',
    prev: 'Previous',
    next: 'Next',
    toc: 'Contents',
    openApp: 'Open the AstroSphere simulator',
    other: 'Tiếng Việt',
    crumbs: 'Breadcrumb',
    pager: 'Article navigation',
    sgkOpen: '',
    sgkFoot: '',
    sgkLead: '',
    sgkLink: '',
    sgkPrev: '',
    sgkNext: '',
    step: '',
    stepAlt: '',
    foot: 'AstroSphere is a free educational app developed by the USAC Astronomy Club (University of Science, VNU-HCM) for teaching, learning and independent study of basic astronomy.',
  },
} as const;

const OG_LOCALE: Record<Lang, string> = { vi: 'vi_VN', en: 'en_US' };

// ------------------------------------------------------------------------------------------- Tiện ích chuỗi
export function esc(s: string): string {
  return s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}

const fill = (s: string, vars: Record<string, string | number>) => s.replace(/\{(\w+)\}/g, (m, k: string) => (k in vars ? String(vars[k]) : m));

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

/** Một hình có số thứ tự và chú thích. Hình đầu trang tải ngay (ảnh lớn nhất khi mở trang), các hình sau tải lười. */
function figure(shot: Shot, alt: string, caption: string, eager: boolean, cls = ''): string {
  return `<figure class="shot${cls ? ` ${cls}` : ''}"><img src="${esc(shot.src)}" width="${shot.w}" height="${shot.h}" alt="${esc(alt)}" ${
    eager ? 'fetchpriority="high"' : 'loading="lazy"'
  } decoding="async" /><figcaption>${caption}</figcaption></figure>`;
}

function thumb(shot: Shot | undefined): string {
  return shot ? `<img class="card__img" src="${esc(shot.src)}" width="${shot.w}" height="${shot.h}" alt="" loading="lazy" decoding="async" />` : '';
}

// ------------------------------------------------------------------------------------------- Khung trang
interface Shell {
  lang: Lang;
  title: string;
  description: string;
  url: string;
  alt?: Partial<Record<Lang, string>>;
  crumbs: { name: string; url: string }[];
  ld: Record<string, unknown>;
  image?: Shot;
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
  const image = p.image ? `${SITE}${p.image.src}` : `${SITE}/og-logo.png`;
  const ld = { '@context': 'https://schema.org', '@graph': [{ ...p.ld, image }, breadcrumb] };
  const crumbsHtml = p.crumbs
    .map((cr, i) =>
      i === p.crumbs.length - 1 ? `<li aria-current="page">${esc(cr.name)}</li>` : `<li><a href="${esc(pathOf(cr.url))}">${esc(cr.name)}</a></li>`,
    )
    .join('');
  const switchLang = p.alt?.[other]
    ? `<a class="top__lang" href="${esc(pathOf(p.alt[other]!))}" hreflang="${other}" lang="${other}">${esc(c.other)}</a>`
    : '';
  const ogImage = p.image
    ? `<meta property="og:image" content="${image}" />
    <meta property="og:image:width" content="${p.image.w}" />
    <meta property="og:image:height" content="${p.image.h}" />
    <meta name="twitter:card" content="summary_large_image" />`
    : `<meta property="og:image" content="${image}" />
    <meta name="twitter:card" content="summary" />`;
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
    ${ogImage}
    <meta property="og:locale" content="${OG_LOCALE[p.lang]}" />
    <link rel="icon" type="image/png" href="/favicon.png" />
    <link rel="stylesheet" href="/pages.css" />
    <script type="application/ld+json">${ldJson(ld)}</script>
  </head>
  <body>
    <header class="top">
      <a class="top__brand" href="${appUrl(p.lang)}"><img src="/favicon.png" alt="" width="32" height="32" /> AstroSphere</a>
      <span class="top__links"><a href="${codexBase(p.lang)}">${esc(c.toc)}</a>${switchLang}</span>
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

function pager(lang: Lang, label: string, prev?: { href: string; title: string; tag: string }, next?: { href: string; title: string; tag: string }): string {
  if (!prev && !next) return '';
  const link = (x: { href: string; title: string; tag: string }, cls: string) =>
    `<a class="pager__link ${cls}" href="${esc(x.href)}"><span>${esc(x.tag)}</span><strong>${esc(x.title)}</strong></a>`;
  return `      <nav class="pager" aria-label="${esc(label)}" lang="${lang}">${prev ? link(prev, 'pager__prev') : '<span></span>'}${
    next ? link(next, 'pager__next') : ''
  }</nav>`;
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

function codexPages(lang: Lang, content: CodexContent, slugs: Record<Lang, Record<string, string>>, shots: Shots, withSgk: boolean): Page[] {
  const c = CHROME[lang];
  const base = codexBase(lang);
  const ui = content.ui;
  const urlOf = (l: Lang, id: string) => `${SITE}${codexBase(l)}${slugs[l][id]}/`;
  const indexUrl = (l: Lang) => `${SITE}${codexBase(l)}`;
  const home = { name: c.home, url: `${SITE}${appUrl(lang)}` };
  const shotOf = (id: string): CodexShots => shots.codex[lang][id] ?? {};
  // Thứ tự đọc: theo chương rồi theo bài, đánh số "chương.bài".
  const order = content.categories.flatMap((cat, ci) => cat.entries.map((id, ei) => ({ id, cat, ci, num: `${ci + 1}.${ei + 1}` })));
  const pages: Page[] = [];

  order.forEach(({ id, cat, ci, num }, k) => {
    const e = content.entries[id];
    const s = shotOf(id);
    const url = urlOf(lang, id);
    const alt = { vi: urlOf('vi', id), en: urlOf('en', id) };
    const related = (e.related ?? []).filter((r) => content.entries[r]);
    const formulas = e.body.filter((l) => l.startsWith('$$'));
    let fig = 0;
    const figFig = s.fig ? figure(s.fig, s.fig.caption || e.title, `<strong>${fill(c.figure, { n: ++fig })}</strong> ${esc(s.fig.caption || e.title)}`, true) : '';
    const simCaption = e.sim ? inline(e.sim) : esc(e.title);
    const simFig = s.sim
      ? figure(s.sim, `${c.simAlt}: ${plain(e.sim ?? e.title)}`, `<strong>${fill(c.figure, { n: ++fig })}</strong> ${simCaption}`, !s.fig, 'shot--wide')
      : '';
    const facts = s.facts?.length
      ? `<section class="box"><h2>${esc(ui.factsTitle)}</h2><table class="facts"><tbody>${s.facts
          .map(([k2, v]) => `<tr><th scope="row">${esc(k2)}</th><td>${esc(v)}</td></tr>`)
          .join('')}</tbody></table>${s.factsSrc ? `<p class="src">${esc(s.factsSrc)}</p>` : ''}</section>`
      : '';
    const formulaBox = formulas.length ? `<aside class="box box--formula"><h2>${esc(c.formulaSummary)}</h2>${renderLines(formulas)}</aside>` : '';
    const prev = order[k - 1];
    const next = order[k + 1];
    const navOf = (o: (typeof order)[number] | undefined, tag: string) =>
      o && { href: `${base}${slugs[lang][o.id]}/`, title: `${o.num} ${content.entries[o.id].title}`, tag };
    const main = `      <article class="entry">
        <header class="entry__head">
          <p class="kicker">${esc(fill(c.chapter, { n: ci + 1 }))} · ${esc(cat.title)} · ${esc(fill(c.lesson, { n: num }))}</p>
          <h1>${esc(e.title)}</h1>
          ${e.aka ? `<p class="aka">${esc(e.aka)}</p>` : ''}
          <p class="lede">${inline(e.lede)}</p>
        </header>
        ${figFig}
        <div class="body">${renderLines(e.body)}</div>
        ${formulaBox}
        ${facts}
        <section class="practice">
          <h2>${esc(c.practice)}</h2>
          ${simFig}
          <p>${esc(c.practiceLead)}</p>
          <a class="btn" href="${appUrl(lang, id)}">${esc(c.open)}</a>
        </section>
      </article>
${pager(lang, c.pager, navOf(prev, c.prev), navOf(next, c.next))}
      ${
        related.length
          ? `<section class="related"><h2>${esc(c.related)}</h2><ul class="cards cards--grid">${related
              .map(
                (r) =>
                  `<li><a class="card" href="${base}${slugs[lang][r]}/">${thumb(shotOf(r).fig)}<strong>${esc(content.entries[r].title)}</strong><span>${esc(
                    plain(content.entries[r].lede),
                  )}</span></a></li>`,
              )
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
        image: s.sim ?? s.fig,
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
  });

  // Trang mục lục.
  const url = indexUrl(lang);
  const alt = { vi: indexUrl('vi'), en: indexUrl('en') };
  const hero = shotOf(order[0].id).sim;
  const main = `      <header class="entry__head">
        <h1>${esc(c.codexTitle)}</h1>
        <p class="lede">${esc(c.codexLede)}</p>
        <p class="note">${esc(fill(c.order, { first: content.categories[0].title }))}</p>
      </header>
      ${hero ? figure(hero, c.simAlt, esc(c.heroCaption), true, 'shot--wide') : ''}
${content.categories
  .map(
    (cat, ci) => `      <section class="chapter">
        <h2><span class="chapter__n">${esc(fill(c.chapter, { n: ci + 1 }))}</span> ${esc(cat.title)}</h2>
        <p>${esc(cat.blurb)}</p>
        <ul class="cards cards--grid">${cat.entries
          .map((id, ei) => {
            const e = content.entries[id];
            return `<li><a class="card" href="${base}${slugs[lang][id]}/">${thumb(shotOf(id).fig)}<strong>${ci + 1}.${ei + 1} ${esc(e.title)}</strong><span>${esc(
              plain(e.lede),
            )}</span></a></li>`;
          })
          .join('')}</ul>
      </section>`,
  )
  .join('\n')}
${withSgk ? `      <p class="practice"><a class="btn" href="/sgk/">${esc(c.sgkLink)}</a></p>` : ''}`;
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
      image: hero,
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
function sgkPages(games: GamesContent, shots: Shots): Page[] {
  const c = CHROME.vi;
  const { hub, labs } = games;
  const hubUrl = `${SITE}/sgk/`;
  const home = { name: c.home, url: `${SITE}${appUrl('vi')}` };
  const slug = (id: string) => slugify(labs.items[id].title);
  // Thứ tự theo bài SGK (4 → 6), giữ thứ tự khai báo trong cùng một bài.
  const lessonOf = (id: string) => Number(/^Bài (\d+)/.exec(labs.items[id].ref)?.[1] ?? 99);
  const ids = Object.keys(labs.items).sort((a, b) => lessonOf(a) - lessonOf(b));
  const pages: Page[] = [];
  const course = {
    '@type': 'LearningResource',
    educationalLevel: 'Lớp 10',
    teaches: 'Chuyên đề Vật lí 10: Trái Đất và Bầu Trời',
    isAccessibleForFree: true,
    inLanguage: 'vi',
    publisher: PUBLISHER,
  };

  ids.forEach((id, k) => {
    const lab = labs.items[id];
    const url = `${SITE}/sgk/${slug(id)}/`;
    const steps = lab.steps ?? [];
    const imgs = shots.sgk[id] ?? [];
    const main = `      <article class="entry">
        <header class="entry__head">
          <p class="kicker">${esc(lab.ref)} · ${esc(hub.badges[lab.badge] ?? '')}</p>
          <h1>${esc(lab.title)}</h1>
          <p class="lede">${inline(lab.desc)}</p>
        </header>
        ${
          steps.length
            ? `<h2>${esc(labs.ui.explore)}</h2>
        <p class="note">${esc(c.sgkLead)}</p>
        <ol class="steps">${steps
          .map((s, i) => {
            const shot = imgs[i];
            return `<li><h3>${esc(fill(c.step, { n: i + 1 }))}</h3><p class="q">${inline(s.q)}</p>${
              shot ? figure(shot, fill(c.stepAlt, { title: lab.title, n: i + 1 }), `<strong>${fill(c.figure, { n: i + 1 })}</strong> ${esc(fill(c.stepAlt, { title: lab.title, n: i + 1 }))}`, i === 0, 'shot--wide') : ''
            }<details><summary>${esc(labs.ui.reveal)}</summary><p>${inline(s.a)}</p></details></li>`;
          })
          .join('')}</ol>`
            : ''
        }
        <section class="practice">
          <p>${esc(c.sgkFoot)}</p>
          <a class="btn" href="${appUrl('vi', 'sgk')}">${esc(c.sgkOpen)}</a>
        </section>
      </article>
${pager(
  'vi',
  c.pager,
  k > 0 ? { href: `/sgk/${slug(ids[k - 1])}/`, title: labs.items[ids[k - 1]].title, tag: c.sgkPrev } : undefined,
  k < ids.length - 1 ? { href: `/sgk/${slug(ids[k + 1])}/`, title: labs.items[ids[k + 1]].title, tag: c.sgkNext } : undefined,
)}`;
    const description = plain(lab.desc);
    pages.push({
      file: `sgk/${slug(id)}/index.html`,
      url,
      html: shell({
        lang: 'vi',
        title: `${lab.title} – Học theo SGK | AstroSphere`,
        description,
        url,
        image: imgs[0],
        crumbs: [home, { name: hub.title, url: hubUrl }, { name: lab.title, url }],
        ld: { ...course, name: lab.title, description, url, learningResourceType: 'Simulation' },
        main,
      }),
    });
  });

  const main = `      <header class="entry__head">
        <h1>${esc(hub.title)}</h1>
        <p class="lede">${esc(hub.sub)}</p>
      </header>
${Object.keys(hub.lessons)
  .sort()
  .map((n) => {
    const inLesson = ids.filter((id) => lessonOf(id) === Number(n));
    return `      <section class="chapter">
        <h2>${esc(hub.lessons[n])}</h2>
        <p><strong>${esc(hub.goalTitle)}:</strong> ${esc(hub.goals[n] ?? '')}</p>
        <ul class="cards cards--grid">${inLesson
          .map(
            (id) =>
              `<li><a class="card" href="/sgk/${slug(id)}/">${thumb(shots.sgk[id]?.[0])}<strong>${esc(labs.items[id].title)}</strong><span>${esc(
                plain(labs.items[id].desc),
              )}</span></a></li>`,
          )
          .join('')}</ul>
      </section>`;
  })
  .join('\n')}
      <section class="practice"><p>${esc(c.sgkFoot)}</p><a class="btn" href="${appUrl('vi', 'sgk')}">${esc(c.sgkOpen)}</a></section>`;
  pages.push({
    file: 'sgk/index.html',
    url: hubUrl,
    html: shell({
      lang: 'vi',
      title: `${hub.title} | AstroSphere`,
      description: plain(hub.sub),
      url: hubUrl,
      image: shots.sgk[ids[0]]?.[0],
      crumbs: [home, { name: hub.title, url: hubUrl }],
      ld: { ...course, '@type': 'CollectionPage', name: hub.title, description: plain(hub.sub), url: hubUrl },
      main,
    }),
  });
  return pages;
}

// ------------------------------------------------------------------------------------------- Toàn bộ + sitemap
export function buildPages(codexVi: CodexContent, codexEn: CodexContent, games: GamesContent, shots: Shots = NO_SHOTS): Page[] {
  const slugs = { vi: codexSlugs(codexVi), en: codexSlugs(codexEn) };
  return [...codexPages('vi', codexVi, slugs, shots, true), ...codexPages('en', codexEn, slugs, shots, false), ...sgkPages(games, shots)];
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
