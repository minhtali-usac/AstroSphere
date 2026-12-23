// Đồng hồ «Trời thật» (docs/realtime-core.md): từ thời điểm tuyệt đối của trạng thái tới vị trí biểu kiến.
//
// Ở chế độ «Mô hình» (clock = 'teach') mọi tọa độ là J2000 và bầu trời chỉ quay theo gst, như trước. Ở chế độ
// «Trời thật» (clock = 'sky') `time` là nguồn duy nhất: gst = GAST(time), sunDate = ngày của time theo múi giờ, và
// tọa độ hiển thị là tọa độ thật của ngày (tuế sai + chương động), độ cao có khúc xạ khi bật «Khí quyển».
// Không DOM, không three.js: dùng chung cho cảnh 3D (gói tải động) và các bảng (gói khởi động).

import { refraction, rotateRaDec, sunJ2000, type RaDec } from './astro/apparent';
import type { Mat3 } from './astro/math';
import { precessionMatrix } from './astro/precession';
import { gmstContDeg } from './astro/time';
import type { AppState, Store } from './state';

type SkyRuntime = typeof import('./skyRuntime');
let rt: SkyRuntime | null = null;
/** Gói tính của «Trời thật» khi đã tải (null trước đó). */
export const skyRuntime = (): SkyRuntime | null => rt;
/** Tải gói tính của «Trời thật» (một lần). */
export function loadSkyRuntime(): Promise<SkyRuntime> {
  return import('./skyRuntime').then((m) => {
    rt = m;
    mTime = NaN; // ma trận của ngày: thêm chương động
    return m;
  });
}

/** JD (UT) của một thời điểm tính bằng mili giây UTC. */
export const jdOfMs = (ms: number): number => ms / 86400000 + 2440587.5;
/** Tốc độ quay của bầu trời: độ GAST trong một mili giây. */
export const SIDEREAL_DEG_PER_MS = 360.98564736629 / 86400000;

/** Ngày YYYY-MM-DD của thời điểm `ms` theo múi giờ `tzMin` (phút, Đông dương). */
export function isoDateOf(ms: number, tzMin: number): string {
  return new Date(ms + tzMin * 60000).toISOString().slice(0, 10);
}

/** Múi giờ của máy (phút, Đông dương) tại thời điểm `ms`. */
export const deviceTz = (ms = Date.now()): number => -new Date(ms).getTimezoneOffset();

/** Các trường suy ra từ `time` ở chế độ «Trời thật». */
export function skyClockPatch(time: number, tzMin: number): Pick<AppState, 'time' | 'gst' | 'sunDate'> {
  const jd = jdOfMs(time);
  return { time, gst: gmstContDeg(jd) + (rt ? rt.equationOfEquinoxes(jd) : 0), sunDate: isoDateOf(time, tzMin) };
}

export const isSky = (s: AppState): boolean => s.clock === 'sky';
/** Độ cao hiển thị có khúc xạ không (chỉ ở «Trời thật» khi bật «Khí quyển»). */
export const refracts = (s: AppState): boolean => s.clock === 'sky' && s.toggles.refraction;

// Ma trận J2000 → của ngày: tính lại khi thời điểm đổi quá 1 phút (tuế sai + chương động đổi < 0,002″ trong 1 phút).
let mTime = NaN;
let mCache: Mat3 = [1, 0, 0, 0, 1, 0, 0, 0, 1];
export function dateMatrix(time: number): Mat3 {
  if (!(Math.abs(time - mTime) < 60000)) {
    mTime = time;
    mCache = rt ? rt.ofDateMatrix(jdOfMs(time)) : precessionMatrix(jdOfMs(time));
  }
  return mCache;
}

/** Tọa độ hiển thị của một hướng J2000: của ngày ở «Trời thật», giữ nguyên ở «Mô hình». Ghi vào `out`. */
export function toDisplay(s: AppState, ra: number, dec: number, out: RaDec): RaDec {
  if (s.clock !== 'sky') {
    out.ra = ra;
    out.dec = dec;
    return out;
  }
  return rotateRaDec(dateMatrix(s.time), ra, dec, out);
}

/** Độ cao hiển thị: độ cao thật cộng khúc xạ khi bật «Khí quyển». */
export const displayAlt = (s: AppState, alt: number): number => (refracts(s) ? alt + refraction(alt) : alt);

/** Độ cao thật lúc mọc/lặn dùng cho giờ mọc lặn: −0,5667° (khúc xạ ở chân trời), Mặt Trời thêm bán kính 0,2667°. */
export const horizonAlt = (s: AppState, sun = false): number => (refracts(s) ? (sun ? -0.8333 : -0.5667) : 0);

// ---------------------------------------------------------------- Mặt Trăng và hành tinh

export const SKY_BODY_IDS = ['moon', 'mercury', 'venus', 'mars', 'jupiter', 'saturn'] as const;
export type SkyBodyId = (typeof SKY_BODY_IDS)[number];

export interface SkyBody {
  id: 'sun' | SkyBodyId;
  /** Hướng J2000 nhìn từ nơi quan sát (có thị sai), độ. */
  ra: number;
  dec: number;
  /** Khoảng cách (AU). */
  distAu: number;
  /** Cấp sao biểu kiến. */
  mag: number;
  /** Phần đĩa được chiếu sáng, 0–1. */
  illum: number;
  /** Chỉ Mặt Trăng: hiệu kinh độ hoàng đạo với Mặt Trời (0 = trăng non, 180 = trăng tròn), độ. */
  elong: number;
}

/**
 * Kết quả lịch thiên văn dùng chung cho cảnh 3D và các bảng. Gói tính (astronomy-engine, chung với «Bầu trời xưa»)
 * chỉ tải khi vào «Trời thật» lần đầu; trước đó `ready` = false, Mặt Trời dùng công thức gần đúng sunJ2000.
 */
export const ephem = {
  ready: false,
  time: NaN,
  lat: NaN,
  lon: NaN,
  /** Tăng mỗi lần tính lại, để khung nhìn biết khi nào cần đặt lại thiên thể. */
  version: 0,
  sun: null as SkyBody | null,
  bodies: [] as SkyBody[],
};

export const bodyOf = (id: SkyBodyId): SkyBody | undefined => ephem.bodies.find((b) => b.id === id);

/** Hướng J2000 của Mặt Trời: ở «Trời thật» theo `time` (lịch thiên văn nếu đã tải), ở «Mô hình» lúc 12h UT của sunDate. */
export function sunDirJ2000(s: AppState, out: RaDec): RaDec {
  if (s.clock === 'sky') {
    if (ephem.ready && ephem.sun) {
      out.ra = ephem.sun.ra;
      out.dec = ephem.sun.dec;
      return out;
    }
    return sunJ2000(jdOfMs(s.time), out);
  }
  const [y, m, d] = s.sunDate.split('-').map(Number);
  return sunJ2000(jdOfMs(Date.UTC(y, (m || 1) - 1, d || 1, 12)), out);
}

/** Tính lại lịch thiên văn khi thời điểm đổi quá 10 s (Mặt Trăng đi ≈ 5″) hoặc khi đổi nơi quan sát. */
const EPHEM_STEP_MS = 10000;


/**
 * Hướng J2000 của Mặt Trời hoặc một thiên thể tại thời điểm `time` khác (cho giờ mọc lặn). Mặt Trời dùng sunJ2000 khi
 * chưa tải lịch thiên văn; trả về false nếu chưa có cách tính.
 */
export function bodyAt(id: 'sun' | SkyBodyId, time: number, lat: number, lon: number, out: RaDec): boolean {
  if (rt) {
    rt.skyBodyAt(id, jdOfMs(time), lat, lon, out);
    return true;
  }
  if (id !== 'sun') return false;
  sunJ2000(jdOfMs(time), out);
  return true;
}

/**
 * Tải gói tính của «Trời thật» khi cần và giữ `ephem` theo trạng thái. Gọi TRƯỚC khi các khung nhìn đăng ký với store,
 * để lần tính lại chạy trước lần vẽ của cùng một thay đổi. Khi gói vừa tải xong: `resync` tính lại gst, rồi `onChange`.
 */
export function bindEphem(store: Store, resync: () => void, onChange: () => void): void {
  let loading = false;
  const all: SkyBody[] = [];
  const update = (s: AppState) => {
    if (s.clock !== 'sky') return;
    if (!rt) {
      if (loading) return;
      loading = true;
      loadSkyRuntime().then(
        () => {
          ephem.ready = true;
          resync(); // gst có thêm phương trình điểm xuân phân; các khung nhìn vẽ lại theo store
          update(store.state);
          onChange();
        },
        (err) => {
          // Ngoại tuyến khi gói chưa vào bộ nhớ đệm: Mặt Trời vẫn có (sunJ2000), Mặt Trăng và hành tinh ẩn.
          console.error(err);
          loading = false;
        },
      );
      return;
    }
    if (Math.abs(s.time - ephem.time) < EPHEM_STEP_MS && s.lat === ephem.lat && s.lon === ephem.lon) return;
    rt.skyBodies(jdOfMs(s.time), s.lat, s.lon, all);
    ephem.time = s.time;
    ephem.lat = s.lat;
    ephem.lon = s.lon;
    // `compute` ghi vào cùng các đối tượng mỗi lần (thứ tự: Mặt Trời rồi SKY_BODY_IDS), nên chỉ gán một lần.
    if (!ephem.sun) {
      ephem.sun = all[0];
      ephem.bodies = all.slice(1);
    }
    ephem.version++;
  };
  store.subscribe((s) => update(s));
  update(store.state);
}

// ---------------------------------------------------------------- Định dạng giờ

const p2 = (n: number) => String(n).padStart(2, '0');

/** "15:04" (hoặc "15:04:05") theo múi giờ `tz` (phút). */
export function fmtClock(ms: number, tz: number, seconds = false): string {
  const d = new Date(ms + tz * 60000);
  return `${p2(d.getUTCHours())}:${p2(d.getUTCMinutes())}${seconds ? `:${p2(d.getUTCSeconds())}` : ''}`;
}

/** "UTC+7", "UTC−3:30". */
export function fmtTz(tz: number): string {
  const a = Math.abs(tz);
  return `UTC${tz < 0 ? '−' : '+'}${Math.floor(a / 60)}${a % 60 ? `:${p2(a % 60)}` : ''}`;
}
