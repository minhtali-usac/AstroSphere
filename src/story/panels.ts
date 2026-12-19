// Ba bảng hình của «Chuyện trời Việt»: hai tờ lịch (1188), bảng vĩ độ (đời Minh Mạng), hai chiếc đồng hồ (1881).

import { h, setText } from '../ui/dom';
import { BEIJING_LON, SITES, type PanelId } from './stops';
import { clockText, fmt, T } from './text';

export interface Panel {
  el: HTMLElement;
  /** Giờ ở Huế đang chọn và nhịp đang kể (bảng đồng hồ). */
  update(hour: number, beat: number): void;
}

const P = T.panel;

function calendars(): Panel {
  const page = (title: string, month: string, cls: string) =>
    h(
      'div',
      { class: `story-cal ${cls}` },
      h('p', { class: 'story-cal__who', text: title }),
      h('p', { class: 'story-cal__month', text: month }),
      h('p', { class: 'story-cal__day', text: P.calendars.day }),
      h('p', { class: 'story-cal__gz' }, h('span', { lang: 'zh-Hant', text: '甲子' }), ` ${P.calendars.ganzhi}`),
    );
  const el = h(
    'div',
    { class: 'story-panel story-panel--cal', role: 'group', 'aria-label': P.calendars.aria },
    page(P.calendars.ly, P.calendars.lyMonth, 'story-cal--ly'),
    page(P.calendars.song, P.calendars.songMonth, 'story-cal--song'),
    h('p', { class: 'story-panel__note', text: P.calendars.same }),
  );
  return { el, update: () => undefined };
}

/** Vĩ độ (phút góc) theo Khâm Thiên Giám và gần đúng ngày nay, từ Bắc vào Nam. */
const LATITUDES: readonly (readonly [keyof typeof P.latitudes.rows, number, number])[] = [
  ['caobang', 22 * 60, 22 * 60 + 40],
  ['hanoi', 20 * 60 + 32, 21 * 60 + 2],
  ['nghean', 18 * 60 + 31, 18 * 60 + 40],
  ['hue', 16 * 60 + 22, 16 * 60 + 28],
  ['giadinh', 10 * 60 + 43, 10 * 60 + 47],
];
const dm = (x: number): string => `${Math.floor(x / 60)}°${String(x % 60).padStart(2, '0')}′`;

function latitudes(): Panel {
  const el = h(
    'div',
    { class: 'story-panel story-panel--lat' },
    h(
      'table',
      { 'aria-label': P.latitudes.aria },
      h('thead', null, h('tr', null, h('td'), h('th', { scope: 'col', text: P.latitudes.old }), h('th', { scope: 'col', text: P.latitudes.now }), h('td'))),
      h(
        'tbody',
        null,
        ...LATITUDES.map(([id, old, now]) =>
          h(
            'tr',
            null,
            h('th', { scope: 'row', text: P.latitudes.rows[id] }),
            h('td', { text: dm(old) }),
            h('td', { text: dm(now) }),
            h('td', { class: 'story-lat__diff' }, h('span', { class: 'story-lat__bar', style: { width: `${(now - old) * 2.4}%` } }), fmt(P.latitudes.diff, { n: now - old })),
          ),
        ),
      ),
    ),
  );
  return { el, update: () => undefined };
}

// Trục thời gian của hai đồng hồ, theo giờ Huế.
const [T0, T1] = [22.5, 24.7];
const LAG = (BEIJING_LON - SITES.HUE.lon) / 15;
const left = (hue: number): string => `${((hue - T0) / (T1 - T0)) * 100}%`;
/** Giờ Huế của Đông chí thật, của Khâm Thiên Giám (23:49) và của nhà Thanh (0:31 giờ Bắc Kinh). */
const MARKS = { real: 23 + 11 / 60, ktg: 23 + 49 / 60, qing: 24 + 31 / 60 - LAG } as const;

function clocks(): Panel {
  const row = (name: string, midnight: number) => {
    const time = h('span', { class: 'story-clock__time' });
    const date = h('span', { class: 'story-clock__date' });
    const el = h(
      'div',
      { class: 'story-clock' },
      h('p', { class: 'story-clock__head' }, h('span', { class: 'story-clock__city', text: name }), time, date),
      h(
        'div',
        { class: 'story-clock__track', 'aria-hidden': 'true' },
        h('span', { class: 'story-clock__d21', style: { width: left(midnight) }, text: P.clocks.day21 }),
        h('span', { class: 'story-clock__d22', style: { left: left(midnight) }, text: P.clocks.day22 }),
      ),
    );
    return { el, time, date };
  };
  const hue = row(P.clocks.hue, 24);
  const bk = row(P.clocks.beijing, 24 - LAG);
  const now = h('span', { class: 'story-clock__now', 'aria-hidden': 'true' });
  const ids = ['real', 'ktg', 'qing'] as const;
  const pins = ids.map((id) => h('span', { class: `story-clock__pin story-clock__pin--${id}`, 'aria-hidden': 'true', style: { left: left(MARKS[id]) } }));
  const marks = ids.map((id) =>
    h('p', { class: `story-clock__mark story-clock__mark--${id}`, text: `${P.clocks[id]}: ${clockText(MARKS[id])} ${P.clocks.hue} = ${clockText(MARKS[id] + LAG)} ${P.clocks.beijing}` }),
  );
  const el = h(
    'div',
    { class: 'story-panel story-panel--clocks', role: 'group', 'aria-label': P.clocks.aria },
    h('div', { class: 'story-clock__rows' }, hue.el, bk.el, h('div', { class: 'story-clock__over' }, ...pins, now)),
    ...marks,
  );
  return {
    el,
    update(hour, beat) {
      setText(hue.time, clockText(hour));
      setText(hue.date, hour < 24 ? P.clocks.day21 : P.clocks.day22);
      setText(bk.time, clockText(hour + LAG));
      setText(bk.date, hour + LAG < 24 ? P.clocks.day21 : P.clocks.day22);
      hue.el.classList.toggle('is-22', hour >= 24);
      bk.el.classList.toggle('is-22', hour + LAG >= 24);
      now.style.left = left(Math.min(T1, Math.max(T0, hour)));
      ids.forEach((id, i) => (marks[i].hidden = pins[i].hidden = beat < (id === 'real' ? 2 : 3)));
    },
  };
}

export const buildPanel = (id: PanelId): Panel => (id === 'calendars' ? calendars() : id === 'latitudes' ? latitudes() : clocks());
