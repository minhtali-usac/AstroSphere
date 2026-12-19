// Sân khấu 3D của «Chuyện trời Việt»: một bầu trời duy nhất cho cả mười hai chặng. Máy ảnh đứng ở mắt người xem, có thể
// phóng vào tận đĩa Mặt Trời, hạ xuống cây biểu, hoặc lùi hẳn ra ngoài để nhìn cả vòm trời; mọi thứ là cùng một cảnh, nên
// không có hình nào vẽ sẵn: sao, Mặt Trời, Mặt Trăng, bóng nắng và bóng Trái Đất đều đặt theo số vừa tính (src/story).
//
// Vẽ theo yêu cầu: session gọi draw(); không có vòng lặp riêng. Đất, nhà, thuyền và vân đĩa Mặt Trăng là minh hoạ.

import * as THREE from 'three';
import { LineMaterial } from 'three/addons/lines/LineMaterial.js';
import { LineSegments2 } from 'three/addons/lines/LineSegments2.js';
import { LineSegmentsGeometry } from 'three/addons/lines/LineSegmentsGeometry.js';
import { CSS2DObject, CSS2DRenderer } from 'three/addons/renderers/CSS2DRenderer.js';
import { bvToRgb, catalogArrays, catalogIndexByHip } from '../../data/catalog';
import { BODY_IDS, type BodyId, type BodyState } from '../../history/bodies';
import { limitingMagnitude, type Moment, type StarSet } from '../../history/model';
import { GROUPS, type GroupId } from '../../story/asterisms';
import { coveredFraction } from '../../story/ephem';
import { centroidOf, groupStars } from '../../story/sky';
import { COLORS } from '../colors';
import { horVec } from '../frames';
import { cssColor, loadUsui, pointSet, put, touch, type PointSet } from '../history/parts';
import { createStarMaterial, sizeForMagnitude } from '../starMaterial';
import { buildLandscape, type LandKind } from './landscape';
import { glowMaterial, groundMaterial, landMaterial, moonMaterial, skyMaterial, sunMaterial } from './shaders';

const R = 400;
const DEG = Math.PI / 180;
/** Cây biểu 8 thước cao 2 đơn vị (≈ 2 m), vừa tầm với Usui-chan. */
const GNOMON = 2;
const TAC = GNOMON / 80;
const MAX_LABELS = 26;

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
  stars: StarSet;
  bodies: readonly BodyState[];
  sunR: number;
  moonR: number;
  umbra: UmbraState | null;
  land: LandKind;
  /** Nhóm sao được khoanh và nhóm được vẽ đường nối. */
  show: readonly GroupId[];
  draw: readonly GroupId[];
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
  private n = 0;

  constructor(private readonly max: number, color: string, width: number, opacity: number) {
    this.buf = new THREE.InstancedInterleavedBuffer(new Float32Array(max * 6), 6, 1);
    this.buf.setUsage(THREE.DynamicDrawUsage);
    this.geom.setAttribute('instanceStart', new THREE.InterleavedBufferAttribute(this.buf, 3, 0));
    this.geom.setAttribute('instanceEnd', new THREE.InterleavedBufferAttribute(this.buf, 3, 3));
    this.geom.instanceCount = 0;
    this.material = new LineMaterial({ color: new THREE.Color(color).getHex(), linewidth: width, transparent: true, opacity, depthTest: false, depthWrite: false });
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

  flush(): void {
    this.geom.instanceCount = this.n;
    this.line.visible = this.n > 0;
    if (this.n) this.buf.needsUpdate = true;
  }

  dispose(): void {
    this.geom.dispose();
    this.material.dispose();
  }
}

export class StoryStage {
  private readonly renderer: THREE.WebGLRenderer;
  private readonly labelRenderer = new CSS2DRenderer();
  private readonly scene = new THREE.Scene();
  private readonly camera = new THREE.PerspectiveCamera(50, 1, 0.05, 4000);
  /** Mọi thứ trên trời: đi theo máy ảnh khi nhìn từ mặt đất, để hướng luôn đúng. */
  private readonly sky = new THREE.Group();
  private readonly starMat = createStarMaterial();
  private readonly stars: PointSet;
  private readonly planets: PointSet;
  private readonly mags: ArrayLike<number>;
  private readonly baseCol: Float32Array;
  private readonly skyMat = skyMaterial();
  private readonly groundMat = groundMaterial(R);
  private readonly landMat = landMaterial();
  private readonly sunMat = sunMaterial();
  private readonly glowMat = glowMaterial();
  private readonly moonMat = moonMaterial();
  private readonly ground: THREE.Mesh;
  private readonly land: THREE.Mesh;
  private readonly sun: THREE.Mesh;
  private readonly glow: THREE.Mesh;
  private readonly moon: THREE.Mesh;
  private readonly figure = new Segments(64, COLORS.figure, 2.4, 0.95);
  private readonly ring = new Segments(120, COLORS.figure, 1.8, 0.85);
  private readonly equator = new Segments(180, COLORS.equator, 1.4, 0.7);
  private readonly ecliptic = new Segments(180, COLORS.ecliptic, 1.4, 0.8);
  private readonly limit = new Segments(180, COLORS.neverRise, 2, 0.85);
  private readonly arc = new Segments(90, COLORS.azimuth, 2.4, 1);
  private readonly trail = new Segments(4200, COLORS.figure, 1.2, 0.5);
  private readonly yard = new THREE.Group();
  private readonly shadow: THREE.Mesh;
  private readonly tip: THREE.Mesh;
  private readonly sunLight = new THREE.DirectionalLight(COLORS.zenith, 2.6);
  private readonly person = new THREE.Group();
  private readonly labels: CSS2DObject[] = [];
  /** Vị trí trên màn hình của các tên đã đặt trong khung hình này. */
  private readonly spots = new Float32Array(128);
  private readonly axis = new THREE.Vector3();
  private readonly rulerLabels: CSS2DObject[] = [];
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
    yardD: raw('--story-yard-day'),
    sun: raw('--sgk-sun'),
    moon: raw('--sgk-moon'),
    blood: raw('--sgk-blood'),
  };
  // Đồ nháp, dùng lại giữa các lần vẽ.
  private readonly strip = new Float32Array(3 * 181);
  private readonly pair = new Float32Array(6);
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
  private insetX = 0;
  private modelAsked = false;
  private disposed = false;

  /** ends: chữ ghi hướng ở hai đầu thước đo bóng. */
  constructor(host: HTMLElement, ends: { n: string; s: string }) {
    this.renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    this.renderer.shadowMap.enabled = true;
    this.scene.background = cssColor('--bg', '#0a0a0a');
    const dom = this.renderer.domElement;
    dom.className = 'story-gl';
    dom.setAttribute('aria-hidden', 'true');
    this.labelRenderer.domElement.className = 'label-layer';
    host.append(dom, this.labelRenderer.domElement);

    const dome = new THREE.Mesh(new THREE.SphereGeometry(R * 1.02, 48, 32), this.skyMat);
    dome.renderOrder = -20;
    dome.frustumCulled = false;
    this.ground = new THREE.Mesh(new THREE.CircleGeometry(R, 96), this.groundMat);
    this.ground.rotation.x = -Math.PI / 2;
    this.land = new THREE.Mesh(new THREE.BufferGeometry(), this.landMat);
    this.land.frustumCulled = false;
    const quad = new THREE.PlaneGeometry(2.1, 2.1);
    this.sun = new THREE.Mesh(quad, this.sunMat);
    this.glow = new THREE.Mesh(quad, this.glowMat);
    this.moon = new THREE.Mesh(quad, this.moonMat);
    this.glow.renderOrder = -13;
    this.sun.renderOrder = -12;
    this.moon.renderOrder = -11;
    for (const d of [this.sun, this.glow, this.moon]) {
      d.matrixAutoUpdate = false;
      d.frustumCulled = false;
    }

    const cat = catalogArrays();
    this.mags = cat.mag;
    this.starMat.depthTest = false;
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
    this.sky.add(dome, this.glow, this.sun, this.moon);
    this.scene.add(this.sky, this.ground, this.land, this.yard, this.person);

    // Sân đo bóng: cây biểu, thước khuê nằm dọc Bắc - Nam (vạch mỗi tấc), bóng.
    const ink = cssColor('--story-shadow', '#1a1410');
    const pole = new THREE.Mesh(new THREE.BoxGeometry(0.045, GNOMON, 0.045), new THREE.MeshLambertMaterial({ color: cssColor('--story-gnomon', '#8a5a2b') }));
    pole.position.y = GNOMON / 2;
    const ruler = new THREE.Mesh(new THREE.PlaneGeometry(0.26, 8), new THREE.MeshBasicMaterial({ color: cssColor('--story-ruler', '#cbb98f') }));
    ruler.rotation.x = -Math.PI / 2;
    ruler.position.y = 0.004;
    const ticks: number[] = [];
    for (let k = -160; k <= 160; k++) {
      const len = k % 10 === 0 ? 0.26 : k % 5 === 0 ? 0.18 : 0.1;
      ticks.push(0.13, 0.007, k * TAC, 0.13 - len, 0.007, k * TAC);
    }
    const tg = new THREE.BufferGeometry();
    tg.setAttribute('position', new THREE.Float32BufferAttribute(ticks, 3));
    const marks = new THREE.LineSegments(tg, new THREE.LineBasicMaterial({ color: ink }));
    const strip = new THREE.PlaneGeometry(1, 1);
    strip.translate(0, 0.5, 0);
    this.shadow = new THREE.Mesh(strip, new THREE.MeshBasicMaterial({ color: ink, transparent: true, opacity: 0.75, depthWrite: false }));
    this.tip = new THREE.Mesh(new THREE.CircleGeometry(0.028, 24), new THREE.MeshBasicMaterial({ color: cssColor('--accent', '#f26522') }));
    this.tip.rotation.x = -Math.PI / 2;
    const catcher = new THREE.Mesh(new THREE.PlaneGeometry(14, 14), new THREE.ShadowMaterial({ opacity: 0.34 }));
    catcher.rotation.x = -Math.PI / 2;
    catcher.position.y = 0.002;
    catcher.receiveShadow = true;
    // Trời và đất vẽ ở lượt trong suốt, nên mọi thứ đứng trên sân cũng phải vào lượt đó, sau chúng.
    [ruler, marks, catcher, this.shadow, this.tip, pole].forEach((o, i) => {
      o.renderOrder = i + 1;
      (o.material as THREE.Material).transparent = true;
      this.yard.add(o);
    });
    for (const k of [-80, -60, -40, -20, -10, -5, 5, 10, 20, 40, 60, 80]) {
      const o = makeLabel('lbl lbl--catalog story-lbl--ruler', String(Math.abs(k)));
      o.position.set(0.24, 0, k * TAC);
      this.rulerLabels.push(o);
      this.yard.add(o);
    }
    for (const [text, dir] of [[ends.n, -1], [ends.s, 1]] as const) {
      for (const k of [23, 92]) {
        const o = makeLabel('lbl lbl--dir', text);
        o.position.set(0.24, 0, dir * k * TAC);
        this.rulerLabels.push(o);
        this.yard.add(o);
      }
    }
    this.sunLight.castShadow = true;
    this.sunLight.shadow.mapSize.set(1024, 1024);
    const sc = this.sunLight.shadow.camera;
    [sc.left, sc.right, sc.top, sc.bottom, sc.near, sc.far] = [-3, 3, 3, -3, 0.5, 24];
    this.scene.add(this.sunLight, this.sunLight.target, new THREE.HemisphereLight(COLORS.zenith, COLORS.grid, 1.5));

    for (let i = 0; i < MAX_LABELS; i++) {
      const o = makeLabel('lbl', '');
      o.visible = false;
      this.labels.push(o);
      this.sky.add(o);
    }
  }

  private segments(): Segments[] {
    return [this.trail, this.equator, this.ecliptic, this.limit, this.figure, this.ring, this.arc];
  }

  get canvas(): HTMLCanvasElement {
    return this.renderer.domElement;
  }

  /** Phần đáy và phần trái (px) bị khung lời dẫn che; cảnh được đẩy đi để tâm nhìn nằm giữa phần còn trống. */
  resize(w: number, h: number, inset: number, insetX: number): void {
    this.w = Math.max(120, Math.floor(w));
    this.h = Math.max(120, Math.floor(h));
    this.inset = inset;
    this.insetX = insetX;
    this.renderer.setSize(this.w, this.h);
    this.labelRenderer.setSize(this.w, this.h);
    if (this.last) this.draw(this.last);
  }

  private setLand(kind: LandKind): void {
    if (this.landKind === kind) return;
    this.landKind = kind;
    let g = this.landCache.get(kind);
    if (!g) this.landCache.set(kind, (g = buildLandscape(kind, R * 0.96)));
    this.land.geometry = g;
  }

  private askModel(): void {
    if (this.modelAsked) return;
    this.modelAsked = true;
    loadUsui(GNOMON * 0.78)
      .then((model) => {
        if (this.disposed) return;
        model.traverse((o) => {
          o.castShadow = true;
          o.renderOrder = 8;
          if (o instanceof THREE.Mesh) for (const m of [o.material].flat() as THREE.Material[]) m.transparent = true;
        });
        this.person.add(model);
        if (this.last) this.draw(this.last);
      })
      .catch(() => {
        /* không có người cũng không sao */
      });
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

  draw(f: StageFrame): void {
    if (this.disposed) return;
    this.last = f;
    if (!this.w) return;
    const outside = f.dist > R;

    // ------------------------------------------------ Máy ảnh
    const aspect = this.w / this.h;
    // Khung dọc (điện thoại): góc nhìn tính theo chiều hẹp, nới một phần để cảnh không quá chật.
    const half = Math.tan((f.fov / 2) * DEG);
    let tan = aspect < 1 ? half / Math.pow(aspect, 0.75) : half;
    // Nhìn từ ngoài: cả vòm trời phải lọt vào phần màn hình còn trống (trừ khung lời dẫn và thanh trên).
    if (outside) {
      const free = Math.max(160, Math.min(this.w - this.insetX, this.h - this.inset - 110));
      tan = Math.max(tan, (R / Math.sqrt(f.dist * f.dist - R * R)) * 1.06 * (this.h / free));
    }
    this.camera.fov = (2 * Math.atan(tan)) / DEG;
    this.camera.aspect = aspect;
    this.camera.setViewOffset(this.w, this.h, -this.insetX / 2, this.inset / 2, this.w, this.h);
    horVec(f.alt, f.az, 1, this.look);
    this.camera.position.set(-this.look.x * f.dist, f.ty - this.look.y * f.dist, -this.look.z * f.dist);
    this.camera.lookAt(this.v.copy(this.camera.position).add(this.look));
    this.camera.updateMatrixWorld();
    if (outside) this.sky.position.set(0, 0, 0);
    else this.sky.position.copy(this.camera.position);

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

    this.drawGround(f, outside, lens, dusk, smooth(-8, 10, sun.alt) * dim, hor);

    // ------------------------------------------------ Nhãn
    let n = 0;
    const label = (text: string, at: THREE.Vector3, cls: string, cy: number): void => {
      if (n >= this.labels.length) return;
      const o = this.labels[n++];
      if (o.element.textContent !== text) o.element.textContent = text;
      if (o.element.className !== cls) o.element.className = cls;
      o.position.copy(at);
      // Hai tên sát nhau trên màn hình: tên đến sau nằm xuống dưới, tên nữa thì lên cao hơn.
      const s = this.axis.copy(at).project(this.camera);
      const [x, y] = [(s.x * this.w) / 2, (s.y * this.h) / 2];
      let near = 0;
      if (cy > 1) for (let i = 0; i < n - 1; i++) if (Math.abs(this.spots[2 * i] - x) < 80 && Math.abs(this.spots[2 * i + 1] - y) < 26) near++;
      this.spots[2 * (n - 1)] = cy > 1 ? x : 1e6;
      this.spots[2 * (n - 1) + 1] = y;
      o.center.set(0.5, near === 1 ? -0.9 : near > 1 ? cy + 1.2 : cy);
      o.visible = true;
    };

    // ------------------------------------------------ Sao
    const limit = Math.max(limitingMagnitude(sun.alt), -3 + 9 * Math.max(f.xray, outside ? 1 : 0)) - 4 * lens;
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

    // Đường nối và vòng khoanh của các nhóm sao.
    this.figure.clear();
    for (const id of f.draw) {
      for (const [a, b] of GROUPS[id].segs) {
        const ia = catalogIndexByHip(a);
        const ib = catalogIndexByHip(b);
        if (ia !== undefined && ib !== undefined) this.figure.add(S.pos, ia, S.pos, ib);
      }
    }
    this.figure.material.opacity = 0.9 * groupFade;
    this.figure.flush();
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
      if (text && (outside || f.through || b.alt > 0.5)) label(text, this.v.copy(d).multiplyScalar(reach), 'lbl lbl--star story-lbl', outside ? 2 : 2.6);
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
      label(f.arc.text, horVec(f.arc.alt / 2, f.arc.az, R * 0.985, this.v), 'lbl lbl--star story-lbl--arc', 0.5);
    }
    this.arc.flush();
    this.drawTrails(f);

    for (const l of f.labels) {
      if (l.alt < -0.6 && !outside) continue;
      label(l.text, horVec(l.alt, l.az, R * 0.985, this.v), l.cls === 'dir' ? 'lbl lbl--dir' : l.cls === 'soft' ? 'lbl lbl--catalog' : 'lbl lbl--star story-lbl', l.cls ? 0.5 : 1.7);
    }
    for (let i = n; i < this.labels.length; i++) this.labels[i].visible = false;

    this.drawYard(f, outside, sun.alt, sun.az, dim);

    const pr = this.renderer.getPixelRatio();
    this.starMat.uniforms.uPixelRatio.value = pr;
    this.starMat.uniforms.uBelowDim.value = outside ? 0.45 : 1;
    this.renderer.render(this.scene, this.camera);
    this.labelRenderer.render(this.scene, this.camera);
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

  private drawGround(f: StageFrame, outside: boolean, lens: number, dusk: number, sunUp: number, hor: THREE.Vector3): void {
    this.setLand(f.land);
    const p = this.pal;
    const water = f.land === 'sea' || f.land === 'harbour';
    const paddy = f.land === 'paddy' || f.land === 'mountain';
    const g = this.groundMat.uniforms;
    g.uKind.value = water ? 1 : paddy ? 0 : 2;
    mix3(vec(g.uNear), water ? p.waterN : p.landN, water ? p.waterD : paddy ? p.landD : p.yardD, sunUp);
    mix3(vec(g.uFar), p.landN, water ? p.waterD : p.farD, sunUp);
    vec(g.uSky).copy(hor).lerp(p.hd, dusk * 0.45);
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
    this.person.visible = f.gnomon || outside;
    for (const o of this.rulerLabels) {
      const k = Math.abs(o.position.z / TAC);
      // Nhìn xa chỉ ghi vài số; cúi sát mới ghi đủ.
      o.visible = f.gnomon && (f.dist < 2.6 ? k < 25 : k >= 20 && Math.round(k) !== 23);
    }
    if (this.person.visible) this.askModel();
    if (f.gnomon) {
      this.person.scale.setScalar(1);
      this.person.position.set(-1.7, 0, -1.15);
      this.person.rotation.y = 0.9;
      const lit = sunAlt > 0.5;
      this.shadow.visible = this.tip.visible = lit;
      if (lit) {
        const len = Math.min(60, GNOMON / Math.tan(sunAlt * DEG));
        const a = (sunAz + 180) * DEG; // bóng đổ ngược phía Mặt Trời
        this.shadow.position.set(0, 0.012, 0);
        this.shadow.rotation.set(-Math.PI / 2, -a, 0, 'YXZ');
        this.shadow.scale.set(0.05, Math.max(0.02, len), 1);
        this.tip.position.set(Math.sin(a) * len, 0.016, -Math.cos(a) * len);
        this.sunLight.position.copy(this.sunDir).multiplyScalar(10);
      }
      this.sunLight.intensity = lit ? 2.6 * dim : 0;
    } else if (outside) {
      this.person.scale.setScalar(44);
      this.person.position.set(0, 0, 0);
      this.person.rotation.y = f.lat >= 0 ? Math.PI : 0;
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
        if (v[3 * i + 2] < 0.78 || this.mags[i] > 3.6) continue;
        for (let s = 0; s <= steps; s++) {
          const a = (f.trailFrom + (span * s) / steps) * DEG;
          const j = s % 2;
          this.toSky(v[3 * i], v[3 * i + 1], v[3 * i + 2], Math.sin(a), Math.cos(a), sP, cP, this.pair, j);
          if (s) this.trail.add(this.pair, 1 - j, this.pair, j);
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
    for (const g of this.landCache.values()) g.dispose();
    for (const s of this.segments()) s.dispose();
    this.renderer.dispose();
    this.renderer.forceContextLoss();
    this.renderer.domElement.remove();
    this.labelRenderer.domElement.remove();
  }
}

/** Bán kính vòng khoanh (độ): vừa quanh Pleiades, và không quá nhỏ khi nhìn rộng. */
export const ringRadius = (f: { fov: number; dist: number }): number => (f.dist > R ? 4 : Math.max(1.5, f.fov * 0.042));

/** Nhóm quá nhỏ để nối: khoanh một vòng. */
export const RINGED: ReadonlySet<GroupId> = new Set<GroupId>(['tua', 'canopus', 'polaris']);

function makeLabel(cls: string, text: string): CSS2DObject {
  const el = document.createElement('div');
  el.className = cls;
  el.textContent = text;
  return new CSS2DObject(el);
}
