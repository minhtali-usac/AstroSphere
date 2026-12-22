// Đồ hình Thần Nông và con vịt phải nằm đúng trên các sao mà lời kể nói tới: bốn sao Phòng dọc lưng, ba sao Tâm trên cái cày,
// các sao Vĩ trên con vịt, và mặt ông quay về Đông.
import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { getCatalogStar, catalogIndexByHip } from '../../data/catalog';
import { GROUPS, type ArtId } from '../../story/asterisms';
import { artMesh, artVec, SKY_ART } from './skyArt';

const DEG = Math.PI / 180;
const E = new THREE.Vector3();
/** Vị trí của một sao trong ảnh, phần của bề ngang và bề dọc (0..1 từ góc trên bên trái). */
function inArt(id: ArtId, hip: number): [number, number] {
  const s = getCatalogStar(catalogIndexByHip(hip)!);
  const [ra, dec] = [s.ra * DEG, s.dec * DEG];
  const v = new THREE.Vector3(Math.cos(dec) * Math.cos(ra), Math.cos(dec) * Math.sin(ra), Math.sin(dec));
  // Tìm ngược bằng Newton: artVec gần như tuyến tính.
  let [x, y] = [0, 0];
  for (let k = 0; k < 30; k++) {
    const p = artVec(x, y, new THREE.Vector3());
    const dx = artVec(x + 0.01, y, new THREE.Vector3()).sub(p).multiplyScalar(100);
    const dy = artVec(x, y + 0.01, new THREE.Vector3()).sub(p).multiplyScalar(100);
    const d = E.copy(v).sub(p);
    x += d.dot(dx) / dx.lengthSq();
    y += d.dot(dy) / dy.lengthSq();
  }
  const [x0, y0, x1, y1] = SKY_ART[id].box;
  return [(x - x0) / (x1 - x0), (y - y0) / (y1 - y0)];
}

describe('đồ hình trên trời', () => {
  it('bốn sao Phòng nằm dọc lưng (mép Tây), từ vai xuống', () => {
    const p = GROUPS.phong.hips.map((h) => inArt('thannong', h));
    for (const [x] of p) expect(x).toBeGreaterThan(0.82);
    for (const [x] of p) expect(x).toBeLessThan(0.94);
    expect(p[0][1]).toBeGreaterThan(0.2);
    for (let i = 1; i < 4; i++) expect(p[i][1]).toBeGreaterThan(p[i - 1][1]);
    expect(p[3][1]).toBeLessThan(0.75);
  });

  it('ba sao Tâm nằm trên cái cày, phía Đông của lưng', () => {
    for (const h of GROUPS.tam.hips) {
      const [x, y] = inArt('thannong', h);
      expect(x).toBeGreaterThan(0.4);
      expect(x).toBeLessThan(0.7);
      expect(y).toBeGreaterThan(0.48);
      expect(y).toBeLessThan(0.66);
    }
  });

  it('mọi sao của Vĩ nằm trong hình con vịt', () => {
    for (const h of GROUPS.vi.hips) for (const t of inArt('vit', h)) expect(Math.abs(t - 0.5), String(h)).toBeLessThan(0.45);
  });

  it('phía trái ảnh là Đông, phía trên là Bắc', () => {
    const c = artVec(0, 0, new THREE.Vector3());
    expect(artVec(0, -5, new THREE.Vector3()).z).toBeGreaterThan(c.z);
    const ra = (v: THREE.Vector3): number => ((Math.atan2(v.y, v.x) / DEG) + 360) % 360;
    expect(ra(artVec(-5, 0, new THREE.Vector3()))).toBeGreaterThan(ra(c));
    const pos = artMesh('vit', 1).geometry.attributes.position;
    for (let i = 0; i < pos.count; i++) expect(Math.hypot(pos.getX(i), pos.getY(i), pos.getZ(i))).toBeCloseTo(1, 5);
  });
});
