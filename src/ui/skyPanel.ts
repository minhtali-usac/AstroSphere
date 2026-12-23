// Phần «Trời thật» của bảng Hoạt ảnh (docs/realtime-core.md): đồng hồ, đặt ngày giờ, «Bây giờ», mức tua, múi giờ,
// khí quyển, Mặt Trăng và hành tinh. Gói tải động (animationPanel.ts nạp khi bật «Trời thật» lần đầu); chuỗi riêng của nó
// ở skyPanel.*.json (khóa skyPanel.*), ghép vào t() khi gói tải.

import { addStrings, t } from '../i18n';
import skyPanelEn from '../i18n/skyPanel.en.json';
import skyPanelVi from '../i18n/skyPanel.vi.json';
import { LANG } from '../i18n/locale';
import { fmtClock, fmtTz } from '../skyClock';
import { TIME_SCALES, type Actions, type Store } from '../state';
import { button, checkbox, h, newId, setText } from './dom';
import { dateText } from './skyControls';

addStrings(LANG === 'en' ? skyPanelEn : skyPanelVi);

/** Giá trị cho <input type="datetime-local"> theo múi giờ `tz`: "2026-12-23T15:04:05". */
export const localInputValue = (ms: number, tz: number): string => new Date(ms + tz * 60000).toISOString().slice(0, 19);

/** Ngược lại: thời điểm (ms UTC) của một giá trị datetime-local đọc theo múi giờ `tz`; NaN nếu không hợp lệ. */
export function parseLocalInput(v: string, tz: number): number {
  const m = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})(?::(\d{2}))?/.exec(v);
  if (!m) return NaN;
  return Date.UTC(+m[1], +m[2] - 1, +m[3], +m[4], +m[5], +(m[6] ?? 0)) - tz * 60000;
}

/** Chữ trên nút và chú thích của từng mức tua (khóa cố định; skyClock.test.ts kiểm từng khóa). */
export const SCALE_KEYS: Record<(typeof TIME_SCALES)[number], [string, string]> = {
  1: ['skyPanel.scale1', 'skyPanel.scale1Tip'],
  60: ['skyPanel.scale60', 'skyPanel.scale60Tip'],
  600: ['skyPanel.scale600', 'skyPanel.scale600Tip'],
  3600: ['skyPanel.scale3600', 'skyPanel.scale3600Tip'],
  86400: ['skyPanel.scale86400', 'skyPanel.scale86400Tip'],
};

export interface SkyPanel {
  el: HTMLElement;
  /** Ghi đồng hồ (gọi từ nhịp giao diện của vòng lặp). */
  tick(): void;
}

/** Phần «Trời thật» của bảng Hoạt ảnh: đồng hồ, đặt ngày giờ, «Bây giờ», mức tua, múi giờ, khí quyển, thiên thể. */
export function skyPanel(store: Store, actions: Actions): SkyPanel {
  const clockOut = h('output', { class: 'value value--big sky__clock', 'aria-live': 'off' });
  const dateOut = h('span', { class: 'sky__date' });
  const liveOut = h('span', { class: 'sky__live' });
  const timeId = newId('sky-time');
  const timeInput = h('input', {
    type: 'datetime-local',
    id: timeId,
    class: 'input',
    step: 1,
    min: '1900-01-01T00:00',
    max: '2100-12-31T23:59',
    onchange: (e: Event) => {
      const ms = parseLocalInput((e.target as HTMLInputElement).value, store.state.tz);
      if (Number.isFinite(ms)) actions.setTime(ms);
    },
  });
  const nowBtn = button(t('skyPanel.now'), () => actions.setNow(), { cls: 'btn--primary', title: t('skyPanel.nowTip'), guide: 'skyNow' });

  const scaleBtns = TIME_SCALES.map((x) =>
    h('button', {
      type: 'button',
      class: 'btn chip',
      'aria-pressed': 'false',
      text: t(SCALE_KEYS[x][0]),
      title: t(SCALE_KEYS[x][1]),
      onclick: () => actions.setTimeScale(Math.sign(store.state.timeScale) * x),
    }),
  );
  const reverse = checkbox(t('skyPanel.reverse'), false, (v) => actions.setTimeScale(Math.abs(store.state.timeScale) * (v ? -1 : 1)), { tip: t('skyPanel.reverseTip') });

  const tzId = newId('sky-tz');
  const tzSel = h('select', { id: tzId, onchange: (e: Event) => actions.setTz(Number((e.target as HTMLSelectElement).value)) });
  for (let m = -720; m <= 840; m += 30) tzSel.append(h('option', { value: String(m), text: fmtTz(m) }));

  const refr = checkbox(t('toggle.refraction'), store.state.toggles.refraction, (v) => actions.setToggle('refraction', v), { tip: t('toggleTip.refraction') });
  const bodies = checkbox(t('toggle.bodies'), store.state.toggles.bodies, (v) => actions.setToggle('bodies', v), { tip: t('toggleTip.bodies') });

  const el = h(
    'div',
    { class: 'sky' },
    h('div', { class: 'sky__readout', 'data-guide': 'skyClock' }, clockOut, h('span', { class: 'sky__sub' }, dateOut, ' · ', liveOut)),
    h('div', { class: 'row row--wrap' }, nowBtn),
    h('div', { class: 'field', 'data-guide': 'skyTime' }, h('label', { htmlFor: timeId, text: t('skyPanel.dateTime') }), timeInput),
    h('div', { class: 'field', 'data-guide': 'skyScale' }, h('span', { class: 'field__label', text: t('skyPanel.scale') }), h('div', { class: 'chips', role: 'group', 'aria-label': t('skyPanel.scale') }, ...scaleBtns), reverse.el),
    h('div', { class: 'field', 'data-guide': 'skyTz' }, h('label', { htmlFor: tzId, text: t('skyPanel.tz') }), tzSel),
    h('div', { class: 'checks', 'data-guide': 'skyLayers' }, refr.el, bodies.el),
    h('p', { class: 'note', text: t('skyPanel.note') }),
  );

  const syncScale = (x: number) => {
    for (let i = 0; i < TIME_SCALES.length; i++) {
      const on = String(Math.abs(x) === TIME_SCALES[i]);
      if (scaleBtns[i].getAttribute('aria-pressed') !== on) scaleBtns[i].setAttribute('aria-pressed', on);
    }
    reverse.set(x < 0);
  };
  const syncTz = (tz: number) => {
    const v = String(tz);
    if (![...tzSel.options].some((o) => o.value === v)) tzSel.append(h('option', { value: v, text: fmtTz(tz) }));
    if (tzSel.value !== v) tzSel.value = v;
  };
  store.subscribe((s, prev) => {
    if (s.timeScale !== prev.timeScale) syncScale(s.timeScale);
    if (s.tz !== prev.tz) syncTz(s.tz);
    if (s.toggles !== prev.toggles) {
      refr.set(s.toggles.refraction);
      bodies.set(s.toggles.bodies);
    }
  });
  syncScale(store.state.timeScale);
  syncTz(store.state.tz);

  let clockText = '';
  let dayText = '';
  let liveText = '';
  let inputText = '';
  const tick = () => {
    if (el.offsetParent === null) return;
    const s = store.state;
    const c = `${fmtClock(s.time, s.tz, true)}`;
    if (c !== clockText) {
      clockText = c;
      clockOut.textContent = c;
    }
    const d = `${dateText(s)} ${fmtTz(s.tz)}`;
    if (d !== dayText) {
      dayText = d;
      dateOut.textContent = d;
    }
    const l = s.live ? t('skyPanel.live') : !s.playing ? t('skyPanel.paused') : t('skyPanel.running', { x: String(s.timeScale) });
    if (l !== liveText) {
      liveText = l;
      setText(liveOut, l);
    }
    // Ô nhập: không ghi đè khi người dùng đang gõ; khi đang chạy chỉ đổi theo phút (đỡ ghi DOM).
    if (document.activeElement !== timeInput) {
      const v = localInputValue(s.playing ? Math.floor(s.time / 60000) * 60000 : s.time, s.tz);
      if (v !== inputText) {
        inputText = v;
        timeInput.value = v;
      }
    }
  };
  return { el, tick };
}
