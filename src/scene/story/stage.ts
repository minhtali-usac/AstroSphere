// Sân khấu 3D của «Chuyện trời Việt»: một bầu trời duy nhất cho cả mười hai chặng. Máy ảnh đứng ở mắt người xem, có thể
// phóng vào tận đĩa Mặt Trời, hạ xuống cây biểu, hoặc lùi hẳn ra ngoài để nhìn cả vòm trời; mọi thứ là cùng một cảnh, nên
// không có hình nào vẽ sẵn: sao, Mặt Trời, Mặt Trăng, bóng nắng và bóng Trái Đất đều đặt theo số vừa tính (src/story).
//
// Hai mức vẽ: draw() khi cảnh đổi (đặt lại sao, ánh sáng, nhãn), tick() cho chuyển động nền giữa hai lần đổi (nước, gió,
// người, máy quay trôi nhẹ) mà không tính lại bầu trời. Đất, người, nhà, thuyền và vân đĩa Mặt Trăng là minh hoạ.

import * as THREE from 'three';
import { LineMaterial } from 'three/addons/lines/LineMaterial.js';
import { LineSegments2 } from 'three/addons/lines/LineSegments2.js';
import { LineSegmentsGeometry } from 'three/addons/lines/LineSegmentsGeometry.js';
import { bvToRgb, catalogArrays, catalogIndexByHip } from '../../data/catalog';
import { BODY_IDS, type BodyId, type BodyState } from '../../history/bodies';
import { limitingMagnitude, type Moment, type StarSet } from '../../history/model';
import { GROUPS, type ArtId, type GroupId } from '../../story/asterisms';
import { coveredFraction } from '../../story/ephem';
import { centroidOf, groupStars } from '../../story/sky';
import { COLORS } from '../colors';
import { horVec } from '../frames';
import { cssColor, pointSet, put, touch, type PointSet } from '../history/parts';
import { sizeForMagnitude } from '../starMaterial';
import { buildLandscape, type LandKind } from './landscape';
import { rng, type KitMaterials } from './kit';
import { blobMaterial, propLight, propMaterial } from './propShader';
import { Post, srgbOut } from './post';
import milkyUrl from '../../assets/story/milkyway.webp';
import moonUrl from '../../assets/story/moon.webp';
import faintUrl from '../../assets/story/stars.bin?url';
import { artMesh, artVec, SKY_ART } from './skyArt';
import { buildSet, type SetState, type StageSet } from './sets';
import { birdMaterial, cloudMaterial, faintStarMaterial, fireflyMaterial, glowMaterial, groundMaterial, lampMaterial, landMaterial, mistMaterial, moonMaterial, skyMaterial, starfieldMaterial, sunMaterial } from './shaders';

const R = 400;
const DEG = Math.PI / 180;
/** Cây biểu 8 thước cao 2 đơn vị (≈ 2 m), vừa tầm một người đứng. */
const GNOMON = 2;
const TAC = GNOMON / 80;
const MAX_LABELS = 26;
/** Phần trên màn hình (px) bị thanh nút che. */
const TOP = 60;

/** Nguyệt thực: tâm bóng Trái Đất so với tâm Mặt Trăng (độ; phải, lên, theo mắt người nhìn) và các bán kính. */
export interface UmbraState {
  right: number;
  up: number;
  umbraR: number;
  penumbraR: number;
  covered: number;
}

export interface StageLabel {
  text: string;
  alt: number;
  az: number;
  cls?: 'dir' | 'soft';
  /** Chỗ đặt chữ cạnh đồ hình, độ từ tâm ảnh (xem skyArt.ts), thay cho alt và az. */
  spot?: readonly [number, number];
}

export interface StageFrame {
  m: Moment;
  lat: number;
  /** Hướng nhìn (độ), góc nhìn (độ), khoảng lùi của máy ảnh và độ cao điểm nhìn. */
  az: number;
  alt: number;
  fov: number;
  dist: number;
  ty: number;
  /** Chỗ đứng của máy quay trên mặt đất (m, Đông và Nam tính từ chỗ người xem). */
  px: number;
  pz: number;
  hour: number;
  stars: StarSet;
  bodies: readonly BodyState[];
  sunR: number;
  moonR: number;
  umbra: UmbraState | null;
  land: LandKind;
  /** Nhóm sao được khoanh và nhóm được vẽ đường nối. */
  show: readonly GroupId[];
  draw: readonly GroupId[];
  /** Đồ hình trải lên trời. */
  art: readonly ArtId[];
  labels: readonly StageLabel[];
  /** 0..1: bỏ ánh sáng ban ngày để thấy sao quanh Mặt Trời. */
  xray: number;
  equator: boolean;
  ecliptic: boolean;
  /** Vĩ độ của nơi so sánh: vẽ ranh giới các sao không bao giờ mọc ở đó. */
  limitLat: number | null;
  gnomon: boolean;
  /** Nhìn Mặt Trời qua kính lọc khi phóng gần. */
  filter: boolean;
  /** Nhìn xuyên mặt đất. */
  through: boolean;
  /** Vết sao quanh cực, từ giờ sao này (độ) tới hiện tại. */
  trailFrom: number | null;
  /** Cung đo độ cao của một hướng. */
  arc: { alt: number; az: number; text: string } | null;
  /** Nhóm sao luôn hiện dù trời còn sáng. */
  pin: GroupId | null;
  bodyLabels: Partial<Record<BodyId, string>>;
}

export interface StagePick {
  star?: number;
  body?: BodyId;
}

/** Cực Bắc thiên hà và tâm Ngân Hà (xích kinh, xích vĩ J2000, độ). */
const unit = (ra: number, dec: number): THREE.Vector3 => new THREE.Vector3(Math.cos(dec * DEG) * Math.cos(ra * DEG), Math.cos(dec * DEG) * Math.sin(ra * DEG), Math.sin(dec * DEG));
const GAL_N = unit(192.85948, 27.12825);
const GAL_C = unit(266.40499, -28.93617);
const GAL_Q = GAL_N.clone().cross(GAL_C);

const raw = (name: string): THREE.Vector3 => {
  const c = cssColor(name, '#888888').convertLinearToSRGB();
  return new THREE.Vector3(c.r, c.g, c.b);
};
const rawHex = (hex: string): THREE.Color => new THREE.Color(hex).convertLinearToSRGB();
const vec = (u: THREE.IUniform): THREE.Vector3 => u.value as THREE.Vector3;
const mix3 = (out: THREE.Vector3, a: THREE.Vector3, b: THREE.Vector3, t: number): THREE.Vector3 => out.copy(a).lerp(b, Math.min(1, Math.max(0, t)));
const smooth = (a: number, b: number, x: number): number => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};
/** Độ hiện của một thứ sáng cỡ cấp `mag` khi trời còn sáng tới cấp `limit`. */
const fadeOf = (limit: number, mag: number): number => Math.min(1, Math.max(0, (limit + 0.4 - mag) / 1.2));

/** Nhiều đoạn thẳng rời, dày tính bằng pixel, ghi tại chỗ. */
class Segments {
  readonly line: LineSegments2;
  readonly material: LineMaterial;
  private readonly buf: THREE.InstancedInterleavedBuffer;
  private readonly geom = new LineSegmentsGeometry();
  private readonly tint: THREE.InstancedInterleavedBuffer | null;
  private n = 0;

  constructor(private readonly max: number, color: string, width: number, opacity: number, tinted = false) {
    this.buf = new THREE.InstancedInterleavedBuffer(new Float32Array(max * 6), 6, 1);
    this.buf.setUsage(THREE.DynamicDrawUsage);
    this.geom.setAttribute('instanceStart', new THREE.InterleavedBufferAttribute(this.buf, 3, 0));
    this.geom.setAttribute('instanceEnd', new THREE.InterleavedBufferAttribute(this.buf, 3, 3));
    this.tint = tinted ? new THREE.InstancedInterleavedBuffer(new Float32Array(max * 6), 6, 1) : null;
    if (this.tint) {
      this.tint.setUsage(THREE.DynamicDrawUsage);
      this.geom.setAttribute('instanceColorStart', new THREE.InterleavedBufferAttribute(this.tint, 3, 0));
      this.geom.setAttribute('instanceColorEnd', new THREE.InterleavedBufferAttribute(this.tint, 3, 3));
    }
    this.geom.instanceCount = 0;
    // Vết sao lấy màu sáng nhất (Max) thay vì cộng dồn: chỗ nối hai đoạn không nổi thành hạt.
    const blend = tinted ? { vertexColors: true, blending: THREE.CustomBlending, blendEquation: THREE.MaxEquation, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor } as const : {};
    this.material = srgbOut(new LineMaterial({ ...blend, color: new THREE.Color(color).getHex(), linewidth: width, transparent: true, opacity, depthTest: false, depthWrite: false }));
    this.line = new LineSegments2(this.geom, this.material);
    this.line.frustumCulled = false;
  }

  clear(): void {
    this.n = 0;
  }

  /** Thêm đoạn từ điểm i của mảng xyz `a` tới điểm j của mảng `b`. */
  add(a: ArrayLike<number>, i: number, b: ArrayLike<number>, j: number): void {
    if (this.n >= this.max) return;
    const o = this.n++ * 6;
    const out = this.buf.array as Float32Array;
    for (let k = 0; k < 3; k++) {
      out[o + k] = a[3 * i + k];
      out[o + 3 + k] = b[3 * j + k];
    }
  }

  /** Màu của đoạn vừa thêm: màu sao `c` (từ vị trí i), sáng `from` ở đầu và `to` ở cuối. */
  shade(c: ArrayLike<number>, i: number, from: number, to: number): void {
    if (!this.tint || !this.n) return;
    const o = (this.n - 1) * 6;
    const out = this.tint.array as Float32Array;
    for (let k = 0; k < 3; k++) {
      out[o + k] = c[i + k] * from;
      out[o + 3 + k] = c[i + k] * to;
    }
  }

  flush(): void {
    this.geom.instanceCount = this.n;
    this.line.visible = this.n > 0;
    if (this.n) this.buf.needsUpdate = true;
    if (this.n && this.tint) this.tint.needsUpdate = true;
  }

  dispose(): void {
    this.geom.dispose();
    this.material.dispose();
  }
}

/**
 * Chữ đặt trên một điểm của cảnh. Mỗi khung hình chỉ ghi vào DOM khi chữ thật sự dời đi từ 1/4 điểm ảnh trở lên, hoặc khi nó hiện
 * hay ẩn, nên máy quay trôi nhẹ không kéo theo hàng chục lần ghi.
 */
class Label {
  readonly el = document.createElement('div');
  readonly at = new THREE.Vector3();
  /** Điểm neo của chữ so với khung của nó (0..1; ngoài khoảng là đẩy ra xa). */
  cx = 0.5;
  cy = 0.5;
  visible = false;
  private shown = true;
  private x = NaN;
  private y = NaN;
  private ax = NaN;

  constructor(cls: string, text = '') {
    this.el.className = cls;
    this.el.textContent = text;
    this.el.style.position = 'absolute';
  }

  /** p: điểm đã chiếu lên màn hình (-1..1). */
  place(p: THREE.Vector3, w: number, h: number): void {
    const on = this.visible && p.z > -1 && p.z < 1 && Math.abs(p.x) < 1.15 && Math.abs(p.y) < 1.15;
    if (on !== this.shown) {
      this.shown = on;
      this.el.style.display = on ? '' : 'none';
    }
    if (!on) return;
    const x = Math.round((p.x + 1) * w * 2) / 4;
    const y = Math.round((1 - p.y) * h * 2) / 4;
    const a = this.cx * 1000 + this.cy;
    if (x === this.x && y === this.y && a === this.ax) return;
    this.x = x;
    this.y = y;
    this.ax = a;
    this.el.style.transform = `translate(${-100 * this.cx}%,${-100 * this.cy}%) translate(${x}px,${y}px)`;
  }
}

/** Hình tí hon để đẩy trước hình học lên card đồ hoạ mà không vẽ gì ra màn hình. */
const warmMaterial = (): THREE.ShaderMaterial =>
  new THREE.ShaderMaterial({ depthTest: false, depthWrite: false, vertexShader: 'void main() { gl_Position = vec4(2.0, 2.0, 2.0, 1.0); }', fragmentShader: 'void main() { gl_FragColor = vec4(0.0); }' });

export class StoryStage {
  private readonly renderer: THREE.WebGLRenderer;
  private readonly post: Post;
  private readonly labelLayer = document.createElement('div');
  private readonly scene = new THREE.Scene();
  private readonly camera = new THREE.PerspectiveCamera(50, 1, 0.05, 4000);
  /** Mọi thứ trên trời: đi theo máy ảnh khi nhìn từ mặt đất, để hướng luôn đúng. */
  private readonly sky = new THREE.Group();
  private readonly mirrorSky = new THREE.Group();
  private readonly time: THREE.IUniform<number> = { value: 0 };
  private readonly scale: THREE.IUniform<number> = { value: 600 };
  private readonly starMat = starfieldMaterial(this.time);
  private readonly mirrorMat = starfieldMaterial(this.time, true);
  private readonly light = propLight(this.time);
  /** Chưa có bóng đổ: bộ lấy mẫu vẫn cần một ảnh chiều sâu đúng kiểu. */
  private readonly noShadow = new THREE.DepthTexture(1, 1);
  private readonly kit: KitMaterials = {
    lit: propMaterial(this.light, false, false),
    glow: propMaterial(this.light, false, true),
    mirrorLit: propMaterial(this.light, true, false),
    mirrorGlow: propMaterial(this.light, true, true),
    lamp: lampMaterial(this.light, raw('--story-lamp'), this.scale),
    blob: blobMaterial(),
  };
  private readonly sets = new Map<LandKind, StageSet>();
  /** Bối cảnh đang dựng dở, và hình học đã dựng xong còn chờ đẩy lên card đồ hoạ. */
  private readonly jobs = new Map<LandKind, Generator<void, StageSet>>();
  private readonly uploads = new Map<LandKind, THREE.BufferGeometry[]>();
  private readonly warmMat = warmMaterial();
  private readonly warmMesh = new THREE.Mesh<THREE.BufferGeometry>(new THREE.BufferGeometry(), this.warmMat);
  private readonly warmTarget = new THREE.WebGLRenderTarget(1, 1);
  private set: StageSet | null = null;
  private readonly props = new THREE.Group();
  private readonly fireMat = fireflyMaterial(this.time, raw('--story-firefly'), this.scale);
  private readonly birdMat = birdMaterial(this.time);
  private readonly mistMat = mistMaterial(this.light);
  private readonly fireflies: THREE.Points;
  private readonly birds: THREE.Mesh;
  private readonly mist = new THREE.Group();
  private readonly catcher: THREE.Mesh;
  private readonly hemi = new THREE.HemisphereLight(COLORS.zenith, COLORS.grid, 1.5);
  private readonly state: SetState = { t: 0, hour: 0, sun: 0, gnomon: false };
  private figKey = '';
  private figT0 = -99;
  private figShown = 1;
  private motion = false;
  private readonly stars: PointSet;
  private readonly planets: PointSet;
  private readonly faintMat = faintStarMaterial();
  private faint: THREE.Points | null = null;
  private readonly mags: ArrayLike<number>;
  private readonly baseCol: Float32Array;
  private readonly skyMat = skyMaterial();
  private readonly cloudMat = cloudMaterial(this.time);
  private readonly clouds: THREE.Mesh;
  private readonly groundMat = groundMaterial(R, this.time);
  private readonly landMat = landMaterial();
  private readonly sunMat = sunMaterial();
  private readonly glowMat = glowMaterial();
  private readonly moonMat = moonMaterial();
  private readonly ground: THREE.Mesh;
  private readonly land: THREE.Mesh;
  private readonly sun: THREE.Mesh;
  private readonly glow: THREE.Mesh;
  private readonly moon: THREE.Mesh;
  private readonly textures: THREE.Texture[] = [];
  private readonly figure = new Segments(64, COLORS.figure, 2.4, 0.95);
  private readonly halo = new Segments(64, COLORS.figure, 9, 0.16);
  private readonly ring = new Segments(120, COLORS.figure, 1.8, 0.85);
  private readonly equator = new Segments(180, COLORS.equator, 1.4, 0.7);
  private readonly ecliptic = new Segments(180, COLORS.ecliptic, 1.4, 0.8);
  private readonly limit = new Segments(180, COLORS.neverRise, 2, 0.85);
  private readonly arc = new Segments(140, COLORS.azimuth, 2, 1);
  private readonly trail = new Segments(9000, '#ffffff', 1.5, 0.95, true);
  private readonly yard = new THREE.Group();
  private readonly shadow: THREE.Mesh;
  private readonly tip: THREE.Mesh;
  private readonly sunLight = new THREE.DirectionalLight(COLORS.zenith, 2.6);
  private readonly labels: Label[] = [];
  /** Vị trí trên màn hình của các tên đã đặt trong khung hình này. */
  private readonly spots = new Float32Array(128);
  private readonly axis = new THREE.Vector3();
  private readonly rulerLabels: Label[] = [];
  private readonly landCache = new Map<LandKind, THREE.BufferGeometry>();
  private landKind: LandKind | null = null;
  private readonly bodyColors = new Map<BodyId, THREE.Color>();
  private readonly figColor = rawHex(COLORS.figure);
  private readonly freshColor = rawHex(COLORS.azimuth);
  private readonly pal = {
    zn: raw('--hsky-zenith-night'),
    hn: raw('--hsky-horizon-night'),
    zd: raw('--hsky-zenith-dusk'),
    hd: raw('--hsky-horizon-dusk'),
    zy: raw('--hsky-zenith-day'),
    hy: raw('--hsky-horizon-day'),
    landN: raw('--story-land-night'),
    landD: raw('--story-land-day'),
    farD: raw('--story-far-day'),
    waterN: raw('--story-water-night'),
    waterD: raw('--story-water-day'),
    lamp: raw('--story-lamp'),
    sand: raw('--story-sand'),
    yardD: raw('--story-yard-day'),
    sun: raw('--sgk-sun'),
    moon: raw('--sgk-moon'),
    blood: raw('--sgk-blood'),
  };
  // Đồ nháp, dùng lại giữa các lần vẽ.
  private readonly strip = new Float32Array(3 * 181);
  private readonly pair = new Float32Array(6);
  /** J2000 sang bầu trời lúc này (có tuế sai). */
  private readonly turn = new THREE.Matrix3();
  private readonly art = new Map<ArtId, ReturnType<typeof artMesh>>();
  private artFade = 0;
  private artT = 0;
  private readonly v = new THREE.Vector3();
  private readonly right = new THREE.Vector3();
  private readonly up = new THREE.Vector3();
  private readonly back = new THREE.Vector3();
  private readonly size3 = new THREE.Vector3();
  private readonly look = new THREE.Vector3();
  private readonly sunDir = new THREE.Vector3();
  private readonly moonDir = new THREE.Vector3();
  private last: StageFrame | null = null;
  private w = 0;
  private h = 0;
  private inset = 0;
  private insetTo = 0;
  /** Bề ngang (px) bị khung ảnh bên phải chiếm; cảnh lùi sang trái một nửa. */
  private aside = 0;
  private asideTo = 0;
  private disposed = false;

  /** ends: chữ ghi hướng ở hai đầu thước đo bóng. */
  constructor(host: HTMLElement, ends: { n: string; s: string }) {
    this.renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
    // Vẽ đúng độ phân giải của màn hình (tối đa 2): nhẹ máy; máy yếu thì session hạ xuống (setPixelRatio).
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    this.renderer.shadowMap.enabled = true;
    this.post = new Post(this.renderer);
    this.noShadow.compareFunction = THREE.LessEqualCompare;
    this.noShadow.needsUpdate = true;
    this.light.uShadow.value = this.noShadow;
    // Ảnh trung gian giữ giá trị sRGB nguyên như mọi vật liệu riêng: nền cũng vậy.
    this.scene.background = cssColor('--bg', '#0a0a0a').convertLinearToSRGB();
    const dom = this.renderer.domElement;
    dom.className = 'story-gl';
    dom.setAttribute('aria-hidden', 'true');
    this.labelLayer.className = 'label-layer';
    this.labelLayer.style.overflow = 'hidden';
    host.append(dom, this.labelLayer);
    this.warmMesh.frustumCulled = false;

    const dome = new THREE.Mesh(new THREE.SphereGeometry(R * 1.02, 48, 32), this.skyMat);
    dome.renderOrder = -20;
    dome.frustumCulled = false;
    // Mây vẽ: sau sao (che bớt sao ở chân trời), trước Mặt Trời và Mặt Trăng.
    this.clouds = new THREE.Mesh(new THREE.SphereGeometry(R * 1.01, 64, 24), this.cloudMat);
    this.clouds.renderOrder = -13.5;
    this.clouds.frustumCulled = false;
    this.ground = new THREE.Mesh(new THREE.CircleGeometry(R, 96), this.groundMat);
    this.ground.rotation.x = -Math.PI / 2;
    this.land = new THREE.Mesh(new THREE.BufferGeometry(), this.landMat);
    this.land.frustumCulled = false;
    const quad = new THREE.PlaneGeometry(2.1, 2.1);
    this.sun = new THREE.Mesh(quad, this.sunMat);
    this.glow = new THREE.Mesh(quad, this.glowMat);
    this.moon = new THREE.Mesh(quad, this.moonMat);
    this.picture(moonUrl, (tex) => {
      this.moonMat.uniforms.uTex.value = tex;
      this.moonMat.uniforms.uHasTex.value = 1;
    });
    this.picture(milkyUrl, (tex) => {
      // Dải chạy trọn 360 độ: nối hai mép, không dùng mipmap để khỏi hiện đường nối.
      tex.wrapS = THREE.RepeatWrapping;
      tex.generateMipmaps = false;
      tex.minFilter = THREE.LinearFilter;
      this.skyMat.uniforms.uMilkyTex.value = tex;
      this.skyMat.uniforms.uHasTex.value = 1;
    });
    this.loadFaint();
    this.glow.renderOrder = -13;
    this.sun.renderOrder = -12;
    this.moon.renderOrder = -11;
    for (const d of [this.sun, this.glow, this.moon]) {
      d.matrixAutoUpdate = false;
      d.frustumCulled = false;
    }

    const cat = catalogArrays();
    this.mags = cat.mag;
    this.stars = pointSet(cat.ra.length, this.starMat);
    this.baseCol = new Float32Array(3 * cat.ra.length);
    for (let i = 0; i < cat.ra.length; i++) this.baseCol.set(bvToRgb(cat.bv[i]), 3 * i);
    this.planets = pointSet(5, this.starMat);
    const token: Record<BodyId, string> = { sun: '--sgk-sun', moon: '--sgk-moon', mercury: '--sgk-mercury', venus: '--sgk-venus', mars: '--sgk-mars', jupiter: '--sgk-jupiter', saturn: '--sgk-saturn' };
    for (const id of BODY_IDS) this.bodyColors.set(id, cssColor(token[id], '#ffffff').convertLinearToSRGB());
    for (const s of this.segments()) {
      s.line.renderOrder = -15;
      this.sky.add(s.line);
    }
    this.arc.line.renderOrder = -2;
    for (const p of [this.stars, this.planets]) {
      p.points.renderOrder = -14;
      this.sky.add(p.points);
    }
    this.sky.add(dome, this.clouds, this.glow, this.sun, this.moon);
    // Sao soi trên mặt nước: cùng dữ liệu, lật qua mặt đất.
    for (const src of [this.stars, this.planets]) {
      const m = new THREE.Points(src.points.geometry, this.mirrorMat);
      m.renderOrder = -3;
      m.frustumCulled = false;
      this.mirrorSky.add(m);
    }
    this.mirrorSky.scale.y = -1;

    const r = rng(5);
    const fg = new THREE.BufferGeometry();
    const fp: number[] = [];
    const fs: number[] = [];
    for (let i = 0; i < 90; i++) {
      const [a, d] = [r() * 2 * Math.PI, 4 + 20 * r()];
      fp.push(Math.cos(a) * d, 0.3 + 2.2 * r() * r(), Math.sin(a) * d);
      fs.push(r());
    }
    fg.setAttribute('position', new THREE.Float32BufferAttribute(fp, 3));
    fg.setAttribute('aSeed', new THREE.Float32BufferAttribute(fs, 1));
    this.fireflies = new THREE.Points(fg, this.fireMat);
    const bg = new THREE.BufferGeometry();
    const bp: number[] = [];
    const bs: number[] = [];
    for (let i = 0; i < 46; i++) {
      const seed = [r(), r(), r(), i % 3 ? 0.1 + 0.12 * r() : r()];
      for (const z of [-1, 1]) {
        bp.push(0.35, 0, 0, -0.25, 0, 0, -0.15, 0.1, z * 0.95);
        for (let k = 0; k < 3; k++) bs.push(...seed);
      }
    }
    bg.setAttribute('position', new THREE.Float32BufferAttribute(bp, 3));
    bg.setAttribute('aBird', new THREE.Float32BufferAttribute(bs, 4));
    this.birds = new THREE.Mesh(bg, this.birdMat);
    for (const [rad, h] of [[150, 13], [70, 6], [30, 2.8]] as const) {
      const m = new THREE.Mesh(new THREE.CylinderGeometry(rad, rad, h, 40, 1, true).translate(0, h / 2 - 0.2, 0), this.mistMat);
      m.renderOrder = 13;
      this.mist.add(m);
    }
    this.fireflies.renderOrder = this.birds.renderOrder = 14;
    this.fireflies.frustumCulled = this.birds.frustumCulled = false;
    this.scene.add(this.sky, this.mirrorSky, this.ground, this.land, this.props, this.yard, this.mist, this.fireflies, this.birds);

    // Sân đo bóng: cây biểu, thước khuê nằm dọc Bắc - Nam (vạch mỗi tấc), bóng.
    const ink = cssColor('--story-shadow', '#1a1410');
    const pole = new THREE.Mesh(new THREE.BoxGeometry(0.045, GNOMON, 0.045), srgbOut(new THREE.MeshLambertMaterial({ color: cssColor('--story-gnomon', '#8a5a2b') })));
    pole.position.y = GNOMON / 2;
    const ruler = new THREE.Mesh(new THREE.PlaneGeometry(0.26, 8), srgbOut(new THREE.MeshBasicMaterial({ color: cssColor('--story-ruler', '#cbb98f') })));
    ruler.rotation.x = -Math.PI / 2;
    ruler.position.y = 0.004;
    const ticks: number[] = [];
    for (let k = -160; k <= 160; k++) {
      const len = k % 10 === 0 ? 0.26 : k % 5 === 0 ? 0.18 : 0.1;
      ticks.push(0.13, 0.007, k * TAC, 0.13 - len, 0.007, k * TAC);
    }
    const tg = new THREE.BufferGeometry();
    tg.setAttribute('position', new THREE.Float32BufferAttribute(ticks, 3));
    const marks = new THREE.LineSegments(tg, srgbOut(new THREE.LineBasicMaterial({ color: ink })));
    const strip = new THREE.PlaneGeometry(1, 1);
    strip.translate(0, 0.5, 0);
    this.shadow = new THREE.Mesh(strip, srgbOut(new THREE.MeshBasicMaterial({ color: ink, transparent: true, opacity: 0.75, depthWrite: false })));
    this.tip = new THREE.Mesh(new THREE.CircleGeometry(0.028, 24), srgbOut(new THREE.MeshBasicMaterial({ color: cssColor('--accent', '#f26522') })));
    this.tip.rotation.x = -Math.PI / 2;
    this.catcher = new THREE.Mesh(new THREE.PlaneGeometry(70, 70), srgbOut(new THREE.ShadowMaterial({ opacity: 0.42, depthWrite: false })));
    this.catcher.rotation.x = -Math.PI / 2;
    this.catcher.position.y = 0.002;
    this.catcher.renderOrder = 3;
    this.catcher.receiveShadow = true;
    this.scene.add(this.catcher);
    // Trời và đất vẽ ở lượt trong suốt, nên mọi thứ đứng trên sân cũng phải vào lượt đó, sau chúng.
    [ruler, marks, this.shadow, this.tip, pole].forEach((o, i) => {
      o.renderOrder = i + 4;
      (o.material as THREE.Material).transparent = true;
      this.yard.add(o);
    });
    for (const k of [-80, -60, -40, -20, -10, -5, 5, 10, 20, 40, 60, 80]) {
      this.ruler('lbl lbl--catalog story-lbl--ruler', String(Math.abs(k)), k);
    }
    for (const [text, dir] of [[ends.n, -1], [ends.s, 1]] as const) {
      for (const k of [23, 92]) this.ruler('lbl lbl--dir', text, dir * k);
    }
    this.sunLight.castShadow = true;
    this.sunLight.shadow.mapSize.set(1536, 1536);
    const sc = this.sunLight.shadow.camera;
    [sc.near, sc.far] = [0.5, 90];
    this.scene.add(this.sunLight, this.sunLight.target, this.hemi);

    for (let i = 0; i < MAX_LABELS; i++) {
      const o = new Label('lbl');
      this.labels.push(o);
      this.labelLayer.append(o.el);
    }
    this.compile();
  }

  /** Chữ trên thước đo bóng, ở tấc thứ k (Nam dương). */
  private ruler(cls: string, text: string, k: number): void {
    const o = new Label(cls, text);
    o.at.set(0.24, 0, k * TAC);
    this.rulerLabels.push(o);
    this.labelLayer.append(o.el);
  }

  private picture(url: string, use: (t: THREE.Texture) => void): void {
    new THREE.TextureLoader().load(url, (tex) => {
      if (this.disposed) return tex.dispose();
      this.textures.push(tex);
      use(tex);
      this.renderer.initTexture(tex);
      if (this.last) this.draw(this.last);
    });
  }

  /** Các sao mờ (cấp 4,8 tới 6,5) là dữ liệu thật; card đồ hoạ tự xoay chúng nên không tốn công tính ở mỗi khung hình. */
  private loadFaint(): void {
    fetch(faintUrl)
      .then((r) => r.arrayBuffer())
      .then((buf) => {
        if (this.disposed) return;
        const g = new THREE.BufferGeometry();
        g.setAttribute('aStar', new THREE.BufferAttribute(new Int16Array(buf), 4, true));
        g.setDrawRange(0, buf.byteLength / 8);
        this.faint = new THREE.Points(g, this.faintMat);
        this.faint.renderOrder = -14;
        this.faint.frustumCulled = false;
        this.sky.add(this.faint);
        if (this.last) this.draw(this.last);
      })
      .catch(() => undefined); // thiếu sao mờ thì trời chỉ thưa hơn
  }

  /** Biên dịch trước chương trình của người, nhà, đèn: trình duyệt làm việc này ở luồng khác nên không khựng lúc mở chặng. */
  private compile(): void {
    const all = new THREE.Group();
    for (const m of Object.values(this.kit) as THREE.Material[]) all.add(new THREE.Mesh(this.warmMesh.geometry, m));
    void this.renderer.compileAsync(all, this.camera, this.scene).catch(() => undefined);
  }

  private segments(): Segments[] {
    return [this.trail, this.equator, this.ecliptic, this.limit, this.halo, this.figure, this.ring, this.arc];
  }

  get canvas(): HTMLCanvasElement {
    return this.renderer.domElement;
  }

  /**
   * Phần đáy (px) bị phụ đề và thử thách che, và bề ngang bị khung ảnh bên phải chiếm: cảnh trượt dần để tâm nhìn nằm giữa phần
   * còn trống.
   */
  setInset(px: number, aside: number): void {
    this.insetTo = px;
    this.asideTo = aside;
    if (!this.motion) [this.inset, this.aside] = [px, aside];
    if (!this.motion && this.last) this.draw(this.last);
  }

  resize(w: number, h: number): void {
    this.w = Math.max(120, Math.floor(w));
    this.h = Math.max(120, Math.floor(h));
    this.renderer.setSize(this.w, this.h);
    this.post.setSize(this.w * this.renderer.getPixelRatio(), this.h * this.renderer.getPixelRatio());
    this.labelLayer.style.width = `${this.w}px`;
    this.labelLayer.style.height = `${this.h}px`;
    if (this.last) this.draw(this.last);
  }

  /** Dựng tiếp một bối cảnh cho tới mốc `until` (performance.now()). Trả về true khi đã đủ mọi món. */
  private build(kind: LandKind, until: number): boolean {
    if (this.sets.has(kind)) return true;
    let job = this.jobs.get(kind);
    if (!job) {
      if (!this.landCache.has(kind)) this.landCache.set(kind, buildLandscape(kind, R * 0.96));
      this.jobs.set(kind, (job = buildSet(kind, this.kit)));
    }
    do {
      const r = job.next();
      if (!r.done) continue;
      const set = r.value;
      this.jobs.delete(kind);
      this.sets.set(kind, set);
      set.root.visible = false;
      this.props.add(set.root);
      const wait = [this.landCache.get(kind)!];
      set.root.traverse((o) => (o as THREE.Mesh).geometry && wait.push((o as THREE.Mesh).geometry));
      this.uploads.set(kind, wait);
      if (set.mirror) {
        set.mirror.visible = false;
        this.props.add(set.mirror);
      }
      return true;
    } while (performance.now() < until);
    return false;
  }

  /**
   * Chuẩn bị trước bối cảnh của một nơi trong chừng `ms` mili giây rồi trả quyền lại: dựng hình, sau đó đẩy từng khối lên card đồ
   * hoạ. Trả về true khi nơi ấy đã sẵn sàng, mở ra không phải chờ.
   */
  prepare(kind: LandKind, ms: number): boolean {
    if (this.disposed) return true;
    const until = performance.now() + ms;
    if (!this.build(kind, until)) return false;
    const wait = this.uploads.get(kind);
    if (!wait) return true;
    const keep = this.renderer.getRenderTarget();
    this.renderer.setRenderTarget(this.warmTarget);
    while (wait.length && performance.now() < until) {
      this.warmMesh.geometry = wait.pop()!;
      this.renderer.render(this.warmMesh, this.camera);
    }
    this.renderer.setRenderTarget(keep);
    if (wait.length) return false;
    this.uploads.delete(kind);
    return true;
  }

  private setLand(kind: LandKind): void {
    if (this.landKind === kind) return;
    this.landKind = kind;
    // Thường đã dựng xong từ trước (prepare); chưa thì dựng nốt ngay.
    this.build(kind, Infinity);
    this.land.geometry = this.landCache.get(kind)!;
    const set = this.sets.get(kind)!;
    for (const x of this.sets.values()) {
      x.root.visible = x === set;
      if (x.mirror) x.mirror.visible = x === set;
    }
    this.set = set;
  }

  /** Hai trục của một đĩa trên trời, theo mắt người nhìn: `right` sang phải, `up` hướng thiên đỉnh. */
  private axes(dir: THREE.Vector3): void {
    this.right.set(-dir.z, 0, dir.x).normalize();
    this.up.crossVectors(this.right, dir).normalize();
  }

  /** Đặt một đĩa trên trời: mặt quay về người nhìn, bán kính góc `radius` (độ). */
  private placeDisc(mesh: THREE.Mesh, dir: THREE.Vector3, radius: number, r: number): void {
    this.axes(dir);
    const s = r * Math.tan(radius * DEG);
    mesh.matrix.makeBasis(this.right, this.up, this.back.copy(dir).negate()).scale(this.size3.set(s, s, s)).setPosition(dir.x * r, dir.y * r, dir.z * r);
    mesh.matrixWorldNeedsUpdate = true;
  }

  /** Vòng tròn xích vĩ `dec` (độ) sau khi nghiêng đi `tilt` quanh trục xuân phân (hoàng đạo: dec 0, tilt ε). */
  private circle(seg: Segments, on: boolean, dec: number, tilt: number, f: StageFrame): void {
    seg.clear();
    if (on) {
      const [sT, cT] = [Math.sin(f.m.lst * DEG), Math.cos(f.m.lst * DEG)];
      const [sP, cP] = [Math.sin(f.lat * DEG), Math.cos(f.lat * DEG)];
      const [sD, cD] = [Math.sin(dec * DEG), Math.cos(dec * DEG)];
      const [sE, cE] = [Math.sin(tilt * DEG), Math.cos(tilt * DEG)];
      for (let k = 0; k <= 180; k++) {
        const a = k * 2 * DEG;
        const x = cD * Math.cos(a);
        const y0 = cD * Math.sin(a);
        const y = y0 * cE - sD * sE;
        const z = y0 * sE + sD * cE;
        this.toSky(x, y, z, sT, cT, sP, cP, this.strip, k);
        if (k) seg.add(this.strip, k - 1, this.strip, k);
      }
    }
    seg.flush();
  }

  /** Vectơ xích đạo → điểm trên vòm trời. */
  private toSky(x: number, y: number, z: number, sT: number, cT: number, sP: number, cP: number, out: Float32Array, i: number): void {
    const X = x * cT + y * sT;
    out[3 * i] = -(x * sT - y * cT) * R * 0.99;
    out[3 * i + 1] = (sP * z + cP * X) * R * 0.99;
    out[3 * i + 2] = -(z * cP - X * sP) * R * 0.99;
  }

  /** Tang của nửa góc nhìn dọc thật sự dùng để vẽ. */
  private halfTan(fov: number, outsideDist: number): number {
    const aspect = this.w / this.h;
    const free = Math.max(150, this.h - this.inset - TOP);
    // Khung dọc (điện thoại): góc nhìn tính theo chiều hẹp, nới một phần để cảnh không quá chật.
    let tan = Math.tan((fov / 2) * DEG);
    // Có ảnh thật bên phải thì bề ngang còn lại hẹp hơn, nới thêm một chút.
    if (aspect < 1) tan *= (1 + (0.5 * this.aside) / this.w) / Math.pow(aspect, 0.75);
    // Nhìn từ ngoài: cả vòm trời phải lọt vào phần màn hình còn trống (trừ phụ đề và thanh trên).
    if (outsideDist) return Math.max(tan, (R / Math.sqrt(outsideDist * outsideDist - R * R)) * 1.08 * (this.h / Math.min(this.w - 24 - this.aside, free)));
    // Thử thách mở ra chiếm nửa màn hình: lùi góc nhìn một chút để hình sao vẫn nằm trọn trong phần trống.
    return tan * Math.min(1.45, Math.max(1, (0.68 * this.h) / free));
  }

  /** Độ cao hướng nhìn (độ) để chân trời nằm ở `part` (0 = trên cùng, 1 = dưới cùng) của phần màn hình còn trống. */
  horizonAt(fov: number, part: number): number {
    if (!this.w) return 0;
    const free = (this.h - this.inset - TOP) / this.h;
    return Math.atan(this.halfTan(fov, 0) * free * (2 * part - 1)) / DEG;
  }

  /** Đặt máy quay. Khi có chuyển động nền, máy trôi rất nhẹ như người cầm, để cảnh gần và trời xa tách lớp. */
  private aim(f: StageFrame): void {
    const outside = f.dist > R;
    const tan = this.halfTan(f.fov, outside ? f.dist : 0);
    this.camera.fov = (2 * Math.atan(tan)) / DEG;
    this.camera.aspect = this.w / this.h;
    this.camera.setViewOffset(this.w, this.h, this.aside / 2, (this.inset - TOP) / 2, this.w, this.h);
    this.scale.value = (this.h * this.renderer.getPixelRatio()) / (2 * tan);
    const t = this.time.value;
    const sway = this.motion ? smooth(8, 45, f.fov) * (f.dist > 0.5 && !outside ? 0.35 : 1) : 0;
    horVec(f.alt + 0.28 * sway * Math.sin(t * 0.17 + 1), f.az + 0.75 * sway * Math.sin(t * 0.11), 1, this.look);
    const floor = this.set && !outside ? this.set.spec.eye : 0;
    this.camera.position.set(
      f.px - this.look.x * f.dist + (outside ? 0 : 0.16 * sway * Math.sin(t * 0.13 + 2)),
      floor + f.ty - this.look.y * f.dist + (outside ? 0 : 0.05 * sway * Math.sin(t * 0.23)),
      f.pz - this.look.z * f.dist,
    );
    this.camera.lookAt(this.v.copy(this.camera.position).add(this.look));
    this.camera.updateMatrixWorld();
    if (outside) this.sky.position.set(0, 0, 0);
    else this.sky.position.copy(this.camera.position);
    this.mirrorSky.position.copy(this.sky.position);
  }

  /** Vật động, nét vẽ chòm sao đang hiện dần, rồi vẽ. */
  private paint(f: StageFrame): void {
    this.aim(f);
    this.state.t = this.time.value;
    this.set?.tick(this.state);
    if (this.figShown < 1) this.drawFigure(f);
    this.fadeArt(f);
    const sh = this.sunLight.shadow;
    this.light.uShadow.value = sh.map?.depthTexture ?? this.noShadow;
    this.light.uShadowM.value = sh.matrix;
    this.light.uShadowOn.value = this.sunLight.castShadow && sh.map ? 1 : 0;
    this.post.render(this.scene, this.camera, this.motion ? this.time.value % 97 : 0);
    for (const o of this.labels) this.placeLabel(o, true);
    for (const o of this.rulerLabels) this.placeLabel(o, false);
  }

  private placeLabel(o: Label, sky: boolean): void {
    this.v.copy(o.at);
    if (o.visible) {
      if (sky) this.v.add(this.sky.position);
      this.v.project(this.camera);
    }
    o.place(this.v, this.w, this.h);
  }

  /** Chuyển động nền: t là số giây từ lúc mở. */
  tick(t: number): void {
    this.clock(t);
    if (this.last && this.w && !this.disposed) this.paint(this.last);
  }

  /** Đặt đồng hồ nền trước khi draw() trong lúc máy quay đang lướt. */
  clock(t: number): void {
    this.motion = true;
    this.time.value = t;
    this.inset += (this.insetTo - this.inset) * 0.05;
    this.aside += (this.asideTo - this.aside) * 0.05;
  }

  /** Máy yếu: giảm độ phân giải. */
  setPixelRatio(k: number): void {
    this.renderer.setPixelRatio(k);
    if (this.w) this.post.setSize(this.w * k, this.h * k);
    this.starMat.uniforms.uPixelRatio.value = this.mirrorMat.uniforms.uPixelRatio.value = this.faintMat.uniforms.uPixelRatio.value = k;
  }
  get pixelRatio(): number {
    return this.renderer.getPixelRatio();
  }

  draw(f: StageFrame): void {
    if (this.disposed) return;
    this.last = f;
    if (!this.w) return;
    const outside = f.dist > R;
    this.setLand(f.land);
    this.aim(f);

    // ------------------------------------------------ Ánh sáng
    const sun = f.bodies[0];
    const moon = f.bodies[1];
    const sunDir = horVec(sun.alt, sun.az, 1, this.sunDir);
    const moonDir = horVec(moon.alt, moon.az, 1, this.moonDir);
    const sepSM = Math.acos(Math.min(1, sunDir.dot(moonDir))) / DEG;
    const lens = f.filter ? 1 - smooth(2.5, 14, f.fov) : 0; // kính lọc khi phóng vào Mặt Trời
    const covered = coveredFraction(f.sunR, f.moonR, sepSM);
    // Trời chỉ tối đi rõ khi đã bị che rất nhiều, vì mắt người tự bù.
    const dim = 1 - 0.62 * Math.pow(covered, 2.2);
    const light = (1 - f.xray) * (1 - lens);
    const day = smooth(-6, 8, sun.alt) * light;
    const dusk = smooth(-17, -4, sun.alt) * (1 - smooth(4, 14, sun.alt)) * light;
    const sk = this.skyMat.uniforms;
    const p = this.pal;
    const zen = mix3(vec(sk.uZenith), p.zn, p.zd, dusk * 0.8).lerp(p.zy, day).multiplyScalar(dim).lerp(p.zn, lens);
    const hor = mix3(vec(sk.uHorizon), p.hn, p.zd, dusk * 0.7).lerp(p.hy, day).multiplyScalar(dim).lerp(p.zn, lens);
    vec(sk.uGlow).copy(p.hd).multiplyScalar(1.25);
    sk.uDusk.value = dusk;
    sk.uHalo.value = day * dim * (outside ? 0.4 : 1);
    sk.uOut.value = outside ? 1 : 0;
    vec(sk.uSun).copy(sunDir);

    // Trăng sáng làm chìm bớt sao; khi trăng bị che, sao và dải Ngân Hà hiện lại.
    const moonlight = smooth(-1, 25, moon.alt) * Math.pow((1 - Math.cos(moon.elongation * DEG)) / 2, 1.5) * (1 - (f.umbra?.covered ?? 0));
    this.drawGround(f, outside, lens, dusk, smooth(-8, 10, sun.alt) * dim, hor, zen);
    this.drawLight(f, outside, { day, dusk, dim, covered, moonlight, sunAlt: sun.alt }, hor, zen);

    // ------------------------------------------------ Nhãn
    let n = 0;
    const label = (text: string, at: THREE.Vector3, cls: string, cy: number): void => {
      if (n >= this.labels.length) return;
      const o = this.labels[n++];
      if (o.el.textContent !== text) o.el.textContent = text;
      if (o.el.className !== cls) o.el.className = cls;
      o.at.copy(at);
      // Hai tên sát nhau trên màn hình: tên đến sau nằm xuống dưới, tên nữa thì lên cao hơn.
      const s = this.axis.copy(at).add(this.sky.position).project(this.camera);
      const [x, y] = [(s.x * this.w) / 2, (s.y * this.h) / 2];
      let near = 0;
      if (cy > 1) for (let i = 0; i < n - 1; i++) if (Math.abs(this.spots[2 * i] - x) < 80 && Math.abs(this.spots[2 * i + 1] - y) < 26) near++;
      this.spots[2 * (n - 1)] = cy > 1 ? x : 1e6;
      this.spots[2 * (n - 1) + 1] = y;
      o.cy = near === 1 ? -0.9 : near > 1 ? cy + 1.2 : cy;
      o.visible = true;
    };

    // ------------------------------------------------ Sao
    const limit = Math.max(limitingMagnitude(sun.alt), -3 + 9 * Math.max(f.xray, outside ? 1 : 0)) - 4 * lens - (outside ? 0 : 0.9 * moonlight);
    sk.uMilky.value = fadeOf(limit, 4.9) * (outside ? 0.6 : 1) * (1 - 0.7 * moonlight);
    sk.uNight.value = fadeOf(limit, 5.6) * (1 - moonlight);
    this.galaxy(f);
    const st = f.stars;
    const boost = 1 + 0.5 * (1 - smooth(8, 50, f.fov)) - (outside ? 0.25 : 0);
    const S = this.stars;
    S.col.set(this.baseCol);
    const zMax = f.limitLat === null ? -2 : Math.sin((f.limitLat - 90) * DEG);
    for (let i = 0; i < st.n; i++) {
      const alt = st.alt[i];
      const mag = this.mags[i];
      put(S.pos, i, alt, st.az[i], R * 0.995);
      const fade = fadeOf(limit, mag);
      S.alpha[i] = outside ? fade * 0.8 : alt < -0.6 ? 0 : fade * Math.min(1, 0.4 + alt / 12);
      S.size[i] = sizeForMagnitude(mag) * boost;
      // Sao không bao giờ mọc ở nơi so sánh: tô sáng.
      if (mag <= 3.2 && st.vec[3 * i + 2] < zMax) {
        this.tint(i, this.freshColor);
        S.size[i] *= 1.5;
      }
    }
    const groupFade = fadeOf(limit, 3);
    for (const id of f.show) {
      for (const i of groupStars(id)) {
        this.tint(i, this.figColor);
        S.size[i] = Math.max(outside ? 5.5 : 4, S.size[i] * 1.35);
        if (st.alt[i] > -0.6 || outside) S.alpha[i] = Math.max(S.alpha[i], groupFade);
      }
    }
    if (f.pin) for (const i of groupStars(f.pin)) if (st.alt[i] > 0) S.alpha[i] = 1;
    touch(S);
    if (this.faint) {
      this.faint.visible = !outside && limit > 4.2;
      const u = this.faintMat.uniforms;
      u.uLimit.value = limit;
      u.uBoost.value = boost;
    }

    // Đường nối và vòng khoanh của các nhóm sao.
    const key = f.draw.join();
    if (key !== this.figKey) {
      this.figKey = key;
      this.figT0 = this.motion ? this.time.value : -99;
    }
    this.figure.material.opacity = 0.9 * groupFade;
    this.halo.material.opacity = 0.16 * groupFade;
    this.drawFigure(f);
    this.artFade = groupFade;
    this.placeArt(f);
    this.ring.clear();
    for (const id of f.show) {
      if (!RINGED.has(id)) continue;
      const c = centroidOf(id, st);
      if (c.alt < -0.6 && !outside) continue;
      this.addRing(c.alt, c.az, ringRadius(f));
    }
    this.ring.material.opacity = 0.85 * (f.pin ? 1 : groupFade);
    this.ring.flush();

    for (let i = 2; i < f.bodies.length; i++) {
      const b = f.bodies[i];
      const j = i - 2;
      const shown = (b.alt > -0.5 || outside) && limit > -2 && b.mag <= limit + 0.4;
      put(this.planets.pos, j, b.alt, b.az, R * 0.99);
      const c = this.bodyColors.get(b.id)!;
      this.planets.col.set([c.r, c.g, c.b], 3 * j);
      this.planets.size[j] = Math.max(5, Math.min(11, 8.5 - 1.1 * b.mag));
      this.planets.alpha[j] = shown ? 1 : 0;
      const text = f.bodyLabels[b.id];
      if (shown && text) label(text, horVec(b.alt, b.az, R * 0.99, this.v), 'lbl lbl--catalog', 1.6);
    }
    touch(this.planets);

    // ------------------------------------------------ Mặt Trời và Mặt Trăng
    // Nhìn rộng: hai đĩa được vẽ to hơn thật cho dễ thấy (khoảng cách giữa chúng giãn theo); phóng gần: đúng tỉ lệ.
    const k = outside ? 5 : 1 + 1.6 * smooth(10, 45, f.fov);
    if (sepSM < 4 && k > 1) moonDir.sub(sunDir).multiplyScalar(k).add(sunDir).normalize();
    const reach = R * 0.97;
    this.sun.visible = this.glow.visible = outside || f.through || sun.alt > -1.2;
    this.placeDisc(this.sun, sunDir, f.sunR * k, reach);
    this.placeDisc(this.glow, sunDir, 9, reach);
    vec(this.sunMat.uniforms.uColor).copy(p.sun);
    vec(this.glowMat.uniforms.uColor).copy(p.sun);
    this.glowMat.uniforms.uK.value = (outside ? 0.5 : 0.75) * (1 - lens) * (1 - 0.6 * covered) * (outside || f.through ? 1 : smooth(-3, 1, sun.alt));
    // Ban ngày, sát Mặt Trời: mắt trần không thấy Mặt Trăng (chỉ thấy khi nhìn qua kính lọc hoặc khi đã tắt ánh sáng ban ngày).
    const lost = sepSM < 8 && sun.alt > -2 && lens < 0.2 && f.xray < 0.4 && !outside;
    this.moon.visible = !lost && (outside || f.through || moon.alt > -0.8);
    this.placeDisc(this.moon, moonDir, f.moonR * k, reach);
    const mu = this.moonMat.uniforms;
    vec(mu.uLight).set(sunDir.dot(this.right), sunDir.dot(this.up), -sunDir.dot(moonDir)).normalize();
    vec(mu.uColor).copy(p.moon);
    vec(mu.uBlood).copy(p.blood);
    vec(mu.uSky).copy(hor).lerp(zen, Math.pow(Math.max(0, moonDir.y), 0.42));
    mu.uAtmos.value = 1 - 0.45 * day;
    mu.uRim.value = sepSM < 3 ? 0.5 * lens : 0;
    mu.uHasShadow.value = f.umbra ? 1 : 0;
    if (f.umbra) {
      vec(mu.uShadow).set(f.umbra.right / f.moonR, f.umbra.up / f.moonR, 0);
      mu.uUmbra.value = f.umbra.umbraR / f.moonR;
      mu.uPen.value = f.umbra.penumbraR / f.moonR;
      mu.uTotal.value = smooth(0.82, 1, f.umbra.covered);
    }
    const under = (b: BodyState, d: THREE.Vector3): void => {
      const text = f.bodyLabels[b.id];
      if (!text || !(outside || f.through || b.alt > 0.5)) return;
      // Sát một nhóm sao đang được khoanh (tên nhóm nằm phía trên vòng): tên của đĩa xuống phía dưới để hai chữ không đè nhau.
      let crowded = false;
      for (const id of f.show) {
        if (!RINGED.has(id)) continue;
        const c = centroidOf(id, st);
        if (horVec(c.alt, c.az, 1, this.v).dot(d) > Math.cos(0.12 * f.fov * DEG)) crowded = true;
      }
      label(text, this.v.copy(d).multiplyScalar(reach), 'lbl lbl--star story-lbl', crowded ? -1.7 : outside ? 2 : 2.6);
    };
    under(sun, sunDir);
    under(moon, moonDir);

    // ------------------------------------------------ Các đường chỉ dẫn
    this.circle(this.equator, f.equator, 0, 0, f);
    this.circle(this.ecliptic, f.ecliptic, 0, f.m.eps, f);
    this.circle(this.limit, f.limitLat !== null, (f.limitLat ?? 0) - 90, 0, f);
    this.arc.clear();
    if (f.arc && f.arc.alt > 0.3) {
      const steps = Math.min(88, Math.ceil(f.arc.alt));
      for (let i = 0; i <= steps; i++) {
        put(this.strip, i, (f.arc.alt * i) / steps, f.arc.az, R * 0.985);
        if (i) this.arc.add(this.strip, i - 1, this.strip, i);
      }
      // Vạch chia như thước đo góc: mỗi độ một vạch ngắn, mỗi năm độ một vạch dài.
      const every = f.arc.alt <= 40 ? 1 : 5;
      for (let d = every, j = 91; d < f.arc.alt - 0.2 && j < 180; d += every, j += 2) {
        const w = (d % 5 === 0 ? 0.9 : 0.4) * Math.min(1, f.fov / 40) / Math.cos(d * DEG);
        put(this.strip, j, d, f.arc.az - w, R * 0.985);
        put(this.strip, j + 1, d, f.arc.az + w, R * 0.985);
        this.arc.add(this.strip, j, this.strip, j + 1);
      }
      label(f.arc.text, horVec(f.arc.alt / 2, f.arc.az, R * 0.985, this.v), 'lbl lbl--star story-lbl--arc', 0.5);
    }
    this.arc.flush();
    this.drawTrails(f);

    for (const l of f.labels) {
      if (l.alt < -0.6 && !outside) continue;
      const at = l.spot ? artVec(l.spot[0], l.spot[1], this.v).applyMatrix3(this.turn).multiplyScalar(R * 0.985) : horVec(l.alt, l.az, R * 0.985, this.v);
      label(l.text, at, l.cls === 'dir' ? 'lbl lbl--dir' : l.cls === 'soft' ? 'lbl lbl--catalog' : 'lbl lbl--star story-lbl', l.cls || l.spot ? 0.5 : 1.7);
    }
    for (let i = n; i < this.labels.length; i++) this.labels[i].visible = false;

    this.drawYard(f, outside, sun.alt, sun.az, dim);

    const pr = this.renderer.getPixelRatio();
    const su = this.starMat.uniforms;
    su.uPixelRatio.value = this.mirrorMat.uniforms.uPixelRatio.value = this.faintMat.uniforms.uPixelRatio.value = pr;
    su.uBelowDim.value = outside ? 0.45 : 1;
    su.uTwinkle.value = this.mirrorMat.uniforms.uTwinkle.value = this.motion && !outside ? 1 : 0;
    this.mirrorMat.uniforms.uBelowDim.value = 0;
    this.mirrorMat.uniforms.uK.value = f.land === 'sea' || f.land === 'harbour' ? 0.3 : 0.5;
    this.mirrorSky.visible = !outside && !f.through && lens < 0.5 && !!this.set?.mirror;
    this.paint(f);
  }

  /** Đồ hình xoay cùng bầu trời; ảnh chỉ tải khi có cảnh cần tới. */
  private placeArt(f: StageFrame): void {
    for (const id of f.art) {
      if (this.art.has(id)) continue;
      const mesh = artMesh(id, R * 0.985);
      mesh.renderOrder = -16;
      this.art.set(id, mesh);
      this.sky.add(mesh);
      this.picture(SKY_ART[id].url, (tex) => {
        tex.colorSpace = THREE.SRGBColorSpace;
        mesh.material.map = tex;
        mesh.material.needsUpdate = true;
      });
    }
    for (const mesh of this.art.values()) {
      mesh.matrix.setFromMatrix3(this.turn);
      mesh.matrixWorldNeedsUpdate = true;
    }
  }

  private fadeArt(f: StageFrame): void {
    const dt = Math.min(0.1, Math.max(0, this.time.value - this.artT));
    this.artT = this.time.value;
    for (const [id, mesh] of this.art) {
      const m = mesh.material;
      const to = m.map && f.art.includes(id) ? 0.95 * this.artFade : 0;
      m.opacity = this.motion ? m.opacity + Math.min(dt * 0.7, Math.max(-dt * 1.4, to - m.opacity)) : to;
      mesh.visible = m.opacity > 0.004;
    }
  }

  /** Nối sao từng nét một, như có người đang vẽ. */
  private drawFigure(f: StageFrame): void {
    let total = 0;
    for (const id of f.draw) total += GROUPS[id].segs.length;
    const p = ((this.time.value - this.figT0) / (0.9 + 0.13 * total)) * total;
    this.figShown = total ? Math.min(1, p / total) : 1;
    this.figure.clear();
    this.halo.clear();
    const pos = this.stars.pos;
    let i = 0;
    for (const id of f.draw) {
      for (const [a, b] of GROUPS[id].segs) {
        const k = Math.min(1, p - i++);
        const ia = catalogIndexByHip(a);
        const ib = catalogIndexByHip(b);
        if (k <= 0 || ia === undefined || ib === undefined) continue;
        for (let c = 0; c < 3; c++) this.pair[c] = pos[3 * ia + c] + (pos[3 * ib + c] - pos[3 * ia + c]) * k;
        this.figure.add(pos, ia, this.pair, 0);
        this.halo.add(pos, ia, this.pair, 0);
      }
    }
    this.figure.flush();
    this.halo.flush();
  }

  /** Phép xoay từ toạ độ J2000 sang bầu trời lúc này (có tuế sai), cho sao mờ và cho dải Ngân Hà. */
  private galaxy(f: StageFrame): void {
    const m = f.m.rot;
    const [sT, cT] = [Math.sin(f.m.lst * DEG), Math.cos(f.m.lst * DEG)];
    const [sP, cP] = [Math.sin(f.lat * DEG), Math.cos(f.lat * DEG)];
    const e = this.turn.elements;
    for (let i = 0; i < 3; i++) {
      this.toSky(m[i], m[i + 3], m[i + 6], sT, cT, sP, cP, this.pair, 0);
      for (let k = 0; k < 3; k++) e[3 * i + k] = this.pair[k] / (R * 0.99);
    }
    const u = this.skyMat.uniforms;
    vec(u.uGalN).copy(GAL_N).applyMatrix3(this.turn);
    vec(u.uGalC).copy(GAL_C).applyMatrix3(this.turn);
    vec(u.uGalQ).copy(GAL_Q).applyMatrix3(this.turn);
    (this.faintMat.uniforms.uTurn.value as THREE.Matrix3).copy(this.turn);
  }

  /** Ánh sáng lên người, nhà, cây; sương, đom đóm, chim. */
  private drawLight(f: StageFrame, outside: boolean, k: { day: number; dusk: number; dim: number; covered: number; moonlight: number; sunAlt: number }, hor: THREE.Vector3, zen: THREE.Vector3): void {
    const p = this.pal;
    const l = this.light;
    const spec = this.set!.spec;
    l.uHor.value.copy(hor);
    l.uZen.value.copy(zen);
    l.uGlow.value.copy(p.hd).multiplyScalar(1.25);
    l.uSun.value.copy(this.sunDir);
    l.uMoon.value.copy(this.moonDir);
    const high = smooth(1, 18, k.sunAlt);
    mix3(l.uSunCol.value, p.hd, p.sun, 0.35 + 0.65 * high);
    l.uSunCol.value.multiply(l.uSunCol.value).multiplyScalar((0.7 + 0.9 * high) * smooth(-1, 4, k.sunAlt) * (1 - 0.8 * k.covered) * (outside ? 0.6 : 1));
    l.uMoonCol.value.copy(p.moon).multiplyScalar(0.6 * k.moonlight * (1 - k.day));
    const on = outside ? 0.9 : 1 - smooth(-3, 7, k.sunAlt);
    l.uOn.value = on;
    const lamp = this.set!.light;
    if (lamp) l.uLamp.value.fromArray(lamp);
    l.uLampCol.value.copy(p.lamp).multiply(p.lamp).multiplyScalar(lamp && !outside ? on : 0);
    l.uAmb.value = outside ? 150 : 21 - 19.6 * k.day;
    l.uFog.value = outside ? 0 : 0.0016 + 0.005 * spec.mist * (1 - 0.6 * k.day);
    l.uRim.value = outside ? 0.4 : k.dusk * 1.5 + 0.1 * k.day;
    // Kiểu tranh vẽ tay: tô mảng, nét mực, mây vẽ (không dùng khi nhìn từ ngoài vòm trời hay xuyên đất).
    const paint = !spec.plain && !outside && !f.through ? 1 : 0;
    l.uPaint.value = paint;
    const fu = this.post.final.uniforms;
    fu.uInk.value = paint;
    fu.uLine.value = Math.max(1, this.renderer.getPixelRatio() * 1.1);
    fu.uNear.value = this.camera.near;
    fu.uFar.value = this.camera.far;
    this.clouds.visible = paint > 0;
    const cu = this.cloudMat.uniforms;
    vec(cu.uHor).copy(hor);
    vec(cu.uZen).copy(zen);
    vec(cu.uGlow).copy(p.hd).multiplyScalar(1.25);
    vec(cu.uSun).copy(this.sunDir);
    cu.uDusk.value = k.dusk;
    cu.uK.value = 0.92 * (1 - 0.5 * k.day);

    // Nhìn từ ngoài vòm trời: bối cảnh thành mô hình đặt giữa đĩa đất.
    const grow = f.land === 'three' ? 9 : 1 + 4.5 * smooth(30, R, f.dist);
    this.props.scale.setScalar(grow);
    this.props.visible = !f.through && !(f.filter && f.fov < 9);
    if (this.set!.mirror) this.set!.mirror.visible = !outside;
    this.state.hour = ((f.hour % 24) + 24) % 24;
    this.state.sun = k.sunAlt;
    this.state.gnomon = f.gnomon;

    const inside = !outside && !f.through;
    this.mist.visible = inside && spec.mist > 0.01 && !f.gnomon;
    this.mistMat.uniforms.uK.value = spec.mist * (0.62 - 0.42 * k.day);
    this.mistMat.uniforms.uDusk.value = k.dusk;
    const dark = 1 - smooth(-9, -5, k.sunAlt);
    this.fireflies.visible = inside && spec.fireflies && this.motion && dark > 0;
    this.fireMat.uniforms.uK.value = dark;
    this.birds.visible = inside && spec.birds && this.motion && k.sunAlt > 10;
    this.birdMat.uniforms.uK.value = 0.85;
    vec(this.birdMat.uniforms.uColor).copy(p.landN);

    // Bóng đổ dưới nắng, chỉ trên đất khô.
    const moonlit = k.sunAlt < -6 && k.moonlight > 0.25;
    const lit = inside && (k.sunAlt > 2 || moonlit) && !f.filter && f.fov > 9;
    this.sunLight.castShadow = lit;
    this.catcher.visible = lit && spec.dry;
    if (lit) {
      const half = f.gnomon ? 5 : 17;
      const sc = this.sunLight.shadow.camera;
      if (sc.right !== half) {
        [sc.left, sc.right, sc.top, sc.bottom] = [-half, half, half, -half];
        sc.updateProjectionMatrix();
      }
      (this.catcher.material as THREE.ShadowMaterial).opacity = moonlit ? 0.4 * k.moonlight : 0.5 * (1 - 0.45 * k.covered);
    }
    this.hemi.intensity = outside ? 2.4 : 1 + 1.1 * k.day + 0.3 * k.dusk;
  }

  /** Vòng khoanh bán kính góc r (độ) quanh một hướng. */
  private addRing(alt: number, az: number, r: number): void {
    const d = horVec(alt, az, 1, this.v);
    this.axes(d);
    const t = Math.tan(r * DEG);
    for (let k = 0; k <= 40; k++) {
      const a = (k / 40) * 2 * Math.PI;
      const [c, s] = [t * Math.cos(a), t * Math.sin(a)];
      this.strip[3 * k] = (d.x + this.right.x * c + this.up.x * s) * R * 0.98;
      this.strip[3 * k + 1] = (d.y + this.right.y * c + this.up.y * s) * R * 0.98;
      this.strip[3 * k + 2] = (d.z + this.right.z * c + this.up.z * s) * R * 0.98;
      if (k) this.ring.add(this.strip, k - 1, this.strip, k);
    }
  }

  private tint(i: number, c: THREE.Color): void {
    this.stars.col[3 * i] = c.r;
    this.stars.col[3 * i + 1] = c.g;
    this.stars.col[3 * i + 2] = c.b;
  }

  private drawGround(f: StageFrame, outside: boolean, lens: number, dusk: number, sunUp: number, hor: THREE.Vector3, zen: THREE.Vector3): void {
    const p = this.pal;
    const water = f.land === 'sea' || f.land === 'harbour';
    const paddy = f.land === 'paddy' || f.land === 'mountain';
    const g = this.groundMat.uniforms;
    g.uKind.value = outside ? 3 : water ? 1 : paddy ? 0 : 2;
    mix3(vec(g.uNear), water ? p.waterN : p.landN, water ? p.waterD : paddy || f.land === 'three' ? p.landD : p.yardD, sunUp);
    if (!water && !paddy) vec(g.uNear).addScaledVector(zen, 1.2 * (1 - sunUp));
    mix3(vec(g.uFar), p.landN, water ? p.waterD : p.farD, sunUp);
    // Nhìn từ ngoài vòm trời: mô hình thu nhỏ nằm trên một đĩa đất sáng vừa đủ để thấy nhà cửa.
    if (outside) {
      mix3(vec(g.uNear), p.landN, p.landD, 0.5);
      mix3(vec(g.uFar), p.landN, p.waterD, 0.3);
    }
    vec(g.uHor).copy(hor);
    vec(g.uZen).copy(zen);
    vec(g.uGlow).copy(p.hd).multiplyScalar(1.25);
    g.uDusk.value = dusk;
    vec(g.uSun).copy(this.sunDir);
    vec(g.uMoon).copy(this.moonDir);
    const [sun, moon] = f.bodies;
    vec(g.uSunCol).copy(p.sun).multiplyScalar(smooth(-1, 3, sun.alt) * (1 - lens) * (1 - f.xray));
    vec(g.uMoonCol).copy(p.moon).multiplyScalar(smooth(-1, 4, moon.alt) * Math.pow((1 - Math.cos(moon.elongation * DEG)) / 2, 1.5) * (1 - 0.95 * (f.umbra?.covered ?? 0)) * (1 - smooth(-8, 2, sun.alt)));
    const lamp = this.set!.light;
    if (lamp) vec(g.uLamp).fromArray(lamp);
    vec(g.uLampCol).copy(p.lamp).multiplyScalar(lamp && !outside ? 0.75 * (1 - smooth(-5, 5, sun.alt)) : 0);
    g.uAlpha.value = f.through ? 0 : outside ? 0.82 : 1;
    const l = this.landMat.uniforms;
    mix3(vec(l.uNear), p.landN, p.landD, sunUp * 0.8).multiplyScalar(0.75);
    mix3(vec(l.uFar), p.landN, p.farD, sunUp).lerp(hor, 0.35);
    l.uAlpha.value = lens > 0.6 || f.through ? 0 : 1;
    // Nhìn từ dưới đất: đất che mọi thứ dưới chân trời. Nhìn từ ngoài: đất vẽ trước, sao dưới chân trời vẫn hiện mờ.
    this.ground.renderOrder = outside ? -19 : -5;
    this.land.renderOrder = outside ? -18 : -4;
    this.ground.position.y = -0.01;
  }

  private drawYard(f: StageFrame, outside: boolean, sunAlt: number, sunAz: number, dim: number): void {
    this.yard.visible = f.gnomon;
    for (const o of this.rulerLabels) {
      const k = Math.abs(o.at.z / TAC);
      // Nhìn xa chỉ ghi vài số; cúi sát mới ghi đủ.
      o.visible = f.gnomon && (f.dist < 2.6 ? k < 25 : k >= 20 && Math.round(k) !== 23);
    }
    if (!outside) {
      // Ban đêm, trăng sáng thay Mặt Trời mà đổ bóng.
      this.sunLight.position.copy(sunAlt < -6 ? this.moonDir : this.sunDir).multiplyScalar(45);
      this.sunLight.intensity = sunAlt > 0.5 ? 2.6 * dim : sunAlt < -6 ? 0.7 * Math.max(0, this.moonDir.y) : 0;
    }
    if (f.gnomon) {
      const lit = sunAlt > 0.5;
      this.shadow.visible = this.tip.visible = lit;
      if (lit) {
        const len = Math.min(60, GNOMON / Math.tan(sunAlt * DEG));
        const a = (sunAz + 180) * DEG; // bóng đổ ngược phía Mặt Trời
        this.shadow.position.set(0, 0.012, 0);
        this.shadow.rotation.set(-Math.PI / 2, -a, 0, 'YXZ');
        this.shadow.scale.set(0.05, Math.max(0.02, len), 1);
        this.tip.position.set(Math.sin(a) * len, 0.016, -Math.cos(a) * len);
      }
    } else if (outside) {
      this.sunLight.position.set(5, 8, 8);
      this.sunLight.intensity = 1.6;
    }
  }

  /** Vệt sao quanh thiên cực Bắc: mỗi sao đi một cung từ lúc bắt đầu đo. */
  private drawTrails(f: StageFrame): void {
    this.trail.clear();
    if (f.trailFrom !== null) {
      const span = (((f.m.lst - f.trailFrom) % 360) + 360) % 360;
      const steps = Math.max(1, Math.ceil(span / 5));
      const [sP, cP] = [Math.sin(f.lat * DEG), Math.cos(f.lat * DEG)];
      const v = f.stars.vec;
      for (let i = 0; i < f.stars.n; i++) {
        // Mọi sao thấy rõ của nửa trời Bắc; sao mờ để vết mờ, đuôi vết tan dần.
        if (v[3 * i + 2] < 0.42 || this.mags[i] > 4.4) continue;
        const glow = 0.16 + 0.62 * Math.pow(Math.max(0, 1 - Math.max(0, this.mags[i]) / 4.8), 1.3);
        for (let s = 0; s <= steps; s++) {
          const a = (f.trailFrom + (span * s) / steps) * DEG;
          const j = s % 2;
          this.toSky(v[3 * i], v[3 * i + 1], v[3 * i + 2], Math.sin(a), Math.cos(a), sP, cP, this.pair, j);
          if (!s) continue;
          this.trail.add(this.pair, 1 - j, this.pair, j);
          this.trail.shade(this.baseCol, 3 * i, glow * Math.pow((s - 1) / steps, 0.8), glow * Math.pow(s / steps, 0.8));
        }
      }
    }
    this.trail.flush();
  }

  /** Vị trí màn hình (px) của một hướng trên trời; null nếu ở sau lưng. */
  project(alt: number, az: number): { x: number; y: number } | null {
    const v = horVec(alt, az, R * 0.99, this.v).add(this.sky.position).project(this.camera);
    if (v.z > 1) return null;
    return { x: ((v.x + 1) / 2) * this.w, y: ((1 - v.y) / 2) * this.h };
  }

  /** Sao hoặc thiên thể gần điểm chạm nhất (px tính từ góc trái trên của khung). */
  pick(x: number, y: number, radius: number): StagePick | null {
    const f = this.last;
    if (!f) return null;
    let best: StagePick | null = null;
    let bestD = radius * radius;
    const test = (alt: number, az: number, bias: number, what: StagePick): void => {
      const q = this.project(alt, az);
      if (!q) return;
      const d = (q.x - x) ** 2 + (q.y - y) ** 2 + bias;
      if (d < bestD) [bestD, best] = [d, what];
    };
    f.bodies.forEach((b, i) => {
      if (b.alt > -0.5 && (i < 2 || this.planets.alpha[i - 2] > 0)) test(b.alt, b.az, 0, { body: b.id });
    });
    for (let i = 0; i < f.stars.n; i++) if (this.stars.alpha[i] > 0.15) test(f.stars.alt[i], f.stars.az[i], Math.max(0, this.mags[i]) * 4, { star: i });
    return best;
  }

  dispose(): void {
    this.disposed = true;
    for (const t of this.textures) t.dispose();
    this.faint?.geometry.dispose();
    this.faintMat.dispose();
    this.warmMat.dispose();
    this.warmTarget.dispose();
    this.jobs.clear();
    for (const g of this.landCache.values()) g.dispose();
    this.props.traverse((o) => (o as THREE.Mesh).geometry?.dispose());
    for (const m of Object.values(this.kit)) (m as THREE.Material).dispose();
    for (const s of this.segments()) s.dispose();
    this.post.dispose();
    this.renderer.dispose();
    this.renderer.forceContextLoss();
    this.renderer.domElement.remove();
    this.labelLayer.remove();
  }
}

/** Bán kính vòng khoanh (độ): vừa quanh Pleiades, và không quá nhỏ khi nhìn rộng. */
export const ringRadius = (f: { fov: number; dist: number }): number => (f.dist > R ? 4 : Math.max(1.5, f.fov * 0.042));

/** Nhóm quá nhỏ để nối: khoanh một vòng. */
export const RINGED: ReadonlySet<GroupId> = new Set<GroupId>(['tua', 'canopus', 'polaris']);
