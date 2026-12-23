// Vật liệu điểm sao: kích thước theo cấp sao, màu riêng từng sao, hỗ trợ mặt phẳng cắt (ẩn dưới chân trời).

import * as THREE from 'three';

/** ring = true: vẽ vòng tròn rỗng (dùng cho thiên thể sâu) thay vì chấm đặc. */
export function createStarMaterial(ring = false): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    defines: ring ? { RING: 1 } : {},
    uniforms: {
      uPixelRatio: { value: 1 },
      // Hệ số làm mờ cho phần nằm dưới chân trời (y < 0 trong khung chân trời); 1 = không làm mờ.
      uBelowDim: { value: 1 },
      // «Trời thật» (docs/realtime-core.md): thiên đỉnh viết trong hệ tọa độ của điểm (J2000), bật khúc xạ, bật độ tắt
      // dần theo khối khí, và hệ số sáng của sao khi trời sáng (1 = đêm).
      uZenith: { value: new THREE.Vector3(0, 0, 1) },
      uRefract: { value: 0 },
      uExtinct: { value: 0 },
      uDayFade: { value: 1 },
    },
    vertexShader: /* glsl */ `
      attribute float aSize;
      attribute vec3 aColor;
      attribute float aAlpha;
      uniform float uPixelRatio;
      uniform float uBelowDim;
      uniform vec3 uZenith;
      uniform float uRefract;
      uniform float uExtinct;
      uniform float uDayFade;
      varying vec3 vColor;
      varying float vAlpha;
      #include <clipping_planes_pars_vertex>
      void main() {
        vColor = aColor;
        vec3 p = position;
        float k = 1.0;
        if (uRefract > 0.5 || uExtinct > 0.5) {
          // Độ cao thật h (độ) của điểm, rồi khúc xạ Sæmundsson như astro/apparent.ts › refraction().
          float r = length(p);
          vec3 u = p / r;
          float sh = clamp(dot(u, uZenith), -1.0, 1.0);
          float h = degrees(asin(sh));
          if (uRefract > 0.5) {
            float hc = max(h, -1.9);
            float rf = 1.02 / tan(radians(hc + 10.3 / (hc + 5.11))) / 60.0;
            if (h < -1.9) rf *= max(0.0, 1.0 + (h + 1.9) / 5.0);
            if (h > 89.9) rf = 0.0;
            vec3 tg = u - sh * uZenith;
            float lt = length(tg);
            if (lt > 1e-6) {
              float h2 = radians(h + rf);
              p = (cos(h2) * (tg / lt) + sin(h2) * uZenith) * r;
            }
          }
          // Tắt dần: 0,2 cấp sao mỗi khối khí (Rozenberg), so với thiên đỉnh.
          if (uExtinct > 0.5 && h > 0.0) {
            float s = sin(radians(h));
            k = pow(10.0, -0.08 * (1.0 / (s + 0.025 * exp(-11.0 * s)) - 1.0));
          }
        }
        vec4 wp = modelMatrix * vec4(p, 1.0);
        vAlpha = aAlpha * k * uDayFade * (wp.y < 0.0 ? uBelowDim : 1.0);
        vec4 mvPosition = modelViewMatrix * vec4(p, 1.0);
        gl_PointSize = aSize * uPixelRatio;
        gl_Position = projectionMatrix * mvPosition;
        #include <clipping_planes_vertex>
      }
    `,
    fragmentShader: /* glsl */ `
      varying vec3 vColor;
      varying float vAlpha;
      #include <clipping_planes_pars_fragment>
      void main() {
        #include <clipping_planes_fragment>
        float d = length(gl_PointCoord - 0.5) * 2.0;
        if (d > 1.0) discard;
        #ifdef RING
          float a = smoothstep(0.5, 0.64, d) * (1.0 - smoothstep(0.84, 1.0, d));
        #else
          float a = 1.0 - smoothstep(0.55, 1.0, d);
        #endif
        gl_FragColor = vec4(vColor, vAlpha * a);
      }
    `,
    transparent: true,
    depthWrite: false,
    clipping: true,
  });
}

export interface StarBuffers {
  positions: Float32Array;
  colors: Float32Array;
  sizes: Float32Array;
  alphas: Float32Array;
}

export function makeStarPoints(buf: StarBuffers, material: THREE.ShaderMaterial): THREE.Points {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(buf.positions, 3));
  g.setAttribute('aColor', new THREE.BufferAttribute(buf.colors, 3));
  g.setAttribute('aSize', new THREE.BufferAttribute(buf.sizes, 1));
  g.setAttribute('aAlpha', new THREE.BufferAttribute(buf.alphas, 1));
  g.computeBoundingSphere();
  const p = new THREE.Points(g, material);
  p.frustumCulled = false;
  return p;
}

/** Kích thước điểm (px) theo cấp sao biểu kiến. */
export function sizeForMagnitude(mag: number): number {
  return Math.max(1.6, Math.min(7.5, 6.2 - 1.05 * mag));
}
