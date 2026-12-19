// Chữ của «Chuyện trời Việt» (src/i18n/story.*.json): chỉ phần tải lười nhập tệp này.

import { LANG, pick } from '../i18n/locale';
import en from '../i18n/story.en.json';
import vi from '../i18n/story.vi.json';
import { jdToCalendar } from '../astro/history';
import type { StopId } from './stops';
import type { GroupId } from './asterisms';

export { fmt, num } from '../history/text';

export const T: typeof vi = LANG === 'en' ? (en as typeof vi) : vi;

export interface Quote {
  text: string;
  src: string;
  han?: string;
}
export interface ActText {
  q: string;
  ok?: string;
  far?: string;
  label?: string;
  options?: { a: string; r: string }[];
}
export interface BeatText {
  t: string;
  quote?: Quote;
  act?: ActText;
}
export const beatText = (id: StopId, i: number): BeatText => T.stops[id].beats[i] as BeatText;

/** Tên của một nhóm sao trong bộ tên đang dùng ('' = bộ tên này không gọi nhóm ấy). */
export const groupName = (names: keyof typeof vi.groups, id: GroupId): string => (T.groups[names] as Partial<Record<GroupId, string>>)[id] ?? '';

const EN_MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
/** Ngày lịch (Julius trước 1582) của JD nửa đêm `day` cộng số giờ. */
export function dateText(day: number, hour = 0): string {
  const c = jdToCalendar(Math.floor(day + hour / 24 + 1e-9 - 0.5) + 0.5 + 1e-6);
  const d = Math.floor(c.day);
  return pick(`${d}/${c.month}/${c.year}`, `${d} ${EN_MONTHS[c.month - 1]} ${c.year}`);
}
const pad = (n: number): string => String(n).padStart(2, '0');
export function clockText(hour: number): string {
  const m = ((Math.round(hour * 60) % 1440) + 1440) % 1440;
  return `${pad(Math.floor(m / 60))}:${pad(m % 60)}`;
}
