// Nơi quan sát dùng chung cho các mô hình (vĩ độ, kinh độ; độ).

import { G } from '../text';
import type { Chips, Kit } from './core';

export const PLACES = {
  hn: { lat: 21.03, lon: 105.85 },
  hcm: { lat: 10.78, lon: 106.7 },
  tropic: { lat: 23.44, lon: 105 },
  p35: { lat: 35, lon: 105 },
  p60: { lat: 60, lon: 105 },
  // 66,6° thay vì 66,56°: ngày hạ chí xích vĩ Mặt Trời 23,44° nên ở đây Mặt Trời không lặn (bỏ qua khúc xạ).
  arctic: { lat: 66.6, lon: 105 },
  pole: { lat: 90, lon: 0 },
  eq: { lat: 0, lon: 105 },
} as const;

export type PlaceId = keyof typeof PLACES;

/** Nút chọn nơi quan sát; gọi `onLat` với vĩ độ mới. */
export function placeChips(kit: Kit, ids: PlaceId[], value: PlaceId, onLat: (lat: number, id: PlaceId) => void): Chips<string> {
  const c = kit.chips<string>(
    G.labs.ui.place,
    ids.map((id) => ({ id, label: G.labs.places[id] })),
    value,
    (id) => onLat(PLACES[id as PlaceId].lat, id as PlaceId),
  );
  onLat(PLACES[value].lat, value);
  return c;
}
