// Hậu kỳ của «Chuyện trời Việt»: cảnh vẽ vào một ảnh số thực (sáng vượt 1 vẫn giữ), rồi qua một lượt như máy quay phim:
// quầng sáng mềm quanh sao sáng, đèn, Mặt Trời, Mặt Trăng (chuỗi thu nhỏ rồi phóng lại, không ngưỡng, kiểu «bloom» vật lý),
// vai sáng mềm thay cho chỗ cháy trắng, lệch màu rất nhẹ ở mép khung, tối góc và hạt phim. Mọi phép đổi đều nhẹ: vùng tối và
// vùng trung tính giữ nguyên màu cũ, nên vị trí và màu của sao không đổi. Không cấp phát gì trong lúc vẽ.

import * as THREE from 'three';

const LEVELS = 5;
const VERT = /* glsl */ `varying vec2 vU; void main() { vU = position.xy * 0.5 + 0.5; gl_Position = vec4(position.xy, 0.0, 1.0); }`;

/** Thu nhỏ một nửa bằng 13 điểm lấy mẫu (Jimenez 2014): mềm, không nhấp nháy theo điểm ảnh. */
const DOWN = /* glsl */ `
  uniform sampler2D tSrc; uniform vec2 uTexel; varying vec2 vU;
  vec3 at(float x, float y) { return texture2D(tSrc, vU + vec2(x, y) * uTexel).rgb; }
  void main() {
    vec3 c = at(0.0, 0.0) * 0.125;
    c += (at(-1.0, -1.0) + at(1.0, -1.0) + at(-1.0, 1.0) + at(1.0, 1.0)) * 0.125;
    c += (at(-2.0, -2.0) + at(2.0, -2.0) + at(-2.0, 2.0) + at(2.0, 2.0)) * 0.03125;
    c += (at(0.0, -2.0) + at(-2.0, 0.0) + at(2.0, 0.0) + at(0.0, 2.0)) * 0.0625;
    // Một điểm ảnh hỏng (NaN) của lớp nào đó không được loang thành mảng sáng.
    if (any(isnan(c)) || any(isinf(c))) c = vec3(0.0);
    gl_FragColor = vec4(clamp(c, 0.0, 64.0), 1.0);
  }`;

/** Phóng to bằng lọc lều 9 điểm, cộng dồn vào tầng lớn hơn. */
const UP = /* glsl */ `
  uniform sampler2D tSrc; uniform vec2 uTexel; uniform float uK; varying vec2 vU;
  vec3 at(float x, float y) { return texture2D(tSrc, vU + vec2(x, y) * uTexel).rgb; }
  void main() {
    vec3 c = at(0.0, 0.0) * 4.0 + (at(-1.0, 0.0) + at(1.0, 0.0) + at(0.0, -1.0) + at(0.0, 1.0)) * 2.0;
    c += at(-1.0, -1.0) + at(1.0, -1.0) + at(-1.0, 1.0) + at(1.0, 1.0);
    gl_FragColor = vec4(c / 16.0 * uK, 1.0);
  }`;

const FINAL = /* glsl */ `
  uniform sampler2D tScene, tBloom, tDepth; uniform vec2 uTexel; uniform float uBloom, uGrain, uVignette, uFringe, uSeed, uAspect;
  uniform float uInk, uLine, uNear, uFar; uniform vec3 uInkCol; varying vec2 vU;
  float hash(vec2 p) { vec3 q = fract(vec3(p.xyx) * 0.1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
  float vn(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y); }
  /** Khoảng cách (m) từ chiều sâu; trời, đất và mặt nước không ghi chiều sâu nên ở rất xa. */
  float dist(vec2 u) { float d = texture2D(tDepth, u).r; return uNear * uFar / (uFar - d * (uFar - uNear)); }
  /** Nét mực theo một trục: chỉ ở phía gần của một bờ (vật đứng trước nền), bỏ qua vật mảnh hơn nét (lá lúa, ngọn cỏ). */
  float rim(float c, float a, float b) {
    float ea = (a - c) / c, eb = (b - c) / c;
    return smoothstep(0.08, 0.25, max(ea, eb)) * (1.0 - smoothstep(0.08, 0.25, min(ea, eb)));
  }
  void main() {
    vec2 o = vU - 0.5;
    float r2 = dot(o * vec2(uAspect, 1.0), o * vec2(uAspect, 1.0));
    // Lệch màu của ống kính: chỉ ở mép khung, tối đa chừng một điểm ảnh.
    vec2 f = o * r2 * uFringe * 2.0 * uTexel;
    vec3 c = vec3(texture2D(tScene, vU + f).r, texture2D(tScene, vU).g, texture2D(tScene, vU - f).b);
    if (any(isnan(c)) || any(isinf(c))) c = vec3(0.0);
    c = max(c, 0.0);
    // Chuỗi phóng lại cộng năm tầng (trọng số 1 + 0,85 + 0,85² ...): chia lại để vùng phẳng không sáng lên.
    c = mix(c, texture2D(tBloom, vU).rgb / 3.71, uBloom);
    // Vai mềm: dưới 0,72 giữ nguyên, trên đó nén dần về 1 thay vì cháy trắng; phần quá sáng ngả dần về trắng như phim.
    vec3 hi = max(c - 0.72, 0.0);
    c = min(c, 0.72) + 0.28 * (1.0 - exp(-hi / 0.28));
    float peak = max(max(hi.r, hi.g), hi.b);
    c = mix(c, vec3(max(max(c.r, c.g), c.b)), 0.35 * (1.0 - exp(-peak * 0.6)));
    if (uInk > 0.0) {
      // Kiểu tranh vẽ tay: nét mực mỏng quanh người, nhà, cây ở gần (nhạt dần tới 45 m), rồi thớ giấy rất nhẹ.
      vec2 s = uTexel * uLine;
      float z = dist(vU);
      float e = max(rim(z, dist(vU - vec2(s.x, 0.0)), dist(vU + vec2(s.x, 0.0))), rim(z, dist(vU - vec2(0.0, s.y)), dist(vU + vec2(0.0, s.y))));
      e *= 1.0 - smoothstep(14.0, 45.0, z);
      c = mix(c, c * 0.3 + uInkCol, e * uInk * 0.8);
      vec2 px = gl_FragCoord.xy / max(uLine, 1.0);
      float paper = vn(px * 0.35) * 0.6 + vn(px * 1.3) * 0.4;
      c *= 1.0 + uInk * 0.07 * (paper - 0.5);
    }
    c *= 1.0 - uVignette * smoothstep(0.18, 0.95, r2);
    float l = dot(c, vec3(0.299, 0.587, 0.114));
    // Hạt phim rõ nhất ở vùng trung tính, gần như không có ở vùng đen và vùng sáng.
    float g = hash(gl_FragCoord.xy + uSeed) + hash(gl_FragCoord.xy * 1.37 - uSeed) - 1.0;
    c += g * uGrain * (0.25 + 3.0 * l * (1.0 - l));
    c += (hash(gl_FragCoord.xy * 0.71 + 17.0) - 0.5) / 255.0;
    gl_FragColor = vec4(c, 1.0);
  }`;

const pass = (fragmentShader: string, uniforms: Record<string, THREE.IUniform>, blending: THREE.Blending = THREE.NoBlending): THREE.ShaderMaterial =>
  new THREE.ShaderMaterial({ vertexShader: VERT, fragmentShader, uniforms, blending, depthTest: false, depthWrite: false, transparent: blending !== THREE.NoBlending });

/**
 * Vật liệu có sẵn của three.js (thước, cây biểu, nét chòm sao) tự chuyển sang sRGB chỉ khi vẽ thẳng ra màn hình; vẽ vào ảnh
 * trung gian thì phải chuyển giúp, để chúng giữ đúng màu như mọi vật liệu riêng của sân khấu.
 */
export function srgbOut<T extends THREE.Material>(m: T): T {
  m.onBeforeCompile = (s) => {
    s.fragmentShader = s.fragmentShader.replace('#include <colorspace_fragment>', '#include <colorspace_fragment>\n  gl_FragColor = sRGBTransferOETF(gl_FragColor);');
  };
  m.customProgramCacheKey = () => 'story-srgb';
  return m;
}

export class Post {
  readonly target: THREE.WebGLRenderTarget;
  private readonly mips: THREE.WebGLRenderTarget[] = [];
  private readonly quad: THREE.Mesh;
  private readonly cam = new THREE.Camera();
  private readonly down = pass(DOWN, { tSrc: { value: null }, uTexel: { value: new THREE.Vector2() } });
  private readonly up = pass(UP, { tSrc: { value: null }, uTexel: { value: new THREE.Vector2() }, uK: { value: 1 } }, THREE.AdditiveBlending);
  readonly final = pass(FINAL, {
    tScene: { value: null },
    tBloom: { value: null },
    uTexel: { value: new THREE.Vector2() },
    uBloom: { value: 0.07 },
    uGrain: { value: 0.014 },
    uVignette: { value: 0.32 },
    uFringe: { value: 1.6 },
    uSeed: { value: 0 },
    uAspect: { value: 1 },
    tDepth: { value: null },
    uInk: { value: 0 },
    uLine: { value: 1 },
    uNear: { value: 0.05 },
    uFar: { value: 4000 },
    uInkCol: { value: new THREE.Vector3(0.012, 0.012, 0.03) },
  });
  private w = 0;
  private h = 0;

  constructor(private readonly renderer: THREE.WebGLRenderer) {
    // Card không ghi được ảnh số thực (rất hiếm với WebGL 2): dùng ảnh 8 bit, quầng sáng yếu hơn nhưng vẫn đúng màu.
    const ext = renderer.extensions;
    const type = ext.has('EXT_color_buffer_float') || ext.has('EXT_color_buffer_half_float') ? THREE.HalfFloatType : THREE.UnsignedByteType;
    const opt = { type, depthBuffer: false, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, generateMipmaps: false } as const;
    // Ảnh chiều sâu đi kèm: nét mực của kiểu tranh vẽ tay đọc nó.
    this.target = new THREE.WebGLRenderTarget(1, 1, { ...opt, depthBuffer: true, samples: 4, depthTexture: new THREE.DepthTexture(1, 1) });
    for (let i = 0; i < LEVELS; i++) this.mips.push(new THREE.WebGLRenderTarget(1, 1, opt));
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3));
    this.quad = new THREE.Mesh(g, this.final);
    this.quad.frustumCulled = false;
    this.final.uniforms.tScene.value = this.target.texture;
    this.final.uniforms.tBloom.value = this.mips[0].texture;
    this.final.uniforms.tDepth.value = this.target.depthTexture;
  }

  /** Kích thước tính bằng điểm ảnh thật của màn hình. */
  setSize(w: number, h: number): void {
    w = Math.max(1, Math.round(w));
    h = Math.max(1, Math.round(h));
    if (w === this.w && h === this.h) return;
    [this.w, this.h] = [w, h];
    this.target.setSize(w, h);
    for (let i = 0; i < LEVELS; i++) this.mips[i].setSize(Math.max(1, w >> (i + 1)), Math.max(1, h >> (i + 1)));
    (this.final.uniforms.uTexel.value as THREE.Vector2).set(1 / w, 1 / h);
    this.final.uniforms.uAspect.value = w / h;
  }

  private blit(m: THREE.ShaderMaterial, to: THREE.WebGLRenderTarget | null): void {
    this.quad.material = m;
    this.renderer.setRenderTarget(to);
    this.renderer.render(this.quad, this.cam);
  }

  /** Vẽ cảnh rồi xuất ra màn hình. seed đổi theo thời gian để hạt phim chuyển động (đứng yên khi không có chuyển động). */
  render(scene: THREE.Scene, camera: THREE.Camera, seed: number): void {
    const r = this.renderer;
    const keep = r.autoClear;
    r.setRenderTarget(this.target);
    r.render(scene, camera);
    r.autoClear = false;
    let src: THREE.Texture = this.target.texture;
    let [sw, sh] = [this.w, this.h];
    const du = this.down.uniforms;
    for (const m of this.mips) {
      du.tSrc.value = src;
      (du.uTexel.value as THREE.Vector2).set(1 / sw, 1 / sh);
      r.setRenderTarget(m);
      r.clear(true, false, false);
      this.blit(this.down, m);
      src = m.texture;
      [sw, sh] = [m.width, m.height];
    }
    const uu = this.up.uniforms;
    for (let i = LEVELS - 1; i > 0; i--) {
      const s = this.mips[i];
      uu.tSrc.value = s.texture;
      (uu.uTexel.value as THREE.Vector2).set(1 / s.width, 1 / s.height);
      uu.uK.value = 0.85;
      this.blit(this.up, this.mips[i - 1]);
    }
    r.autoClear = keep;
    this.final.uniforms.uSeed.value = seed;
    this.blit(this.final, null);
  }

  dispose(): void {
    this.target.dispose();
    for (const m of this.mips) m.dispose();
    this.quad.geometry.dispose();
    this.down.dispose();
    this.up.dispose();
    this.final.dispose();
  }
}
