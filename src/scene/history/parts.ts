// Phần dùng chung của hai cảnh 3D trong quá khứ: «Bầu trời xưa» (dome.ts) và «Chuyện trời Việt» (../story/stage.ts).

import * as THREE from 'three';
import { makeStarPoints } from '../starMaterial';

const DEG = Math.PI / 180;

/** Ghi vị trí (độ cao, phương vị, bán kính r) vào phần tử thứ i của mảng xyz: Đông +X, thiên đỉnh +Y, Nam +Z. */
export function put(arr: Float32Array, i: number, alt: number, az: number, r: number): void {
  const ch = Math.cos(alt * DEG);
  arr[3 * i] = ch * Math.sin(az * DEG) * r;
  arr[3 * i + 1] = Math.sin(alt * DEG) * r;
  arr[3 * i + 2] = -ch * Math.cos(az * DEG) * r;
}

export interface PointSet {
  points: THREE.Points;
  pos: Float32Array;
  col: Float32Array;
  size: Float32Array;
  alpha: Float32Array;
}

export function pointSet(n: number, material: THREE.ShaderMaterial): PointSet {
  const pos = new Float32Array(3 * n);
  const col = new Float32Array(3 * n);
  const size = new Float32Array(n);
  const alpha = new Float32Array(n);
  return { points: makeStarPoints({ positions: pos, colors: col, sizes: size, alphas: alpha }, material), pos, col, size, alpha };
}

export const touch = (p: PointSet): void => {
  const g = p.points.geometry;
  g.getAttribute('position').needsUpdate = true;
  g.getAttribute('aColor').needsUpdate = true;
  g.getAttribute('aSize').needsUpdate = true;
  g.getAttribute('aAlpha').needsUpdate = true;
};

export function cssColor(name: string, fallback: string): THREE.Color {
  const v = getComputedStyle(document.documentElement).getPropertyValue(name).trim();
  return new THREE.Color(v || fallback);
}

/**
 * Usui-chan (public/models/usui-chan.glb) cao `height`, chân đặt ở y = 0, vật liệu VRoid chuyển sang chế độ cắt alpha,
 * giống giản đồ chân trời chính.
 */
export async function loadUsui(height: number): Promise<THREE.Object3D> {
  const { GLTFLoader } = await import('three/addons/loaders/GLTFLoader.js');
  const gltf = await new GLTFLoader().loadAsync(`${import.meta.env.BASE_URL}models/usui-chan.glb`);
  const model = gltf.scene;
  const box = new THREE.Box3().setFromObject(model);
  const size = box.getSize(new THREE.Vector3());
  const k = height / Math.max(size.y, 1e-6);
  model.scale.setScalar(k);
  const center = box.getCenter(new THREE.Vector3());
  model.position.set(-center.x * k, -box.min.y * k, -center.z * k);
  model.traverse((o) => {
    const mesh = o as THREE.Mesh;
    if (!mesh.isMesh) return;
    mesh.frustumCulled = false;
    for (const m of Array.isArray(mesh.material) ? mesh.material : [mesh.material]) {
      if (!m.transparent) continue;
      m.transparent = false;
      m.alphaTest = Math.max(m.alphaTest, 0.5);
      m.depthWrite = true;
      m.needsUpdate = true;
    }
  });
  return model;
}
