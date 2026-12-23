// Phần tính của «Trời thật» chỉ cần khi đã vào chế độ này (docs/realtime-core.md): chương động, GAST, lịch thiên văn
// của Mặt Trời, Mặt Trăng, hành tinh (astronomy-engine, chung gói với «Bầu trời xưa») và giờ mọc, qua kinh tuyến, lặn
// theo đồng hồ. skyClock.ts tải gói này khi vào «Trời thật» lần đầu; trước đó gst dùng GMST và ma trận của ngày chỉ
// có tuế sai (sai ≤ 1,1 s và ≤ 17″ trong một khoảnh khắc).

import { fmtNum, norm180, norm360, riseSet, type RaDec } from './astro';
import { gastDeg } from './astro/nutation';
import { bodyName, bodyNameVi } from './bodyNames';
import { addStrings, t } from './i18n';
import skyPanelEn from './i18n/skyPanel.en.json';
import skyPanelVi from './i18n/skyPanel.vi.json';
import { LANG, pick } from './i18n/locale';
import { COLORS } from './scene/colors';
import { withDisplay, type SelectedObject } from './selection';
import { bodyAt, bodyOf, fmtClock, horizonAlt, jdOfMs, SIDEREAL_DEG_PER_MS, toDisplay } from './skyClock';
import type { AppState, Selection } from './state';

// Chữ của «Trời thật» (cũng dùng cho thẻ thông tin của Mặt Trăng, hành tinh): đi cùng gói này, không ở gói khởi động.
addStrings(LANG === 'en' ? skyPanelEn : skyPanelVi);

export { skyBodies, skyBodyAt } from './history/bodies';
export { equationOfEquinoxes, ofDateMatrix } from './astro/nutation';

const _pos: RaDec = { ra: 0, dec: 0 };

/**
 * «Trời thật»: thời điểm (ms) của lần mọc, qua kinh tuyến trên, lặn kế tiếp. Vật đứng yên (sao, thiên thể sâu) chỉ cần
 * đổi LST sang giờ; Mặt Trời, Mặt Trăng, hành tinh lặp ba lần với vị trí của chúng ở thời điểm vừa ước lượng.
 */
export function nextEvents(s: AppState, obj: SelectedObject): [number, number, number] {
  const sel = obj.sel;
  const id = sel.kind === 'sun' ? 'sun' : sel.kind === 'body' ? sel.id : null;
  const h0 = horizonAlt(s, sel.kind === 'sun');
  const out: [number, number, number] = [NaN, NaN, NaN];
  for (let e = 0; e < 3; e++) {
    let time = s.time;
    _pos.ra = obj.ra;
    _pos.dec = obj.dec;
    for (let k = 0; k < (id ? 4 : 1); k++) {
      const rs = riseSet(_pos.ra, _pos.dec, s.lat, h0);
      if (rs.visibility !== 'riseSet' && e !== 1) break;
      const target = e === 0 ? rs.riseLst : e === 1 ? rs.transitLst : rs.setLst;
      const lst = gastDeg(jdOfMs(time)) + s.lon;
      time += (k === 0 ? norm360(target - lst) : norm180(target - lst)) / SIDEREAL_DEG_PER_MS;
      out[e] = time;
      if (id && bodyAt(id, time, s.lat, s.lon, _pos)) toDisplay({ ...s, time }, _pos.ra, _pos.dec, _pos);
    }
  }
  return out;
}

/** "06:12" hoặc "06:12 · 24/12" khi không cùng ngày với thời điểm mô phỏng. */
function clockText(s: AppState, ms: number): string {
  if (!Number.isFinite(ms)) return '—';
  const sameDay = Math.floor((ms + s.tz * 60000) / 86400000) === Math.floor((s.time + s.tz * 60000) / 86400000);
  const d = new Date(ms + s.tz * 60000);
  const [dd, mm] = [String(d.getUTCDate()).padStart(2, '0'), String(d.getUTCMonth() + 1).padStart(2, '0')];
  const day = pick(`${dd}/${mm}`, `${mm}/${dd}`);
  return sameDay ? fmtClock(ms, s.tz) : `${fmtClock(ms, s.tz)} · ${day}`;
}

/** Giờ mọc, qua kinh tuyến trên, lặn kế tiếp (chữ cho thẻ thông tin). */
export function eventTexts(s: AppState, obj: SelectedObject): [string, string, string] {
  const ev = nextEvents(s, obj);
  return [clockText(s, ev[0]), clockText(s, ev[1]), clockText(s, ev[2])];
}

/** Đối tượng đang chọn cho Mặt Trăng hoặc một hành tinh (null khi tắt hoặc chưa tính). */
export function resolveBody(s: AppState, sel: Extract<NonNullable<Selection>, { kind: 'body' }>): SelectedObject | null {
    const b = s.clock === 'sky' && s.toggles.bodies ? bodyOf(sel.id) : undefined;
    if (!b) return null;
    const details: [string, string][] = [[t('info.distance'), sel.id === 'moon' ? `${fmtNum(b.distAu * 149597870.7, 0)} km` : `${fmtNum(b.distAu, 3)} AU`]];
    if (sel.id === 'moon' || sel.id === 'mercury' || sel.id === 'venus') details.push([t('skyPanel.phase'), `${fmtNum(b.illum * 100, 0)} %`]);
    return withDisplay(
      s,
      { sel, name: bodyName(sel.id), viName: LANG === 'en' ? bodyNameVi(sel.id) : undefined, kind: t(sel.id === 'moon' ? 'skyPanel.kindMoon' : 'skyPanel.kindPlanet'), color: COLORS[sel.id], mag: b.mag, details },
      b.ra,
      b.dec,
    );
}
