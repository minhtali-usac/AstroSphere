// «Chuyện trời Việt»: các phép tính thiên văn mà mười hai chặng dựa vào. Không DOM, không three.js (ephem.test.ts).
//
// Vị trí lấy từ astronomy-engine với ΔT của ứng dụng (src/history/bodies.ts đã thay hàm ΔT của engine khi nạp). Giờ trong
// câu chuyện luôn là giờ mặt trời trung bình tại nơi quan sát, như «Bầu trời xưa».

import { AstroTime, Body, Equator, Observer, SearchMoonPhase, Seasons, SiderealTime } from 'astronomy-engine';
import { calendarToJd, jdToCalendar } from '../astro/history';
import { acosD, clamp, DEG, RAD, tanD, type Vec3 } from '../astro/math';
import { J2000 } from '../astro/time';
import '../history/bodies'; // đặt hàm ΔT chung
import { momentOf, StarSet, type Moment } from '../history/model';
import { catalogArrays, catalogIndexByHip } from '../data/catalog';

const AU_KM = 149597870.7;
const SUN_KM = 695700;
const MOON_KM = 1737.4;
const EARTH_KM = 6378.137;

/** Nơi quan sát. */
export interface Site {
  lat: number;
  lon: number;
}

/**
 * Thời điểm của bầu trời: `day` = JD lúc nửa đêm đầu ngày (giờ địa phương trung bình), `hour` = giờ trong ngày. Hai số
 * tách rời để có thể cho ngày trôi mà giữ nguyên giờ; phần lẻ của `day` chỉ xuất hiện giữa chừng hoạt ảnh.
 */
export interface SkyTime {
  day: number;
  hour: number;
}

export const dayOf = (year: number, month: number, day: number): number => calendarToJd(year, month, day);
export const skyTime = (year: number, month: number, day: number, hour: number): SkyTime => ({ day: dayOf(year, month, day), hour });
export const jdLocalOf = (t: SkyTime): number => t.day + t.hour / 24;
export const jdUtOf = (t: SkyTime, lon: number): number => jdLocalOf(t) - lon / 360;
/** JD (UT) → thời điểm địa phương. */
export function fromJdUt(jdUt: number, lon: number): SkyTime {
  const local = jdUt + lon / 360;
  const day = Math.floor(local - 0.5) + 0.5;
  return { day, hour: (local - day) * 24 };
}

/**
 * `Moment` của «Bầu trời xưa» cho một SkyTime bất kỳ. Khi ngày đang trôi (phần lẻ khác 0) giờ sao vẫn ứng với đúng giờ đã
 * chọn, nên các sao nhích đều gần 1° mỗi ngày thay vì quay tít.
 */
export function momentAt(t: SkyTime, site: Site): Moment {
  const whole = Math.floor(t.day - 0.5) + 0.5;
  const frac = t.day - whole;
  const c = jdToCalendar(whole + 1e-6);
  const m = momentOf({
    year: c.year,
    month: c.month,
    day: Math.floor(c.day),
    hour: t.hour,
    minute: 0,
    lat: site.lat,
    lon: site.lon,
    precession: true,
    motion: true,
    deltaT: true,
  });
  if (frac > 1e-9) {
    m.lst = (m.lst + frac * 0.98564736629) % 360;
    m.jdUt += frac;
    m.jdTt += frac;
    m.jdLocal += frac;
  }
  return m;
}

const timeOf = (jdUt: number): AstroTime => new AstroTime(jdUt - J2000);

interface Seen {
  dir: Vec3;
  /** Khoảng cách (km). */
  km: number;
}

function seen(body: Body, time: AstroTime, site: Site): Seen {
  const eq = Equator(body, time, new Observer(site.lat, site.lon, 0), true, true);
  const a = eq.ra * 15 * DEG;
  const d = eq.dec * DEG;
  return { dir: [Math.cos(d) * Math.cos(a), Math.cos(d) * Math.sin(a), Math.sin(d)], km: eq.dist * AU_KM };
}

const dot = (a: Vec3, b: Vec3): number => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
/** Góc giữa hai hướng (độ), chính xác cả khi rất nhỏ. */
export function angleBetween(a: Vec3, b: Vec3): number {
  const x = a[1] * b[2] - a[2] * b[1];
  const y = a[2] * b[0] - a[0] * b[2];
  const z = a[0] * b[1] - a[1] * b[0];
  return Math.atan2(Math.hypot(x, y, z), dot(a, b)) * RAD;
}

/** Phần diện tích đĩa bán kính r bị đĩa bán kính R che khi hai tâm cách nhau d. */
export function coveredFraction(r: number, R: number, d: number): number {
  if (d >= r + R) return 0;
  if (d <= Math.abs(R - r)) return R >= r ? 1 : (R * R) / (r * r);
  const a = r * r * Math.acos(clamp((d * d + r * r - R * R) / (2 * d * r), -1, 1));
  const b = R * R * Math.acos(clamp((d * d + R * R - r * r) / (2 * d * R), -1, 1));
  const c = 0.5 * Math.sqrt(Math.max(0, (-d + r + R) * (d + r - R) * (d - r + R) * (d + r + R)));
  return (a + b - c) / (Math.PI * r * r);
}

export interface SolarState {
  /** Khoảng cách góc giữa hai tâm (độ). */
  sep: number;
  sunR: number;
  moonR: number;
  /** Phần diện tích đĩa Mặt Trời bị che, 0..1. */
  covered: number;
}

/** Mặt Trời và Mặt Trăng nhìn từ một nơi. */
export function solarAt(jdUt: number, site: Site): SolarState {
  const time = timeOf(jdUt);
  const sun = seen(Body.Sun, time, site);
  const moon = seen(Body.Moon, time, site);
  const sunR = Math.asin(SUN_KM / sun.km) * RAD;
  const moonR = Math.asin(MOON_KM / moon.km) * RAD;
  const sep = angleBetween(sun.dir, moon.dir);
  return { sep, sunR, moonR, covered: coveredFraction(sunR, moonR, sep) };
}

/** Tìm x trong [a, b] cho f nhỏ nhất (hàm một đáy): chia khoảng theo tỉ số vàng. */
export function minimize(f: (x: number) => number, a: number, b: number, eps = 1e-6): number {
  const g = (Math.sqrt(5) - 1) / 2;
  let [x1, x2] = [b - g * (b - a), a + g * (b - a)];
  let [f1, f2] = [f(x1), f(x2)];
  while (b - a > eps) {
    if (f1 < f2) [b, x2, f2, x1] = [x2, x1, f1, x2 - g * (x2 - a)];
    else [a, x1, f1, x2] = [x1, x2, f2, x1 + g * (b - x1)];
    // Tính lại điểm mới (một trong hai).
    [f1, f2] = [f(x1), f(x2)];
  }
  return (a + b) / 2;
}

export interface SolarPeak extends SolarState {
  jdUt: number;
}

/** Lúc Mặt Trăng che nhiều nhất quanh kỳ sóc gần jdUt (±5 giờ). */
export function solarPeak(jdUt: number, site: Site): SolarPeak {
  let best = jdUt;
  let bestSep = Infinity;
  for (let k = -20; k <= 20; k++) {
    const jd = jdUt + k / 96;
    const { sep } = solarAt(jd, site);
    if (sep < bestSep) [best, bestSep] = [jd, sep];
  }
  const jd = minimize((x) => solarAt(x, site).sep, best - 1 / 48, best + 1 / 48, 1e-5);
  return { jdUt: jd, ...solarAt(jd, site) };
}

export interface LunarState {
  /** Tâm bóng Trái Đất nhìn từ tâm Trái Đất (hướng đối Mặt Trời) và tâm Mặt Trăng, hệ xích đạo của thời điểm. */
  shadow: Vec3;
  moon: Vec3;
  sep: number;
  moonR: number;
  umbraR: number;
  penumbraR: number;
  /** Phần diện tích đĩa Mặt Trăng nằm trong bóng tối, 0..1. */
  covered: number;
}

/** Mặt Trăng và bóng Trái Đất (nhìn từ tâm Trái Đất: nguyệt thực giống nhau ở mọi nơi thấy Mặt Trăng). */
export function lunarAt(jdUt: number): LunarState {
  const time = timeOf(jdUt);
  const sun = geocentric(Body.Sun, time);
  const moon = geocentric(Body.Moon, time);
  const shadow: Vec3 = [-sun.dir[0], -sun.dir[1], -sun.dir[2]];
  const sunR = Math.asin(SUN_KM / sun.km) * RAD;
  const moonR = Math.asin(MOON_KM / moon.km) * RAD;
  const px = (Math.asin(EARTH_KM / moon.km) + Math.asin(EARTH_KM / sun.km)) * RAD;
  // Khí quyển Trái Đất làm bóng rộng thêm khoảng 2 % (quy ước thường dùng trong các bảng nguyệt thực).
  const umbraR = 1.02 * (px - sunR);
  const penumbraR = 1.02 * (px + sunR);
  const sep = angleBetween(shadow, moon.dir);
  return { shadow, moon: moon.dir, sep, moonR, umbraR, penumbraR, covered: coveredFraction(moonR, umbraR, sep) };
}

function geocentric(body: Body, time: AstroTime): Seen {
  const s = seen(body, time, { lat: 0, lon: 0 });
  // Engine chỉ cho tọa độ nhìn từ mặt đất: cộng lại vectơ của người đứng trên xích đạo, kinh độ 0 (hướng = giờ sao Greenwich).
  const gast = SiderealTime(time) * 15 * DEG;
  const v: Vec3 = [s.dir[0] * s.km + EARTH_KM * Math.cos(gast), s.dir[1] * s.km + EARTH_KM * Math.sin(gast), s.dir[2] * s.km];
  const km = Math.hypot(v[0], v[1], v[2]);
  return { dir: [v[0] / km, v[1] / km, v[2] / km], km };
}

export interface LunarEclipse {
  peak: number;
  /** Mặt Trăng bắt đầu và thôi chạm bóng tối (JD UT). */
  begin: number;
  end: number;
  /** Bắt đầu và kết thúc pha toàn phần; null nếu chỉ một phần. */
  totalBegin: number | null;
  totalEnd: number | null;
  covered: number;
}

/** Nguyệt thực (có pha bóng tối) gần jdUt nhất trong ±1 ngày, hoặc null. */
export function lunarEclipse(jdUt: number): LunarEclipse | null {
  let best = jdUt;
  let bestSep = Infinity;
  for (let k = -48; k <= 48; k++) {
    const jd = jdUt + k / 48;
    const { sep } = lunarAt(jd);
    if (sep < bestSep) [best, bestSep] = [jd, sep];
  }
  const peak = minimize((x) => lunarAt(x).sep, best - 1 / 24, best + 1 / 24, 1e-5);
  const at = lunarAt(peak);
  if (at.sep >= at.umbraR + at.moonR) return null;
  const cross = (edge: (s: LunarState) => number, dir: 1 | -1): number => {
    let [a, b] = [peak, peak + (dir * 4) / 24];
    for (let i = 0; i < 40; i++) {
      const mid = (a + b) / 2;
      const s = lunarAt(mid);
      if (s.sep < edge(s)) a = mid;
      else b = mid;
    }
    return (a + b) / 2;
  };
  const outer = (s: LunarState) => s.umbraR + s.moonR;
  const inner = (s: LunarState) => s.umbraR - s.moonR;
  const total = at.sep < inner(at);
  return {
    peak,
    begin: cross(outer, -1),
    end: cross(outer, 1),
    totalBegin: total ? cross(inner, -1) : null,
    totalEnd: total ? cross(inner, 1) : null,
    covered: at.covered,
  };
}

/** Các kỳ sóc (hoặc vọng) từ jdUt trở đi. */
export function moonPhases(jdUt: number, count: number, phase: 0 | 180): number[] {
  const out: number[] = [];
  let t = timeOf(jdUt);
  for (let i = 0; i < count; i++) {
    const hit = SearchMoonPhase(phase, t, 40);
    if (!hit) break;
    out.push(hit.ut + J2000);
    t = hit.AddDays(20);
  }
  return out;
}

/** Đông chí thật của một năm (JD UT). */
export const winterSolstice = (year: number): number => Seasons(year).dec_solstice.ut + J2000;
export const summerSolstice = (year: number): number => Seasons(year).jun_solstice.ut + J2000;

// ---------------------------------------------------------------- Cây biểu
/** Cây biểu 8 thước = 80 tấc. */
export const GNOMON_TAC = 80;

/** Bóng lúc giữa trưa, tính bằng tấc: dương = ngả về Bắc, âm = ngả về Nam. */
export const noonShadow = (lat: number, sunDec: number): number => GNOMON_TAC * tanD(lat - sunDec);

/** Vĩ độ suy ra từ bóng giữa trưa hạ chí ngả về Nam `south` tấc, với độ nghiêng hoàng đạo eps. */
export const latitudeFromSouthShadow = (south: number, eps: number): number => eps - Math.atan(south / GNOMON_TAC) * RAD;

/** 1 độ cổ Trung Hoa = 360/365,25 độ. */
export const oldDegrees = (x: number): number => (x * 360) / 365.25;

// ---------------------------------------------------------------- Sao
/** Tập sao nhỏ lấy từ danh mục theo số HIP, có chuyển động riêng. */
export function starsByHip(hips: readonly number[]): StarSet {
  const c = catalogArrays();
  const idx = hips.map((hip) => {
    const i = catalogIndexByHip(hip);
    if (i === undefined) throw new Error(`HIP ${hip}`);
    return i;
  });
  return new StarSet(
    idx.map((i) => c.ra[i]),
    idx.map((i) => c.dec[i]),
    hips as number[],
  );
}

/** Góc (độ) giữa hai điểm trên trời theo độ cao và phương vị. */
export function altAzSeparation(alt1: number, az1: number, alt2: number, az2: number): number {
  const s = Math.sin(alt1 * DEG) * Math.sin(alt2 * DEG) + Math.cos(alt1 * DEG) * Math.cos(alt2 * DEG) * Math.cos((az1 - az2) * DEG);
  return acosD(s);
}

/** Giờ Mặt Trời thật sự qua kinh tuyến (giữa trưa của cây biểu), trong giờ mặt trời trung bình. */
export function apparentNoon(day: number, site: Site): number {
  const offset = (hour: number): number => {
    const m = momentAt({ day, hour }, site);
    const eq = Equator(Body.Sun, timeOf(m.jdUt), new Observer(site.lat, site.lon, 0), true, true);
    return ((((m.lst - eq.ra * 15 + 540) % 360) + 360) % 360) - 180;
  };
  let [a, b] = [11.5, 12.5];
  for (let i = 0; i < 24; i++) {
    const mid = (a + b) / 2;
    if (offset(mid) < 0) a = mid;
    else b = mid;
  }
  return (a + b) / 2;
}

/** Độ lệch nhỏ giữa hai hướng xích đạo, chiếu lên hai trục của mắt nhìn (độ): sang phải và lên trên. */
export function offsetOnSky(from: Vec3, to: Vec3, m: Moment, lat: number): { right: number; up: number } {
  const a = toHorizon(from, m, lat);
  const b = toHorizon(to, m, lat);
  const h = Math.hypot(a[0], a[2]);
  // Đông, thiên đỉnh, Nam: phải = hướng nhìn × thiên đỉnh.
  const right: Vec3 = [-a[2] / h, 0, a[0] / h];
  const up: Vec3 = [right[1] * a[2] - right[2] * a[1], right[2] * a[0] - right[0] * a[2], right[0] * a[1] - right[1] * a[0]];
  const d: Vec3 = [b[0] - a[0], b[1] - a[1], b[2] - a[2]];
  return { right: dot(d, right) * RAD, up: dot(d, up) * RAD };
}

function toHorizon(v: Vec3, m: Moment, lat: number): Vec3 {
  const [sT, cT] = [Math.sin(m.lst * DEG), Math.cos(m.lst * DEG)];
  const [sP, cP] = [Math.sin(lat * DEG), Math.cos(lat * DEG)];
  const X = v[0] * cT + v[1] * sT;
  return [-(v[0] * sT - v[1] * cT), sP * v[2] + cP * X, -(v[2] * cP - X * sP)];
}
