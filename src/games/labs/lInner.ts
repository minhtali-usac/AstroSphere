// Bài 5 · Mục IV — «Kim tinh, Thủy tinh: Sao Hôm và Sao Mai».
//
// Vị trí thật 2026–2027 (phần tử quỹ đạo JPL). Trái: Hệ Mặt Trời trong khung quay theo Trái Đất (Trái Đất đứng yên
// ở dưới, nhìn lên Mặt Trời; bên trái là phía Đông của Mặt Trời trên bầu trời). Phải: bầu trời Hà Nội lúc chập tối
// và lúc rạng sáng (Mặt Trời ở −6°). Dưới: góc ly giác ε trong hai năm.
//
// Hiệu năng: mỗi khung hình tính vị trí mỗi hành tinh một lần; bầu trời lúc chập tối / rạng sáng chỉ tính lại khi
// sang ngày mới; khung trời, lưới và hai đường cong ly giác nằm trong lớp tĩnh.

import { asinD, cosD, norm180, sinD } from '../../astro/math';
import { h } from '../../ui/dom';
import { fmt, G } from '../text';
import { alpha, ddmm, disc, label, line, mix, vn, type LabDef } from './core';
import { dayMonth, geo, jdOf, nextGreatestElongation, twilightView, type Geo } from './model';
import { PLACES } from './places';

const T = G.labs.items.inner;
const START = jdOf(2026, 1, 1);
const DAYS = 730;
type Inner = 'venus' | 'mercury';
const IDS: Inner[] = ['venus', 'mercury'];
const DASH_TANGENT = [5, 5];
const DASH_HORIZON = [2, 6];
/** Lề trái, phải của biểu đồ ly giác (px). */
const CL = 40;
const CR = 10;

type Twilight = ReturnType<typeof twilightView>;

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

    const top = kit.view(
      T.orbitAria,
      1,
      (g, w, hgt) => {
        const now = jd();
        const qs: Record<Inner, Geo> = { venus: geo('venus', now), mercury: geo('mercury', now) };
        const vq = qs.venus;
        const rE = Math.hypot(vq.ex, vq.ey);
        const sc = Math.min(w, hgt) * 0.4;
        const cx = w / 2;
        const sy = hgt * 0.42;
        const rot = -90 - (Math.atan2(vq.ey, vq.ex) * 180) / Math.PI;
        const cr = cosD(rot);
        const sr = sinD(rot);
        const P = (x: number, y: number) => ({ x: cx + sc * (x * cr - y * sr), y: sy - sc * (x * sr + y * cr) });
        const earth = P(vq.ex, vq.ey);
        label(g, T.evSide, 10, 16, C.text, 13, 'left', true);
        label(g, T.mornSide, w - 10, 34, C.text, 13, 'right', true);
        for (const id of IDS) {
          const q = qs[id];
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
            for (let s = -1; s <= 1; s += 2) {
              const ang = -Math.PI / 2 + (s * a * Math.PI) / 180;
              line(g, earth.x, earth.y, earth.x + L * Math.cos(ang), earth.y + L * Math.sin(ang), alpha(col[id], 0.45), 1, DASH_TANGENT);
            }
          }
        }
        line(g, 0, earth.y, w, earth.y, alpha(C.horizon, 0.2), 1, DASH_HORIZON);
        line(g, earth.x, earth.y, cx, sy, alpha(C.sun, 0.6), 1.2);
        const glow = g.createRadialGradient(cx, sy, 0, cx, sy, 30);
        glow.addColorStop(0, alpha(C.sun, 0.6));
        glow.addColorStop(1, alpha(C.sun, 0));
        disc(g, cx, sy, 30, glow);
        disc(g, cx, sy, 12, C.sun);
        for (const id of IDS) {
          const p = P(qs[id].px, qs[id].py);
          if (st.focus === id) line(g, earth.x, earth.y, p.x, p.y, alpha(col[id], 0.85), 1.5);
          disc(g, p.x, p.y, id === 'venus' ? 7 : 5, col[id]);
          label(g, name[id], p.x, p.y - 15, col[id], 13, 'center', true);
        }
        // Cung góc ε.
        const fq = qs[st.focus];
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
        top.setLabel(fmt(T.aria, { date: `${ddmm(d, m)}/${y}`, v: vn(Math.abs(vq.elong)), m: vn(Math.abs(qs.mercury.elong)) }));
        write('date', `${ddmm(d, m)}/${y}`);
        for (const id of IDS) {
          const e = qs[id].elong;
          write(`${id}E`, `${vn(Math.abs(e))}° ${e >= 0 ? G.labs.ui.eastShort : G.labs.ui.westShort}`);
          write(`${id}W`, where(e));
        }
      },
      'main',
    );

    // Bầu trời Hà Nội: chiều tối (hướng Tây) và rạng sáng (hướng Đông). Tính một lần mỗi ngày cho hôm nay (twA) và
    // ngày mai (twB), rồi nội suy theo phần lẻ của ngày: hành tinh trôi đều thay vì nhảy từng ngày khi đang chạy.
    type TwSet = Record<'eve' | 'morn', Record<Inner, Twilight | null>>;
    let twDay = NaN;
    let twA: TwSet = { eve: { venus: null, mercury: null }, morn: { venus: null, mercury: null } };
    let twB: TwSet = { eve: { venus: null, mercury: null }, morn: { venus: null, mercury: null } };
    const fillTw = (t: TwSet, jd0: number) => {
      for (const id of IDS) {
        t.eve[id] = twilightView(id, jd0, PLACES.hn.lat, PLACES.hn.lon, true);
        t.morn[id] = twilightView(id, jd0, PLACES.hn.lat, PLACES.hn.lon, false);
      }
    };
    const twilight = (jd0: number) => {
      if (jd0 !== twDay) {
        if (jd0 === twDay + 1) [twA, twB] = [twB, twA];
        else fillTw(twA, jd0);
        fillTw(twB, jd0 + 1);
        twDay = jd0;
      }
    };
    const lerp = (a: number, b: number, f: number) => a + (b - a) * f;
    const lerpAz = (a: number, b: number, f: number) => a + norm180(b - a) * f;
    const panel = (w: number, hgt: number, evening: boolean) => {
      const half = w / 2 - 4;
      const gy = hgt - 26;
      const x0 = evening ? 0 : w / 2 + 4;
      const azL = evening ? 225 : 45;
      return { half, gy, x0, azL, X: (az: number) => x0 + ((az - azL) / 90) * half, Y: (alt: number) => gy - (alt / 50) * (gy - 26) };
    };
    const skyFrame = (g: CanvasRenderingContext2D, w: number, hgt: number) => {
      for (const evening of [true, false]) {
        const { half, gy, x0, X, Y } = panel(w, hgt, evening);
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
      }
    };
    kit.view(
      T.skyAria,
      2.2,
      (g, w, hgt, layer) => {
        layer('frame');
        const jd0 = Math.floor(jd() - 0.5) + 0.5;
        const f = jd() - jd0;
        twilight(jd0);
        for (let k = 0; k < 2; k++) {
          const evening = k === 0;
          const { half, gy, x0, azL, X, Y } = panel(w, hgt, evening);
          const va = evening ? twA.eve : twA.morn;
          const vb = evening ? twB.eve : twB.morn;
          let sunAz = 0;
          for (const id of IDS) {
            const a = va[id]!;
            const b = vb[id]!;
            sunAz = lerpAz(a.sun.az, b.sun.az, f);
            const alt = lerp(a.planet.alt, b.planet.alt, f);
            const az = lerpAz(a.planet.az, b.planet.az, f);
            if (alt > 0 && az > azL - 5 && az < azL + 95) {
              const px = X(az);
              const py = Y(Math.min(48, alt));
              disc(g, px, py, id === 'venus' ? 6 : 4, col[id]);
              label(g, `${name[id]} ${vn(alt)}°`, px, py - 14, col[id], 12, 'center', true);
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
      },
      'sky',
      { frame: { key: () => 0, draw: skyFrame } },
    );

    // Biểu đồ ly giác: lưới và hai đường cong (đổi theo hành tinh đang xem) trong lớp tĩnh.
    const X = (d: number, w: number) => CL + (d / (DAYS - 1)) * (w - CL - CR);
    const Y = (e: number, hgt: number) => hgt / 2 - (e / 50) * (hgt / 2 - 14);
    const chartBase = (g: CanvasRenderingContext2D, w: number, hgt: number) => {
      for (const e of [-45, -25, 0, 25, 45]) {
        line(g, CL, Y(e, hgt), w - CR, Y(e, hgt), alpha(C.text, e ? 0.08 : 0.3), 1);
        label(g, `${e > 0 ? '+' : ''}${e}°`, CL - 6, Y(e, hgt), C.subtle, 12, 'right');
      }
      label(g, T.chartEast, CL + 6, 12, C.muted, 12, 'left');
      label(g, T.chartWest, CL + 6, hgt - 10, C.muted, 12, 'left');
      for (const [y, m] of [
        [2026, 1],
        [2026, 7],
        [2027, 1],
        [2027, 7],
      ]) {
        const d = jdOf(y, m, 1) - START;
        line(g, X(d, w), Y(50, hgt), X(d, w), Y(-50, hgt), alpha(C.text, 0.08), 1);
        label(g, `${m}/${y}`, X(d, w) + 4, hgt / 2 + 10, C.subtle, 12, 'left');
      }
      for (const id of [...IDS].reverse()) {
        g.beginPath();
        for (let d = 0; d < DAYS; d++) {
          if (d) g.lineTo(X(d, w), Y(el[id][d], hgt));
          else g.moveTo(X(d, w), Y(el[id][d], hgt));
        }
        g.strokeStyle = alpha(col[id], st.focus === id ? 1 : 0.45);
        g.lineWidth = st.focus === id ? 2 : 1.2;
        g.stroke();
      }
    };
    const chart = kit.view(
      T.chartAria,
      3.2,
      (g, w, hgt, layer) => {
        layer('base');
        const x = X(st.day, w);
        line(g, x, 0, x, hgt, alpha(C.accentHi, 0.7), 1.5);
        const i = Math.min(DAYS - 2, Math.floor(st.day));
        disc(g, x, Y(lerp(el[st.focus][i], el[st.focus][i + 1], st.day - i), hgt), 4.5, C.accentHi);
      },
      'chart',
      { base: { key: () => st.focus, draw: chartBase } },
    );
    chart.onDrag((x) => {
      const w = chart.canvas.clientWidth;
      date.set(Math.max(0, Math.min(DAYS - 1, Math.round(((x - CL) / Math.max(1, w - CL - CR)) * (DAYS - 1)))));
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
    const focus = kit.chips<Inner>(
      T.planet,
      IDS.map((id) => ({ id, label: name[id] })),
      'venus',
      (id) => (st.focus = id),
    );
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
    const actions = h('div', { class: 'sgk-lab__actions' }, kit.button(T.toEast, () => jump(1)), kit.button(T.toWest, () => jump(-1)), kit.button(T.toBehind, behind));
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
