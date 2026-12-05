// Bài 4 — «Bầu trời quay quanh sao Bắc Cực».
//
// Nhìn về hướng Bắc (phép chiếu nổi — stereographic — nên vòng tròn trên trời vẫn là vòng tròn: vệt sao là cung tròn
// đồng tâm quanh sao Bắc Cực). Sao thật của danh mục ứng dụng; giờ là giờ Mặt Trời địa phương.
//
// Hiệu năng (gần nghìn sao, vẽ lại mỗi khung hình khi chạy): tọa độ sao đổi sẵn sang cos/sin (proj.ts) nên chiếu một
// sao chỉ còn nhân cộng; sao cùng nhóm độ sáng tô bằng một lệnh; mỗi vệt sao là một cung tròn qua ba điểm, cắt theo
// vòng chân trời; tên các hướng nằm trong lớp tĩnh.

import { ASTERISM_HIPS, backgroundStars, CAS, DIPPER, UMI, type Asterism } from '../sky';
import { fmt, G } from '../text';
import { alpha, clamp01, ddmm, dot, hhmm, label, line, mix, NO_DASH, TAU, vn, type LabDef } from './core';
import { altAz, dayMonth, jdOfDay, lstAt, sunDecOfDay } from './model';
import { PLACES, placeChips } from './places';
import { arcBackward, circle3, projectAll, projEq, projHor, setStereo, starTable, stereo, type Circle, type Stereo } from './proj';

const T = G.labs.items.sky;
/** Ranh giới cấp sao của các nhóm sao nền (mỗi nhóm một lệnh tô). */
const STAR_MAGS = [1, 2, 3, 4, 99];
/** Ranh giới cấp sao của ba nhóm vệt sao (mỗi nhóm một nét vẽ). */
const TRAIL_MAGS = [1.5, 2.5, 99];
const DASH_BELOW = [4, 4];
const DASH_GUIDE = [6, 5];
const DASH_ALT = [3, 4];

/** Chỉ số các sao có cấp trong từng khoảng của `mags`. */
function buckets(mags: number[], stars: readonly { mag: number }[]): Int32Array[] {
  return mags.map((hi, b) => {
    const lo = b ? mags[b - 1] : -Infinity;
    const idx: number[] = [];
    stars.forEach((s, i) => s.mag >= lo && s.mag < hi && idx.push(i));
    return Int32Array.from(idx);
  });
}

export const skyLab: LabDef = {
  id: 'sky',
  lesson: 4,
  game: 'polaris',
  build(kit) {
    const C = kit.colors;
    const st = { lat: PLACES.hn.lat as number, doy: 105, hour: 21, trail: 0, guides: false, names: true };
    const bg = backgroundStars(-35, 4.6, ASTERISM_HIPS);
    const groups: Asterism[] = [DIPPER, UMI, CAS];
    // Ba bảng sao: sao nền, sao của ba chòm (nối tiếp nhau, `off` là chỗ bắt đầu mỗi chòm), sao vẽ vệt.
    const bgT = starTable(bg);
    const bgB = buckets(STAR_MAGS, bg);
    const bgR = Float32Array.from(bg, (s) => Math.max(0.7, 3.1 - 0.55 * s.mag));
    const bgA = STAR_MAGS.map((hi, b) => {
      const mid = hi === 99 ? 4.3 : b ? hi - 0.5 : 0.5;
      return Math.min(1, 0.55 + 0.1 * (4.6 - mid));
    });
    const grStars = groups.flatMap((a) => a.stars);
    const grT = starTable(grStars);
    const grR = Float32Array.from(grStars, (s) => Math.max(1.6, 4.4 - 0.8 * s.mag));
    const off = new Map<Asterism, number>();
    groups.reduce((o, a) => (off.set(a, o), o + a.stars.length), 0);
    const oD = off.get(DIPPER)!;
    const oU = off.get(UMI)!;
    const oC = off.get(CAS)!;
    const trStars = [...bg.filter((s) => s.mag < 3.3), ...grStars];
    const trT = starTable(trStars);
    const trB = buckets(TRAIL_MAGS, trStars);

    // Khung chiếu lúc hiện tại, lúc bắt đầu vệt và giữa vệt.
    const S = stereo();
    const S0 = stereo();
    const S1 = stereo();
    const geom = (s: Stereo, w: number, hgt: number, lst: number) => {
      const a0 = Math.max(0, Math.min(70, st.lat)) * 0.6 + 16;
      setStereo(s, st.lat, lst, a0, w / 2, hgt * 0.5, w / 2 / Math.tan((50 * Math.PI) / 180));
    };
    const circ: Circle = { x: 0, y: 0, r: 0 };
    const horizon: Circle = { x: 0, y: 0, r: 0 };

    /** Thêm vệt của sao thứ i (bảng vệt) vào đường đang dựng: cung tròn qua điểm đầu, giữa và cuối. */
    const trailArc = (g: CanvasRenderingContext2D, i: number) => {
      const cra = trT.cra[i];
      const sra = trT.sra[i];
      const cde = trT.cde[i];
      const sde = trT.sde[i];
      if (!projEq(S0, cra, sra, cde, sde) || !projEq(S1, cra, sra, cde, sde) || !projEq(S, cra, sra, cde, sde)) return;
      if (!circle3(S0.x, S0.y, S1.x, S1.y, S.x, S.y, circ) || circ.r > 1e5) {
        g.moveTo(S0.x, S0.y);
        g.lineTo(S1.x, S1.y);
        g.lineTo(S.x, S.y);
        return;
      }
      if (circ.r < 0.4) return;
      const a0 = Math.atan2(S0.y - circ.y, S0.x - circ.x);
      const am = Math.atan2(S1.y - circ.y, S1.x - circ.x);
      const a1 = Math.atan2(S.y - circ.y, S.x - circ.x);
      g.moveTo(S0.x, S0.y);
      g.arc(circ.x, circ.y, circ.r, a0, a1, arcBackward(a0, am, a1));
    };

    /** Đường nối của ba chòm: phần trên chân trời (below = false) hoặc phần có sao dưới chân trời. */
    const segPath = (g: CanvasRenderingContext2D, below: boolean) => {
      g.beginPath();
      for (const a of groups) {
        const o = off.get(a)!;
        for (const [i, j] of a.segs) {
          const ui = grT.u[o + i];
          const uj = grT.u[o + j];
          if (ui === -2 || uj === -2 || (ui < 0 || uj < 0) !== below) continue;
          g.moveTo(grT.x[o + i], grT.y[o + i]);
          g.lineTo(grT.x[o + j], grT.y[o + j]);
        }
      }
    };

    // Tên các hướng trên chân trời: chỉ đổi theo vĩ độ (và cỡ khung).
    const DIRS: [number, string][] = [
      [270, G.labs.dirs.w],
      [315, G.labs.dirs.nw],
      [0, G.labs.dirs.n],
      [45, G.labs.dirs.ne],
      [90, G.labs.dirs.e],
    ];
    const dirs = (g: CanvasRenderingContext2D, w: number, hgt: number) => {
      const s = stereo();
      geom(s, w, hgt, 0);
      for (const [az, name] of DIRS) {
        if (projHor(s, 0, az) && s.x > 10 && s.x < w - 10 && s.y < hgt - 8) label(g, name, s.x, Math.min(hgt - 12, s.y + 16), C.dir, 14, 'center', true);
      }
    };

    const view = kit.view(
      T.viewAria,
      16 / 10,
      (g, w, hgt, layer) => {
        const jd0 = jdOfDay(st.doy);
        const lst = lstAt(jd0, st.hour);
        geom(S, w, hgt, lst);
        const sunAlt = altAz(sunDecOfDay(st.doy), 15 * (st.hour - 12), st.lat).alt;
        const day = clamp01((sunAlt + 6) / 12);
        const dusk = clamp01((sunAlt + 18) / 12) * (1 - day);
        // Mặt đất phủ cả khung, bầu trời là phần trong vòng chân trời (phép chiếu nổi: chân trời là một đường tròn).
        g.fillStyle = mix(C.ground, C.bg, 0.35 - 0.25 * day);
        g.fillRect(0, 0, w, hgt);
        projHor(S, 90, 0);
        const zy = S.y;
        projHor(S, 0, 90);
        const ex = S.x;
        const ey = S.y;
        projHor(S, 0, 270);
        const wx = S.x;
        const wy = S.y;
        projHor(S, 0, 0);
        const hx = S.x;
        const hy = S.y;
        circle3(hx, hy, ex, ey, wx, wy, horizon);
        const grad = g.createLinearGradient(0, zy, 0, hy);
        grad.addColorStop(0, day > 0 ? mix(C.zenithDusk, C.zenithDay, day) : mix(C.zenithNight, C.zenithDusk, dusk));
        grad.addColorStop(1, day > 0 ? mix(C.horizonDusk, C.horizonDay, day) : mix(C.horizonNight, C.horizonDusk, dusk));
        g.beginPath();
        g.arc(horizon.x, horizon.y, horizon.r, 0, TAU);
        g.fillStyle = grad;
        g.fill();
        const starAlpha = 1 - day * 0.92;

        // Vệt sao: ba mức sáng, mỗi mức một nét vẽ; phần dưới chân trời bị cắt.
        if (st.trail > 0) {
          const span = st.trail * 15.041;
          geom(S0, w, hgt, lst - span);
          geom(S1, w, hgt, lst - span / 2);
          g.save();
          g.beginPath();
          g.arc(horizon.x, horizon.y, horizon.r, 0, TAU);
          g.clip();
          g.lineWidth = 1.4;
          for (let b = 0; b < trB.length; b++) {
            const idx = trB[b];
            g.beginPath();
            for (let j = 0; j < idx.length; j++) trailArc(g, idx[j]);
            g.strokeStyle = alpha(C.moon, (0.25 + Math.max(0, 3.3 - Math.min(TRAIL_MAGS[b], 3.3) + 0.5) * 0.15) * starAlpha);
            g.stroke();
          }
          g.restore();
        }

        // Sao nền: mỗi nhóm độ sáng một lệnh tô.
        projectAll(S, bgT);
        for (let b = 0; b < bgB.length; b++) {
          const idx = bgB[b];
          g.beginPath();
          for (let j = 0; j < idx.length; j++) {
            const i = idx[j];
            if (bgT.u[i] > 0) dot(g, bgT.x[i], bgT.y[i], bgR[i]);
          }
          g.fillStyle = alpha(C.moon, bgA[b] * starAlpha);
          g.fill();
        }

        // Ba chòm sao: đường nối, sao, tên. Phần dưới chân trời vẽ mờ, nét đứt.
        projectAll(S, grT);
        segPath(g, false);
        g.strokeStyle = alpha(C.figure, 0.9 * starAlpha + 0.1);
        g.lineWidth = 1.6;
        g.stroke();
        segPath(g, true);
        g.strokeStyle = alpha(C.figure, 0.45);
        g.lineWidth = 1;
        g.setLineDash(DASH_BELOW);
        g.stroke();
        g.setLineDash(NO_DASH);
        g.beginPath();
        for (let i = 0; i < grT.n; i++) if (grT.u[i] >= 0) dot(g, grT.x[i], grT.y[i], grR[i]);
        g.fillStyle = alpha(C.moon, Math.max(0.35, starAlpha));
        g.fill();
        g.beginPath();
        for (let i = 0; i < grT.n; i++) if (grT.u[i] < 0 && grT.u[i] > -2) dot(g, grT.x[i], grT.y[i], grR[i]);
        g.strokeStyle = alpha(C.moon, 0.5);
        g.lineWidth = 1;
        g.stroke();
        if (st.names) {
          for (const a of groups) {
            // Gấu Bé: tên đặt ở phía cái gáo (β, γ), xa sao Bắc Cực để không đè lên tên sao Bắc Cực.
            const o = off.get(a)!;
            let sx = 0;
            let sy = 0;
            let n = 0;
            for (let i = a === UMI ? 1 : 0; i < a.stars.length; i++) {
              if (grT.u[o + i] === -2) continue;
              sx += grT.x[o + i];
              sy += grT.y[o + i];
              n++;
            }
            if (!n) continue;
            const mx = sx / n;
            const my = sy / n;
            if (a === UMI && grT.u[o] !== -2) {
              const dx = mx - grT.x[o];
              const dy = my - grT.y[o];
              const d = Math.hypot(dx, dy) || 1;
              label(g, T.names[a.id], mx + (dx / d) * 30, my + (dy / d) * 30, C.figure, 14, 'center', true);
            } else label(g, T.names[a.id], mx, my - 24, C.figure, 14, 'center', true);
          }
        }

        // Sao Bắc Cực (α Gấu Bé).
        const polOk = grT.u[oU] !== -2;
        const polX = grT.x[oU];
        const polY = grT.y[oU];
        const polAlt = (Math.asin(Math.max(-1, Math.min(1, grT.u[oU]))) * 180) / Math.PI;

        // Đường dóng tìm sao Bắc Cực.
        if (st.guides) {
          if (grT.u[oD] !== -2 && grT.u[oD + 1] !== -2) {
            const alx = grT.x[oD];
            const aly = grT.y[oD];
            const dx = alx - grT.x[oD + 1];
            const dy = aly - grT.y[oD + 1];
            const exg = alx + dx * 5;
            const eyg = aly + dy * 5;
            line(g, grT.x[oD + 1], grT.y[oD + 1], exg, eyg, C.accentHi, 2, DASH_GUIDE);
            g.beginPath();
            for (let i = 1; i <= 5; i++) dot(g, alx + dx * i, aly + dy * i, 2.5);
            g.fillStyle = C.accentHi;
            g.fill();
            label(g, T.guideDipper, (alx + exg) / 2, (aly + eyg) / 2 - 14, C.accentHi, 13);
          }
          if (grT.u[oC + 2] !== -2 && grT.u[oC + 3] !== -2 && polOk) {
            const gx = grT.x[oC + 2];
            const gy = grT.y[oC + 2];
            const dxc = grT.x[oC + 3];
            const dyc = grT.y[oC + 3];
            const mx = (gx + dxc) / 2;
            const my = (gy + dyc) / 2;
            const len = Math.hypot(dxc - gx, dyc - gy) || 1;
            let nx = -(dyc - gy) / len;
            let ny = (dxc - gx) / len;
            if ((polX - mx) * nx + (polY - my) * ny < 0) {
              nx = -nx;
              ny = -ny;
            }
            line(g, mx, my, mx + nx * len * 7, my + ny * len * 7, C.accentHi, 2, DASH_GUIDE);
            label(g, T.guideCas, mx + nx * len * 3.5 + 14 * ny, my + ny * len * 3.5 - 14 * nx, C.accentHi, 13);
          }
        }

        if (polOk) {
          g.beginPath();
          g.arc(polX, polY, 9, 0, TAU);
          g.strokeStyle = C.accentHi;
          g.lineWidth = 1.5;
          g.stroke();
          label(g, T.polaris, polX + 14, polY - 12, C.text, 14, 'left', true);
        }

        // Hướng trên chân trời; độ cao sao Bắc Cực: đoạn từ điểm Bắc trên chân trời lên sao.
        layer('dirs');
        if (polOk) {
          line(g, hx, hy, polX, polY, alpha(C.dir, 0.7), 1, DASH_ALT);
          label(g, `${vn(polAlt)}°`, hx - 18, (hy + polY) / 2, C.dir, 13, 'right');
        }

        const { d: dd, m } = dayMonth(jd0);
        view.setLabel(fmt(T.aria, { time: hhmm(st.hour), date: ddmm(dd, m), alt: vn(polAlt) }));
        write('pol', `${vn(polAlt, 1)}°`);
        write('time', hhmm(st.hour));
        for (const [key, a] of [
          ['uma', DIPPER],
          ['cas', CAS],
        ] as const) {
          const o = off.get(a)!;
          let up = 0;
          for (let i = 0; i < a.stars.length; i++) if (grT.u[o + i] > 0) up++;
          write(key, up === a.stars.length ? T.status.up : up === 0 ? T.status.down : T.status.part);
        }
        write('sun', sunAlt > 0 ? T.status.day : sunAlt > -12 ? T.status.twilight : T.status.night);
      },
      undefined,
      { dirs: { key: () => st.lat, draw: dirs } },
    );

    let dragX = 0;
    view.onDrag((x, _y, first) => {
      if (first) dragX = x;
      const dx = x - dragX;
      dragX = x;
      setHour(st.hour - (dx / Math.max(1, view.canvas.clientWidth)) * 8);
    });

    const setHour = (v: number) => {
      st.hour = ((v % 24) + 24) % 24;
      hour.set(Math.round(st.hour * 4) / 4, false);
      kit.invalidate();
    };

    const player = kit.player({
      speeds: [
        { id: '0.5', label: T.speeds.slow },
        { id: '1.5', label: T.speeds.normal },
        { id: '4', label: T.speeds.fast },
      ],
      speed: '1.5',
      tick: (dt, sp) => {
        st.hour = (st.hour + dt * Number(sp)) % 24;
        hour.set(Math.round(st.hour * 4) / 4, false);
      },
    });
    const place = placeChips(kit, ['hn', 'hcm', 'p35', 'p60', 'eq'], 'hn', (lat) => (st.lat = lat));
    const hour = kit.slider({ label: T.hour, min: 0, max: 24, step: 0.25, value: st.hour, format: hhmm, onInput: (v) => (st.hour = v % 24) });
    const date = kit.slider({
      label: T.date,
      min: 1,
      max: 365,
      step: 1,
      value: st.doy,
      format: (v) => {
        const { d, m } = dayMonth(jdOfDay(v));
        return ddmm(d, m);
      },
      onInput: (v) => (st.doy = v),
    });
    const trail = kit.chips<string>(
      T.trail,
      [
        { id: '0', label: T.trails.off },
        { id: '1', label: T.trails.h1 },
        { id: '4', label: T.trails.h4 },
        { id: '12', label: T.trails.h12 },
      ],
      '0',
      (id) => (st.trail = Number(id)),
    );
    const guides = kit.toggle(T.guides, st.guides, (v) => (st.guides = v));
    const names = kit.toggle(T.namesToggle, st.names, (v) => (st.names = v));
    kit.group(G.labs.ui.place, place.el);
    kit.group(G.labs.ui.time, hour.el, date.el);
    kit.group(T.trail, trail.el);
    kit.group(G.labs.ui.display, guides.el, names.el);
    const write = kit.readouts([
      { key: 'pol', label: T.ro.pol },
      { key: 'time', label: T.ro.time },
      { key: 'uma', label: T.ro.uma },
      { key: 'cas', label: T.ro.cas },
      { key: 'sun', label: T.ro.sun },
    ]);

    const preset = (o: { place?: string; hour?: number; doy?: number; trail?: string; guides?: boolean; play?: boolean }) => {
      if (o.place) place.set(o.place);
      if (o.hour !== undefined) hour.set(o.hour);
      if (o.doy !== undefined) date.set(o.doy);
      if (o.trail !== undefined) trail.set(o.trail);
      if (o.guides !== undefined) guides.set(o.guides);
      player.play(!!o.play && !kit.reduced);
    };
    kit.steps(T.steps, [
      { apply: () => preset({ place: 'hn', hour: 20, doy: 105, trail: '0', guides: false, play: true }) },
      { apply: () => preset({ place: 'hn', hour: 3, doy: 105, trail: '12', guides: false }) },
      { apply: () => preset({ place: 'hcm', hour: 21, doy: 105, trail: '1', guides: false }) },
      { apply: () => preset({ place: 'hn', hour: 21, doy: 105, trail: '0', guides: true }) },
      { apply: () => preset({ place: 'hn', hour: 21, doy: 288, trail: '0', guides: true }) },
    ]);
  },
};
