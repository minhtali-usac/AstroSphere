// Toán của các mô hình trực quan (Phòng mô phỏng SGK). Thuần: không DOM, có kiểm thử (labs.test.ts).
//
// Vị trí thật lấy từ src/astro: hành tinh theo phần tử Kepler của JPL (planetHelio), Mặt Trăng theo Meeus (moonGeo).
// Mọi kinh độ, vĩ độ hoàng đạo ở đây là hệ hoàng đạo J2000 (cùng hệ với hai hàm trên).

import { gmstDeg, J2000 } from '../../astro/time';
import { moonGeo, planetHelio, type PlanetId } from '../../astro/planets';
import { equatorialToHorizontalInto, type Horizontal } from '../../astro/coords';
import { acosD, asinD, atan2D, clamp, cosD, norm180, norm360, sinD, type Vec3 } from '../../astro/math';

export const OBLIQUITY = 23.4393;
/** Tháng giao hội (từ Trăng mới tới Trăng mới), ngày. */
export const SYNODIC = 29.530589;
export const EARTH_R_KM = 6378.14;
export const MOON_R_KM = 1737.4;
export const AU_KM = 149597870.7;

/** Năm dùng cho mọi mô hình có ngày tháng (để số liệu là của năm học hiện tại). */
export const LAB_YEAR = 2026;

/** JD lúc 0h UT của ngày (năm, tháng 1–12, ngày). */
export const jdOf = (y: number, m: number, d: number) => Date.UTC(y, m - 1, d) / 86400000 + 2440587.5;
/** JD lúc 0h UT của ngày thứ `doy` (1 = 1/1) năm LAB_YEAR. */
export const jdOfDay = (doy: number) => jdOf(LAB_YEAR, 1, 1) + doy - 1;

/** Ngày, tháng của một JD (theo UT). */
export function dayMonth(jd: number): { d: number; m: number; y: number } {
  const t = new Date((jd - 2440587.5) * 86400000);
  return { d: t.getUTCDate(), m: t.getUTCMonth() + 1, y: t.getUTCFullYear() };
}

/** Ngày trong năm (1…365) của (ngày, tháng) năm LAB_YEAR. */
export const doyOf = (d: number, m: number) => Math.round(jdOf(LAB_YEAR, m, d) - jdOf(LAB_YEAR, 1, 1)) + 1;

// ------------------------------------------------------------------ Mặt Trời và một ngày

/** Vector xích đạo J2000 → kinh độ, vĩ độ hoàng đạo J2000 (độ) và độ dài. */
export function ecliptic(v: Vec3): { lon: number; lat: number; r: number } {
  const ce = cosD(OBLIQUITY);
  const se = sinD(OBLIQUITY);
  const x = v[0];
  const y = v[1] * ce + v[2] * se;
  const z = -v[1] * se + v[2] * ce;
  const r = Math.hypot(x, y, z);
  return { lon: norm360(atan2D(y, x)), lat: asinD(z / r), r };
}

/** (λ, β) hoàng đạo → (α, δ) xích đạo, độ. */
export function eclToEq(lon: number, lat: number): { ra: number; dec: number } {
  const ce = cosD(OBLIQUITY);
  const se = sinD(OBLIQUITY);
  const x = cosD(lat) * cosD(lon);
  const y = cosD(lat) * sinD(lon) * ce - sinD(lat) * se;
  const z = cosD(lat) * sinD(lon) * se + sinD(lat) * ce;
  return { ra: norm360(atan2D(y, x)), dec: asinD(z) };
}

/** (α, δ) → (λ, β), độ. */
export function eqToEcl(ra: number, dec: number): { lon: number; lat: number } {
  const ce = cosD(OBLIQUITY);
  const se = sinD(OBLIQUITY);
  const x = cosD(dec) * cosD(ra);
  const y = cosD(dec) * sinD(ra);
  const z = sinD(dec);
  return { lon: norm360(atan2D(y * ce + z * se, x)), lat: asinD(-y * se + z * ce) };
}

const scratchE: Vec3 = [0, 0, 0];
const scratchP: Vec3 = [0, 0, 0];

/** Mặt Trời nhìn từ Trái Đất lúc jd: kinh độ hoàng đạo, khoảng cách (AU), xích kinh, xích vĩ. */
export function sun(jd: number): { lon: number; r: number; ra: number; dec: number } {
  planetHelio('earth', jd, scratchE);
  scratchP[0] = -scratchE[0];
  scratchP[1] = -scratchE[1];
  scratchP[2] = -scratchE[2];
  const e = ecliptic(scratchP);
  const r = Math.hypot(scratchP[0], scratchP[1], scratchP[2]);
  return { lon: e.lon, r, ra: norm360(atan2D(scratchP[1], scratchP[0])), dec: asinD(scratchP[2] / r) };
}

// Bảng Mặt Trời theo ngày. Các mô hình đọc vị trí Mặt Trời hàng trăm lần mỗi khung hình (đường đi trong ngày, biểu đồ
// độ dài ngày, kéo chọn ngày): bảng nửa ngày một mốc của LAB_YEAR, tính một lần khi dùng lần đầu; giữa hai mốc nội suy
// tuyến tính (sai lệch dưới 0,001°, xem labs.test.ts). Ngoài bảng thì tính thẳng.
const TAB_STEP = 0.5;
const TAB_DAYS = 369;
let tab: { lon: Float64Array; dec: Float64Array; r: Float64Array } | null = null;

function sunTab() {
  if (tab) return tab;
  const n = TAB_DAYS / TAB_STEP + 1;
  const t = { lon: new Float64Array(n), dec: new Float64Array(n), r: new Float64Array(n) };
  const jd0 = jdOfDay(0);
  for (let i = 0; i < n; i++) {
    const s = sun(jd0 + i * TAB_STEP);
    // Kinh độ liền mạch (không nhảy từ 360° về 0°) để nội suy được.
    t.lon[i] = i ? t.lon[i - 1] + norm180(s.lon - t.lon[i - 1]) : s.lon;
    t.dec[i] = s.dec;
    t.r[i] = s.r;
  }
  return (tab = t);
}

export interface SunDay {
  lon: number;
  dec: number;
  r: number;
}

/** Mặt Trời (kinh độ hoàng đạo, xích vĩ, khoảng cách AU) lúc 0h UT ngày thứ `doy` của LAB_YEAR; `doy` có thể lẻ. */
export function sunOfDay(doy: number, out: SunDay = { lon: 0, dec: 0, r: 0 }): SunDay {
  const f = doy / TAB_STEP;
  if (!(f >= 0 && f < TAB_DAYS / TAB_STEP)) {
    const s = sun(jdOfDay(doy));
    out.lon = s.lon;
    out.dec = s.dec;
    out.r = s.r;
    return out;
  }
  const t = sunTab();
  const i = Math.floor(f);
  const k = f - i;
  out.lon = norm360(t.lon[i] + (t.lon[i + 1] - t.lon[i]) * k);
  out.dec = t.dec[i] + (t.dec[i + 1] - t.dec[i]) * k;
  out.r = t.r[i] + (t.r[i + 1] - t.r[i]) * k;
  return out;
}

/** Xích vĩ Mặt Trời ngày thứ `doy` của LAB_YEAR (lúc giữa trưa UT). */
export function sunDecOfDay(doy: number): number {
  const f = (doy + 0.5) / TAB_STEP;
  if (!(f >= 0 && f < TAB_DAYS / TAB_STEP)) return sun(jdOfDay(doy) + 0.5).dec;
  const t = sunTab();
  const i = Math.floor(f);
  return t.dec[i] + (t.dec[i + 1] - t.dec[i]) * (f - i);
}

/** Góc giờ lúc mọc/lặn (độ) của vật có xích vĩ `dec` tại vĩ độ `lat`, khi tâm ở độ cao `h0`. 0 = không mọc, 180 = không lặn. */
export function riseHourAngle(dec: number, lat: number, h0 = 0): number {
  const c = (sinD(h0) - sinD(lat) * sinD(dec)) / (cosD(lat) * cosD(dec));
  if (c >= 1) return 0;
  if (c <= -1) return 180;
  return acosD(c);
}

/** Độ cao h và phương vị A (từ Bắc qua Đông) của vật có xích vĩ `dec`, góc giờ `ha`, tại vĩ độ `lat`. */
export function altAz(dec: number, ha: number, lat: number): { alt: number; az: number } {
  const alt = asinD(sinD(lat) * sinD(dec) + cosD(lat) * cosD(dec) * cosD(ha));
  const az = norm360(atan2D(-cosD(dec) * sinD(ha), sinD(dec) * cosD(lat) - cosD(dec) * cosD(ha) * sinD(lat)));
  return { alt, az };
}

export interface DayInfo {
  /** Độ dài ban ngày (giờ), tính tâm Mặt Trời ở chân trời. */
  hours: number;
  /** Giờ Mặt Trời mọc, lặn (giờ Mặt Trời địa phương, giữa trưa = 12). NaN khi không mọc hoặc không lặn. */
  rise: number;
  set: number;
  /** Độ cao giữa trưa (độ, có thể âm). */
  noonAlt: number;
  /** Mặt Trời giữa trưa ở phía Bắc thiên đỉnh. */
  noonNorth: boolean;
  /** Phương vị lúc mọc (độ). */
  riseAz: number;
  polar: 'day' | 'night' | null;
}

export function dayInfo(lat: number, dec: number): DayInfo {
  const H = riseHourAngle(dec, lat);
  const polar = H >= 180 ? 'day' : H <= 0 ? 'night' : null;
  const noonAlt = 90 - Math.abs(lat - dec);
  return {
    hours: (2 * H) / 15,
    rise: polar ? NaN : 12 - H / 15,
    set: polar ? NaN : 12 + H / 15,
    noonAlt: polar === 'night' ? noonAlt : noonAlt,
    noonNorth: dec > lat,
    riseAz: polar ? NaN : altAz(dec, -H, lat).az,
    polar,
  };
}

/**
 * Giờ thiên văn địa phương (độ) lúc `solarHour` giờ Mặt Trời trung bình địa phương của ngày có 0h UT là `jd0`.
 * GMST(UT) + λ với UT = t − λ/15: phần kinh độ gần như triệt tiêu (còn 0,0027λ, bỏ qua).
 */
export const lstAt = (jd0: number, solarHour: number) => norm360(100.46062 + 0.98564736629 * (jd0 - J2000) + 15.04106864 * solarHour);

/** Độ cao Mặt Trời (độ) lúc `solarHour` ngày thứ `doy`, tại vĩ độ `lat` (bỏ qua phương trình thời gian). */
export function sunAltAt(lat: number, doy: number, solarHour: number): number {
  return altAz(sunDecOfDay(doy), 15 * (solarHour - 12), lat).alt;
}

// ------------------------------------------------------------------ Hành tinh nhìn từ Trái Đất

export interface Geo {
  /** Tọa độ hoàng đạo nhật tâm (AU) của Trái Đất và hành tinh, chiếu lên mặt phẳng hoàng đạo. */
  ex: number;
  ey: number;
  px: number;
  py: number;
  /** Kinh độ, vĩ độ hoàng đạo địa tâm của hành tinh (độ), khoảng cách (AU). */
  lon: number;
  lat: number;
  dist: number;
  /** Kinh độ Mặt Trời (độ). */
  sunLon: number;
  /** Góc ly giác: góc Mặt Trời – Trái Đất – hành tinh (độ), dương khi hành tinh ở phía Đông Mặt Trời (Sao Hôm). */
  elong: number;
  /** α, δ địa tâm (độ). */
  ra: number;
  dec: number;
}

const scratchG: Vec3 = [0, 0, 0];

function eclXY(v: Vec3): { x: number; y: number } {
  const ce = cosD(OBLIQUITY);
  const se = sinD(OBLIQUITY);
  return { x: v[0], y: v[1] * ce + v[2] * se };
}

export function geo(id: PlanetId, jd: number): Geo {
  planetHelio('earth', jd, scratchE);
  planetHelio(id, jd, scratchP);
  scratchG[0] = scratchP[0] - scratchE[0];
  scratchG[1] = scratchP[1] - scratchE[1];
  scratchG[2] = scratchP[2] - scratchE[2];
  const e = eclXY(scratchE);
  const p = eclXY(scratchP);
  const g = ecliptic(scratchG);
  const sunLon = norm360(atan2D(-e.y, -e.x));
  const dist = Math.hypot(scratchG[0], scratchG[1], scratchG[2]);
  const cosE = -(scratchG[0] * scratchE[0] + scratchG[1] * scratchE[1] + scratchG[2] * scratchE[2]) / (dist * Math.hypot(scratchE[0], scratchE[1], scratchE[2]));
  const sep = acosD(cosE);
  return {
    ex: e.x,
    ey: e.y,
    px: p.x,
    py: p.y,
    lon: g.lon,
    lat: g.lat,
    dist,
    sunLon,
    elong: norm180(g.lon - sunLon) >= 0 ? sep : -sep,
    ra: norm360(atan2D(scratchG[1], scratchG[0])),
    dec: asinD(scratchG[2] / dist),
  };
}

/** Lần ly giác cực đại kế tiếp (sau jd) về phía `side` (+1 Đông, −1 Tây). Trả về jd và góc. */
export function nextGreatestElongation(id: 'mercury' | 'venus', jd: number, side: 1 | -1): { jd: number; elong: number } {
  const step = id === 'mercury' ? 1 : 2;
  let prev = side * geo(id, jd).elong;
  let rising = false;
  for (let t = jd + step; t < jd + 800; t += step) {
    const v = side * geo(id, t).elong;
    if (v > prev) rising = true;
    else if (rising && v > 10) {
      // Đỉnh nằm trong [t − 2·step, t]: tìm theo bước nhỏ.
      let best = t - 2 * step;
      let bv = -Infinity;
      for (let u = t - 2 * step; u <= t; u += 0.05) {
        const w = side * geo(id, u).elong;
        if (w > bv) {
          bv = w;
          best = u;
        }
      }
      return { jd: best, elong: bv };
    }
    prev = v;
  }
  return { jd, elong: side * geo(id, jd).elong };
}

/**
 * Độ cao, phương vị của hành tinh lúc trời vừa tối (Mặt Trời ở −6°) buổi chiều (`evening`) hoặc buổi sáng,
 * nhìn từ vĩ độ `lat`, kinh độ `lon` (độ, dương về phía Đông) vào ngày có 0h UT là `jd0`.
 */
export function twilightView(id: PlanetId, jd0: number, lat: number, lon: number, evening: boolean): { planet: Horizontal; sun: Horizontal; jd: number } {
  // Giờ UT Mặt Trời qua kinh tuyến (lặp hai lần cho hội tụ).
  let jd = jd0 + 0.5 - lon / 360;
  for (let i = 0; i < 2; i++) {
    const s = sun(jd);
    const lst = norm360(gmstDeg(jd) + lon);
    jd += norm180(s.ra - lst) / 360.9856;
  }
  const s0 = sun(jd);
  const H = riseHourAngle(s0.dec, lat, -6);
  jd += ((evening ? 1 : -1) * H) / 360.9856;
  const lst = norm360(gmstDeg(jd) + lon);
  const s = sun(jd);
  const g = geo(id, jd);
  const planet: Horizontal = { alt: 0, az: 0 };
  const sunH: Horizontal = { alt: 0, az: 0 };
  equatorialToHorizontalInto(g.ra, g.dec, lat, lst, planet);
  equatorialToHorizontalInto(s.ra, s.dec, lat, lst, sunH);
  return { planet, sun: sunH, jd };
}

// ------------------------------------------------------------------ Mặt Trăng, nhật thực, nguyệt thực

export interface MoonState {
  /** Kinh độ, vĩ độ hoàng đạo của Mặt Trăng và kinh độ Mặt Trời (độ). */
  lon: number;
  lat: number;
  sunLon: number;
  /** Khoảng cách tới tâm Trái Đất (km) và tới Mặt Trời (AU). */
  dist: number;
  sunDist: number;
  /** Ly giác Mặt Trăng − Mặt Trời theo kinh độ, 0…360 (0 = Trăng mới, 180 = Trăng tròn). */
  phase: number;
}

const scratchM: Vec3 = [0, 0, 0];

export function moon(jd: number): MoonState {
  moonGeo(jd, scratchM);
  const m = ecliptic(scratchM);
  const s = sun(jd);
  return { lon: m.lon, lat: m.lat, sunLon: s.lon, dist: m.r * AU_KM, sunDist: s.r, phase: norm360(m.lon - s.lon) };
}

/** Tuổi Trăng (ngày) theo ly giác. */
export const moonAge = (phase: number) => (norm360(phase) / 360) * SYNODIC;

/** Thời điểm (jd) gần nhất sau `jd` khi ly giác bằng `target` (0 Trăng mới, 180 Trăng tròn). */
export function nextPhase(jd: number, target: number): number {
  const rate = 360 / SYNODIC;
  let t = jd + norm360(target - moon(jd).phase) / rate;
  for (let i = 0; i < 6; i++) t += norm180(target - moon(t).phase) / 12.19;
  if (t <= jd + 1e-6) return nextPhase(jd + 1, target);
  return t;
}

export type EclipseKind = 'total' | 'partial' | 'penumbral' | 'annular' | null;

export interface Shadow {
  /** Bán kính góc (độ, nhìn từ tâm Trái Đất) của Mặt Trăng, Mặt Trời, bóng tối, bóng nửa tối tại khoảng cách Mặt Trăng. */
  moonR: number;
  sunR: number;
  umbra: number;
  penumbra: number;
  /** Thị sai chân trời của Mặt Trăng (độ). */
  parallax: number;
}

export function shadow(m: MoonState): Shadow {
  const parallax = asinD(EARTH_R_KM / m.dist);
  const sunPar = asinD(EARTH_R_KM / (m.sunDist * AU_KM));
  const sunR = 0.26656 / m.sunDist;
  return {
    moonR: asinD(MOON_R_KM / m.dist),
    sunR,
    umbra: 1.02 * (parallax + sunPar - sunR),
    penumbra: 1.02 * (parallax + sunPar + sunR),
    parallax,
  };
}

/** Khoảng cách góc (độ) từ tâm Mặt Trăng tới tâm bóng Trái Đất (nguyệt thực) hoặc tới tâm Mặt Trời (nhật thực). */
export function syzygySeparation(m: MoonState, lunar: boolean): number {
  const dl = norm180(m.phase - (lunar ? 180 : 0)) * cosD(m.lat);
  return Math.hypot(dl, m.lat);
}

/** Loại nguyệt thực lúc Trăng tròn (m là trạng thái lúc đó). */
export function lunarEclipse(m: MoonState): EclipseKind {
  const sh = shadow(m);
  const d = syzygySeparation(m, true);
  if (d <= sh.umbra - sh.moonR) return 'total';
  if (d <= sh.umbra + sh.moonR) return 'partial';
  if (d <= sh.penumbra + sh.moonR) return 'penumbral';
  return null;
}

/**
 * Loại nhật thực lúc Trăng mới, nhìn từ đâu đó trên Trái Đất (gần đúng). Có nhật thực khi tâm Mặt Trăng cách tâm
 * Mặt Trời không quá (thị sai + hai bán kính); nhật thực trung tâm khi trục bóng chạm Trái Đất.
 */
export function solarEclipse(m: MoonState): EclipseKind {
  const sh = shadow(m);
  const d = syzygySeparation(m, false);
  if (d > sh.parallax + sh.sunR + sh.moonR) return null;
  if (d > sh.parallax) return 'partial';
  // Nhìn từ mặt đất dưới Mặt Trăng, Mặt Trăng gần hơn một bán kính Trái Đất nên to hơn chừng 1,7 %.
  return sh.moonR * (1 + EARTH_R_KM / m.dist) >= sh.sunR ? 'total' : 'annular';
}

export interface Eclipse {
  jd: number;
  lunar: boolean;
  kind: Exclude<EclipseKind, null>;
}

/** Lần nhật thực (`lunar` = false) hoặc nguyệt thực kế tiếp sau `jd` (tối đa 4 năm). */
export function nextEclipse(jd: number, lunar: boolean): Eclipse | null {
  let t = jd;
  for (let i = 0; i < 50; i++) {
    t = nextPhase(t + 0.01, lunar ? 180 : 0);
    const m = moon(t);
    const kind = lunar ? lunarEclipse(m) : solarEclipse(m);
    if (kind) return { jd: t, lunar, kind };
  }
  return null;
}

// ------------------------------------------------------------------ Thủy triều

/** Tỉ lệ lực gây triều của Mặt Trời so với Mặt Trăng (≈ 0,46). */
export const SUN_TIDE = 0.46;

/**
 * Độ cao nước (tương đối, triều cường lớn nhất = 1,46) tại điểm có góc `theta` trên xích đạo, khi Mặt Trăng ở góc
 * `moonAng` và Mặt Trời ở góc `sunAng` (cùng hệ góc, độ). Hai chỗ phình: phía hướng về và phía đối diện vật gây triều.
 */
export function tide(theta: number, moonAng: number, sunAng: number, moonOn = true, sunOn = true): number {
  return (moonOn ? cosD(2 * (theta - moonAng)) : 0) + (sunOn ? SUN_TIDE * cosD(2 * (theta - sunAng)) : 0);
}

/** Biên độ triều (nửa chênh lệch nước lớn – nước ròng) theo pha Trăng: lớn nhất lúc Trăng mới / tròn. */
export const tideRange = (phase: number) => Math.sqrt(1 + SUN_TIDE * SUN_TIDE + 2 * SUN_TIDE * cosD(2 * phase));

// ------------------------------------------------------------------ Hoàng đạo

/**
 * Kinh độ hoàng đạo (J2000, độ, gần đúng) nơi Mặt Trời đi vào từng chòm sao theo ranh giới IAU: 13 chòm, kể cả
 * Xà Phu. Thứ tự tăng dần từ Song Ngư → Bạch Dương.
 */
export const ZODIAC: readonly { id: string; lon: number }[] = [
  { id: 'Ari', lon: 29.1 },
  { id: 'Tau', lon: 53.5 },
  { id: 'Gem', lon: 90.1 },
  { id: 'Cnc', lon: 118.0 },
  { id: 'Leo', lon: 138.2 },
  { id: 'Vir', lon: 174.2 },
  { id: 'Lib', lon: 218.0 },
  { id: 'Sco', lon: 241.2 },
  { id: 'Oph', lon: 247.8 },
  { id: 'Sgr', lon: 266.3 },
  { id: 'Cap', lon: 299.7 },
  { id: 'Aqr', lon: 327.6 },
  { id: 'Psc', lon: 351.6 },
];

/** Chòm sao hoàng đạo chứa kinh độ `lon`. */
export function zodiacAt(lon: number): string {
  const l = norm360(lon);
  let id = 'Psc';
  for (const z of ZODIAC) if (l >= z.lon) id = z.id;
  return id;
}

/** Tâm (kinh độ giữa) của một chòm trong ZODIAC. */
export function zodiacMid(i: number): number {
  const a = ZODIAC[i].lon;
  const b = ZODIAC[(i + 1) % ZODIAC.length].lon + (i + 1 === ZODIAC.length ? 360 : 0);
  return norm360((a + b) / 2);
}

/** Nghiêng hiệu dụng của trục Trái Đất về phía Mặt Trời (độ): + bán cầu Bắc ngả về Mặt Trời. Bằng xích vĩ Mặt Trời. */
export const tiltTowardSun = (sunLon: number) => asinD(sinD(OBLIQUITY) * sinD(sunLon));

export { clamp };
