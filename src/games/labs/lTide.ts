// Bài 6 — «Thủy triều».
//
// Mô hình định tính, phóng đại: Trái Đất nhìn từ phía Bắc, Mặt Trời bên trái, nước phình ra hai chỗ theo hướng Mặt
// Trăng (và yếu hơn, theo hướng Mặt Trời). Người quan sát quay theo Trái Đất nên đi qua hai chỗ phình mỗi ngày.
// Dưới: mực nước tại chỗ người quan sát trong hai ngày, và biên độ triều trong một tháng (triều cường, triều kém).
//
// Hiệu năng: hai biểu đồ (và giờ nước lớn) chỉ tính lại khi sang ngày mới hoặc bật/tắt lực, nằm trong lớp tĩnh;
// mỗi khung hình chỉ vẽ vạch «bây giờ», lớp nước, Mặt Trăng và người quan sát.

import { cosD, norm360, sinD } from '../../astro/math';
import { fmt, G } from '../text';
import { alpha, arrow, disc, hhmm, label, line, NO_DASH, TAU, vn, type LabDef } from './core';
import { SUN_TIDE, SYNODIC, tide, tideRange } from './model';

const T = G.labs.items.tide;
const RATE = 360 / SYNODIC; // độ mỗi ngày
const SPAN = 48;
const DASH_ORBIT = [3, 5];
const DASH_ZERO = [4, 4];
const DASH_OBS = [2, 3];
/** Lề trái, phải của hai biểu đồ (px). */
const CL = 34;
const CR = 10;

export const tideLab: LabDef = {
  id: 'tide',
  lesson: 6,
  build(kit) {
    const C = kit.colors;
    // Thời gian tính bằng giờ kể từ lúc Trăng mới, 0 giờ.
    const st = { t: 24 * 2 + 6, moonOn: true, sunOn: true };
    const phaseAt = (t: number) => norm360((t / 24) * RATE);
    const obsAt = (t: number) => 180 + 15 * ((t % 24) - 12);
    const level = (t: number) => tide(obsAt(t), 180 + phaseAt(t), 180, st.moonOn, st.sunOn);
    /** Đầu cửa sổ hai ngày của biểu đồ (giờ). */
    const dayStart = () => Math.floor(st.t / 24) * 24;
    const forces = () => (st.moonOn ? 1 : 0) + (st.sunOn ? 2 : 0);

    // Giờ nước lớn trong cửa sổ hai ngày: tính lại khi đổi cửa sổ hoặc bật/tắt lực.
    let highsKey = '';
    let highs: number[] = [];
    const highWaters = () => {
      const t0 = dayStart();
      const key = `${t0}|${forces()}`;
      if (key !== highsKey) {
        highsKey = key;
        highs = [];
        for (let k = 1; k < SPAN * 12; k++) {
          const t = t0 + k / 12;
          const a = level(t - 1 / 12);
          const b = level(t);
          const c = level(t + 1 / 12);
          if (b > a && b >= c && b > 0.05) highs.push(t);
        }
      }
      return highs;
    };

    const topGeom = (w: number, hgt: number) => {
      const R = Math.min(w, hgt) * 0.2;
      return { cx: w * 0.5, cy: hgt * 0.52, R, amp: R * 0.28, oR: Math.min(w * 0.42, hgt * 0.44) };
    };
    const topBase = (g: CanvasRenderingContext2D, w: number, hgt: number) => {
      const { cx, cy, R, oR } = topGeom(w, hgt);
      label(g, T.sunlight, 8, 16, C.sun, 13, 'left');
      for (let i = -2; i <= 2; i++) arrow(g, 6, cy + i * R * 0.55, 54, cy + i * R * 0.55, alpha(C.sun, 0.7), 1.4, 6);
      g.beginPath();
      g.arc(cx, cy, oR, 0, TAU);
      g.strokeStyle = alpha(C.text, 0.2);
      g.setLineDash(DASH_ORBIT);
      g.lineWidth = 1;
      g.stroke();
      g.setLineDash(NO_DASH);
    };
    const top = kit.view(
      T.topAria,
      1.15,
      (g, w, hgt, layer) => {
        layer('base');
        const { cx, cy, R, amp, oR } = topGeom(w, hgt);
        const mAng = 180 + phaseAt(st.t);
        // Mặt Trăng.
        const mx = cx + oR * cosD(mAng);
        const my = cy - oR * sinD(mAng);
        disc(g, mx, my, 12, st.moonOn ? C.moon : alpha(C.moon, 0.25));
        label(g, T.moon, mx, my - 22, st.moonOn ? C.text : C.subtle, 13, 'center', true);
        // Lớp nước (phóng đại).
        g.beginPath();
        for (let a = 0; a <= 360; a += 3) {
          const r = R + amp * 0.2 + (amp * tide(a, mAng, 180, st.moonOn, st.sunOn)) / (1 + SUN_TIDE);
          const x = cx + r * cosD(a);
          const y = cy - r * sinD(a);
          if (a) g.lineTo(x, y);
          else g.moveTo(x, y);
        }
        g.closePath();
        g.fillStyle = alpha(C.ocean, 0.75);
        g.fill();
        g.strokeStyle = C.ocean;
        g.lineWidth = 1.5;
        g.stroke();
        // Trái Đất, nửa đêm bên phải.
        disc(g, cx, cy, R, C.land);
        g.beginPath();
        g.arc(cx, cy, R, -Math.PI / 2, Math.PI / 2);
        g.closePath();
        g.fillStyle = alpha(C.bg, 0.45);
        g.fill();
        label(g, G.labs.ui.northPole, cx, cy, C.text, 12);
        // Người quan sát.
        const ob = obsAt(st.t);
        const rr = R + amp * 0.2 + (amp * level(st.t)) / (1 + SUN_TIDE);
        const ox = cx + rr * cosD(ob);
        const oy = cy - rr * sinD(ob);
        line(g, cx, cy, ox, oy, alpha(C.accentHi, 0.6), 1, DASH_OBS);
        disc(g, ox, oy, 5.5, C.accentHi);
        label(g, T.you, cx + (R + amp + 22) * cosD(ob), cy - (R + amp + 22) * sinD(ob), C.accentHi, 13, 'center', true);
        top.setLabel(fmt(T.aria, { t: hhmm(st.t % 24), day: Math.floor(st.t / 24) + 1 }));
      },
      'main',
      { base: { key: () => 0, draw: topBase } },
    );

    // Mực nước hai ngày.
    const DX = (t: number, t0: number, w: number) => CL + ((t - t0) / SPAN) * (w - CL - CR);
    const DY = (v: number, hgt: number) => hgt / 2 - (v / (1 + SUN_TIDE)) * (hgt / 2 - 20);
    const dayChart = (g: CanvasRenderingContext2D, w: number, hgt: number) => {
      const t0 = dayStart();
      label(g, T.dayTitle, CL, 12, C.muted, 13, 'left', true);
      line(g, CL, DY(0, hgt), w - CR, DY(0, hgt), alpha(C.text, 0.25), 1, DASH_ZERO);
      for (let k = 0; k <= SPAN; k += 6) {
        line(g, DX(t0 + k, t0, w), hgt - 18, DX(t0 + k, t0, w), hgt - 14, C.subtle);
        label(g, hhmm((t0 + k) % 24), DX(t0 + k, t0, w), hgt - 6, C.subtle, 12, k === SPAN ? 'right' : 'center');
      }
      const curve = () => {
        g.beginPath();
        for (let k = 0; k <= SPAN * 4; k++) {
          const t = t0 + k / 4;
          if (k) g.lineTo(DX(t, t0, w), DY(level(t), hgt));
          else g.moveTo(DX(t, t0, w), DY(level(t), hgt));
        }
      };
      curve();
      g.lineTo(DX(t0 + SPAN, t0, w), hgt);
      g.lineTo(DX(t0, t0, w), hgt);
      g.closePath();
      g.fillStyle = alpha(C.ocean, 0.3);
      g.fill();
      curve();
      g.strokeStyle = C.ocean;
      g.lineWidth = 2;
      g.stroke();
      // Nước lớn.
      for (const t of highWaters()) {
        disc(g, DX(t, t0, w), DY(level(t), hgt), 3.5, C.text);
        label(g, hhmm(t % 24), DX(t, t0, w), DY(level(t), hgt) - 12, C.text, 12);
      }
    };
    kit.view(
      T.dayAria,
      3,
      (g, w, hgt, layer) => {
        layer('curve');
        const t0 = dayStart();
        const x = DX(st.t, t0, w);
        line(g, x, 18, x, hgt - 18, C.accentHi, 1.5);
        disc(g, x, DY(level(st.t), hgt), 5, C.accentHi);
        const hs = highWaters();
        let next: number | undefined;
        for (const t of hs)
          if (t > st.t) {
            next = t;
            break;
          }
        const rising = level(st.t + 0.1) > level(st.t);
        write('level', rising ? T.rising : T.falling);
        write('next', next !== undefined ? hhmm(next % 24) : '—');
        if (hs.length > 1) write('gap', fmt(T.gap, { h: Math.floor(hs[1] - hs[0]), m: String(Math.round(((hs[1] - hs[0]) % 1) * 60)).padStart(2, '0') }));
      },
      'chart',
      { curve: { key: () => `${dayStart()}|${forces()}`, draw: dayChart } },
    );

    // Biên độ triều trong một tháng.
    const MX = (d: number, w: number) => CL + (d / SYNODIC) * (w - CL - CR);
    const MY = (v: number, hgt: number) => hgt - 22 - (v / (1 + SUN_TIDE)) * (hgt - 44);
    const range = (phase: number) => (st.moonOn && st.sunOn ? tideRange(phase) : st.moonOn ? 1 : st.sunOn ? SUN_TIDE : 0);
    const monthChart = (g: CanvasRenderingContext2D, w: number, hgt: number) => {
      label(g, T.monthTitle, CL, 12, C.muted, 13, 'left', true);
      g.beginPath();
      for (let d = 0; d <= SYNODIC; d += 0.25) {
        const v = range(d * RATE);
        if (d) g.lineTo(MX(d, w), MY(v, hgt));
        else g.moveTo(MX(d, w), MY(v, hgt));
      }
      g.strokeStyle = C.ocean;
      g.lineWidth = 2;
      g.stroke();
      const marks: [number, string][] = [
        [0, T.marks.newMoon],
        [SYNODIC / 4, T.marks.first],
        [SYNODIC / 2, T.marks.full],
        [(3 * SYNODIC) / 4, T.marks.last],
      ];
      for (const [d, n] of marks) {
        line(g, MX(d, w), 20, MX(d, w), hgt - 20, alpha(C.text, 0.12), 1);
        label(g, n, MX(d, w) + 2, hgt - 8, C.subtle, 12, 'left');
      }
    };
    kit.view(
      T.monthAria,
      3,
      (g, w, hgt, layer) => {
        layer('curve');
        const d = (st.t / 24) % SYNODIC;
        const v = range(phaseAt(st.t));
        disc(g, MX(d, w), MY(v, hgt), 5, C.accentHi);
        const kind = !st.moonOn || !st.sunOn ? T.kinds.single : v > 1.3 ? T.kinds.spring : v < 0.7 ? T.kinds.neap : T.kinds.mid;
        write('kind', kind);
        write('age', fmt(T.lunarDay, { n: Math.min(30, Math.floor(d) + 1) }));
        write('range', `${vn((v / (1 + SUN_TIDE)) * 100)}%`);
      },
      'month',
      { curve: { key: forces, draw: monthChart } },
    );

    const player = kit.player({
      speeds: [
        { id: '2', label: T.speeds.slow },
        { id: '6', label: T.speeds.normal },
        { id: '24', label: T.speeds.fast },
      ],
      speed: '2',
      tick: (dt, sp) => {
        st.t = (st.t + dt * Number(sp)) % (SYNODIC * 24);
        age.set(Math.round(st.t * 4) / 4 / 24, false);
      },
    });
    const age = kit.slider({
      label: T.age,
      min: 0,
      max: SYNODIC,
      step: 1 / 96,
      value: st.t / 24,
      format: (v) => `${fmt(T.lunarDay, { n: Math.min(30, Math.floor(v) + 1) })} · ${hhmm((v * 24) % 24)}`,
      onInput: (v) => (st.t = v * 24),
    });
    const moonT = kit.toggle(T.moonOn, st.moonOn, (v) => (st.moonOn = v));
    const sunT = kit.toggle(T.sunOn, st.sunOn, (v) => (st.sunOn = v));
    kit.group(G.labs.ui.time, age.el);
    kit.group(T.forces, moonT.el, sunT.el);
    const write = kit.readouts([
      { key: 'age', label: T.ro.age },
      { key: 'kind', label: T.ro.kind },
      { key: 'level', label: T.ro.level },
      { key: 'next', label: T.ro.next },
      { key: 'gap', label: T.ro.gap },
      { key: 'range', label: T.ro.range },
    ]);
    const preset = (dayNum: number, hour: number, o: { moon?: boolean; sun?: boolean; play?: boolean; speed?: string } = {}) => {
      moonT.set(o.moon ?? true);
      sunT.set(o.sun ?? true);
      age.set(dayNum + hour / 24);
      player.play(!!o.play && !kit.reduced);
    };
    kit.steps(T.steps, [
      { apply: () => preset(2, 0, { play: true }) },
      { apply: () => preset(2, 6, { moon: false }) },
      { apply: () => preset(0, 12) },
      { apply: () => preset(7.4, 12) },
      { apply: () => preset(14.8, 0, { play: true }) },
    ]);
  },
};
