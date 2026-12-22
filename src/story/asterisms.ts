// Sao dân gian của người Việt (số HIP và đường nối) cho «Chuyện trời Việt».
//
// Đường nối chỉ để dễ nhận ra hình, không phải một tinh đồ cổ. Không có đường nối cho chòm sao Mường và Chăm: chưa đủ tư
// liệu. Sao Thần Nông có hai cách định danh, nên đầu, tim và đuôi Scorpius là ba nhóm riêng để ghép theo từng cách.

export type GroupId = 'tua' | 'cay' | 'ruong' | 'ba' | 'phong' | 'tam' | 'vi' | 'orion' | 'scorpius' | 'liet' | 'canopus' | 'polaris';

/** Đồ hình trải lên trời (src/scene/story/skyArt.ts). */
export type ArtId = 'thannong' | 'vit';

export interface Group {
  hips: readonly number[];
  /** Cặp số HIP được nối. */
  segs: readonly (readonly [number, number])[];
}

const BELT = [25930, 26311, 26727] as const;
const FIELD = [27989, 25336, 24436, 27366] as const;
const HEAD = [78820, 78401, 78265, 78104] as const;
const HEART = [80112, 80763, 81266] as const;
const TAIL = [82396, 82514, 82729, 84143, 86228, 87073, 86670, 85927, 85696] as const;

const chain = (hips: readonly number[], close = false): [number, number][] => {
  const out = hips.slice(1).map((b, i): [number, number] => [hips[i], b]);
  if (close) out.push([hips[hips.length - 1], hips[0]]);
  return out;
};

export const GROUPS: Record<GroupId, Group> = {
  /** Pleiades: quá nhỏ để nối, chỉ khoanh vòng. */
  tua: { hips: [17702, 17847, 17499, 17573, 17608, 17531], segs: [] },
  /** Lưỡi cày: ba sao thắt lưng và dãy sao «thanh kiếm» của Orion. */
  cay: { hips: [...BELT, 26241], segs: [...chain(BELT), [26727, 26241]] },
  /** Bốn góc «đám ruộng vuông»: Betelgeuse, Bellatrix, Rigel, Saiph. */
  ruong: { hips: FIELD, segs: chain(FIELD, true) },
  ba: { hips: BELT, segs: chain(BELT) },
  phong: { hips: HEAD, segs: chain(HEAD) },
  tam: { hips: HEART, segs: [[78401, 80112], ...chain(HEART)] },
  vi: { hips: TAIL, segs: [[81266, 82396], ...chain(TAIL)] },
  orion: { hips: [...BELT, ...FIELD], segs: [] },
  scorpius: { hips: [...HEAD, ...HEART, ...TAIL], segs: [] },
  /** Crux: bốn sao «hình cánh diều». */
  liet: { hips: [61084, 62434, 60718, 59747], segs: chain([61084, 62434, 60718, 59747], true) },
  canopus: { hips: [30438], segs: [] },
  polaris: { hips: [11767], segs: [] },
};
export const GROUP_IDS = Object.keys(GROUPS) as GroupId[];
