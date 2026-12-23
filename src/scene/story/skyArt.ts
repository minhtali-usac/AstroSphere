// Đồ hình dân gian trải lên bầu trời của «Chuyện trời Việt»: ông Thần Nông cầm cày và con vịt, đặt theo các sao thật.
//
// Mỗi ảnh nằm trên mặt phẳng tiếp xúc với thiên cầu tại CENTER (J2000), Bắc ở trên, Đông ở bên trái. `box` là mép trái, trên,
// phải, dưới của ảnh, tính bằng độ từ tâm (phải là Tây, xuống là Nam). Vị trí được khớp sao cho bốn sao Phòng chạy dọc lưng
// ông Thần Nông, ba sao Tâm nằm trên cái cày, và con vịt theo các sao của Vĩ. Mặt ông luôn quay về Đông; dáng khom hay
// đứng là do bầu trời xoay, không phải do hình đổi.

import * as THREE from 'three';
import { srgbOut } from './post';
import thanNongUrl from '../../assets/story/than-nong.webp';
import vitUrl from '../../assets/story/sao-vit.webp';
import type { ArtId } from '../../story/asterisms';

const DEG = Math.PI / 180;
const CENTER = { ra: 253, dec: -31 };
export const SKY_ART: Record<ArtId, { url: string; box: readonly [number, number, number, number] }> = {
  thannong: { url: thanNongUrl, box: [-4.975, -16.756, 14.163, 5.537] },
  vit: { url: vitUrl, box: [-13.599, -1.605, 4.268, 14.48] },
};
const GRID = 10;

/** Hướng J2000 (véc-tơ đơn vị) của điểm lệch tâm x độ về phía Tây và y độ về phía Nam. */
export function artVec(x: number, y: number, out: THREE.Vector3): THREE.Vector3 {
  const [sa, ca] = [Math.sin(CENTER.ra * DEG), Math.cos(CENTER.ra * DEG)];
  const [sd, cd] = [Math.sin(CENTER.dec * DEG), Math.cos(CENTER.dec * DEG)];
  const e = -x * DEG;
  const n = -y * DEG;
  return out.set(cd * ca - e * sa - n * sd * ca, cd * sa + e * ca - n * sd * sa, sd + n * cd).normalize();
}

export function artMesh(id: ArtId, r: number): THREE.Mesh<THREE.BufferGeometry, THREE.MeshBasicMaterial> {
  const [x0, y0, x1, y1] = SKY_ART[id].box;
  const geo = new THREE.PlaneGeometry(1, 1, GRID, GRID);
  const pos = geo.attributes.position;
  const uv = geo.attributes.uv;
  const v = new THREE.Vector3();
  for (let i = 0; i < pos.count; i++) {
    artVec(x0 + (x1 - x0) * uv.getX(i), y1 + (y0 - y1) * uv.getY(i), v).multiplyScalar(r);
    pos.setXYZ(i, v.x, v.y, v.z);
  }
  const mat = srgbOut(new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthTest: false, depthWrite: false, side: THREE.DoubleSide }));
  mat.color.setScalar(1.4); // nền xanh đậm của hình phải sáng hơn trời đêm một chút
  const mesh = new THREE.Mesh(geo, mat);
  mesh.matrixAutoUpdate = false;
  mesh.frustumCulled = false;
  mesh.visible = false;
  return mesh;
}
