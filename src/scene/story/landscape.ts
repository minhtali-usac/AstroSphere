// Đường chân trời của từng nơi trong «Chuyện trời Việt»: hình cắt bóng dựng bằng hình học (không dùng ảnh), luôn sắc nét khi
// phóng to. Chỉ là minh hoạ không khí, không phải cảnh thật; giữ thấp (vài độ) để không che các sao sát chân trời.

import * as THREE from 'three';

export type LandKind = 'paddy' | 'mountain' | 'sea' | 'citadel' | 'harbour' | 'hue' | 'yard' | 'three';

type Pt = [number, number]; // (phương vị, độ cao), độ
const DEG = Math.PI / 180;

class Builder {
  readonly pos: number[] = [];
  readonly depth: number[] = [];
  constructor(private readonly R: number) {}

  private vertex([az, alt]: Pt, depth: number): void {
    const r = this.R;
    this.pos.push(r * Math.sin(az * DEG), r * Math.tan(alt * DEG), -r * Math.cos(az * DEG));
    this.depth.push(depth);
  }

  /** Đa giác đơn (không tự cắt). depth 0 = gần (đậm), 1 = xa (nhạt). */
  poly(pts: Pt[], depth = 0): void {
    const v2 = pts.map(([x, y]) => new THREE.Vector2(x, y));
    for (const f of THREE.ShapeUtils.triangulateShape(v2, [])) for (const i of f) this.vertex(pts[i], depth);
  }

  /** Dải đồi từ phương vị a tới b, độ cao theo hàm f(az). */
  ridge(a: number, b: number, f: (az: number) => number, depth: number, step = 0.4, base = -2.2): void {
    for (let x = a; x < b; x += step) {
      const y = Math.min(b, x + step);
      const p0: Pt = [x, base];
      const p1: Pt = [y, base];
      const p2: Pt = [y, f(y)];
      const p3: Pt = [x, f(x)];
      for (const p of [p0, p1, p2, p0, p2, p3]) this.vertex(p, depth);
    }
  }
}

/** Nhiễu mượt tuần hoàn 360°, cố định theo hạt giống. */
function wave(seed: number): (az: number) => number {
  const k = [3, 5, 8, 13, 21].map((n, i) => [n, ((seed * (i + 3) * 7919) % 360) * DEG, 1 / (i + 1.2)] as const);
  const sum = k.reduce((a, [, , w]) => a + w, 0);
  return (az) => k.reduce((a, [n, p, w]) => a + w * (0.5 + 0.5 * Math.sin(n * az * DEG + p)), 0) / sum;
}

/** Luỹ tre: bờ lá gợn tròn. */
const hedge = (b: Builder, a: number, c: number, height: number, depth = 0.25): void =>
  b.ridge(a, c, (x) => {
    const t = (x - a) / (c - a);
    const env = Math.min(1, 8 * t, 8 * (1 - t));
    return -0.6 + height * env * (0.62 + 0.26 * Math.abs(Math.sin(x * 2.3)) + 0.12 * Math.abs(Math.sin(x * 7.1 + 1)));
  }, depth, 0.12);

/** Cây cau, cây dừa: thân mảnh và tàu lá. */
function palm(b: Builder, az: number, h: number, depth = 0): void {
  const w = h * 0.02;
  b.poly([[az - w, -0.8], [az + w, -0.8], [az + w * 0.7, h], [az - w * 0.7, h]], depth);
  for (const [ang, len] of [[10, 0.42], [50, 0.36], [95, 0.28], [130, 0.36], [170, 0.42], [-18, 0.34], [198, 0.34]] as const) {
    const c = Math.cos(ang * DEG);
    const s = Math.sin(ang * DEG);
    const L = h * len;
    const tip: Pt = [az + c * L, h + s * L - 0.12 * L];
    const mid: Pt = [az + c * L * 0.55, h + s * L * 0.62 + 0.1 * L];
    b.poly([[az, h - w], mid, tip, [az + c * L * 0.5, h + s * L * 0.5 - 0.03 * L]], depth);
  }
}

/** Nhà tranh hoặc nhà sàn (có cột). */
function house(b: Builder, az: number, w: number, stilts = false, depth = 0): void {
  const y = stilts ? 0.35 * w : 0;
  if (stilts) for (const x of [-0.42, -0.14, 0.14, 0.42]) b.poly([[az + x * w - 0.03, -0.6], [az + x * w + 0.03, -0.6], [az + x * w + 0.03, y], [az + x * w - 0.03, y]], depth);
  else b.poly([[az - 0.5 * w, -0.6], [az + 0.5 * w, -0.6], [az + 0.5 * w, 0], [az - 0.5 * w, 0]], depth);
  b.poly([[az - 0.45 * w, y], [az + 0.45 * w, y], [az + 0.45 * w, y + 0.22 * w], [az - 0.45 * w, y + 0.22 * w]], depth);
  b.poly([[az - 0.62 * w, y + 0.16 * w], [az + 0.62 * w, y + 0.16 * w], [az + 0.32 * w, y + 0.56 * w], [az - 0.32 * w, y + 0.56 * w]], depth);
}

/** Cung điện nhiều tầng mái, đầu đao cong. */
function palace(b: Builder, az: number, w: number, tiers = 2, depth = 0): void {
  let y = 0.2;
  let half = w / 2;
  b.poly([[az - half * 1.15, -0.8], [az + half * 1.15, -0.8], [az + half * 1.1, y], [az - half * 1.1, y]], depth);
  for (let i = 0; i < tiers; i++) {
    const wall = w * 0.1;
    b.poly([[az - half * 0.8, y], [az + half * 0.8, y], [az + half * 0.8, y + wall], [az - half * 0.8, y + wall]], depth);
    y += wall;
    const rise = w * 0.11;
    b.poly(
      [
        [az - half * 1.12, y + rise * 0.28],
        [az - half * 0.92, y - rise * 0.02],
        [az + half * 0.92, y - rise * 0.02],
        [az + half * 1.12, y + rise * 0.28],
        [az + half * 0.82, y + rise * 0.42],
        [az + half * 0.6, y + rise],
        [az - half * 0.6, y + rise],
        [az - half * 0.82, y + rise * 0.42],
      ],
      depth,
    );
    y += rise;
    half *= 0.68;
  }
}

/** Kỳ đài Huế: ba tầng bệ, cột cờ và lá cờ. */
function flagTower(b: Builder, az: number, s: number, depth = 0): void {
  b.poly([[az - 2.2 * s, -0.8], [az + 2.2 * s, -0.8], [az + 2 * s, 0.7 * s], [az - 2 * s, 0.7 * s]], depth);
  b.poly([[az - 1.5 * s, 0.7 * s], [az + 1.5 * s, 0.7 * s], [az + 1.35 * s, 1.3 * s], [az - 1.35 * s, 1.3 * s]], depth);
  b.poly([[az - 0.9 * s, 1.3 * s], [az + 0.9 * s, 1.3 * s], [az + 0.8 * s, 1.85 * s], [az - 0.8 * s, 1.85 * s]], depth);
  b.poly([[az - 0.05 * s, 1.85 * s], [az + 0.05 * s, 1.85 * s], [az + 0.03 * s, 5 * s], [az - 0.03 * s, 5 * s]], depth);
  b.poly([[az, 5 * s], [az, 4.2 * s], [az + 0.9 * s, 4.35 * s], [az + 1.5 * s, 4.15 * s], [az + 1.45 * s, 4.85 * s], [az + 0.8 * s, 5.02 * s]], depth);
}

/** Thuyền buồm. */
function boat(b: Builder, az: number, s: number, depth = 0): void {
  b.poly([[az - 1.5 * s, 0.16 * s], [az - 1.05 * s, -0.5 * s], [az + 1 * s, -0.5 * s], [az + 1.65 * s, 0.3 * s], [az + 0.9 * s, 0.02 * s], [az - 0.9 * s, -0.02 * s]], depth);
  b.poly([[az - 0.04 * s, 0], [az + 0.04 * s, 0], [az + 0.04 * s, 2.5 * s], [az - 0.04 * s, 2.5 * s]], depth);
  b.poly([[az + 0.1 * s, 0.25 * s], [az + 1.25 * s, 0.4 * s], [az + 1.1 * s, 1.5 * s], [az + 0.1 * s, 2.45 * s]], depth);
  b.poly([[az - 0.12 * s, 0.25 * s], [az - 0.95 * s, 0.35 * s], [az - 0.75 * s, 1.25 * s], [az - 0.12 * s, 2.1 * s]], depth);
}

export function buildLandscape(kind: LandKind, R: number): THREE.BufferGeometry {
  const b = new Builder(R);
  const [n1, n2] = [wave(11), wave(29)];
  // Dải đất mỏng che khe giữa mặt đất và chân trời ở mọi nơi (trừ biển, nơi mặt nước chạy tới chân trời).
  if (kind === 'three') return pack(b);
  if (kind !== 'sea') b.ridge(0, 360, (x) => 0.12 + 0.25 * n1(x * 3), 0.5, 1);
  if (kind === 'paddy') {
    b.ridge(250, 400, (x) => -0.4 + 2.2 * n1(x) * Math.sin(((x - 250) / 150) * Math.PI), 0.9, 0.5);
    for (const [a, c, h] of [[18, 52, 2.2], [104, 128, 2.6], [146, 158, 1.7], [196, 226, 2.4], [300, 338, 2.6]] as const) hedge(b, a, c, h);
    for (const [az, h] of [[57, 4.6], [59.5, 3.9], [101, 4.8], [131, 5], [133.2, 4.2], [229, 4.6], [297, 4.4]] as const) palm(b, az, h);
    house(b, 109, 3);
    house(b, 119, 2.5);
    house(b, 211, 3);
    house(b, 318, 2.8);
  } else if (kind === 'mountain') {
    b.ridge(0, 360, (x) => 1 + 4.2 * n1(x + 40), 1, 0.4);
    b.ridge(0, 360, (x) => 0.2 + 2.6 * n2(x * 1.6), 0.6, 0.4);
    hedge(b, 130, 152, 2, 0.15);
    for (const [az, w] of [[66, 3.4], [73, 2.8], [112, 3.2], [247, 3], [282, 3.2]] as const) house(b, az, w, true);
    for (const [az, h] of [[61, 5], [78, 4.4], [117, 4.8], [242, 4.6]] as const) palm(b, az, h);
  } else if (kind === 'sea') {
    b.ridge(286, 350, (x) => -0.4 + 1.6 * n1(x) * Math.sin(((x - 286) / 64) * Math.PI), 1, 0.4);
    boat(b, 152, 1.7);
    boat(b, 216, 1.1, 0.3);
    boat(b, 98, 0.8, 0.5);
  } else if (kind === 'citadel') {
    b.ridge(20, 160, (x) => 0.2 + 0.9 * n2(x), 0.9, 0.5);
    b.ridge(185, 238, () => 0.55, 0.2, 2);
    palace(b, 212, 11, 3);
    palace(b, 198, 6, 2, 0.2);
    palace(b, 226, 6, 2, 0.2);
    palace(b, 128, 8, 2, 0.1);
    palace(b, 62, 7, 2, 0.2);
    hedge(b, 140, 160, 1.8);
    hedge(b, 290, 330, 1.7, 0.4);
    for (const [az, h] of [[137, 4.4], [163, 4], [240, 4.2], [72, 4]] as const) palm(b, az, h);
  } else if (kind === 'harbour') {
    b.ridge(200, 350, (x) => -0.3 + 3.2 * n1(x + 90) * Math.sin(((x - 200) / 150) * Math.PI), 0.9, 0.4);
    boat(b, 98, 1.6);
    boat(b, 127, 1.2, 0.2);
    boat(b, 74, 0.9, 0.4);
    house(b, 165, 3);
    house(b, 172, 2.6);
    house(b, 186, 2.8);
    for (const [az, h] of [[160, 5], [177, 4.4], [191, 4.8], [60, 4.2]] as const) palm(b, az, h);
  } else if (kind === 'hue') {
    b.ridge(180, 330, (x) => 0.2 + 3 * n2(x) * Math.sin(((x - 180) / 150) * Math.PI), 1, 0.4);
    // Núi Ngự Bình: đỉnh phẳng, hai sườn cân.
    b.poly([[146, -0.8], [178, -0.8], [167, 2.7], [157, 2.7]], 0.75);
    b.ridge(18, 118, () => 0.6, 0.25, 2);
    palace(b, 40, 9, 2);
    palace(b, 335, 7, 2, 0.15);
    flagTower(b, 128, 1);
    for (const [az, h] of [[115, 3.8], [141, 4.2], [300, 4], [22, 4]] as const) palm(b, az, h);
  } else {
    // Sân đo bóng: chân trời thoáng, lũy xa.
    b.ridge(0, 360, (x) => 0.3 + 1.6 * n1(x + 70), 0.9, 0.5);
    hedge(b, 205, 235, 2);
    hedge(b, 330, 356, 1.8);
    palace(b, 300, 9, 2, 0.3);
    for (const [az, h] of [[238, 4.4], [326, 4.6], [290, 4], [200, 3.8]] as const) palm(b, az, h);
  }
  return pack(b);
}

function pack(b: Builder): THREE.BufferGeometry {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(b.pos, 3));
  g.setAttribute('aDepth', new THREE.Float32BufferAttribute(b.depth, 1));
  return g;
}
