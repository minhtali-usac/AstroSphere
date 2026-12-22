// Ngôn ngữ giao diện (vi | en), quyết định MỘT lần khi nạp trang; đổi ngôn ngữ thì tải lại trang.
//
// Thứ tự ưu tiên: địa chỉ riêng của «Chuyện trời Việt» (mỗi ngôn ngữ một đường dẫn) → `?lang=vi|en` → lựa chọn đã lưu (`astrosphere.lang.v1`) → ngôn ngữ của trình duyệt (có tiếng Việt
// trong danh sách thì tiếng Việt, còn lại tiếng Anh). Ngoài trình duyệt (Vitest, script Node) luôn là tiếng Việt.
// Tệp này thuần, không nhập gì, để mô-đun toán (astro/format.ts) dùng được.

export type Lang = 'vi' | 'en';

export const LANG_STORAGE_KEY = 'astrosphere.lang.v1';

export const isLang = (v: unknown): v is Lang => v === 'vi' || v === 'en';

/** Trang có đang mở ở đường dẫn riêng của «Chuyện trời Việt» không (STORY_BASE trong src/story/paths.ts). Viết gọn vì
 *  nằm trong gói khởi động; src/seo/story.test.ts giữ cho hai chỗ khớp nhau. */
export const isStoryPath = (path: string): boolean => /^\/(chuyen-troi-viet|en\/vietnamese-sky-stories)(\/|$)/.test(path);

const langParam = (search: string): unknown => new URLSearchParams(search).get('lang');

export function resolveLang(search: string, stored: unknown, browserLangs: readonly string[], path = ''): Lang {
  if (isStoryPath(path)) return path[1] === 'e' ? 'en' : 'vi';
  const url = langParam(search);
  if (isLang(url)) return url;
  if (isLang(stored)) return stored;
  if (!browserLangs.length) return 'vi';
  return browserLangs.some((l) => /^vi\b/i.test(l)) ? 'vi' : 'en';
}

/** Địa chỉ chuẩn (thẻ canonical) cho công cụ tìm kiếm: giữ `?lang=vi|en` nếu có, bỏ mọi tham số khác
 *  (`?mode=`, `?quality=`…). Khớp các thẻ hreflang trong index.html và sitemap.xml (sinh lúc build, src/seo/pages.ts). */
export const SITE_URL = 'https://astrosphere.clbtvusac.com/';

export function canonicalUrl(search: string): string {
  const url = langParam(search);
  return isLang(url) ? `${SITE_URL}?lang=${url}` : SITE_URL;
}

function detect(): Lang {
  if (typeof window === 'undefined') return 'vi';
  let stored: unknown = null;
  try {
    stored = JSON.parse(window.localStorage.getItem(LANG_STORAGE_KEY) ?? 'null');
  } catch {
    /* bộ nhớ trình duyệt bị chặn hoặc hỏng */
  }
  return resolveLang(window.location?.search ?? '', stored, window.navigator?.languages ?? [], window.location?.pathname);
}

export const LANG: Lang = detect();

/** Chọn một trong hai giá trị theo ngôn ngữ (cho chuỗi nằm ngay trong mô-đun dữ liệu). */
export const pick = <T>(vi: T, en: T): T => (LANG === 'en' ? en : vi);

/** Dấu thập phân: phẩy trong tiếng Việt, chấm trong tiếng Anh. */
export const DECIMAL: string = pick(',', '.');

/** Ghi nhớ lựa chọn rồi tải lại trang bằng ngôn ngữ mới. */
export function switchLang(lang: Lang): void {
  if (lang === LANG) return;
  let saved = false;
  try {
    window.localStorage.setItem(LANG_STORAGE_KEY, JSON.stringify(lang));
    saved = true;
  } catch {
    /* không lưu được: giữ lựa chọn trên địa chỉ trang */
  }
  const url = new URL(window.location.href);
  if (saved) url.searchParams.delete('lang');
  else url.searchParams.set('lang', lang);
  window.location.replace(url.href);
}
