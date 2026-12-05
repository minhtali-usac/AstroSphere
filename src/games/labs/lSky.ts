// Bài 4 — «Bầu trời quay quanh sao Bắc Cực».
//
// Nhìn về hướng Bắc (phép chiếu nổi — stereographic — nên vòng tròn trên trời vẫn là vòng tròn: vệt sao là cung tròn
// đồng tâm quanh sao Bắc Cực). Sao thật của danh mục ứng dụng; giờ là giờ Mặt Trời địa phương.

import { equatorialToHorizontalInto, type Horizontal } from '../../astro/coords';
import { cosD, sinD } from '../../astro/math';
import { ASTERISM_HIPS, backgroundStars, CAS, DIPPER, POLARIS, UMI, type Asterism, type SkyStar } from '../sky';
import { fmt, G } from '../text';
import { alpha, ddmm, disc, hhmm, label, line, mix, vn, type LabDef } from './core';
import { altAz, dayMonth, jdOfDay, lstAt, sunDecOfDay } from './model';
import { PLACES, placeChips } from './places';

const T = G.labs.items.sky;
/** Ranh giới cấp sao của ba nhóm vệt sao (mỗi nhóm một nét vẽ). */
const TRAIL_MAGS = [1.5, 2.5, 99];

export const skyLab: LabDef = {
  id: 'sky',
  lesson: 4,
  game: 'polaris',
  build(kit) {
    const C = kit.colors;
    const st = { lat: PLACES.hn.lat as number, doy: 105, hour: 21, trail: 0, guides: false, names: true };
    const bg = backgroundStars(-35, 4.6, ASTERISM_HIPS);
    const groups: Asterism[] = [DIPPER, UMI, CAS];
    const bright = [...bg.filter((s) => s.mag < 3.3), ...groups.flatMap((a) => a.stars)];
    const hz: Horizontal = { alt: 0, az: 0 };
    let k = 1;
    let cx = 0;
    let cy = 0;
    let a0 = 30;

    /** Chiếu (h, A) → màn hình; null nếu ở sau lưng người xem. */
    const proj = (alt: number, az: number): { x: number; y: number } | null => {
      const n = cosD(alt) * cosD(az);
      const e = cosD(alt) * sinD(az);
      const u = sinD(alt);
      const d = n * cosD(a0) + u * sinD(a0);
      if (d < -0.97) return null;
      const x = e / (1 + d);
      const y = (-n * sinD(a0) + u * cosD(a0)) / (1 + d);
      return { x: cx + k * x, y: cy - k * y };
    };
    const starAt = (s: SkyStar, lst: number) => {
      equatorialToHorizontalInto(s.ra, s.dec, st.lat, lst, hz);
      return { alt: hz.alt, p: proj(hz.alt, hz.az) };
    };

    const view = kit.view(T.viewAria, 16 / 10, (g, w, hgt) => {
      a0 = Math.max(0, Math.min(70, st.lat)) * 0.6 + 16;
      k = w / 2 / Math.tan((50 * Math.PI) / 180);
      cx = w / 2;
      cy = hgt * 0.5;
      const jd0 = jdOfDay(st.doy);
      const lst = lstAt(jd0, st.hour);
      const sunAlt = altAz(sunDecOfDay(st.doy), 15 * (st.hour - 12), st.lat).alt;
      const day = Math.max(0, Math.min(1, (sunAlt + 6) / 12));
      const dusk = Math.max(0, Math.min(1, (sunAlt + 18) / 12)) * (1 - day);
      // Mặt đất phủ cả khung, bầu trời là phần trong vòng chân trời.
      g.fillStyle = mix(C.ground, C.bg, 0.35 - 0.25 * day);
      g.fillRect(0, 0, w, hgt);
      const zen = proj(90, 0)!;
      const hor = proj(0, 0)!;
      const grad = g.createLinearGradient(0, zen.y, 0, hor.y);
      const zc = day > 0 ? mix(C.zenithDusk, C.zenithDay, day) : mix(C.zenithNight, C.zenithDusk, dusk);
      const hc = day > 0 ? mix(C.horizonDusk, C.horizonDay, day) : mix(C.horizonNight, C.horizonDusk, dusk);
      grad.addColorStop(0, zc);
      grad.addColorStop(1, hc);
      g.beginPath();
      for (let az = 0; az <= 360; az += 2) {
        const p = proj(0, az);
        if (p) (az ? g.lineTo(p.x, p.y) : g.moveTo(p.x, p.y));
      }
      g.closePath();
      g.fillStyle = grad;
      g.fill();
      const starAlpha = 1 - day * 0.92;

      // Vệt sao.
      // Gộp theo ba mức sáng: mỗi mức một nét vẽ, thay vì một nét cho mỗi sao.
      if (st.trail > 0) {
        g.lineWidth = 1.4;
        const n = Math.min(72, Math.ceil(st.trail * 8));
        for (let b = 0; b < TRAIL_MAGS.length; b++) {
          const lo = b ? TRAIL_MAGS[b - 1] : -Infinity;
          const hi = TRAIL_MAGS[b];
          g.beginPath();
          for (const s of bright) {
            if (s.mag < lo || s.mag >= hi) continue;
            let pen = false;
            for (let i = 0; i <= n; i++) {
              const r = starAt(s, lst - (st.trail * 15.041 * i) / n);
              if (r.alt < 0 || !r.p) {
                pen = false;
                continue;
              }
              if (pen) g.lineTo(r.p.x, r.p.y);
              else g.moveTo(r.p.x, r.p.y);
              pen = true;
            }
          }
          g.strokeStyle = alpha(C.moon, (0.25 + Math.max(0, 3.3 - Math.min(hi, 3.3) + 0.5) * 0.15) * starAlpha);
          g.stroke();
        }
      }

      // Sao nền.
      for (const s of bg) {
        const r = starAt(s, lst);
        if (r.alt < 0 || !r.p) continue;
        disc(g, r.p.x, r.p.y, Math.max(0.7, 3.1 - 0.55 * s.mag), alpha(C.moon, (0.55 + 0.1 * (4.6 - s.mag)) * starAlpha));
      }

      // Ba chòm sao: đường nối, sao, tên. Phần dưới chân trời vẽ mờ, nét đứt.
      const pts = new Map<Asterism, ({ x: number; y: number } | null)[]>();
      const alts = new Map<Asterism, number[]>();
      for (const a of groups) {
        const rs = a.stars.map((s) => starAt(s, lst));
        pts.set(a, rs.map((r) => r.p));
        alts.set(a, rs.map((r) => r.alt));
        for (const [i, j] of a.segs) {
          const p = rs[i].p;
          const q = rs[j].p;
          if (!p || !q) continue;
          const below = rs[i].alt < 0 || rs[j].alt < 0;
          line(g, p.x, p.y, q.x, q.y, alpha(C.figure, below ? 0.45 : 0.9 * starAlpha + 0.1), below ? 1 : 1.6, below ? [4, 4] : null);
        }
        rs.forEach((r, i) => {
          if (!r.p) return;
          const rad = Math.max(1.6, 4.4 - 0.8 * a.stars[i].mag);
          if (r.alt < 0) {
            g.beginPath();
            g.arc(r.p.x, r.p.y, rad, 0, Math.PI * 2);
            g.strokeStyle = alpha(C.moon, 0.5);
            g.lineWidth = 1;
            g.stroke();
          } else disc(g, r.p.x, r.p.y, rad, alpha(C.moon, Math.max(0.35, starAlpha)));
        });
        if (st.names) {
          // Gấu Bé: tên đặt ở phía cái gáo (β, γ), xa sao Bắc Cực để không đè lên tên sao Bắc Cực.
          const vis = (a.id === 'umi' ? rs.slice(1) : rs).filter((r) => r.p);
          if (vis.length) {
            const mx = vis.reduce((s, r) => s + r.p!.x, 0) / vis.length;
            const my = vis.reduce((s, r) => s + r.p!.y, 0) / vis.length;
            const p0 = rs[0].p;
            if (a.id === 'umi' && p0) {
              const dx = mx - p0.x;
              const dy = my - p0.y;
              const d = Math.hypot(dx, dy) || 1;
              label(g, T.names[a.id], mx + (dx / d) * 30, my + (dy / d) * 30, C.figure, 14, 'center', true);
            } else label(g, T.names[a.id], mx, my - 24, C.figure, 14, 'center', true);
          }
        }
      }

      // Đường dóng tìm sao Bắc Cực.
      if (st.guides) {
        const d = pts.get(DIPPER)!;
        const al = d[0];
        const be = d[1];
        if (al && be) {
          const ex = al.x + (al.x - be.x) * 5;
          const ey = al.y + (al.y - be.y) * 5;
          line(g, be.x, be.y, ex, ey, C.accentHi, 2, [6, 5]);
          for (let i = 1; i <= 5; i++) disc(g, al.x + (al.x - be.x) * i, al.y + (al.y - be.y) * i, 2.5, C.accentHi);
          label(g, T.guideDipper, (al.x + ex) / 2, (al.y + ey) / 2 - 14, C.accentHi, 13);
        }
        const c = pts.get(CAS)!;
        const ga = c[2];
        const de = c[3];
        const pol = starAt(POLARIS, lst).p;
        if (ga && de && pol) {
          const mx = (ga.x + de.x) / 2;
          const my = (ga.y + de.y) / 2;
          const len = Math.hypot(de.x - ga.x, de.y - ga.y);
          let nx = -(de.y - ga.y) / len;
          let ny = (de.x - ga.x) / len;
          if ((pol.x - mx) * nx + (pol.y - my) * ny < 0) {
            nx = -nx;
            ny = -ny;
          }
          line(g, mx, my, mx + nx * len * 7, my + ny * len * 7, C.accentHi, 2, [6, 5]);
          label(g, T.guideCas, mx + nx * len * 3.5 + 14 * ny, my + ny * len * 3.5 - 14 * nx, C.accentHi, 13);
        }
      }

      // Sao Bắc Cực.
      const pol = starAt(POLARIS, lst);
      if (pol.p) {
        g.beginPath();
        g.arc(pol.p.x, pol.p.y, 9, 0, Math.PI * 2);
        g.strokeStyle = C.accentHi;
        g.lineWidth = 1.5;
        g.stroke();
        label(g, T.polaris, pol.p.x + 14, pol.p.y - 12, C.text, 14, 'left', true);
      }

      // Hướng trên chân trời.
      const dirs: [number, string][] = [
        [270, G.labs.dirs.w],
        [315, G.labs.dirs.nw],
        [0, G.labs.dirs.n],
        [45, G.labs.dirs.ne],
        [90, G.labs.dirs.e],
      ];
      for (const [az, name] of dirs) {
        const p = proj(0, az);
        if (p && p.x > 10 && p.x < w - 10 && p.y < hgt - 8) label(g, name, p.x, Math.min(hgt - 12, p.y + 16), C.dir, 14, 'center', true);
      }
      // Độ cao sao Bắc Cực: cung từ chân trời lên.
      if (pol.p && hor) {
        line(g, hor.x, hor.y, pol.p.x, pol.p.y, alpha(C.dir, 0.7), 1, [3, 4]);
        label(g, `${vn(pol.alt)}°`, hor.x - 18, (hor.y + pol.p.y) / 2, C.dir, 13, 'right');
      }

      const { d: dd, m } = dayMonth(jd0);
      view.setLabel(fmt(T.aria, { time: hhmm(st.hour), date: ddmm(dd, m), alt: vn(pol.alt) }));
      write('pol', `${vn(pol.alt, 1)}°`);
      write('time', hhmm(st.hour));
      for (const [key, a] of [['uma', DIPPER], ['cas', CAS]] as const) {
        const al = alts.get(a)!;
        const up = al.filter((x) => x > 0).length;
        write(key, up === al.length ? T.status.up : up === 0 ? T.status.down : T.status.part);
      }
      write('sun', sunAlt > 0 ? T.status.day : sunAlt > -12 ? T.status.twilight : T.status.night);
    });

    view.onDrag((x, _y, first) => {
      if (first) dragX = x;
      const dx = x - dragX;
      dragX = x;
      setHour(st.hour - (dx / Math.max(1, view.canvas.clientWidth)) * 8);
    });
    let dragX = 0;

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
