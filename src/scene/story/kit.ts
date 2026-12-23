// Bộ dựng đạo cụ cho «Chuyện trời Việt»: khối uốn mượt, khối hộp, thân tròn, mái cong... gộp thành một lưới duy nhất mang màu,
// pháp tuyến, toạ độ vân (mét) và mã chất liệu theo đỉnh. Vân gỗ, rơm, ngói, gạch, vải do propMaterial (shaders.ts) tính ra,
// nên nét ở mọi khoảng cách mà không cần tệp ảnh nào. Đơn vị: mét; Đông +X, lên +Y, Nam +Z.

import * as THREE from 'three';
import { cssColor } from '../history/parts';

const DEG = Math.PI / 180;

export type Ink =
  | 'thatch' | 'wood' | 'bamboo' | 'leaf' | 'leaf2' | 'skin' | 'brown' | 'white' | 'red' | 'blue' | 'green' | 'dark' | 'roof' | 'wall' | 'stone' | 'sand'
  | 'sail' | 'buffalo' | 'gold' | 'brick' | 'lamp' | 'hat' | 'lacquer' | 'hair' | 'iris' | 'lip';

/** Chất liệu: chọn hoa văn, độ gồ ghề và độ bóng trong propMaterial. */
const MAT: Record<Ink, number> = {
  skin: 0, iris: 0, lip: 0, lamp: 0, brown: 1, white: 1, red: 1, blue: 1, green: 1, dark: 1, wood: 2, bamboo: 3, thatch: 4, roof: 5, brick: 6, stone: 7, sand: 7,
  wall: 8, leaf: 9, leaf2: 9, sail: 10, gold: 11, buffalo: 12, hair: 12, hat: 13, lacquer: 14,
};

const inks = new Map<Ink, THREE.Color>();
const ink = (c: Ink): THREE.Color => {
  let v = inks.get(c);
  if (!v) inks.set(c, (v = cssColor(`--story-${c}`, '#888888')));
  return v;
};

/** Số giả ngẫu nhiên cố định theo hạt giống: bối cảnh lần nào dựng cũng giống nhau. */
export function rng(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (Math.imul(s, 1664525) + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

/** Toạ độ mặt đất của phương vị (độ) và khoảng cách (m). */
export const ground = (az: number, r: number): [number, number] => [r * Math.sin(az * DEG), -r * Math.cos(az * DEG)];
/** Góc xoay để mặt trước (+Z) của đạo cụ quay về phương vị az. */
export const facing = (az: number): number => Math.PI - az * DEG;

export type P3 = readonly [number, number, number];
type Uv = readonly [number, number];
interface Shape {
  p: ArrayLike<number>;
  n: ArrayLike<number>;
  uv: ArrayLike<number>;
  i: ArrayLike<number>;
}
const SHAPES = new Map<string, Shape>();
/** Hình dựng sẵn, dùng lại giữa các lần dựng cảnh (người, cột, vò... lặp lại rất nhiều). */
function shape(key: string, make: () => THREE.BufferGeometry): Shape {
  let s = SHAPES.get(key);
  if (!s) {
    if (SHAPES.size > 900) SHAPES.clear();
    const g = make();
    s = { p: g.getAttribute('position').array, n: g.getAttribute('normal').array, uv: g.getAttribute('uv').array, i: g.index!.array };
    g.dispose();
    SHAPES.set(key, s);
  }
  return s;
}

/** Một vòng của khối uốn: tâm, bán kính ngang, bán kính trước sau. */
export type Ring = readonly [x: number, y: number, z: number, rx: number, rz?: number];

/** Các mảng đỉnh tự nới gấp đôi khi đầy: không tạo mảng con cho từng đỉnh, nên dựng nhanh và không gây dọn rác. */
class Part {
  /** Số đỉnh, số chỉ số. */
  n = 0;
  m = 0;
  pos = new Float32Array(3 * 256);
  uv = new Float32Array(2 * 256);
  /** Pháp tuyến (byte thứ tư bỏ trống cho thẳng hàng), màu (căn bậc hai) kèm mã chất liệu. */
  nor = new Int8Array(4 * 256);
  col = new Uint8Array(4 * 256);
  idx = new Uint32Array(3 * 256);

  room(v: number, i: number): void {
    let cap = this.uv.length / 2;
    if (this.n + v > cap) {
      while (this.n + v > cap) cap *= 2;
      const grow = <T extends Float32Array | Int8Array | Uint8Array>(old: T, out: T): T => (out.set(old), out);
      this.pos = grow(this.pos, new Float32Array(3 * cap));
      this.uv = grow(this.uv, new Float32Array(2 * cap));
      this.nor = grow(this.nor, new Int8Array(4 * cap));
      this.col = grow(this.col, new Uint8Array(4 * cap));
    }
    let ci = this.idx.length;
    if (this.m + i > ci) {
      while (this.m + i > ci) ci *= 2;
      const x = new Uint32Array(ci);
      x.set(this.idx);
      this.idx = x;
    }
  }
}

/** Đồ nháp của loft(): toạ độ các vòng. */
let LOFT = new Float64Array(4096);

export class Kit {
  /** Khối nhận ánh sáng, và khối tự sáng (cửa sổ, lửa). */
  private readonly lit = new Part();
  private readonly glow = new Part();
  /** Đèn: quầng sáng (x, y, z, cỡ). */
  readonly lamps: [number, number, number, number][] = [];
  /** Bóng mờ dưới chân (x, y, z, bán kính). */
  readonly blobs: [number, number, number, number][] = [];
  private m = new THREE.Matrix4();
  private readonly nm = new THREE.Matrix3();
  private readonly v = new THREE.Vector3();
  /** Khối đang ghi và màu, chất liệu của nó. */
  private out = this.lit;
  private readonly rgbm = new Uint8Array(4);
  /**
   * Vải bay theo gió: khi có, mỗi đỉnh mang một độ bay 0..1 tính từ toạ độ trong hệ đang dựng (gấu áo bay nhiều, vai đứng yên);
   * propShader đọc nó ở ba bit cao của kênh chất liệu và lay đỉnh theo gió.
   */
  sway: ((x: number, y: number, z: number) => number) | null = null;

  private within(m: THREE.Matrix4, f: () => void): void {
    const keep = this.m;
    this.m = keep.clone().multiply(m);
    this.nm.getNormalMatrix(this.m);
    f();
    this.m = keep;
    this.nm.getNormalMatrix(keep);
  }

  /** Dựng `f` trong hệ riêng: dời tới (x, y, z), xoay ry, phóng s. */
  at(x: number, y: number, z: number, ry: number, s: number, f: () => void): void {
    const q = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), ry);
    this.within(new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), q, new THREE.Vector3(s, s, s)), f);
  }

  /** Đặt theo một hệ trục có sẵn: gốc o, trục X, Y, Z. */
  frame(o: THREE.Vector3, x: THREE.Vector3, y: THREE.Vector3, z: THREE.Vector3, f: () => void): void {
    this.within(new THREE.Matrix4().makeBasis(x, y, z).setPosition(o), f);
  }

  /** Chọn mực cho các đỉnh sắp ghi và dành chỗ cho v đỉnh, i chỉ số. */
  private pen(c: Ink, shade: number, v: number, i: number): void {
    const k = ink(c);
    this.out = c === 'lamp' ? this.glow : this.lit;
    this.out.room(v, i);
    const q = this.rgbm;
    q[0] = Math.min(255, Math.sqrt(k.r * shade) * 255);
    q[1] = Math.min(255, Math.sqrt(k.g * shade) * 255);
    q[2] = Math.min(255, Math.sqrt(k.b * shade) * 255);
    q[3] = MAT[c];
  }

  /** Ghi một đỉnh đã qua phép biến đổi hiện tại. */
  private vert(x: number, y: number, z: number, nx: number, ny: number, nz: number, u: number, v: number): void {
    const o = this.out;
    const e = this.m.elements;
    const f = this.nm.elements;
    const i = o.n++;
    const p = 3 * i;
    o.pos[p] = e[0] * x + e[4] * y + e[8] * z + e[12];
    o.pos[p + 1] = e[1] * x + e[5] * y + e[9] * z + e[13];
    o.pos[p + 2] = e[2] * x + e[6] * y + e[10] * z + e[14];
    const a = f[0] * nx + f[3] * ny + f[6] * nz;
    const b = f[1] * nx + f[4] * ny + f[7] * nz;
    const c = f[2] * nx + f[5] * ny + f[8] * nz;
    const k = 127 / (Math.sqrt(a * a + b * b + c * c) || 1);
    const q = 4 * i;
    o.nor[q] = a * k;
    o.nor[q + 1] = b * k;
    o.nor[q + 2] = c * k;
    o.col[q] = this.rgbm[0];
    o.col[q + 1] = this.rgbm[1];
    o.col[q + 2] = this.rgbm[2];
    o.col[q + 3] = this.rgbm[3] + (this.sway ? 32 * Math.round(7 * Math.min(1, Math.max(0, this.sway(x, y, z)))) : 0);
    o.uv[2 * i] = u;
    o.uv[2 * i + 1] = v;
  }

  private face(a: number, b: number, c: number): void {
    const o = this.out;
    o.idx[o.m] = a;
    o.idx[o.m + 1] = b;
    o.idx[o.m + 2] = c;
    o.m += 3;
  }

  /** Tam giác phẳng. Không cho uv thì lấy theo mặt phẳng gần nhất, tính bằng mét. */
  tri(c: Ink, a: P3, b: P3, d: P3, shade = 1, uv?: readonly [Uv, Uv, Uv]): void {
    const [ux, uy, uz, wx, wy, wz] = [b[0] - a[0], b[1] - a[1], b[2] - a[2], d[0] - a[0], d[1] - a[1], d[2] - a[2]];
    const [nx, ny, nz] = [uy * wz - uz * wy, uz * wx - ux * wz, ux * wy - uy * wx];
    const [ax, ay, az] = [Math.abs(nx), Math.abs(ny), Math.abs(nz)];
    const [iu, iv] = ay >= ax && ay >= az ? [0, 2] : ax >= az ? [2, 1] : [0, 1];
    this.pen(c, shade, 3, 3);
    const n = this.out.n;
    this.vert(a[0], a[1], a[2], nx, ny, nz, uv ? uv[0][0] : a[iu], uv ? uv[0][1] : a[iv]);
    this.vert(b[0], b[1], b[2], nx, ny, nz, uv ? uv[1][0] : b[iu], uv ? uv[1][1] : b[iv]);
    this.vert(d[0], d[1], d[2], nx, ny, nz, uv ? uv[2][0] : d[iu], uv ? uv[2][1] : d[iv]);
    this.face(n, n + 1, n + 2);
  }
  quad(c: Ink, a: P3, b: P3, d: P3, e: P3, shade = 1, uv?: readonly [Uv, Uv, Uv, Uv]): void {
    this.tri(c, a, b, d, shade, uv && [uv[0], uv[1], uv[2]]);
    this.tri(c, a, d, e, shade, uv && [uv[0], uv[2], uv[3]]);
  }

  /** Hình có sẵn của three.js (dựng một lần cho mỗi kích cỡ), giữ pháp tuyến mượt của nó. su, sv: mét trên một đơn vị uv. */
  private geo(c: Ink, key: string, make: () => THREE.BufferGeometry, t: THREE.Matrix4, shade: number, su: number, sv: number): void {
    const { p, n, uv, i } = shape(key, make);
    this.within(t, () => {
      this.pen(c, shade, uv.length / 2, i.length);
      const n0 = this.out.n;
      for (let a = 0, b = 0; b < p.length; a += 2, b += 3) this.vert(p[b], p[b + 1], p[b + 2], n[b], n[b + 1], n[b + 2], uv[a] * su, uv[a + 1] * sv);
      for (let a = 0; a < i.length; a += 3) this.face(n0 + i[a], n0 + i[a + 1], n0 + i[a + 2]);
    });
  }

  box(c: Ink, x: number, y: number, z: number, w: number, h: number, d: number, ry = 0, shade = 1): void {
    const [X, Y, Z] = [w / 2, h / 2, d / 2];
    const face = (a: P3, b: P3, e: P3, f: P3, u: number, v: number): void => {
      // Vân gỗ chạy dọc theo cạnh dài.
      const turn = MAT[c] === 2 && u > v;
      this.quad(c, a, b, e, f, shade, turn ? [[0, 0], [0, u], [v, u], [v, 0]] : [[0, 0], [u, 0], [u, v], [0, v]]);
    };
    this.at(x, y + Y, z, ry, 1, () => {
      face([-X, -Y, Z], [X, -Y, Z], [X, Y, Z], [-X, Y, Z], w, h);
      face([X, -Y, -Z], [-X, -Y, -Z], [-X, Y, -Z], [X, Y, -Z], w, h);
      face([X, -Y, Z], [X, -Y, -Z], [X, Y, -Z], [X, Y, Z], d, h);
      face([-X, -Y, -Z], [-X, -Y, Z], [-X, Y, Z], [-X, Y, -Z], d, h);
      face([-X, Y, Z], [X, Y, Z], [X, Y, -Z], [-X, Y, -Z], w, d);
      face([-X, -Y, -Z], [X, -Y, -Z], [X, -Y, Z], [-X, -Y, Z], w, d);
    });
  }

  /** Thân tròn từ điểm a tới điểm b. */
  limb(c: Ink, a: P3, b: P3, r0: number, r1: number, seg = 12, shade = 1): void {
    const A = new THREE.Vector3(...a);
    const B = new THREE.Vector3(...b);
    const d = B.clone().sub(A);
    const len = d.length();
    const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize());
    const t = new THREE.Matrix4().compose(A.add(B).multiplyScalar(0.5), q, new THREE.Vector3(1, 1, 1));
    this.geo(c, `c${r1.toFixed(3)},${r0.toFixed(3)},${len.toFixed(3)},${seg}`, () => new THREE.CylinderGeometry(r1, r0, len, seg), t, shade, 2 * Math.PI * Math.max(r0, r1), len);
  }

  ball(c: Ink, x: number, y: number, z: number, rx: number, ry = rx, rz = rx, shade = 1): void {
    const n = Math.max(rx, ry, rz) < 0.06 ? 8 : 20;
    this.geo(c, `s${n}`, () => new THREE.SphereGeometry(1, n, Math.ceil(n * 0.7)), new THREE.Matrix4().makeScale(rx, ry, rz).setPosition(x, y, z), shade, 6 * rx, 3 * ry);
  }

  cone(c: Ink, x: number, y: number, z: number, r: number, h: number, seg = 16, shade = 1): void {
    this.geo(c, `k${r.toFixed(3)},${h.toFixed(3)},${seg}`, () => new THREE.ConeGeometry(r, h, seg), new THREE.Matrix4().setPosition(x, y + h / 2, z), shade, 6.28 * r, h);
  }

  /** Khối uốn mượt qua các vòng bầu dục (kín hai đầu); fold: độ sâu nếp gấp theo chiều dài (áo vải), waves: số nếp quanh thân. */
  loft(c: Ink, rings: readonly Ring[], seg = 20, waves = 0, fold: (t: number) => number = () => 0, shade = 1): void {
    const n = rings.length;
    const row = seg + 1;
    const C = rings.map((r) => new THREE.Vector3(r[0], r[1], r[2]));
    const along = C[n - 1].clone().sub(C[0]).normalize();
    const ref = Math.abs(along.z) > 0.75 ? new THREE.Vector3(0, 1, 0) : new THREE.Vector3(0, 0, 1);
    const [T, X, Z] = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()];
    if (LOFT.length < 3 * n * row) LOFT = new Float64Array(6 * n * row);
    const P = LOFT;
    const V: number[] = [];
    let len = 0;
    for (let i = 0, o = 0; i < n; i++) {
      T.copy(C[Math.min(n - 1, i + 1)]).sub(C[Math.max(0, i - 1)]).normalize();
      X.crossVectors(T, ref).normalize();
      Z.crossVectors(X, T);
      const [cx, cy, cz, rx, rz = rx] = rings[i];
      if (i) len += C[i].distanceTo(C[i - 1]) + Math.abs(rx - rings[i - 1][3]);
      V.push(len);
      const f = fold(i / (n - 1));
      for (let j = 0; j <= seg; j++, o += 3) {
        const a = (j / seg) * 2 * Math.PI - Math.PI;
        const k = f ? 1 + f * (Math.cos(a * waves) + 0.45 * Math.cos(a * (waves * 2 + 1) + i * 0.4)) : 1;
        const [s, q] = [Math.sin(a) * rx * k, Math.cos(a) * rz * k];
        P[o] = cx + X.x * s + Z.x * q;
        P[o + 1] = cy + X.y * s + Z.y * q;
        P[o + 2] = cz + X.z * s + Z.z * q;
      }
    }
    this.pen(c, shade, n * row + 2 * (row + 1), 6 * n * seg);
    const n0 = this.out.n;
    const girth = (i: number, j: number): number => (j / seg) * 6.28 * Math.max(rings[i][3], rings[i][4] ?? rings[i][3]);
    for (let i = 0, o = 0; i < n; i++) {
      const [lo, hi] = [3 * row * Math.max(0, i - 1), 3 * row * Math.min(n - 1, i + 1)];
      const at = 3 * row * i;
      for (let j = 0; j <= seg; j++, o += 3) {
        const J = j % seg;
        const [a, b, d] = [at + 3 * ((J + 1) % seg), at + 3 * ((J + seg - 1) % seg), 3 * J];
        const [ux, uy, uz] = [P[a] - P[b], P[a + 1] - P[b + 1], P[a + 2] - P[b + 2]];
        const [wx, wy, wz] = [P[hi + d] - P[lo + d], P[hi + d + 1] - P[lo + d + 1], P[hi + d + 2] - P[lo + d + 2]];
        this.vert(P[o], P[o + 1], P[o + 2], uy * wz - uz * wy, uz * wx - ux * wz, ux * wy - uy * wx, girth(i, j), V[i]);
      }
    }
    for (let i = 0; i < n - 1; i++)
      for (let j = 0; j < seg; j++) {
        const a = n0 + i * row + j;
        this.face(a, a + 1, a + row + 1);
        this.face(a, a + row + 1, a + row);
      }
    for (const i of [0, n - 1]) {
      const k = i ? 1 : -1;
      const m = this.out.n;
      this.vert(C[i].x, C[i].y, C[i].z, along.x * k, along.y * k, along.z * k, 0, V[i]);
      for (let j = 0, o = 3 * row * i; j <= seg; j++, o += 3) this.vert(P[o], P[o + 1], P[o + 2], along.x * k, along.y * k, along.z * k, girth(i, j), V[i]);
      for (let j = 0; j < seg; j++) this.face(m, m + 1 + j, m + 2 + j);
    }
  }

  /** Một chiếc lá, pháp tuyến cho trước để cả tán bắt sáng mượt. */
  leaf(c: Ink, a: P3, b: P3, d: P3, n: P3, shade = 1): void {
    this.pen(c, shade, 3, 3);
    const k = this.out.n;
    this.vert(a[0], a[1], a[2], n[0], n[1], n[2], 0, 0);
    this.vert(b[0], b[1], b[2], n[0], n[1], n[2], 1, 0);
    this.vert(d[0], d[1], d[2], n[0], n[1], n[2], 0.5, 1);
    this.face(k, k + 1, k + 2);
  }

  lamp(x: number, y: number, z: number, size: number): void {
    this.v.set(x, y, z).applyMatrix4(this.m);
    this.lamps.push([this.v.x, this.v.y, this.v.z, size]);
  }
  blob(x: number, z: number, r: number): void {
    this.v.set(x, 0, z).applyMatrix4(this.m);
    this.blobs.push([this.v.x, this.v.y, this.v.z, r]);
  }

  /** Mái bốn phía: lòng mái võng `sag`, bốn góc hếch lên `lift` (đầu đao); lift = 0 cho mái tranh. */
  roof(c: Ink, y: number, w: number, d: number, h: number, ridge: number, sag: number, lift: number): void {
    const N = 20;
    const M = 8;
    const straw = c === 'thatch';
    for (let s = 0; s < 4; s++) {
      const alongX = s % 2 === 0;
      const sgn = s < 2 ? 1 : -1;
      const pt = (i: number, j: number): P3 => {
        const u = (i / N) * 2 - 1;
        const v = j / M;
        const half = alongX ? w / 2 + (ridge / 2 - w / 2) * v : (d / 2) * (1 - v);
        const out = alongX ? (d / 2) * (1 - v) : w / 2 + (ridge / 2 - w / 2) * v;
        const shag = straw && !j ? 0.05 * (1 + Math.sin(i * 12.9)) : 0;
        const yy = y + h * (v - sag * Math.sin(v * Math.PI)) + lift * Math.pow(Math.abs(u), 4) * Math.pow(1 - v, 2) - shag;
        return alongX ? [u * half * sgn, yy, out * sgn] : [out * sgn, yy, -u * half * sgn];
      };
      const [W, L, top] = alongX ? [w, Math.hypot(h, d / 2), ridge / w] : [d, Math.hypot(h, (w - ridge) / 2), 0];
      const uv = (i: number, j: number): Uv => [(i / N - 0.5) * W * (1 + (j / M) * (top - 1)), (j / M) * L];
      for (let i = 0; i < N; i++)
        for (let j = 0; j < M; j++) this.quad(c, pt(i, j), pt(i + 1, j), pt(i + 1, j + 1), pt(i, j + 1), 1, [uv(i, j), uv(i + 1, j), uv(i + 1, j + 1), uv(i, j + 1)]);
      // Diềm mái có bề dày; mái ngói thêm bờ góc.
      const th = straw ? 0.2 : 0.12;
      for (let i = 0; i < N; i++) {
        const [a, b] = [pt(i, 0), pt(i + 1, 0)];
        this.quad(c, [a[0], a[1] - th, a[2]], [b[0], b[1] - th, b[2]], b, a, 0.75);
      }
      if (!straw) for (let j = 0; j < M; j++) this.limb('stone', pt(N, j), pt(N, j + 1), 0.011 * w, 0.011 * w, 8, 0.75);
    }
  }

  get empty(): boolean {
    return !this.lit.n && !this.glow.n && !this.blobs.length;
  }

  /** Gộp thành lưới. */
  bake(mats: KitMaterials): THREE.Group {
    const g = new THREE.Group();
    for (const [p, mat, order] of [[this.lit, mats.lit, 10], [this.glow, mats.glow, 11]] as const) {
      if (!p.n) continue;
      const b = new THREE.BufferGeometry();
      b.setAttribute('position', new THREE.BufferAttribute(p.pos.slice(0, 3 * p.n), 3));
      b.setAttribute('normal', new THREE.BufferAttribute(p.nor.slice(0, 4 * p.n), 4, true));
      b.setAttribute('color', new THREE.BufferAttribute(p.col.slice(0, 4 * p.n), 4, true));
      b.setAttribute('uv', new THREE.BufferAttribute(p.uv.slice(0, 2 * p.n), 2));
      b.setIndex(new THREE.BufferAttribute(p.n < 65536 ? Uint16Array.from(p.idx.subarray(0, p.m)) : p.idx.slice(0, p.m), 1));
      b.computeBoundingSphere();
      const mesh = new THREE.Mesh(b, mat);
      mesh.renderOrder = order;
      mesh.castShadow = p === this.lit;
      g.add(mesh);
    }
    if (this.blobs.length) g.add(blobMesh(this.blobs, mats.blob));
    return g;
  }
}

export interface KitMaterials {
  lit: THREE.Material;
  glow: THREE.Material;
  mirrorLit: THREE.Material;
  mirrorGlow: THREE.Material;
  lamp: THREE.Material;
  blob: THREE.Material;
}

/** Quầng sáng của các ngọn đèn. */
export function lampPoints(lamps: readonly (readonly [number, number, number, number])[], mat: THREE.Material): THREE.Points {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(lamps.flatMap(([x, y, z]) => [x, y, z]), 3));
  g.setAttribute('aSize', new THREE.Float32BufferAttribute(lamps.map((l) => l[3]), 1));
  const p = new THREE.Points(g, mat);
  p.renderOrder = 14;
  p.frustumCulled = false;
  return p;
}

/** Bóng mờ dưới chân người và vật: nhờ nó mà ai cũng đứng trên đất chứ không lơ lửng. */
function blobMesh(blobs: readonly (readonly [number, number, number, number])[], mat: THREE.Material): THREE.Mesh {
  const pos: number[] = [];
  const uv: number[] = [];
  for (const [x, y, z, r] of blobs)
    for (const [a, b] of [[-1, -1], [1, 1], [1, -1], [-1, -1], [-1, 1], [1, 1]] as const) {
      pos.push(x + a * r, y + 0.012, z + b * r);
      uv.push(a, b);
    }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  const m = new THREE.Mesh(g, mat);
  m.renderOrder = 12;
  return m;
}

// ------------------------------------------------------------ Đồ vật và nhà cửa

/** Cái cày: thân cong, tay cầm, lưỡi. Mũi về +Z. */
export function plough(k: Kit): void {
  k.limb('wood', [0, 0.14, 0], [0, 0.98, -0.62], 0.045, 0.035);
  k.limb('wood', [-0.14, 0.96, -0.62], [0.14, 0.96, -0.62], 0.028, 0.028);
  k.limb('wood', [0, 0.36, -0.16], [0, 0.74, 0.7], 0.04, 0.035);
  k.limb('wood', [0, 0.74, 0.7], [0, 0.6, 1.8], 0.035, 0.03);
  k.limb('wood', [0, 0.02, 0.3], [0, 0.48, 0.14], 0.03, 0.03);
  k.tri('stone', [-0.1, 0.12, 0.06], [0.1, 0.12, 0.06], [0, 0.01, 0.5]);
  k.tri('stone', [-0.1, 0.12, 0.06], [0, 0.01, 0.5], [0, 0.2, 0.12]);
  k.tri('stone', [0.1, 0.12, 0.06], [0, 0.2, 0.12], [0, 0.01, 0.5]);
}

/** Nhà tranh ba gian, cửa hắt ánh đèn về +Z. */
export function hut(k: Kit, lit = true): void {
  k.box('wall', 0, 0, 0, 5, 1.9, 3);
  for (const x of [-2.6, -0.9, 0.9, 2.6]) k.limb('wood', [x, 0, 2.1], [x, 1.9, 2.1], 0.07, 0.07);
  if (lit) {
    k.quad('lamp', [-0.6, 0.1, 1.52], [0.6, 0.1, 1.52], [0.6, 1.65, 1.52], [-0.6, 1.65, 1.52]);
    k.quad('lamp', [1.2, 0.8, 1.52], [1.9, 0.8, 1.52], [1.9, 1.4, 1.52], [1.2, 1.4, 1.52], 0.7);
    for (const x of [1.43, 1.67]) k.box('wood', x, 0.8, 1.54, 0.05, 0.6, 0.02);
    k.lamp(0, 0.9, 1.8, 3.4);
  }
  k.roof('thatch', 1.75, 6.6, 5.2, 2.2, 3.6, -0.05, 0);
}

/** Nhà sàn: cột cao, sàn rộng, cầu thang, bếp lửa trong nhà. */
export function stiltHouse(k: Kit): void {
  for (const x of [-3, -1, 1, 3]) for (const z of [-1.8, 0, 1.8]) k.limb('wood', [x, 0, z], [x, 3.4, z], 0.1, 0.09);
  k.box('bamboo', 0, 1.7, 0.3, 7.2, 0.14, 5, 0, 0.8);
  k.box('wall', 0, 1.84, -0.2, 6.3, 1.5, 3.5);
  k.quad('lamp', [-0.5, 1.9, 1.57], [0.5, 1.9, 1.57], [0.5, 3.2, 1.57], [-0.5, 3.2, 1.57]);
  for (const x of [-2, 2]) k.quad('lamp', [x - 0.4, 2.3, 1.57], [x + 0.4, 2.3, 1.57], [x + 0.4, 2.95, 1.57], [x - 0.4, 2.95, 1.57], 0.7);
  k.lamp(0, 2.5, 1.9, 3.6);
  for (let i = 0; i < 6; i++) k.box('wood', 2.6, 0.2 + i * 0.28, 3.9 - i * 0.2, 0.9, 0.06, 0.16);
  for (const s of [-0.45, 0.45]) k.limb('wood', [2.6 + s, 0, 4.1], [2.6 + s, 1.8, 2.8], 0.05, 0.05);
  k.roof('thatch', 3.1, 8.8, 6.4, 3, 4.2, -0.04, 0);
}

/** Điện nhiều tầng mái ngói, đầu đao cong, trên nền đá có bậc; mặt về +Z. */
export function hall(k: Kit, w: number, d: number, tiers = 2, base = 1.2): void {
  k.box('stone', 0, 0, 0, w * 1.18, base, d * 1.3);
  for (let i = 0; i < 4; i++) k.box('stone', 0, 0, d * 0.65 + 0.22 * (4 - i), w * 0.28, (base * (i + 1)) / 5, 0.44, 0, 0.92);
  let y = base;
  let [a, b] = [w, d];
  for (let t = 0; t < tiers; t++) {
    const H = t ? w * 0.07 : w * 0.2 + 0.6;
    k.box('lacquer', 0, y, 0, a * 0.82, H, b * 0.74, 0, 0.8);
    if (!t) {
      const n = Math.max(4, Math.round(w / 2.4));
      for (let i = 0; i <= n; i++) k.limb('lacquer', [(i / n - 0.5) * a * 0.92, y, b * 0.5], [(i / n - 0.5) * a * 0.92, y + H, b * 0.5], 0.17, 0.16, 18);
      for (let i = 0; i < n; i++) {
        const x = ((i + 0.5) / n - 0.5) * a * 0.8;
        const hw = (a / n) * 0.24;
        k.quad('lamp', [x - hw, y + 0.2, b * 0.375], [x + hw, y + 0.2, b * 0.375], [x + hw, y + H * 0.72, b * 0.375], [x - hw, y + H * 0.72, b * 0.375], 0.6);
        k.box('wood', x, y + 0.2, b * 0.38, 0.07, H * 0.6, 0.04);
      }
      k.lamp(0, y + H * 0.5, b * 0.55, w * 0.42);
    }
    y += H;
    const rise = w * (t === tiers - 1 ? 0.2 : 0.1) + 0.3;
    k.roof('roof', y - 0.1, a * 1.22, b * 1.35, rise, a * (t === tiers - 1 ? 0.5 : 0.72), 0.16, w * 0.045 + 0.25);
    y += rise - 0.15;
    a *= 0.74;
    b *= 0.7;
  }
  // Bờ nóc với hai đầu kìm cong.
  k.box('gold', 0, y, 0, a * 0.72, 0.22, 0.24, 0, 0.8);
  for (const s of [-1, 1]) k.limb('gold', [a * 0.35 * s, y + 0.1, 0], [a * 0.42 * s, y + 0.1 + w * 0.05, 0], 0.16, 0.04, 6, 0.8);
}

/** Cổng thành: khối gạch có vòm, lầu phía trên; mặt về +Z. */
export function gate(k: Kit, w: number): void {
  const h = w * 0.34;
  for (const s of [-1, 1]) k.box('brick', s * w * 0.31, 0, 0, w * 0.38, h, w * 0.32);
  k.box('brick', 0, h * 0.68, 0, w * 0.26, h * 0.32, w * 0.32);
  k.box('brick', 0, h, 0, w * 1.02, 0.3, w * 0.34, 0, 0.85);
  for (let i = 0; i < 11; i++) k.box('brick', (i / 10 - 0.5) * w * 0.96, h + 0.3, w * 0.16, w * 0.045, 0.5, 0.3, 0, 0.9);
  k.at(0, h + 0.3, 0, 0, 1, () => hall(k, w * 0.56, w * 0.22, 2, 0.15));
}

export function wall(k: Kit, x0: number, z0: number, x1: number, z1: number, h: number): void {
  const L = Math.hypot(x1 - x0, z1 - z0);
  const ry = -Math.atan2(z1 - z0, x1 - x0);
  k.at((x0 + x1) / 2, 0, (z0 + z1) / 2, ry, 1, () => {
    k.box('brick', 0, 0, 0, L, h, 1.6);
    const n = Math.round(L / 2);
    for (let i = 0; i < n; i++) k.box('brick', ((i + 0.5) / n - 0.5) * L, h, 0.6, 1, 0.55, 0.4, 0, 0.88);
  });
}

/** Kỳ đài Huế: ba tầng bệ. Lá cờ là vật động, dựng riêng. */
export function flagTower(k: Kit): void {
  k.box('brick', 0, 0, 0, 24, 5.5, 18);
  k.box('brick', 0, 5.5, 0, 18, 5, 13, 0, 0.94);
  k.box('brick', 0, 10.5, 0, 12, 5, 8, 0, 0.88);
  k.limb('wood', [0, 15.5, 0], [0, 38, 0], 0.4, 0.2, 8);
}

/** Tháp Chăm: thân gạch thu dần, cửa vòm nhọn. */
export function chamTower(k: Kit): void {
  k.box('brick', 0, 0, 0, 6.4, 1, 6.4);
  k.box('brick', 0, 1, 0, 5, 6, 5);
  for (const x of [-2, -0.7, 0.7, 2]) k.box('brick', x, 1, 2.5, 0.42, 5.6, 0.3, 0, 1.15);
  k.box('brick', 0, 1, 2.8, 2, 3.4, 1.2, 0, 1.1);
  k.cone('brick', 0, 4.4, 2.8, 1.5, 1.7, 4);
  let y = 7;
  for (let i = 0; i < 4; i++) {
    const s = 4.7 * (1 - i * 0.2);
    k.box('brick', 0, y, 0, s * 1.14, 0.35, s * 1.14, 0, 1.12);
    k.box('brick', 0, y + 0.35, 0, s * 0.86, 1.7 - i * 0.2, s * 0.86);
    for (const a of [-1, 1]) for (const b of [-1, 1]) k.cone('brick', a * s * 0.46, y + 0.35, b * s * 0.46, 0.35, 1.1, 5);
    y += 2.05 - i * 0.2;
  }
  k.cone('brick', 0, y, 0, 1.1, 1.8, 6);
}

/** Trống lớn trên giá. */
export function drum(k: Kit): void {
  k.blob(0, 0, 0.9);
  k.loft('lacquer', [[0, 1.15, -0.5, 0.44], [0, 1.15, -0.3, 0.53], [0, 1.15, 0, 0.565], [0, 1.15, 0.3, 0.53], [0, 1.15, 0.5, 0.44]], 40, 0, undefined, 1.2);
  for (const z of [-0.51, 0.51]) {
    k.limb('sail', [0, 1.15, z - 0.01], [0, 1.15, z + 0.01], 0.43, 0.43, 40, 1.4);
    for (let i = 0; i < 26; i++) k.ball('gold', 0.458 * Math.cos(i * 0.2417), 1.15 + 0.458 * Math.sin(i * 0.2417), z * 0.93, 0.016);
  }
  for (const s of [-1, 1]) for (const z of [-0.4, 0.4]) k.limb('wood', [0.5 * s, 0, z], [0.36 * s, 1, z], 0.05, 0.05);
  k.box('wood', 0, 0.5, 0.4, 0.9, 0.08, 0.06);
  k.box('wood', 0, 0.5, -0.4, 0.9, 0.08, 0.06);
}

/** Đèn lồng treo cọc. */
export function lanternPost(k: Kit, h = 2.4): void {
  k.blob(0, 0, 0.25);
  k.limb('wood', [0, 0, 0], [0, h, 0], 0.05, 0.04);
  k.limb('wood', [0, h - 0.05, 0], [0.45, h + 0.05, 0], 0.03, 0.025);
  k.limb('wood', [0, h - 0.35, 0], [0.22, h, 0], 0.018, 0.018);
  const y = h - 0.34;
  k.loft('lamp', [[0.42, y - 0.2, 0, 0.08], [0.42, y - 0.13, 0, 0.14], [0.42, y, 0, 0.165], [0.42, y + 0.13, 0, 0.14], [0.42, y + 0.2, 0, 0.08]], 24);
  for (let i = 0; i < 10; i++) {
    const a = (i / 10) * 2 * Math.PI;
    const q = (r: number, dy: number): P3 => [0.42 + Math.sin(a) * r, y + dy, Math.cos(a) * r];
    for (const [r0, y0, r1, y1] of [[0.082, -0.2, 0.142, -0.13], [0.142, -0.13, 0.167, 0], [0.167, 0, 0.142, 0.13], [0.142, 0.13, 0.082, 0.2]] as const) k.limb('wood', q(r0, y0), q(r1, y1), 0.004, 0.004, 4);
  }
  for (const d of [-0.22, 0.2]) k.limb('lacquer', [0.42, y + d, 0], [0.42, y + d + 0.03, 0], 0.09, 0.09, 20);
  k.limb('wood', [0.42, y + 0.2, 0], [0.42, h + 0.04, 0], 0.006, 0.006, 5);
  k.limb('red', [0.42, y - 0.42, 0], [0.42, y - 0.21, 0], 0.03, 0.008, 10);
  k.lamp(0.42, y, 0, 1.9);
}

/** Thuyền: thân dài L, mũi về +Z; sails: số cột buồm cánh dơi. Mặt boong ở y = deck. */
export function ship(k: Kit, L: number, deck: number, sails: readonly { z: number; h: number; turn: number }[]): void {
  const W = L * 0.17;
  const N = 14;
  const half = (t: number): number => W * Math.pow(Math.max(0, Math.sin(Math.PI * (0.09 + 0.86 * t))), 0.55) * (t > 0.82 ? 1 - (t - 0.82) * 4.6 : 1);
  const rise = (t: number): number => deck + L * 0.11 * Math.pow(Math.abs(t * 2 - 1), 2.6);
  const keel = (t: number): number => -0.3 + deck * 1.1 * Math.pow(Math.abs(t * 2 - 1), 4);
  for (let i = 0; i < N; i++) {
    const [a, b] = [i / N, (i + 1) / N];
    const [za, zb] = [(a - 0.5) * L, (b - 0.5) * L];
    for (const s of [-1, 1]) {
      const A: P3 = [half(a) * s, rise(a) + 0.55, za];
      const B: P3 = [half(b) * s, rise(b) + 0.55, zb];
      const C: P3 = [half(b) * 0.55 * s, keel(b), zb];
      const D: P3 = [half(a) * 0.55 * s, keel(a), za];
      k.quad('wood', A, B, C, D, 0.8 + 0.12 * (i % 2));
      k.limb('wood', A, B, 0.07, 0.07, 5, 1.15);
      k.limb('wood', [half(a) * s * 0.98, rise(a), za], A, 0.04, 0.04, 4);
    }
    // Ván boong.
    for (let j = 0; j < 5; j++) {
      const [u, v] = [j / 5, (j + 1) / 5];
      const q = (t: number, w: number, z: number): P3 => [half(t) * (w * 2 - 1), rise(t), z];
      k.quad('bamboo', q(a, u, za), q(b, u, zb), q(b, v, zb), q(a, v, za), 0.62 + 0.1 * ((i + j) % 2));
    }
  }
  for (const m of sails) {
    const top = deck + m.h;
    k.limb('wood', [0, deck - 0.5, m.z], [0, top, m.z], 0.14, 0.08, 8);
    const R = 7;
    const w = m.h * 0.52;
    const P = (i: number, e: number): P3 => {
      const t = i / R;
      const x = e * w * (e > 0 ? 1 - 0.55 * t * t : 0.34) - (e < 0 ? 0 : 0);
      const belly = 0.1 * w * Math.sin(Math.PI * t);
      return [x * Math.cos(m.turn), deck + 1.1 + (m.h - 1.4) * t + (e > 0 ? 0.5 * t : 0), m.z + 0.16 + x * Math.sin(m.turn) + belly];
    };
    for (let i = 0; i < R; i++) {
      k.quad('sail', P(i, -1), P(i, 1), P(i + 1, 1), P(i + 1, -1), 0.9 + 0.1 * (i % 2));
      k.limb('bamboo', P(i, -1), P(i, 1), 0.035, 0.03, 4);
    }
  }
}
