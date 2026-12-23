// Bối cảnh của từng nơi trong «Chuyện trời Việt»: người, nhà, cây, thuyền đặt quanh chỗ đứng của người xem (gốc toạ độ).
// Đặt theo phương vị và khoảng cách, chừa trống vùng trời mà câu chuyện cần. Tất cả là minh hoạ, không phải phục dựng.

import * as THREE from 'three';
import type { LandKind } from './landscape';
import { bamboo, buffalo, palm, person, tree, type Person } from './figures';
import { chamTower, drum, facing, flagTower, gate, ground, hall, hut, Kit, lampPoints, lanternPost, plough, rng, ship, stiltHouse, wall, type Ink, type KitMaterials, type Ring } from './kit';

/** Điều kiện của cảnh mà vật động và nhóm người cần biết. */
export interface SetState {
  /** Giây, trôi liên tục (0 khi giảm chuyển động). */
  t: number;
  hour: number;
  /** Độ cao Mặt Trời (độ). */
  sun: number;
  gnomon: boolean;
}

export interface StageSet {
  root: THREE.Group;
  /** Bóng soi trên mặt nước (cùng hình, lật ngược). */
  mirror: THREE.Group | null;
  spec: SetSpec;
  /** Ngọn đèn chính: toả sáng thật lên cảnh. */
  light: readonly [number, number, number] | null;
  tick(s: SetState): void;
}

/** Không khí của từng nơi. */
export interface SetSpec {
  /** Độ cao sàn nơi người xem đứng (boong thuyền, cầu cảng). */
  eye: number;
  mist: number;
  fireflies: boolean;
  birds: boolean;
  /** Đất khô: có bóng đổ dưới nắng. */
  dry: boolean;
  /** Kiểu tranh vẽ tay: tô mảng, nét mực, mây vẽ sát chân trời (đang làm thử ở cánh đồng). */
  paint?: boolean;
}

/** Việc dựng cảnh chia thành nhiều bước ngắn: stage.ts làm từng ít một lúc máy rảnh, nên không khung hình nào bị khựng. */
type Steps<T = void> = Generator<void, T>;

type Anim = (o: THREE.Object3D, s: SetState) => void;

/** Nhà và cây ở xa lùi thêm chừng này lần, để chúng chỉ là viền dưới chân trời còn bầu trời chiếm phần lớn khung hình. */
const FAR = 1.45;

/** Đạo cụ tĩnh chia theo hướng nhìn: phần sau lưng không phải vẽ, và mỗi phần đủ nhỏ để gộp trong một bước. */
const SECTORS = 8;

class SetBuilder {
  /** Đạo cụ dựng thẳng ở gốc toạ độ, không thuộc hướng nào. */
  readonly still = new Kit();
  private readonly sectors = Array.from({ length: SECTORS }, () => new Kit());
  readonly lamps: [number, number, number, number][] = [];
  light: [number, number, number] | null = null;
  private readonly root = new THREE.Group();
  private readonly moving: { o: THREE.Object3D; f: Anim }[] = [];
  constructor(private readonly mats: KitMaterials) {}

  /** Đặt đạo cụ tĩnh ở (az, r), mặt quay về phương vị `look`. */
  put(az: number, r: number, look: number, f: (k: Kit) => void, s = 1, y = 0): void {
    const [x, z] = ground(az, r);
    const k = this.sector(az);
    k.at(x, y, z, facing(look), s, () => f(k));
  }

  sector(az: number): Kit {
    return this.sectors[Math.floor((((az % 360) + 360) % 360) / (360 / SECTORS))];
  }

  folk(az: number, r: number, look: number, p: Person, y = 0): void {
    this.put(az, r, look, (k) => person(k, p), 1, y);
  }

  /** Vật động: dựng riêng, gốc của nó nằm ở chân. */
  actor(az: number, r: number, look: number, f: (k: Kit) => void, anim: Anim, y = 0): void {
    const k = new Kit();
    f(k);
    const g = k.bake(this.mats);
    const [x, z] = ground(az, r);
    const turn = facing(look);
    g.position.set(x, y, z);
    g.rotation.y = turn;
    const [c, s] = [Math.cos(turn), Math.sin(turn)];
    for (const [lx, ly, lz, size] of k.lamps) this.lamps.push([x + lx * c + lz * s, y + ly, z - lx * s + lz * c, size]);
    this.root.add(g);
    this.moving.push({ o: g, f: anim });
  }

  *done(reflect: boolean, spec: SetSpec): Steps<StageSet> {
    for (const k of [this.still, ...this.sectors]) {
      this.lamps.push(...k.lamps);
      if (k.empty) continue;
      this.root.add(k.bake(this.mats));
      yield;
    }
    if (this.lamps.length) this.root.add(lampPoints(this.lamps, this.mats.lamp));
    let mirror: THREE.Group | null = null;
    if (reflect) {
      mirror = new THREE.Group();
      for (const o of this.root.children) mirror.add(o.clone());
      mirror.scale.y = -1;
      mirror.traverse((o) => {
        o.castShadow = false;
        if (o instanceof THREE.Mesh && o.material === this.mats.blob) o.visible = false;
        o.renderOrder = o instanceof THREE.Points ? 6 : 4;
        if (o instanceof THREE.Mesh) o.material = o.material === this.mats.glow ? this.mats.mirrorGlow : this.mats.mirrorLit;
      });
    }
    const moving = this.moving.map(({ o, f }) => ({ o, f, twin: mirror ? mirror.children[this.root.children.indexOf(o)] : null }));
    return {
      root: this.root,
      mirror,
      spec,
      light: this.light,
      tick(s) {
        for (const { o, f, twin } of moving) {
          f(o, s);
          if (!twin) continue;
          twin.rotation.copy(o.rotation);
          twin.visible = o.visible;
        }
      },
    };
  }
}

/** Người thở, nghiêng nhẹ; mỗi người một nhịp. */
const sway =
  (phase: number, base: number, amp = 0.025): Anim =>
  (o, s) => {
    o.rotation.y = base + amp * 2.2 * Math.sin(s.t * 0.5 + phase);
    o.rotation.z = amp * 0.5 * Math.sin(s.t * 0.8 + phase * 1.7);
  };
/** Như sway, nhưng chỉ có mặt khi `on` đúng. */
const swayWhen = (phase: number, look: number, on: (s: SetState) => boolean, amp?: number): Anim => {
  const f = sway(phase, facing(look), amp);
  return (o, s) => {
    f(o, s);
    o.visible = on(s);
  };
};
/** Chỉ có mặt ở ngoài trời khi trời sắp sáng hoặc ban ngày. */
const early = (s: SetState): boolean => s.hour > 3 && s.sun > -42 && s.hour < 18;
/** Cúi xuống cấy rồi ngẩng lên. */
const planting =
  (phase: number, on = early): Anim =>
  (o, s) => {
    o.visible = on(s);
    o.rotation.order = 'YXZ';
    o.rotation.x = 0.1 + 0.16 * Math.sin(s.t * 1.5 + phase);
  };

function* rice(b: SetBuilder, r: () => number, from: number, to: number, n: number, skip: (az: number) => boolean = () => false): Steps {
  for (let i = 0; i < n; i++) {
    const az = r() * 360;
    const d = from + (to - from) * Math.sqrt(r());
    if (skip(az)) continue;
    if (i % 60 === 59) yield;
    const k = b.sector(az);
    const [gx, gz] = ground(az, d);
    const [x, z] = [Math.round(gx / 0.42) * 0.42 + r() * 0.07, Math.round(gz / 0.42) * 0.42 + r() * 0.07];
    // Khóm lúa: lá cong nhiều đoạn, gần thì dày hơn.
    const near = d < 11;
    for (let j = 0; j < (near ? 9 : 5); j++) {
      const a = r() * 2 * Math.PI;
      const h = 0.26 + 0.2 * r();
      const [c, q] = [Math.cos(a), Math.sin(a)];
      const w = near ? 0.0065 : 0.012;
      const lean = 0.06 + 0.12 * r();
      const tone = 0.9 + 0.3 * r();
      const ink = j % 2 ? 'leaf' : 'leaf2';
      const at = (t: number, side: number): [number, number, number] => [x + c * lean * t * t - q * side * w * (1 - t * 0.6), h * (t - 0.18 * t * t), z + q * lean * t * t + c * side * w * (1 - t * 0.6)];
      const up = [-c * 0.5, 0.8, -q * 0.5] as const;
      k.leaf(ink, at(0, -1), at(0, 1), at(0.6, 1), up, tone);
      k.leaf(ink, at(0, -1), at(0.6, 1), at(0.6, -1), up, tone);
      k.leaf(ink, at(0.6, -1), at(0.6, 1), at(1, 0), up, 1.15);
    }
  }
}

const FARM: Ink = 'brown';

function* paddy(b: SetBuilder): Steps {
  const r = rng(7);
  yield* rice(b, r, 2.5, 26, 2200);
  // Bờ ruộng nơi đang đứng, và lối đi về phía nhà.
  b.put(64, 0, 64, (k) =>
    k.loft('sand', Array.from({ length: 24 }, (_, i): Ring => [0.18 * Math.sin(i * 0.7), -0.06, -1.6 + i * 1.5, 0.72 + 0.07 * Math.sin(i * 2.1), 0.19 + 0.02 * Math.sin(i * 1.3)]), 28, 9, () => 0.02, 0.36),
  );
  // Phía Đông: cả nhà đi cấy lúc trời chưa sáng.
  b.actor(67, 7.5, 250, (k) => person(k, { cloth: FARM, hat: 'non', up: -8, l: [58, 14], r: [10, 8], hold: 'lamp' }), swayWhen(0, 250, early), 0.1);
  yield;
  b.actor(71, 8.4, 72, (k) => person(k, { cloth: 'white', hat: 'non', up: 24, l: [12, 12], r: [155, 10] }), swayWhen(2, 72, early), 0.1);
  yield;
  for (const [az, d, look, c] of [[82, 10, 10, 'dark'], [86.5, 11.2, 15, FARM], [91, 10.4, 8, 'dark'], [95, 12, 340, FARM]] as const) {
    b.actor(az, d, look, (k) => person(k, { cloth: c, hat: 'non', bend: 62, l: [52, 8], r: [40, 10], hold: 'seedlings' }), planting(az));
    yield;
  }
  b.light = [...lampAt(67, 7.5)];
  b.put(104, 35, 290, (k) => hut(k));
  yield;
  b.put(112, 48, 280, (k) => hut(k, false));
  yield;
  b.put(48, 49, 225, (k) => hut(k));
  yield;
  for (const [az, d, h] of [[99, 22, 8.5], [101, 26, 10], [115, 27, 9], [54, 30, 10], [43, 33, 9]] as const) {
    b.put(az, d * FAR, r() * 360, (k) => palm(k, h, r));
    yield;
  }
  for (const [az, d] of [[120, 25], [126, 28], [36, 32], [30, 30]] as const) {
    b.put(az, d * FAR, 0, (k) => bamboo(k, 9, 9, r));
    yield;
  }
  // Phía Nam: cái cày và con trâu nghỉ, ngay dưới Sao Cày và ông Thần Nông.
  b.put(123, 7, 60, (k) => plough(k), 1.25, 0.05);
  yield;
  b.actor(133, 8.6, 60, (k) => buffalo(k), (o, s) => (o.rotation.z = 0.012 * Math.sin(s.t * 0.7)));
  yield;
  // Bác nông dân khom lưng, song song với hình trên trời.
  b.actor(168, 9, 262, (k) => person(k, { cloth: FARM, hat: 'non', bend: 58, l: [50, 8], r: [34, 10], hold: 'seedlings' }), planting(3, () => true));
  yield;
  // Phía Tây: luỹ tre và mái nhà, buổi tối có ánh đèn.
  b.put(303, 33, 120, (k) => hut(k));
  yield;
  b.put(268, 44, 95, (k) => hut(k));
  yield;
  for (const [az, d, h] of [[297, 22, 9.5], [309, 25, 8], [262, 28, 10], [273, 31, 9]] as const) {
    b.put(az, d * FAR, r() * 360, (k) => palm(k, h, r));
    yield;
  }
  for (const [az, d] of [[315, 24], [321, 27], [328, 25], [252, 27], [246, 30], [284, 40], [290, 42], [205, 34], [198, 36], [212, 33]] as const) {
    b.put(az, d * FAR, 0, (k) => bamboo(k, 8.5, 9, r));
    yield;
  }
  b.actor(281, 12, 300, (k) => {
    person(k, { cloth: 'brown', hat: 'none', up: 22, l: [8, 10], r: [8, 10] });
    k.at(0.5, 0, 0.1, 0.2, 0.72, () => person(k, { cloth: 'white', up: 22, l: [130, 12] }));
  }, swayWhen(1, 300, (s) => s.hour > 17 || s.hour < 1));
  yield;
}

const lampAt = (az: number, r: number): [number, number, number] => {
  const [x, z] = ground(az, r);
  return [x, 1.25, z];
};

/** Thẻ tre Khách Đoi: mười hai thẻ xâu dây, mỗi thẻ có khấc và một khấc đánh dấu. */
function slips(k: Kit): void {
  for (let i = 0; i < 12; i++) {
    const a = (i - 5.5) * 0.115;
    const p = (t: number, w: number): [number, number, number] => [Math.sin(a) * t + w * Math.cos(a), 0.012 + i * 0.0025, -Math.cos(a) * t + w * Math.sin(a)];
    k.quad('bamboo', p(0.12, -0.026), p(0.12, 0.026), p(0.92, 0.026), p(0.92, -0.026), 1.25 - 0.1 * (i % 2));
    for (let j = 0; j < 30; j++) {
      const t = 0.2 + (j / 30) * 0.68;
      const mark = j === (34 - i * 2) % 30;
      const q = (tt: number, w: number): [number, number, number] => {
        const v = p(tt, w);
        return [v[0], v[1] + 0.002, v[2]];
      };
      k.quad(mark ? 'red' : 'dark', q(t, 0.024), q(t, mark ? -0.02 : 0.008), q(t + (mark ? 0.016 : 0.006), mark ? -0.02 : 0.008), q(t + (mark ? 0.016 : 0.006), 0.024));
    }
  }
}

function* mountain(b: SetBuilder): Steps {
  const r = rng(19);
  yield* rice(b, r, 7, 24, 900, (az) => az > 60 && az < 130);
  // Sàn tre ngoài nhà: ông mo ngồi bên bếp lửa với xâu thẻ lịch.
  b.put(92, 4.4, 270, (k) => {
    k.box('bamboo', 0, 0.42, 0, 4.6, 0.09, 3.2, 0, 0.8);
    for (let i = -10; i <= 10; i++) k.box('bamboo', i * 0.22, 0.51, 0, 0.19, 0.015, 3.2, 0, 0.75 + 0.12 * (Math.abs(i) % 2));
    for (const x of [-2.1, 0, 2.1]) for (const z of [-1.4, 1.4]) k.limb('wood', [x, 0, z], [x, 0.45, z], 0.07, 0.07);
    k.at(0.2, 0.53, 0.95, 0, 1, () => slips(k));
    k.at(1.5, 0.52, 0.2, 0, 1, () => {
      for (let i = 0; i < 9; i++) k.ball('stone', Math.cos(i * 0.7) * 0.3, 0.03, Math.sin(i * 0.7) * 0.3, 0.08);
      for (let i = 0; i < 4; i++) k.limb('wood', [Math.cos(i * 1.6) * 0.25, 0.05, Math.sin(i * 1.6) * 0.25], [0, 0.16, 0], 0.035, 0.03);
      for (let i = 0; i < 5; i++) k.cone('lamp', Math.cos(i * 1.3) * 0.07, 0.08, Math.sin(i * 1.3) * 0.07, 0.07, 0.24 + 0.06 * (i % 3), 5);
      k.lamp(0, 0.3, 0, 2.6);
    });
  });
  yield;
  b.actor(92.5, 4.9, 270, (k) => person(k, { cloth: 'dark', robe: true, hat: 'khan', sit: true, l: [62, 6], r: [44, 10], up: -18 }), sway(0, facing(270), 0.018), 0.52);
  yield;
  b.actor(75, 4.4, 235, (k) => person(k, { cloth: 'blue', legs: 'dark', hat: 'khan', sit: true, l: [40, 8], r: [30, 8], up: -8 }), sway(2, facing(235), 0.02), 0.52);
  yield;
  const [fx, fz] = ground(92, 4.2);
  b.light = [fx, 1.15, fz - 1.4];
  b.put(114, 24, 300, (k) => stiltHouse(k));
  yield;
  b.put(58, 36, 235, (k) => stiltHouse(k));
  yield;
  b.put(44, 49, 215, (k) => stiltHouse(k));
  yield;
  b.put(150, 39, 330, (k) => stiltHouse(k));
  yield;
  b.put(282, 38, 110, (k) => stiltHouse(k));
  yield;
  b.put(250, 46, 80, (k) => stiltHouse(k));
  yield;
  for (const [az, d, h] of [[104, 17, 10], [122, 18, 9], [63, 25, 11], [50, 28, 10], [38, 33, 11], [158, 26, 10], [274, 25, 10], [291, 27, 9]] as const) {
    b.put(az, d * FAR, 0, (k) => palm(k, h, r));
    yield;
  }
  for (const [az, d] of [[70, 30], [130, 21], [137, 24], [200, 24], [215, 28], [320, 26], [334, 24]] as const) {
    b.put(az, d * FAR, 0, (k) => bamboo(k, 9, 8, r));
    yield;
  }
  b.put(128, 11, 210, (k) => buffalo(k));
  yield;
}

/** Nhìn từ ngoài vòm trời: ba mái nhà của ba cộng đồng quanh người quan sát. */
function* three(b: SetBuilder): Steps {
  const r = rng(31);
  b.put(285, 17, 150, (k) => hut(k), 1.5);
  yield;
  b.put(300, 22, 0, (k) => bamboo(k, 8, 10, r), 1.4);
  yield;
  b.put(268, 20, 0, (k) => palm(k, 9, r), 1.2);
  yield;
  b.put(250, 16, 60, (k) => buffalo(k), 1.6);
  yield;
  b.put(0, 22, 180, (k) => stiltHouse(k), 1.5);
  yield;
  b.put(340, 25, 0, (k) => palm(k, 10, r), 1.2);
  yield;
  b.put(18, 24, 0, (k) => bamboo(k, 8, 10, r), 1.4);
  yield;
  b.put(82, 19, 230, (k) => chamTower(k), 1.15);
  yield;
  b.put(98, 22, 0, (k) => palm(k, 9, r, true), 1.2);
  yield;
  b.put(64, 23, 0, (k) => palm(k, 8, r, true), 1.2);
  yield;
}

const OFFICIAL: readonly Ink[] = ['red', 'blue', 'green'];

function* yard(b: SetBuilder): Steps {
  const r = rng(43);
  b.put(303, 34, 123, (k) => hall(k, 22, 11, 2, 1.8));
  yield;
  b.put(262, 40, 85, (k) => hall(k, 11, 7, 1, 1));
  yield;
  b.put(345, 38, 165, (k) => hall(k, 11, 7, 1, 1));
  yield;
  const [x0, z0] = ground(225, 60);
  const [x1, z1] = ground(315, 72);
  const [x2, z2] = ground(45, 60);
  wall(b.still, x0, z0, x1, z1, 4);
  wall(b.still, x1, z1, x2, z2, 4);
  // Hai viên quan đo: một người đọc thước, một người chép.
  b.actor(283, 3.1, 120, (k) => person(k, { cloth: 'red', robe: true, hat: 'quan', bend: 24, l: [44, 8], r: [12, 8] }), sway(0, facing(120)));
  yield;
  b.actor(255, 3.4, 80, (k) => person(k, { cloth: 'blue', robe: true, hat: 'quan', l: [58, 2], r: [58, 2], hold: 'scroll' }), sway(1.4, facing(80)));
  yield;
  // Hàng quan đứng xem ở xa hơn.
  for (let i = 0; i < 9; i++) {
    b.actor(277 + i * 5.2, 12.5 + (i % 2) * 1.3, 118 + i * 4, (k) => person(k, { cloth: OFFICIAL[i % 3], robe: true, hat: 'quan', l: [64, -8], r: [64, -8] }), sway(i * 1.9, facing(118 + i * 4), 0.015));
    yield;
  }
  for (const [az, d] of [[316, 20], [288, 22]] as const) {
    b.put(az, d, 130, (k) => lanternPost(k, 3));
    yield;
  }
  for (const [az, d, h] of [[270, 26, 8], [328, 28, 8.5], [250, 30, 9], [352, 26, 8]] as const) {
    b.put(az, d * FAR, 0, (k) => tree(k, h, r));
    yield;
  }
}

function* sea(b: SetBuilder): Steps {
  const roll: Anim = (o, s) => {
    o.rotation.z = 0.018 * Math.sin(s.t * 0.55);
    o.rotation.x = 0.01 * Math.sin(s.t * 0.42 + 1);
  };
  // Con thuyền người xem đang đứng: mũi quay về Nam Tây Nam, buồm ở bên phải để phía Nam (Canopus, Crux) luôn thoáng.
  b.actor(216, 2.2, 212, (k) => {
    ship(k, 17, 1.5, [{ z: 4.4, h: 7.5, turn: Math.PI + 1.75 }]);
    k.at(1.15, 1.62, 2.1, 0.22, 1, () => person(k, { cloth: 'green', robe: true, hat: 'quan', up: 20, l: [20, 6], r: [140, 6] }));
    k.at(-0.95, 1.62, 1.6, 0.1, 1, () => person(k, { cloth: 'brown', hat: 'khan', up: 6, l: [52, 16], r: [8, 8], hold: 'lamp' }));
    k.box('wood', 1.35, 1.6, -0.6, 0.9, 0.5, 0.6, 0.3);
    k.ball('sand', -1.1, 1.75, -0.7, 0.35, 0.24, 0.35);
  }, roll);
  yield;
  const [bx, bz] = ground(210, 4.2);
  b.light = [bx, 2.75, bz];
  b.actor(148, 62, 220, (k) => ship(k, 20, 2, [{ z: -3.4, h: 12, turn: 0.2 }, { z: 3.4, h: 10, turn: 0.2 }]), (o, s) => (o.rotation.z = 0.03 * Math.sin(s.t * 0.5 + 2)));
  yield;
  b.actor(212, 105, 120, (k) => {
    ship(k, 18, 2, [{ z: 0, h: 12, turn: 0.2 }]);
    k.lamp(0, 3.4, 5, 3);
  }, (o, s) => (o.rotation.z = 0.03 * Math.sin(s.t * 0.46)));
  yield;
  b.actor(105, 80, 200, (k) => ship(k, 12, 1.4, [{ z: 0, h: 8, turn: -0.2 }]), (o, s) => (o.rotation.z = 0.035 * Math.sin(s.t * 0.6 + 4)));
  yield;
}

function* citadel(b: SetBuilder): Steps {
  const r = rng(57);
  // Phía Tây Nam: cổng thành; các quan xếp hàng nhìn về phía trăng lặn.
  b.put(236, 60, 60, (k) => gate(k, 26));
  yield;
  const [gx, gz] = ground(236, 60);
  wall(b.still, gx + 11, gz + 7, gx + 60, gz + 38, 6.5);
  wall(b.still, gx - 11, gz - 8, gx - 30, gz - 62, 5);
  for (let row = 0; row < 3; row++)
    for (let i = 0; i < 7; i++) {
      const x = -5 - row * 2.3 - (i % 2) * 0.2;
      const z = -3.2 + i * 1.5 + row * 0.5;
      const az = (Math.atan2(x, -z) * 180) / Math.PI;
      b.actor(az, Math.hypot(x, z), 266, (k) => person(k, { cloth: OFFICIAL[(i + row) % 3], robe: true, hat: 'quan', up: 8, l: [66, -8], r: [66, -8] }), swayWhen(i * 1.7 + row, 266, (s) => s.sun < 12, 0.014));
      yield;
    }
  b.put(283, 7.5, 180, (k) => drum(k));
  yield;
  b.put(246, 11, 60, (k) => lanternPost(k, 2.8));
  yield;
  b.put(287, 12, 120, (k) => lanternPost(k, 2.8));
  yield;
  const [lx, lz] = ground(283, 6.5);
  b.light = [lx, 2.3, lz];
  // Phía Đông Nam: chợ trưa.
  b.put(128, 38, 310, (k) => hall(k, 15, 8, 2, 1.2));
  yield;
  b.put(84, 46, 262, (k) => hall(k, 18, 9, 2, 1.4));
  yield;
  const market = (s: SetState): boolean => s.sun >= 12;
  for (const [az, d, c] of [[100, 11, 'sail'], [109, 13, 'thatch'], [119, 11.5, 'sail'], [131, 14, 'thatch']] as const) {
    b.actor(az, d, az + 180, (k) => {
      for (const x of [-1.2, 1.2]) for (const z of [-0.7, 0.7]) k.limb('wood', [x, 0, z], [x, 2, z], 0.04, 0.04);
      k.roof(c, 1.95, 3.1, 2.3, 0.6, 1.6, 0, 0);
      k.box('bamboo', 0, 0.55, 0.2, 2.2, 0.08, 1);
      for (let i = 0; i < 6; i++) k.ball((['gold', 'leaf2', 'red'] as const)[i % 3], -0.8 + i * 0.32, 0.7, 0.2, 0.13);
      k.at(0.2, 0, -0.5, 0, 1, () => person(k, { cloth: 'brown', hat: 'khan', up: 30, r: [120, 20] }));
    }, (o, s) => (o.visible = market(s)));
    yield;
  }
  const crowd: readonly (readonly [number, number, number, Person])[] = [
    [104, 8, 118, { cloth: 'white', hat: 'non', up: 34, r: [150, 8] }],
    [107, 8.4, 115, { cloth: 'brown', hat: 'none', up: 34 }],
    [114, 8.8, 120, { cloth: 'blue', hat: 'khan', up: 34, l: [150, 10] }],
    [124, 8.2, 116, { cloth: 'brown', hat: 'non', up: 30, r: [148, 12] }],
    [127.5, 9, 110, { cloth: 'green', robe: true, hat: 'khan', up: 30 }],
    [96, 9.6, 125, { cloth: 'dark', hat: 'non', up: 28 }],
  ];
  for (const [i, [az, d, look, p]] of crowd.entries()) {
    b.actor(az, d, look, (k) => person(k, p), swayWhen(i * 2.1, look, market));
    yield;
  }
  for (const [az, d, h] of [[92, 30, 9], [116, 34, 10], [143, 30, 10], [160, 27, 9], [205, 30, 9], [300, 24, 9], [318, 28, 10]] as const) {
    b.put(az, d * FAR, 0, (k) => tree(k, h, r));
    yield;
  }
  for (const [az, d] of [[137, 26], [75, 28]] as const) {
    b.put(az, d * FAR, 0, (k) => palm(k, 10, r));
    yield;
  }
}

function* harbour(b: SetBuilder): Steps {
  const r = rng(71);
  // Bờ cát phía Tây, cầu cảng chạy ra phía Đông; người xem đứng trên cầu.
  b.still.ball('sand', -58, -1.5, 8, 54, 2.5, 60, 0.75);
  for (let i = 0; i < 26; i++) b.still.box('wood', -6.5 + i * 0.72, 0.9, 0, 0.64, 0.1, 3.4, 0, 0.75 + 0.15 * (i % 2));
  for (let i = 0; i < 7; i++) for (const z of [-1.5, 1.5]) b.still.limb('wood', [-6 + i * 3, -0.6, z], [-6 + i * 3, 1.3, z], 0.12, 0.11);
  b.put(57, 4.2, 225, (k) => lanternPost(k, 2.1), 1, 1);
  yield;
  b.put(118, 3.5, 250, (k) => lanternPost(k, 2.1), 1, 1);
  yield;
  b.light = [4.6, 2.8, -1.6];
  const Y = 1;
  b.actor(80, 6.6, 60, (k) => person(k, { cloth: 'dark', robe: true, hat: 'rong', up: 26, r: [140, 6], l: [8, 6] }), sway(0, facing(60)), Y);
  yield;
  b.actor(92, 7.2, 50, (k) => person(k, { cloth: 'gold', robe: true, hat: 'khan', up: 28, l: [8, 6], r: [8, 6] }), sway(1.2, facing(50)), Y);
  yield;
  b.actor(98, 6.4, 45, (k) => person(k, { cloth: 'red', robe: true, hat: 'khan', up: 24, l: [56, 10], r: [8, 6], hold: 'lamp' }), sway(2.4, facing(45)), Y);
  yield;
  const beat =
    (phase: number, look: number): Anim =>
    (o, s) => {
      o.rotation.y = facing(look) + 0.16 * Math.sin(s.t * 5 + phase);
    };
  for (const [az, d, look] of [[70, 9.5, 250], [102, 9.8, 280], [84, 10.4, 262]] as const) {
    b.actor(az, d, look, (k) => person(k, { cloth: 'brown', hat: 'khan', up: 16, l: [62, 22], r: [74, 4], hold: 'gong' }), beat(az, look), Y);
    yield;
  }
  b.actor(66, 27, 320, (k) => {
    ship(k, 22, 2.4, [{ z: -4.5, h: 13, turn: 0.3 }, { z: 4.5, h: 11, turn: 0.3 }]);
    k.lamp(0, 4.4, 8.5, 2.6);
  }, (o, s) => (o.rotation.z = 0.014 * Math.sin(s.t * 0.5)));
  yield;
  b.actor(112, 38, 200, (k) => ship(k, 18, 2, [{ z: 0, h: 11, turn: -0.3 }]), (o, s) => (o.rotation.z = 0.018 * Math.sin(s.t * 0.45 + 2)));
  yield;
  b.actor(96, 70, 180, (k) => {
    ship(k, 20, 2, [{ z: -3, h: 12, turn: 0.1 }, { z: 4, h: 10, turn: 0.1 }]);
    k.lamp(0, 3.4, 6, 3);
  }, (o, s) => (o.rotation.z = 0.02 * Math.sin(s.t * 0.4 + 1)));
  yield;
  for (const [az, d, look] of [[250, 17, 80], [282, 19, 100], [216, 24, 50], [308, 27, 130]] as const) {
    b.put(az, d, look, (k) => hut(k), 1, 0.6);
    yield;
  }
  for (const [az, d, h] of [[240, 15, 9], [262, 20, 10], [294, 17, 9], [300, 22, 11], [224, 20, 10]] as const) {
    b.put(az, d, 0, (k) => palm(k, h, r, true), 1, 0.6);
    yield;
  }
}

function* hue(b: SetBuilder): Steps {
  const r = rng(83);
  // Đài quan sát lát gạch; kỳ đài ở Đông Nam, điện ở phía Bắc.
  b.put(128, 105, 308, (k) => flagTower(k));
  yield;
  const [fx, fz] = ground(128, 105);
  b.actor(128, 105, 90, (k) => {
    for (let i = 0; i < 8; i++) {
      const w = (q: number): number => 0.5 * Math.sin(q * 1.1);
      k.quad('gold', [w(i), 31, i * 1.3], [w(i + 1), 31, (i + 1) * 1.3], [w(i + 1), 37, (i + 1) * 1.3], [w(i), 37, i * 1.3], 0.9 + 0.1 * Math.sin(i * 1.1));
    }
  }, (o, s) => (o.rotation.y = facing(90) + 0.12 * Math.sin(s.t * 0.9)));
  yield;
  wall(b.still, fx - 62, fz + 79, fx - 9, fz + 11, 6);
  wall(b.still, fx + 9, fz - 11, fx + 62, fz - 79, 6);
  b.put(42, 46, 222, (k) => hall(k, 22, 11, 2, 1.8));
  yield;
  b.put(328, 52, 148, (k) => hall(k, 17, 9, 2, 1.5));
  yield;
  // Vua và các quan Khâm Thiên Giám quanh án thư có hai cuốn lịch.
  b.put(119, 6.3, 299, (k) => {
    k.box('red', 0, 0.72, 0, 1.9, 0.07, 0.8);
    for (const x of [-0.85, 0.85]) for (const z of [-0.3, 0.3]) k.box('red', x, 0, z, 0.09, 0.72, 0.09);
    k.box('gold', 0, 0.62, 0.39, 1.8, 0.09, 0.03);
    for (const x of [-0.45, 0.35]) {
      k.box('white', x, 0.79, 0.05, 0.36, 0.035, 0.48, 0.08);
      k.box('blue', x, 0.825, 0.05, 0.36, 0.008, 0.48, 0.08);
    }
    k.limb('gold', [0.78, 0.79, 0], [0.78, 1.02, 0], 0.05, 0.02);
    k.cone('lamp', 0.78, 1.02, 0, 0.035, 0.12, 6);
    k.lamp(0.78, 1.08, 0, 1.5);
  });
  yield;
  const [tx, tz] = ground(112, 5.9);
  b.light = [tx, 1.5, tz];
  b.actor(119, 7.5, 299, (k) => person(k, { cloth: 'gold', robe: true, hat: 'khan', up: 4, l: [40, 10], r: [34, 10] }), sway(0, facing(299), 0.018));
  yield;
  for (const [az, d, look, p] of [[103, 6.6, 150, 'blue'], [100, 7.8, 150, 'green'], [138, 6.4, 85, 'red'], [142, 7.6, 80, 'blue'], [134, 8.6, 70, 'green']] as const) {
    b.actor(az, d, look, (k) => person(k, { cloth: p, robe: true, hat: 'quan', bend: 16, l: [66, -8], r: [66, -8], up: -10 }), sway(az, facing(look), 0.014));
    yield;
  }
  // Phía Bắc: giá ống ngắm trỏ về thiên cực.
  b.put(346, 5.6, 0, (k) => {
    for (const a of [0, 2.1, 4.2]) k.limb('wood', [Math.cos(a) * 0.5, 0, Math.sin(a) * 0.5], [0, 1.25, 0], 0.045, 0.035);
    k.limb('gold', [0, 1.02, -0.8], [0, 1.5, 0.82], 0.055, 0.055, 10);
    k.limb('gold', [0, 1.1, 0], [0, 1.36, 0], 0.09, 0.09, 10);
  });
  yield;
  b.actor(347, 4.4, 0, (k) => person(k, { cloth: 'gold', robe: true, hat: 'khan', bend: 14, up: 12, l: [50, 6], r: [30, 10] }), sway(1, facing(0), 0.012));
  yield;
  b.actor(21, 5.6, 330, (k) => person(k, { cloth: 'blue', robe: true, hat: 'quan', l: [58, 2], r: [58, 2], hold: 'scroll', up: 12 }), sway(3, facing(330)));
  yield;
  for (const [az, d, h] of [[150, 34, 9], [160, 40, 10], [92, 38, 10], [82, 34, 9], [8, 40, 9], [300, 36, 10], [285, 30, 9], [270, 34, 10]] as const) {
    b.put(az, d * FAR, 0, (k) => tree(k, h, r));
    yield;
  }
  for (const [az, d] of [[97, 30], [154, 28], [352, 40], [280, 26]] as const) {
    b.put(az, d * FAR, 0, (k) => palm(k, 10, r));
    yield;
  }
}

const BUILD: Record<LandKind, (b: SetBuilder) => Steps> = { paddy, mountain, three, yard, sea, citadel, harbour, hue };
const SPECS: Record<LandKind, SetSpec> = {
  paddy: { eye: 0.12, mist: 0.75, fireflies: true, birds: false, dry: false, paint: true },
  mountain: { eye: 0, mist: 0.9, fireflies: true, birds: false, dry: false },
  three: { eye: 0, mist: 0, fireflies: false, birds: false, dry: true },
  yard: { eye: 0, mist: 0.15, fireflies: false, birds: false, dry: true },
  sea: { eye: 1.6, mist: 0.35, fireflies: false, birds: false, dry: false },
  citadel: { eye: 0, mist: 0.35, fireflies: false, birds: true, dry: true },
  harbour: { eye: 1, mist: 0.3, fireflies: false, birds: false, dry: false },
  hue: { eye: 0, mist: 0.35, fireflies: false, birds: false, dry: true },
};
/** Nơi có mặt nước: người và cảnh soi bóng. */
const WET: ReadonlySet<LandKind> = new Set<LandKind>(['paddy', 'mountain', 'sea', 'harbour']);

/** Dựng bối cảnh, dừng lại sau mỗi món. Chạy một mạch hay từng đoạn đều ra cùng một cảnh. */
export function* buildSet(kind: LandKind, mats: KitMaterials): Steps<StageSet> {
  const b = new SetBuilder(mats);
  yield* BUILD[kind](b);
  return yield* b.done(WET.has(kind), SPECS[kind]);
}
