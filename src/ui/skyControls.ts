// Công tắc đồng hồ «Mô hình» / «Trời thật» (docs/realtime-core.md), dùng chung cho bảng Hoạt ảnh (Đầy đủ) và dải
// điều khiển Cơ bản. Phần điều khiển của «Trời thật» (ui/skyPanel.ts) là gói tải động: chỉ tải khi bật chế độ này.

import { t } from '../i18n';
import { pick } from '../i18n/locale';
import type { Actions, AppState, ClockMode, Store } from '../state';
import { h, newId } from './dom';

/** Công tắc hai phân đoạn «Mô hình | Trời thật». */
export function clockSwitch(store: Store, actions: Actions): HTMLElement {
  const name = newId('clock');
  const inputs = new Map<ClockMode, HTMLInputElement>();
  const opt = (m: ClockMode) => {
    const input = h('input', { type: 'radio', name, value: m, onchange: () => actions.setClock(m) });
    inputs.set(m, input);
    return h('label', { class: 'radio seg__opt' }, input, h('span', { text: t(m === 'sky' ? 'sky.clockSky' : 'sky.clockTeach') }));
  };
  const el = h('div', { class: 'seg clock-switch', role: 'radiogroup', 'aria-label': t('sky.clockAria') }, opt('teach'), opt('sky'));
  const sync = (m: ClockMode) => {
    for (const [k, input] of inputs) if (input.checked !== (k === m)) input.checked = k === m;
  };
  store.subscribe((s, prev) => {
    if (s.clock !== prev.clock) sync(s.clock);
  });
  sync(store.state.clock);
  return el;
}

/** Ngày giờ của thời điểm mô phỏng, theo ngôn ngữ: "23/12/2026" hoặc "12/23/2026". */
export function dateText(s: AppState): string {
  return new Date(s.time + s.tz * 60000).toLocaleDateString(pick('vi-VN', 'en-US'), { day: '2-digit', month: '2-digit', year: 'numeric', timeZone: 'UTC' });
}
