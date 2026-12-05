// Bài 5 · Mục V — «Địa tâm hay Nhật tâm? Hỏa tinh đi lùi».
//
// Cùng một chuyển động thật của Hỏa tinh (9/2026 – 9/2027, xung đối 2/2027) nhìn theo hai mô hình:
//   - Nhật tâm (Copernicus): Trái Đất chạy vòng trong, nhanh hơn, vượt Hỏa tinh → đường nhìn quét lùi trên nền sao.
//   - Địa tâm (Ptolemy): Trái Đất đứng yên; Hỏa tinh = tâm ngoại luân chạy trên vòng chính + một vòng ngoại luân.
//     Về hình học, vòng ngoại luân chính là quỹ đạo của Trái Đất "chép" sang Hỏa tinh, nên hai mô hình vẽ ra cùng
//     một đường đi trên bầu trời.
// Dưới: dải hoàng đạo với sao thật, Đông bên trái như khi nhìn về hướng Nam.

import { catalogArrays } from '../../data/catalog';
import { norm180 } from '../../astro/math';
import { fmt, G } from '../text';
import { alpha, ddmm, disc, label, line, vn, type LabDef } from './core';
import { AU_KM, dayMonth, eqToEcl, geo, jdOf, zodiacAt, ZODIAC, zodiacMid } from './model';

const T = G.labs.items.retro;
const START = jdOf(2026, 9, 1);
const DAYS = 366;

type Mode = 'helio' | 'geo';

export const retroLab: LabDef = {
  id: 'retro',
  lesson: 5,
  game: 'models',
  build(kit) {
    const C = kit.colors;
    const st = { day: 0, mode: 'helio' as Mode, trail: true };
    const track = Array.from({ length: DAYS }, (_, d) => geo('mars', START + d));
    // Dải hoàng đạo: khung kinh độ ôm trọn đường đi.
    let lo = Infinity;
    let hi = -Infinity;
    const base = track[0].lon;
    for (const q of track) {
      const l = base + norm180(q.lon - base);
      lo = Math.min(lo, l);
      hi = Math.max(hi, l);
    }
    lo -= 8;
    hi += 8;
    const cat = catalogArrays();
    const stars: { lon: number; lat: number; mag: number }[] = [];
    for (let i = 0; i < cat.ra.length; i++) {
      if (cat.mag[i] > 4.6) continue;
      const e = eqToEcl(cat.ra[i], cat.dec[i]);
      const l = base + norm180(e.lon - base);
      if (Math.abs(e.lat) < 14 && l > lo && l < hi) stars.push({ lon: l, lat: e.lat, mag: cat.mag[i] });
    }
    const unwrap = (l: number) => base + norm180(l - base);
    const retro = (d: number) => {
      const a = track[Math.max(0, d - 1)].lon;
      const b = track[Math.min(DAYS - 1, d + 1)].lon;
      return norm180(b - a) < 0;
    };

    const top = kit.view(T.topAria, 1, (g, w, hgt) => {
      const d = Math.round(st.day);
      const q = track[d];
      const cx = w / 2;
      const cy = hgt / 2;
      const helio = st.mode === 'helio';
      const sc = (Math.min(w, hgt) * 0.46) / (helio ? 1.75 : 2.6);
      // Gốc tọa độ: Mặt Trời (nhật tâm) hoặc Trái Đất (địa tâm).
      const ox = helio ? 0 : q.ex;
      const oy = helio ? 0 : q.ey;
      const X = (x: number) => cx + (x - ox) * sc;
      const Y = (y: number) => cy - (y - oy) * sc;
      label(g, helio ? T.helioTitle : T.geoTitle, 10, 16, C.text, 14, 'left', true);
      // Vòng sao hoàng đạo ở xa.
      const ring = Math.min(w, hgt) * 0.47;
      g.beginPath();
      g.arc(cx, cy, ring, 0, Math.PI * 2);
      g.strokeStyle = alpha(C.figure, 0.35);
      g.lineWidth = 8;
      g.stroke();
      ZODIAC.forEach((z, i) => {
        const m = zodiacMid(i);
        label(g, G.labs.zodiac[z.id as keyof typeof G.labs.zodiac], cx + ring * 0.9 * Math.cos((m * Math.PI) / 180), cy - ring * 0.9 * Math.sin((m * Math.PI) / 180), alpha(C.figure, 0.9), 11);
      });
      if (helio) {
        for (const [r, c] of [
          [Math.hypot(q.ex, q.ey), C.earth],
          [Math.hypot(q.px, q.py), C.mars],
        ] as const) {
          g.beginPath();
          g.arc(cx, cy, r * sc, 0, Math.PI * 2);
          g.strokeStyle = alpha(c, 0.35);
          g.lineWidth = 1;
          g.stroke();
        }
        // Đường nhìn từ Trái Đất qua Hỏa tinh tới vòng sao (vài ngày gần đây để thấy nó quét lùi).
        // Tia từ Trái Đất qua Hỏa tinh, kéo tới vòng sao.
        const ray = (p: (typeof track)[number], color: string, wd: number) => {
          const ex0 = X(p.ex) - cx;
          const ey0 = Y(p.ey) - cy;
          const ux = X(p.px) - cx - ex0;
          const uy = Y(p.py) - cy - ey0;
          const n = Math.hypot(ux, uy) || 1;
          const b = (ex0 * ux + ey0 * uy) / n;
          const t = -b + Math.sqrt(Math.max(0, b * b - (ex0 * ex0 + ey0 * ey0 - ring * ring)));
          line(g, cx + ex0, cy + ey0, cx + ex0 + (ux / n) * t, cy + ey0 + (uy / n) * t, color, wd);
        };
        if (st.trail) for (let k = Math.max(0, d - 120); k < d; k += 6) ray(track[k], alpha(retro(k) ? C.err : C.mars, 0.12 + (0.25 * (k - d + 120)) / 120), 1);
        ray(q, retro(d) ? C.err : C.mars, 2);
        disc(g, cx, cy, 12, C.sun);
      } else {
        // Vòng chính (deferent) và ngoại luân (epicycle).
        const cxp = q.px; // tâm ngoại luân = vị trí Hỏa tinh tính từ Mặt Trời, đặt quanh Trái Đất
        const cyp = q.py;
        const kx = ox + cxp;
        const ky = oy + cyp;
        g.beginPath();
        g.arc(cx, cy, Math.hypot(cxp, cyp) * sc, 0, Math.PI * 2);
        g.strokeStyle = alpha(C.mars, 0.3);
        g.lineWidth = 1;
        g.stroke();
        g.beginPath();
        g.arc(cx, cy, Math.hypot(q.ex, q.ey) * sc, 0, Math.PI * 2);
        g.strokeStyle = alpha(C.sun, 0.3);
        g.stroke();
        if (st.trail) {
          g.beginPath();
          for (let k = 0; k <= d; k++) {
            const p = track[k];
            const x = X(q.ex + (p.px - p.ex));
            const y = Y(q.ey + (p.py - p.ey));
            k ? g.lineTo(x, y) : g.moveTo(x, y);
          }
          g.strokeStyle = alpha(C.mars, 0.75);
          g.lineWidth = 1.5;
          g.stroke();
        }
        g.beginPath();
        g.arc(X(kx), Y(ky), Math.hypot(q.ex, q.ey) * sc, 0, Math.PI * 2);
        g.strokeStyle = alpha(C.accentHi, 0.6);
        g.setLineDash([4, 4]);
        g.stroke();
        g.setLineDash([]);
        line(g, cx, cy, X(kx), Y(ky), alpha(C.accentHi, 0.7), 1.2);
        line(g, X(kx), Y(ky), X(q.px), Y(q.py), alpha(C.accentHi, 0.9), 1.5);
        disc(g, X(kx), Y(ky), 3, C.accentHi);
        label(g, T.epicycle, X(kx), Y(ky) - 14, C.accentHi, 12);
        // Mặt Trời quay quanh Trái Đất.
        disc(g, X(0), Y(0), 10, C.sun);
        line(g, cx, cy, X(0), Y(0), alpha(C.sun, 0.4), 1, [3, 4]);
      }
      disc(g, X(q.ex), Y(q.ey), 7, C.earth);
      label(g, T.earth, X(q.ex), Y(q.ey) + 16, C.text, 12);
      disc(g, X(q.px), Y(q.py), 6, C.mars);
      label(g, T.mars, X(q.px), Y(q.py) - 14, C.mars, 13, 'center', true);
      const { d: dd, m, y } = dayMonth(START + d);
      top.setLabel(fmt(T.aria, { date: `${ddmm(dd, m)}/${y}`, dir: retro(d) ? T.backward : T.forward }));
      write('date', `${ddmm(dd, m)}/${y}`);
      write('dir', retro(d) ? T.backward : T.forward);
      write('dist', fmt(T.million, { n: vn((q.dist * AU_KM) / 1e6) }));
      write('con', G.labs.zodiac[zodiacAt(q.lon) as keyof typeof G.labs.zodiac]);
    }, 'main');

    const strip = kit.view(T.stripAria, 3.4, (g, w, hgt) => {
      const d = Math.round(st.day);
      // Đông (kinh độ lớn) bên trái.
      const X = (l: number) => w - 10 - ((l - lo) / (hi - lo)) * (w - 20);
      const Y = (b: number) => hgt / 2 - b * ((hgt / 2 - 18) / 8);
      g.fillStyle = C.zenithNight;
      g.fillRect(0, 0, w, hgt);
      line(g, 0, Y(0), w, Y(0), alpha(C.sun, 0.3), 1, [6, 6]);
      label(g, T.ecliptic, 8, Y(0) - 10, alpha(C.sun, 0.7), 12, 'left');
      for (const s of stars) disc(g, X(s.lon), Y(s.lat), Math.max(0.8, 3 - 0.5 * s.mag), alpha(C.moon, 0.85));
      ZODIAC.forEach((z, i) => {
        const l = unwrap(zodiacMid(i));
        if (l > lo && l < hi) label(g, G.labs.zodiac[z.id as keyof typeof G.labs.zodiac], X(l), hgt - 12, C.figure, 13, 'center', true);
        const b = unwrap(z.lon);
        if (b > lo && b < hi) line(g, X(b), 0, X(b), hgt, alpha(C.figure, 0.25), 1, [2, 5]);
      });
      label(g, G.labs.dirs.e, 8, 14, C.dir, 13, 'left', true);
      label(g, G.labs.dirs.w, w - 8, 14, C.dir, 13, 'right', true);
      // Đường đi cả năm (mờ) và phần đã đi.
      g.beginPath();
      track.forEach((p, k) => (k ? g.lineTo(X(unwrap(p.lon)), Y(p.lat)) : g.moveTo(X(unwrap(p.lon)), Y(p.lat))));
      g.strokeStyle = alpha(C.mars, 0.2);
      g.lineWidth = 1.5;
      g.stroke();
      for (let k = 1; k <= d; k++) {
        const a = track[k - 1];
        const b = track[k];
        line(g, X(unwrap(a.lon)), Y(a.lat), X(unwrap(b.lon)), Y(b.lat), retro(k) ? C.err : C.mars, 2.2);
      }
      for (let k = 0; k < DAYS; k += 30) {
        const p = track[k];
        const { d: dd, m } = dayMonth(START + k);
        disc(g, X(unwrap(p.lon)), Y(p.lat), 2, alpha(C.text, 0.6));
        label(g, ddmm(dd, m), X(unwrap(p.lon)), Y(p.lat) + (k % 60 ? 14 : -14), C.subtle, 12);
      }
      const q = track[d];
      disc(g, X(unwrap(q.lon)), Y(q.lat), 6, C.mars);
      label(g, T.legendBack, w - 10, hgt - 12, C.err, 12, 'right');
    }, 'chart');
    strip.onDrag((x) => {
      // Chọn ngày có Hỏa tinh gần điểm bấm nhất theo chiều ngang.
      let best = 0;
      let bd = Infinity;
      const w = strip.canvas.clientWidth;
      for (let k = 0; k < DAYS; k++) {
        const px = w - 10 - ((unwrap(track[k].lon) - lo) / (hi - lo)) * (w - 20);
        if (Math.abs(px - x) < bd) {
          bd = Math.abs(px - x);
          best = k;
        }
      }
      date.set(best);
    });

    const player = kit.player({
      speeds: [
        { id: '6', label: T.speeds.slow },
        { id: '15', label: T.speeds.normal },
        { id: '35', label: T.speeds.fast },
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
    const mode = kit.chips<Mode>(
      T.model,
      [
        { id: 'helio', label: T.helio },
        { id: 'geo', label: T.geo },
      ],
      'helio',
      (id) => (st.mode = id),
    );
    const trail = kit.toggle(T.trail, st.trail, (v) => (st.trail = v));
    kit.group(T.model, mode.el);
    kit.group(G.labs.ui.time, date.el);
    kit.group(G.labs.ui.display, trail.el);
    const write = kit.readouts([
      { key: 'date', label: T.ro.date },
      { key: 'dir', label: T.ro.dir },
      { key: 'con', label: T.ro.con },
      { key: 'dist', label: T.ro.dist },
    ]);
    const opp = track.reduce((b, q, k) => (q.dist < track[b].dist ? k : b), 0);
    const preset = (m: Mode, day: number, play = false) => {
      mode.set(m);
      date.set(day);
      player.play(play && !kit.reduced);
    };
    kit.steps(T.steps, [
      { apply: () => preset('helio', 0, true) },
      { apply: () => preset('helio', opp - 50, true) },
      { apply: () => preset('helio', opp) },
      { apply: () => preset('geo', 0, true) },
      { apply: () => preset('geo', DAYS - 1) },
    ]);
  },
};
