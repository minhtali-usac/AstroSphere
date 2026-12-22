// Chữ của «Chuyện trời Việt» (src/i18n/story.*.json): chỉ phần tải lười nhập tệp này.

import { LANG, pick } from '../i18n/locale';
import type vi from '../i18n/story.vi.json';
import { jdToCalendar } from '../astro/history';
import type { StopId } from './stops';
import type { GroupId } from './asterisms';

export { fmt, num } from '../history/text';

/** Bảng chữ của ngôn ngữ đang dùng. Có sau `loadText()`; src/story/boot.ts gọi nó trước khi nhập phần còn lại. */
export let T: typeof vi;
/** Chỉ tải tệp của một ngôn ngữ: lời kể hai thứ tiếng cộng lại quá nặng để tải cùng lúc. */
export async function loadText(): Promise<void> {
  T = LANG === 'en' ? ((await import('../i18n/story.en.json')).default as typeof vi) : (await import('../i18n/story.vi.json')).default;
}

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

/**
 * Chia lời kể của một nhịp thành từng câu phụ đề: mỗi lần hiện một hoặc hai câu ngắn (không quá `max` ký tự khi gộp).
 * Dấu xuống dòng trong kịch bản luôn mở câu mới; câu quá dài được ngắt ở dấu phẩy, chấm phẩy hay hai chấm.
 */
export function captions(text: string, max = 92): string[] {
  const out: string[] = [];
  for (const para of text.split('\n')) {
    let cur = '';
    for (const s of para.split(/(?<=[.?!…])\s+(?=[\p{Lu}\d«“「])/u)) {
      const parts = clauses(s);
      if (parts.length > 1) {
        // Câu bị ngắt đứng riêng, không ghép nửa câu với câu bên cạnh.
        if (cur) out.push(cur);
        out.push(...parts);
        cur = '';
      } else if (cur && cur.length + s.length + 1 > max) {
        out.push(cur);
        cur = s;
      } else cur = cur ? `${cur} ${s}` : s;
    }
    if (cur) out.push(cur);
  }
  return out;
}
/** Câu dài hơn `max` ký tự: ngắt ở dấu câu gần giữa nhất (ưu tiên «;» và «:»), lặp lại tới khi đủ ngắn. */
function clauses(s: string, max = 118): string[] {
  if (s.length <= max) return [s];
  let cut = 0;
  let best = Infinity;
  for (const m of s.matchAll(/[,;:]\s+/g)) {
    const at = m.index + 1;
    const off = Math.abs(at - s.length / 2) * (m[0][0] === ',' ? 1 : 0.5);
    if (at >= 28 && s.length - at >= 28 && off < best) [cut, best] = [at, off];
  }
  return cut ? [...clauses(s.slice(0, cut), max), ...clauses(s.slice(cut).trimStart(), max)] : [s];
}
/** Thời gian để một câu ở lại trên màn hình (ms): vừa đọc kịp, vừa kịp nhìn cảnh. */
export const captionMs = (s: string): number => Math.max(3000, 1500 + s.length * 62);
