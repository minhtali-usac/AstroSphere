// Lớp «Hình vẽ chòm sao» (như Stellarium): mỗi hình minh họa được trải lên thiên cầu bằng một lưới nhỏ, đặt theo
// ma trận ba sao neo (src/data/constellationArt.ts). Cả 85 hình gộp thành MỘT lưới và MỘT ảnh ghép, nên lớp này chỉ tốn
// một lệnh vẽ mỗi khung nhìn. Ảnh xám nền đen, vẽ cộng sáng (additive): nền đen thành trong suốt, hình nhuộm màu cát
// cùng họ với đường nối chòm sao. Dựng một lần trong hệ xích đạo gốc, nằm trong nhóm quay theo giờ sao (SkyLayer.rot).

import * as THREE from 'three';
import { artDirection, type ConstellationArt } from '../data/constellationArt';
import { COLORS } from './colors';

/** Số ô lưới mỗi cạnh hình: đủ để hình cong theo mặt cầu (hình lớn nhất, Hydra, dài ≈ 100°). */
const GRID = 8;

let image: Promise<HTMLImageElement> | null = null;

/** Tải ảnh ghép một lần, dùng chung cho hai khung nhìn (mỗi khung một ngữ cảnh WebGL nên mỗi khung một texture). */
function loadImage(url: string): Promise<HTMLImageElement> {
  image ??= new Promise<HTMLImageElement>((resolve, reject) => {
    const img = new Image();
    img.decoding = 'async';
    img.onload = () => resolve(img);
    img.onerror = () => {
      image = null;
      reject(new Error(`constellation art: ${url}`));
    };
    img.src = url;
  });
  return image;
}

/** Lưới gộp của mọi hình, bán kính r, tọa độ texture theo ảnh ghép. */
export function artGeometry(art: ConstellationArt, r: number): THREE.BufferGeometry {
  const entries = Object.values(art.data.art);
  const N = art.data.meta.atlas;
  const per = (GRID + 1) * (GRID + 1);
  const pos = new Float32Array(entries.length * per * 3);
  const uv = new Float32Array(entries.length * per * 2);
  const idx: number[] = [];
  const d: [number, number, number] = [0, 0, 0];
  let vi = 0;
  for (const e of entries) {
    const [x0, y0, side] = e.rect;
    const base = vi;
    for (let j = 0; j <= GRID; j++) {
      for (let i = 0; i <= GRID; i++) {
        const u = i / GRID;
        const v = j / GRID;
        artDirection(e.m, u, v, d);
        pos[vi * 3] = d[0] * r;
        pos[vi * 3 + 1] = d[1] * r;
        pos[vi * 3 + 2] = d[2] * r;
        // Texture lật dọc khi tải (flipY): hàng trên cùng của ảnh có v_tex = 1.
        uv[vi * 2] = (x0 + u * side) / N;
        uv[vi * 2 + 1] = 1 - (y0 + v * side) / N;
        vi++;
      }
    }
    // Mặt trước của tam giác hướng ra ngoài thiên cầu (xem buildConstellationArt): xét chiều của ô đầu tiên.
    const p0 = base * 3;
    const p1 = (base + 1) * 3;
    const p2 = (base + GRID + 1) * 3;
    const ux = pos[p1] - pos[p0], uy = pos[p1 + 1] - pos[p0 + 1], uz = pos[p1 + 2] - pos[p0 + 2];
    const vx = pos[p2] - pos[p0], vy = pos[p2 + 1] - pos[p0 + 1], vz = pos[p2 + 2] - pos[p0 + 2];
    // (b − a) × (c − a) · a > 0 ⇔ thứ tự (a, b, c) ngược chiều kim đồng hồ khi nhìn từ ngoài.
    const outward = (uy * vz - uz * vy) * pos[p0] + (uz * vx - ux * vz) * pos[p0 + 1] + (ux * vy - uy * vx) * pos[p0 + 2] > 0;
    for (let j = 0; j < GRID; j++) {
      for (let i = 0; i < GRID; i++) {
        const a = base + j * (GRID + 1) + i;
        const b = a + 1;
        const c = a + GRID + 1;
        const e2 = c + 1;
        if (outward) idx.push(a, b, c, b, e2, c);
        else idx.push(a, c, b, b, c, e2);
      }
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  g.setIndex(idx);
  g.computeBoundingSphere();
  return g;
}

/** Dựng lớp hình vẽ (lưới + texture). `opacity`: khung thiên cầu là khung phụ nên mờ hơn. */
export async function buildConstellationArt(art: ConstellationArt, r: number, opacity: number): Promise<THREE.Mesh> {
  const img = await loadImage(art.url);
  const tex = new THREE.Texture(img);
  tex.colorSpace = THREE.SRGBColorSpace;
  // Hình nằm nghiêng gần mép đĩa: lọc dị hướng giữ nét (three.js tự giới hạn theo GPU).
  tex.anisotropy = 4;
  tex.needsUpdate = true;
  const mat = new THREE.MeshBasicMaterial({
    map: tex,
    color: COLORS.figureArt,
    transparent: true,
    opacity,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    side: THREE.FrontSide,
  });
  const mesh = new THREE.Mesh(artGeometry(art, r), mat);
  // Chỉ vẽ nửa thiên cầu phía camera: nhìn từ ngoài (thiên cầu, giản đồ chân trời) là mặt ngoài, hình lật như trên quả
  // cầu sao, khớp với nhãn (cũng ẩn ở nửa xa); nhìn từ trong (góc nhìn người quan sát) là mặt trong, hình đúng chiều
  // như Stellarium. Vẽ cả hai mặt thì hình nửa xa chồng lên hình nửa gần, rối mắt.
  const center = new THREE.Vector3();
  mesh.onBeforeRender = (_r, _s, camera) => {
    center.setFromMatrixPosition(mesh.matrixWorld);
    const side = camera.position.distanceToSquared(center) < r * r ? THREE.BackSide : THREE.FrontSide;
    if (mat.side !== side) mat.side = side;
  };
  // Vẽ trước mọi thứ khác trên thiên cầu: hình là nền, đường nối, sao và các vòng ngữ nghĩa nằm trên nó.
  mesh.renderOrder = -2;
  return mesh;
}
