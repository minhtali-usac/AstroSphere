// Người, trâu và cây cỏ của «Chuyện trời Việt», dựng bằng các khối uốn mượt của kit.ts: nếp áo, gương mặt, bàn tay, tàu lá.
// Áo mũ là minh hoạ gợi không khí, không phải phục dựng trang phục của từng triều đại.

import * as THREE from 'three';
import type { Ink, Kit, P3, Ring } from './kit';

const DEG = Math.PI / 180;

export interface Person {
  /** Áo (hoặc áo dài quan), quần. */
  cloth: Ink;
  legs?: Ink;
  /** robe: áo dài chấm gót. */
  robe?: boolean;
  hat?: 'non' | 'khan' | 'quan' | 'rong' | 'none';
  /** Cúi người (độ) và hai tay: [đưa ra trước, dang ngang] (độ; 0 = buông xuôi). */
  bend?: number;
  l?: readonly [number, number];
  r?: readonly [number, number];
  hold?: 'lamp' | 'scroll' | 'gong' | 'seedlings';
  sit?: boolean;
  /** Ngửa đầu nhìn trời (độ). */
  up?: number;
}

const TRIM: Partial<Record<Ink, Ink>> = { red: 'gold', blue: 'white', green: 'gold', gold: 'red', dark: 'blue', brown: 'dark', white: 'brown' };

/** Gương mặt và mái tóc, trong hệ của đầu: gốc ở giữa đầu, mặt về +Z. */
function head(k: Kit, hat: NonNullable<Person['hat']>): void {
  k.loft('skin', [[0, -0.135, 0.028, 0.012, 0.012], [0, -0.128, 0.026, 0.038, 0.034], [0, -0.1, 0.016, 0.064, 0.066], [0, -0.06, 0.006, 0.082, 0.09], [0, -0.01, 0, 0.09, 0.102], [0, 0.05, -0.004, 0.092, 0.104], [0, 0.1, -0.01, 0.074, 0.084], [0, 0.128, -0.012, 0.03, 0.034]], 24);
  // Tóc ôm sau gáy và đỉnh đầu, chừa trán.
  k.loft('hair', [[0, -0.09, -0.05, 0.055, 0.05], [0, -0.04, -0.03, 0.09, 0.08], [0, 0.03, -0.024, 0.101, 0.096], [0, 0.075, -0.012, 0.1, 0.106], [0, 0.12, -0.012, 0.076, 0.083], [0, 0.146, -0.014, 0.012, 0.012]], 24, 14, () => 0.012);
  for (const s of [-1, 1]) {
    k.ball('skin', 0.092 * s, -0.012, -0.004, 0.012, 0.028, 0.018, 0.9);
    // Mắt to và có đốm sáng, kiểu nhân vật hoạt hình vẽ tay: đọc được nét mặt cả khi đứng xa.
    k.ball('white', 0.034 * s, 0.004, 0.088, 0.019, 0.012, 0.011, 1.25);
    k.ball('iris', 0.033 * s, 0.002, 0.0965, 0.0105, 0.0115, 0.005);
    k.ball('white', 0.029 * s, 0.007, 0.1005, 0.0032, 0.0032, 0.002, 1.4);
    k.limb('hair', [0.013 * s, 0.033, 0.1], [0.056 * s, 0.038, 0.083], 0.0062, 0.0036, 6);
    k.limb('hair', [0.018 * s, 0.0155, 0.0985], [0.052 * s, 0.013, 0.087], 0.0026, 0.002, 5);
  }
  k.loft('skin', [[0, 0.022, 0.094, 0.008, 0.008], [0, -0.005, 0.102, 0.01, 0.011], [0, -0.028, 0.107, 0.0165, 0.014], [0, -0.038, 0.1, 0.012, 0.008]], 10);
  k.ball('lip', 0, -0.064, 0.0925, 0.022, 0.0055, 0.008);
  k.ball('lip', 0, -0.072, 0.0905, 0.017, 0.006, 0.008, 1.1);
  if (hat === 'non') {
    // Nón lá: chóp nhọn, vành tròn, quai lụa.
    k.loft('hat', [[0, 0.02, 0.005, 0.285], [0, 0.085, 0.004, 0.2], [0, 0.15, 0.002, 0.115], [0, 0.21, 0, 0.035], [0, 0.236, 0, 0.003]], 40);
    k.loft('bamboo', [[0, 0.013, 0.005, 0.285], [0, 0.026, 0.005, 0.287]], 40, 0, undefined, 0.8);
    for (const s of [-1, 1]) k.limb('red', [0.1 * s, 0.07, 0.02], [0.03 * s, -0.13, 0.045], 0.006, 0.006, 5);
  } else if (hat === 'khan') {
    for (let i = 0; i < 5; i++) {
      const [y, a, b] = [0.048 + i * 0.017, 0.106 - i * 0.003, 0.117 - i * 0.003];
      k.loft('dark', [[0, y, -0.004, a, b], [0, y + 0.01, -0.004, a + 0.008, b + 0.008], [0, y + 0.02, -0.004, a, b]], 28, 0, undefined, 1 + 0.12 * (i % 2));
    }
  } else if (hat === 'rong') {
    k.loft('dark', [[0, 0.07, 0, 0.11], [0, 0.066, 0, 0.27], [0, 0.074, 0, 0.275], [0, 0.084, 0, 0.12], [0, 0.17, -0.005, 0.11], [0, 0.21, -0.008, 0.085], [0, 0.222, -0.008, 0.01]], 32);
    k.loft('gold', [[0, 0.086, 0, 0.1225], [0, 0.102, 0, 0.121]], 28);
  } else if (hat === 'quan') {
    // Mũ cánh chuồn.
    k.loft('dark', [[0, 0.045, -0.004, 0.104, 0.114], [0, 0.105, -0.01, 0.1, 0.104], [0, 0.112, -0.012, 0.06, 0.06]], 28);
    k.loft('dark', [[0, 0.1, -0.05, 0.078, 0.056], [0, 0.18, -0.056, 0.07, 0.05], [0, 0.2, -0.058, 0.02, 0.015]], 22);
    k.loft('gold', [[0, 0.05, -0.004, 0.1055, 0.1155], [0, 0.062, -0.004, 0.1055, 0.1155]], 28);
    k.ball('gold', 0, 0.082, 0.104, 0.016, 0.016, 0.006);
    for (const s of [-1, 1]) k.loft('dark', [[0.07 * s, 0.1, -0.09, 0.005, 0.01], [0.15 * s, 0.11, -0.095, 0.005, 0.026], [0.27 * s, 0.105, -0.09, 0.005, 0.03], [0.33 * s, 0.1, -0.085, 0.004, 0.012]], 10);
  } else {
    // Búi tóc và vài lọn buông, bay nhẹ.
    k.ball('hair', 0, 0.12, -0.075, 0.046, 0.04, 0.044);
    k.sway = (_x, y) => (0.1 - y) * 2.2;
    for (const [x, z, l] of [[-0.05, -0.1, 0.17], [0.045, -0.105, 0.15], [0.0, -0.12, 0.2]] as const) k.limb('hair', [x, 0.1, z], [x * 1.3, 0.1 - l, z - 0.03], 0.012, 0.003, 6);
    k.sway = null;
  }
  if (hat === 'non') {
    // Tóc vấn thấp sau gáy dưới vành nón, hai lọn mai.
    k.ball('hair', 0, -0.02, -0.098, 0.05, 0.042, 0.038);
    for (const sd of [-1, 1]) k.limb('hair', [0.085 * sd, 0.02, 0.03], [0.09 * sd, -0.07, 0.04], 0.009, 0.003, 5);
  }
}

/** Bàn tay: lòng tay, bốn ngón hơi khép, ngón cái. D: hướng cẳng tay, side: 1 tay trái, −1 tay phải. */
function hand(k: Kit, at: THREE.Vector3, D: THREE.Vector3, side: number): void {
  const up = Math.abs(D.y) > 0.9 ? new THREE.Vector3(0, 0, 1) : new THREE.Vector3(0, 1, 0);
  const X = new THREE.Vector3().crossVectors(up, D).normalize();
  const U = new THREE.Vector3().crossVectors(D, X);
  // To hơn tay thật một chút (tỉ lệ hoạt hình) để cử chỉ đọc được từ xa.
  k.frame(at, X.multiplyScalar(1.18), U.multiplyScalar(1.18), D.clone().multiplyScalar(1.18), () => {
    k.ball('skin', 0, 0, 0.04, 0.036, 0.018, 0.05);
    for (let i = 0; i < 4; i++) {
      const x = (i - 1.5) * 0.0165;
      const L = 0.058 - 0.009 * Math.abs(i - 1.4);
      k.limb('skin', [x, 0, 0.07], [x, -0.008, 0.07 + L * 0.55], 0.0088, 0.008, 6);
      k.limb('skin', [x, -0.008, 0.07 + L * 0.55], [x, -0.026, 0.07 + L], 0.008, 0.006, 6);
    }
    k.limb('skin', [-0.03 * side, 0, 0.02], [-0.052 * side, -0.008, 0.066], 0.011, 0.0075, 6);
  });
}

/** Một người cao khoảng 1,6 m, chân ở gốc toạ độ, mặt quay về +Z. */
export function person(k: Kit, p: Person): void {
  const trim = TRIM[p.cloth] ?? 'white';
  const legs = p.legs ?? 'dark';
  const hip = p.sit ? 0.16 : 0.82;
  const b = (p.bend ?? 0) * DEG;
  const T = (x: number, up: number, fwd: number): P3 => [x, hip + up * Math.cos(b) - fwd * Math.sin(b), up * Math.sin(b) + fwd * Math.cos(b)];
  const ring = (up: number, rx: number, rz: number): Ring => [...T(0, up, 0), rx, rz];
  k.blob(0, p.sit ? 0.15 : 0.02, p.sit ? 0.55 : p.robe ? 0.46 : 0.36);

  if (p.sit) {
    const c = p.robe ? p.cloth : legs;
    // Ngồi xếp bằng: hai đùi toả ra, hai cẳng chân bắt chéo.
    for (const s of [-1, 1]) {
      k.loft(c, [[0.07 * s, 0.13, -0.02, 0.11, 0.1], [0.2 * s, 0.14, 0.12, 0.1, 0.088], [0.33 * s, 0.12, 0.25, 0.085, 0.075], [0.37 * s, 0.1, 0.31, 0.03, 0.03]], 18, 5, () => 0.025);
      k.loft(c, [[0.37 * s, 0.1, 0.28, 0.03, 0.03], [0.28 * s, 0.085, 0.35, 0.06, 0.068], [0.08 * s, 0.075, 0.4, 0.052, 0.058], [-0.06 * s, 0.07, 0.4, 0.04, 0.045]], 16, 5, () => 0.03);
      k.ball('skin', -0.14 * s, 0.05, 0.41, 0.09, 0.032, 0.04);
    }
    k.loft(c, [[0, 0.02, -0.02, 0.2, 0.17], [0, 0.12, -0.02, 0.2, 0.17], [0, 0.24, 0, 0.165, 0.13]], 22, 7, () => 0.02);
  } else if (p.robe) {
    // Áo dài chấm gót: nếp vải sâu dần xuống gấu, viền gấu khác màu, mũi giày ló ra.
    k.sway = (_x, y) => 0.95 * Math.pow(Math.max(0, (hip - y) / hip), 1.4);
    k.loft(p.cloth, [[0, 0.035, 0, 0.29, 0.26], [0, 0.12, 0, 0.27, 0.24], [0, 0.3, 0, 0.238, 0.203], [0, 0.5, 0, 0.208, 0.172], [0, 0.7, 0, 0.18, 0.145], [0, hip + 0.06, 0.004, 0.165, 0.125]], 48, 9, (t) => 0.06 * (1 - t));
    k.loft(trim, [[0, 0.028, 0, 0.294, 0.264], [0, 0.075, 0, 0.288, 0.258]], 48, 9, () => 0.059, 0.95);
    k.sway = null;
    for (const s of [-1, 1]) k.ball('dark', 0.095 * s, 0.04, 0.22, 0.042, 0.035, 0.09);
  } else
    for (const s of [-1, 1]) {
      // Quần xắn quá gối, chân trần.
      // Phần trên nằm trong vạt áo: thon lại để không thò qua nếp vạt.
      k.loft(legs, [[0.1 * s, 0.42, 0.02, 0.085, 0.088], [0.1 * s, 0.46, 0.02, 0.088, 0.092], [0.094 * s, 0.6, 0.012, 0.086, 0.094], [0.08 * s, hip - 0.04, 0, 0.082, 0.096]], 18, 6, (t) => 0.035 * (1 - t * 0.6));
      k.loft(legs, [[0.1 * s, 0.395, 0.02, 0.092, 0.095], [0.1 * s, 0.43, 0.02, 0.095, 0.098]], 18, 0, undefined, 0.8);
      k.loft('skin', [[0.1 * s, 0.03, -0.012, 0.034, 0.038], [0.1 * s, 0.12, -0.01, 0.036, 0.04], [0.1 * s, 0.28, -0.014, 0.053, 0.06], [0.1 * s, 0.43, 0.015, 0.052, 0.056]], 14);
      k.ball('skin', 0.103 * s, 0.03, 0.06, 0.042, 0.03, 0.12);
    }

  // Thân áo, thắt lưng, cổ áo chéo.
  // Áo người làm đồng dài quá hông, vạt xoè và bay nhẹ; áo dài thì thân áo nối liền vạt dưới.
  const hem = !p.robe && !p.sit;
  if (hem) k.sway = (_x, y) => (hip - 0.02 - y) / 0.22;
  k.loft(p.cloth, [...(hem ? [ring(-0.22, 0.21, 0.172), ring(-0.13, 0.19, 0.152)] : []), ring(-0.04, 0.168, 0.128), ring(0.06, 0.152, 0.115), ring(0.17, 0.15, 0.112), ring(0.3, 0.172, 0.124), ring(0.41, 0.186, 0.12), ring(0.475, 0.168, 0.1), ring(0.515, 0.105, 0.078), ring(0.535, 0.062, 0.06)], 32, 7, (t) => (hem ? 0.034 : 0.022) * (1 - t));
  k.sway = null;
  if (hem) {
    // Hai dải thắt lưng buông trước bụng, phất phơ theo gió.
    k.sway = (_x, y) => (hip + 0.12 - y) / 0.3;
    for (const sd of [-1, 1]) k.loft(trim, ([[0.04, 0.125, 0.13], [0.05, 0.03, 0.142], [0.058, -0.07, 0.15], [0.064, -0.16, 0.152]] as const).map(([x, y, z], i): Ring => [...T(x * sd, y, z), 0.022 - 0.002 * i, 0.006]), 8);
    k.sway = null;
  }
  k.loft(trim, [ring(0.1, 0.154, 0.119), ring(0.115, 0.16, 0.124), ring(0.15, 0.16, 0.124), ring(0.165, 0.152, 0.117)], 30);
  for (const s of [-1, 1]) k.loft(trim, ([[0.064, 0.535, 0.02], [0.05, 0.49, 0.098], [0.026, 0.43, 0.121], [-0.006, 0.36, 0.126], [-0.05, 0.29, 0.122]] as const).map(([x, y, z]): Ring => [...T(x * s, y, z + (s > 0 ? 0.004 : 0)), 0.016, 0.009]), 8);
  k.limb('skin', T(0, 0.48, 0), T(0, 0.61, 0.008), 0.056, 0.048, 14);

  const u = (p.up ?? 0) * DEG;
  const tilt = b * 0.75 - u * 0.85;
  const [c, q] = [Math.cos(tilt), Math.sin(tilt)];
  // Đầu to hơn người thật một chút (tỉ lệ hoạt hình), nét mặt dễ đọc từ xa.
  const H = 1.1;
  k.frame(new THREE.Vector3(...T(0, 0.72, 0.02 - 0.05 * Math.sin(u))), new THREE.Vector3(H, 0, 0), new THREE.Vector3(0, c * H, q * H), new THREE.Vector3(0, -q * H, c * H), () => head(k, p.hat ?? 'none'));

  const hands: THREE.Vector3[] = [];
  for (const [s, a] of [[1, p.l ?? [6, 8]], [-1, p.r ?? [6, 8]]] as const) {
    const [f, w] = [a[0] * DEG, a[1] * DEG];
    const [dy, dz, dx] = [-Math.cos(f) * Math.cos(w), Math.sin(f) * Math.cos(w), Math.sin(w) * s];
    const dir = (lift: number): THREE.Vector3 => new THREE.Vector3(dx, dy * Math.cos(lift) + dz * Math.sin(lift), dz * Math.cos(lift) - dy * Math.sin(lift)).normalize();
    const sh = new THREE.Vector3(...T(0.165 * s, 0.425, 0));
    const [d0, d1] = [dir(0), dir(0.35)];
    const el = sh.clone().addScaledVector(d0, 0.27);
    const wr = el.clone().addScaledVector(d1, 0.23);
    const R = (x: THREE.Vector3, r: number): Ring => [x.x, x.y, x.z, r, r];
    const mid = (x: THREE.Vector3, y: THREE.Vector3, t: number): THREE.Vector3 => x.clone().lerp(y, t);
    k.ball(p.cloth, sh.x, sh.y, sh.z, 0.074);
    if (p.robe) {
      // Tay áo thụng, ống tay rộng dần.
      k.sway = (x, y, z) => (Math.hypot(x - sh.x, y - sh.y, z - sh.z) - 0.3) * 1.6;
      k.loft(p.cloth, [R(sh, 0.074), R(mid(sh, el, 0.5), 0.074), R(el, 0.082), R(mid(el, wr, 0.5), 0.104), R(wr, 0.135)], 22, 6, (t) => 0.02 + 0.05 * t);
      k.loft(trim, [R(mid(el, wr, 0.9), 0.132), R(wr.clone().addScaledVector(d1, 0.012), 0.14)], 22, 6, () => 0.068);
      k.sway = null;
      k.limb('skin', mid(el, wr, 0.6).toArray(), wr.toArray(), 0.034, 0.027, 10);
    } else {
      k.loft(p.cloth, [R(sh, 0.073), R(mid(sh, el, 0.6), 0.062), R(mid(el, wr, 0.1), 0.06), R(mid(el, wr, 0.25), 0.062)], 18, 6, (t) => 0.04 * t);
      k.loft('skin', [R(mid(el, wr, 0.15), 0.045), R(mid(el, wr, 0.5), 0.042), R(wr, 0.027)], 12);
    }
    const ha = wr.clone().addScaledVector(d1, 0.02);
    hand(k, ha, d1, s);
    hands.push(ha.addScaledVector(d1, 0.06));
  }
  hold(k, p.hold, hands[0], hands[1]);
}

function hold(k: Kit, what: Person['hold'], h: THREE.Vector3, g: THREE.Vector3): void {
  if (what === 'lamp') {
    // Đèn lồng giấy: nan tre, nắp gỗ, tua đỏ.
    const S = [[-0.34, 0.055], [-0.3, 0.085], [-0.22, 0.1], [-0.14, 0.085], [-0.1, 0.055]] as const;
    k.loft('lamp', S.map(([y, r]): Ring => [h.x, h.y + y, h.z, r]), 20);
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * 2 * Math.PI;
      const q = (j: number): P3 => [h.x + Math.sin(a) * (S[j][1] + 0.002), h.y + S[j][0], h.z + Math.cos(a) * (S[j][1] + 0.002)];
      for (let j = 0; j < 4; j++) k.limb('wood', q(j), q(j + 1), 0.0035, 0.0035, 4);
    }
    for (const y of [-0.35, -0.1]) k.limb('wood', [h.x, h.y + y, h.z], [h.x, h.y + y + 0.02, h.z], 0.06, 0.06, 18);
    k.limb('wood', [h.x, h.y - 0.08, h.z], [h.x, h.y, h.z], 0.006, 0.006, 6);
    k.limb('red', [h.x, h.y - 0.45, h.z], [h.x, h.y - 0.35, h.z], 0.018, 0.006, 8);
    k.lamp(h.x, h.y - 0.22, h.z, 1.1);
  } else if (what === 'scroll') {
    const N = 8;
    const q = (t: number, y: number): P3 => [h.x + (g.x - h.x) * t, (h.y + g.y) / 2 + y, (h.z + g.z) / 2 + 0.03 + 0.025 * Math.sin(Math.PI * t)];
    for (let i = 0; i < N; i++) {
      k.quad('white', q(i / N, -0.14), q((i + 1) / N, -0.14), q((i + 1) / N, 0.14), q(i / N, 0.14), 1.1);
      for (let j = 0; j < 7; j++) {
        const c = q((i + 0.5) / N, 0.11 - j * 0.035);
        k.box('hair', c[0], c[1] - 0.01, c[2], 0.013, 0.02, 0.006);
      }
    }
    for (const e of [h, g]) k.limb('wood', [e.x, e.y - 0.17, e.z + 0.03], [e.x, e.y + 0.17, e.z + 0.03], 0.013, 0.013);
  } else if (what === 'gong') {
    k.at(h.x, h.y - 0.24, h.z + 0.02, 0.5, 1, () => k.loft('gold', [[0, 0, -0.04, 0.195], [0, 0, 0.005, 0.2], [0, 0, 0.018, 0.18], [0, 0, 0.02, 0.07], [0, 0, 0.045, 0.06], [0, 0, 0.05, 0.004]], 32));
    k.limb('wood', [h.x, h.y - 0.06, h.z + 0.02], h.toArray(), 0.005, 0.005, 6);
    k.limb('wood', g.toArray(), [g.x + 0.1, g.y + 0.04, g.z + 0.2], 0.011, 0.011);
    k.ball('red', g.x + 0.1, g.y + 0.04, g.z + 0.2, 0.035);
  } else if (what === 'seedlings')
    for (const q of [h, g])
      for (let i = 0; i < 14; i++) {
        const a = i * 2.4;
        const r = 0.02 + 0.07 * ((i * 0.37) % 1);
        k.tri(i % 2 ? 'leaf' : 'leaf2', [q.x - 0.006, q.y - 0.03, q.z], [q.x + 0.006, q.y - 0.03, q.z], [q.x + Math.cos(a) * r, q.y + 0.24 + 0.05 * Math.sin(i), q.z + Math.sin(a) * r]);
      }
}

/** Trâu, cao ngang ngực người, mặt về +Z. */
export function buffalo(k: Kit): void {
  k.blob(0, 0, 1.15);
  k.loft('buffalo', [[0, 1.12, -0.98, 0.06, 0.06], [0, 1.1, -0.9, 0.27, 0.29], [0, 1.03, -0.62, 0.39, 0.4], [0, 0.96, -0.15, 0.43, 0.43], [0, 0.99, 0.3, 0.39, 0.42], [0, 1.1, 0.6, 0.3, 0.36], [0, 1.16, 0.86, 0.2, 0.27], [0, 1.17, 1.05, 0.15, 0.2]], 32);
  k.loft('buffalo', [[0, 1.22, 0.98, 0.1, 0.11], [0, 1.2, 1.12, 0.15, 0.17], [0, 1.1, 1.3, 0.115, 0.13], [0, 1.0, 1.46, 0.09, 0.1], [0, 0.96, 1.53, 0.085, 0.07], [0, 0.95, 1.56, 0.03, 0.03]], 24);
  k.ball('hair', 0, 0.965, 1.53, 0.07, 0.05, 0.045, 1.3);
  for (const s of [-1, 1]) {
    // Sừng cong vút về sau.
    k.loft('stone', [[0.1 * s, 1.31, 1.07, 0.055], [0.27 * s, 1.36, 1.04, 0.052], [0.44 * s, 1.42, 0.92, 0.043], [0.53 * s, 1.52, 0.74, 0.03], [0.5 * s, 1.63, 0.58, 0.006]], 14, 0, undefined, 0.62);
    k.ball('buffalo', 0.25 * s, 1.17, 1.03, 0.13, 0.055, 0.03);
    k.ball('iris', 0.128 * s, 1.18, 1.2, 0.02, 0.022, 0.026);
    for (const z of [-0.66, 0.42]) {
      k.loft('buffalo', [[0.22 * s, 0.09, z + 0.02, 0.062], [0.22 * s, 0.2, z, 0.054], [0.22 * s, 0.42, z - 0.02, 0.07], [0.22 * s, 0.62, z, 0.115, 0.14], [0.2 * s, 0.92, z, 0.15, 0.22]], 16);
      k.limb('hair', [0.22 * s, 0, z + 0.03], [0.22 * s, 0.1, z + 0.02], 0.078, 0.062, 14, 1.5);
    }
  }
  k.loft('buffalo', [[0, 1.2, -0.94, 0.04], [0.02, 0.95, -1.05, 0.026], [0.05, 0.62, -1.06, 0.018]], 10);
  k.ball('hair', 0.055, 0.54, -1.06, 0.035, 0.1, 0.035);
}

// ------------------------------------------------------------ Cây cỏ

/** Cau hoặc dừa: thân có đốt, tàu lá xẻ từng lá nhỏ. */
export function palm(k: Kit, h: number, r: () => number, coconut = false): void {
  const lean = (r() - 0.5) * h * (coconut ? 0.35 : 0.06);
  const w = coconut ? 0.15 : 0.085;
  const N = Math.round(h * 2.6);
  const rings = Array.from({ length: N + 1 }, (_, i): Ring => {
    const t = i / N;
    return [lean * t * t, h * t, 0, w * (1.25 - 0.55 * t) * (i % 2 ? 1 : 0.93) * (i ? 1 : 1.35)];
  });
  k.loft('wood', rings, 14, 0, undefined, 1.15);
  if (!coconut) k.loft('leaf2', [[lean, h * 0.9, 0, w * 0.95], [lean, h * 0.95, 0, w * 1.35], [lean, h + 0.05, 0, w * 0.6]], 12);
  k.blob(0, 0, w * 5);
  const n = coconut ? 15 : 10;
  const L = coconut ? h * 0.38 : h * 0.25;
  for (let i = 0; i < n; i++) {
    const a = (i / n) * 2 * Math.PI + r() * 0.35;
    const rise = 0.25 + 0.75 * r();
    const [c, s] = [Math.cos(a), Math.sin(a)];
    const P = (t: number): P3 => [lean + c * L * t, h + L * (rise * t - (0.75 + rise) * t * t), s * L * t];
    for (let j = 0; j < 5; j++) k.limb('leaf2', P(j / 5), P((j + 1) / 5), 0.016 * L * (1 - j / 6), 0.016 * L * (1 - (j + 1) / 6), 5, 0.85);
    const M = coconut ? 26 : 20;
    for (let j = 2; j < M; j++) {
      const t = j / M;
      const p = P(t);
      const len = L * 0.34 * Math.sin(Math.PI * Math.min(1, 0.18 + 0.86 * t)) * (0.9 + 0.2 * r());
      const wid = L * 0.032;
      for (const sd of [-1, 1]) {
        const tip: P3 = [p[0] - s * sd * len + c * len * 0.55, p[1] - len * (0.3 + 0.35 * t), p[2] + c * sd * len + s * len * 0.55];
        k.leaf(j % 3 ? 'leaf' : 'leaf2', [p[0] - c * wid, p[1], p[2] - s * wid], [p[0] + c * wid, p[1], p[2] + s * wid], tip, [-s * sd * 0.5, 0.85, c * sd * 0.5], 0.8 + 0.35 * r());
      }
    }
  }
  if (coconut) for (let i = 0; i < 6; i++) k.ball(i % 2 ? 'leaf2' : 'wood', lean + 0.22 * Math.cos(i * 1.2), h - 0.16 - 0.08 * (i % 2), 0.22 * Math.sin(i * 1.2), 0.13, 0.15);
}

/** Bụi tre: thân cong vút có mắt, lá rủ. */
export function bamboo(k: Kit, h: number, n: number, r: () => number): void {
  for (let i = 0; i < n; i++) {
    const a = r() * 2 * Math.PI;
    const spread = 0.25 + r() * 0.9;
    const H = h * (0.65 + 0.35 * r());
    const P = (t: number): P3 => {
      const q = spread * 0.5 + spread * 1.9 * t * t;
      return [Math.cos(a) * q, H * (t - 0.14 * t * t * t), Math.sin(a) * q];
    };
    k.loft('bamboo', Array.from({ length: 9 }, (_, j): Ring => [...P(j / 8), 0.05 * (1 - j / 9.5)]), 8, 0, undefined, 0.75);
    for (let j = 0; j < 90; j++) {
      const t = 0.3 + 0.7 * r();
      const p = P(t);
      const b = r() * 2 * Math.PI;
      const out = (0.15 + 0.75 * r()) * (1.15 - 0.5 * t);
      const q: P3 = [p[0] + Math.cos(b) * out, p[1] - 0.25 * out + 0.3 * (r() - 0.5), p[2] + Math.sin(b) * out];
      const e = b + (r() - 0.5) * 1.6;
      const L = 0.24 + 0.22 * r();
      const w = 0.032;
      k.leaf(j % 2 ? 'leaf' : 'leaf2', [q[0] - Math.sin(e) * w, q[1], q[2] + Math.cos(e) * w], [q[0] + Math.sin(e) * w, q[1], q[2] - Math.cos(e) * w], [q[0] + Math.cos(e) * L, q[1] - L * 0.55, q[2] + Math.sin(e) * L], [Math.cos(b) * 0.6, 0.75, Math.sin(b) * 0.6], 0.75 + 0.5 * r());
    }
  }
}

/** Cây tán tròn: cành toả, tán ghép từ hàng trăm lá bắt sáng theo hình tán. */
export function tree(k: Kit, h: number, r: () => number): void {
  k.loft('wood', [[0, 0, 0, h * 0.065], [0.02, h * 0.06, 0, h * 0.045], [0.1, h * 0.28, 0.03, h * 0.036], [0.05, h * 0.5, 0, h * 0.028]], 14, 5, () => 0.06);
  k.blob(0, 0, h * 0.3);
  for (let i = 0; i < 8; i++) {
    const a = i * 0.785 + r();
    const q = i ? h * (0.17 + 0.07 * r()) : 0;
    const s = h * (0.15 + 0.07 * r());
    const c: P3 = [Math.cos(a) * q, h * (0.62 + 0.22 * r()), Math.sin(a) * q];
    k.limb('wood', [0.07, h * (0.34 + 0.02 * i), 0.01], c, h * 0.017, h * 0.006, 7);
    k.ball('leaf', c[0], c[1], c[2], s * 0.85, s * 0.62, s * 0.85, 0.5);
    for (let j = 0; j < 150; j++) {
      const z = 2 * r() - 1;
      const b = r() * 2 * Math.PI;
      const m = Math.sqrt(1 - z * z);
      const nr: P3 = [m * Math.cos(b), z, m * Math.sin(b)];
      const d = s * (0.8 + 0.35 * r());
      const p: P3 = [c[0] + nr[0] * d * 1.15, c[1] + nr[1] * d * 0.85, c[2] + nr[2] * d * 1.15];
      const L = h * 0.034;
      const e = r() * 2 * Math.PI;
      const [ex, ez] = [Math.cos(e) * L, Math.sin(e) * L];
      const y = (r() - 0.5) * L;
      k.leaf(j % 2 ? 'leaf' : 'leaf2', [p[0] - ez * 0.55, p[1], p[2] + ex * 0.55], [p[0] + ez * 0.55, p[1] + y, p[2] - ex * 0.55], [p[0] + ex * 1.5, p[1] - L * 0.5, p[2] + ez * 1.5], nr, 0.65 + 0.5 * r());
    }
  }
}
