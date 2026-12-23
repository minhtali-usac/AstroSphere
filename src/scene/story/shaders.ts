// Vật liệu riêng của «Chuyện trời Việt» (stage.ts): nền trời, mặt đất, đường chân trời, đĩa Mặt Trời và đĩa Mặt Trăng có
// bóng Trái Đất. Mọi màu vào là giá trị sRGB đọc từ token, không qua chuyển đổi không gian màu.

import * as THREE from 'three';
import type { PropLight } from './propShader';

/** Nhiễu nhỏ để dải màu trời đêm không hiện vằn. */
const DITHER = /* glsl */ `float dither(vec2 p) { return (fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453) - 0.5) / 255.0; }`;
const NOISE = /* glsl */ `
  float hash3(vec3 p) { p = fract(p * 0.3183099 + 0.1); p *= 17.0; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
  float noise3(vec3 x) {
    vec3 i = floor(x), f = fract(x); f = f * f * (3.0 - 2.0 * f);
    return mix(mix(mix(hash3(i), hash3(i + vec3(1, 0, 0)), f.x), mix(hash3(i + vec3(0, 1, 0)), hash3(i + vec3(1, 1, 0)), f.x), f.y),
      mix(mix(hash3(i + vec3(0, 0, 1)), hash3(i + vec3(1, 0, 1)), f.x), mix(hash3(i + vec3(0, 1, 1)), hash3(i + vec3(1, 1, 1)), f.x), f.y), f.z);
  }
  float fbm(vec3 p) { return 0.5 * noise3(p) + 0.27 * noise3(p * 2.03 + 7.0) + 0.15 * noise3(p * 4.1 + 3.0) + 0.08 * noise3(p * 8.3); }`;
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
    uniforms: { uZenith: V(), uHorizon: V(), uGlow: V(), uSun: V(), uDusk: F(), uOut: F(), uHalo: F(), uMilky: F(), uGalN: V(), uGalC: V(), uGalQ: V(), uMilkyTex: { value: null as THREE.Texture | null }, uHasTex: F(), uNight: F() },
    vertexShader: /* glsl */ `varying vec3 vDir; void main() { vDir = position; ${PROJECT} }`,
    fragmentShader: /* glsl */ `
      uniform vec3 uZenith, uHorizon, uGlow, uSun; uniform float uDusk, uOut, uHalo, uMilky, uNight; uniform vec3 uGalN, uGalC, uGalQ; uniform float uHasTex; uniform sampler2D uMilkyTex; varying vec3 vDir; ${DITHER} ${NOISE}
      float h13(vec3 p) { p = fract(p * vec3(0.1031, 0.1030, 0.0973)); p += dot(p, p.yxz + 33.33); return fract((p.x + p.y) * p.z); }
      /** Một lớp bụi sao: mỗi ô một ngôi sao ở chỗ ngẫu nhiên; chấm rộng chừng một điểm ảnh, tắt khi ô nhỏ hơn điểm ảnh. */
      float dust(vec3 g, float n, float gpx) {
        vec3 p = g * n;
        vec3 i = floor(p);
        float h = h13(i);
        vec3 q = i + 0.25 + 0.5 * vec3(h, h13(i + 7.1), h13(i + 3.7));
        float px = gpx * n;
        float r = length(p - q) / max(px, 1e-4);
        return pow(h13(i + 1.9), 9.0) * exp(-r * r * 1.6) * (1.0 - smoothstep(0.25, 0.6, px));
      }
      void main() {
        vec3 d = normalize(vDir);
        if (uOut > 0.5 && d.y < 0.0) discard;
        float up = clamp(d.y, 0.0, 1.0);
        vec3 c = mix(uHorizon, uZenith, pow(up, 0.42));
        float toward = 0.5 + 0.5 * dot(normalize(d.xz + 1e-5), normalize(uSun.xz + 1e-5));
        c = mix(c, uGlow, uDusk * exp(-up * 5.5) * pow(toward, 3.0));
        float near = max(dot(d, uSun), 0.0);
        c += uHalo * (0.30 * pow(near, 350.0) + 0.12 * pow(near, 24.0)) * vec3(1.0, 0.93, 0.78);
        // Dải Ngân Hà: một lần đọc ảnh theo toạ độ thiên hà (dựng từ dữ liệu thật, scripts/build-story-sky.py).
        float b = dot(d, uGalN);
        // Toạ độ thiên hà (xoay theo trời) và cỡ một điểm ảnh trong đó, tính ngoài nhánh để đạo hàm màn hình luôn đúng.
        vec3 gp = vec3(dot(d, uGalC), dot(d, uGalQ), b);
        float gpx = length(fwidth(gp));
        if (uMilky * uHasTex > 0.004 && abs(b) < 0.53) {
          float lon = atan(dot(d, uGalQ), dot(d, uGalC));
          vec2 g = vec2(0.5 + lon / 6.2831853, 0.5 + asin(b) / 1.1170107);
          vec3 m = textureLod(uMilkyTex, g, 0.0).rgb;
          float lum = dot(m, vec3(0.333));
          // Màu: phần lõi (sao già) ngả vàng kem, xa lõi ngả xanh bạc; chỉ là sắc nhẹ trên độ sáng thật của ảnh.
          float core = pow(0.5 + 0.5 * cos(lon), 2.0) * exp(-abs(b) * 6.0);
          vec3 tint = mix(vec3(0.88, 0.91, 1.0), vec3(1.0, 0.85, 0.64), core);
          // Vệt bụi tối mảnh dọc mặt phẳng thiên hà (chi tiết nhỏ hơn 1 độ chỉ là minh hoạ, như ảnh nền).
          // Sợi bụi: nhiễu dạng gờ, kéo dài dọc theo dải (dài theo kinh độ hơn theo vĩ độ thiên hà).
          float ridge = 1.0 - abs(2.0 * fbm(gp * vec3(20.0, 20.0, 36.0) + 4.0) - 1.0);
          float lane = smoothstep(0.62, 0.9, ridge) * exp(-abs(b) * 14.0) * smoothstep(0.06, 0.3, lum);
          vec3 mw = m * (0.55 + 0.45 * m) * tint * (1.0 - 0.5 * lane);
          mw = mix(mw, mw * vec3(1.0, 0.8, 0.62), 0.5 * lane);
          float grain = 0.75 + 0.5 * noise3(gp * 160.0);
          float stars = (dust(gp, 520.0, gpx) + dust(gp, 1300.0, gpx) * 0.7) * smoothstep(0.03, 0.5, lum);
          c += uMilky * smoothstep(-0.02, 0.2, d.y + uOut) * (0.42 * mw * grain + 0.55 * stars * tint);
        }
        // Ánh trời đêm (airglow): dải lục nhạt rất mờ ở vài độ trên chân trời, chỉ khi trời tối hẳn.
        c += uNight * (1.0 - uOut) * vec3(0.006, 0.014, 0.008) * exp(-up * 11.0) * smoothstep(-0.01, 0.03, d.y);
        gl_FragColor = vec4(c + dither(gl_FragCoord.xy), mix(1.0, 0.62, uOut));
      }`,
  });

/**
 * Mây vẽ tay sát chân trời (kiểu tranh): mảng phẳng mép mềm, đỉnh mây bắt ánh rạng đông về phía Mặt Trời, thân mây mang màu
 * trời. Chỉ ở dưới chừng 10 độ, nên không che nhóm sao nào câu chuyện hỏi; trôi rất chậm. Gắn với mặt đất, không xoay theo sao.
 */
export const cloudMaterial = (time: THREE.IUniform<number>) =>
  new THREE.ShaderMaterial({
    ...FLAT,
    side: THREE.BackSide,
    uniforms: { uHor: V(), uZen: V(), uGlow: V(), uSun: V(), uDusk: F(), uK: F(), uTime: time },
    vertexShader: /* glsl */ `varying vec3 vDir; void main() { vDir = position; ${PROJECT} }`,
    fragmentShader: /* glsl */ `
      uniform vec3 uHor, uZen, uGlow, uSun; uniform float uDusk, uK, uTime; varying vec3 vDir; ${NOISE}
      void main() {
        vec3 d = normalize(vDir);
        if (d.y < -0.03 || d.y > 0.14) discard;
        vec3 p = vec3(d.x * 5.0 + uTime * 0.006, d.y * 34.0, d.z * 5.0);
        float n = fbm(p) + 0.08 * (noise3(p * 7.0) - 0.5);
        float shape = n - 0.36 - 0.55 * smoothstep(0.02, 0.12, d.y);
        float a = smoothstep(0.0, 0.03, shape);
        if (a < 0.004) discard;
        // Đỉnh mây (phía trên ít mây hơn) bắt sáng; thân mây tối hơn trời một chút, đậm dần vào trong như lớp màu chồng.
        float above = fbm(p + vec3(0.0, 0.7, 0.0));
        float top = smoothstep(0.03, 0.1, n - above);
        float toward = pow(0.5 + 0.5 * dot(normalize(d.xz + 1e-5), normalize(uSun.xz + 1e-5)), 3.0);
        vec3 body = mix(uHor, uZen, 0.25) * mix(0.95, 0.7, smoothstep(0.02, 0.2, shape));
        vec3 lit = mix(uHor * 1.25 + 0.012, uGlow * 0.85, clamp(uDusk * 1.4, 0.0, 1.0) * toward);
        vec3 c = mix(body, lit, top * (0.25 + 0.75 * toward));
        gl_FragColor = vec4(c, a * uK);
      }`,
  });

/** Mặt đất. uKind: 0 ruộng nước, 1 mặt biển, 2 sân gạch, 3 cát và sàn. Mặt nước soi màu trời, vệt Mặt Trời và vệt trăng. */
export const groundMaterial = (radius: number, time: THREE.IUniform<number>) =>
  new THREE.ShaderMaterial({
    ...FLAT,
    uniforms: {
      uNear: V(), uFar: V(), uHor: V(), uZen: V(), uGlow: V(), uSun: V(), uMoon: V(), uSunCol: V(), uMoonCol: V(), uLamp: V(), uLampCol: V(),
      uKind: F(), uAlpha: F(1), uR: F(radius), uDusk: F(), uTime: time,
    },
    vertexShader: /* glsl */ `varying vec3 vW; void main() { vW = (modelMatrix * vec4(position, 1.0)).xyz; ${PROJECT} }`,
    fragmentShader: /* glsl */ `
      uniform vec3 uNear, uFar, uHor, uZen, uGlow, uSun, uMoon, uSunCol, uMoonCol, uLamp, uLampCol;
      uniform float uKind, uAlpha, uR, uDusk, uTime; varying vec3 vW; ${DITHER} ${NOISE}
      float line(float x, float w) {
        float f = abs(fract(x) - 0.5);
        float a = fwidth(x);
        return (1.0 - smoothstep(w, w + a * 1.5, 0.5 - f)) * (1.0 - smoothstep(0.12, 0.5, a));
      }
      vec3 skyAt(vec3 d) {
        vec3 c = mix(uHor, uZen, pow(clamp(d.y, 0.0, 1.0), 0.42));
        float toward = 0.5 + 0.5 * dot(normalize(d.xz + 1e-5), normalize(uSun.xz + 1e-5));
        return mix(c, uGlow, uDusk * exp(-max(d.y, 0.0) * 5.5) * pow(toward, 3.0));
      }
      void main() {
        vec2 q = vec2(vW.x, -vW.z);
        float r = length(q);
        vec3 V = normalize(vW - cameraPosition);
        float far = length(vW - cameraPosition);
        vec3 c = mix(uNear, uFar, smoothstep(2.0, uR * 0.5, r));
        if (uKind < 1.5) {
          float sea = step(0.5, uKind);
          float calm = 1.0 - smoothstep(20.0, 260.0, far);
          vec2 g = vec2(0.0);
          g += 0.50 * vec2(0.8, 0.6) * cos(dot(q, vec2(0.8, 0.6)) * 0.9 + uTime * 1.1);
          g += 0.42 * vec2(-0.5, 0.86) * cos(dot(q, vec2(-0.5, 0.86)) * 1.7 - uTime * 1.5);
          g += 0.34 * vec2(0.3, -0.95) * cos(dot(q, vec2(0.3, -0.95)) * 3.3 + uTime * 2.1 + 1.3 * sin(q.x * 0.4));
          g += 0.26 * vec2(0.95, 0.3) * cos(dot(q, vec2(0.95, 0.3)) * 6.1 - uTime * 2.6 + sin(q.y * 0.7));
          float amp = mix(0.018, 0.10, sea) * (0.35 + 0.65 * calm);
          vec3 N = normalize(vec3(-g.x * amp, 1.0, g.y * amp));
          vec3 M = reflect(V, N);
          M.y = abs(M.y);
          float fres = clamp(0.06 + 0.94 * pow(1.0 - max(dot(-V, N), 0.0), 4.0), 0.0, 1.0);
          vec3 w = mix(c, skyAt(M), clamp(fres + mix(0.42, 0.18, sea), 0.0, 0.94));
          float s0 = max(dot(M, uSun), 0.0), m0 = max(dot(M, uMoon), 0.0);
          float tight = mix(1400.0, 260.0, sea);
          w += uSunCol * (pow(s0, tight) + 0.16 * pow(s0, 24.0)) + uMoonCol * (0.9 * pow(m0, tight) + 0.10 * pow(m0, 30.0));
          if (sea < 0.5) {
            // Bờ ruộng sẫm chia ô nước.
            vec2 p = q * 0.12;
            p.x += 0.25 * sin(p.y * 1.3);
            p.y += 0.2 * sin(p.x * 0.9);
            float b = max(line(p.x, 0.045), line(p.y * 1.7, 0.06));
            w = mix(w, uNear * 0.8, b);
          }
          c = w;
        } else if (uKind < 2.5) {
          float b = max(line(q.x * 1.25, 0.02), line(q.y * 1.25, 0.02));
          float tone = fract(sin(dot(floor(q * 1.25), vec2(12.9, 78.2))) * 43758.5);
          vec2 cell = abs(fract(q * 1.25) - 0.5);
          float edge = smoothstep(0.44, 0.5, max(cell.x, cell.y)) * (1.0 - smoothstep(4.0, 22.0, r));
          float wear = fbm(vec3(q * 2.2, 1.0)) + 0.5 * (fbm(vec3(q * 11.0, 4.0)) - 0.5) * (1.0 - smoothstep(3.0, 18.0, r));
          c *= (0.66 + 0.66 * wear) * (1.0 - 0.28 * edge);
          c *= (0.92 + 0.14 * tone * (1.0 - smoothstep(10.0, 50.0, r))) * (1.0 - 0.2 * b * (1.0 - smoothstep(6.0, 40.0, r)));
          // Gạch ướt sương bắt một chút ánh trời.
          c = mix(c, skyAt(reflect(V, vec3(0.0, 1.0, 0.0))), 0.10);
        }
        // Vũng sáng quanh ngọn đèn.
        vec3 L = uLamp - vW;
        c += uLampCol * (0.35 + c * 2.5) * (L.y / (0.6 + dot(L, L)));
        c = mix(c, uHor, 0.75 * smoothstep(90.0, uR, r));
        gl_FragColor = vec4(c + dither(gl_FragCoord.xy), uAlpha);
      }`,
  });

const ADD = { transparent: true, depthWrite: false, blending: THREE.AdditiveBlending } as const;

/** Quầng sáng quanh đèn, cửa sổ, bếp lửa. Cỡ tính bằng mét. */
export const lampMaterial = (l: PropLight, color: THREE.Vector3, scale: THREE.IUniform<number>) =>
  new THREE.ShaderMaterial({
    ...ADD,
    uniforms: { uTime: l.uTime, uOn: l.uOn, uColor: { value: color }, uScale: scale },
    vertexShader: /* glsl */ `
      attribute float aSize; uniform float uScale, uTime; varying float vK;
      void main() {
        vec4 m = modelViewMatrix * vec4(position, 1.0);
        float p = position.x * 3.1 + position.z * 7.7;
        vK = 0.9 + 0.1 * sin(uTime * 7.0 + p) * sin(uTime * 4.3 + p * 1.7);
        gl_PointSize = clamp(aSize * length(modelMatrix[0].xyz) * uScale / max(0.1, -m.z), 2.0, 420.0);
        gl_Position = projectionMatrix * m;
      }`,
    fragmentShader: /* glsl */ `uniform vec3 uColor; uniform float uOn; varying float vK;
      void main() { float d = length(gl_PointCoord - 0.5) * 2.0; float a = pow(max(0.0, 1.0 - d), 2.4); gl_FragColor = vec4(uColor * (1.0 + 0.8 * a), a * 0.62 * vK * uOn); }`,
  });

/** Đom đóm bay lượn quanh chỗ đứng. */
export const fireflyMaterial = (time: THREE.IUniform<number>, color: THREE.Vector3, scale: THREE.IUniform<number>) =>
  new THREE.ShaderMaterial({
    ...ADD,
    uniforms: { uTime: time, uColor: { value: color }, uScale: scale, uK: F() },
    vertexShader: /* glsl */ `
      attribute float aSeed; uniform float uTime, uScale, uK; varying float vK;
      void main() {
        float s = aSeed * 6.283;
        vec3 p = position + vec3(1.3 * sin(uTime * 0.31 + s * 5.0), 0.45 * sin(uTime * 0.53 + s * 9.0), 1.3 * cos(uTime * 0.27 + s * 7.0));
        vK = uK * pow(max(0.0, sin(uTime * (0.8 + aSeed) + s * 11.0)), 3.0);
        vec4 m = modelViewMatrix * vec4(p, 1.0);
        gl_PointSize = clamp(0.16 * uScale / max(0.3, -m.z), 2.5, 40.0);
        gl_Position = projectionMatrix * m;
      }`,
    fragmentShader: /* glsl */ `uniform vec3 uColor; varying float vK;
      void main() { float d = length(gl_PointCoord - 0.5) * 2.0; gl_FragColor = vec4(uColor, vK * pow(max(0.0, 1.0 - d), 2.0)); }`,
  });

/** Đàn chim bay về tổ: mỗi con hai cánh, vỗ theo thời gian. */
export const birdMaterial = (time: THREE.IUniform<number>) =>
  new THREE.ShaderMaterial({
    transparent: true,
    side: THREE.DoubleSide,
    uniforms: { uTime: time, uK: F(), uColor: V() },
    vertexShader: /* glsl */ `
      attribute vec4 aBird; uniform float uTime; varying float vK;
      void main() {
        float s = aBird.w;
        float run = fract(uTime * 0.035 + s * 0.35);
        vec3 c = vec3(mix(95.0, -120.0, run), 17.0 + aBird.y * 9.0 + 2.0 * sin(uTime * 0.6 + s * 20.0), 46.0 + aBird.z * 24.0 - 30.0 * run);
        c.x += aBird.x * 26.0;
        vec3 p = position;
        p.y += abs(p.z) * 0.8 * sin(uTime * 9.0 + s * 40.0);
        vK = smoothstep(0.0, 0.06, run) * (1.0 - smoothstep(0.9, 1.0, run));
        gl_Position = projectionMatrix * viewMatrix * vec4(c + p * 0.9, 1.0);
      }`,
    fragmentShader: /* glsl */ `uniform vec3 uColor; uniform float uK; varying float vK; void main() { gl_FragColor = vec4(uColor, uK * vK); }`,
  });

/** Dải sương là là quanh chỗ đứng, mỏng dần lên cao. */
export const mistMaterial = (l: PropLight) =>
  new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    uniforms: { uTime: l.uTime, uHor: l.uHor, uGlow: l.uGlow, uSun: l.uSun, uDusk: F(), uK: F() },
    vertexShader: /* glsl */ `varying vec2 vU; varying vec3 vP; void main() { vU = uv; vP = position; ${PROJECT} }`,
    fragmentShader: /* glsl */ `
      uniform vec3 uHor, uGlow, uSun; uniform float uTime, uDusk, uK; varying vec2 vU; varying vec3 vP; ${NOISE}
      void main() {
        float n = fbm(vec3(vP.xz * 0.045 + vec2(uTime * 0.02, 0.0), vU.y * 2.0 + uTime * 0.015));
        float a = clamp(uK * smoothstep(0.30, 0.75, n) * pow(max(1.0 - vU.y, 0.0), 1.6) * smoothstep(0.0, 0.08, vU.y + 0.05), 0.0, 1.0);
        float toward = 0.5 + 0.5 * dot(normalize(vP.xz), normalize(uSun.xz + 1e-5));
        vec3 c = mix(uHor * 1.25 + 0.02, uGlow, uDusk * 0.5 * pow(toward, 3.0));
        gl_FragColor = vec4(c, a);
      }`,
  });

/**
 * Sao: lõi nhỏ sắc và quầng Gauss mềm như ảnh chụp qua ống kính; màu theo chỉ số màu được đẩy rõ hơn một chút (sao nóng xanh
 * trắng, sao nguội cam). Sao sáng có lõi vượt mức trắng để lớp hậu kỳ (post.ts) toả quầng. Sát chân trời, sao sáng lấp lánh và
 * đổi màu nhẹ như thật (không khí dày tách màu ánh sao). mirror: bóng sao trên mặt nước.
 */
export const starfieldMaterial = (time: THREE.IUniform<number>, mirror = false) =>
  new THREE.ShaderMaterial({
    ...ADD,
    depthTest: false,
    uniforms: { uTime: time, uPixelRatio: F(1), uBelowDim: F(1), uTwinkle: F(1), uK: F(1) },
    vertexShader: /* glsl */ `
      attribute float aSize; attribute vec3 aColor; attribute float aAlpha;
      uniform float uTime, uPixelRatio, uBelowDim, uTwinkle, uK; varying vec3 vC; varying float vA, vG, vH;
      void main() {
        float s = fract(position.x * 12.9898 + position.z * 78.233) * 6.283;
        float up = clamp(position.y / 400.0, 0.0, 1.0);
        float low = pow(1.0 - up, 3.0);
        float tw = 1.0 + uTwinkle * (0.10 + 0.34 * low) * sin(uTime * (2.0 + s * 0.6) + s * 9.0) * sin(uTime * 1.3 + s * 5.0);
        vG = smoothstep(2.2, 7.0, aSize);
        float l = dot(aColor, vec3(0.299, 0.587, 0.114));
        vec3 col = clamp(mix(vec3(l), aColor, 1.45), 0.0, 1.0);
        // Lấp lánh đổi màu: chỉ sao sáng, chỉ sát chân trời, rất nhẹ.
        float hue = uTime * 7.0 + s * 13.0;
        col *= 1.0 + uTwinkle * 0.35 * low * vG * vec3(sin(hue), sin(hue + 2.1), sin(hue + 4.2));
        vC = col;
        vA = aAlpha * uK * tw * (position.y < 0.0 ? uBelowDim : 1.0);
        vH = ${mirror ? '1.0' : '1.0 + 1.8 * vG * vG'};
        gl_PointSize = aSize * uPixelRatio * (1.6 + 2.8 * vG);
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        ${mirror ? 'gl_Position.x += 0.0035 * sin(uTime * 2.1 + s * 8.0 + position.y * 0.1) * gl_Position.w; gl_Position.y += 0.002 * sin(uTime * 1.6 + s * 3.0) * gl_Position.w;' : ''}
      }`,
    fragmentShader: /* glsl */ `
      varying vec3 vC; varying float vA, vG, vH;
      void main() {
        vec2 p = (gl_PointCoord - 0.5) * 2.0;
        float d2 = dot(p, p);
        if (d2 > 1.0) discard;
        // Lõi Gauss hẹp (bề rộng như nhau ở mọi cỡ) và quầng Gauss rộng, mờ dần về 0 ở mép điểm.
        float w = mix(0.22, 0.09, vG);
        float core = exp(-d2 / (2.0 * w * w));
        float halo = exp(-d2 * 5.0) * (1.0 - d2);
        vec3 c = mix(vC, vec3(1.0), 0.55 * core) * mix(1.0, vH, core);
        gl_FragColor = vec4(c, vA * clamp(core + mix(0.32, 0.5, vG) * halo, 0.0, 1.0));
      }`,
  });

/** Sao mờ (stars.bin): vị trí J2000 xoay trong card đồ hoạ; w gói cấp sao (byte cao) và chỉ số màu (byte thấp). */
export const faintStarMaterial = () =>
  new THREE.ShaderMaterial({
    ...ADD,
    depthTest: false,
    uniforms: { uTurn: { value: new THREE.Matrix3() }, uLimit: F(), uBoost: F(1), uPixelRatio: F(1) },
    vertexShader: /* glsl */ `
      attribute vec4 aStar; uniform mat3 uTurn; uniform float uLimit, uBoost, uPixelRatio; varying vec4 vC;
      void main() {
        float w = floor(aStar.w * 32767.0 + 0.5);
        float mag = floor(w / 256.0) / 30.0 + 3.0;
        float bv = mod(w, 256.0) / 100.0 - 0.4;
        vec3 d = normalize(uTurn * aStar.xyz);
        float k = clamp((bv + 0.1) / 1.7, 0.0, 1.0);
        vC.rgb = k < 0.35 ? mix(vec3(0.66, 0.78, 1.0), vec3(1.0, 0.97, 0.93), k / 0.35) : mix(vec3(1.0, 0.97, 0.93), vec3(1.0, 0.70, 0.45), (k - 0.35) / 0.65);
        vC.a = d.y < -0.01 ? 0.0 : clamp((uLimit + 0.6 - mag) / 1.6, 0.0, 1.0) * min(1.0, 0.35 + d.y * 4.0) * 0.9;
        gl_PointSize = max(1.6, (2.9 - 0.32 * (mag - 4.8)) * uBoost) * uPixelRatio;
        gl_Position = vC.a > 0.0 ? projectionMatrix * modelViewMatrix * vec4(d * 398.0, 1.0) : vec4(2.0, 2.0, 2.0, 1.0);
      }`,
    fragmentShader: /* glsl */ `varying vec4 vC; void main() { vec2 p = (gl_PointCoord - 0.5) * 2.0; float d2 = dot(p, p); gl_FragColor = vec4(vC.rgb, vC.a * exp(-d2 * 3.2) * (1.0 - d2) * 1.1); }`,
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
        // Vượt mức trắng một chút để hậu kỳ toả quầng; vẫn giữ sẫm dần ra mép.
        gl_FragColor = vec4(1.5 * mix(uColor * vec3(1.0, 0.72, 0.42), uColor + vec3(0.08, 0.14, 0.3), pow(mu, 0.5)), k);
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
 * nửa tối, tất cả tính theo bán kính Mặt Trăng. Phần không được chiếu mang màu trời phía sau. uTex: ảnh mặt gần của Mặt Trăng
 * (NASA/GSFC/Đại học bang Arizona, LRO); khi chưa tải xong, vài vệt tối minh hoạ thay vào.
 */
export const moonMaterial = () =>
  new THREE.ShaderMaterial({
    ...FLAT,
    uniforms: { uLight: V(), uColor: V(), uBlood: V(), uSky: V(), uShadow: V(), uUmbra: F(), uPen: F(), uTotal: F(), uRim: F(), uHasShadow: F(), uAtmos: F(1), uTex: { value: null as THREE.Texture | null }, uHasTex: F() },
    vertexShader: DISC_VERT,
    fragmentShader: /* glsl */ `
      uniform vec3 uLight, uColor, uBlood, uSky, uShadow; uniform float uUmbra, uPen, uTotal, uRim, uHasShadow, uAtmos, uHasTex; uniform sampler2D uTex; varying vec2 vP;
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
        if (uHasTex > 0.5) tone = clamp(0.22 + 1.45 * texture2D(uTex, vP * 0.497 + 0.5).r, 0.0, 1.2);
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
