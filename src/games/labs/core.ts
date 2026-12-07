// Khung chung của một mô hình trực quan: sân khấu (các canvas 2D), bảng điều khiển (thanh trượt, nút chọn, hộp kiểm),
// ô số liệu, nút chạy / dừng và «Khám phá từng bước» (Quan sát → Nhận xét).
//
// Hiệu năng (mỗi khung hình phải nhẹ, kể cả máy yếu ở lớp học):
//  - Vẽ theo yêu cầu: chỉ vẽ lại khi trạng thái đổi (invalidate) hoặc khi đang chạy. Vòng lặp rAF dừng khi thẻ trình
//    duyệt bị ẩn hoặc sân khấu cuộn ra khỏi màn hình; không tự chạy khi người dùng giảm chuyển động.
//  - Lớp tĩnh (`layers`): phần hình không đổi theo thời gian (lưới, nhãn, vòng sao…) vẽ một lần vào canvas phụ, mỗi
//    khung hình chỉ chép lại; vẽ lại khi khóa của lớp đổi hoặc khung đổi cỡ.
//  - DOM (ô số liệu, thanh trượt, nhãn trợ năng) ghi tối đa ~12 lần/giây khi đang chạy, như vòng lặp chính.
//  - Tối đa ~80 khung hình/giây trên màn hình tần số cao; vẽ chậm kéo dài thì tự hạ độ phân giải canvas
//    (`?quality=fixed` tắt việc này, như ở phần mô phỏng chính).

import { h, setText } from '../../ui/dom';
import { fmt, G } from '../text';

/** Màu vẽ trên canvas: đọc từ token trong :root (src/styles.css), không có mã màu ở đây. */
const TOKENS = {
  bg: '--bg',
  surface: '--surface',
  text: '--text',
  muted: '--muted',
  subtle: '--subtle',
  border: '--border',
  control: '--border-control',
  accent: '--accent',
  accentHi: '--accent-hi',
  ok: '--ok',
  err: '--err',
  sky: '--sgk-sky',
  night: '--sgk-night',
  figure: '--sgk-figure',
  sun: '--sgk-sun',
  moon: '--sgk-moon',
  earth: '--sgk-earth',
  ground: '--sgk-ground',
  horizon: '--sgk-horizon',
  mercury: '--sgk-mercury',
  venus: '--sgk-venus',
  mars: '--sgk-mars',
  ocean: '--sgk-ocean',
  land: '--sgk-land',
  umbra: '--sgk-umbra',
  penumbra: '--sgk-penumbra',
  blood: '--sgk-blood',
  grid: '--sgk-grid',
  axis: '--sgk-axis',
  dir: '--scene-dir',
  zenithNight: '--hsky-zenith-night',
  horizonNight: '--hsky-horizon-night',
  zenithDusk: '--hsky-zenith-dusk',
  horizonDusk: '--hsky-horizon-dusk',
  zenithDay: '--hsky-zenith-day',
  horizonDay: '--hsky-horizon-day',
} as const;

export type Palette = Record<keyof typeof TOKENS, string>;

export function palette(): Palette {
  const cs = getComputedStyle(document.documentElement);
  const out = {} as Palette;
  for (const [k, v] of Object.entries(TOKENS)) out[k as keyof Palette] = cs.getPropertyValue(v).trim() || '#888';
  return out;
}

export const TAU = Math.PI * 2;
/** Nét liền (đối số của setLineDash, dùng chung để không tạo mảng mới mỗi khung hình). */
export const NO_DASH: number[] = [];
export const clamp01 = (t: number) => (t < 0 ? 0 : t > 1 ? 1 : t);

// Chuỗi màu được nhớ lại: cùng màu, cùng tỉ lệ → cùng một chuỗi, không tạo chuỗi mới ở mỗi khung hình.
const mixCache = new Map<string, Map<string, string[]>>();
const alphaCache = new Map<string, string[]>();

/** Trộn hai màu hex (#rrggbb) theo tỉ lệ t (làm tròn tới 1/255). */
export function mix(a: string, b: string, t: number): string {
  const q = Math.round(clamp01(t) * 255);
  let byB = mixCache.get(a);
  if (!byB) mixCache.set(a, (byB = new Map()));
  let arr = byB.get(b);
  if (!arr) byB.set(b, (arr = []));
  let s = arr[q];
  if (s === undefined) {
    const pa = parseInt(a.slice(1, 7), 16);
    const pb = parseInt(b.slice(1, 7), 16);
    const c = (sh: number) => Math.round(((pa >> sh) & 255) + (((pb >> sh) & 255) - ((pa >> sh) & 255)) * (q / 255));
    s = arr[q] = `rgb(${c(16)},${c(8)},${c(0)})`;
  }
  return s;
}

/** Thêm độ trong suốt cho màu hex (làm tròn tới 1/1000). */
export function alpha(c: string, a: number): string {
  const q = Math.round(clamp01(a) * 1000);
  let arr = alphaCache.get(c);
  if (!arr) alphaCache.set(c, (arr = []));
  let s = arr[q];
  if (s === undefined) {
    const p = parseInt(c.slice(1, 7), 16);
    s = arr[q] = `rgba(${(p >> 16) & 255},${(p >> 8) & 255},${p & 255},${(q / 1000).toFixed(3)})`;
  }
  return s;
}

export const FONT = 'Arial, Helvetica, sans-serif';
const fonts: Record<number, string> = {};
const fontOf = (size: number, bold: boolean) => (fonts[size * 2 + (bold ? 1 : 0)] ??= `${bold ? 'bold ' : ''}${size}px ${FONT}`);

/** Chữ có viền tối cho dễ đọc trên nền hình. */
export function label(g: CanvasRenderingContext2D, text: string, x: number, y: number, color: string, size = 13, align: CanvasTextAlign = 'center', bold = false): void {
  g.font = fontOf(size, bold);
  g.textAlign = align;
  g.textBaseline = 'middle';
  g.lineJoin = 'round';
  g.lineWidth = 3;
  g.strokeStyle = 'rgba(0,0,0,0.85)';
  g.strokeText(text, x, y);
  g.fillStyle = color;
  g.fillText(text, x, y);
}

export function disc(g: CanvasRenderingContext2D, x: number, y: number, r: number, fill: string | CanvasGradient): void {
  g.beginPath();
  g.arc(x, y, Math.max(0.1, r), 0, TAU);
  g.fillStyle = fill;
  g.fill();
}

/** Thêm một hình tròn vào đường đang dựng (để tô nhiều chấm bằng một lệnh fill). */
export function dot(g: CanvasRenderingContext2D, x: number, y: number, r: number): void {
  g.moveTo(x + r, y);
  g.arc(x, y, r, 0, TAU);
}

export function line(g: CanvasRenderingContext2D, x1: number, y1: number, x2: number, y2: number, color: string, width = 1, dash: number[] | null = null): void {
  g.beginPath();
  g.moveTo(x1, y1);
  g.lineTo(x2, y2);
  g.strokeStyle = color;
  g.lineWidth = width;
  if (dash) g.setLineDash(dash);
  g.stroke();
  if (dash) g.setLineDash(NO_DASH);
}

/** Mũi tên từ (x1, y1) tới (x2, y2). */
export function arrow(g: CanvasRenderingContext2D, x1: number, y1: number, x2: number, y2: number, color: string, width = 1.5, head = 8): void {
  const a = Math.atan2(y2 - y1, x2 - x1);
  g.beginPath();
  g.moveTo(x1, y1);
  g.lineTo(x2, y2);
  g.moveTo(x2 - head * Math.cos(a - 0.45), y2 - head * Math.sin(a - 0.45));
  g.lineTo(x2, y2);
  g.lineTo(x2 - head * Math.cos(a + 0.45), y2 - head * Math.sin(a + 0.45));
  g.strokeStyle = color;
  g.lineWidth = width;
  g.stroke();
}

/**
 * Tô phần sáng của Mặt Trăng có ly giác `e` (độ; 0 = Trăng mới, 180 = Trăng tròn) như nhìn từ bán cầu Bắc: Trăng
 * đầu tháng sáng bên phải. Cùng hình với litPath (gMoon.ts) nhưng vẽ thẳng lên canvas, không tạo Path2D.
 */
export function litMoon(g: CanvasRenderingContext2D, cx: number, cy: number, r: number, e: number, fill: string): void {
  const t = ((e % 360) + 360) % 360;
  if (t < 2 || t > 358) return;
  g.beginPath();
  if (Math.abs(t - 180) < 2) g.arc(cx, cy, r, 0, TAU);
  else {
    const waxing = t < 180;
    const rx = Math.abs(Math.cos((t * Math.PI) / 180)) * r;
    // Mép sáng: nửa phải khi Trăng tăng, nửa trái khi Trăng giảm (từ đỉnh xuống đáy).
    g.arc(cx, cy, r, -Math.PI / 2, Math.PI / 2, !waxing);
    // Đường ranh sáng – tối (nửa elip, từ đáy lên đỉnh): phình sang phải hay sang trái.
    if (waxing ? t < 90 : t <= 270) g.ellipse(cx, cy, rx, r, 0, Math.PI / 2, -Math.PI / 2, true);
    else g.ellipse(cx, cy, rx, r, 0, Math.PI / 2, (3 * Math.PI) / 2, false);
  }
  g.fillStyle = fill;
  g.fill();
}

/** Ngày/tháng dạng «15/4». */
export const ddmm = (d: number, m: number) => `${d}/${m}`;

/** Giờ dạng «06:05» từ số giờ (có thể ngoài 0…24). */
export function hhmm(hours: number): string {
  if (!Number.isFinite(hours)) return '—';
  const mins = Math.round((((hours % 24) + 24) % 24) * 60) % 1440;
  return `${String(Math.floor(mins / 60)).padStart(2, '0')}:${String(mins % 60).padStart(2, '0')}`;
}

/** Thời lượng dạng «13 giờ 17 phút». */
export function duration(hours: number): string {
  const mins = Math.round(hours * 60);
  return fmt(G.labs.ui.duration, { h: Math.floor(mins / 60), m: mins % 60 });
}

/** Số thập phân kiểu Việt Nam. */
export const vn = (x: number, digits = 0) => x.toFixed(digits).replace('.', ',').replace(/^-/, '−');

// ------------------------------------------------------------------ Kit

export type Draw = (g: CanvasRenderingContext2D, w: number, h: number) => void;
/** Vẽ một khung; gọi `layer(tên)` để chép lớp tĩnh đã lưu vào đúng chỗ trong thứ tự vẽ. */
export type ViewDraw = (g: CanvasRenderingContext2D, w: number, h: number, layer: (name: string) => void) => void;

/** Lớp tĩnh: vẽ lại chỉ khi `key()` đổi (hoặc khung đổi cỡ). `key` gồm mọi thứ lớp phụ thuộc (vĩ độ, công tắc…). */
export interface Layer {
  key: () => string | number;
  draw: Draw;
}

export interface View {
  wrap: HTMLElement;
  canvas: HTMLCanvasElement;
  setLabel(text: string): void;
  /** Kéo trên canvas: (x, y) theo px CSS; trả về false nếu không bắt sự kiện này. */
  onDrag(fn: (x: number, y: number, first: boolean) => boolean | void): void;
}

export interface SliderOpts {
  label: string;
  min: number;
  max: number;
  step: number;
  value: number;
  format: (v: number) => string;
  onInput: (v: number) => void;
}

export interface Slider {
  el: HTMLElement;
  set(v: number, fire?: boolean): void;
  get(): number;
}

export interface ChipOpt<T extends string> {
  id: T;
  label: string;
}

export interface Chips<T extends string> {
  el: HTMLElement;
  set(id: T, fire?: boolean): void;
  get(): T;
}

export interface Toggle {
  el: HTMLElement;
  set(v: boolean, fire?: boolean): void;
  get(): boolean;
}

export interface Step {
  /** Đặt mô hình về tình huống của bước này. */
  apply(): void;
}

export interface Kit {
  colors: Palette;
  reduced: boolean;
  /**
   * Thêm một canvas vào sân khấu. `ratio` = rộng / cao. `area` đặt tên ô lưới (bố cục trong CSS). `layers`: các lớp
   * tĩnh mà `draw` chép vào bằng `layer(tên)`.
   */
  view(label: string, ratio: number, draw: ViewDraw, area?: string, layers?: Record<string, Layer>): View;
  /** Nhóm điều khiển có tiêu đề. */
  group(title: string, ...els: (HTMLElement | null)[]): HTMLElement;
  slider(o: SliderOpts): Slider;
  chips<T extends string>(label: string, opts: ChipOpt<T>[], value: T, onChange: (id: T) => void): Chips<T>;
  toggle(label: string, value: boolean, onChange: (v: boolean) => void): Toggle;
  button(label: string, onClick: () => void, cls?: string): HTMLButtonElement;
  /** Bảng số liệu: trả về hàm ghi giá trị theo khóa (chỉ ghi khi đổi, tối đa ~12 lần/giây khi đang chạy). */
  readouts(items: { key: string; label: string }[]): (key: string, value: string) => void;
  /** Ghi chú ngắn (thay đổi được) dưới sân khấu. */
  note(): HTMLElement;
  /** Nút chạy/dừng và tốc độ; `tick(dt giây thực)` gọi mỗi khung hình khi đang chạy. */
  player(o: { speeds: ChipOpt<string>[]; speed: string; tick: (dt: number, speed: string) => void; autoplay?: boolean }): { play(on: boolean): void; playing(): boolean };
  /** Khám phá từng bước: chữ lấy từ strings (q, a), hành động theo thứ tự. */
  steps(texts: { q: string; a: string }[], steps: Step[]): void;
  invalidate(): void;
  onCleanup(fn: () => void): void;
}

export interface LabDef {
  id: string;
  lesson: 4 | 5 | 6;
  /** Thử thách liên quan (id trò chơi), nếu có. */
  game?: string;
  build(kit: Kit): void;
}

/** Khoảng cách tối thiểu giữa hai lần ghi DOM khi đang chạy (≈ 12 Hz, như UI_TICK_MS của vòng lặp chính). */
const UI_MS = 80;
/** Nhịp vẽ mong muốn khi đang chạy: màn hình 120–240 Hz vẽ một trong 2–3 khung, nhịp đều quanh 60–80 khung/giây. */
const TARGET_FPS = 72;

interface LayerCache {
  canvas: HTMLCanvasElement;
  g: CanvasRenderingContext2D | null;
  key: string | number;
  w: number;
  h: number;
}

interface ViewRec {
  canvas: HTMLCanvasElement;
  g: CanvasRenderingContext2D | null;
  draw: ViewDraw;
  layers: Record<string, Layer> | undefined;
  cache: Map<string, LayerCache>;
  /** Cỡ px CSS và tỉ lệ px thiết bị / px CSS. */
  w: number;
  h: number;
  sx: number;
  sy: number;
}

let uid = 0;

/** Dựng kit cho một mô hình. `stage` nhận canvas, `side` nhận bảng điều khiển, `stepsHost` nhận thẻ khám phá. */
export function createKit(stage: HTMLElement, side: HTMLElement, stepsHost: HTMLElement): { kit: Kit; dispose: () => void } {
  const colors = palette();
  const reduced = !!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
  const adaptive = new URLSearchParams(window.location.search).get('quality') !== 'fixed';
  let dprCap = 2;
  const dpr = () => Math.min(dprCap, window.devicePixelRatio || 1);
  const views: ViewRec[] = [];
  const cleanups: (() => void)[] = [];
  let raf = 0;
  let dirty = true;
  let tick: ((dt: number) => void) | null = null;
  let playing = false;
  let visible = true;
  let last = 0;
  let lastUi = 0;
  // Nhịp màn hình (ms giữa hai lần rAF): trung vị 15 khoảng gần nhất, nên một khung rớt hay một lần gọi sớm bất thường
  // không làm sai. Rồi: số khung còn bỏ qua, tỉ lệ khung trễ.
  const gaps = new Float64Array(15);
  const sorted = new Float64Array(15);
  let gapN = 0;
  let gap = 1000 / 60;
  let prevT = 0;
  let skip = 0;
  let jank = 0;
  let seen = 0;
  let disposed = false;
  const running = () => playing && visible && !document.hidden;

  // ---- Ghi DOM theo nhịp: khi đang chạy, chỉ giữ giá trị mới nhất và ghi ở lần xả kế tiếp.
  const pendingText = new Map<HTMLElement, string>();
  const pendingLabel = new Map<Element, string>();
  const pendingTask = new Set<() => void>();
  const writeLabel = (el: Element, text: string) => {
    if (el.getAttribute('aria-label') !== text) el.setAttribute('aria-label', text);
  };
  const uiText = (el: HTMLElement, text: string) => {
    if (running()) pendingText.set(el, text);
    else setText(el, text);
  };
  const uiLabel = (el: Element, text: string) => {
    if (running()) pendingLabel.set(el, text);
    else writeLabel(el, text);
  };
  const uiTask = (fn: () => void) => {
    if (running()) pendingTask.add(fn);
    else fn();
  };
  const flushUi = () => {
    for (const [el, t] of pendingText) setText(el, t);
    for (const [el, t] of pendingLabel) writeLabel(el, t);
    for (const fn of pendingTask) fn();
    pendingText.clear();
    pendingLabel.clear();
    pendingTask.clear();
  };

  // ---- Lớp tĩnh.
  let curView: ViewRec | null = null;
  const layer = (name: string) => {
    const v = curView;
    const def = v?.layers?.[name];
    if (!v || !v.g || !def) return;
    const W = v.canvas.width;
    const H = v.canvas.height;
    const key = def.key();
    let c = v.cache.get(name);
    if (!c) {
      const canvas = document.createElement('canvas');
      c = { canvas, g: canvas.getContext('2d'), key: NaN, w: 0, h: 0 };
      v.cache.set(name, c);
    }
    if (!c.g) return;
    if (c.w !== W || c.h !== H || c.key !== key) {
      if (c.canvas.width !== W) c.canvas.width = W;
      if (c.canvas.height !== H) c.canvas.height = H;
      c.g.setTransform(1, 0, 0, 1, 0, 0);
      c.g.clearRect(0, 0, W, H);
      c.g.setTransform(v.sx, 0, 0, v.sy, 0, 0);
      def.draw(c.g, v.w, v.h);
      c.w = W;
      c.h = H;
      c.key = key;
    }
    // Chép 1:1 theo px thiết bị (không co giãn lại, không nhòe); giữ nguyên trạng thái vẽ của khung.
    v.g.save();
    v.g.setTransform(1, 0, 0, 1, 0, 0);
    v.g.drawImage(c.canvas, 0, 0);
    v.g.restore();
  };

  const paint = () => {
    for (const v of views) {
      if (!v.w || !v.h || !v.g) continue;
      const g = v.g;
      g.setTransform(1, 0, 0, 1, 0, 0);
      g.clearRect(0, 0, v.canvas.width, v.canvas.height);
      g.setTransform(v.sx, 0, 0, v.sy, 0, 0);
      curView = v;
      v.draw(g, v.w, v.h, layer);
    }
    curView = null;
  };

  const size = (v: ViewRec) => {
    const d = dpr();
    const W = Math.max(1, Math.round(v.w * d));
    const H = Math.max(1, Math.round(v.h * d));
    if (v.canvas.width !== W) v.canvas.width = W;
    if (v.canvas.height !== H) v.canvas.height = H;
    v.sx = W / Math.max(1, v.w);
    v.sy = H / Math.max(1, v.h);
  };

  const frame = (t: number) => {
    raf = 0;
    if (disposed) return;
    const run = running();
    if (run) {
      if (prevT && t - prevT > 2 && t - prevT < 100) {
        gaps[gapN++ % gaps.length] = t - prevT;
        const n = Math.min(gapN, gaps.length);
        if (n >= 5) {
          sorted.set(gaps);
          gap = sorted.subarray(0, n).sort()[n >> 1];
        }
      }
      prevT = t;
      // Màn hình tần số cao: vẽ một trong `every` khung → nhịp đều, mỗi khung có gấp đôi/gấp ba thời gian.
      if (skip > 0) {
        skip--;
        schedule();
        return;
      }
      const every = Math.max(1, Math.round(1000 / gap / TARGET_FPS));
      skip = every - 1;
      if (last) {
        // Rớt khung liên tục → hạ độ phân giải canvas (2 → 1,5 → 1 px thiết bị mỗi px CSS).
        jank += ((t - last > 1.6 * every * gap ? 1 : 0) - jank) * 0.05;
        if (adaptive && ++seen > 90 && jank > 0.2 && dpr() > 1) {
          dprCap = dpr() > 1.5 ? 1.5 : 1;
          for (const v of views) size(v);
          jank = 0;
          seen = 0;
        }
      }
      if (tick) {
        tick(last ? Math.min(0.1, (t - last) / 1000) : 0);
        dirty = true;
      }
      last = t;
    } else {
      last = 0;
      prevT = 0;
      skip = 0;
    }
    if (dirty) {
      dirty = false;
      paint();
    }
    if ((pendingText.size || pendingLabel.size || pendingTask.size) && (!run || t - lastUi >= UI_MS)) {
      lastUi = t;
      flushUi();
    }
    // Qua schedule(), không gọi requestAnimationFrame trực tiếp: tick/paint có thể đã xin khung kế (invalidate() từ
    // slider.set…) trong lúc raf = 0. Hai lời xin mỗi khung sẽ nhân đôi số vòng lặp sau mỗi khung hình: sau vài giây
    // có hàng chục nghìn lần gọi mỗi giây, luồng chính bận 100% và trang không nhận cú bấm.
    if (run) schedule();
  };
  /** Xin MỘT khung hình kế tiếp: không bao giờ có hơn một lời xin rAF đang chờ. */
  function schedule(): void {
    if (!raf && !disposed) raf = requestAnimationFrame(frame);
  }
  const invalidate = () => {
    dirty = true;
    schedule();
  };

  const ro = new ResizeObserver((entries) => {
    for (const e of entries) {
      const v = views.find((x) => x.canvas === e.target);
      if (!v) continue;
      v.w = e.contentRect.width;
      v.h = e.contentRect.height;
      size(v);
    }
    invalidate();
  });
  const io = new IntersectionObserver((es) => {
    visible = es.some((e) => e.isIntersecting);
    if (visible) schedule();
  });
  io.observe(stage);
  const onVis = () => !document.hidden && schedule();
  document.addEventListener('visibilitychange', onVis);

  const kit: Kit = {
    colors,
    reduced,
    view(labelText, ratio, draw, area, layers) {
      const canvas = h('canvas', { class: 'sgk-lab__canvas', role: 'img', 'aria-label': labelText });
      const wrap = h('figure', { class: 'sgk-lab__view' }, canvas);
      wrap.style.setProperty('--ratio', String(ratio));
      if (area) wrap.style.gridArea = area;
      stage.append(wrap);
      views.push({ canvas, g: canvas.getContext('2d'), draw, layers, cache: new Map(), w: 0, h: 0, sx: 1, sy: 1 });
      ro.observe(canvas);
      let dragFn: ((x: number, y: number, first: boolean) => boolean | void) | null = null;
      let id = -1;
      const pos = (e: PointerEvent) => {
        const r = canvas.getBoundingClientRect();
        return [e.clientX - r.left, e.clientY - r.top] as const;
      };
      canvas.addEventListener('pointerdown', (e) => {
        if (!dragFn || (e.pointerType === 'mouse' && e.button !== 0)) return;
        const [x, y] = pos(e);
        if (dragFn(x, y, true) === false) return;
        id = e.pointerId;
        canvas.setPointerCapture?.(id);
        canvas.classList.add('is-dragging');
        e.preventDefault();
      });
      canvas.addEventListener('pointermove', (e) => {
        if (e.pointerId !== id || !dragFn) return;
        const [x, y] = pos(e);
        dragFn(x, y, false);
      });
      const up = (e: PointerEvent) => {
        if (e.pointerId !== id) return;
        id = -1;
        canvas.classList.remove('is-dragging');
      };
      canvas.addEventListener('pointerup', up);
      canvas.addEventListener('pointercancel', up);
      return {
        wrap,
        canvas,
        setLabel: (t) => uiLabel(canvas, t),
        onDrag(fn) {
          dragFn = fn;
          canvas.classList.add('is-draggable');
        },
      };
    },
    group(title, ...els) {
      const el = h('section', { class: 'sgk-lab__group' }, h('h4', { class: 'sgk-lab__gtitle', text: title }), ...els);
      side.append(el);
      return el;
    },
    slider(o) {
      const id = `sgk-lab-r${++uid}`;
      const out = h('output', { class: 'sgk-lab__val', for: id });
      const input = h('input', { id, type: 'range', min: String(o.min), max: String(o.max), step: String(o.step), value: String(o.value) });
      let value = o.value;
      const text = () => {
        const s = o.format(value);
        setText(out, s);
        if (input.getAttribute('aria-valuetext') !== s) input.setAttribute('aria-valuetext', s);
      };
      // Đưa giá trị lên thanh trượt (khi đang chạy: theo nhịp ghi DOM).
      const show = () => {
        const s = String(value);
        if (input.value !== s) input.value = s;
        text();
      };
      input.addEventListener('input', () => {
        value = Number(input.value);
        text();
        o.onInput(value);
        invalidate();
      });
      text();
      const el = h('div', { class: 'sgk-lab__slider' }, h('label', { class: 'sgk-lab__slabel', htmlFor: id }, h('span', { text: o.label }), out), input);
      return {
        el,
        get: () => value,
        set(v, fire = true) {
          value = v;
          uiTask(show);
          if (fire) o.onInput(v);
          invalidate();
        },
      };
    },
    chips(labelText, opts, value, onChange) {
      let cur = value;
      const name = `sgk-lab-c${++uid}`;
      const inputs = new Map<string, HTMLInputElement>();
      const el = h(
        'div',
        { class: 'sgk-lab__chips', role: 'radiogroup', 'aria-label': labelText },
        ...opts.map((o) => {
          const input = h('input', { type: 'radio', name, value: o.id, checked: o.id === value });
          input.addEventListener('change', () => {
            if (!input.checked) return;
            cur = o.id;
            onChange(o.id);
            invalidate();
          });
          inputs.set(o.id, input);
          return h('label', { class: 'sgk-lab__chip' }, input, h('span', { text: o.label }));
        }),
      );
      return {
        el,
        get: () => cur,
        set(id, fire = true) {
          cur = id;
          const i = inputs.get(id);
          if (i) i.checked = true;
          if (fire) onChange(id);
          invalidate();
        },
      };
    },
    toggle(labelText, value, onChange) {
      const input = h('input', { type: 'checkbox', checked: value });
      input.addEventListener('change', () => {
        onChange(input.checked);
        invalidate();
      });
      const el = h('label', { class: 'check sgk-lab__toggle' }, input, h('span', { text: labelText }));
      return {
        el,
        get: () => input.checked,
        set(v, fire = true) {
          input.checked = v;
          if (fire) onChange(v);
          invalidate();
        },
      };
    },
    button(text, onClick, cls = '') {
      return h('button', {
        type: 'button',
        class: `btn btn--small ${cls}`.trim(),
        text,
        onclick: () => {
          onClick();
          invalidate();
        },
      });
    },
    readouts(items) {
      const cells = new Map<string, HTMLElement>();
      const dl = h(
        'dl',
        { class: 'sgk-lab__readouts' },
        ...items.flatMap((it) => {
          const dd = h('dd', { text: '—' });
          cells.set(it.key, dd);
          return [h('div', { class: 'sgk-lab__ro' }, h('dt', { text: it.label }), dd)];
        }),
      );
      side.append(dl);
      return (key, value) => {
        const c = cells.get(key);
        if (c) uiText(c, value);
      };
    },
    note() {
      const p = h('p', { class: 'sgk-lab__note' });
      stage.append(p);
      return p;
    },
    player(o) {
      let speed = o.speed;
      const btn = h('button', { type: 'button', class: 'btn btn--primary sgk-lab__play' });
      const sync = () => {
        btn.textContent = playing ? `⏸ ${G.labs.ui.pauseBtn}` : `▶ ${G.labs.ui.playBtn}`;
        btn.setAttribute('aria-pressed', String(playing));
      };
      const set = (on: boolean) => {
        playing = on;
        sync();
        last = 0;
        jank = 0;
        seen = 0;
        schedule();
      };
      btn.addEventListener('click', () => set(!playing));
      tick = (dt) => o.tick(dt, speed);
      const chips = kit.chips(G.labs.ui.speed, o.speeds, o.speed, (id) => (speed = id));
      const el = h('div', { class: 'sgk-lab__player' }, btn, chips.el);
      side.prepend(el);
      set(!!o.autoplay && !reduced);
      return { play: set, playing: () => playing };
    },
    steps(texts, steps) {
      let i = 0;
      const count = h('span', { class: 'sgk-lab__stepn' });
      const q = h('p', { class: 'sgk-lab__q' });
      const a = h('p', { class: 'sgk-lab__a', role: 'status', tabindex: '-1' });
      const reveal = h('button', { type: 'button', class: 'btn btn--small', text: G.labs.ui.reveal });
      const prev = h('button', { type: 'button', class: 'btn btn--ghost btn--small', text: `← ${G.labs.ui.prev}` });
      const next = h('button', { type: 'button', class: 'btn btn--ghost btn--small', text: `${G.labs.ui.next} →` });
      const dots = h('span', { class: 'sgk-lab__dots', 'aria-hidden': 'true' }, ...texts.map(() => h('span')));
      const go = (k: number) => {
        i = Math.max(0, Math.min(texts.length - 1, k));
        setText(count, fmt(G.labs.ui.step, { i: i + 1, n: texts.length }));
        q.textContent = texts[i].q;
        a.textContent = '';
        a.hidden = true;
        reveal.hidden = false;
        prev.disabled = i === 0;
        next.disabled = i === texts.length - 1;
        [...dots.children].forEach((d, j) => d.classList.toggle('is-on', j <= i));
        steps[i]?.apply();
        invalidate();
      };
      reveal.addEventListener('click', () => {
        a.textContent = texts[i].a;
        a.hidden = false;
        reveal.hidden = true;
        (next.disabled ? a : next).focus({ preventScroll: true });
      });
      prev.addEventListener('click', () => go(i - 1));
      next.addEventListener('click', () => go(i + 1));
      stepsHost.append(
        h('div', { class: 'sgk-lab__steps' }, h('header', { class: 'sgk-lab__stephead' }, h('strong', { text: G.labs.ui.explore }), count, dots), q, a, h('div', { class: 'sgk-lab__stepbtns' }, prev, reveal, next)),
      );
      go(0);
    },
    invalidate,
    onCleanup: (fn) => cleanups.push(fn),
  };

  return {
    kit,
    dispose() {
      disposed = true;
      if (raf) cancelAnimationFrame(raf);
      ro.disconnect();
      io.disconnect();
      document.removeEventListener('visibilitychange', onVis);
      // Giải phóng bộ nhớ canvas phụ ngay (không chờ dọn rác).
      for (const v of views)
        for (const c of v.cache.values()) {
          c.canvas.width = 0;
          c.canvas.height = 0;
        }
      for (const f of cleanups) f();
    },
  };
}
