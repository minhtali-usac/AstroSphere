// Bài 5 · Mục III và VI — «Một tháng của Mặt Trăng».
//
// Ba hình liên kết: quỹ đạo nhìn từ phía Bắc (ánh sáng từ bên trái, người quan sát trên Trái Đất quay theo giờ),
// hình Trăng nhìn từ Trái Đất, và bầu trời phía Nam lúc đó ở Hà Nội. Mô hình đơn giản: quỹ đạo tròn, Mặt Trăng và
// Mặt Trời đi trên xích đạo trời (như ngày xuân phân), nên giờ mọc, lặn chỉ gần đúng.
//
// Hiệu năng: tia nắng, quỹ đạo, Trái Đất, mặt đất và tên hướng nằm trong lớp tĩnh; phần sáng của Trăng vẽ thẳng
// lên canvas (litMoon), không tạo Path2D mỗi khung hình.

import { cosD, norm360, sinD } from '../../astro/math';
import { fmt, G } from '../text';
import { alpha, arrow, clamp01, disc, hhmm, label, line, litMoon, mix, NO_DASH, TAU, vn, type LabDef } from './core';
import { altAz, SYNODIC } from './model';
import { PLACES } from './places';

const T = G.labs.items.moon;
const LAT = PLACES.hn.lat;
const DASH_ORBIT = [3, 5];
const DASH_LINK = [2, 4];

/** Tên hình Trăng theo ly giác (8 vị trí như Hình 5.16). */
export const phaseName = (e: number) => G.games.moon.phases[Math.round(norm360(e) / 45) % 8];

export const moonLab: LabDef = {
  id: 'moon',
  lesson: 5,
  game: 'moon',
  build(kit) {
    const C = kit.colors;
    const st = { age: 3, hour: 18.5, noSpin: false };
    const elong = () => (st.age / SYNODIC) * 360;
    let ex = 0;
    let ey = 0;
    let orR = 1;
    const geomOrbit = (w: number, hgt: number) => {
      ex = w * 0.56;
      ey = hgt / 2;
      orR = Math.min(w * 0.38, hgt * 0.4);
    };

    // Tia nắng từ bên trái, quỹ đạo, tám vị trí mốc, Trái Đất (nửa ngày bên trái).
    const orbitBase = (g: CanvasRenderingContext2D, w: number, hgt: number) => {
      geomOrbit(w, hgt);
      for (let i = -3; i <= 3; i++) arrow(g, 6, ey + i * orR * 0.3, Math.min(ex - orR - 28, 70), ey + i * orR * 0.3, alpha(C.sun, 0.7), 1.4, 6);
      label(g, T.sunlight, 8, 16, C.sun, 13, 'left');
      g.beginPath();
      g.arc(ex, ey, orR, 0, TAU);
      g.strokeStyle = alpha(C.text, 0.25);
      g.setLineDash(DASH_ORBIT);
      g.lineWidth = 1;
      g.stroke();
      g.setLineDash(NO_DASH);
      for (let k = 0; k < 8; k++) {
        const a = 180 + k * 45;
        disc(g, ex + orR * cosD(a), ey - orR * sinD(a), 2, alpha(C.text, 0.35));
      }
      const er = orR * 0.17;
      disc(g, ex, ey, er, C.night);
      g.beginPath();
      g.arc(ex, ey, er, Math.PI / 2, (3 * Math.PI) / 2);
      g.closePath();
      g.fillStyle = C.earth;
      g.fill();
    };

    const orbit = kit.view(
      T.orbitAria,
      1.15,
      (g, w, hgt, layer) => {
        geomOrbit(w, hgt);
        layer('base');
        const e = elong();
        // Người quan sát theo giờ.
        const er = orR * 0.17;
        const ob = 180 + 15 * (st.hour - 12);
        const ox = ex + er * cosD(ob);
        const oy = ey - er * sinD(ob);
        disc(g, ox, oy, 4.5, C.accentHi);
        line(g, ox - 16 * sinD(ob), oy - 16 * cosD(ob), ox + 16 * sinD(ob), oy + 16 * cosD(ob), alpha(C.accentHi, 0.8), 1.5);
        label(g, T.you, ox + 18 * cosD(ob), oy - 18 * sinD(ob), C.accentHi, 12);
        // Mặt Trăng: nửa sáng luôn quay về Mặt Trời.
        const ma = 180 + e;
        const mx = ex + orR * cosD(ma);
        const my = ey - orR * sinD(ma);
        const mr = orR * 0.1;
        disc(g, mx, my, mr, mix(C.night, C.moon, 0.15));
        g.beginPath();
        g.arc(mx, my, mr, Math.PI / 2, (3 * Math.PI) / 2);
        g.closePath();
        g.fillStyle = C.moon;
        g.fill();
        // Dấu "mặt" của Mặt Trăng: quay về Trái Đất (tự quay đồng bộ) hoặc giữ hướng cố định.
        const face = st.noSpin ? 0 : ma + 180;
        disc(g, mx + mr * 0.62 * cosD(face), my - mr * 0.62 * sinD(face), mr * 0.24, C.accent);
        line(g, ex, ey, mx, my, alpha(C.moon, 0.25), 1, DASH_LINK);
        label(g, fmt(T.ageShort, { n: vn(st.age, 1) }), mx, my - mr - 12, C.text, 13, 'center', true);
        orbit.setLabel(fmt(T.aria, { age: vn(st.age, 1), name: phaseName(e) }));
      },
      'main',
      { base: { key: () => 0, draw: orbitBase } },
    );
    orbit.onDrag((x, y) => {
      const a = norm360((Math.atan2(ey - y, x - ex) * 180) / Math.PI - 180);
      age.set(Math.round((a / 360) * SYNODIC * 10) / 10);
    });

    const shapeGeom = (w: number, hgt: number) => ({ r: Math.min(w, hgt) * 0.34, cx: w / 2, cy: hgt / 2 + 6 });
    kit.view(
      T.shapeAria,
      1,
      (g, w, hgt, layer) => {
        layer('disc');
        const { r, cx, cy } = shapeGeom(w, hgt);
        litMoon(g, cx, cy, r, elong(), C.moon);
        label(g, phaseName(elong()), cx, hgt - 16, C.text, 14, 'center', true);
      },
      'shape',
      {
        disc: {
          key: () => 0,
          draw: (g, w, hgt) => {
            const { r, cx, cy } = shapeGeom(w, hgt);
            label(g, T.seen, cx, 16, C.muted, 13);
            disc(g, cx, cy, r, mix(C.night, C.moon, 0.12));
          },
        },
      },
    );

    // Bầu trời phía Nam ở Hà Nội: Đông bên trái, Tây bên phải.
    const DIRS = [
      [90, G.labs.dirs.e],
      [135, G.labs.dirs.se],
      [180, G.labs.dirs.s],
      [225, G.labs.dirs.sw],
      [270, G.labs.dirs.w],
    ] as const;
    const sky = kit.view(
      T.skyAria,
      2.6,
      (g, w, hgt, layer) => {
        const e = elong();
        const ha = 15 * (st.hour - 12);
        const sunP = altAz(0, ha, LAT);
        const moonP = altAz(0, ha - e, LAT);
        const day = clamp01((sunP.alt + 6) / 12);
        const gy = hgt - 26;
        const X = (az: number) => ((az - 60) / 240) * w;
        const Y = (alt: number) => gy - (alt / 90) * (gy - 10);
        const grad = g.createLinearGradient(0, 0, 0, gy);
        grad.addColorStop(0, mix(C.zenithNight, C.zenithDay, day));
        grad.addColorStop(1, mix(C.horizonNight, C.horizonDay, day));
        g.fillStyle = grad;
        g.fillRect(0, 0, w, gy);
        layer('ground');
        const vis = (p: { alt: number; az: number }) => !(p.alt < -2 || p.az < 60 || p.az > 300);
        if (vis(sunP)) disc(g, X(sunP.az), Y(Math.max(0, sunP.alt)), 12, C.sun);
        const moonUp = vis(moonP);
        if (moonUp) {
          const x = X(moonP.az);
          const y = Y(Math.max(0, moonP.alt));
          disc(g, x, y, 11, mix(C.night, C.moon, 0.2));
          litMoon(g, x, y, 11, e, C.moon);
        }
        label(g, fmt(T.skyTitle, { t: hhmm(st.hour) }), 8, 14, C.text, 13, 'left', true);
        if (!moonUp) label(g, T.moonDown, w - 8, 14, C.muted, 13, 'right');
        sky.setLabel(fmt(T.skyAriaNow, { t: hhmm(st.hour), alt: vn(Math.max(0, moonP.alt)) }));

        const rise = 6 + e / 15;
        write('age', fmt(T.days, { n: vn(st.age, 1) }));
        write('lunar', fmt(T.lunarDay, { n: Math.min(30, Math.floor(st.age) + 1) }));
        write('name', phaseName(e));
        write('lit', `${Math.round(((1 - cosD(e)) / 2) * 100)}%`);
        write('rise', hhmm(rise));
        write('set', hhmm(rise + 12));
        write('now', moonP.alt > 0 ? fmt(T.nowUp, { a: vn(moonP.alt) }) : T.nowDown);
      },
      'sky',
      {
        ground: {
          key: () => 0,
          draw: (g, w, hgt) => {
            const gy = hgt - 26;
            g.fillStyle = C.ground;
            g.fillRect(0, gy, w, hgt - gy);
            line(g, 0, gy, w, gy, C.horizon, 2);
            for (const [az, name] of DIRS) label(g, name, ((az - 60) / 240) * w, gy + 13, C.dir, 13, 'center', true);
          },
        },
      },
    );

    const player = kit.player({
      speeds: [
        { id: 'd1', label: T.speeds.day1 },
        { id: 'd4', label: T.speeds.day4 },
        { id: 'h', label: T.speeds.hours },
      ],
      speed: 'd1',
      tick: (dt, sp) => {
        if (sp === 'h') {
          st.hour = (st.hour + dt * 2) % 24;
          st.age = (st.age + (dt * 2) / 24) % SYNODIC;
          hour.set(Math.round(st.hour * 4) / 4, false);
        } else st.age = (st.age + dt * (sp === 'd1' ? 1 : 4)) % SYNODIC;
        age.set(Math.round(st.age * 10) / 10, false);
      },
    });
    const age = kit.slider({ label: T.age, min: 0, max: 29.5, step: 0.1, value: st.age, format: (v) => fmt(T.lunarDay, { n: Math.min(30, Math.floor(v) + 1) }), onInput: (v) => (st.age = v) });
    const hour = kit.slider({ label: T.hour, min: 0, max: 24, step: 0.25, value: st.hour, format: hhmm, onInput: (v) => (st.hour = v % 24) });
    const spin = kit.toggle(T.noSpin, st.noSpin, (v) => (st.noSpin = v));
    kit.group(G.labs.ui.time, age.el, hour.el);
    kit.group(T.whatIf, spin.el);
    const write = kit.readouts([
      { key: 'age', label: T.ro.age },
      { key: 'lunar', label: T.ro.lunar },
      { key: 'name', label: T.ro.name },
      { key: 'lit', label: T.ro.lit },
      { key: 'rise', label: T.ro.rise },
      { key: 'set', label: T.ro.set },
      { key: 'now', label: T.ro.now },
    ]);

    const preset = (o: { age: number; hour: number; noSpin?: boolean; play?: boolean; speed?: string }) => {
      age.set(o.age);
      hour.set(o.hour);
      spin.set(!!o.noSpin);
      player.play(!!o.play && !kit.reduced);
    };
    kit.steps(T.steps, [
      { apply: () => preset({ age: 1.5, hour: 18.5, play: true }) },
      { apply: () => preset({ age: 0, hour: 12 }) },
      { apply: () => preset({ age: 7.4, hour: 18.5 }) },
      { apply: () => preset({ age: 14.8, hour: 18.5 }) },
      { apply: () => preset({ age: 22.1, hour: 6 }) },
      { apply: () => preset({ age: 3, hour: 18.5, noSpin: true, play: true }) },
    ]);
  },
};
