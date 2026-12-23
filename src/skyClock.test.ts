// Đồng hồ «Trời thật»: các thao tác của store và các hàm định dạng giờ (docs/realtime-core.md).

import * as A from 'astronomy-engine';
import { describe, expect, it } from 'vitest';
import vi from './i18n/skyPanel.vi.json';
import en from './i18n/skyPanel.en.json';
import { J2000, norm360 } from './astro';
import { gastDeg } from './astro/nutation';
import { beforeAll } from 'vitest';
import { fmtClock, fmtTz, isoDateOf, jdOfMs, loadSkyRuntime, skyClockPatch, toDisplay } from './skyClock';
import { Actions, createInitialState, lstOf, Store, TIME_SCALES } from './state';
import { localInputValue, parseLocalInput, SCALE_KEYS } from './ui/skyPanel';

beforeAll(() => loadSkyRuntime());

const T0 = Date.UTC(2026, 11, 23, 15, 0, 0);

function skyStore() {
  const store = new Store(createInitialState());
  const actions = new Actions(store);
  actions.setClock('sky');
  actions.setTz(420);
  actions.setTime(T0);
  return { store, actions };
}

describe('đồng hồ «Trời thật» trong store', () => {
  it('vào «Trời thật»: bám theo đồng hồ máy, bật Mặt Trời và thiên thể', () => {
    const store = new Store(createInitialState());
    const actions = new Actions(store);
    const before = Date.now();
    actions.setClock('sky');
    const s = store.state;
    expect(s.clock).toBe('sky');
    expect(s.live).toBe(true);
    expect(s.timeScale).toBe(1);
    expect(s.time).toBeGreaterThanOrEqual(before);
    expect(s.toggles.sun && s.toggles.bodies).toBe(true);
  });

  it('gst là GAST của thời điểm, khớp SiderealTime của engine', () => {
    const { store } = skyStore();
    const s = store.state;
    const engine = A.SiderealTime(new A.AstroTime(jdOfMs(T0) - J2000)) * 15;
    expect(Math.abs(norm360(s.gst - engine + 180) - 180) * 240).toBeLessThan(0.05);
    expect(s.sunDate).toBe('2026-12-23');
    expect(lstOf(s)).toBeCloseTo(norm360(gastDeg(jdOfMs(T0)) + s.lon), 9);
  });

  it('kéo giờ thiên văn ở «Trời thật» là đổi thời điểm (một vòng = một ngày thiên văn)', () => {
    const { store, actions } = skyStore();
    actions.advance(360);
    expect((store.state.time - T0) / 1000).toBeCloseTo(86164.09, 0);
    expect(store.state.live).toBe(false);
    actions.stepHours(1);
    expect(lstOf(store.state) % 15).toBeCloseTo(0, 6);
  });

  it('đổi ngày giữ giờ trong ngày; tua và chạy lùi', () => {
    const { store, actions } = skyStore();
    actions.setSunDate('2027-01-05');
    expect(store.state.time - T0).toBe(13 * 86400000);
    actions.setTimeScale(-3600);
    actions.tickTime(1000 * store.state.timeScale);
    expect(store.state.time - T0).toBe(13 * 86400000 - 3600000);
  });

  it('«Bây giờ» về đồng hồ máy; dừng thì thôi bám', () => {
    const { store, actions } = skyStore();
    actions.setNow();
    expect(store.state.live).toBe(true);
    expect(Math.abs(store.state.time - Date.now())).toBeLessThan(5000);
    actions.pause();
    expect(store.state.live).toBe(false);
  });

  it('về «Mô hình»: tọa độ hiển thị lại là J2000', () => {
    const { store, actions } = skyStore();
    const out = { ra: 0, dec: 0 };
    toDisplay(store.state, 37.95, 89.26, out);
    expect(out.ra).not.toBeCloseTo(37.95, 1);
    actions.setClock('teach');
    toDisplay(store.state, 37.95, 89.26, out);
    expect(out).toEqual({ ra: 37.95, dec: 89.26 });
  });
});

describe('định dạng giờ', () => {
  it('giờ, múi giờ, ngày theo múi giờ', () => {
    expect(fmtClock(T0, 420)).toBe('22:00');
    expect(fmtClock(T0, 0, true)).toBe('15:00:00');
    expect(fmtTz(420)).toBe('UTC+7');
    expect(fmtTz(-210)).toBe('UTC−3:30');
    expect(isoDateOf(T0, 600)).toBe('2026-12-24');
    expect(skyClockPatch(T0, 0).sunDate).toBe('2026-12-23');
  });

  it('ô datetime-local đổi đi đổi lại', () => {
    for (const tz of [-300, 0, 420, 345]) {
      expect(parseLocalInput(localInputValue(T0, tz), tz)).toBe(T0);
    }
    expect(parseLocalInput('2026-12-23T22:00', 420)).toBe(T0);
    expect(parseLocalInput('xyz', 0)).toBeNaN();
  });
});

describe('chuỗi giao diện của các mức tua', () => {
  const get = (dict: unknown, key: string) => key.split('.').reduce<unknown>((o, k) => (o as Record<string, unknown>)?.[k], dict);
  it('mỗi mức tua có chữ và chú thích ở cả hai ngôn ngữ', () => {
    for (const x of TIME_SCALES) {
      for (const key of SCALE_KEYS[x]) {
        expect(typeof get(vi, key), key).toBe('string');
        expect(typeof get(en, key), key).toBe('string');
      }
    }
  });
});
