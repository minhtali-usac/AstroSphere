// Danh mục các mô hình trực quan, theo thứ tự bài và mục trong SGK.

import type { LabDef } from './core';
import { eclipseLab } from './lEclipse';
import { innerLab } from './lInner';
import { moonLab } from './lMoon';
import { retroLab } from './lRetro';
import { seasonsLab } from './lSeasons';
import { skyLab } from './lSky';
import { sunDayLab } from './lSunDay';
import { tideLab } from './lTide';

export const LAB_IDS = ['sky', 'sunday', 'seasons', 'moon', 'inner', 'retro', 'eclipse', 'tide'] as const;
export type LabId = (typeof LAB_IDS)[number];

export const LABS: Record<LabId, LabDef> = {
  sky: skyLab,
  sunday: sunDayLab,
  seasons: seasonsLab,
  moon: moonLab,
  inner: innerLab,
  retro: retroLab,
  eclipse: eclipseLab,
  tide: tideLab,
};

/** Hình nhỏ (40 × 40) cho thẻ mô hình, nét theo màu chữ. */
export const LAB_ICON: Record<LabId, string> = {
  sky: '<circle cx="20" cy="20" r="2.2" fill="currentColor"/><path d="M20 9a11 11 0 0 1 11 11"/><path d="M20 4a16 16 0 0 1 16 16" opacity=".6"/><path d="M9 20a11 11 0 0 1 4-8.5" opacity=".8"/><path d="M4 20A16 16 0 0 1 9 8.4" opacity=".5"/>',
  sunday: '<path d="M3 30h34"/><path d="M7 30a13 13 0 0 1 26 0" stroke-dasharray="2 3"/><circle cx="27" cy="14" r="3.5" fill="currentColor"/><path d="M20 30v-8"/><path d="M20 30l-7 3" opacity=".6"/>',
  seasons: '<ellipse cx="20" cy="20" rx="15" ry="8"/><circle cx="20" cy="20" r="3" fill="currentColor"/><circle cx="5" cy="20" r="2.6"/><path d="M4 15.5l2 9"/>',
  moon: '<circle cx="20" cy="20" r="13" opacity=".35"/><path d="M20 7a13 13 0 0 1 0 26a7 13 0 0 0 0-26z" fill="currentColor"/>',
  inner: '<circle cx="20" cy="15" r="3" fill="currentColor"/><circle cx="20" cy="15" r="8"/><circle cx="20" cy="33" r="2"/><path d="M20 33l-9-15M20 33l9-15" stroke-dasharray="2 2"/>',
  retro: '<path d="M3 26c6 0 9-2 12-6c2-3 6-5 7-2c1 3-4 4-4 0c0-4 6-8 19-9"/><circle cx="22" cy="17" r="2" fill="currentColor"/>',
  eclipse: '<circle cx="16" cy="20" r="10" fill="currentColor" opacity=".9"/><circle cx="22" cy="20" r="10" class="sgk-icon-cut" stroke="currentColor"/>',
  tide: '<circle cx="20" cy="20" r="7"/><ellipse cx="20" cy="20" rx="15" ry="10"/><circle cx="37" cy="20" r="2" fill="currentColor"/>',
};
