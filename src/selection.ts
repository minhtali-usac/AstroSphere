// Giải nghĩa đối tượng đang chọn (sao người dùng, sao danh mục, thiên thể sâu, Mặt Trời).

import { fmtNum, julianDate, type RaDec } from './astro';
import { getCatalogStar, nameOf, starConstellation, starDesignations } from './data/catalog';
import { constellationName, constellationNameVi } from './data/constellations';
import { pick } from './i18n/locale';
import { DSOS, dsoDesignation, dsoGroup } from './data/deepSky';
import { COLORS } from './scene/colors';
import type { AppState, Selection } from './state';
import { t } from './i18n';
import { skyRuntime, sunDirJ2000, toDisplay } from './skyClock';

export interface SelectedObject {
  sel: NonNullable<Selection>;
  /** Tên quốc tế (Polaris, Sirius, Sun…) — dùng cho tiêu đề, nhãn, chú thích. */
  name: string;
  /** Tên tiếng Việt (Sao Bắc Cực, Thiên Lang…) — chỉ hiện ở dòng phụ của thẻ thông tin. */
  viName?: string;
  /** Ký hiệu Bayer/Flamsteed (α UMi) nếu khác tên chính. */
  designation?: string;
  /** Tọa độ hiển thị: J2000 ở «Mô hình», của ngày (thật) ở «Trời thật». Dùng cho mọi phép đổi sang chân trời. */
  ra: number;
  dec: number;
  /** Tọa độ J2000 (giống ra/dec ở «Mô hình»). */
  raJ2000: number;
  decJ2000: number;
  /** Mô tả loại đối tượng */
  kind: string;
  color: string;
  mag?: number;
  /** Các dòng thông tin bổ sung: định danh chuẩn, khoảng cách, kích thước… */
  details?: [string, string][];
}

export const DSO_COLORS = { galaxy: COLORS.deepSky, nebula: COLORS.dsoNebula, cluster: COLORS.dsoCluster, other: COLORS.dsoOther } as const;

/** JD lúc 12h UT của ngày chọn cho Mặt Trời. */
export function sunJd(iso: string): number {
  const [y, m, d] = iso.split('-').map(Number);
  return julianDate(new Date(Date.UTC(y, (m || 1) - 1, d || 1, 12)));
}

const _sun: RaDec = { ra: 0, dec: 0 };

/**
 * Mặt Trời theo tọa độ hiển thị (xem SelectedObject.ra): ở «Mô hình» là J2000 lúc 12h UT của ngày chọn (cùng khung với
 * sao), ở «Trời thật» là tọa độ thật của ngày tại thời điểm mô phỏng. Đối tượng trả về được dùng lại.
 */
export function sunEquatorial(s: AppState): RaDec {
  const j = sunDirJ2000(s, _sun);
  return toDisplay(s, j.ra, j.dec, j);
}

/** Thêm tọa độ hiển thị (của ngày ở «Trời thật») cho một đối tượng có tọa độ J2000. */
export function withDisplay(s: AppState, o: Omit<SelectedObject, 'ra' | 'dec' | 'raJ2000' | 'decJ2000'>, ra: number, dec: number): SelectedObject {
  const d = toDisplay(s, ra, dec, { ra: 0, dec: 0 });
  return { ...o, ra: d.ra, dec: d.dec, raJ2000: ra, decJ2000: dec };
}

/** Các dòng chi tiết của một sao: định danh, chòm sao (tên quốc tế — tên tiếng Việt). */
function starDetails(hip: number | undefined, figureAbbr?: string): [string, string][] {
  const rows: [string, string][] = [];
  if (hip) {
    rows.push([t('info.designation'), starDesignations(hip)]);
  }
  const abbr = figureAbbr || (hip ? starConstellation(hip) : '');
  const vi = abbr ? constellationNameVi(abbr) : '';
  if (vi) {
    rows.push([t('info.constellation'), `${constellationName(abbr)} — ${vi}`]);
  }
  return rows;
}

/** Khoảng cách theo năm ánh sáng, cách viết Việt Nam: "1 344 năm ánh sáng", "2,5 triệu năm ánh sáng". */
export function fmtLightYears(ly: number): string {
  if (ly >= 1e6) return t('info.lyMillion', { v: fmtNum(ly / 1e6, ly >= 1e7 ? 0 : 1) });
  return t('info.ly', { v: Math.round(ly).toLocaleString(pick('vi-VN', 'en-US')) });
}

function fmtSize(arcmin: number): string {
  return arcmin >= 60 ? `${fmtNum(arcmin / 60, 1)}°` : `${fmtNum(arcmin, arcmin < 10 ? 1 : 0)}′`;
}

export function resolveSelection(s: AppState, sel: Selection = s.selected): SelectedObject | null {
  if (!sel) return null;
  if (sel.kind === 'user') {
    const star = s.stars.find((x) => x.id === sel.id);
    if (!star) return null;
    const fig = star.figureId ? s.figures.find((f) => f.id === star.figureId) : undefined;
    const kind = fig
      ? t('info.kindConstellation', { name: fig.name })
      : star.kind === 'random'
        ? t('info.kindRandom')
        : t('info.kindManual');
    const names = star.hip ? nameOf(star.hip) : undefined;
    return withDisplay(
      s,
      {
        sel,
        name: star.name,
        viName: names?.viName,
        designation: names?.designation && names.designation !== star.name ? names.designation : undefined,
        kind,
        color: star.color,
        mag: star.kind === 'constellation' ? star.mag : undefined,
        details: starDetails(star.hip, fig?.templateId),
      },
      star.ra,
      star.dec,
    );
  }
  if (sel.kind === 'catalog') {
    const c = getCatalogStar(sel.index);
    return withDisplay(
      s,
      {
        sel,
        name: c.label,
        viName: c.viName,
        designation: c.designation && c.designation !== c.label ? c.designation : undefined,
        kind: t('info.kindCatalog'),
        color: '#e2e8f0',
        mag: c.mag,
        details: starDetails(c.hip),
      },
      c.ra,
      c.dec,
    );
  }
  if (sel.kind === 'dso') {
    if (!s.toggles.deepSky) return null;
    const o = DSOS[sel.index];
    if (!o) return null;
    const details: [string, string][] = [[t('info.designation'), dsoDesignation(o)]];
    if (o.sizeArcmin) details.push([t('info.apparentSize'), fmtSize(o.sizeArcmin)]);
    if (o.distanceLy) details.push([t('info.distance'), `≈ ${fmtLightYears(o.distanceLy)}`]);
    // Chỉ là ước tính thô: làm tròn 2 chữ số có nghĩa để tránh độ chính xác giả.
    if (o.diameterLy) details.push([t('info.diameter'), `≈ ${fmtLightYears(Number(o.diameterLy.toPrecision(2)))}`]);
    const name = o.nameEn ? `${o.id} — ${o.nameEn}` : o.id;
    return withDisplay(s, { sel, name, viName: o.nameVi || undefined, kind: o.typeVi, color: DSO_COLORS[dsoGroup(o.type)], mag: o.mag, details }, o.ra, o.dec);
  }
  // Mặt Trăng, hành tinh: chỉ có ở «Trời thật», khi gói tính đã tải (skyRuntime.ts).
  if (sel.kind === 'body') return skyRuntime()?.resolveBody(s, sel) ?? null;
  if (!s.toggles.sun) return null;
  const j = sunDirJ2000(s, { ra: 0, dec: 0 });
  const date = pick(s.sunDate.split('-').reverse().join('/'), s.sunDate);
  return withDisplay(
    s,
    {
      sel,
      name: t('scene.sun'),
      viName: t('info.sunViName'),
      kind: s.clock === 'sky' ? t('sky.kindSun') : t('info.kindSun', { date }),
      color: '#ffcc33',
    },
    j.ra,
    j.dec,
  );
}

