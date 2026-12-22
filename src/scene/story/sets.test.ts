// Dựng cả tám bối cảnh không cần trình duyệt: chia được thành bước nhỏ, đủ nhẹ để giữ 60 khung hình mỗi giây, và chừa trống
// vùng trời mà các thử thách cần. Kèm kiểm tra tệp sao mờ dựng từ dữ liệu thật.
import { readFileSync } from 'node:fs';
import * as THREE from 'three';
import { describe, expect, it, vi } from 'vitest';
import type { KitMaterials } from './kit';
import type { LandKind } from './landscape';
import { groupStars, Sky } from '../../story/sky';
import { sceneAt, STOPS } from '../../story/stops';
import { horVec } from '../frames';

vi.mock('../history/parts', () => ({ cssColor: (_: string, fallback: string) => new THREE.Color(fallback) }));
const { buildSet } = await import('./sets');
type StageSet = import('./sets').StageSet;

const KINDS: LandKind[] = ['paddy', 'mountain', 'three', 'yard', 'sea', 'citadel', 'harbour', 'hue'];
const mat = (): THREE.Material => new THREE.MeshBasicMaterial({ side: THREE.DoubleSide });
const mats = { lit: mat(), glow: mat(), mirrorLit: mat(), mirrorGlow: mat(), lamp: mat(), blob: mat() } as unknown as KitMaterials;

const build = (kind: LandKind): { set: StageSet; steps: number } => {
  const job = buildSet(kind, mats);
  for (let steps = 0; ; steps++) {
    const r = job.next();
    if (r.done) return { set: r.value, steps };
  }
};

describe('bối cảnh', () => {
  it.each(KINDS)('%s: dựng theo từng bước, lưới hợp lệ, không quá nặng', (kind) => {
    const { set, steps } = build(kind);
    expect(steps).toBeGreaterThan(3);
    let tris = 0;
    set.root.traverse((o) => {
      if (!(o instanceof THREE.Mesh)) return;
      const g = o.geometry as THREE.BufferGeometry;
      const pos = g.getAttribute('position');
      const idx = g.index;
      expect(Number.isFinite(g.boundingSphere?.radius ?? 0)).toBe(true);
      for (const x of pos.array) if (!Number.isFinite(x)) throw new Error('đỉnh hỏng');
      if (idx) for (const i of idx.array) if (i >= pos.count) throw new Error('chỉ số vượt mảng đỉnh');
      tris += (idx ? idx.count : pos.count) / 3;
    });
    expect(tris).toBeGreaterThan(1000);
    expect(tris).toBeLessThan(420_000);
    expect(!!set.mirror).toBe(['paddy', 'mountain', 'sea', 'harbour'].includes(kind));
  });
});

describe('tầm nhìn', () => {
  const finds = STOPS.flatMap((s) => s.beats.flatMap((b, i) => (b.act?.kind === 'find' ? [{ s, i, group: b.act.group }] : [])));

  it.each(finds.map((x) => [`${x.s.id}[${x.i}]`, x] as const))('%s: không nhà cửa, cây cối nào che sao phải tìm', (_n, { s, i, group }) => {
    const scene = sceneAt(s, i);
    const { set } = build(scene.land);
    set.tick({ t: 0, hour: scene.hour, sun: -20, gnomon: false });
    set.root.updateMatrixWorld(true);
    const { stars } = new Sky(scene);
    const eye = new THREE.Vector3(scene.px, scene.ty + set.spec.eye, scene.pz);
    const ray = new THREE.Raycaster();
    const solid = set.root.children.filter((o) => o.visible && !(o instanceof THREE.Points));
    for (const k of groupStars(group)) {
      // Cả một khoảng nhỏ quanh sao cũng phải thoáng: cảnh vật còn đung đưa.
      for (const [da, dz] of [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1]]) {
        ray.set(eye, horVec(stars.alt[k] + da, stars.az[k] + dz, 1));
        expect(ray.intersectObjects(solid, true)).toHaveLength(0);
      }
    }
  });
});

describe('sao mờ', () => {
  it('mỗi sao là một hướng đơn vị, cấp sao nối tiếp danh mục chính', () => {
    const b = readFileSync('src/assets/story/stars.bin');
    const a = new Int16Array(b.buffer, b.byteOffset, b.byteLength / 2);
    expect(a.length % 4).toBe(0);
    expect(a.length / 4).toBeGreaterThan(6000);
    for (let i = 0; i < a.length; i += 4) expect(Math.abs(Math.hypot(a[i], a[i + 1], a[i + 2]) / 32767 - 1)).toBeLessThan(1e-3);
  });
});
