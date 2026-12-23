// Tuế sai IAU 2006 và độ nghiêng hoàng đạo: dùng chung cho «Bầu trời xưa», «Chuyện trời Việt» và chế độ «Trời thật»
// của hai khung nhìn chính (apparent.ts). Thuần toán, không DOM.
//
// Ma trận tuế sai: Capitaine, Wallace & Chapront (2003); IERS Conventions 2010, eq. 5.40. Độ nghiêng: Laskar (1986).

import { DEG, type Mat3 } from './math';
import { J2000 } from './time';

const ARCSEC = DEG / 3600;

/** Đa thức c0 + c1·x + c2·x² + … (Horner). */
export const poly = (c: readonly number[], x: number): number => {
  let r = 0;
  for (let i = c.length - 1; i >= 0; i--) r = r * x + c[i];
  return r;
};

export interface PrecessionAngles {
  zeta: number;
  z: number;
  theta: number;
}

/** Ba góc tuế sai xích đạo ζ_A, z_A, θ_A (radian) của IAU 2006 tại thời điểm TT `jdTt`. */
export function precessionAngles(jdTt: number): PrecessionAngles {
  const t = (jdTt - J2000) / 36525;
  return {
    zeta: poly([2.650545, 2306.083227, 0.2988499, 0.01801828, -0.000005971, -0.0000003173], t) * ARCSEC,
    z: poly([-2.650545, 2306.077181, 1.0927348, 0.01826837, -0.000028596, -0.0000002904], t) * ARCSEC,
    theta: poly([0, 2004.191903, -0.4294934, -0.04182264, -0.000007089, -0.0000001274], t) * ARCSEC,
  };
}

/**
 * Ma trận quay vector xích đạo trung bình J2000 sang xích đạo trung bình của thời điểm `jdTt`
 * (Meeus 21.4: quay ζ quanh trục z, θ quanh trục y, rồi z). Ma trận chuyển vị làm ngược lại.
 */
export function precessionMatrix(jdTt: number): Mat3 {
  const { zeta, z, theta } = precessionAngles(jdTt);
  const [cz, sz] = [Math.cos(zeta), Math.sin(zeta)];
  const [cZ, sZ] = [Math.cos(z), Math.sin(z)];
  const [ct, st] = [Math.cos(theta), Math.sin(theta)];
  // v1 = Rz(ζ) v;  v2 = Ry(θ) v1;  v3 = Rz(z) v2   (Rz theo nghĩa quay vector ngược chiều kim đồng hồ)
  const a: Mat3 = [cz, -sz, 0, sz, cz, 0, 0, 0, 1];
  const b: Mat3 = [ct, 0, -st, 0, 1, 0, st, 0, ct];
  const c: Mat3 = [cZ, -sZ, 0, sZ, cZ, 0, 0, 0, 1];
  const mul = (p: Mat3, q: Mat3): Mat3 => {
    const r = new Array(9) as Mat3;
    for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) r[i * 3 + j] = p[i * 3] * q[j] + p[i * 3 + 1] * q[3 + j] + p[i * 3 + 2] * q[6 + j];
    return r;
  };
  return mul(c, mul(b, a));
}

/** Độ nghiêng trung bình của hoàng đạo ε (độ) theo Laskar (1986), đúng trong ±10 000 năm quanh J2000 (Meeus 22.3). */
export function meanObliquity(jdTt: number): number {
  const u = (jdTt - J2000) / 3652500;
  const arcsec = poly([84381.448, -4680.93, -1.55, 1999.25, -51.38, -249.67, -39.05, 7.12, 27.87, 5.79, 2.45], u);
  return arcsec / 3600;
}

