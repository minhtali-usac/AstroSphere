// Bài 6 — «Nhật thực và nguyệt thực».
//
// Mặt Trăng, Mặt Trời thật (Meeus, JPL) năm 2026–2027. Trái: nhìn từ phía Bắc, Mặt Trời luôn ở bên trái (khung quay
// theo Trái Đất), bóng Trái Đất, quỹ đạo nghiêng 5° của Mặt Trăng với đường nút. Phải: nhìn từ Trái Đất quanh lúc
// Trăng mới (đĩa Mặt Trời) hoặc Trăng tròn (bóng Trái Đất), đúng tỉ lệ. Dưới: các lần Trăng mới, Trăng tròn và các
// lần thực trong hai năm — chúng dồn vào hai «mùa thực» mỗi năm.
//
// Hiệu năng: vị trí Mặt Trăng (chuỗi Meeus, tốn nhất trong các mô hình) mỗi giờ tính một lần rồi nhớ lại; mùa thực
// tính một lần khi mở; dòng thời gian, tia nắng, bóng Trái Đất nằm trong lớp tĩnh.

import { cosD, norm180, norm360, sinD } from '../../astro/math';
import { h } from '../../ui/dom';
import { fmt, G } from '../text';
import { alpha, ddmm, disc, hhmm, label, line, mix, NO_DASH, vn, type LabDef } from './core';
import { dayMonth, jdOf, lunarEclipse, moon, moonAge, nextEclipse, nextPhase, shadow, solarEclipse, sun, type EclipseKind } from './model';

const T = G.labs.items.eclipse;
const START = jdOf(2026, 1, 1) - 7 / 24; // 0 giờ ngày 1/1/2026 giờ Việt Nam
const DAYS = 730;
/** Giờ Việt Nam (UTC+7). */
const VN = 7 / 24;
const HOURS = DAYS * 24;
const DASH_BELOW = [5, 5];
const DASH_NODE = [8, 5];
const DASH_PATH = [3, 4];

/** Kinh độ nút lên trung bình của quỹ đạo Mặt Trăng (độ). */
const node = (jd: number) => norm360(125.0445 - 1934.1363 * ((jd - 2451545) / 36525));
/** Góc giữa đường nút và hướng Mặt Trời (0…90°): dưới 18° là «mùa thực». */
const nodeSep = (jd: number, sunLon: number) => Math.abs(norm180(norm180(node(jd) - sunLon) * 2) / 2);

interface Syz {
  t: number;
  full: boolean;
  kind: EclipseKind;
}

export function stamp(jd: number): string {
  const v = jd + VN;
  const { d, m, y } = dayMonth(v);
  const frac = (v + 0.5) % 1;
  return `${ddmm(d, m)}/${y} ${hhmm(frac * 24)}`;
}

export const eclipseLab: LabDef = {
  id: 'eclipse',
  lesson: 6,
  build(kit) {
    const C = kit.colors;
    const st = { t: 0 };
    const syz: Syz[] = [];
    for (const full of [false, true]) {
      let jd = START - 1;
      for (;;) {
        jd = nextPhase(jd + 0.5, full ? 180 : 0);
        if (jd > START + DAYS) break;
        const m = moon(jd);
        syz.push({ t: jd - START, full, kind: full ? lunarEclipse(m) : solarEclipse(m) });
      }
    }
    syz.sort((a, b) => a.t - b.t);
    // Mùa thực: các đoạn ngày [từ, tới) khi đường nút gần hướng Mặt Trời.
    const seasons: [number, number][] = [];
    for (let t = 0; t < DAYS; t++) {
      if (nodeSep(START + t, sun(START + t).lon) >= 18) continue;
      const last = seasons[seasons.length - 1];
      if (last && last[1] === t) last[1] = t + 1;
      else seasons.push([t, t + 1]);
    }
    // Vị trí Mặt Trăng (kinh độ, vĩ độ hoàng đạo) mỗi giờ tròn, từ một ngày trước tới một ngày sau hai năm: tính khi
    // cần rồi nhớ lại, nên khi chạy mỗi khung hình chỉ tính thêm tối đa vài giờ mới.
    const PAD = 25;
    const mLon = new Float64Array(HOURS + 2 * PAD).fill(NaN);
    const mLat = new Float64Array(HOURS + 2 * PAD);
    /** Chỉ số trong mLon, mLat của giờ tròn thứ i (tính từ START). */
    const hourIdx = (i: number) => {
      const k = Math.max(0, Math.min(mLon.length - 1, i + PAD));
      if (Number.isNaN(mLon[k])) {
        const q = moon(START + (k - PAD) / 24);
        mLon[k] = q.lon;
        mLat[k] = q.lat;
      }
      return k;
    };
    const kindName = (s: { full: boolean; kind: EclipseKind }) => (s.kind ? ((s.full ? T.lunarKinds : T.solarKinds) as Record<string, string>)[s.kind] ?? '' : '');
    const jd = () => START + st.t;

    const topGeom = (w: number, hgt: number) => {
      const orR = Math.min(w * 0.3, hgt * 0.38);
      return { ex: w * 0.42, ey: hgt * 0.5, orR, er: orR * 0.13 };
    };
    // Ánh sáng từ bên trái; bóng nửa tối và bóng tối (phóng to cho dễ thấy).
    const topBase = (g: CanvasRenderingContext2D, w: number, hgt: number) => {
      const { ex, ey, orR, er } = topGeom(w, hgt);
      label(g, T.sunlight, 8, 16, C.sun, 13, 'left');
      for (let i = -2; i <= 2; i++) line(g, 4, ey + i * orR * 0.4, ex - orR - 20, ey + i * orR * 0.4, alpha(C.sun, 0.35), 1);
      const Lu = orR * 3.6;
      g.beginPath();
      g.moveTo(ex, ey - er);
      g.lineTo(w, ey - er - (w - ex) * 0.12);
      g.lineTo(w, ey + er + (w - ex) * 0.12);
      g.lineTo(ex, ey + er);
      g.closePath();
      g.fillStyle = alpha(C.penumbra, 0.35);
      g.fill();
      g.beginPath();
      g.moveTo(ex, ey - er);
      g.lineTo(ex + Lu, ey);
      g.lineTo(ex, ey + er);
      g.closePath();
      g.fillStyle = alpha(C.umbra, 0.85);
      g.fill();
      label(g, T.umbra, ex + orR * 1.45, ey, C.muted, 12, 'left');
    };

    const top = kit.view(
      T.topAria,
      1.15,
      (g, w, hgt, layer) => {
        layer('base');
        const now = jd();
        const m = moon(now);
        const { ex, ey, orR, er } = topGeom(w, hgt);
        // Quỹ đạo: nửa phía trên hoàng đạo (nét liền) và nửa phía dưới (nét đứt).
        const nodeAng = 180 + norm180(node(now) - m.sunLon);
        for (let k = 0; k < 2; k++) {
          const above = k === 0;
          g.beginPath();
          const a0 = (-(nodeAng + (above ? 0 : 180)) * Math.PI) / 180;
          g.arc(ex, ey, orR, a0, a0 - Math.PI, true);
          g.strokeStyle = alpha(C.moon, above ? 0.6 : 0.35);
          g.lineWidth = above ? 1.6 : 1.2;
          g.setLineDash(above ? NO_DASH : DASH_BELOW);
          g.stroke();
          g.setLineDash(NO_DASH);
        }
        const nx = cosD(nodeAng);
        const ny = -sinD(nodeAng);
        line(g, ex - nx * orR * 1.15, ey - ny * orR * 1.15, ex + nx * orR * 1.15, ey + ny * orR * 1.15, alpha(C.accentHi, 0.75), 1.5, DASH_NODE);
        label(g, T.nodeUp, ex + nx * orR * 1.24, ey + ny * orR * 1.24, C.accentHi, 12);
        label(g, T.nodeDown, ex - nx * orR * 1.24, ey - ny * orR * 1.24, C.accentHi, 12);
        // Trái Đất.
        disc(g, ex, ey, er, C.night);
        g.beginPath();
        g.arc(ex, ey, er, Math.PI / 2, (3 * Math.PI) / 2);
        g.closePath();
        g.fillStyle = C.earth;
        g.fill();
        // Mặt Trăng.
        const ma = 180 + m.phase;
        const mx = ex + orR * cosD(ma);
        const my = ey - orR * sinD(ma);
        const mr = er * 0.45;
        disc(g, mx, my, mr, mix(C.night, C.moon, 0.2));
        g.beginPath();
        g.arc(mx, my, mr, Math.PI / 2, (3 * Math.PI) / 2);
        g.closePath();
        g.fillStyle = C.moon;
        g.fill();
        label(g, fmt(T.beta, { b: `${m.lat >= 0 ? '+' : '−'}${vn(Math.abs(m.lat), 1)}` }), mx, my - mr - 12, C.text, 12, 'center', true);
        label(g, m.lat >= 0 ? T.above : T.below, mx, my + mr + 12, C.muted, 12);
        const sep = nodeSep(now, m.sunLon);
        if (sep < 18) label(g, T.season, w - 8, 16, C.accentHi, 13, 'right', true);
        const when = stamp(now);
        top.setLabel(fmt(T.aria, { t: when, b: vn(m.lat, 1) }));
        const age = moonAge(m.phase);
        write('time', when);
        write('age', fmt(T.lunarDay, { n: Math.min(30, Math.floor(age) + 1) }));
        write('beta', `${m.lat >= 0 ? '+' : '−'}${vn(Math.abs(m.lat), 2)}°`);
        write('node', `${vn(sep)}°`);
        let near = syz[0];
        for (const s of syz) if (Math.abs(s.t - st.t) < Math.abs(near.t - st.t)) near = s;
        const nd = dayMonth(START + near.t + VN);
        write('near', `${near.full ? T.full : T.newMoon} ${ddmm(nd.d, nd.m)}: ${near.kind ? kindName(near) : T.none}`);
      },
      'main',
      { base: { key: () => 0, draw: topBase } },
    );

    // Nhìn từ Trái Đất quanh lúc Trăng mới / Trăng tròn. Nền, tiêu đề, hướng, thang 1° chỉ đổi giữa hai trường hợp.
    let fullNow = false;
    const closeBase = (g: CanvasRenderingContext2D, w: number, hgt: number) => {
      const k = Math.min(w, hgt) / 6.2;
      g.fillStyle = fullNow ? C.zenithNight : mix(C.zenithDay, C.zenithNight, 0.3);
      g.fillRect(0, 0, w, hgt);
      label(g, fullNow ? T.closeFull : T.closeNew, 8, 14, C.text, 13, 'left', true);
      label(g, G.labs.dirs.e, 8, hgt - 12, C.dir, 12, 'left', true);
      label(g, G.labs.dirs.w, w - 8, hgt - 12, C.dir, 12, 'right', true);
      line(g, w - 8 - k, 30, w - 8, 30, C.subtle, 1.5);
      label(g, '1°', w - 8 - k / 2, 40, C.subtle, 12);
    };
    const close = kit.view(
      T.closeAria,
      1,
      (g, w, hgt, layer) => {
        const now = jd();
        const m = moon(now);
        const full = Math.abs(norm180(m.phase - 180)) < 90;
        fullNow = full;
        layer('base');
        const sh = shadow(m);
        const cx = w / 2;
        const cy = hgt / 2 + 8;
        const k = Math.min(w, hgt) / 6.2; // px mỗi độ
        const center = full ? m.sunLon + 180 : m.sunLon;
        const PX = (lon: number, lat: number) => cx - norm180(lon - center) * cosD(lat) * k;
        const PY = (lat: number) => cy - lat * k;
        if (full) {
          disc(g, cx, cy, sh.penumbra * k, alpha(C.penumbra, 0.45));
          disc(g, cx, cy, sh.umbra * k, alpha(C.umbra, 0.9));
          label(g, T.umbra, cx, cy + sh.umbra * k + 12, C.muted, 12);
        } else {
          const glow = g.createRadialGradient(cx, cy, 0, cx, cy, sh.sunR * k * 3);
          glow.addColorStop(0, alpha(C.sun, 0.6));
          glow.addColorStop(1, alpha(C.sun, 0));
          disc(g, cx, cy, sh.sunR * k * 3, glow);
          disc(g, cx, cy, sh.sunR * k, C.sun);
        }
        // Đường đi của Mặt Trăng ±1 ngày (các giờ tròn quanh lúc này).
        const h0 = Math.round(st.t * 24);
        g.beginPath();
        for (let i = -24; i <= 24; i++) {
          const j = hourIdx(h0 + i);
          const lon = mLon[j];
          const lat = mLat[j];
          if (i === -24) g.moveTo(PX(lon, lat), PY(lat));
          else g.lineTo(PX(lon, lat), PY(lat));
        }
        g.strokeStyle = alpha(C.moon, 0.35);
        g.lineWidth = 1;
        g.setLineDash(DASH_PATH);
        g.stroke();
        g.setLineDash(NO_DASH);
        const px = PX(m.lon, m.lat);
        const py = PY(m.lat);
        const r = sh.moonR * k;
        const off = Math.hypot(px - cx, py - cy) / k;
        if (px > -r && px < w + r && py > -r && py < hgt + r) {
          if (full) {
            const inUmbra = Math.max(0, Math.min(1, (sh.umbra + sh.moonR - off) / (2 * sh.moonR)));
            const inPen = Math.max(0, Math.min(1, (sh.penumbra + sh.moonR - off) / (2 * sh.moonR)));
            disc(g, px, py, r, mix(C.moon, C.blood, Math.min(1, inUmbra * 1.1)));
            if (inPen > 0 && inUmbra < 1) disc(g, px, py, r, alpha(C.bg, 0.25 * inPen));
          } else disc(g, px, py, r, alpha(C.night, 0.97));
        } else label(g, fmt(T.away, { d: vn(off, 1) }), cx, hgt - 34, C.muted, 13);
        const kind = full ? lunarEclipse(m) : solarEclipse(m);
        const near = Math.abs(norm180(m.phase - (full ? 180 : 0))) < 6;
        if (near && kind) label(g, kindName({ full, kind }), cx, 32, C.accentHi, 14, 'center', true);
        close.setLabel(fmt(T.closeAriaNow, { d: vn(off, 1) }));
      },
      'side',
      { base: { key: () => (fullNow ? 1 : 0), draw: closeBase } },
    );

    // Dòng thời gian hai năm: cố định, chỉ vạch «bây giờ» di chuyển.
    const TL = 10;
    const TX = (t: number, w: number) => TL + (t / DAYS) * (w - 2 * TL);
    const timeline = (g: CanvasRenderingContext2D, w: number, hgt: number) => {
      const yN = hgt * 0.36;
      const yF = hgt * 0.64;
      // Tên hai hàng đặt xa hơn nhãn ngày (± 18 px) để không đè lên nhau.
      label(g, T.rowNew, TL, yN - 34, C.muted, 12, 'left');
      label(g, T.rowFull, TL, yF + 34, C.muted, 12, 'left');
      // Mùa thực: đường nút gần hướng Mặt Trời.
      g.fillStyle = alpha(C.accent, 0.1);
      for (const [a, b] of seasons) g.fillRect(TX(a, w), 0, TX(b, w) - TX(a, w) + 0.5, hgt);
      for (const [y, m] of [
        [2026, 1],
        [2026, 7],
        [2027, 1],
        [2027, 7],
      ]) {
        const t = jdOf(y, m, 1) - START;
        line(g, TX(t, w), hgt * 0.5 - 4, TX(t, w), hgt * 0.5 + 4, C.subtle, 1);
        label(g, `${m}/${y}`, TX(t, w) + 3, hgt * 0.5, C.subtle, 12, 'left');
      }
      for (const s of syz) {
        const x = TX(s.t, w);
        const y = s.full ? yF : yN;
        if (s.kind) {
          disc(g, x, y, 7, s.full ? C.blood : C.sun);
          const { d, m } = dayMonth(START + s.t + VN);
          label(g, ddmm(d, m), x, s.full ? y + 18 : y - 18, s.full ? C.text : C.sun, 12, 'center', true);
        } else disc(g, x, y, 2.5, s.full ? alpha(C.moon, 0.7) : alpha(C.text, 0.35));
      }
    };
    const line2 = kit.view(
      T.timelineAria,
      4.2,
      (g, w, hgt, layer) => {
        layer('base');
        line(g, TX(st.t, w), 0, TX(st.t, w), hgt, C.accentHi, 1.5);
      },
      'chart',
      { base: { key: () => 0, draw: timeline } },
    );
    line2.onDrag((x) => {
      const w = line2.canvas.clientWidth;
      date.set(Math.max(0, Math.min(DAYS, ((x - TL) / Math.max(1, w - 2 * TL)) * DAYS)));
    });

    const player = kit.player({
      speeds: [
        { id: '1', label: T.speeds.slow },
        { id: '4', label: T.speeds.normal },
        { id: '15', label: T.speeds.fast },
      ],
      speed: '4',
      tick: (dt, sp) => {
        st.t = (st.t + dt * Number(sp)) % DAYS;
        date.set(Math.round(st.t * 24) / 24, false);
      },
    });
    const date = kit.slider({ label: T.date, min: 0, max: DAYS, step: 1 / 24, value: 0, format: (v) => stamp(START + v), onInput: (v) => (st.t = v) });
    const go = (t: number | null) => {
      if (t === null) return;
      const v = t - START;
      date.set(v >= 0 && v <= DAYS ? Math.round(v * 24) / 24 : 0);
      player.play(false);
    };
    const nextE = (lunar: boolean) => {
      const e = nextEclipse(jd() + 0.5, lunar);
      go(e && e.jd - START <= DAYS ? e.jd : (nextEclipse(START, lunar)?.jd ?? null));
    };
    const actions = h(
      'div',
      { class: 'sgk-lab__actions' },
      kit.button(T.toLunar, () => nextE(true)),
      kit.button(T.toSolar, () => nextE(false)),
      kit.button(T.toFull, () => go(nextPhase(jd() + 0.1, 180))),
      kit.button(T.toNew, () => go(nextPhase(jd() + 0.1, 0))),
    );
    kit.group(G.labs.ui.time, date.el, actions);
    const write = kit.readouts([
      { key: 'time', label: T.ro.time },
      { key: 'age', label: T.ro.age },
      { key: 'beta', label: T.ro.beta },
      { key: 'node', label: T.ro.node },
      { key: 'near', label: T.ro.near },
    ]);

    const at = (t: number, play = false) => {
      date.set(t);
      player.play(play && !kit.reduced);
    };
    kit.steps(T.steps, [
      { apply: () => at(0, true) },
      { apply: () => (at(0), go(nextPhase(START, 180))) },
      { apply: () => (at(0), nextE(true)) },
      { apply: () => (at(0), nextE(false)) },
      { apply: () => at(jdOf(2026, 8, 12) - START) },
      { apply: () => (at(0), nextE(true)) },
    ]);
  },
};
