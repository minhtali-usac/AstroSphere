// Lớp giảng giải của «Chuyện trời Việt» (docs/chuyen-troi-viet-mach-truyen.md): trang «Trước khi lên đường», thẻ chuyển hồi,
// thẻ bối cảnh đầu chặng, «Điều đọng lại» và câu hỏi tự kiểm tra cuối chặng, phần kết, thuật ngữ bấm được trong phụ đề.
// Lời kể và giọng đọc không đổi: chữ mới nằm ở src/i18n/storyGuide.*.json, cùng mã này trong một phần tải lười riêng.

import { addStrings } from '../i18n';
import { LANG } from '../i18n/locale';
import type vi from '../i18n/storyGuide.vi.json';
import { button, clear, h } from '../ui/dom';
import { STOPS, type StopId } from './stops';
import { beatText, captions, fmt, T } from './text';

type GuideText = typeof vi;
export let G: GuideText;

/** Hồi của từng chặng (0..3): 1–4, 5–6, 7–10, 11–12. */
export const ACT_OF: readonly number[] = [0, 0, 0, 0, 1, 1, 2, 2, 2, 2, 3, 3];
const ROMAN = ['I', 'II', 'III', 'IV'];
export const actLabel = (i: number): string => fmt(G.ui.act, { n: ROMAN[ACT_OF[i]] });

// ------------------------------------------------------------ Thuật ngữ
interface Term {
  id: string;
  re: RegExp;
}
let TERMS: Term[] = [];
const esc = (s: string): string => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
function buildTerms(): void {
  TERMS = Object.entries(G.terms)
    .filter(([, x]) => x.match)
    .map(([id, x]) => {
      const alts = x.match.split('|').sort((a, b) => b.length - a.length).map(esc);
      return { id, re: new RegExp(`(?<![\\p{L}\\p{M}])(?:${alts.join('|')})(?![\\p{L}\\p{M}])`, 'iu') };
    });
}
type TermId = keyof GuideText['terms'];

/** Các thuật ngữ có trong `text`, theo thứ tự xuất hiện. */
export function termsIn(text: string): string[] {
  return TERMS.map((t) => ({ id: t.id, at: text.search(t.re) }))
    .filter((x) => x.at >= 0)
    .sort((a, b) => a.at - b.at)
    .map((x) => x.id);
}

/** Chỗ của các thuật ngữ `ids` trong `text` (lần đầu trong dòng), không chồng lên nhau: thuật ngữ nào khớp trước thì giữ. */
export function termSpans(text: string, ids: readonly string[]): { at: number; end: number; id: string }[] {
  const hits: { at: number; end: number; id: string }[] = [];
  for (const id of ids) {
    const m = TERMS.find((x) => x.id === id)?.re.exec(text);
    if (!m) continue;
    const at = m.index;
    const end = at + m[0].length;
    if (!hits.some((x) => at < x.end && end > x.at)) hits.push({ at, end, id });
  }
  return hits.sort((a, b) => a.at - b.at);
}

/** Chữ của một dòng, các thuật ngữ trong `ids` thành nút bấm. */
export function termify(text: string, ids: readonly string[], open: (id: string, el: HTMLElement) => void): (string | Node)[] {
  const out: (string | Node)[] = [];
  let i = 0;
  for (const x of termSpans(text, ids)) {
    if (x.at > i) out.push(text.slice(i, x.at));
    const word = text.slice(x.at, x.end);
    const b: HTMLButtonElement = h('button', {
      type: 'button',
      class: 'story-term-link',
      'data-guide': 'storyTerm',
      'aria-haspopup': 'dialog',
      'aria-label': fmt(G.ui.termAria, { word }),
      text: word,
      onclick: (e: Event) => {
        e.stopPropagation();
        open(x.id, b);
      },
    });
    out.push(b);
    i = x.end;
  }
  if (i < text.length) out.push(text.slice(i));
  return out;
}

/** Mỗi chặng chỉ gạch chân một thuật ngữ ở lần đầu nó xuất hiện, và nhiều nhất `max` thuật ngữ trên một dòng. */
export function lineTerms(id: StopId, beat: number, lines: readonly string[], max: number): string[][] {
  const seen = new Set<string>();
  for (let b = 0; b < beat; b++) for (const t of termsIn(beatText(id, b).t)) seen.add(t);
  return lines.map((l) => {
    const ids = termsIn(l)
      .filter((t) => !seen.has(t))
      .slice(0, max);
    ids.forEach((t) => seen.add(t));
    return ids;
  });
}

// ------------------------------------------------------------ Trang giảng giải
export interface Page {
  kicker: string;
  title: string;
  body: (Node | string)[];
  cls?: string;
}

export interface GuideHost {
  root: HTMLElement;
  /** Tạm giữ lời kể (giọng, phụ đề) trong lúc đọc trang hay thẻ thuật ngữ. */
  hold(on: boolean): void;
  /** Đưa tiêu điểm về khung lời kể. */
  refocus(): void;
}

export interface StoryGuide {
  /** Mở một chuỗi trang; đọc hết hoặc bấm «Bỏ qua» thì gọi `then`. Esc đóng mà không gọi. */
  open(pages: Page[], last: string, then: () => void): void;
  isOpen(): boolean;
  escape(): boolean;
  /** Đóng trang và thẻ đang mở mà không đi tiếp (người xem đã sang chặng khác, mở bản đồ…). */
  dismiss(): void;
  key(e: KeyboardEvent): boolean;
  openTerm(id: string, from: HTMLElement): void;
  pages: {
    before(): Page[];
    bridge(i: number): Page[];
    context(i: number): Page;
    keep(i: number): Page;
    ending(): Page[];
  };
  /** Dòng chữ có thuật ngữ bấm được (dùng ở trang giảng giải). */
  rich(text: string, max?: number): HTMLElement[];
}

const paras = (text: string, f: (t: string) => (Node | string)[]): HTMLElement[] => text.split('\n').map((t) => h('p', null, ...f(t)));

/** Dùng bảng chữ `g` (loadGuide gọi; kiểm thử gọi thẳng). */
export function useGuideText(g: GuideText): void {
  G = g;
  buildTerms();
}

export async function loadGuide(host: GuideHost): Promise<StoryGuide> {
  useGuideText(LANG === 'en' ? ((await import('../i18n/storyGuide.en.json')).default as GuideText) : (await import('../i18n/storyGuide.vi.json')).default);
  addStrings({ guide: G.guide });
  const U = G.ui;

  // ---------------------------------------------------------- Thẻ thuật ngữ
  const termWord = h('h3', { class: 'story-term__word', id: 'story-term-word' });
  const termText = h('p', { class: 'story-term__text' });
  let termFrom: HTMLElement | null = null;
  const termClose = button(U.close, () => closeTerm(), { cls: 'btn--small', guide: 'storyTermClose' });
  const term = h('aside', { class: 'story-term', role: 'dialog', 'aria-labelledby': 'story-term-word', hidden: true }, termWord, termText, termClose);
  function openTerm(id: string, from: HTMLElement): void {
    const x = G.terms[id as TermId];
    if (!x) return;
    termWord.textContent = x.word;
    clear(termText);
    termText.append(...termify(x.text, termsIn(x.text).filter((t) => t !== id).slice(0, 2), openTerm));
    termFrom = from;
    if (term.hidden) host.hold(true);
    term.hidden = false;
    termClose.focus({ preventScroll: true });
  }
  function closeTerm(): boolean {
    if (term.hidden) return false;
    term.hidden = true;
    if (!sheet.isConnected || sheet.hidden) host.hold(false);
    termFrom?.focus({ preventScroll: true });
    termFrom = null;
    return true;
  }
  const rich = (text: string, max = 3): HTMLElement[] => {
    const seen = new Set<string>();
    return paras(text, (t) => {
      const ids = termsIn(t)
        .filter((x) => !seen.has(x))
        .slice(0, max);
      ids.forEach((x) => seen.add(x));
      return termify(t, ids, openTerm);
    });
  };

  // ---------------------------------------------------------- Khung trang
  const kicker = h('p', { class: 'story-sheet__kicker' });
  const title = h('h2', { class: 'story-sheet__title', id: 'story-sheet-title' });
  const body = h('div', { class: 'story-sheet__body' });
  const dots = h('p', { class: 'story-dots', 'aria-hidden': 'true' });
  const backBtn = button(U.back, () => turn(-1), { cls: 'story-back', guide: 'storyBack' });
  const skipBtn = button(U.skip, () => finish(), { cls: 'story-sheet__skip', guide: 'storyGuideSkip' });
  const nextBtn = button(U.next, () => turn(1), { cls: 'btn--primary story-next', guide: 'storyNext' });
  const nextText = nextBtn.querySelector<HTMLElement>('.btn__text')!;
  const box = h('div', { class: 'story-sheet__box' }, kicker, title, body, h('div', { class: 'story-nav story-sheet__nav' }, backBtn, skipBtn, dots, nextBtn));
  const sheet = h('section', { class: 'story-sheet', role: 'dialog', 'aria-labelledby': 'story-sheet-title', hidden: true }, box);
  host.root.append(sheet, term);
  let pages: Page[] = [];
  let at = 0;
  let lastLabel = '';
  let then: (() => void) | null = null;

  function show(): void {
    const p = pages[at];
    kicker.textContent = p.kicker;
    title.textContent = p.title;
    box.className = `story-sheet__box ${p.cls ?? ''}`.trim();
    clear(body);
    body.append(...p.body);
    body.scrollTop = 0;
    backBtn.disabled = at === 0;
    const end = at === pages.length - 1;
    skipBtn.hidden = end;
    nextText.textContent = end ? lastLabel : U.next;
    clear(dots);
    if (pages.length > 1) pages.forEach((_, i) => dots.append(h('i', { class: i === at ? 'is-now' : i < at ? 'is-past' : '' })));
    nextBtn.focus({ preventScroll: true });
  }
  function turn(d: 1 | -1): void {
    if (d > 0 && at === pages.length - 1) return finish();
    at = Math.max(0, Math.min(pages.length - 1, at + d));
    show();
  }
  function close(): void {
    closeTerm();
    sheet.hidden = true;
    host.root.classList.remove('is-sheet');
    host.hold(false);
  }
  function finish(): void {
    const f = then;
    then = null;
    close();
    f?.();
    host.refocus();
  }

  // ---------------------------------------------------------- Nội dung
  const stopTitle = (i: number) => T.stops[STOPS[i].id].title;
  const stopOf = (i: number) => fmt(U.stopOf, { n: i + 1, total: STOPS.length });
  const field = (label: string, text: string) => [h('dt', { text: label }), h('dd', null, ...rich(text))];
  const actQ = (q: string) => h('p', { class: 'story-sheet__q' }, h('span', { text: U.actQ }), h('strong', { text: q }));
  const BRIDGE = G.bridges as Partial<Record<StopId, { title: string; q: string; text: string }>>;

  const P: StoryGuide['pages'] = {
    before: () =>
      G.before.map((x, i) => ({
        kicker: fmt(U.beforeOf, { n: i + 1, total: G.before.length }),
        title: x.title,
        body: [...rich(x.text)],
        cls: 'is-read',
      })),
    bridge(i) {
      const x = BRIDGE[STOPS[i].id];
      return x ? [{ kicker: actLabel(i), title: x.title, body: [actQ(x.q), ...rich(x.text)], cls: 'is-read' }] : [];
    },
    context(i) {
      const s = G.stops[STOPS[i].id];
      const first = i === 0 || ACT_OF[i - 1] !== ACT_OF[i];
      return {
        kicker: `${actLabel(i)} · ${stopOf(i)}`,
        title: stopTitle(i),
        body: [
          ...(first && !BRIDGE[STOPS[i].id] ? [actQ(G.acts[ACT_OF[i]].q)] : []),
          h('dl', { class: 'story-sheet__facts' }, ...field(U.where, s.where), ...field(U.when, s.when), ...field(U.who, s.who)),
          h('h3', { text: U.why }),
          ...rich(s.why),
        ],
      };
    },
    keep(i) {
      const s = G.stops[STOPS[i].id];
      return {
        kicker: `${stopOf(i)} · ${stopTitle(i)}`,
        title: U.keep,
        body: [
          h('p', { class: 'story-sheet__keep', text: s.keep }),
          h('h3', { text: U.check }),
          ...s.check.map((c) =>
            h('details', { class: 'story-check' }, h('summary', { 'data-guide': 'storyAnswer' }, h('span', { text: c.q }), h('span', { class: 'story-check__show', text: U.answer })), h('p', { text: c.a })),
          ),
        ],
      };
    },
    ending: () =>
      G.ending.map((x, i) => ({
        kicker: fmt(U.endingOf, { n: i + 1, total: G.ending.length }),
        title: x.title,
        body: [...rich(x.text)],
        cls: 'is-read',
      })),
  };

  return {
    open(list, last, f) {
      if (!list.length) return f();
      closeTerm();
      pages = list;
      at = 0;
      lastLabel = last;
      then = f;
      sheet.hidden = false;
      host.root.classList.add('is-sheet');
      host.hold(true);
      show();
    },
    isOpen: () => !sheet.hidden,
    dismiss() {
      then = null;
      if (!sheet.hidden) close();
      else closeTerm();
    },
    escape() {
      if (closeTerm()) return true;
      if (sheet.hidden) return false;
      then = null;
      close();
      host.refocus();
      return true;
    },
    key(e) {
      if (e.key === 'Escape') return false;
      if (!term.hidden) return true;
      if (sheet.hidden) return false;
      if (e.target instanceof HTMLElement && e.target.closest('summary,details')) return true;
      if (e.key === 'ArrowRight') turn(1);
      else if (e.key === 'ArrowLeft') turn(-1);
      return true;
    },
    openTerm,
    pages: P,
    rich,
  };
}

/** Bốn hồi trên bản đồ hành trình: tên hồi, câu hỏi của hồi và các chặng. */
export function actsLegend(): HTMLElement {
  const FIRST = [0, 4, 6, 10];
  return h(
    'ol',
    { class: 'story-map__acts', 'aria-label': G.ui.acts },
    ...G.acts.map((a, k) =>
      h(
        'li',
        null,
        h('span', { class: 'story-map__actno', text: `${fmt(G.ui.act, { n: ROMAN[k] })} · ${fmt(G.ui.actStops, { from: FIRST[k] + 1, to: (FIRST[k + 1] ?? STOPS.length) })}` }),
        h('span', { class: 'story-map__actname', text: a.name }),
        h('span', { class: 'story-map__actq', text: a.q }),
      ),
    ),
  );
}

/** Câu phụ đề của một nhịp (để kiểm thử: thuật ngữ được gạch chân ở đâu). */
export const beatLines = (id: StopId, beat: number): string[] => captions(beatText(id, beat).t);
