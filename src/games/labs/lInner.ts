// Bài 5 · Mục IV — «Kim tinh, Thủy tinh: Sao Hôm và Sao Mai».
//
// Vị trí thật 2026–2027 (phần tử quỹ đạo JPL). Trái: Hệ Mặt Trời trong khung quay theo Trái Đất (Trái Đất đứng yên
// ở dưới, nhìn lên Mặt Trời; bên trái là phía Đông của Mặt Trời trên bầu trời). Phải: bầu trời Hà Nội lúc chập tối
// và lúc rạng sáng (Mặt Trời ở −6°). Dưới: góc ly giác ε trong hai năm.

import { asinD, cosD, sinD } from '../../astro/math';
import { h } from '../../ui/dom';
import { fmt, G } from '../text';
import { alpha, ddmm, disc, label, line, mix, vn, type LabDef } from './core';
import { dayMonth, geo, jdOf, nextGreatestElongation, twilightView } from './model';
import { PLACES } from './places';

const T = G.labs.items.inner;
const START = jdOf(2026, 1, 1);
const DAYS = 730;
type Inner = 'venus' | 'mercury';
const IDS: Inner[] = ['venus', 'mercury'];

export const innerLab: LabDef = {
  id: 'inner',
  lesson: 5,
  game: 'venus',
  build(kit) {
    const C = kit.colors;
    const col = { venus: C.venus, mercury: C.mercury };
    const name = { venus: T.venus, mercury: T.mercury };
    const st = { day: 0, focus: 'venus' as Inner };
    const el: Record<Inner, Float32Array> = { venus: new Float32Array(DAYS), mercury: new Float32Array(DAYS) };
    const far: Record<Inner, Uint8Array> = { venus: new Uint8Array(DAYS), mercury: new Uint8Array(DAYS) };
    for (const id of IDS)
      for (let d = 0; d < DAYS; d++) {
        const q = geo(id, START + d);
        el[id][d] = q.elong;
        far[id][d] = q.dist > Math.hypot(q.ex, q.ey) ? 1 : 0;
      }
    const jd = () => START + st.day;
    const where = (e: number) => (Math.abs(e) < 10 ? T.glare : e > 0 ? T.evening : T.morning);

    const top = kit.view(T.orbitAria, 1, (g, w, hgt) => {
      const now = jd();
      const vq = geo('venus', now);
      const rE = Math.hypot(vq.ex, vq.ey);
      const sc = Math.min(w, hgt) * 0.4;
      const cx = w / 2;
      const sy = hgt * 0.42;
      const rot = -90 - (Math.atan2(vq.ey, vq.ex) * 180) / Math.PI;
      const P = (x: number, y: number) => ({ x: cx + sc * (x * cosD(rot) - y * sinD(rot)), y: sy - sc * (x * sinD(rot) + y * cosD(rot)) });
      const earth = P(vq.ex, vq.ey);
      label(g, T.evSide, 10, 16, C.text, 13, 'left', true);
      label(g, T.mornSide, w - 10, 34, C.text, 13, 'right', true);
      for (const id of IDS) {
        const q = id === 'venus' ? vq : geo(id, now);
        const r = Math.hypot(q.px, q.py);
        g.beginPath();
        g.arc(cx, sy, r * sc, 0, Math.PI * 2);
        g.strokeStyle = alpha(col[id], st.focus === id ? 0.5 : 0.22);
        g.lineWidth = 1;
        g.stroke();
        if (st.focus === id) {
          // Hai tiếp tuyến: giới hạn góc ε.
          const a = asinD(r / rE);
          const L = Math.hypot(earth.x - cx, earth.y - sy) * Math.cos((a * Math.PI) / 180) * 1.25;
          for (const s of [-1, 1]) {
            const ang = -Math.PI / 2 + (s * a * Math.PI) / 180;
            line(g, earth.x, earth.y, earth.x + L * Math.cos(ang), earth.y + L * Math.sin(ang), alpha(col[id], 0.45), 1, [5, 5]);
          }
        }
      }
      line(g, 0, earth.y, w, earth.y, alpha(C.horizon, 0.2), 1, [2, 6]);
      line(g, earth.x, earth.y, cx, sy, alpha(C.sun, 0.6), 1.2);
      const glow = g.createRadialGradient(cx, sy, 0, cx, sy, 30);
      glow.addColorStop(0, alpha(C.sun, 0.6));
      glow.addColorStop(1, alpha(C.sun, 0));
      disc(g, cx, sy, 30, glow);
      disc(g, cx, sy, 12, C.sun);
      for (const id of IDS) {
        const q = id === 'venus' ? vq : geo(id, now);
        const p = P(q.px, q.py);
        if (st.focus === id) line(g, earth.x, earth.y, p.x, p.y, alpha(col[id], 0.85), 1.5);
        disc(g, p.x, p.y, id === 'venus' ? 7 : 5, col[id]);
        label(g, name[id], p.x, p.y - 15, col[id], 13, 'center', true);
      }
      // Cung góc ε.
      const fq = geo(st.focus, now);
      const fp = P(fq.px, fq.py);
      const a0 = -Math.PI / 2;
      const a1 = Math.atan2(fp.y - earth.y, fp.x - earth.x);
      g.beginPath();
      g.arc(earth.x, earth.y, 42, Math.min(a0, a1), Math.max(a0, a1));
      g.strokeStyle = C.accentHi;
      g.lineWidth = 2;
      g.stroke();
      label(g, fmt(T.eps, { a: vn(Math.abs(fq.elong)) }), earth.x + (fq.elong > 0 ? -50 : 50), earth.y - 50, C.accentHi, 14, 'center', true);
      disc(g, earth.x, earth.y, 8, C.earth);
      label(g, T.earth, earth.x, earth.y + 18, C.text, 13);
      const { d, m, y } = dayMonth(now);
      top.setLabel(fmt(T.aria, { date: `${ddmm(d, m)}/${y}`, v: vn(Math.abs(vq.elong)), m: vn(Math.abs(geo('mercury', now).elong)) }));
      write('date', `${ddmm(d, m)}/${y}`);
      for (const id of IDS) {
        const e = id === 'venus' ? vq.elong : geo(id, now).elong;
        write(`${id}E`, `${vn(Math.abs(e))}° ${e >= 0 ? G.labs.ui.eastShort : G.labs.ui.westShort}`);
        write(`${id}W`, where(e));
      }
    }, 'main');

    // Bầu trời Hà Nội: chiều tối (hướng Tây) và rạng sáng (hướng Đông).
    kit.view(T.skyAria, 2.2, (g, w, hgt) => {
      const jd0 = Math.floor(jd() - 0.5) + 0.5;
      const half = w / 2 - 4;
      const gy = hgt - 26;
      for (const evening of [true, false]) {
        const x0 = evening ? 0 : w / 2 + 4;
        const azL = evening ? 225 : 45;
        const X = (az: number) => x0 + ((az - azL) / 90) * half;
        const Y = (alt: number) => gy - (alt / 50) * (gy - 26);
        const grad = g.createLinearGradient(0, 0, 0, gy);
        grad.addColorStop(0, C.zenithNight);
        grad.addColorStop(1, mix(C.horizonNight, C.horizonDusk, 0.85));
        g.fillStyle = grad;
        g.fillRect(x0, 0, half, gy);
        g.fillStyle = C.ground;
        g.fillRect(x0, gy, half, hgt - gy);
        line(g, x0, gy, x0 + half, gy, C.horizon, 2);
        for (const alt of [10, 20, 30, 40]) {
          line(g, x0, Y(alt), x0 + half, Y(alt), alpha(C.text, 0.08), 1);
          label(g, `${alt}°`, x0 + 4, Y(alt), C.subtle, 12, 'left');
        }
        const dirs: [number, string][] = evening
          ? [
              [225, G.labs.dirs.sw],
              [270, G.labs.dirs.w],
              [315, G.labs.dirs.nw],
            ]
          : [
              [45, G.labs.dirs.ne],
              [90, G.labs.dirs.e],
              [135, G.labs.dirs.se],
            ];
        // Hướng ở hai mép canh vào trong để không bị cắt hay đè sang khung bên cạnh.
        dirs.forEach(([az, n], i) => label(g, n, X(az) + (i === 0 ? 4 : i === 2 ? -4 : 0), gy + 13, C.dir, 13, i === 0 ? 'left' : i === 2 ? 'right' : 'center', true));
        label(g, evening ? T.dusk : T.dawn, x0 + half / 2, 13, C.text, 13, 'center', true);
        let sunAz = 0;
        for (const id of IDS) {
          const v = twilightView(id, jd0, PLACES.hn.lat, PLACES.hn.lon, evening);
          sunAz = v.sun.az;
          if (v.planet.alt > 0 && v.planet.az > azL - 5 && v.planet.az < azL + 95) {
            const px = X(v.planet.az);
            const py = Y(Math.min(48, v.planet.alt));
            disc(g, px, py, id === 'venus' ? 6 : 4, col[id]);
            label(g, `${name[id]} ${vn(v.planet.alt)}°`, px, py - 14, col[id], 12, 'center', true);
          } else if (id === st.focus) label(g, fmt(T.notVisible, { name: name[id] }), x0 + half / 2, 31, C.muted, 12);
        }
        // Ánh sáng còn lại của Mặt Trời dưới chân trời.
        const sx = X(sunAz);
        const glow = g.createRadialGradient(sx, gy, 0, sx, gy, 60);
        glow.addColorStop(0, alpha(C.sun, 0.45));
        glow.addColorStop(1, alpha(C.sun, 0));
        g.save();
        g.beginPath();
        g.rect(x0, 0, half, gy);
        g.clip();
        disc(g, sx, gy, 60, glow);
        g.restore();
      }
    }, 'sky');

    const chart = kit.view(T.chartAria, 3.2, (g, w, hgt) => {
      const L = 40;
      const Rm = 10;
      const X = (d: number) => L + (d / (DAYS - 1)) * (w - L - Rm);
      const Y = (e: number) => hgt / 2 - (e / 50) * (hgt / 2 - 14);
      for (const e of [-45, -25, 0, 25, 45]) {
        line(g, L, Y(e), w - Rm, Y(e), alpha(C.text, e ? 0.08 : 0.3), 1);
        label(g, `${e > 0 ? '+' : ''}${e}°`, L - 6, Y(e), C.subtle, 12, 'right');
      }
      label(g, T.chartEast, L + 6, 12, C.muted, 12, 'left');
      label(g, T.chartWest, L + 6, hgt - 10, C.muted, 12, 'left');
      for (const [y, m] of [
        [2026, 1],
        [2026, 7],
        [2027, 1],
        [2027, 7],
      ]) {
        const d = jdOf(y, m, 1) - START;
        line(g, X(d), Y(50), X(d), Y(-50), alpha(C.text, 0.08), 1);
        label(g, `${m}/${y}`, X(d) + 4, hgt / 2 + 10, C.subtle, 12, 'left');
      }
      for (const id of [...IDS].reverse()) {
        g.beginPath();
        for (let d = 0; d < DAYS; d++) (d ? g.lineTo(X(d), Y(el[id][d])) : g.moveTo(X(d), Y(el[id][d])));
        g.strokeStyle = alpha(col[id], st.focus === id ? 1 : 0.45);
        g.lineWidth = st.focus === id ? 2 : 1.2;
        g.stroke();
      }
      line(g, X(st.day), 0, X(st.day), hgt, alpha(C.accentHi, 0.7), 1.5);
      disc(g, X(st.day), Y(el[st.focus][Math.round(st.day)]), 4.5, C.accentHi);
    }, 'chart');
    chart.onDrag((x) => {
      const w = chart.canvas.clientWidth;
      date.set(Math.max(0, Math.min(DAYS - 1, Math.round(((x - 40) / Math.max(1, w - 50)) * (DAYS - 1)))));
    });

    const player = kit.player({
      speeds: [
        { id: '5', label: T.speeds.slow },
        { id: '15', label: T.speeds.normal },
        { id: '40', label: T.speeds.fast },
      ],
      speed: '15',
      tick: (dt, sp) => {
        st.day = (st.day + dt * Number(sp)) % (DAYS - 1);
        date.set(Math.floor(st.day), false);
      },
    });
    const date = kit.slider({
      label: T.date,
      min: 0,
      max: DAYS - 1,
      step: 1,
      value: 0,
      format: (v) => {
        const { d, m, y } = dayMonth(START + v);
        return `${ddmm(d, m)}/${y}`;
      },
      onInput: (v) => (st.day = v),
    });
    const focus = kit.chips<Inner>(T.planet, IDS.map((id) => ({ id, label: name[id] })), 'venus', (id) => (st.focus = id));
    const jump = (side: 1 | -1) => {
      const e = nextGreatestElongation(st.focus, jd() + 1, side);
      if (e.jd - START < DAYS) date.set(Math.round(e.jd - START));
      else date.set(Math.round(nextGreatestElongation(st.focus, START, side).jd - START));
    };
    const behind = () => {
      const a = el[st.focus];
      for (let k = 1; k < DAYS; k++) {
        const d = (Math.round(st.day) + k) % (DAYS - 1);
        if (d < 1 || d >= DAYS - 1) continue;
        if (far[st.focus][d] && Math.abs(a[d]) <= Math.abs(a[d - 1]) && Math.abs(a[d]) <= Math.abs(a[d + 1])) {
          date.set(d);
          return;
        }
      }
    };
    const actions = h(
      'div',
      { class: 'sgk-lab__actions' },
      kit.button(T.toEast, () => jump(1)),
      kit.button(T.toWest, () => jump(-1)),
      kit.button(T.toBehind, behind),
    );
    kit.group(G.labs.ui.time, date.el);
    kit.group(T.planet, focus.el, actions);
    const write = kit.readouts([
      { key: 'date', label: T.ro.date },
      { key: 'venusE', label: T.ro.venusE },
      { key: 'venusW', label: T.ro.venusW },
      { key: 'mercuryE', label: T.ro.mercuryE },
      { key: 'mercuryW', label: T.ro.mercuryW },
    ]);

    const set = (o: { focus: Inner; play?: boolean; act?: () => void; day?: number }) => {
      focus.set(o.focus);
      if (o.day !== undefined) date.set(o.day);
      o.act?.();
      player.play(!!o.play && !kit.reduced);
    };
    kit.steps(T.steps, [
      { apply: () => set({ focus: 'venus', day: 0, play: true }) },
      { apply: () => set({ focus: 'venus', day: 0, act: () => jump(1) }) },
      { apply: () => set({ focus: 'venus', day: 0, act: () => jump(-1) }) },
      { apply: () => set({ focus: 'venus', day: 0, act: behind }) },
      { apply: () => set({ focus: 'mercury', day: 0, act: () => jump(1) }) },
    ]);
  },
};
