// Bài 5 · Mục V — «Địa tâm hay Nhật tâm? Hỏa tinh đi lùi».
//
// Cùng một chuyển động thật của Hỏa tinh (9/2026 – 9/2027, xung đối 2/2027) nhìn theo hai mô hình:
//   - Nhật tâm (Copernicus): Trái Đất chạy vòng trong, nhanh hơn, vượt Hỏa tinh → đường nhìn quét lùi trên nền sao.
//   - Địa tâm (Ptolemy): Trái Đất đứng yên; Hỏa tinh = tâm ngoại luân chạy trên vòng chính + một vòng ngoại luân.
//     Về hình học, vòng ngoại luân chính là quỹ đạo của Trái Đất "chép" sang Hỏa tinh, nên hai mô hình vẽ ra cùng
//     một đường đi trên bầu trời.
// Dưới: dải hoàng đạo với sao thật, Đông bên trái như khi nhìn về hướng Nam.
//
// Hiệu năng: vòng sao hoàng đạo, nền sao, đường đi cả năm và các mốc tháng nằm trong lớp tĩnh; phần đường đã đi vẽ
// bằng hai nét (đi thuận, đi lùi) thay vì một nét cho mỗi ngày.

import { catalogArrays } from '../../data/catalog';
import { norm180 } from '../../astro/math';
import { fmt, G } from '../text';
import { alpha, ddmm, disc, dot, label, line, NO_DASH, TAU, vn, type LabDef } from './core';
import { AU_KM, dayMonth, eqToEcl, geo, jdOf, zodiacAt, ZODIAC, zodiacMid } from './model';

const T = G.labs.items.retro;
const START = jdOf(2026, 9, 1);
const DAYS = 366;
const DASH_EPI = [4, 4];
const DASH_SUN = [3, 4];
const DASH_ECL = [6, 6];
const DASH_BOUND = [2, 5];
/** Ranh giới cấp sao của các nhóm sao nền (mỗi nhóm một lệnh tô). */
const STAR_MAGS = [1.5, 2.5, 3.5, 99];

type Mode = 'helio' | 'geo';
const zName = (id: string) => G.labs.zodiac[id as keyof typeof G.labs.zodiac];

export const retroLab: LabDef = {
  id: 'retro',
  lesson: 5,
  game: 'models',
  build(kit) {
    const C = kit.colors;
    const st = { day: 0, mode: 'helio' as Mode, trail: true };
    const track = Array.from({ length: DAYS }, (_, d) => geo('mars', START + d));
    // Dải hoàng đạo: khung kinh độ ôm trọn đường đi.
    const base = track[0].lon;
    const unwrap = (l: number) => base + norm180(l - base);
    const tLon = Float64Array.from(track, (q) => unwrap(q.lon));
    const tLat = Float64Array.from(track, (q) => q.lat);
    let lo = Infinity;
    let hi = -Infinity;
    for (const l of tLon) {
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
      const l = unwrap(e.lon);
      if (Math.abs(e.lat) < 14 && l > lo && l < hi) stars.push({ lon: l, lat: e.lat, mag: cat.mag[i] });
    }
    // Ngày Hỏa tinh đi lùi (kinh độ giảm).
    const back = Uint8Array.from(track, (_, d) => (norm180(track[Math.min(DAYS - 1, d + 1)].lon - track[Math.max(0, d - 1)].lon) < 0 ? 1 : 0));
    const retro = (d: number) => back[d] === 1;

    // Tiêu đề và vòng sao hoàng đạo ở xa: chỉ đổi theo mô hình.
    const ringOf = (w: number, hgt: number) => Math.min(w, hgt) * 0.47;
    const topBase = (g: CanvasRenderingContext2D, w: number, hgt: number) => {
      const cx = w / 2;
      const cy = hgt / 2;
      label(g, st.mode === 'helio' ? T.helioTitle : T.geoTitle, 10, 16, C.text, 14, 'left', true);
      const ring = ringOf(w, hgt);
      g.beginPath();
      g.arc(cx, cy, ring, 0, TAU);
      g.strokeStyle = alpha(C.figure, 0.35);
      g.lineWidth = 8;
      g.stroke();
      ZODIAC.forEach((z, i) => {
        const m = zodiacMid(i);
        label(g, zName(z.id), cx + ring * 0.9 * Math.cos((m * Math.PI) / 180), cy - ring * 0.9 * Math.sin((m * Math.PI) / 180), alpha(C.figure, 0.9), 11);
      });
    };

    const top = kit.view(
      T.topAria,
      1,
      (g, w, hgt, layer) => {
        layer('ring');
        // Ngày (cho nhãn, vệt) theo phần nguyên như thanh trượt; vị trí tính đúng thời điểm (không nhảy từng ngày).
        const d = Math.floor(st.day);
        const q = geo('mars', START + st.day);
        const cx = w / 2;
        const cy = hgt / 2;
        const helio = st.mode === 'helio';
        const sc = (Math.min(w, hgt) * 0.46) / (helio ? 1.75 : 2.6);
        // Gốc tọa độ: Mặt Trời (nhật tâm) hoặc Trái Đất (địa tâm).
        const ox = helio ? 0 : q.ex;
        const oy = helio ? 0 : q.ey;
        const X = (x: number) => cx + (x - ox) * sc;
        const Y = (y: number) => cy - (y - oy) * sc;
        const ring = ringOf(w, hgt);
        if (helio) {
          for (const [r, c] of [
            [Math.hypot(q.ex, q.ey), C.earth],
            [Math.hypot(q.px, q.py), C.mars],
          ] as const) {
            g.beginPath();
            g.arc(cx, cy, r * sc, 0, TAU);
            g.strokeStyle = alpha(c, 0.35);
            g.lineWidth = 1;
            g.stroke();
          }
          // Tia từ Trái Đất qua Hỏa tinh, kéo tới vòng sao (vài ngày gần đây để thấy nó quét lùi).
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
          g.arc(cx, cy, Math.hypot(cxp, cyp) * sc, 0, TAU);
          g.strokeStyle = alpha(C.mars, 0.3);
          g.lineWidth = 1;
          g.stroke();
          g.beginPath();
          g.arc(cx, cy, Math.hypot(q.ex, q.ey) * sc, 0, TAU);
          g.strokeStyle = alpha(C.sun, 0.3);
          g.stroke();
          if (st.trail) {
            g.beginPath();
            for (let k = 0; k <= d; k++) {
              const p = track[k];
              const x = X(q.ex + (p.px - p.ex));
              const y = Y(q.ey + (p.py - p.ey));
              if (k) g.lineTo(x, y);
              else g.moveTo(x, y);
            }
            g.strokeStyle = alpha(C.mars, 0.75);
            g.lineWidth = 1.5;
            g.stroke();
          }
          g.beginPath();
          g.arc(X(kx), Y(ky), Math.hypot(q.ex, q.ey) * sc, 0, TAU);
          g.strokeStyle = alpha(C.accentHi, 0.6);
          g.setLineDash(DASH_EPI);
          g.stroke();
          g.setLineDash(NO_DASH);
          line(g, cx, cy, X(kx), Y(ky), alpha(C.accentHi, 0.7), 1.2);
          line(g, X(kx), Y(ky), X(q.px), Y(q.py), alpha(C.accentHi, 0.9), 1.5);
          disc(g, X(kx), Y(ky), 3, C.accentHi);
          label(g, T.epicycle, X(kx), Y(ky) - 14, C.accentHi, 12);
          // Mặt Trời quay quanh Trái Đất.
          disc(g, X(0), Y(0), 10, C.sun);
          line(g, cx, cy, X(0), Y(0), alpha(C.sun, 0.4), 1, DASH_SUN);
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
        write('con', zName(zodiacAt(q.lon)));
      },
      'main',
      { ring: { key: () => st.mode, draw: topBase } },
    );

    // Dải hoàng đạo. Đông (kinh độ lớn) bên trái.
    const SX = (l: number, w: number) => w - 10 - ((l - lo) / (hi - lo)) * (w - 20);
    const SY = (b: number, hgt: number) => hgt / 2 - b * ((hgt / 2 - 18) / 8);
    const starB = STAR_MAGS.map((top, b) => stars.filter((s) => s.mag >= (b ? STAR_MAGS[b - 1] : -Infinity) && s.mag < top));
    const stripSky = (g: CanvasRenderingContext2D, w: number, hgt: number) => {
      g.fillStyle = C.zenithNight;
      g.fillRect(0, 0, w, hgt);
      line(g, 0, SY(0, hgt), w, SY(0, hgt), alpha(C.sun, 0.3), 1, DASH_ECL);
      label(g, T.ecliptic, 8, SY(0, hgt) - 10, alpha(C.sun, 0.7), 12, 'left');
      g.fillStyle = alpha(C.moon, 0.85);
      for (const group of starB) {
        g.beginPath();
        for (const s of group) dot(g, SX(s.lon, w), SY(s.lat, hgt), Math.max(0.8, 3 - 0.5 * s.mag));
        g.fill();
      }
      ZODIAC.forEach((z, i) => {
        const l = unwrap(zodiacMid(i));
        if (l > lo && l < hi) label(g, zName(z.id), SX(l, w), hgt - 12, C.figure, 13, 'center', true);
        const b = unwrap(z.lon);
        if (b > lo && b < hi) line(g, SX(b, w), 0, SX(b, w), hgt, alpha(C.figure, 0.25), 1, DASH_BOUND);
      });
      label(g, G.labs.dirs.e, 8, 14, C.dir, 13, 'left', true);
      label(g, G.labs.dirs.w, w - 8, 14, C.dir, 13, 'right', true);
      // Đường đi cả năm (mờ).
      g.beginPath();
      for (let k = 0; k < DAYS; k++) {
        if (k) g.lineTo(SX(tLon[k], w), SY(tLat[k], hgt));
        else g.moveTo(SX(tLon[k], w), SY(tLat[k], hgt));
      }
      g.strokeStyle = alpha(C.mars, 0.2);
      g.lineWidth = 1.5;
      g.stroke();
    };
    const stripMarks = (g: CanvasRenderingContext2D, w: number, hgt: number) => {
      for (let k = 0; k < DAYS; k += 30) {
        const { d: dd, m } = dayMonth(START + k);
        const x = SX(tLon[k], w);
        const y = SY(tLat[k], hgt);
        disc(g, x, y, 2, alpha(C.text, 0.6));
        label(g, ddmm(dd, m), x, y + (k % 60 ? 14 : -14), C.subtle, 12);
      }
      label(g, T.legendBack, w - 10, hgt - 12, C.err, 12, 'right');
    };
    const strip = kit.view(
      T.stripAria,
      3.4,
      (g, w, hgt, layer) => {
        layer('sky');
        const d = Math.min(DAYS - 2, Math.floor(st.day));
        const f = st.day - d;
        const nowLon = tLon[d] + (tLon[d + 1] - tLon[d]) * f;
        const nowLat = tLat[d] + (tLat[d + 1] - tLat[d]) * f;
        // Phần đã đi: hai nét, đi thuận và đi lùi.
        g.lineWidth = 2.2;
        for (let r = 0; r < 2; r++) {
          g.beginPath();
          let pen = false;
          for (let k = 1; k <= d; k++) {
            if (back[k] !== r) {
              pen = false;
              continue;
            }
            if (!pen) g.moveTo(SX(tLon[k - 1], w), SY(tLat[k - 1], hgt));
            g.lineTo(SX(tLon[k], w), SY(tLat[k], hgt));
            pen = true;
          }
          // Đoạn lẻ từ đầu ngày tới lúc này, để nét đi liền với chấm Hỏa tinh.
          if (back[d + 1] === r) {
            if (!pen) g.moveTo(SX(tLon[d], w), SY(tLat[d], hgt));
            g.lineTo(SX(nowLon, w), SY(nowLat, hgt));
          }
          g.strokeStyle = r ? C.err : C.mars;
          g.stroke();
        }
        layer('marks');
        disc(g, SX(nowLon, w), SY(nowLat, hgt), 6, C.mars);
      },
      'chart',
      { sky: { key: () => 0, draw: stripSky }, marks: { key: () => 0, draw: stripMarks } },
    );
    strip.onDrag((x) => {
      // Chọn ngày có Hỏa tinh gần điểm bấm nhất theo chiều ngang.
      let best = 0;
      let bd = Infinity;
      const w = strip.canvas.clientWidth;
      for (let k = 0; k < DAYS; k++) {
        const dx = Math.abs(SX(tLon[k], w) - x);
        if (dx < bd) {
          bd = dx;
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
