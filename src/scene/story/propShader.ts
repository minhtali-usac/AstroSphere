// Vật liệu của người, nhà, cây, thuyền trong «Chuyện trời Việt». Một chương trình duy nhất: ánh trời, Mặt Trời hoặc trăng có bóng
// đổ, ngọn đèn chính, viền sáng ngược, sương xa; vân bề mặt (vải, gỗ, rơm, ngói, gạch...) tính bằng hàm, không dùng ảnh.

import * as THREE from 'three';

const V = (): THREE.IUniform<THREE.Vector3> => ({ value: new THREE.Vector3() });
const F = (x = 0): THREE.IUniform<number> => ({ value: x });

/** Ánh sáng chung của mọi đạo cụ: một bộ uniform cho cả bối cảnh. */
export const propLight = (time: THREE.IUniform<number>) => ({
  uTime: time,
  uHor: V(),
  uZen: V(),
  uGlow: V(),
  uSun: V(),
  uSunCol: V(),
  uMoon: V(),
  uMoonCol: V(),
  uLamp: V(),
  uLampCol: V(),
  uAmb: F(1),
  uFog: F(),
  uRim: F(),
  uOn: F(1),
  /** 1: tô kiểu tranh vẽ tay (mảng sáng tối, vệt cọ, bóng ngả lạnh). */
  uPaint: F(),
  uShadow: { value: null } as THREE.IUniform<THREE.Texture | null>,
  uShadowM: { value: new THREE.Matrix4() },
  uShadowOn: F(),
});
export type PropLight = ReturnType<typeof propLight>;

const VERT = /* glsl */ `
  attribute vec4 color;
  varying vec3 vC, vN, vW; varying vec2 vT; flat varying float vM; uniform float uTime;
  #ifdef SHADOW
    uniform mat4 uShadowM; varying vec4 vS;
  #endif
  void main() {
    float aMat = floor(color.a * 255.0 + 0.5);
    // Ba bit cao: độ bay của vải (kit.ts, Kit.sway).
    float flow = floor(aMat / 32.0) / 7.0;
    aMat -= 224.0 * flow;
    vC = color.rgb * color.rgb;
    vT = uv;
    vM = aMat;
    vN = mat3(modelMatrix) * normal;
    vec4 w = modelMatrix * vec4(position, 1.0);
    // Lá và cỏ đung đưa trong gió.
    if (aMat > 8.5 && aMat < 9.5) w.xz += 0.012 * clamp(w.y, 0.0, 4.0) * vec2(sin(uTime * 1.1 + w.x * 0.7 + w.z * 0.3), cos(uTime * 0.9 + w.z * 0.8));
    // Vạt áo, ống tay, dải thắt lưng bay theo gió: lệch xuôi gió một chút và phất phơ (đứng yên khi giảm chuyển động).
    if (flow > 0.0) {
      float s = sin(uTime * 1.3 + dot(w.xz, vec2(0.6, 0.4)));
      w.xz += flow * (0.045 * vec2(0.85, 0.5) * (0.55 + 0.45 * s) + 0.013 * vec2(sin(uTime * 3.7 + w.y * 9.0 + w.x * 2.0), cos(uTime * 3.1 + w.y * 7.0 + w.z * 2.0)));
      w.y += flow * 0.012 * s;
    }
    #ifdef MIRROR
      w.x += 0.05 * sin(w.y * 5.0 + uTime * 1.7) * clamp(-w.y, 0.0, 1.0);
      vN.y = -vN.y;
    #endif
    #ifdef SHADOW
      vS = uShadowM * vec4(w.xyz + normalize(vN) * 0.03, 1.0);
    #endif
    vW = w.xyz;
    gl_Position = projectionMatrix * viewMatrix * w;
  }`;

/** Trả về (độ cao để tạo gồ ghề, hệ số sáng tối của màu). Vân nhỏ hơn một điểm ảnh thì tắt dần, khỏi lấm tấm. */
const GRAIN = /* glsl */ `
  float h21(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
  float n2(vec2 p) {
    vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
    return mix(mix(h21(i), h21(i + vec2(1, 0)), f.x), mix(h21(i + vec2(0, 1)), h21(i + vec2(1, 1)), f.x), f.y);
  }
  float f2(vec2 p) { return 0.55 * n2(p) + 0.3 * n2(p * 2.1 + 3.0) + 0.15 * n2(p * 4.3 + 7.0); }
  float fine(float px, float size) { return 1.0 - smoothstep(0.25, 0.8, px / size); }
  vec2 grain(float m, vec2 t, float px) {
    if (m < 0.5) return vec2(0.0, 1.0);
    if (m < 1.5) { // vải: sợi dệt và nếp mềm
      float weave = sin(t.x * 900.0) * sin(t.y * 900.0) * fine(px, 0.0035);
      float soft = f2(t * vec2(16.0, 5.0));
      return vec2(0.0004 * weave + 0.010 * soft, 0.84 + 0.3 * soft + 0.05 * weave);
    }
    if (m < 2.5) { // gỗ: thớ dọc
      float g = f2(vec2(t.x * 60.0 + 3.0 * n2(t * 2.0), t.y * 3.0));
      float k = fine(px, 0.03);
      return vec2(0.004 * g * k, mix(1.0, 0.66 + 0.6 * smoothstep(0.35, 0.65, g), 0.3 + 0.7 * k));
    }
    if (m < 3.5) { // tre: mắt tre và sọc
      float node = smoothstep(0.02, 0.0, abs(fract(t.y / 0.42) - 0.5) * 0.42) * fine(px, 0.04);
      return vec2(0.004 * node, (1.0 - 0.35 * node) * (0.88 + 0.24 * n2(vec2(t.x * 120.0, t.y * 4.0))));
    }
    if (m < 4.5) { // rơm rạ: từng lớp phủ lên nhau
      float row = fract(-t.y / 0.34 + 0.25 * n2(vec2(t.x * 3.0, 1.0)));
      float straw = n2(vec2(t.x * 70.0, t.y * 5.0));
      return vec2((0.02 * row + 0.012 * straw) * fine(px, 0.05), (0.62 + 0.42 * row) * (0.72 + 0.5 * mix(0.5, straw, fine(px, 0.04))));
    }
    if (m < 5.5) { // ngói âm dương
      float c = abs(fract(t.x / 0.24) - 0.5) * 2.0;
      float r = fract(t.y / 0.3);
      float f = fine(px, 0.2);
      float bow = sqrt(max(0.0, 1.0 - c * c));
      return vec2((0.05 * bow + 0.02 * (1.0 - r)) * f, mix(0.8, (0.72 + 0.36 * h21(floor(vec2(t.x / 0.24, t.y / 0.3)))) * (0.5 + 0.55 * bow) * (0.8 + 0.3 * (1.0 - r)), f));
    }
    if (m < 6.5) { // gạch
      vec2 q = t / vec2(0.42, 0.15);
      q.x += 0.5 * mod(floor(q.y), 2.0);
      vec2 e = abs(fract(q) - 0.5);
      float joint = max(smoothstep(0.455, 0.49, e.x), smoothstep(0.40, 0.47, e.y));
      float f = fine(px, 0.12);
      return vec2((-0.012 * joint + 0.006 * f2(t * 30.0)) * f, (0.85 + 0.3 * f2(t * 1.3)) * mix(0.95, (0.74 + 0.4 * h21(floor(q))) * (1.0 - 0.45 * joint) * (0.85 + 0.3 * f2(t * 18.0)), f));
    }
    if (m < 7.5) { float g = f2(t * 9.0); return vec2((0.012 * g + 0.004 * f2(t * 45.0)) * fine(px, 0.06), 0.72 + 0.5 * g); } // đá, đất
    if (m < 8.5) { float g = f2(t * vec2(5.0, 3.0)); return vec2(0.006 * g * fine(px, 0.1), 0.76 + 0.42 * g); } // vách trát
    if (m < 9.5) return vec2(0.0, 0.85 + 0.3 * clamp(t.y, 0.0, 1.0)); // lá
    if (m < 10.5) { // buồm cói
      float w = sin(t.x * 160.0) * sin(t.y * 160.0) * fine(px, 0.02);
      float seam = smoothstep(0.02, 0.0, abs(fract(t.x / 0.9) - 0.5) * 0.9);
      return vec2(0.0015 * w - 0.006 * seam, (0.86 + 0.26 * f2(t * 2.5)) * (1.0 - 0.3 * seam) + 0.05 * w);
    }
    if (m < 11.5) return vec2(0.0, 0.85 + 0.3 * f2(t * 6.0)); // đồng, vàng
    if (m < 12.5) { float g = mix(0.5, n2(vec2(t.x * 130.0, t.y * 16.0)), fine(px, 0.012)); return vec2(0.002 * g, 0.8 + 0.4 * g); } // lông, tóc
    if (m < 13.5) { // nón lá: vòng nan và lá xếp
      float ring = smoothstep(0.005, 0.0, abs(fract(t.y / 0.024) - 0.5) * 0.024) * fine(px, 0.012);
      return vec2(0.001 * ring, (1.0 - 0.22 * ring) * (0.86 + 0.25 * n2(vec2(t.x * 45.0, t.y * 3.0))));
    }
    return vec2(0.0, 0.9 + 0.2 * f2(t * vec2(3.0, 1.0))); // sơn son
  }`;

const FRAG = /* glsl */ `
  uniform vec3 uHor, uZen, uGlow, uSun, uSunCol, uMoon, uMoonCol, uLamp, uLampCol; uniform float uAmb, uFog, uRim, uOn, uTime, uPaint;
  varying vec3 vC, vN, vW; varying vec2 vT; flat varying float vM;
  vec3 lin(vec3 c) { return c * c; }
  ${GRAIN}
  #ifdef SHADOW
    uniform highp sampler2DShadow uShadow; uniform float uShadowOn; varying vec4 vS;
    float shade() {
      vec3 p = vS.xyz / vS.w;
      if (uShadowOn < 0.5 || any(lessThan(p, vec3(0.0))) || any(greaterThan(p, vec3(1.0)))) return 1.0;
      float s = 0.0;
      for (int x = -1; x <= 1; x++) for (int y = -1; y <= 1; y++) s += textureLod(uShadow, vec3(p.xy + vec2(x, y) * 0.0005, p.z - 0.0012), 0.0);
      return s / 9.0;
    }
  #endif
  void main() {
    vec3 V = normalize(vW - cameraPosition);
    #ifdef GLOW
      vec3 o = mix(sqrt(vC) * 0.16, sqrt(vC) * 1.6, uOn);
    #else
      vec3 N = normalize(vN);
      vec2 g = grain(vM, vT, max(length(dFdx(vT)), length(dFdy(vT))));
      if (dot(N, V) > 0.0 && (vM < 8.5 || vM > 9.5)) N = -N;
      #ifndef MIRROR
        // Gồ ghề: độ dốc của vân trên màn hình làm nghiêng pháp tuyến.
        vec3 sx = dFdx(vW), sy = dFdy(vW);
        vec3 r1 = cross(sy, N), r2 = cross(N, sx);
        float det = dot(sx, r1);
        vec3 B = abs(det) * N - sign(det) * (dFdx(g.x) * r1 + dFdy(g.x) * r2);
        if (dot(B, B) > 1e-20) N = normalize(B);
      #endif
      float sh = 1.0;
      #ifdef SHADOW
        sh = shade();
      #endif
      // Lá và buồm mỏng để ánh sáng lọt qua.
      float thin = vM > 8.5 && vM < 10.5 ? 0.35 : 0.0;
      // Da và vải ôm sáng qua khỏi đường ranh sáng tối (ánh sáng tán xạ dưới bề mặt); ở da phần ấy ngả đỏ ấm.
      bool skin = vM < 0.5, cloth = vM > 0.5 && vM < 1.5, fur = vM > 11.5 && vM < 12.5;
      float wrap = skin ? 0.55 : cloth ? 0.3 : fur ? 0.25 : 0.0;
      vec3 scat = skin ? vec3(1.0, 0.48, 0.32) : vec3(0.85);
      vec3 c = lin(mix(uHor * 0.75, mix(uHor, uZen, 0.35), N.y * 0.5 + 0.5)) * uAmb * (0.6 + 0.4 * smoothstep(-0.9, 0.6, N.y));
      #define LIT(nl) (max(nl, thin) + scat * (max((nl + wrap) / (1.0 + wrap), 0.0) - max(nl, 0.0)))
      c += (uSunCol * LIT(dot(N, uSun)) + uMoonCol * LIT(dot(N, uMoon))) * sh;
      vec3 L = uLamp - vW;
      float d2 = dot(L, L);
      vec3 Ln = L / sqrt(d2);
      float fall = 3.4 / (0.8 + d2);
      c += uLampCol * (0.2 + 0.8 * LIT(dot(N, Ln))) * fall;
      // Ánh mịn của vải, lông, tóc ở mép nhìn xiên (kiểu nhung).
      float edge = 1.0 - abs(dot(N, V));
      float e4 = edge * edge * edge * edge;
      if (cloth || fur) c += e4 * (cloth ? 0.9 : 0.55) * (lin(uHor) * uAmb * 0.8 + uMoonCol * 0.4 + uLampCol * fall * 0.35);
      c *= vC * g.y;
      // Viền sáng ngược: trăng hoặc đèn phía sau tách người khỏi nền tối như ánh đèn phim.
      float actor = skin || cloth || fur || vM > 12.5 && vM < 13.5 ? 1.0 : 0.35;
      c += actor * e4 * (uMoonCol * (0.12 + 0.9 * pow(max(dot(V, uMoon), 0.0), 2.0)) * 0.55 + uLampCol * fall * (0.1 + 0.5 * max(dot(V, Ln), 0.0))) * (0.4 + 0.6 * sqrt(vC));
      // Mặt bóng: sơn son, đồng, ngói, da, tóc.
      bool metal = vM > 10.5 && vM < 11.5;
      float gloss = metal ? 0.9 : vM > 13.5 ? 0.4 : vM > 4.5 && vM < 5.5 ? 0.12 : vM < 0.5 ? 0.08 : vM > 11.5 && vM < 12.5 ? 0.10 : 0.015;
      vec3 R = reflect(V, N);
      c += gloss * (uSunCol * sh * pow(max(dot(R, uSun), 0.0), 36.0) + uLampCol * fall * pow(max(dot(R, Ln), 0.0), 22.0)) * (metal ? vC * 3.0 : vec3(1.0));
      c += lin(uGlow) * uRim * (0.25 + pow(max(dot(V, uSun), 0.0), 3.0)) * pow(1.0 - abs(dot(N, V)), 3.0);
      if (uPaint > 0.0) {
        // Kiểu tranh vẽ tay: sáng và tối thành mảng, ranh giới run theo vệt cọ (nhiễu theo vị trí, không theo màn hình,
        // nên không chạy khi máy quay trôi); phần tối mang màu trời lạnh, phần sáng mang màu đèn ấm; vân vật liệu dịu đi.
        float brush = f2(vW.xz * 1.6 + vec2(vW.y * 0.9, -vW.y * 0.6));
        float stroke = n2(vec2(dot(vW.xz, vec2(0.8, 0.6)) * 5.0 + vW.y * 2.0, vW.y * 13.0 - vW.x * 3.0));
        float bias = (brush - 0.5) * 0.4;
        #define BAND(nl) smoothstep(-0.06, 0.1, (nl) + bias)
        vec3 albedo = vC * mix(1.0, g.y, 0.45);
        vec3 cool = lin(mix(uHor, uZen, 0.6)) * uAmb * (0.82 + 0.18 * N.y);
        cool *= mix(vec3(1.0), vec3(0.62, 0.68, 1.05), 0.45);
        vec3 key = (uSunCol * BAND(dot(N, uSun)) + uMoonCol * BAND(dot(N, uMoon))) * sh;
        key += uLampCol * fall * (0.25 + 0.95 * BAND(dot(N, Ln)));
        vec3 cp = albedo * (cool + key * vec3(1.06, 1.0, 0.9));
        cp += actor * smoothstep(0.5, 0.72, edge + 0.15 * (brush - 0.5)) * (uMoonCol * 0.7 * (0.3 + max(dot(V, uMoon), 0.0)) + uLampCol * fall * 0.45 + lin(uGlow) * uRim * 0.35) * (0.5 + 0.5 * sqrt(vC));
        cp *= 0.9 + 0.2 * stroke;
        c = mix(c, cp, uPaint);
      }
      vec3 o = sqrt(max(c, 0.0) / (1.0 + 0.35 * c));
      o = mix(vec3(dot(o, vec3(0.299, 0.587, 0.114))), o, 1.0 + 0.22 * uPaint);
    #endif
    o = mix(o, uHor, 1.0 - exp(-length(vW - cameraPosition) * uFog));
    #ifdef MIRROR
      gl_FragColor = vec4(o * 0.8, min(1.0, 0.5 * exp(0.10 * vW.y)));
    #else
      gl_FragColor = vec4(o, 1.0);
    #endif
  }`;

/** mirror: bóng soi trên mặt nước; glow: khối tự sáng (cửa sổ, lửa). */
export const propMaterial = (l: PropLight, mirror: boolean, glow: boolean) =>
  new THREE.ShaderMaterial({
    transparent: true,
    side: THREE.DoubleSide,
    defines: { ...(mirror ? { MIRROR: 1 } : {}), ...(glow ? { GLOW: 1 } : {}), ...(!mirror && !glow ? { SHADOW: 1 } : {}) },
    uniforms: l as unknown as Record<string, THREE.IUniform>,
    vertexShader: VERT,
    fragmentShader: FRAG,
  });

/** Bóng mờ dưới chân. */
export const blobMaterial = () =>
  new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -2,
    vertexShader: /* glsl */ `varying vec2 vU; void main() { vU = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
    fragmentShader: /* glsl */ `varying vec2 vU; void main() { gl_FragColor = vec4(vec3(0.0), 0.55 * pow(max(0.0, 1.0 - length(vU)), 1.4)); }`,
  });
