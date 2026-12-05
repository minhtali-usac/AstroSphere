// Bài 5 · Mục II và VI — «Năm của Trái Đất: bốn mùa và hoàng đạo».
//
// Trái: quỹ đạo thật của Trái Đất nhìn từ phía Bắc hoàng đạo, vòng 13 chòm sao hoàng đạo phía ngoài, trục Trái Đất
// luôn nghiêng về một hướng. Phải: Trái Đất nhìn ngang, ánh sáng từ bên trái, vĩ độ được chiếu vuông góc.
//
// Hiệu năng: vòng hoàng đạo, quỹ đạo, bốn ngày đặc biệt và Mặt Trời nằm trong lớp tĩnh (vẽ lại khi Mặt Trời sang
// chòm khác); tia nắng và quả cầu cũng vậy. Vị trí Mặt Trời đọc từ bảng theo ngày (sunOfDay).

import { asinD, cosD, norm360, sinD } from '../../astro/math';
import { h } from '../../ui/dom';
import { fmt, G } from '../text';
import { alpha, arrow, ddmm, disc, duration, label, line, vn, type LabDef } from './core';
import { AU_KM, dayInfo, dayMonth, doyOf, jdOfDay, OBLIQUITY, sunOfDay, ZODIAC, zodiacAt, zodiacMid, type SunDay } from './model';
import { PLACES } from './places';

const T = G.labs.items.seasons;
const DATES = [
  { d: 20, m: 3, key: 'march' },
  { d: 21, m: 6, key: 'june' },
  { d: 23, m: 9, key: 'september' },
  { d: 22, m: 12, key: 'december' },
] as const;
const DASH_SUN = [6, 4];
const DASH_NIGHT = [2, 4];
const DASH_TROPIC = [4, 4];
const DASH_POLAR = [2, 4];
const D2R = Math.PI / 180;

/** Mùa ở bán cầu Bắc theo cách tính thiên văn (từ ngày phân, ngày chí). */
function season(sunLon: number): string {
  const l = norm360(sunLon);
  return l < 90 ? T.seasonNames.spring : l < 180 ? T.seasonNames.summer : l < 270 ? T.seasonNames.autumn : T.seasonNames.winter;
}

const zName = (id: string) => G.labs.zodiac[id as keyof typeof G.labs.zodiac];

export const seasonsLab: LabDef = {
  id: 'seasons',
  lesson: 5,
  game: 'seasons',
  build(kit) {
    const C = kit.colors;
    const st = { doy: doyOf(20, 3), zodiac: true, sight: true };
    const s0: SunDay = { lon: 0, dec: 0, r: 0 };
    // Quỹ đạo (vị trí Trái Đất mỗi 3 ngày), bốn ngày đặc biệt và kinh độ Mặt Trời từng ngày (để kéo chọn ngày).
    const orbit: { x: number; y: number }[] = [];
    for (let d = 1; d < 367; d += 3) {
      const s = sunOfDay(d, s0);
      orbit.push({ x: s.r * cosD(s.lon + 180), y: s.r * sinD(s.lon + 180) });
    }
    const special = DATES.map((d) => {
      const s = sunOfDay(doyOf(d.d, d.m), s0);
      return { key: d.key, x: s.r * cosD(s.lon + 180), y: s.r * sinD(s.lon + 180) };
    });
    const lonOfDay = Float64Array.from({ length: 366 }, (_, d) => sunOfDay(d, s0).lon);

    let cx = 0;
    let cy = 0;
    let ring = 1;
    let sc = 1;
    const geomTop = (w: number, hgt: number) => {
      cx = w / 2;
      cy = hgt / 2;
      ring = Math.min(w, hgt) * 0.44;
      sc = ring * 0.62;
    };
    const X = (x: number) => cx + x * sc;
    const Y = (y: number) => cy - y * sc;

    // Trạng thái dùng cho lớp tĩnh: chòm sau lưng Mặt Trời, chòm giữa đêm, các tên ngày đang bị Trái Đất che.
    const now: SunDay = { lon: 0, dec: 0, r: 0 };
    let zBehind = '';
    let zNight = '';
    let hidden = 0;

    const base = (g: CanvasRenderingContext2D, w: number, hgt: number) => {
      geomTop(w, hgt);
      // Vòng hoàng đạo.
      if (st.zodiac) {
        ZODIAC.forEach((z, i) => {
          const a0 = z.lon;
          const a1 = ZODIAC[(i + 1) % ZODIAC.length].lon + (i === ZODIAC.length - 1 ? 360 : 0);
          g.beginPath();
          g.arc(cx, cy, ring, -a1 * D2R, -a0 * D2R);
          g.arc(cx, cy, ring * 0.86, -a0 * D2R, -a1 * D2R, true);
          g.closePath();
          g.fillStyle = alpha(C.figure, i % 2 ? 0.1 : 0.18);
          g.fill();
          const mid = zodiacMid(i);
          const r = ring * 0.93;
          const behind = zBehind === z.id;
          const night = zNight === z.id;
          if (behind || night) {
            g.fillStyle = alpha(behind ? C.sun : C.earth, 0.28);
            g.fill();
          }
          label(g, zName(z.id), cx + r * cosD(mid), cy - r * sinD(mid), behind ? C.sun : night ? C.text : C.figure, 12, 'center', behind || night);
        });
      }
      // Quỹ đạo và bốn ngày đặc biệt (tên ẩn khi Trái Đất đang ở ngay đó: tên Trái Đất thay chỗ).
      g.beginPath();
      orbit.forEach((p, i) => (i ? g.lineTo(X(p.x), Y(p.y)) : g.moveTo(X(p.x), Y(p.y))));
      g.closePath();
      g.strokeStyle = alpha(C.text, 0.3);
      g.lineWidth = 1.2;
      g.stroke();
      special.forEach((q, k) => {
        disc(g, X(q.x), Y(q.y), 3, alpha(C.text, 0.6));
        if (!(hidden & (1 << k))) label(g, T.dates[q.key], X(q.x * 1.2), Y(q.y * 1.2), C.muted, 12);
      });
      // Mặt Trời.
      const glow = g.createRadialGradient(cx, cy, 0, cx, cy, 34);
      glow.addColorStop(0, alpha(C.sun, 0.55));
      glow.addColorStop(1, alpha(C.sun, 0));
      disc(g, cx, cy, 34, glow);
      disc(g, cx, cy, 14, C.sun);
    };

    const top = kit.view(
      T.orbitAria,
      1,
      (g, w, hgt, layer) => {
        geomTop(w, hgt);
        const s = sunOfDay(st.doy, now);
        zBehind = zodiacAt(s.lon);
        zNight = zodiacAt(s.lon + 180);
        // Trái Đất.
        const el = s.lon + 180;
        const ex = X(s.r * cosD(el));
        const ey = Y(s.r * sinD(el));
        hidden = 0;
        for (let k = 0; k < special.length; k++) if (Math.hypot(X(special[k].x * 1.2) - ex, Y(special[k].y * 1.2) - ey) <= 44) hidden |= 1 << k;
        layer('base');
        const toSun = Math.atan2(cy - ey, cx - ex);
        if (st.sight) {
          const far = ring * 0.88;
          const ux = cosD(s.lon);
          const uy = -sinD(s.lon);
          line(g, ex, ey, cx + ux * far, cy + uy * far, alpha(C.sun, 0.7), 1.5, DASH_SUN);
          line(g, ex, ey, ex - ux * (far - s.r * sc) * 0.95, ey - uy * (far - s.r * sc) * 0.95, alpha(C.earth, 0.7), 1.5, DASH_NIGHT);
        }
        const er = 11;
        disc(g, ex, ey, er, C.night);
        g.beginPath();
        g.arc(ex, ey, er, toSun - Math.PI / 2, toSun + Math.PI / 2);
        g.closePath();
        g.fillStyle = C.earth;
        g.fill();
        // Trục: đầu Bắc nghiêng về phía kinh độ hoàng đạo 90° (hướng Mặt Trời ngày hạ chí).
        const tl = 26;
        arrow(g, ex, ey + tl * 0.55, ex, ey - tl, C.axis, 2, 7);
        label(g, G.labs.ui.northShort, ex + 10, ey - tl - 4, C.axis, 13, 'left', true);
        label(g, T.earth, ex, ey + er + 14, C.text, 13);
        const { d, m } = dayMonth(jdOfDay(st.doy));
        top.setLabel(fmt(T.aria, { date: ddmm(d, m), behind: zName(zBehind) }));
        write('date', ddmm(d, m));
        // Ngày diễn ra hạ chí, phân, đông chí tính là ngày đầu mùa mới (vị trí lấy lúc 0 giờ nên lệch tối đa 1°).
        write('season', season(s.lon + 0.6));
        write('behind', zName(zBehind));
        write('night', zName(zNight));
        write('dist', fmt(T.million, { n: vn((s.r * AU_KM) / 1e6, 1) }));
        const dec = asinD(sinD(OBLIQUITY) * sinD(s.lon));
        write('sub', fmt(dec >= 0 ? T.latN : T.latS, { a: vn(Math.abs(dec), 1) }));
        write('hn', duration(dayInfo(PLACES.hn.lat, dec).hours));
      },
      'main',
      { base: { key: () => `${st.zodiac}|${zBehind}|${zNight}|${hidden}`, draw: base } },
    );
    top.onDrag((x, y) => {
      const a = norm360((Math.atan2(cy - y, x - cx) * 180) / Math.PI - 180);
      // Tìm ngày có kinh độ Mặt Trời gần a nhất.
      let best = 1;
      let bd = 999;
      for (let d = 1; d <= 365; d++) {
        const diff = Math.abs(norm360(lonOfDay[d] - a + 180) - 180);
        if (diff < bd) {
          bd = diff;
          best = d;
        }
      }
      if (best !== Math.round(st.doy)) date.set(best);
    });

    // Trái Đất nhìn ngang. Tia nắng và quả cầu (nửa sáng bên trái) không đổi: lớp tĩnh.
    const sideGeom = (w: number, hgt: number) => ({ R: Math.min(w, hgt) * 0.32, ox: w * 0.56, oy: hgt * 0.52 });
    const globe = (g: CanvasRenderingContext2D, w: number, hgt: number) => {
      const { R, ox, oy } = sideGeom(w, hgt);
      for (let i = -3; i <= 3; i++) {
        const y = oy + i * R * 0.32;
        arrow(g, 8, y, ox - R * 1.25, y, alpha(C.sun, 0.75), 1.5, 7);
      }
      label(g, T.sunlight, 10, oy - R * 1.25, C.sun, 13, 'left');
      disc(g, ox, oy, R, C.night);
      g.beginPath();
      g.arc(ox, oy, R, Math.PI / 2, (3 * Math.PI) / 2);
      g.closePath();
      g.fillStyle = C.earth;
      g.fill();
    };
    const side = kit.view(
      T.globeAria,
      1,
      (g, w, hgt, layer) => {
        layer('globe');
        const s = sunOfDay(st.doy, now);
        const dec = asinD(sinD(OBLIQUITY) * sinD(s.lon));
        // Góc nghiêng trục trong mặt phẳng hình: về phía Mặt Trời (trái) bằng xích vĩ Mặt Trời (gần đúng).
        const tilt = dec * D2R;
        const { R, ox, oy } = sideGeom(w, hgt);
        const ux = Math.cos(tilt);
        const uy = -Math.sin(tilt);
        // Vĩ tuyến (nhìn gần như cạnh bên: đoạn thẳng vuông góc với trục).
        // Nhãn vĩ tuyến: dây cung dài thì ghi bên trong nửa đêm (canh phải), ngắn thì ghi bên ngoài, để chữ không tràn khung.
        const lat = (phi: number, color: string, wdt: number, dash: number[] | null, text?: string, below = false) => {
          const r = R * cosD(phi);
          const yOff = R * sinD(phi);
          const mx = ox - yOff * Math.sin(tilt);
          const my = oy - yOff * Math.cos(tilt);
          line(g, mx - ux * r, my - uy * r, mx + ux * r, my + uy * r, color, wdt, dash);
          if (!text) return;
          const ex = mx + ux * r;
          const ey = my + uy * r;
          if (r > R * 0.7) label(g, text, ex - 6, ey + (below ? 11 : -9), color, 12, 'right');
          else label(g, text, ex + 6, ey, color, 12, 'left');
        };
        lat(0, alpha(C.text, 0.8), 1.2, null, T.lines.equator, true);
        lat(OBLIQUITY, alpha(C.text, 0.45), 1, DASH_TROPIC, T.lines.tropicN);
        lat(-OBLIQUITY, alpha(C.text, 0.45), 1, DASH_TROPIC, T.lines.tropicS);
        lat(90 - OBLIQUITY, alpha(C.text, 0.35), 1, DASH_POLAR, T.lines.arctic);
        lat(-(90 - OBLIQUITY), alpha(C.text, 0.35), 1, DASH_POLAR);
        lat(PLACES.hn.lat, C.accentHi, 2, null, T.lines.hanoi, true);
        // Trục.
        const ax = Math.sin(tilt);
        const ay = Math.cos(tilt);
        line(g, ox + ax * R * 1.3, oy + ay * R * 1.3, ox - ax * R * 1.3, oy - ay * R * 1.3, C.axis, 2);
        label(g, G.labs.ui.northShort, ox - ax * R * 1.4, oy - ay * R * 1.4 - 6, C.axis, 14, 'center', true);
        // Ranh giới ngày – đêm.
        line(g, ox, oy - R, ox, oy + R, alpha(C.bg, 0.8), 2);
        // Điểm được chiếu vuông góc (trên mép trái, vĩ độ = xích vĩ Mặt Trời).
        disc(g, ox - R, oy, 5, C.sun);
        label(g, fmt(T.overhead, { a: vn(Math.abs(dec), 1), h: dec >= 0 ? G.labs.ui.northShort : G.labs.ui.southShort }), 10, oy - R * 1.25 + 18, C.sun, 12, 'left', true);
        label(g, T.day, ox - R * 0.5, oy + R + 18, C.text, 13);
        label(g, T.night, ox + R * 0.5, oy + R + 18, C.muted, 13);
        side.setLabel(fmt(T.globeAriaNow, { a: vn(Math.abs(dec), 1) }));
      },
      'side',
      { globe: { key: () => 0, draw: globe } },
    );

    const player = kit.player({
      speeds: [
        { id: '15', label: T.speeds.slow },
        { id: '40', label: T.speeds.normal },
        { id: '100', label: T.speeds.fast },
      ],
      speed: '40',
      tick: (dt, sp) => {
        st.doy = ((st.doy - 1 + dt * Number(sp)) % 365) + 1;
        date.set(Math.round(st.doy), false);
      },
    });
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
      ...DATES.map((d) => kit.button(T.dates[d.key], () => date.set(doyOf(d.d, d.m)))),
      kit.button(T.perihelion, () => date.set(doyOf(3, 1))),
    );
    const zod = kit.toggle(T.zodiacToggle, st.zodiac, (v) => (st.zodiac = v));
    const sight = kit.toggle(T.sightToggle, st.sight, (v) => (st.sight = v));
    kit.group(G.labs.ui.time, date.el, quick);
    kit.group(G.labs.ui.display, zod.el, sight.el);
    const write = kit.readouts([
      { key: 'date', label: T.ro.date },
      { key: 'season', label: T.ro.season },
      { key: 'sub', label: T.ro.sub },
      { key: 'hn', label: T.ro.hn },
      { key: 'dist', label: T.ro.dist },
      { key: 'behind', label: T.ro.behind },
      { key: 'night', label: T.ro.night },
    ]);

    const preset = (doy: number, play = false) => {
      date.set(doy);
      player.play(play && !kit.reduced);
    };
    kit.steps(T.steps, [
      { apply: () => preset(doyOf(20, 3), true) },
      { apply: () => preset(doyOf(21, 6)) },
      { apply: () => preset(doyOf(22, 12)) },
      { apply: () => preset(doyOf(3, 1)) },
      { apply: () => preset(doyOf(21, 6)) },
    ]);
  },
};
