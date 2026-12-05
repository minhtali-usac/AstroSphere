// Bài 5 · Mục II — «Một ngày của Mặt Trời».
//
// Vòm trời nhìn nghiêng như hình trong SGK (Nam bên trái, Bắc bên phải, Đông phía trước), đường đi của Mặt Trời theo
// ngày và vĩ độ, một cây cọc đo bóng ở giữa sân, và biểu đồ độ dài ban ngày trong cả năm.
//
// Hiệu năng: mọi thứ chỉ đổi theo ngày và nơi quan sát (mặt đất, đường đi, vạch giờ, ba ngày đặc biệt, biểu đồ) nằm
// trong lớp tĩnh; mỗi khung hình chỉ vẽ màu trời, cọc, bóng và Mặt Trời. Đường đi tính bằng bảng cos/sin góc giờ.

import { cosD, sinD, tanD } from '../../astro/math';
import { h } from '../../ui/dom';
import { fmt, G } from '../text';
import { alpha, clamp01, ddmm, disc, duration, hhmm, label, line, mix, NO_DASH, vn, type LabDef } from './core';
import { altAz, dayInfo, dayMonth, doyOf, jdOfDay, riseHourAngle, sunDecOfDay } from './model';
import { PLACES, placeChips } from './places';

const T = G.labs.items.sunday;
const VIEW = 28;
const K = 0.3;
const Q = 0.85;
const SPECIAL = [
  { doy: doyOf(21, 6), key: 'summer' },
  { doy: doyOf(20, 3), key: 'equinox' },
  { doy: doyOf(22, 12), key: 'winter' },
] as const;
const D2R = Math.PI / 180;
const CV = Math.cos(VIEW * D2R);
const SV = Math.sin(VIEW * D2R);
/** cos, sin của góc giờ −180°…180°, bước 2°. */
const HA_C = Float64Array.from({ length: 181 }, (_, i) => Math.cos((2 * i - 180) * D2R));
const HA_S = Float64Array.from({ length: 181 }, (_, i) => Math.sin((2 * i - 180) * D2R));
const DASH_BELOW = [3, 5];
const DASH_REF = [5, 4];
const DASH_GRID = [4, 4];
const DASH_MERIDIAN = [2, 4];
/** Lề của biểu đồ độ dài ngày (px). */
const CL = 46;
const CR = 12;
const CT = 26;
const CB = 26;

/** Hướng mọc, ví dụ «Đông lệch Bắc 25°». */
function riseDir(az: number): string {
  const dev = az - 90;
  if (!Number.isFinite(dev)) return '—';
  if (Math.abs(dev) < 0.5) return T.dueEast;
  return fmt(dev < 0 ? T.eastNorth : T.eastSouth, { d: vn(Math.abs(dev)) });
}

export const sunDayLab: LabDef = {
  id: 'sunday',
  lesson: 5,
  game: 'sunpath',
  build(kit) {
    const C = kit.colors;
    const st = { lat: PLACES.hn.lat as number, doy: doyOf(20, 3), hour: 7, gnomon: true, refs: true };
    /** Ngày đang vẽ (khi chạy cả năm, `doy` lẻ; đường đi và Mặt Trời dùng cùng một ngày tròn). */
    const dayNow = () => Math.round(st.doy);
    let R = 1;
    let CX = 0;
    let CY = 0;
    // Điểm (Bắc, Đông, thiên đỉnh) trên vòm → màn hình, ghi vào (px, py): không cấp phát.
    let px = 0;
    let py = 0;
    const P = (n0: number, e0: number, u: number) => {
      const n = n0 * CV - e0 * SV;
      const e = n0 * SV + e0 * CV;
      px = CX + R * n;
      py = CY + R * (K * e - Q * u);
    };
    const S = (alt: number, az: number) => {
      P(cosD(alt) * cosD(az), cosD(alt) * sinD(az), sinD(alt));
      return { x: px, y: py };
    };
    const geom = (w: number, hgt: number) => {
      R = Math.min(w * 0.4, hgt * 0.62);
      CX = w / 2;
      CY = hgt * 0.7;
    };

    /** Đường đi trong ngày của vật có xích vĩ `dec`: phần trên (above) hoặc dưới chân trời. */
    const pathOf = (g: CanvasRenderingContext2D, dec: number, above: boolean) => {
      const sp = sinD(st.lat);
      const cp = cosD(st.lat);
      const sd = sinD(dec);
      const cd = cosD(dec);
      g.beginPath();
      let pen = false;
      for (let i = 0; i < 181; i++) {
        const ch = HA_C[i];
        const u = sp * sd + cp * cd * ch;
        if (above !== u >= 0) {
          pen = false;
          continue;
        }
        P(cp * sd - sp * cd * ch, -cd * HA_S[i], u);
        if (pen) g.lineTo(px, py);
        else g.moveTo(px, py);
        pen = true;
      }
    };

    // Lớp tĩnh của vòm: đường đi dưới chân trời, mặt đất, kinh tuyến, ba ngày đặc biệt, đường đi hôm nay, hướng.
    const scene = (g: CanvasRenderingContext2D, w: number, hgt: number) => {
      geom(w, hgt);
      const dec = sunDecOfDay(dayNow());
      // Đường đi dưới chân trời (mờ) vẽ trước mặt đất.
      pathOf(g, dec, false);
      g.strokeStyle = alpha(C.sun, 0.25);
      g.setLineDash(DASH_BELOW);
      g.lineWidth = 1.5;
      g.stroke();
      g.setLineDash(NO_DASH);
      // Mặt đất.
      g.beginPath();
      g.ellipse(CX, CY, R, R * K, 0, 0, Math.PI * 2);
      g.fillStyle = alpha(C.ground, 0.92);
      g.fill();
      g.strokeStyle = C.horizon;
      g.lineWidth = 2;
      g.stroke();
      const [pn, pe, ps, pw] = [0, 90, 180, 270].map((az) => S(0, az));
      line(g, pn.x, pn.y, ps.x, ps.y, alpha(C.horizon, 0.5), 1, DASH_GRID);
      line(g, pe.x, pe.y, pw.x, pw.y, alpha(C.horizon, 0.5), 1, DASH_GRID);
      // Kinh tuyến trời, thiên đỉnh, sao Bắc Cực.
      g.beginPath();
      for (let a = 0; a <= 180; a += 3) {
        const p = S(a <= 90 ? a : 180 - a, a <= 90 ? 0 : 180);
        if (a) g.lineTo(p.x, p.y);
        else g.moveTo(p.x, p.y);
      }
      g.strokeStyle = alpha(C.text, 0.22);
      g.lineWidth = 1;
      g.setLineDash(DASH_MERIDIAN);
      g.stroke();
      g.setLineDash(NO_DASH);
      const z = S(90, 0);
      disc(g, z.x, z.y, 3, C.text);
      label(g, T.zenith, z.x + 8, z.y - 10, C.muted, 13, 'left');
      if (st.lat > 0) {
        const pol = S(st.lat, 0);
        disc(g, pol.x, pol.y, 3.5, C.moon);
        label(g, T.polaris, pol.x + 8, pol.y - 10, C.muted, 13, 'left');
      }
      // Ba ngày đặc biệt.
      if (st.refs)
        for (const sp of SPECIAL) {
          const d = sunDecOfDay(sp.doy);
          pathOf(g, d, true);
          g.strokeStyle = alpha(C.sun, 0.35);
          g.lineWidth = 1.2;
          g.setLineDash(DASH_REF);
          g.stroke();
          g.setLineDash(NO_DASH);
          const H = riseHourAngle(d, st.lat);
          if (H > 0 && H < 180) {
            const p = S(0, altAz(d, -H, st.lat).az);
            label(g, T.special[sp.key], p.x, p.y + 15, alpha(C.sun, 0.85), 12);
          }
        }
      // Đường đi hôm nay, vạch mỗi giờ.
      pathOf(g, dec, true);
      g.strokeStyle = C.sun;
      g.lineWidth = 2.5;
      g.stroke();
      for (let hr = 0; hr < 24; hr++) {
        const p = altAz(dec, 15 * (hr - 12), st.lat);
        if (p.alt < 0) continue;
        const q = S(p.alt, p.az);
        disc(g, q.x, q.y, 2.2, C.sun);
        if (hr % 3 === 0) label(g, `${hr}h`, q.x, q.y - 11, alpha(C.sun, 0.9), 12);
      }
      // Hướng.
      const out = (p: { x: number; y: number }, f: number) => ({ x: CX + (p.x - CX) * f, y: CY + (p.y - CY) * f });
      for (const [p, name, f] of [
        [ps, G.labs.dirs.s, 1.1],
        [pn, G.labs.dirs.n, 1.1],
        [pe, G.labs.dirs.e, 1.35],
        [pw, G.labs.dirs.w, 1.25],
      ] as const) {
        const q = out(p, f);
        label(g, name, q.x, q.y, C.dir, 15, 'center', true);
      }
    };

    const dome = kit.view(
      T.domeAria,
      16 / 10,
      (g, w, hgt, layer) => {
        geom(w, hgt);
        const doy = dayNow();
        const dec = sunDecOfDay(doy);
        const sunPos = altAz(dec, 15 * (st.hour - 12), st.lat);
        const day = clamp01((sunPos.alt + 4) / 10);
        // Vòm trời: màu theo độ cao Mặt Trời.
        const ry = R * Math.hypot(K, Q);
        g.beginPath();
        g.ellipse(CX, CY, R, ry, 0, Math.PI, 0);
        g.ellipse(CX, CY, R, R * K, 0, 0, Math.PI, false);
        g.closePath();
        const grad = g.createLinearGradient(0, CY - ry, 0, CY);
        grad.addColorStop(0, mix(C.zenithNight, C.zenithDay, day));
        grad.addColorStop(1, mix(C.horizonNight, C.horizonDay, day * 0.8));
        g.fillStyle = grad;
        g.fill();
        g.strokeStyle = alpha(C.text, 0.25);
        g.lineWidth = 1;
        g.stroke();
        layer('scene');
        // Cọc và bóng.
        if (st.gnomon) {
          P(0, 0, 0);
          const bx = px;
          const by = py;
          if (sunPos.alt > 0.5) {
            const len = Math.min(1.05, 0.22 / tanD(sunPos.alt));
            P(-len * cosD(sunPos.az), -len * sinD(sunPos.az), 0);
            line(g, bx, by, px, py, alpha(C.bg, 0.85), 5);
          }
          P(0, 0, 0.22);
          line(g, bx, by, px, py, C.figure, 4);
        }
        // Mặt Trời.
        const sp = S(sunPos.alt, sunPos.az);
        if (sunPos.alt >= 0) {
          const glow = g.createRadialGradient(sp.x, sp.y, 0, sp.x, sp.y, 30);
          glow.addColorStop(0, alpha(C.sun, 0.6));
          glow.addColorStop(1, alpha(C.sun, 0));
          disc(g, sp.x, sp.y, 30, glow);
          disc(g, sp.x, sp.y, 11, C.sun);
        } else {
          g.beginPath();
          g.arc(sp.x, sp.y, 9, 0, Math.PI * 2);
          g.strokeStyle = alpha(C.sun, 0.6);
          g.lineWidth = 1.5;
          g.stroke();
        }
        const { d, m } = dayMonth(jdOfDay(doy));
        dome.setLabel(fmt(T.aria, { date: ddmm(d, m), time: hhmm(st.hour), alt: vn(sunPos.alt) }));

        const info = dayInfo(st.lat, dec);
        write('rise', info.polar === 'day' ? T.noSet : info.polar === 'night' ? T.noRise : hhmm(info.rise));
        write('set', info.polar ? '—' : hhmm(info.set));
        write('len', duration(info.hours));
        write('noon', info.noonAlt <= 0 ? T.belowHorizon : fmt(info.noonNorth ? T.noonNorth : T.noonSouth, { a: vn(info.noonAlt, 1) }));
        write('dir', riseDir(info.riseAz));
        write('now', sunPos.alt >= 0 ? fmt(T.nowUp, { a: vn(sunPos.alt) }) : T.nowDown);
        write('shadow', info.noonAlt <= 0 ? '—' : Math.abs(st.lat - dec) < 0.6 ? T.shadowNone : st.lat > dec ? T.shadowNorth : T.shadowSouth);
      },
      'main',
      { scene: { key: () => `${st.lat}|${st.refs}|${dayNow()}`, draw: scene } },
    );

    // Biểu đồ độ dài ngày trong năm: lưới và đường cong trong lớp tĩnh (đổi theo nơi quan sát), mỗi khung chỉ vẽ mốc ngày.
    const X = (doy: number, w: number) => CL + ((doy - 1) / 364) * (w - CL - CR);
    const Y = (hours: number, hgt: number) => CT + (1 - hours / 24) * (hgt - CT - CB);
    const grid = (g: CanvasRenderingContext2D, w: number, hgt: number) => {
      label(g, T.chartTitle, CL, 12, C.muted, 13, 'left', true);
      for (const hr of [0, 6, 12, 18, 24]) {
        line(g, CL, Y(hr, hgt), w - CR, Y(hr, hgt), alpha(C.text, hr === 12 ? 0.35 : 0.1), 1, hr === 12 ? DASH_GRID : null);
        label(g, `${hr}h`, CL - 8, Y(hr, hgt), C.subtle, 12, 'right');
      }
      for (let m = 1; m <= 12; m++) {
        const x = X(doyOf(1, m), w);
        line(g, x, Y(0, hgt), x, Y(0, hgt) + 4, C.subtle);
        label(g, `${m}`, X(doyOf(15, m), w), hgt - 10, C.subtle, 12);
      }
      g.beginPath();
      for (let doy = 1; doy <= 365; doy += 2) {
        const p = dayInfo(st.lat, sunDecOfDay(doy)).hours;
        if (doy === 1) g.moveTo(X(doy, w), Y(p, hgt));
        else g.lineTo(X(doy, w), Y(p, hgt));
      }
      g.strokeStyle = C.sun;
      g.lineWidth = 2;
      g.stroke();
    };
    const chart = kit.view(
      T.chartAria,
      16 / 7,
      (g, w, hgt, layer) => {
        layer('grid');
        const doy = dayNow();
        const cur = dayInfo(st.lat, sunDecOfDay(doy)).hours;
        const x = X(doy, w);
        line(g, x, Y(24, hgt), x, Y(0, hgt), alpha(C.accentHi, 0.6), 1);
        disc(g, x, Y(cur, hgt), 5, C.accentHi);
        label(g, duration(cur), x + (doy > 280 ? -8 : 8), Y(cur, hgt) - 14, C.text, 13, doy > 280 ? 'right' : 'left', true);
      },
      'chart',
      { grid: { key: () => st.lat, draw: grid } },
    );
    chart.onDrag((x) => {
      const w = chart.canvas.clientWidth;
      date.set(Math.max(1, Math.min(365, Math.round(1 + ((x - CL) / Math.max(1, w - CL - CR)) * 364))));
    });

    const player = kit.player({
      speeds: [
        { id: '1', label: T.speeds.slow },
        { id: '3', label: T.speeds.normal },
        { id: '30', label: T.speeds.year },
      ],
      speed: '1',
      tick: (dt, sp) => {
        if (sp === '30') {
          st.doy = ((st.doy - 1 + dt * 30) % 365) + 1;
          date.set(Math.round(st.doy), false);
          return;
        }
        st.hour = (st.hour + dt * Number(sp)) % 24;
        hour.set(Math.round(st.hour * 4) / 4, false);
      },
    });
    const place = placeChips(kit, ['hn', 'hcm', 'p35', 'arctic', 'pole', 'eq'], 'hn', (lat) => (st.lat = lat));
    const date = kit.slider({
      label: T.date,
      min: 1,
      max: 365,
      step: 1,
      value: st.doy,
      format: (v) => {
        const { d, m } = dayMonth(jdOfDay(Math.round(v)));
        return ddmm(d, m);
      },
      onInput: (v) => (st.doy = v),
    });
    const quick = h(
      'div',
      { class: 'sgk-lab__actions' },
      ...SPECIAL.map((sp) => kit.button(T.special[sp.key], () => date.set(sp.doy))),
      kit.button(T.autumn, () => date.set(doyOf(23, 9))),
    );
    const hour = kit.slider({ label: T.hour, min: 0, max: 24, step: 0.25, value: st.hour, format: hhmm, onInput: (v) => (st.hour = v % 24) });
    const gn = kit.toggle(T.gnomon, st.gnomon, (v) => (st.gnomon = v));
    const refs = kit.toggle(T.refs, st.refs, (v) => (st.refs = v));
    kit.group(G.labs.ui.place, place.el);
    kit.group(G.labs.ui.time, date.el, quick, hour.el);
    kit.group(G.labs.ui.display, gn.el, refs.el);
    const write = kit.readouts([
      { key: 'now', label: T.ro.now },
      { key: 'rise', label: T.ro.rise },
      { key: 'set', label: T.ro.set },
      { key: 'len', label: T.ro.len },
      { key: 'dir', label: T.ro.dir },
      { key: 'noon', label: T.ro.noon },
      { key: 'shadow', label: T.ro.shadow },
    ]);

    const preset = (o: { place?: string; doy?: number; hour?: number; play?: boolean; speed?: string }) => {
      if (o.place) place.set(o.place);
      if (o.doy !== undefined) date.set(o.doy);
      if (o.hour !== undefined) hour.set(o.hour);
      player.play(!!o.play && !kit.reduced);
    };
    kit.steps(T.steps, [
      { apply: () => preset({ place: 'hn', doy: doyOf(20, 3), hour: 5.5, play: true }) },
      { apply: () => preset({ place: 'hn', doy: doyOf(21, 6), hour: 12 }) },
      { apply: () => preset({ place: 'hn', doy: doyOf(22, 12), hour: 12 }) },
      { apply: () => preset({ place: 'arctic', doy: doyOf(21, 6), hour: 0, play: true }) },
      { apply: () => preset({ place: 'hn', doy: doyOf(1, 5), hour: 12 }) },
    ]);
  },
};
