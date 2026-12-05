// Phép chiếu nổi (stereographic) của mô hình «Bầu trời quay», viết để chiếu hàng nghìn điểm mỗi khung hình.
// Thuần: không DOM (kiểm thử trong labs.test.ts).
//
// Sao được đổi sẵn sang cos/sin của xích kinh α và xích vĩ δ; mỗi khung hình chỉ tính lại vài hằng số (vĩ độ φ, giờ
// sao θ, độ ngẩng a0 của hướng nhìn về phía Bắc), nên chiếu một sao chỉ còn nhân cộng: không lượng giác, không cấp phát.
//   cos H = cos θ cos α + sin θ sin α,   sin H = sin θ cos α − cos θ sin α       (H = θ − α)
//   u = sin h       = sin φ sin δ + cos φ cos δ cos H                            (về thiên đỉnh)
//   n = cos h cos A = cos φ sin δ − sin φ cos δ cos H                            (về hướng Bắc)
//   e = cos h sin A = −cos δ sin H                                               (về hướng Đông)
//   q = 1 + n cos a0 + u sin a0;   x = e / q;   y = (u cos a0 − n sin a0) / q
// Phép chiếu nổi biến đường tròn trên bầu trời thành đường tròn: chân trời và vệt sao vẽ bằng cung tròn (circle3).

const D2R = Math.PI / 180;

export interface StarTable {
  n: number;
  cra: Float64Array;
  sra: Float64Array;
  cde: Float64Array;
  sde: Float64Array;
  /** Tọa độ màn hình và sin(độ cao) sau lần `projectAll` gần nhất; u = −2 khi điểm không chiếu được. */
  x: Float32Array;
  y: Float32Array;
  u: Float32Array;
}

export function starTable(stars: readonly { ra: number; dec: number }[]): StarTable {
  const n = stars.length;
  const t: StarTable = {
    n,
    cra: new Float64Array(n),
    sra: new Float64Array(n),
    cde: new Float64Array(n),
    sde: new Float64Array(n),
    x: new Float32Array(n),
    y: new Float32Array(n),
    u: new Float32Array(n),
  };
  stars.forEach((s, i) => {
    t.cra[i] = Math.cos(s.ra * D2R);
    t.sra[i] = Math.sin(s.ra * D2R);
    t.cde[i] = Math.cos(s.dec * D2R);
    t.sde[i] = Math.sin(s.dec * D2R);
  });
  return t;
}

export interface Stereo {
  sp: number;
  cp: number;
  sl: number;
  cl: number;
  sa: number;
  ca: number;
  cx: number;
  cy: number;
  k: number;
  /** Kết quả của lần chiếu gần nhất: tọa độ màn hình và sin(độ cao). */
  x: number;
  y: number;
  u: number;
}

export const stereo = (): Stereo => ({ sp: 0, cp: 1, sl: 0, cl: 1, sa: 0, ca: 1, cx: 0, cy: 0, k: 1, x: 0, y: 0, u: 0 });

/** Đặt khung chiếu: vĩ độ, giờ sao (độ), độ ngẩng hướng nhìn (độ), tâm khung (px) và số px trên một đơn vị chiếu. */
export function setStereo(s: Stereo, lat: number, lst: number, a0: number, cx: number, cy: number, k: number): void {
  s.sp = Math.sin(lat * D2R);
  s.cp = Math.cos(lat * D2R);
  s.sl = Math.sin(lst * D2R);
  s.cl = Math.cos(lst * D2R);
  s.sa = Math.sin(a0 * D2R);
  s.ca = Math.cos(a0 * D2R);
  s.cx = cx;
  s.cy = cy;
  s.k = k;
}

/** Bỏ các điểm quá gần điểm chiếu (sau lưng người xem), nơi phép chiếu ra vô cùng. */
const NEAR = 0.03;

function finish(s: Stereo, n: number, e: number, u: number): boolean {
  const q = 1 + n * s.ca + u * s.sa;
  if (q < NEAR) return false;
  s.x = s.cx + (s.k * e) / q;
  s.y = s.cy - (s.k * (u * s.ca - n * s.sa)) / q;
  s.u = u;
  return true;
}

/** Chiếu sao có (cos α, sin α, cos δ, sin δ); kết quả ở s.x, s.y, s.u. False nếu không chiếu được. */
export function projEq(s: Stereo, cra: number, sra: number, cde: number, sde: number): boolean {
  const ch = s.cl * cra + s.sl * sra;
  const sh = s.sl * cra - s.cl * sra;
  return finish(s, s.cp * sde - s.sp * cde * ch, -cde * sh, s.sp * sde + s.cp * cde * ch);
}

/** Chiếu điểm có độ cao, phương vị (độ). */
export function projHor(s: Stereo, alt: number, az: number): boolean {
  const ch = Math.cos(alt * D2R);
  return finish(s, ch * Math.cos(az * D2R), ch * Math.sin(az * D2R), Math.sin(alt * D2R));
}

/** Chiếu cả bảng sao vào t.x, t.y, t.u. */
export function projectAll(s: Stereo, t: StarTable): void {
  for (let i = 0; i < t.n; i++) {
    if (projEq(s, t.cra[i], t.sra[i], t.cde[i], t.sde[i])) {
      t.x[i] = s.x;
      t.y[i] = s.y;
      t.u[i] = s.u;
    } else t.u[i] = -2;
  }
}

export interface Circle {
  x: number;
  y: number;
  r: number;
}

/** Đường tròn qua ba điểm (ghi vào `out`); false nếu ba điểm gần như thẳng hàng. */
export function circle3(x0: number, y0: number, x1: number, y1: number, x2: number, y2: number, out: Circle): boolean {
  const bx = x1 - x0;
  const by = y1 - y0;
  const cx = x2 - x0;
  const cy = y2 - y0;
  const d = 2 * (bx * cy - by * cx);
  const b2 = bx * bx + by * by;
  const c2 = cx * cx + cy * cy;
  if (Math.abs(d) < 1e-9 * (b2 + c2)) return false;
  const ux = (cy * b2 - by * c2) / d;
  const uy = (bx * c2 - cx * b2) / d;
  out.x = x0 + ux;
  out.y = y0 + uy;
  out.r = Math.hypot(ux, uy);
  return true;
}

/**
 * Chiều vẽ cung tròn từ góc a0 tới a1 đi qua góc am (radian, như atan2): true nếu phải đi theo chiều góc giảm
 * (tham số `counterclockwise` của CanvasRenderingContext2D.arc).
 */
export function arcBackward(a0: number, am: number, a1: number): boolean {
  const T = Math.PI * 2;
  const d1 = (((a1 - a0) % T) + T) % T;
  const dm = (((am - a0) % T) + T) % T;
  return dm > d1;
}
