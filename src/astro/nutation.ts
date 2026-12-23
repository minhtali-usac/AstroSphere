// Chương động và giờ thiên văn thật (docs/realtime-core.md). Tách khỏi apparent.ts để ở ngoài gói khởi động: chỉ
// gói skyRuntime (tải khi vào «Trời thật» lần đầu) dùng tới.

import { cosD, DEG, norm360, type Mat3 } from './math';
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
