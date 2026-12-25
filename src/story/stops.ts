// Kịch bản của «Chuyện trời Việt»: mười hai chặng, mỗi chặng là một chuỗi nhịp (beat). Ở đây chỉ có cảnh và điều kiện của
// thử thách; lời dẫn nằm trong src/i18n/story.*.json, cùng thứ tự nhịp (text.test.ts kiểm). Cảnh của một nhịp là phần thay đổi so với
// nhịp trước, nên nhảy tới bất kỳ nhịp nào cũng dựng lại được.

import type { LandKind } from '../scene/story/landscape';
import type { BodyId } from '../history/bodies';
import type { ArtId, GroupId } from './asterisms';
import { apparentNoon, dayOf, fromJdUt, moonPhases, solarPeak, summerSolstice, winterSolstice, type Site, type SolarPeak } from './ephem';

/** Mức tin cậy của tư liệu: A chứng cứ gốc, B nghiên cứu có dẫn nguồn, C giả thuyết, D truyền thuyết. */
/** Ba lớp bầu trời tách riêng, và sử liệu của giáo sĩ. */
export type Layer = 'folk' | 'court' | 'peoples' | 'west';
/** Bộ tên dùng cho nhãn sao: không trộn tên của lớp này vào chuyện của lớp kia. */
export type NameSet = 'kinh' | 'cach1' | 'cach2' | 'muong' | 'cham' | 'van' | 'duong' | 'nay';
export type PlaceId = 'delta' | 'muongbi' | 'luoyang' | 'road' | 'khutuc' | 'giaochau' | 'sea' | 'thanglong' | 'nuocman' | 'hue' | 'anywhere';

export interface Scene {
  lat: number;
  lon: number;
  day: number;
  hour: number;
  az: number;
  alt: number;
  fov: number;
  /** 0 = đứng tại chỗ; vài đơn vị = cạnh cây biểu; trên 400 = nhìn cả vòm trời từ bên ngoài. */
  dist: number;
  ty: number;
  /** Chỗ đứng của máy quay (m, về phía Đông và phía Nam): để lia và tiến lùi trong bối cảnh. */
  px: number;
  pz: number;
  xray: number;
  place: PlaceId;
  land: LandKind;
  follow: 'sun' | 'moon' | GroupId | null;
  show: GroupId[];
  draw: GroupId[];
  /** Đồ hình trải lên các sao. */
  art: ArtId[];
  names: NameSet;
  bodies: BodyId[];
  equator: boolean;
  ecliptic: boolean;
  limitLat: number | null;
  gnomon: boolean;
  filter: boolean;
  /** Nhìn xuyên mặt đất (khi Mặt Trời ở dưới chân trời mà vẫn cần so vị trí). */
  through: boolean;
  trailFrom: number | null;
  /** Trời tự xoay từ `hour` tới giờ này như phim tua nhanh, vết sao dài dần; null = đứng yên. */
  spin: number | null;
  arc: 'pole' | 'sun' | 'moon' | GroupId | null;
  pin: GroupId | null;
}

/** Số đo của cảnh hiện tại, cho thử thách và dòng số liệu. */
export interface Probe {
  scene: Scene;
  alt(id: GroupId | 'sun' | 'moon'): number;
  /** Phần Mặt Trời, Mặt Trăng bị che (0..1). */
  sunCovered: number;
  moonCovered: number;
  /** Bóng giữa trưa (tấc): dương ngả Bắc, âm ngả Nam. */
  shadow: number;
  /** Trăng cách Tua Rua (độ). */
  moonToTua: number;
  /** Số sao sáng (cấp ≤ 3,2) đang ở trên chân trời mà nơi so sánh không bao giờ thấy. */
  fresh: number;
}

export type ReadId = 'tua' | 'both' | 'moonTua' | 'century' | 'shadow' | 'fresh' | 'sunCover' | 'moonCover' | 'polaris' | 'clocks';
export type PanelId = 'calendars' | 'latitudes' | 'clocks';

export interface Dial {
  kind: 'dial';
  min: number;
  max: number;
  step: number;
  start: number;
  /** Giá trị đáp án (nút «Chỉ giúp mình»). */
  answer: number;
  apply(v: number): Partial<Scene>;
  /** seen: khoảng đã kéo qua. */
  done(v: number, p: Probe, seen: { min: number; max: number }): boolean;
  read: ReadId;
}

export type Act =
  | { kind: 'find'; group: GroupId; after?: Partial<Scene> }
  | { kind: 'choice'; right: number | null; after?: Partial<Scene>; ms?: number; glide?: boolean }
  | Dial
  /** Chuyển qua lại giữa vài cách nhìn; xong khi đã xem hết. */
  | { kind: 'switch'; options: Partial<Scene>[] }
  /** Chọn hai trong mười hai kỳ sóc năm 1817. */
  | { kind: 'syzygy' };

export interface Beat {
  scene?: Partial<Scene>;
  /** Thời lượng chuyển cảnh (ms). */
  ms?: number;
  /** Cho ngày, giờ, vĩ độ trôi theo (mặc định: đổi ngày hay nơi thì mờ dần rồi sang cảnh mới). */
  glide?: boolean;
  act?: Act;
  panel?: PanelId;
  /** Tiếng vang lên khi nhịp bắt đầu. */
  cue?: 'gong' | 'drum' | 'bell';
  /** Khi nhịp này khác lớp chung của chặng. */
  layer?: Layer;
  /** Ảnh hiện vật hiện bên cạnh suốt nhịp này (khoá của `photo` trong story.*.json). */
  photo?: 'doi' | 'ruong' | 'cua' | 'bang' | 'kieu' | 'dnntc' | 'dvsktt' | 'lich1944' | 'mmphe';
}

export interface Stop {
  id: StopId;
  layer: Layer;
  /** Vị trí trên dòng thời gian (năm); null = chuyện truyền đời, không có năm. */
  year: number | null;
  /** Cảnh mở: chỗ máy quay bắt đầu trước khi lướt tới nhịp đầu tiên. */
  open?: Partial<Scene>;
  base: Partial<Scene>;
  beats: Beat[];
}

export const STOP_IDS = ['tuarua', 'cay', 'muong', 'bamoc', 'nhatnam', 'nam724', 'nam1188', 'nam1448', 'nam1620', 'nam1817', 'docuc', 'nam1881'] as const;
export type StopId = (typeof STOP_IDS)[number];

const DELTA: Site = { lat: 20.9, lon: 106 };
const MUONG: Site = { lat: 20.6, lon: 105.2 };
const THANGLONG: Site = { lat: 21.03, lon: 105.85 };
const HUE: Site = { lat: 16.47, lon: 107.58 };
/** Nước Mặn, gần Quy Nhơn. */
const NUOCMAN: Site = { lat: 13.83, lon: 109.14 };
const LUOYANG: Site = { lat: 34.6, lon: 112.4 };
export const SITES = { DELTA, MUONG, THANGLONG, HUE, NUOCMAN, LUOYANG } as const;
export const BEIJING_LON = 116.39;

export const DEFAULT_SCENE: Scene = {
  ...DELTA,
  day: dayOf(1901, 6, 20),
  hour: 4.3,
  az: 70,
  alt: 14,
  fov: 55,
  dist: 0,
  ty: 1.6,
  px: 0,
  pz: 0,
  xray: 0,
  place: 'delta',
  land: 'paddy',
  follow: null,
  show: [],
  draw: [],
  art: [],
  names: 'kinh',
  bodies: [],
  equator: false,
  ecliptic: false,
  limitLat: null,
  gnomon: false,
  filter: false,
  through: false,
  trailFrom: null,
  spin: null,
  arc: null,
  pin: null,
};

/** Mười hai ngày mồng Một của năm Đinh Sửu (1817): kỳ sóc và lúc Mặt Trăng tới gần Mặt Trời nhất khi nhìn từ Huế. */
export const newMoons1817 = (): SolarPeak[] => moonPhases(dayOf(1817, 2, 10), 12, 0).map((jd) => solarPeak(jd, HUE));

/** Nhìn cả vòm trời từ bên ngoài, từ phía Nam. */
const OUTSIDE: Partial<Scene> = { dist: 1150, ty: 20, fov: 46, az: 350, alt: -20, xray: 1, follow: null, arc: null };
const INSIDE: Partial<Scene> = { dist: 0, ty: 1.6, xray: 0 };
/** Cạnh cây biểu, nhìn từ phía Đông Nam; Bắc ở bên phải. */
const YARD: Partial<Scene> = { gnomon: true, land: 'yard', dist: 4.6, ty: 0.75, az: 292, alt: -14, fov: 46, follow: null, arc: null };
const YARD_CLOSE: Partial<Scene> = { dist: 1.9, ty: 0.08, az: 285, alt: -38, fov: 42 };
const CLOSE_SUN: Partial<Scene> = { follow: 'sun', fov: 1.5, filter: true };
const CLOSE_MOON: Partial<Scene> = { follow: 'moon', fov: 1.7 };

/** Tối đầu tiên Tua Rua chìm hẳn trong ráng chiều ở đồng bằng Bắc Bộ, năm 1901 (độ cao dưới 5° lúc trời tối). */
export const TUA_LOST = dayOf(1901, 5, 3);

/** Rằm quanh mùa thu, đông năm 1896. */
export const MUONG_MOONS = moonPhases(dayOf(1896, 7, 20), 7, 180).map((jd) => fromJdUt(jd, MUONG.lon).day);
/** Số đêm trước Đông chí mà năm 1000 Tua Rua đối diện Mặt Trời. */
export const MUONG_NIGHTS = 44;
const beforeSolstice = (year: number): number => fromJdUt(winterSolstice(Math.round(year)), MUONG.lon).day - MUONG_NIGHTS;

const SOLSTICE_442 = fromJdUt(summerSolstice(442), 106).day;
const NOON_442 = apparentNoon(SOLSTICE_442, { lat: 30, lon: 106 });
const NEWYEAR_60 = dayOf(60, 2, 20);

export const STOPS: readonly Stop[] = [
  {
    id: 'tuarua',
    layer: 'folk',
    year: null,
    base: { ...DELTA, place: 'delta', land: 'paddy', day: dayOf(1901, 6, 20), hour: 4.25, az: 78, alt: 13, fov: 52 },
    open: { az: 76, alt: 1, fov: 38, px: -1.5 },
    beats: [
      { act: { kind: 'find', group: 'tua', after: { show: ['tua'], fov: 34, az: 70, alt: 15 } } },
      { scene: { day: dayOf(1901, 3, 4), hour: 19.3, az: 284, alt: 46, fov: 66, show: ['tua'] } },
      { scene: { day: dayOf(1901, 5, 1), alt: 14, az: 290, fov: 54 }, glide: true, ms: 9000 },
      {
        scene: { day: dayOf(1901, 5, 12) },
        glide: true,
        ms: 2500,
        act: { kind: 'choice', right: 1, after: { day: dayOf(1901, 5, 19), hour: 8, follow: 'sun', fov: 26, xray: 1, bodies: ['sun'] }, ms: 2600 },
      },
      {
        scene: { day: dayOf(1901, 5, 12), hour: 4.25, az: 68, alt: 11, fov: 44, xray: 0, follow: null, bodies: [] },
        act: {
          kind: 'dial',
          min: 0,
          max: 60,
          step: 1,
          start: 9,
          answer: 39,
          apply: (v) => ({ day: TUA_LOST + v }),
          done: (_v, p) => p.alt('tua') >= 5,
          read: 'tua',
        },
      },
      { photo: 'ruong', scene: { day: dayOf(1901, 6, 16), az: 74, alt: 8, fov: 46 }, glide: true, ms: 4000 },
      { scene: { fov: 20, az: 69, alt: 13 } },
      { scene: { day: dayOf(1901, 6, 22), fov: 58, alt: 15, az: 80 }, glide: true, ms: 3000 },
    ],
  },
  {
    id: 'cay',
    layer: 'folk',
    year: null,
    base: { ...DELTA, place: 'delta', land: 'paddy', day: dayOf(1901, 12, 20), hour: 20.5, az: 105, alt: 34, fov: 62 },
    open: { az: 138, alt: 2, fov: 46 },
    beats: [
      { act: { kind: 'find', group: 'cay', after: { show: ['cay'], draw: ['cay', 'ruong'], fov: 44, alt: 38 } } },
      { photo: 'cua', scene: { follow: 'ba', fov: 30, show: ['ba'], draw: ['cay', 'ruong'] } },
      // Đầu xuân, trước bình minh: Thần còn ở phía Đông, mặt và ngực úp về phía chân trời.
      { scene: { day: dayOf(1902, 2, 10), hour: 4.6, follow: null, az: 140, alt: 30, fov: 48, show: ['phong'], draw: ['phong', 'tam'], art: ['thannong'] } },
      // Cũng giờ ấy, hơn một tháng sau (vừa qua trăng non, Ngân Hà rõ): hình đã xoay dựng lên ở phía Nam.
      { scene: { day: dayOf(1902, 3, 14), az: 171, alt: 38, fov: 56, show: ['phong', 'vi'], draw: ['phong', 'tam', 'vi'], art: ['thannong', 'vit'] }, glide: true, ms: 12000 },
      { scene: { day: dayOf(1902, 10, 10), hour: 18.6, az: 224, alt: 25, fov: 52 } },
      {
        photo: 'bang',
        scene: { day: dayOf(1902, 3, 14), hour: 4.6, fov: 54, az: 171, alt: 39 },
        act: {
          kind: 'switch',
          options: [
            { names: 'cach1', show: ['phong', 'tam', 'vi'], draw: ['phong', 'tam', 'vi'], art: ['thannong', 'vit'] },
            { names: 'cach2', show: ['phong', 'tam', 'vi'], draw: ['phong', 'tam', 'vi'], art: ['vit'] },
          ],
        },
      },
      { layer: 'court', scene: { ...OUTSIDE, place: 'delta', day: dayOf(1902, 3, 1), hour: 22, names: 'van', show: ['orion', 'scorpius'], draw: ['cay', 'ruong', 'phong', 'tam', 'vi'], art: [] }, ms: 2600 },
      {
        layer: 'court',
        act: {
          kind: 'dial',
          min: 0,
          max: 24,
          step: 0.1,
          start: 22,
          answer: 2,
          apply: (v) => ({ hour: v }),
          done: (_v, _p, seen) => seen.max - seen.min >= 15,
          read: 'both',
        },
      },
      { photo: 'kieu', layer: 'court', scene: { hour: 1 }, glide: true, ms: 2400 },
      { scene: { ...INSIDE, day: dayOf(1901, 12, 20), hour: 21.5, az: 120, alt: 48, fov: 64, names: 'kinh', show: ['cay'], draw: ['cay', 'ruong'] } },
    ],
  },
  {
    id: 'muong',
    layer: 'peoples',
    year: null,
    base: { ...MUONG, place: 'muongbi', land: 'mountain', names: 'muong', day: dayOf(1896, 11, 20), hour: 19.5, az: 78, alt: 22, fov: 60 },
    open: { az: 92, alt: 0, fov: 38 },
    beats: [
      { photo: 'doi' },
      { scene: { show: ['tua'], bodies: ['moon'], day: dayOf(1896, 11, 18), hour: 21, az: 85, alt: 42, fov: 70 } },
      { scene: { day: dayOf(1896, 11, 22) }, glide: true, ms: 8000 },
      {
        scene: { ...OUTSIDE, ecliptic: true, day: MUONG_MOONS[0], hour: 19.5, az: 300, alt: -22 },
        act: {
          kind: 'dial',
          min: 0,
          max: 6,
          step: 1,
          start: 0,
          answer: 4,
          apply: (v) => ({ day: MUONG_MOONS[Math.round(v)] }),
          done: (_v, p) => p.moonToTua < 5,
          read: 'moonTua',
        },
      },
      {
        scene: { ...INSIDE, ecliptic: false, bodies: [], day: beforeSolstice(1000), hour: 21, az: 80, alt: 36, fov: 62, arc: 'tua' },
        act: {
          kind: 'dial',
          min: 1000,
          max: 2000,
          step: 20,
          start: 1000,
          answer: 2000,
          apply: (v) => ({ day: beforeSolstice(v) }),
          done: (v) => v >= 1960,
          read: 'century',
        },
      },
      { photo: 'dnntc', scene: { day: dayOf(1896, 11, 20), hour: 20, arc: null, bodies: ['moon'], follow: 'tua', fov: 34 } },
      { scene: { follow: null, az: 84, alt: 30, fov: 66 } },
    ],
  },
  {
    id: 'bamoc',
    layer: 'peoples',
    year: null,
    base: { ...DELTA, ...OUTSIDE, place: 'anywhere', land: 'three', day: dayOf(1901, 2, 10), hour: 21, show: ['tua', 'orion', 'scorpius'], draw: [], names: 'kinh' },
    open: { dist: 2300, alt: -6, az: 335 },
    beats: [
      {},
      { act: { kind: 'switch', options: [{ names: 'kinh' }, { names: 'muong', show: ['tua'] }, { names: 'cham', show: ['tua', 'orion', 'scorpius'] }] } },
      { scene: { names: 'kinh', show: ['tua', 'orion', 'scorpius'] }, act: { kind: 'choice', right: 0 } },
      { scene: { day: dayOf(1902, 2, 10) }, glide: true, ms: 16000 },
      { scene: { az: 330, alt: -14 }, ms: 3000 },
    ],
  },
  {
    id: 'nhatnam',
    layer: 'court',
    year: 442,
    base: { ...LUOYANG, ...YARD, place: 'luoyang', day: NEWYEAR_60, hour: apparentNoon(NEWYEAR_60, LUOYANG), names: 'nay' },
    open: { dist: 9, ty: 1.2, alt: -5, az: 300, fov: 52 },
    beats: [
      {},
      { act: { kind: 'choice', right: 1 } },
      {
        scene: { ...YARD_CLOSE, lat: 34.6, lon: 106, day: SOLSTICE_442, hour: NOON_442, place: 'road' },
        act: {
          kind: 'dial',
          min: 0,
          max: 19,
          step: 0.1,
          start: 0,
          answer: 16.7,
          apply: (v) => ({ lat: 34.6 - v }),
          done: (_v, p) => Math.abs(p.shadow + 8) < 0.45,
          read: 'shadow',
        },
      },
      { scene: { ...YARD, lat: 17.9, place: 'khutuc' }, ms: 2200 },
      { scene: { gnomon: false, dist: 0, ty: 1.6, day: dayOf(500, 12, 20), hour: 20.5, az: 0, alt: 16, fov: 58, arc: 'pole', trailFrom: 19, spin: 29 }, ms: 2200 },
      {
        scene: { ...YARD, ...YARD_CLOSE, arc: null, trailFrom: null, spin: null, place: 'road', day: SOLSTICE_442, hour: NOON_442, lat: 23.4 },
        act: {
          kind: 'dial',
          min: 0,
          max: 6,
          step: 0.05,
          start: 0,
          answer: 2.05,
          apply: (v) => ({ lat: 23.4 - v }),
          done: (_v, p) => Math.abs(p.shadow + 3.2) < 0.15,
          read: 'shadow',
        },
      },
      { scene: { ...YARD, lat: 21.03, place: 'giaochau' }, ms: 2200 },
    ],
  },
  {
    id: 'nam724',
    layer: 'court',
    year: 724,
    base: { lat: 20.6, lon: 106.9, place: 'sea', land: 'sea', day: dayOf(724, 9, 18), hour: 4.6, az: 165, alt: 14, fov: 58, names: 'duong' },
    open: { az: 208, alt: 8, fov: 66 },
    beats: [
      { act: { kind: 'find', group: 'canopus', after: { show: ['canopus'], arc: 'canopus', az: 168, alt: 13, fov: 36 } } },
      { scene: { show: ['canopus'], arc: 'canopus', az: 165, alt: 14, fov: 58 } },
      {
        scene: { arc: null, show: [], day: dayOf(724, 3, 10), hour: 23.6, az: 176, alt: 15, fov: 64, limitLat: 34.6, lat: 34.6, place: 'road' },
        act: {
          kind: 'dial',
          min: 0,
          max: 14,
          step: 0.2,
          start: 0,
          answer: 14,
          apply: (v) => ({ lat: 34.6 - v }),
          done: (v) => v >= 13.4,
          read: 'fresh',
        },
      },
      { scene: { lat: 20.6, place: 'sea', limitLat: null, day: dayOf(724, 9, 18), hour: 5, az: 178, alt: 14, fov: 60 } },
      { layer: 'folk', scene: { day: dayOf(725, 1, 14), names: 'kinh', az: 186, fov: 50 }, glide: true, ms: 9000, act: { kind: 'find', group: 'liet', after: { show: ['liet'], draw: ['liet'], az: 189, fov: 36 } } },
      { layer: 'folk', scene: { show: ['liet'], draw: ['liet'], az: 182, fov: 56 } },
    ],
  },
  {
    id: 'nam1188',
    layer: 'court',
    year: 1188,
    base: { ...THANGLONG, place: 'thanglong', land: 'citadel', day: dayOf(1188, 8, 24), hour: 9.9, az: 112, alt: 33, fov: 82, bodies: [] },
    open: { az: 118, alt: 5, fov: 44 },
    beats: [
      {},
      {
        scene: { ...CLOSE_SUN },
        ms: 2600,
        act: {
          kind: 'dial',
          min: 9.2,
          max: 12.2,
          step: 1 / 60,
          start: 9.9,
          answer: 10.63,
          apply: (v) => ({ hour: v }),
          done: (_v, p) => p.sunCovered > 0.93,
          read: 'sunCover',
        },
      },
      { photo: 'dvsktt', cue: 'drum', scene: { hour: 10.63, follow: null, filter: false, az: 116, alt: 12, fov: 62 }, ms: 2600 },
      { panel: 'calendars', act: { kind: 'choice', right: 2 } },
      { panel: 'calendars' },
      { scene: { hour: 12.3, alt: 14, fov: 66 }, glide: true, ms: 5000 },
    ],
  },
  {
    id: 'nam1448',
    layer: 'court',
    year: 1448,
    base: { ...THANGLONG, place: 'thanglong', land: 'citadel', day: dayOf(1448, 9, 13), hour: 4.35, az: 262, alt: 13, fov: 50, bodies: ['moon'] },
    open: { az: 268, alt: 2, fov: 40 },
    beats: [
      { cue: 'drum', act: { kind: 'choice', right: null } },
      {
        scene: { hour: 4.4 },
        act: {
          kind: 'dial',
          min: 4.4,
          max: 5.9,
          step: 1 / 60,
          start: 4.4,
          answer: 5.28,
          apply: (v) => ({ hour: v }),
          done: (_v, p) => p.moonCovered > 0.044,
          read: 'moonCover',
        },
      },
      { scene: { hour: 5.28, ...CLOSE_MOON, bodies: [] }, ms: 2600 },
      { scene: { follow: null, az: 264, alt: 8, fov: 46, bodies: ['moon'] }, ms: 1800 },
      { photo: 'dvsktt', scene: { hour: 5.83 }, glide: true, ms: 7000 },
      {},
    ],
  },
  {
    id: 'nam1620',
    layer: 'west',
    year: 1620,
    base: { ...NUOCMAN, place: 'nuocman', land: 'harbour', day: dayOf(1620, 12, 9), hour: 22.5, az: 92, alt: 14, fov: 62 },
    open: { az: 84, alt: 3, fov: 44 },
    beats: [
      {},
      { scene: { az: 62, alt: 60, fov: 70, bodies: ['moon'] }, ms: 2600, act: { kind: 'choice', right: 1, after: { follow: 'moon', fov: 6 } } },
      {
        scene: { ...CLOSE_MOON, bodies: [], hour: 22.5 },
        ms: 2400,
        act: {
          kind: 'dial',
          min: 22.5,
          max: 26.5,
          step: 1 / 60,
          start: 22.5,
          answer: 24.55,
          apply: (v) => ({ hour: v }),
          done: (_v, p) => p.moonCovered > 0.999,
          read: 'moonCover',
        },
      },
      { cue: 'gong', scene: { hour: 24.55, follow: null, az: 84, alt: 6, fov: 54 }, ms: 3000 },
      { scene: { follow: 'moon', fov: 34 }, ms: 3000 },
      { scene: { hour: 26.4, fov: 1.9 }, glide: true, ms: 9000 },
      { scene: { follow: null, fov: 64, az: 88, alt: 18, hour: 26.6 }, ms: 2600 },
    ],
  },
  {
    id: 'nam1817',
    layer: 'court',
    year: 1817,
    base: { ...HUE, place: 'hue', land: 'hue', day: dayOf(1815, 3, 9), hour: 19.2, az: 122, alt: 16, fov: 64 },
    open: { az: 118, alt: 1, fov: 42 },
    beats: [
      {},
      { scene: { day: dayOf(1817, 2, 16), hour: 12, follow: 'sun', fov: 16, xray: 1, through: true, filter: false, bodies: ['sun', 'moon'] }, act: { kind: 'syzygy' } },
      { scene: { day: dayOf(1817, 5, 16), hour: 14.3, xray: 0, through: false, bodies: [], follow: null, az: 278, alt: 34, fov: 64 } },
      { scene: { hour: 15.67, ...CLOSE_SUN }, glide: true, ms: 8000 },
      { scene: { day: dayOf(1817, 11, 9), hour: 6.6, follow: null, filter: false, az: 118, alt: 14, fov: 56 } },
      { scene: { hour: 7.48, ...CLOSE_SUN }, glide: true, ms: 7000 },
      { photo: 'lich1944', scene: { follow: null, filter: false, az: 122, alt: 18, fov: 66, hour: 9 }, glide: true, ms: 3000 },
    ],
  },
  {
    id: 'docuc',
    layer: 'court',
    year: 1837,
    base: { ...HUE, place: 'hue', land: 'hue', day: dayOf(1837, 1, 5), hour: 19.2, az: 8, alt: 15, fov: 60, names: 'nay' },
    open: { az: 2, alt: 2, fov: 50 },
    beats: [
      { photo: 'mmphe' },
      {
        scene: { hour: 18.08, show: ['polaris'], pin: 'polaris', arc: 'polaris', trailFrom: 18.08, az: 0, alt: 14, fov: 34, xray: 0.65 },
        act: {
          kind: 'dial',
          min: 18.08,
          max: 30.2,
          step: 0.02,
          start: 18.08,
          answer: 30.06,
          apply: (v) => ({ hour: v }),
          done: (_v, _p, seen) => seen.max >= 29.9,
          read: 'polaris',
        },
      },
      { scene: { hour: 30.06, arc: 'pole' }, ms: 1500 },
      { scene: { hour: 20.5, trailFrom: 19, spin: 29, xray: 0, fov: 52, alt: 18 }, ms: 2200 },
      { panel: 'latitudes', scene: { show: [], trailFrom: null, spin: null, arc: null, pin: null } },
      { photo: 'lich1944', scene: { az: 125, alt: 14, fov: 62 }, ms: 2600 },
    ],
  },
  {
    id: 'nam1881',
    layer: 'court',
    year: 1881,
    base: { ...HUE, place: 'hue', land: 'hue', day: dayOf(1881, 12, 21), hour: 22.8, az: 132, alt: 18, fov: 66 },
    open: { az: 118, alt: 1, fov: 38 },
    beats: [
      { act: { kind: 'choice', right: 2 } },
      {
        panel: 'clocks',
        act: {
          kind: 'dial',
          min: 22.6,
          max: 24.6,
          step: 1 / 60,
          start: 22.6,
          answer: 23.7,
          apply: (v) => ({ hour: v }),
          done: (v) => v < 24 && v + (BEIJING_LON - HUE.lon) / 15 >= 24,
          read: 'clocks',
        },
      },
      { panel: 'clocks', scene: { hour: 23.18 } },
      { panel: 'clocks', scene: { hour: 23.82 }, glide: true, ms: 2500 },
      { scene: { hour: 24.5, alt: 24 }, glide: true, ms: 3500 },
      { scene: { hour: 29, az: 110, alt: 22, fov: 74 }, glide: true, ms: 9000 },
    ],
  },
];

export const stopOf = (id: StopId): Stop => STOPS.find((s) => s.id === id)!;

/** Cảnh đầy đủ của một nhịp: gộp phần nền của chặng với mọi thay đổi tới nhịp đó. */
export function sceneAt(stop: Stop, beat: number): Scene {
  const out: Scene = { ...DEFAULT_SCENE, ...stop.base };
  for (let i = 0; i <= beat; i++) {
    const b = stop.beats[i];
    Object.assign(out, b.scene);
    // Nhịp trước đã kết thúc với cảnh sau thử thách của nó.
    const a = b.act;
    if (i < beat && a && 'after' in a) Object.assign(out, a.after);
    if (i < beat && a?.kind === 'dial') Object.assign(out, a.apply(a.answer));
  }
  return out;
}
