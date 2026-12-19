// Vật liệu riêng của «Chuyện trời Việt» (stage.ts): nền trời, mặt đất, đường chân trời, đĩa Mặt Trời và đĩa Mặt Trăng có
// bóng Trái Đất. Mọi màu vào là giá trị sRGB đọc từ token, không qua chuyển đổi không gian màu.

import * as THREE from 'three';

/** Nhiễu nhỏ để dải màu trời đêm không hiện vằn. */
const DITHER = /* glsl */ `float dither(vec2 p) { return (fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453) - 0.5) / 255.0; }`;
const PROJECT = 'gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);';
const DISC_VERT = /* glsl */ `varying vec2 vP; void main() { vP = position.xy; ${PROJECT} }`;

const V = (): THREE.IUniform<THREE.Vector3> => ({ value: new THREE.Vector3() });
const F = (x = 0): THREE.IUniform<number> => ({ value: x });
/** Mọi lớp nền vẽ theo renderOrder, không dùng bộ đệm chiều sâu. */
const FLAT = { transparent: true, depthTest: false, depthWrite: false, side: THREE.DoubleSide } as const;

export const skyMaterial = () =>
  new THREE.ShaderMaterial({
    ...FLAT,
    side: THREE.BackSide,
    uniforms: { uZenith: V(), uHorizon: V(), uGlow: V(), uSun: V(), uDusk: F(), uOut: F(), uHalo: F() },
    vertexShader: /* glsl */ `varying vec3 vDir; void main() { vDir = position; ${PROJECT} }`,
    fragmentShader: /* glsl */ `
      uniform vec3 uZenith, uHorizon, uGlow, uSun; uniform float uDusk, uOut, uHalo; varying vec3 vDir; ${DITHER}
      void main() {
        vec3 d = normalize(vDir);
        if (uOut > 0.5 && d.y < 0.0) discard;
        float up = clamp(d.y, 0.0, 1.0);
        vec3 c = mix(uHorizon, uZenith, pow(up, 0.42));
        float toward = 0.5 + 0.5 * dot(normalize(d.xz + 1e-5), normalize(uSun.xz + 1e-5));
        c = mix(c, uGlow, uDusk * exp(-up * 5.5) * pow(toward, 3.0));
        float near = max(dot(d, uSun), 0.0);
        c += uHalo * (0.30 * pow(near, 350.0) + 0.12 * pow(near, 24.0)) * vec3(1.0, 0.93, 0.78);
        gl_FragColor = vec4(c + dither(gl_FragCoord.xy), mix(1.0, 0.62, uOut));
      }`,
  });

/** uKind: 0 ruộng nước, 1 mặt biển, 2 sân gạch. */
export const groundMaterial = (radius: number) =>
  new THREE.ShaderMaterial({
    ...FLAT,
    uniforms: { uNear: V(), uFar: V(), uSky: V(), uKind: F(), uAlpha: F(1), uR: F(radius) },
    vertexShader: /* glsl */ `varying vec2 vQ; void main() { vQ = position.xy; ${PROJECT} }`,
    fragmentShader: /* glsl */ `
      uniform vec3 uNear, uFar, uSky; uniform float uKind, uAlpha, uR; varying vec2 vQ; ${DITHER}
      float line(float x, float w) {
        float f = abs(fract(x) - 0.5);
        float a = fwidth(x);
        return (1.0 - smoothstep(w, w + a * 1.5, 0.5 - f)) * (1.0 - smoothstep(0.12, 0.5, a));
      }
      void main() {
        float r = length(vQ);
        vec3 c = mix(uNear, uFar, smoothstep(2.0, uR * 0.5, r));
        if (uKind < 0.5) {
          // Ô ruộng phản chiếu trời, bờ ruộng sẫm.
          vec2 q = vQ * 0.12;
          q.x += 0.25 * sin(q.y * 1.3);
          q.y += 0.2 * sin(q.x * 0.9);
          float b = max(line(q.x, 0.045), line(q.y * 1.7, 0.06));
          c = mix(mix(c, uSky, 0.42), uNear * 0.8, b);
        } else if (uKind < 1.5) {
          float s = sin(vQ.x * 1.9 + 2.0 * sin(vQ.y * 0.31)) * sin(vQ.y * 2.7 + 1.5 * sin(vQ.x * 0.23));
          c = mix(c, uSky, 0.30 + 0.16 * s * (1.0 - smoothstep(6.0, 90.0, r)));
        } else {
          float b = max(line(vQ.x * 1.25, 0.02), line(vQ.y * 1.25, 0.02));
          c *= 1.0 - 0.16 * b * (1.0 - smoothstep(6.0, 30.0, r));
        }
        gl_FragColor = vec4(c + dither(gl_FragCoord.xy), uAlpha);
      }`,
  });

export const landMaterial = () =>
  new THREE.ShaderMaterial({
    ...FLAT,
    uniforms: { uNear: V(), uFar: V(), uAlpha: F(1) },
    vertexShader: /* glsl */ `attribute float aDepth; varying float vD; void main() { vD = aDepth; ${PROJECT} }`,
    fragmentShader: /* glsl */ `uniform vec3 uNear, uFar; uniform float uAlpha; varying float vD; void main() { gl_FragColor = vec4(mix(uNear, uFar, vD), uAlpha); }`,
  });

/** Đĩa Mặt Trời, sẫm dần ra mép. */
export const sunMaterial = () =>
  new THREE.ShaderMaterial({
    ...FLAT,
    uniforms: { uColor: V() },
    vertexShader: DISC_VERT,
    fragmentShader: /* glsl */ `
      uniform vec3 uColor; varying vec2 vP;
      void main() {
        float r = length(vP);
        float a = fwidth(r);
        float k = 1.0 - smoothstep(1.0 - a, 1.0 + a, r);
        if (k <= 0.0) discard;
        float mu = sqrt(max(0.0, 1.0 - r * r));
        gl_FragColor = vec4(mix(uColor * vec3(1.0, 0.72, 0.42), uColor + vec3(0.08, 0.14, 0.3), pow(mu, 0.5)), k);
      }`,
  });

export const glowMaterial = () =>
  new THREE.ShaderMaterial({
    ...FLAT,
    blending: THREE.AdditiveBlending,
    uniforms: { uColor: V(), uK: F() },
    vertexShader: DISC_VERT,
    fragmentShader: /* glsl */ `uniform vec3 uColor; uniform float uK; varying vec2 vP; void main() { gl_FragColor = vec4(uColor, uK * pow(max(0.0, 1.0 - length(vP)), 2.6)); }`,
  });

/**
 * Đĩa Mặt Trăng. uLight: hướng Mặt Trời trong hệ của đĩa; uShadow: tâm bóng Trái Đất, uUmbra và uPen: bán kính bóng tối và
 * nửa tối, tất cả tính theo bán kính Mặt Trăng. Phần không được chiếu mang màu trời phía sau. Các vệt tối chỉ là minh hoạ.
 */
export const moonMaterial = () =>
  new THREE.ShaderMaterial({
    ...FLAT,
    uniforms: { uLight: V(), uColor: V(), uBlood: V(), uSky: V(), uShadow: V(), uUmbra: F(), uPen: F(), uTotal: F(), uRim: F(), uHasShadow: F(), uAtmos: F(1) },
    vertexShader: DISC_VERT,
    fragmentShader: /* glsl */ `
      uniform vec3 uLight, uColor, uBlood, uSky, uShadow; uniform float uUmbra, uPen, uTotal, uRim, uHasShadow, uAtmos; varying vec2 vP;
      float spot(vec2 p, vec2 c, vec2 s) { vec2 q = (p - c) / s; return exp(-dot(q, q)); }
      void main() {
        float r = length(vP);
        float a = fwidth(r);
        float k = 1.0 - smoothstep(1.0 - a, 1.0 + a, r);
        if (k <= 0.0) discard;
        vec3 n = vec3(vP, sqrt(max(0.0, 1.0 - r * r)));
        float lit = smoothstep(-0.02, 0.10, dot(n, uLight));
        float maria = 0.55 * spot(vP, vec2(-0.42, 0.42), vec2(0.30, 0.24)) + 0.5 * spot(vP, vec2(0.22, 0.46), vec2(0.20, 0.18))
          + 0.5 * spot(vP, vec2(0.42, 0.18), vec2(0.20, 0.18)) + 0.5 * spot(vP, vec2(-0.58, 0.02), vec2(0.24, 0.42))
          + 0.35 * spot(vP, vec2(-0.2, -0.28), vec2(0.28, 0.16)) + 0.35 * spot(vP, vec2(0.62, 0.0), vec2(0.14, 0.20));
        float tone = 1.0 - 0.30 * min(maria, 1.0);
        vec3 c = uColor * tone;
        if (uHasShadow > 0.5) {
          float d = length(vP - uShadow.xy);
          float pen = 1.0 - smoothstep(uUmbra, uPen, d);
          c *= 1.0 - 0.35 * pen * pen * pen;
          float inner = 1.0 - smoothstep(uUmbra - 0.05, uUmbra + 0.03, d);
          vec3 copper = uBlood * (0.35 + 0.75 * smoothstep(0.0, uUmbra, d)) * tone;
          c = mix(c, mix(c * 0.10, copper, uTotal), inner);
        }
        vec3 o = mix(uSky, c, lit * uAtmos);
        float rim = uRim * smoothstep(1.0 - 4.0 * a, 1.0 - 1.5 * a, r);
        gl_FragColor = vec4(mix(o, vec3(0.75), rim), k);
      }`,
  });
