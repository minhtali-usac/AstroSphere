// Khung chung của một mô hình trực quan: sân khấu (các canvas 2D), bảng điều khiển (thanh trượt, nút chọn, hộp kiểm),
// ô số liệu, nút chạy / dừng và «Khám phá từng bước» (Quan sát → Nhận xét).
//
// Vẽ theo yêu cầu: chỉ vẽ lại khi trạng thái đổi (invalidate) hoặc khi đang chạy. Vòng lặp rAF dừng khi thẻ trình
// duyệt bị ẩn hoặc sân khấu cuộn ra khỏi màn hình; không tự chạy khi người dùng giảm chuyển động.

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

/** Trộn hai màu hex (#rrggbb) theo tỉ lệ t. */
export function mix(a: string, b: string, t: number): string {
  const pa = parseInt(a.slice(1, 7), 16);
  const pb = parseInt(b.slice(1, 7), 16);
  const ch = (p: number, s: number) => (p >> s) & 255;
  const c = (s: number) => Math.round(ch(pa, s) + (ch(pb, s) - ch(pa, s)) * Math.max(0, Math.min(1, t)));
  return `rgb(${c(16)},${c(8)},${c(0)})`;
}

/** Thêm độ trong suốt cho màu hex. */
export function alpha(c: string, a: number): string {
  const p = parseInt(c.slice(1, 7), 16);
  return `rgba(${(p >> 16) & 255},${(p >> 8) & 255},${p & 255},${Math.max(0, Math.min(1, a)).toFixed(3)})`;
}

export const FONT = 'Arial, Helvetica, sans-serif';

/** Chữ có viền tối cho dễ đọc trên nền hình. */
export function label(g: CanvasRenderingContext2D, text: string, x: number, y: number, color: string, size = 13, align: CanvasTextAlign = 'center', bold = false): void {
  g.font = `${bold ? 'bold ' : ''}${size}px ${FONT}`;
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
  g.arc(x, y, Math.max(0.1, r), 0, Math.PI * 2);
  g.fillStyle = fill;
  g.fill();
}

export function line(g: CanvasRenderingContext2D, x1: number, y1: number, x2: number, y2: number, color: string, width = 1, dash: number[] | null = null): void {
  g.beginPath();
  g.moveTo(x1, y1);
  g.lineTo(x2, y2);
  g.strokeStyle = color;
  g.lineWidth = width;
  g.setLineDash(dash ?? []);
  g.stroke();
  g.setLineDash([]);
}

/** Mũi tên từ (x1, y1) tới (x2, y2). */
export function arrow(g: CanvasRenderingContext2D, x1: number, y1: number, x2: number, y2: number, color: string, width = 1.5, head = 8): void {
  line(g, x1, y1, x2, y2, color, width);
  const a = Math.atan2(y2 - y1, x2 - x1);
  g.beginPath();
  g.moveTo(x2, y2);
  g.lineTo(x2 - head * Math.cos(a - 0.45), y2 - head * Math.sin(a - 0.45));
  g.moveTo(x2, y2);
  g.lineTo(x2 - head * Math.cos(a + 0.45), y2 - head * Math.sin(a + 0.45));
  g.strokeStyle = color;
  g.lineWidth = width;
  g.stroke();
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
  /** Thêm một canvas vào sân khấu. `ratio` = rộng / cao. `area` đặt tên ô lưới (bố cục trong CSS). */
  view(label: string, ratio: number, draw: Draw, area?: string): View;
  /** Nhóm điều khiển có tiêu đề. */
  group(title: string, ...els: (HTMLElement | null)[]): HTMLElement;
  slider(o: SliderOpts): Slider;
  chips<T extends string>(label: string, opts: ChipOpt<T>[], value: T, onChange: (id: T) => void): Chips<T>;
  toggle(label: string, value: boolean, onChange: (v: boolean) => void): Toggle;
  button(label: string, onClick: () => void, cls?: string): HTMLButtonElement;
  /** Bảng số liệu: trả về hàm ghi giá trị theo khóa (chỉ ghi khi đổi). */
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

let uid = 0;

/** Dựng kit cho một mô hình. `stage` nhận canvas, `side` nhận bảng điều khiển, `stepsHost` nhận thẻ khám phá. */
export function createKit(stage: HTMLElement, side: HTMLElement, stepsHost: HTMLElement): { kit: Kit; dispose: () => void } {
  const colors = palette();
  const reduced = !!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
  const views: { canvas: HTMLCanvasElement; draw: Draw; w: number; h: number }[] = [];
  const cleanups: (() => void)[] = [];
  let raf = 0;
  let dirty = true;
  let tick: ((dt: number) => void) | null = null;
  let playing = false;
  let visible = true;
  let last = 0;
  let disposed = false;

  const paint = () => {
    for (const v of views) {
      if (!v.w || !v.h) continue;
      const g = v.canvas.getContext('2d');
      if (!g) continue;
      const dpr = Math.min(2, window.devicePixelRatio || 1);
      g.setTransform(dpr, 0, 0, dpr, 0, 0);
      g.clearRect(0, 0, v.w, v.h);
      v.draw(g, v.w, v.h);
    }
  };

  const frame = (t: number) => {
    raf = 0;
    if (disposed) return;
    const running = playing && visible && !document.hidden;
    if (running && tick) {
      const dt = last ? Math.min(0.1, (t - last) / 1000) : 0;
      last = t;
      tick(dt);
      dirty = true;
    } else last = 0;
    if (dirty) {
      dirty = false;
      paint();
    }
    if (running) raf = requestAnimationFrame(frame);
  };
  const schedule = () => {
    if (!raf && !disposed) raf = requestAnimationFrame(frame);
  };
  const invalidate = () => {
    dirty = true;
    schedule();
  };

  const ro = new ResizeObserver((entries) => {
    for (const e of entries) {
      const v = views.find((x) => x.canvas === e.target);
      if (!v) continue;
      const r = e.contentRect;
      const dpr = Math.min(2, window.devicePixelRatio || 1);
      v.w = r.width;
      v.h = r.height;
      v.canvas.width = Math.max(1, Math.round(r.width * dpr));
      v.canvas.height = Math.max(1, Math.round(r.height * dpr));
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
    view(labelText, ratio, draw, area) {
      const canvas = h('canvas', { class: 'sgk-lab__canvas', role: 'img', 'aria-label': labelText });
      const wrap = h('figure', { class: 'sgk-lab__view' }, canvas);
      wrap.style.setProperty('--ratio', String(ratio));
      if (area) wrap.style.gridArea = area;
      stage.append(wrap);
      views.push({ canvas, draw, w: 0, h: 0 });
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
        setLabel: (t) => canvas.getAttribute('aria-label') !== t && canvas.setAttribute('aria-label', t),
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
      const sync = () => {
        const v = Number(input.value);
        const text = o.format(v);
        setText(out, text);
        input.setAttribute('aria-valuetext', text);
        return v;
      };
      input.addEventListener('input', () => {
        o.onInput(sync());
        invalidate();
      });
      sync();
      const el = h('div', { class: 'sgk-lab__slider' }, h('label', { class: 'sgk-lab__slabel', htmlFor: id }, h('span', { text: o.label }), out), input);
      return {
        el,
        get: () => Number(input.value),
        set(v, fire = true) {
          input.value = String(v);
          const nv = sync();
          if (fire) o.onInput(nv);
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
        if (c) setText(c, value);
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
      for (const f of cleanups) f();
    },
  };
}
