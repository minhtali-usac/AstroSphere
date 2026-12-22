// Địa chỉ riêng của «Chuyện trời Việt» và của từng chặng: /chuyen-troi-viet/<chặng>/ và /en/vietnamese-sky-stories/<stop>/.
// Dùng chung cho ứng dụng (address.ts) và lúc build (src/seo/story.ts). Các tên này đã được chia sẻ ra ngoài:
// sửa tên chặng trong story.*.json thì cứ sửa, còn tên trên địa chỉ thì giữ nguyên.

import type { Lang } from '../i18n/locale.ts';
import type { StopId } from './stops.ts';

export const STORY_BASE: Record<Lang, string> = { vi: '/chuyen-troi-viet/', en: '/en/vietnamese-sky-stories/' };

export const STOP_SLUG: Record<Lang, Record<StopId, string>> = {
  vi: {
    tuarua: 'chum-sao-goi-mua-cay',
    cay: 'cai-cay-va-ong-than-nong',
    muong: 'dem-trang-tron-gap-sao-doi',
    bamoc: 'ba-dan-toc-mot-bau-troi',
    nhatnam: 'noi-bong-nang-do-ve-nam',
    nam724: 'nhung-ngoi-sao-khong-co-trong-sach',
    nam1188: 'mot-ngay-hai-thang',
    nam1448: 'loi-tau-bi-che-la-noi-can',
    nam1620: 'danh-thuc-the-tu-luc-nua-dem',
    nam1817: 'hai-lan-bao-truoc',
    docuc: 'do-kinh-thanh-bang-mot-ngoi-sao',
    nam1881: 'dong-chi-roi-vao-hai-ngay',
  },
  en: {
    tuarua: 'the-cluster-that-calls-for-planting',
    cay: 'the-plough-and-the-divine-farmer',
    muong: 'the-night-the-full-moon-meets-sao-doi',
    bamoc: 'three-peoples-one-sky',
    nhatnam: 'where-the-shadow-falls-south',
    nam724: 'stars-that-were-in-no-book',
    nam1188: 'one-day-two-months',
    nam1448: 'a-report-called-false',
    nam1620: 'waking-the-prince-at-midnight',
    nam1817: 'announced-twice',
    docuc: 'measuring-the-capital-with-one-star',
    nam1881: 'a-solstice-on-two-days',
  },
};

/** Địa chỉ của một chặng; `null` là bản đồ hành trình. */
export const storyPath = (lang: Lang, stop: StopId | null): string => STORY_BASE[lang] + (stop ? `${STOP_SLUG[lang][stop]}/` : '');

/** Chặng ghi trên địa chỉ; `null` nếu là bản đồ hành trình hoặc tên lạ. */
export function stopFromPath(path: string): StopId | null {
  for (const lang of ['vi', 'en'] as const) {
    if (!path.startsWith(STORY_BASE[lang])) continue;
    const slug = path.slice(STORY_BASE[lang].length).replace(/\/$/, '');
    for (const [id, s] of Object.entries(STOP_SLUG[lang])) if (s === slug) return id as StopId;
  }
  return null;
}
