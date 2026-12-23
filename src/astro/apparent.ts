// Vị trí biểu kiến cho chế độ «Trời thật» (docs/realtime-core.md): từ tọa độ J2000 của danh mục tới hướng mà người
// quan sát thấy lúc này. Thuần toán, không DOM, không three.js; nhẹ để chạy được trong gói khởi động.
//
//   J2000 ──tuế sai P(t)──▶ xích đạo trung bình của ngày ──chương động N(t)──▶ xích đạo thật của ngày
//         ──GAST, φ──▶ chân trời (độ cao thật) ──khúc xạ──▶ độ cao biểu kiến
//
// - Tuế sai: IAU 2006 (precession.ts).
// - Chương động: bốn số hạng lớn nhất của IAU 1980 (Meeus, «Astronomical Algorithms», ch. 22): sai ≤ 0,5″ so với
//   IAU 2000B — nhỏ hơn nhiều so với một điểm ảnh của khung nhìn.
// - GAST = GMST + Δψ·cos ε (phương trình điểm xuân phân, ≤ 1,1 s).
// - Thời gian: dùng UT thay cho TT trong tuế sai và chương động (ΔT ≈ 69 s làm lệch < 0,001″).
// - Bỏ qua quang sai năm (≤ 20,5″) và chuyển động riêng của sao (data/motion.ts chỉ dùng cho «Bầu trời xưa»).
// - Khúc xạ: công thức Sæmundsson (1986, Meeus 16.4), khí quyển chuẩn 1010 hPa, 10 °C.

import { asinD, atan2D, cosD, DEG, norm360, sinD, type Mat3 } from './math';
import { meanObliquity, precessionMatrix } from './precession';
import { gmstContDeg, J2000 } from './time';

/** Chương động theo kinh độ Δψ và theo độ nghiêng Δε (độ) tại JD `jd`. */
export function nutation(jd: number, out = { dpsi: 0, deps: 0 }): { dpsi: number; deps: number } {
  const t = (jd - J2000) / 36525;
  const om = (125.04452 - 1934.136261 * t) * DEG;
  const l = (280.4665 + 36000.7698 * t) * DEG;
  const lp = (218.3165 + 481267.8813 * t) * DEG;
  out.dpsi = (-17.2 * Math.sin(om) - 1.32 * Math.sin(2 * l) - 0.23 * Math.sin(2 * lp) + 0.21 * Math.sin(2 * om)) / 3600;
  out.deps = (9.2 * Math.cos(om) + 0.57 * Math.cos(2 * l) + 0.1 * Math.cos(2 * lp) - 0.09 * Math.cos(2 * om)) / 3600;
  return out;
}

/** Phương trình điểm xuân phân (độ): GAST − GMST. */
export function equationOfEquinoxes(jd: number): number {
  const n = nutation(jd);
  return n.dpsi * cosD(meanObliquity(jd) + n.deps);
}

/** Giờ thiên văn thật Greenwich (GAST, độ) không chuẩn hóa, tăng liên tục như gmstContDeg. */
export function gastContDeg(jd: number): number {
  return gmstContDeg(jd) + equationOfEquinoxes(jd);
}

/** GAST (độ, [0°, 360°)). */
export const gastDeg = (jd: number): number => norm360(gastContDeg(jd));

/**
 * Ma trận J2000 → xích đạo thật của ngày (N · P), theo hàng. Cột thứ ba là cực thật của ngày viết trong J2000,
 * hàng đầu là điểm xuân phân thật của ngày viết trong J2000.
 */
export function ofDateMatrix(jd: number): Mat3 {
  const p = precessionMatrix(jd);
  const n = nutation(jd);
  const e0 = meanObliquity(jd) * DEG;
  const e = e0 + n.deps * DEG;
  const dp = n.dpsi * DEG;
  // N = R1(−ε) · R3(−Δψ) · R1(ε0)   (Meeus 23, quay vector)
  const [c0, s0] = [Math.cos(e0), Math.sin(e0)];
  const [c1, s1] = [Math.cos(e), Math.sin(e)];
  const [cp, sp] = [Math.cos(dp), Math.sin(dp)];
  const nm: Mat3 = [
    cp, -sp * c0, -sp * s0,
    sp * c1, cp * c1 * c0 + s1 * s0, cp * c1 * s0 - s1 * c0,
    sp * s1, cp * s1 * c0 - c1 * s0, cp * s1 * s0 + c1 * c0,
  ];
  const r = new Array(9) as Mat3;
  for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) r[i * 3 + j] = nm[i * 3] * p[j] + nm[i * 3 + 1] * p[3 + j] + nm[i * 3 + 2] * p[6 + j];
  return r;
}

export interface RaDec {
  ra: number;
  dec: number;
}

/** Áp ma trận `m` (hoặc chuyển vị của nó khi `inverse`) cho hướng (α, δ) theo độ; ghi vào `out`, không cấp phát. */
export function rotateRaDec(m: Mat3, ra: number, dec: number, out: RaDec, inverse = false): RaDec {
  const cd = cosD(dec);
  const x = cd * cosD(ra);
  const y = cd * sinD(ra);
  const z = sinD(dec);
  const X = inverse ? m[0] * x + m[3] * y + m[6] * z : m[0] * x + m[1] * y + m[2] * z;
  const Y = inverse ? m[1] * x + m[4] * y + m[7] * z : m[3] * x + m[4] * y + m[5] * z;
  const Z = inverse ? m[2] * x + m[5] * y + m[8] * z : m[6] * x + m[7] * y + m[8] * z;
  out.ra = norm360(atan2D(Y, X));
  out.dec = asinD(Z);
  return out;
}

/**
 * Khúc xạ khí quyển R (độ) cộng vào độ cao thật h (độ): Sæmundsson, R′ = 1,02 / tan(h + 10,3/(h + 5,11)).
 * Dưới −1,9° (nơi công thức đạt cực đại) R giảm tuyến tính về 0 ở −6,9°, để độ cao biểu kiến vẫn tăng theo độ cao
 * thật và không có bước nhảy (vật ở đó đã khuất dưới chân trời).
 */
export function refraction(alt: number, pressureHpa = 1010, tempC = 10): number {
  const h = Math.max(alt, -1.9);
  let r = 1.02 / Math.tan((h + 10.3 / (h + 5.11)) * DEG) / 60;
  if (alt < -1.9) r *= Math.max(0, 1 + (alt + 1.9) / 5);
  if (alt > 89.9) r = 0;
  return r * (pressureHpa / 1010) * (283 / (273 + tempC));
}

/** Khối khí theo Rozenberg (1966), như Stellarium: 1 ở thiên đỉnh, ≈ 40 ở chân trời. */
export function airmass(alt: number): number {
  const s = sinD(Math.max(alt, -2));
  return 1 / (s + 0.025 * Math.exp(-11 * s));
}

/** Hệ số tắt dần trung bình ở dải V cho trời trong (cấp sao / khối khí). */
export const EXTINCTION_K = 0.2;

/** Cấp sao bị mờ đi do khí quyển ở độ cao `alt` (so với ngoài khí quyển). */
export const extinctionMag = (alt: number, k = EXTINCTION_K): number => k * airmass(alt);

/**
 * Mặt Trời gần đúng theo xích đạo J2000 (cùng khung với danh mục sao): kinh độ của sunPosition (Almanac, sai ≈ 0,01°)
 * chuyển từ xuân phân của ngày về xuân phân J2000 (tuế sai theo kinh độ 5029,0966″ mỗi thế kỷ), rồi quay với ε J2000.
 */
export function sunJ2000(jd: number, out: RaDec = { ra: 0, dec: 0 }): RaDec {
  const n = jd - J2000;
  const g = 357.528 + 0.9856003 * n;
  const lambda = 280.46 + 0.9856474 * n + 1.915 * sinD(g) + 0.02 * sinD(2 * g) - (5029.0966 / 3600) * (n / 36525);
  const eps = 23.4392911;
  out.ra = norm360(atan2D(sinD(lambda) * cosD(eps), cosD(lambda)));
  out.dec = asinD(sinD(lambda) * sinD(eps));
  return out;
}
