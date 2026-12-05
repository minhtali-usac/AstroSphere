import * as A from 'astronomy-engine';
import { describe, expect, it } from 'vitest';
import { equatorialToHorizontalInto, type Horizontal } from '../../astro/coords';
import {
  dayInfo,
  doyOf,
  geo,
  jdOf,
  lstAt,
  moon,
  nextEclipse,
  nextGreatestElongation,
  nextPhase,
  sun,
  jdOfDay,
  sunDecOfDay,
  sunOfDay,
  tide,
  tideRange,
  twilightView,
  zodiacAt,
} from './model';
import { arcBackward, circle3, projectAll, projEq, projHor, setStereo, starTable, stereo, type Circle } from './proj';

const jdToDate = (jd: number) => new Date((jd - 2440587.5) * 86400000);
const HANOI = { lat: 21.03, lon: 105.85 };

describe('Phòng mô phỏng: Mặt Trời và một ngày', () => {
  it('xích vĩ Mặt Trời hai ngày chí và hai ngày phân', () => {
    expect(sunDecOfDay(doyOf(21, 6))).toBeGreaterThan(23.4);
    expect(sunDecOfDay(doyOf(21, 12))).toBeLessThan(-23.4);
    expect(Math.abs(sunDecOfDay(doyOf(20, 3)))).toBeLessThan(0.5);
    expect(Math.abs(sunDecOfDay(doyOf(23, 9)))).toBeLessThan(0.5);
  });

  it('kinh độ Mặt Trời khớp astronomy-engine', () => {
    for (const [m, d] of [[1, 5], [4, 20], [8, 1], [11, 30]]) {
      const jd = jdOf(2026, m, d);
      const ref = A.SunPosition(jdToDate(jd)).elon; // hoàng đạo của ngày
      const prec = 1.39697 * ((jd - 2451545) / 36525);
      expect(Math.abs(((sun(jd).lon + prec - ref + 540) % 360) - 180)).toBeLessThan(0.02);
    }
  });

  it('Hà Nội: ngày hạ chí dài hơn 13 giờ, giữa trưa Mặt Trời ở phía Bắc thiên đỉnh; đông chí dưới 11 giờ', () => {
    const s = dayInfo(HANOI.lat, 23.44);
    expect(s.hours).toBeGreaterThan(13);
    expect(s.noonNorth).toBe(true);
    expect(s.noonAlt).toBeCloseTo(87.6, 0);
    const w = dayInfo(HANOI.lat, -23.44);
    expect(w.hours).toBeLessThan(11);
    expect(w.noonAlt).toBeCloseTo(45.5, 0);
    expect(dayInfo(HANOI.lat, 0).hours).toBeCloseTo(12, 5);
  });

  it('ngày địa cực và đêm địa cực', () => {
    expect(dayInfo(80, 20).polar).toBe('day');
    expect(dayInfo(80, -20).polar).toBe('night');
  });

  it('giờ thiên văn địa phương khớp GMST + kinh độ', () => {
    const jd0 = jdOf(2026, 4, 15);
    const t = 21;
    const jdUt = jd0 + (t - HANOI.lon / 15) / 24;
    const ref = (A.SiderealTime(jdToDate(jdUt)) * 15 + HANOI.lon) % 360;
    expect(Math.abs(((lstAt(jd0, t) - ref + 540) % 360) - 180)).toBeLessThan(0.5);
  });
});

describe('Phòng mô phỏng: Kim tinh, Thủy tinh, Hỏa tinh', () => {
  it('ly giác khớp astronomy-engine', () => {
    for (const id of ['venus', 'mercury', 'mars'] as const) {
      for (const jd of [jdOf(2026, 2, 1), jdOf(2026, 9, 9), jdOf(2027, 3, 3)]) {
        const body = id === 'venus' ? A.Body.Venus : id === 'mercury' ? A.Body.Mercury : A.Body.Mars;
        const ref = A.AngleFromSun(body, jdToDate(jd));
        expect(Math.abs(Math.abs(geo(id, jd).elong) - ref), `${id} ${jd}`).toBeLessThan(0.3);
      }
    }
  });

  it('ly giác cực đại của Kim tinh 2026 (phía Đông, Sao Hôm) đúng ngày và khoảng 46°', () => {
    const ref = A.SearchMaxElongation(A.Body.Venus, new Date(Date.UTC(2026, 0, 1)));
    const e = nextGreatestElongation('venus', jdOf(2026, 1, 1), ref.visibility === 'evening' ? 1 : -1);
    expect(Math.abs(e.jd - (ref.time.ut + 2451545))).toBeLessThan(2);
    expect(Math.abs(e.elong - ref.elongation)).toBeLessThan(0.3);
    expect(e.elong).toBeGreaterThan(44);
    expect(e.elong).toBeLessThan(48);
  });

  it('Thủy tinh: ly giác cực đại từ 17° tới 28°', () => {
    let jd = jdOf(2026, 1, 1);
    for (let i = 0; i < 6; i++) {
      const e = nextGreatestElongation('mercury', jd, i % 2 ? 1 : -1);
      expect(e.elong).toBeGreaterThan(17);
      expect(e.elong).toBeLessThan(28.5);
      jd = e.jd + 5;
    }
  });

  it('Hỏa tinh đi lùi quanh lần xung đối 2027', () => {
    const before = geo('mars', jdOf(2027, 2, 5)).lon;
    const after = geo('mars', jdOf(2027, 2, 25)).lon;
    expect(((after - before + 540) % 360) - 180).toBeLessThan(0);
    const later = geo('mars', jdOf(2027, 7, 1)).lon;
    expect(((later - after + 540) % 360) - 180).toBeGreaterThan(0);
  });

  it('Kim tinh lúc chập tối ở trên chân trời phía Tây khi là Sao Hôm', () => {
    const ref = A.SearchMaxElongation(A.Body.Venus, new Date(Date.UTC(2026, 0, 1)));
    const jd0 = Math.floor(ref.time.ut + 2451545 - 0.5) + 0.5;
    const v = twilightView('venus', jd0, HANOI.lat, HANOI.lon, ref.visibility === 'evening');
    expect(v.sun.alt).toBeCloseTo(-6, 0);
    expect(v.planet.alt).toBeGreaterThan(25);
  });
});

describe('Phòng mô phỏng: Mặt Trăng, nhật thực, nguyệt thực', () => {
  it('Trăng tròn và Trăng mới khớp astronomy-engine trong 2 giờ', () => {
    for (const target of [0, 180]) {
      const jd = nextPhase(jdOf(2026, 5, 1), target);
      const ref = A.SearchMoonPhase(target, new Date(Date.UTC(2026, 4, 1)), 40)!;
      expect(Math.abs(jd - (ref.ut + 2451545)) * 24).toBeLessThan(2);
    }
  });

  it('các lần nguyệt thực 2026–2027 đúng ngày và đúng loại', () => {
    let jd = jdOf(2026, 1, 1);
    let ref = A.SearchLunarEclipse(new Date(Date.UTC(2026, 0, 1)));
    for (let i = 0; i < 4; i++) {
      const e = nextEclipse(jd, true)!;
      expect(Math.abs(e.jd - (ref.peak.ut + 2451545)), `lần ${i}`).toBeLessThan(0.3);
      expect(e.kind).toBe(ref.kind);
      jd = e.jd + 1;
      ref = A.NextLunarEclipse(ref.peak);
    }
  });

  it('các lần nhật thực 2026–2027 đúng ngày; nhật thực trung tâm đúng loại', () => {
    let jd = jdOf(2026, 1, 1);
    let ref = A.SearchGlobalSolarEclipse(new Date(Date.UTC(2026, 0, 1)));
    for (let i = 0; i < 4; i++) {
      const e = nextEclipse(jd, false)!;
      expect(Math.abs(e.jd - (ref.peak.ut + 2451545)), `lần ${i}`).toBeLessThan(0.3);
      if (ref.kind === 'total' || ref.kind === 'annular') expect(e.kind, `lần ${i}`).toBe(ref.kind);
      jd = e.jd + 1;
      ref = A.NextGlobalSolarEclipse(ref.peak);
    }
  });

  it('Mặt Trăng: vĩ độ hoàng đạo không quá 5,3°', () => {
    for (let jd = jdOf(2026, 1, 1); jd < jdOf(2026, 3, 1); jd += 1.7) expect(Math.abs(moon(jd).lat)).toBeLessThan(5.35);
  });
});

describe('Phòng mô phỏng: thủy triều và hoàng đạo', () => {
  it('hai lần nước lớn mỗi ngày Mặt Trăng; triều cường lúc Trăng mới, triều kém lúc bán nguyệt', () => {
    expect(tide(0, 0, 0)).toBeCloseTo(1.46);
    expect(tide(180, 0, 0)).toBeCloseTo(1.46);
    expect(tide(90, 0, 0)).toBeCloseTo(-1.46);
    expect(tideRange(0)).toBeCloseTo(1.46);
    expect(tideRange(180)).toBeCloseTo(1.46);
    expect(tideRange(90)).toBeCloseTo(0.54);
  });

  it('Mặt Trời ở Song Tử ngày hạ chí, Nhân Mã ngày đông chí', () => {
    expect(zodiacAt(sun(jdOf(2026, 6, 22)).lon)).toBe('Gem');
    expect(zodiacAt(sun(jdOf(2026, 12, 22)).lon)).toBe('Sgr');
    expect(zodiacAt(sun(jdOf(2026, 12, 1)).lon)).toBe('Oph');
  });
});

describe('Phòng mô phỏng: các phép tính nhanh dùng mỗi khung hình', () => {
  it('bảng Mặt Trời theo ngày khớp phép tính trực tiếp (dưới 0,002°)', () => {
    for (let doy = 0; doy <= 368; doy += 0.37) {
      expect(Math.abs(sunDecOfDay(doy) - sun(jdOfDay(doy) + 0.5).dec), `δ ngày ${doy}`).toBeLessThan(0.002);
      const s = sunOfDay(doy);
      const ref = sun(jdOfDay(doy));
      expect(Math.abs(((s.lon - ref.lon + 540) % 360) - 180), `λ ngày ${doy}`).toBeLessThan(0.002);
      expect(Math.abs(s.dec - ref.dec)).toBeLessThan(0.002);
      expect(Math.abs(s.r - ref.r)).toBeLessThan(1e-5);
    }
    // Ngày tròn: đúng bằng giá trị tính thẳng; ngoài bảng: tính thẳng.
    expect(sunDecOfDay(172)).toBeCloseTo(sun(jdOfDay(172) + 0.5).dec, 9);
    expect(sunDecOfDay(-3)).toBeCloseTo(sun(jdOfDay(-3) + 0.5).dec, 9);
    expect(sunOfDay(400).lon).toBeCloseTo(sun(jdOfDay(400)).lon, 9);
  });

  it('phép chiếu nổi nhanh khớp đổi tọa độ chuẩn (độ cao, phương vị) rồi chiếu', () => {
    const hz: Horizontal = { alt: 0, az: 0 };
    const s = stereo();
    const D = Math.PI / 180;
    for (const lat of [0, 10.78, 21.03, 35, 60]) {
      for (const lst of [0, 77, 200, 333]) {
        const a0 = Math.max(0, Math.min(70, lat)) * 0.6 + 16;
        setStereo(s, lat, lst, a0, 400, 250, 300);
        for (let k = 0; k < 40; k++) {
          const ra = (k * 47.3) % 360;
          const dec = -35 + ((k * 31.7) % 124);
          const t = starTable([{ ra, dec }]);
          equatorialToHorizontalInto(ra, dec, lat, lst, hz);
          // Cách làm cũ của mô hình: đổi sang (h, A) rồi chiếu.
          const n = Math.cos(hz.alt * D) * Math.cos(hz.az * D);
          const e = Math.cos(hz.alt * D) * Math.sin(hz.az * D);
          const u = Math.sin(hz.alt * D);
          const d = n * Math.cos(a0 * D) + u * Math.sin(a0 * D);
          const ok = projEq(s, t.cra[0], t.sra[0], t.cde[0], t.sde[0]);
          expect(ok).toBe(1 + d >= 0.03);
          if (!ok) continue;
          expect(s.x).toBeCloseTo(400 + (300 * e) / (1 + d), 6);
          expect(s.y).toBeCloseTo(250 - (300 * (-n * Math.sin(a0 * D) + u * Math.cos(a0 * D))) / (1 + d), 6);
          expect(Math.asin(s.u) / D).toBeCloseTo(hz.alt, 6);
          const px = s.x;
          const py = s.y;
          projectAll(s, t);
          expect(t.x[0]).toBeCloseTo(px, 2);
          expect(t.y[0]).toBeCloseTo(py, 2);
          expect(projHor(s, hz.alt, hz.az)).toBe(true);
          expect(s.x).toBeCloseTo(px, 6);
          expect(s.y).toBeCloseTo(py, 6);
        }
      }
    }
  });

  it('phép chiếu nổi giữ đường tròn: các điểm trên vệt một ngôi sao nằm trên một đường tròn', () => {
    const s = stereo();
    const c: Circle = { x: 0, y: 0, r: 0 };
    const t = starTable([{ ra: 101, dec: 52 }]);
    const pts: [number, number][] = [];
    for (let lst = 0; lst < 360; lst += 30) {
      setStereo(s, 21.03, lst, 28.6, 400, 250, 300);
      expect(projEq(s, t.cra[0], t.sra[0], t.cde[0], t.sde[0])).toBe(true);
      pts.push([s.x, s.y]);
    }
    expect(circle3(...pts[0], ...pts[3], ...pts[7], c)).toBe(true);
    for (const [x, y] of pts) expect(Math.hypot(x - c.x, y - c.y)).toBeCloseTo(c.r, 4);
  });

  it('đường tròn qua ba điểm và chiều vẽ cung', () => {
    const c: Circle = { x: 0, y: 0, r: 0 };
    const P = (a: number) => [3 + 5 * Math.cos(a), -2 + 5 * Math.sin(a)] as const;
    expect(circle3(...P(0.3), ...P(1.9), ...P(4), c)).toBe(true);
    expect(c.x).toBeCloseTo(3, 9);
    expect(c.y).toBeCloseTo(-2, 9);
    expect(c.r).toBeCloseTo(5, 9);
    expect(circle3(0, 0, 1, 1, 2, 2, c)).toBe(false);
    // Từ 0,3 qua 1,9 tới 4 rad: góc tăng; đi ngược lại: góc giảm. Qua mốc ±π vẫn đúng.
    expect(arcBackward(0.3, 1.9, 4 - 2 * Math.PI)).toBe(false);
    expect(arcBackward(4 - 2 * Math.PI, 1.9, 0.3)).toBe(true);
    expect(arcBackward(3, -3, -2.5)).toBe(false);
    expect(arcBackward(-2.5, -3, 3)).toBe(true);
  });
});
