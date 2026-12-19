// Bầu trời của một cảnh: từ Scene (nơi, ngày, giờ) tới vị trí mọi thiên thể và các số đo mà thử thách cần. Không DOM,
// không three.js, nên test có thể chơi thử mọi thử thách (stops.test.ts).

import { catalogArrays, catalogIndexByHip } from '../data/catalog';
import { computeBodies, type BodyId, type BodyState } from '../history/bodies';
import { catalogStars, type Moment, type StarSet } from '../history/model';
import { GROUPS, type GroupId } from './asterisms';
import { altAzSeparation, coveredFraction, GNOMON_TAC, lunarAt, momentAt, offsetOnSky, solarAt, type LunarState, type SolarState } from './ephem';
import { SITES, type Probe, type Scene } from './stops';

const DEG = Math.PI / 180;
const cache = new Map<GroupId, readonly number[]>();

/** Chỉ số trong danh mục của các sao thuộc một nhóm. */
export function groupStars(id: GroupId): readonly number[] {
  let g = cache.get(id);
  if (!g) cache.set(id, (g = GROUPS[id].hips.map((hip) => catalogIndexByHip(hip)).filter((i): i is number => i !== undefined)));
  return g;
}

/** Tâm của một nhóm sao trên trời. */
export function centroidOf(id: GroupId, st: StarSet): { alt: number; az: number } {
  let [x, y, z] = [0, 0, 0];
  for (const i of groupStars(id)) {
    const c = Math.cos(st.alt[i] * DEG);
    x += c * Math.sin(st.az[i] * DEG);
    y += Math.sin(st.alt[i] * DEG);
    z += c * Math.cos(st.az[i] * DEG);
  }
  return { alt: Math.atan2(y, Math.hypot(x, z)) / DEG, az: (Math.atan2(x, z) / DEG + 360) % 360 };
}

/** Một sao được coi là «sáng» khi đếm sao lạ phương Nam. */
export const BRIGHT = 3.2;

export class Sky implements Probe {
  readonly stars = catalogStars();
  readonly bodies: BodyState[] = [];
  private readonly mags = catalogArrays().mag;
  private readonly antares = catalogIndexByHip(80763)!;
  scene!: Scene;
  m!: Moment;
  solar!: SolarState;
  /** Chỉ có quanh trăng tròn. */
  lunar: LunarState | null = null;

  constructor(scene: Scene) {
    this.update(scene);
  }

  update(scene: Scene): void {
    this.scene = scene;
    this.m = momentAt(scene, scene);
    this.stars.compute(this.m, scene.lat, true);
    computeBodies(this.m, scene.lat, scene.lon, this.bodies);
    this.solar = solarAt(this.m.jdUt, scene);
    const e = this.body('moon').elongation;
    this.lunar = e > 172 && e < 188 ? lunarAt(this.m.jdUt) : null;
  }

  body(id: BodyId): BodyState {
    return this.bodies.find((b) => b.id === id)!;
  }

  where(id: GroupId | 'sun' | 'moon'): { alt: number; az: number } {
    return id === 'sun' || id === 'moon' ? this.body(id) : centroidOf(id, this.stars);
  }

  alt(id: GroupId | 'sun' | 'moon'): number {
    // Antares đứng thay cho cả vùng Scorpius.
    return id === 'scorpius' ? this.stars.alt[this.antares] : this.where(id).alt;
  }

  get sunCovered(): number {
    return coveredFraction(this.solar.sunR, this.solar.moonR, this.solar.sep);
  }

  get moonCovered(): number {
    return this.lunar?.covered ?? 0;
  }

  get shadow(): number {
    const s = this.body('sun');
    if (s.alt <= 1) return Infinity;
    // Hình chiếu của bóng lên thước Bắc - Nam.
    return (-GNOMON_TAC * Math.cos(s.az * DEG)) / Math.tan(s.alt * DEG);
  }

  get moonToTua(): number {
    const [a, b] = [this.body('moon'), this.where('tua')];
    return altAzSeparation(a.alt, a.az, b.alt, b.az);
  }

  get fresh(): number {
    const z = Math.sin(((this.scene.limitLat ?? SITES.LUOYANG.lat) - 90) * DEG);
    let n = 0;
    for (let i = 0; i < this.stars.n; i++) if (this.mags[i] <= BRIGHT && this.stars.vec[3 * i + 2] < z && this.stars.alt[i] > 0) n++;
    return n;
  }

  /** Bóng Trái Đất so với Mặt Trăng, theo mắt người đứng xem. */
  get umbra(): { right: number; up: number; umbraR: number; penumbraR: number; covered: number } | null {
    const l = this.lunar;
    if (!l) return null;
    return { ...offsetOnSky(l.moon, l.shadow, this.m, this.scene.lat), umbraR: l.umbraR, penumbraR: l.penumbraR, covered: l.covered };
  }
}
