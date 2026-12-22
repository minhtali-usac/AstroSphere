// Địa chỉ riêng của «Chuyện trời Việt» và của từng chặng: /chuyen-troi-viet/<chặng>/. Chỉ có tiếng Việt.
// Dùng chung cho ứng dụng (address.ts) và lúc build (src/seo/story.ts). Các tên này đã được chia sẻ ra ngoài:
// sửa tên chặng trong story.vi.json thì cứ sửa, còn tên trên địa chỉ thì giữ nguyên.

import type { StopId } from './stops.ts';

export const STORY_BASE = '/chuyen-troi-viet/';

export const STOP_SLUG: Record<StopId, string> = {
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
};

/** Địa chỉ của một chặng; `null` là bản đồ hành trình. */
export const storyPath = (stop: StopId | null): string => STORY_BASE + (stop ? `${STOP_SLUG[stop]}/` : '');

/** Chặng ghi trên địa chỉ; `null` nếu là bản đồ hành trình hoặc tên lạ. */
export function stopFromPath(path: string): StopId | null {
  const slug = path.startsWith(STORY_BASE) ? path.slice(STORY_BASE.length).replace(/\/$/, '') : '';
  return (Object.keys(STOP_SLUG) as StopId[]).find((id) => STOP_SLUG[id] === slug) ?? null;
}
