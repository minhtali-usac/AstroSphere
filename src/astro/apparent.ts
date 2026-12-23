// Vị trí biểu kiến cho chế độ «Trời thật» (docs/realtime-core.md): từ tọa độ J2000 của danh mục tới hướng mà người
// quan sát thấy lúc này. Thuần toán, không DOM, không three.js. Phần này (khúc xạ, khí quyển, Mặt Trời gần đúng) ở gói
// khởi động; chương động và GAST ở nutation.ts, chỉ tải khi vào «Trời thật» (gói skyRuntime).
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
import { J2000 } from './time';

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
