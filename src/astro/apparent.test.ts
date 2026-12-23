// Lõi «Trời thật» so với astronomy-engine (VSOP87 rút gọn, IAU 2006/2000B, khúc xạ chuẩn).

import * as A from 'astronomy-engine';
import { describe, expect, it } from 'vitest';
import { airmass, extinctionMag, refraction, rotateRaDec, sunJ2000 } from './apparent';
import { equationOfEquinoxes, gastContDeg, gastDeg, nutation, ofDateMatrix } from './nutation';
import { angularSeparation, equatorialToHorizontal } from './coords';
import { riseSet } from './visibility';
import { gmstDeg, J2000 } from './time';

const time = (jd: number) => new A.AstroTime(jd - J2000);
const jdOf = (iso: string) => Date.parse(iso) / 86400000 + 2440587.5;
const ARCMIN = 1 / 60;

// Sao sáng rải khắp bầu trời (α, δ J2000 theo độ): Polaris, Sirius, Vega, Canopus, Betelgeuse, Acrux, σ Oct, γ Peg.
const STARS: [number, number][] = [
  [37.9545, 89.2641],
  [101.2872, -16.7161],
  [279.2347, 38.7837],
  [95.988, -52.6957],
  [88.7929, 7.4071],
  [186.6496, -63.0991],
  [317.1952, -88.9565],
  [3.309, 15.1836],
];

describe('chương động', () => {
  it('khớp IAU 2000B của engine trong 1″ (1900–2100)', () => {
    for (let y = 1900; y <= 2100; y += 3.7) {
      const jd = J2000 + (y - 2000) * 365.25;
      const n = nutation(jd);
      const e = A.e_tilt(time(jd));
      expect(Math.abs(n.dpsi * 3600 - e.dpsi)).toBeLessThan(1);
      expect(Math.abs(n.deps * 3600 - e.deps)).toBeLessThan(0.5);
    }
  });
});

describe('giờ thiên văn thật', () => {
  it('GAST khớp SiderealTime của engine trong 0,05 s', () => {
    for (let y = 1900; y <= 2100; y += 0.83) {
      const jd = J2000 + (y - 2000) * 365.25;
      const diff = ((((gastDeg(jd) - A.SiderealTime(time(jd)) * 15) % 360) + 540) % 360) - 180;
      expect(Math.abs(diff * 240)).toBeLessThan(0.05);
    }
  });

  it('GAST liên tục = GMST + phương trình điểm xuân phân', () => {
    const jd = jdOf('2026-12-23T15:00:00Z');
    const eq = equationOfEquinoxes(jd);
    expect(Math.abs(eq * 240)).toBeLessThan(1.2);
    expect(((gastContDeg(jd) - eq - gmstDeg(jd)) % 360 + 360) % 360).toBeCloseTo(0, 6);
    // Một ngày: 360,9856…° cộng phần chương động đổi trong ngày (< 0,0001°).
    expect(gastContDeg(jd + 1) - gastContDeg(jd)).toBeCloseTo(360.98565, 3);
  });
});

describe('vị trí của ngày (tuế sai + chương động)', () => {
  it('khớp engine trong 0,5′ (gồm cả quang sai năm mà lõi bỏ qua) ở 1900, 2026, 2100', () => {
    for (const iso of ['1900-01-01T00:00:00Z', '2026-12-23T12:00:00Z', '2100-06-30T18:00:00Z']) {
      const jd = jdOf(iso);
      const m = ofDateMatrix(jd);
      const out = { ra: 0, dec: 0 };
      for (const [ra, dec] of STARS) {
        A.DefineStar(A.Body.Star1, ra / 15, dec, 1000);
        const e = A.Equator(A.Body.Star1, time(jd), new A.Observer(0, 0, 0), true, true);
        rotateRaDec(m, ra, dec, out);
        expect(angularSeparation(out, { ra: e.ra * 15, dec: e.dec }), `${iso} ${ra}`).toBeLessThan(0.5 * ARCMIN);
      }
    }
  });

  it('không có quang sai: khớp phép quay EQJ→EQD của engine trong 2″', () => {
    const jd = jdOf('2026-12-23T12:00:00Z');
    const r = A.Rotation_EQJ_EQD(time(jd));
    const m = ofDateMatrix(jd);
    for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) expect(Math.abs(m[i * 3 + j] - r.rot[j][i])).toBeLessThan(1e-5);
  });

  it('chiều ngược (chuyển vị) đưa về đúng J2000', () => {
    const m = ofDateMatrix(jdOf('2050-03-01T00:00:00Z'));
    const a = { ra: 0, dec: 0 };
    const b = { ra: 0, dec: 0 };
    for (const [ra, dec] of STARS) {
      rotateRaDec(m, ra, dec, a);
      rotateRaDec(m, a.ra, a.dec, b, true);
      expect(angularSeparation(b, { ra, dec })).toBeLessThan(1e-9);
    }
  });
});

describe('khúc xạ', () => {
  it('khớp Refraction("normal") của engine trong 0,3′ từ −1° tới 90°', () => {
    for (let h = -1; h <= 90; h += 0.5) {
      expect(Math.abs(refraction(h) - A.Refraction('normal', h)) * 60, String(h)).toBeLessThan(0.3);
    }
  });

  it('độ cao biểu kiến tăng đều theo độ cao thật, không có bước nhảy', () => {
    let prev = -Infinity;
    for (let h = -10; h <= 90; h += 0.01) {
      const app = h + refraction(h);
      expect(app).toBeGreaterThan(prev);
      prev = app;
    }
    expect(refraction(-7)).toBe(0);
    expect(refraction(90)).toBe(0);
  });

  it('khối khí và độ tắt dần', () => {
    expect(airmass(90)).toBeCloseTo(1, 3);
    expect(airmass(0)).toBeCloseTo(40, 0);
    expect(extinctionMag(90)).toBeCloseTo(0.2, 3);
  });
});

describe('Mặt Trời J2000', () => {
  it('khớp engine (J2000, địa tâm) trong 1,5′ từ 1950 tới 2050', () => {
    for (let y = 1950; y <= 2050; y += 0.37) {
      const jd = J2000 + (y - 2000) * 365.25;
      const e = A.Equator(A.Body.Sun, time(jd), new A.Observer(0, 0, 0), false, true);
      expect(angularSeparation(sunJ2000(jd), { ra: e.ra * 15, dec: e.dec }), String(y)).toBeLessThan(1.5 * ARCMIN);
    }
  });
});

describe('mọc lặn có khúc xạ', () => {
  it('Mặt Trời mọc tại TP.HCM khớp SearchRiseSet của engine trong 1 phút', () => {
    const lat = 10.82;
    const lon = 106.63;
    const start = jdOf('2026-12-23T12:00:00Z');
    const ev = A.SearchRiseSet(A.Body.Sun, new A.Observer(lat, lon, 0), +1, time(start), 1)!;
    // Lặp: mọc khi H = −H₀ (h0 = −0,8333°), với vị trí Mặt Trời của ngày tại thời điểm đó.
    let jd = ev.ut + J2000 + 0.01;
    for (let k = 0; k < 4; k++) {
      const s = rotateRaDec(ofDateMatrix(jd), sunJ2000(jd).ra, sunJ2000(jd).dec, { ra: 0, dec: 0 });
      const rs = riseSet(s.ra, s.dec, lat, -0.8333);
      const ha = equatorialToHorizontal(s.ra, s.dec, lat, gastDeg(jd) + lon).ha;
      jd += (-rs.h0 - ha) / 360.9856;
    }
    expect(Math.abs(jd - (ev.ut + J2000)) * 1440).toBeLessThan(1);
  });

  it('h0 = 0 giữ nguyên kết quả cũ', () => {
    const a = riseSet(101.29, -16.72, 21.03);
    const b = riseSet(101.29, -16.72, 21.03, -1e-12);
    expect(b.h0).toBeCloseTo(a.h0, 6);
    expect(b.riseAz).toBeCloseTo(a.riseAz, 6);
    expect(b.visibility).toBe(a.visibility);
  });
});
