// Bảng chuỗi giao diện. Toàn bộ chữ hiển thị lấy từ vi.json / en.json (cùng bộ khóa).
//
// Chỉ bảng của ngôn ngữ đang dùng được tải: src/boot.ts gọi loadDictionary() TRƯỚC khi nhập phần còn lại của ứng
// dụng. Không dùng top-level await ở đây: nó làm bundler chẻ nhỏ gói khởi động. Chữ của Trợ giúp, Giới thiệu và
// Danh mục thiên thể (dialogs.*.json) đi cùng chunk hộp thoại và được ghép vào bằng addStrings(); chữ của «Trời thật»
// (skyPanel.*.json) đi cùng gói ui/skyPanel và skyRuntime.

import { LANG } from './locale';

type Dict = { [k: string]: string | string[] | Dict };

const dict: Dict = {};

/** Ghép `more` vào `into`, lồng theo từng nhánh (một gói tải động có thể thêm vài khóa vào `guide.tip`, `toggle`…). */
export function mergeStrings<T extends object>(into: T, more: object): T {
  const a = into as Dict;
  for (const [k, v] of Object.entries(more)) {
    const cur = a[k];
    // Nhánh mới được chép (không giữ tham chiếu tới tệp JSON nguồn), để lần ghép sau không sửa tệp đó.
    const branch = v && typeof v === 'object' && !Array.isArray(v);
    if (branch && cur && typeof cur === 'object' && !Array.isArray(cur)) mergeStrings(cur, v);
    else a[k] = branch ? mergeStrings({}, v) : v;
  }
  return into;
}

export function addStrings(more: object): void {
  mergeStrings(dict, more);
}

export async function loadDictionary(): Promise<void> {
  addStrings((await (LANG === 'en' ? import('./en.json') : import('./vi.json'))).default);
}

function lookup(key: string): string | string[] | Dict | undefined {
  let cur: string | string[] | Dict | undefined = dict;
  for (const part of key.split('.')) {
    if (cur && typeof cur === 'object' && !Array.isArray(cur)) cur = cur[part];
    else return undefined;
  }
  return cur;
}

/** Lấy chuỗi theo khóa, thay thế {tham_số}. */
export function t(key: string, params?: Record<string, string | number>): string {
  const v = lookup(key);
  if (typeof v !== 'string') {
    if (import.meta.env?.DEV) console.warn(`[i18n] thiếu khóa: ${key}`);
    return key;
  }
  return params ? v.replace(/\{(\w+)\}/g, (_, k) => String(params[k] ?? `{${k}}`)) : v;
}

/** Lấy mảng chuỗi (ví dụ các đoạn hướng dẫn). */
export function tList(key: string): string[] {
  const v = lookup(key);
  return Array.isArray(v) ? v : [];
}
