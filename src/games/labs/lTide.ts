// Bài 6 — «Thủy triều».
//
// Mô hình định tính, phóng đại: Trái Đất nhìn từ phía Bắc, Mặt Trời bên trái, nước phình ra hai chỗ theo hướng Mặt
// Trăng (và yếu hơn, theo hướng Mặt Trời). Người quan sát quay theo Trái Đất nên đi qua hai chỗ phình mỗi ngày.
// Dưới: mực nước tại chỗ người quan sát trong hai ngày, và biên độ triều trong một tháng (triều cường, triều kém).

import { cosD, norm360, sinD } from '../../astro/math';
import { fmt, G } from '../text';
import { alpha, arrow, disc, hhmm, label, line, vn, type LabDef } from './core';
import { SUN_TIDE, SYNODIC, tide, tideRange } from './model';

const T = G.labs.items.tide;
const RATE = 360 / SYNODIC; // độ mỗi ngày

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

    const top = kit.view(T.topAria, 1.15, (g, w, hgt) => {
      const cx = w * 0.5;
      const cy = hgt * 0.52;
      const R = Math.min(w, hgt) * 0.2;
      const amp = R * 0.28;
      const ph = phaseAt(st.t);
      const mAng = 180 + ph;
      label(g, T.sunlight, 8, 16, C.sun, 13, 'left');
      for (let i = -2; i <= 2; i++) arrow(g, 6, cy + i * R * 0.55, 54, cy + i * R * 0.55, alpha(C.sun, 0.7), 1.4, 6);
      // Quỹ đạo và Mặt Trăng.
      const oR = Math.min(w * 0.42, hgt * 0.44);
      g.beginPath();
      g.arc(cx, cy, oR, 0, Math.PI * 2);
      g.strokeStyle = alpha(C.text, 0.2);
      g.setLineDash([3, 5]);
      g.lineWidth = 1;
      g.stroke();
      g.setLineDash([]);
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
        a ? g.lineTo(x, y) : g.moveTo(x, y);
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
      const ox = cx + (R + amp * 0.2 + (amp * level(st.t)) / (1 + SUN_TIDE)) * cosD(ob);
      const oy = cy - (R + amp * 0.2 + (amp * level(st.t)) / (1 + SUN_TIDE)) * sinD(ob);
      line(g, cx, cy, ox, oy, alpha(C.accentHi, 0.6), 1, [2, 3]);
      disc(g, ox, oy, 5.5, C.accentHi);
      label(g, T.you, cx + (R + amp + 22) * cosD(ob), cy - (R + amp + 22) * sinD(ob), C.accentHi, 13, 'center', true);
      top.setLabel(fmt(T.aria, { t: hhmm(st.t % 24), day: Math.floor(st.t / 24) + 1 }));
    }, 'main');

    kit.view(T.dayAria, 3, (g, w, hgt) => {
      const L = 34;
      const Rm = 10;
      const span = 48;
      const t0 = Math.floor(st.t / 24) * 24;
      const X = (t: number) => L + ((t - t0) / span) * (w - L - Rm);
      const Y = (v: number) => hgt / 2 - (v / (1 + SUN_TIDE)) * (hgt / 2 - 20);
      label(g, T.dayTitle, L, 12, C.muted, 13, 'left', true);
      line(g, L, Y(0), w - Rm, Y(0), alpha(C.text, 0.25), 1, [4, 4]);
      for (let k = 0; k <= span; k += 6) {
        line(g, X(t0 + k), hgt - 18, X(t0 + k), hgt - 14, C.subtle);
        label(g, hhmm((t0 + k) % 24), X(t0 + k), hgt - 6, C.subtle, 12, k === span ? 'right' : 'center');
      }
      g.beginPath();
      for (let k = 0; k <= span * 4; k++) {
        const t = t0 + k / 4;
        k ? g.lineTo(X(t), Y(level(t))) : g.moveTo(X(t), Y(level(t)));
      }
      g.lineTo(X(t0 + span), hgt);
      g.lineTo(X(t0), hgt);
      g.closePath();
      g.fillStyle = alpha(C.ocean, 0.3);
      g.fill();
      g.beginPath();
      for (let k = 0; k <= span * 4; k++) {
        const t = t0 + k / 4;
        k ? g.lineTo(X(t), Y(level(t))) : g.moveTo(X(t), Y(level(t)));
      }
      g.strokeStyle = C.ocean;
      g.lineWidth = 2;
      g.stroke();
      // Nước lớn.
      const highs: number[] = [];
      for (let k = 1; k < span * 12; k++) {
        const t = t0 + k / 12;
        const a = level(t - 1 / 12);
        const b = level(t);
        const c = level(t + 1 / 12);
        if (b > a && b >= c && b > 0.05) highs.push(t);
      }
      for (const t of highs) {
        disc(g, X(t), Y(level(t)), 3.5, C.text);
        label(g, hhmm(t % 24), X(t), Y(level(t)) - 12, C.text, 12);
      }
      line(g, X(st.t), 18, X(st.t), hgt - 18, C.accentHi, 1.5);
      disc(g, X(st.t), Y(level(st.t)), 5, C.accentHi);
      const next = highs.find((t) => t > st.t);
      const rising = level(st.t + 0.1) > level(st.t);
      write('level', rising ? T.rising : T.falling);
      write('next', next !== undefined ? hhmm(next % 24) : '—');
      if (highs.length > 1) write('gap', fmt(T.gap, { h: Math.floor(highs[1] - highs[0]), m: String(Math.round(((highs[1] - highs[0]) % 1) * 60)).padStart(2, '0') }));
    }, 'chart');

    kit.view(T.monthAria, 3, (g, w, hgt) => {
      const L = 34;
      const Rm = 10;
      const X = (d: number) => L + (d / SYNODIC) * (w - L - Rm);
      const Y = (v: number) => hgt - 22 - (v / (1 + SUN_TIDE)) * (hgt - 44);
      label(g, T.monthTitle, L, 12, C.muted, 13, 'left', true);
      g.beginPath();
      for (let d = 0; d <= SYNODIC; d += 0.25) {
        const v = st.moonOn && st.sunOn ? tideRange(d * RATE) : st.moonOn ? 1 : st.sunOn ? SUN_TIDE : 0;
        d ? g.lineTo(X(d), Y(v)) : g.moveTo(X(d), Y(v));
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
        line(g, X(d), 20, X(d), hgt - 20, alpha(C.text, 0.12), 1);
        label(g, n, X(d) + 2, hgt - 8, C.subtle, 12, 'left');
      }
      const d = (st.t / 24) % SYNODIC;
      const v = st.moonOn && st.sunOn ? tideRange(phaseAt(st.t)) : st.moonOn ? 1 : st.sunOn ? SUN_TIDE : 0;
      disc(g, X(d), Y(v), 5, C.accentHi);
      const kind = !st.moonOn || !st.sunOn ? T.kinds.single : v > 1.3 ? T.kinds.spring : v < 0.7 ? T.kinds.neap : T.kinds.mid;
      write('kind', kind);
      write('age', fmt(T.lunarDay, { n: Math.min(30, Math.floor(d) + 1) }));
      write('range', `${vn((v / (1 + SUN_TIDE)) * 100)}%`);
    }, 'month');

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
