// «Chuyện trời Việt»: phần tải lười, mở từ nút trên thanh trên cùng (src/ui/story.ts).
//
// Mười hai chặng kể chuyện trên một bầu trời tính thật. Kịch bản ở stops.ts, chữ ở src/i18n/story.*.json, phép tính ở
// ephem.ts và sky.ts, hình ở src/scene/story/stage.ts. Tệp này giữ nhịp kể: chuyển cảnh, thử thách, bản đồ hành trình,
// chế độ tự khám phá. Lời kể hiện từng câu như phụ đề phim và tự chạy trong một nhịp; tới thử thách thì chờ người xem.
// Không đổi trạng thái của mô phỏng chính; ngừng vẽ khi mở bản đồ hoặc khi thẻ trình duyệt bị ẩn.

import './story.css';
import canopusUrl from '../assets/story/canopus.webp';
import cruxUrl from '../assets/story/crux.webp';
import doiUrl from '../assets/story/doi.webp';
import ruongUrl from '../assets/story/ruong.webp';
import cuaUrl from '../assets/story/cua.webp';
import bangUrl from '../assets/story/bang.webp';
import kieuUrl from '../assets/story/kieu.webp';
import dnntcUrl from '../assets/story/dnntc.webp';
import dvskttUrl from '../assets/story/dvsktt.webp';
import lich1944Url from '../assets/story/lich1944.webp';
import mmpheUrl from '../assets/story/mmphe.webp';
import lunarUrl from '../assets/story/lunar.webp';
import orionUrl from '../assets/story/orion.webp';
import pleiadesUrl from '../assets/story/pleiades.webp';
import rhoUrl from '../assets/story/rho.webp';
import solarUrl from '../assets/story/solar.webp';
import { fmtDeg, fmtLat } from '../astro/format';
import { catalogArrays, getCatalogStar } from '../data/catalog';
import { RINGED, ringRadius, StoryStage, type StageLabel } from '../scene/story/stage';
import { button, checkbox, clear, guide, h, setText } from '../ui/dom';
import { isPlainObject, readJson, writeJson } from '../ui/storage';
import { storyAddress } from './address';
import type { ArtId, GroupId } from './asterisms';
import { fromJdUt, type SolarPeak } from './ephem';
import { buildPanel, type Panel } from './panels';
import { groupStars, Sky } from './sky';
import { StorySound } from './sound';
import type { Page, StoryGuide } from './guide';
import { DEFAULT_SCENE, newMoons1817, sceneAt, SITES, STOP_IDS, STOPS, type Dial, type PanelId, type Scene, type StopId } from './stops';
import { beatText, captionMs, captions, clockText, dateText, fmt, groupName, num, T, type ActText } from './text';
import { StoryVoice } from './voice';

type PhotoId = keyof typeof T.photo;
const PHOTO_URL: Record<PhotoId, string> = { pleiades: pleiadesUrl, orion: orionUrl, rho: rhoUrl, solar: solarUrl, lunar: lunarUrl, canopus: canopusUrl, crux: cruxUrl, doi: doiUrl, ruong: ruongUrl, cua: cuaUrl, bang: bangUrl, kieu: kieuUrl, dnntc: dnntcUrl, dvsktt: dvskttUrl, lich1944: lich1944Url, mmphe: mmpheUrl };
const PHOTO_OF: Partial<Record<GroupId, PhotoId>> = { tua: 'pleiades', cay: 'orion', ba: 'orion', orion: 'orion', ruong: 'orion', tam: 'rho', scorpius: 'rho', canopus: 'canopus', liet: 'crux' };
/**
 * Ảnh có hình sao nhận ra được thì xoay theo bầu trời đang hiện. `north`: hướng Bắc trong tệp ảnh, độ,
 * từ phía trên theo chiều kim đồng hồ; `x`, `y`: tâm nhóm sao; `size`: bề ngang ảnh so với khung (%).
 */
const PHOTO_SKY: Partial<Record<PhotoId, { group: GroupId; north: number; x: number; y: number; size: number }>> = {
  pleiades: { group: 'tua', north: 0.6, x: 47.2, y: 46, size: 128 },
  crux: { group: 'liet', north: 0, x: 50, y: 50, size: 108 },
};
const PHOTO_GROUPS = Object.keys(PHOTO_OF) as GroupId[];
const RAD = Math.PI / 180;

export const STORY_STORAGE_KEY = 'astrosphere.story.v1';
interface StoryState {
  /** «Nghe kể»: không có trang giảng giải (mặc định là «Giảng giải»). */
  plain?: true;
  /** Đã xem trang «Trước khi lên đường». */
  intro?: true;
  done: StopId[];
  last: StopId | null;
  /** Tắt tiếng nền. */
  mute?: boolean;
  /** Tắt giọng kể. */
  silent?: boolean;
}
const isStop = (v: unknown): v is StopId => (STOP_IDS as readonly unknown[]).includes(v);
const isStoryState = (v: unknown): v is StoryState => isPlainObject(v) && Array.isArray(v.done) && v.done.every(isStop) && (v.last === null || isStop(v.last));

export interface StorySession {
  /** Esc: đóng lớp đang mở trên cùng (true = đã dùng phím). */
  escape(): boolean;
  dispose(): void;
}

const NUMS = ['lat', 'lon', 'day', 'hour', 'fov', 'dist', 'ty', 'px', 'pz', 'xray'] as const;
/** Biểu tượng micro của nút giọng kể, có vạch chéo khi tắt. */
const MIC =
  '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><rect x="9" y="3" width="6" height="11" rx="3" fill="currentColor"/><path d="M5.5 11a6.5 6.5 0 0 0 13 0M12 17.5V21"/><path class="story-voice__off" d="M4 4l16 16"/></svg>';
const FREE_NAMED: readonly GroupId[] = ['tua', 'cay', 'phong', 'liet'];
const FREE_SHOW: readonly GroupId[] = ['tua'];
const FREE_DRAW: readonly GroupId[] = ['cay', 'ruong', 'phong', 'tam', 'vi', 'liet'];
const NONE: readonly GroupId[] = [];
const NO_ART: readonly ArtId[] = [];
/** Chữ của các nhóm sao có đồ hình nằm cạnh hình, không đè lên hình (độ từ tâm ảnh: phải, xuống). */
const ART_SPOT: Partial<Record<GroupId, { art: ArtId; at: readonly [number, number]; name?: readonly [number, number] }>> = {
  phong: { art: 'thannong', at: [16, -8], name: [4.5, -18.4] },
  tam: { art: 'thannong', at: [-6.6, 0.2] },
  vi: { art: 'vit', at: [0.5, 16.4] },
};
const ease = (t: number): number => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
const wrap180 = (x: number): number => ((((x + 180) % 360) + 360) % 360) - 180;
const clamp = (x: number, a: number, b: number): number => Math.min(b, Math.max(a, x));
const isOutside = (s: Scene): boolean => s.dist > 400;
const pct = (x: number): string => `${num(x * 100, x < 0.095 && x > 0 ? 1 : 0)}%`;
const deg0 = (x: number): string => fmtDeg(x, 0);
const deg1 = (x: number): string => fmtDeg(x, 1);
/** Biên độ cao của hướng nhìn: nhìn từ ngoài, quanh cây biểu, hay đứng tại chỗ. */
const altRange = (s: Scene): readonly [number, number] => (s.through ? [-89, 89] : isOutside(s) ? [-80, 10] : s.gnomon ? [-70, -2] : [-12, 88]);

interface DialState {
  d: Dial;
  value: number;
  shown: number;
  seen: { min: number; max: number };
  auto: { path: number[]; speed: number } | null;
  solved: boolean;
}

export function startStory(o: { dialog: HTMLDialogElement; host: HTMLElement; close(): void }): StorySession {
  const reduced = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;
  const saved = readJson(STORY_STORAGE_KEY, isStoryState, { done: [], last: null });
  const done = new Set<StopId>(saved.done);
  let last = saved.last;
  const address = storyAddress();
  /** Chặng được gửi qua đường dẫn, chờ người xem bấm «Bắt đầu» (trình duyệt chỉ cho phát tiếng sau một lần bấm). */
  let asked = address.asked ? STOP_IDS.indexOf(address.asked) : null;
  const sound = new StorySound(saved.mute !== true);
  const save = () =>
    writeJson(STORY_STORAGE_KEY, { done: [...done], last, ...(sound.enabled ? {} : { mute: true }), ...(voiceOn ? {} : { silent: true }), ...(explain ? {} : { plain: true }), ...(introSeen ? { intro: true } : {}) });
  /** Lớp giảng giải (src/story/guide.ts, tải lười): bật sẵn; «Nghe kể» chỉ còn lời kể và thuật ngữ bấm được. */
  let explain = saved.plain !== true;
  let introSeen = saved.intro === true;
  let gm: typeof import('./guide') | null = null;
  let gui: StoryGuide | null = null;
  /** Đang đọc trang giảng giải hay thẻ thuật ngữ: lời kể đứng chờ. */
  let held = false;
  let voiceOn = saved.silent !== true;
  const voice = new StoryVoice(voiceOn, (talking, ended) => {
    sound.duck(talking);
    // Kể xong câu cuối của nhịp: nghỉ một chút rồi sang nhịp sau.
    if (ended && !waiting4me()) nextLineAt = performance.now() + 350;
  });
  const voiceKey = () => `${stopNow().id}-${beat}`;

  // ------------------------------------------------------------ Trạng thái
  let stopIdx = 0;
  let beat = 0;
  /** Cảnh đích và cảnh đang hiện (các số của cảnh đang hiện có thể còn đang trôi). */
  let target: Scene = sceneAt(STOPS[0], 0);
  let cur: Scene = { ...target };
  const sky = new Sky(cur);
  let tween: { from: Scene; view: { az: number; alt: number }; t0: number; ms: number } | null = null;
  /** Đang chờ màn mờ để cắt sang cảnh mới. */
  let pending = false;
  let view = { az: cur.az, alt: cur.alt };
  /** Người xem xoay và phóng thêm so với lời kể. */
  let drag = { az: 0, alt: 0, zoom: 1 };
  let dial: DialState | null = null;
  let picking = false;
  /** Đang ở cảnh mở chặng: máy quay còn nhìn thấp vào người và nhà. */
  let opening = false;
  /** Màn đang kín, chờ dựng xong bối cảnh: không vẽ để dành sức cho việc dựng. */
  let loading = false;
  let free = false;
  let freeDay = 0;
  const freeOpt = { lines: true, names: true, guides: false };
  let mapOpen = false;
  let started = false;
  let panel: Panel | null = null;
  let panelId: PanelId | null = null;
  let raf = 0;
  let lastT = 0;
  /** Cảnh đã đổi, cần tính lại bầu trời (không chỉ là chuyển động nền). */
  let dirty = true;
  /** Giây của chuyển động nền: nước, gió, người. */
  let clock = 0;
  let beatAt = 0;
  /** Câu phụ đề của nhịp đang kể, câu đang hiện, và lúc hiện câu kế tiếp. */
  let caps: (string | HTMLElement)[] = [];
  let line = 0;
  let nextLineAt = Infinity;
  let playing = !reduced;
  let disposed = false;
  let timers: number[] = [];
  const later = (f: () => void, ms: number) => {
    timers.push(window.setTimeout(f, ms));
  };

  // ------------------------------------------------------------ Khung
  const stageHost = guide('storyView', h('div', { class: 'story-stage', role: 'img', 'aria-label': T.ui.stageAria }));
  const veil = h('div', { class: 'story-veil', 'aria-hidden': 'true' });
  const tip = h('p', { class: 'story-tip', role: 'status', hidden: true });
  const place = h('span', { class: 'story-where__place' });
  const when = h('span', { class: 'story-where__when', title: T.ui.solarTime });
  const where = h('p', { class: 'story-where' }, place, when);
  const kicker = h('p', { class: 'story-top__kicker' });
  const title = h('h2', { class: 'story-top__title', id: 'story-title', text: T.ui.title });
  const mapBtn = button(T.ui.map, () => (mapOpen ? closeMap() : openMap()), { cls: 'btn--top story-btn', icon: '✦', title: T.ui.map, guide: 'storyMap' });
  const srcBtn = button(T.ui.sources, () => openSources(!!sources.hidden), { cls: 'btn--top story-btn', icon: '¶', title: T.ui.sources, guide: 'storySources' });
  const freeBtn = button(T.ui.free, () => setFree(!free), { cls: 'btn--top story-btn', icon: '◎', title: T.ui.free, guide: 'storyFree' });
  srcBtn.setAttribute('aria-expanded', 'false');
  freeBtn.setAttribute('aria-pressed', 'false');
  const modeBtn = button('', () => setExplain(!explain), { cls: 'btn--top story-btn', icon: 'ⓘ', guide: 'storyMode' });
  modeBtn.hidden = true;
  const closeBtn = button(T.ui.close, () => o.close(), { cls: 'btn--top story-btn', icon: '←', title: T.ui.close, guide: 'storyClose' });
  const top = h('header', { class: 'story-top' }, closeBtn, h('div', { class: 'story-top__text' }, kicker, title), h('div', { class: 'story-top__btns' }, modeBtn, mapBtn, srcBtn, freeBtn));
  const panelHost = h('div', { class: 'story-panels' });

  // ------------------------------------------------------------ Thẻ lời dẫn
  const badges = h('p', { class: 'story-badges' });
  const speech = h('div', { class: 'story-speech', 'aria-live': 'polite' });
  const actHost = h('div', { class: 'story-act' });
  const dots = h('p', { class: 'story-dots', role: 'img' });
  const scroll = h('div', { class: 'story-card__scroll' }, badges, speech, actHost);
  const backBtn = button(T.ui.back, () => step(-1), { cls: 'story-back', guide: 'storyBack' });
  const replayBtn = button(T.ui.replay, () => goStop(stopIdx, true), { cls: 'story-replay', icon: '↺', title: T.ui.replay, guide: 'storyReplay' });
  const nextBtn = button(T.ui.next, () => step(1), { cls: 'btn--primary story-next', guide: 'storyNext' });
  const playBtn = button('', () => setPlaying(!playing), { cls: 'story-icon', icon: '❚❚', guide: 'storyPlay' });
  const soundBtn = button('', () => toggleSound(), { cls: 'story-icon', icon: '♪', guide: 'storySound' });
  const voiceBtn = button('', () => toggleVoice(), { cls: 'story-icon story-voice', icon: ' ', guide: 'storySound' });
  voiceBtn.querySelector('.btn__icon')!.innerHTML = MIC;
  voiceBtn.hidden = !StoryVoice.available;
  const nextText = nextBtn.querySelector<HTMLElement>('.btn__text')!;
  const card = h(
    'section',
    { class: 'story-card', 'aria-label': T.ui.narrator },
    scroll,
    h('div', { class: 'story-nav' }, backBtn, replayBtn, playBtn, voiceBtn, soundBtn, dots, nextBtn),
  );

  // ------------------------------------------------------------ Trang mở chặng
  const chapNo = h('p', { class: 'story-chapter__no' });
  const chapTitle = h('p', { class: 'story-chapter__title' });
  const chapHook = h('p', { class: 'story-chapter__hook' });
  const chapter = h('div', { class: 'story-chapter', hidden: true, onclick: () => endChapter() }, chapNo, chapTitle, chapHook);

  // ------------------------------------------------------------ Trang chờ khi vào từ đường dẫn của một chặng
  const coverBtn = button(T.ui.begin, () => enter(resumeIdx()), { cls: 'btn--primary story-cover__go', guide: 'storyStart' });
  const cover = h('div', { class: 'story-cover', hidden: true }, h('div', { class: 'story-cover__btns' }, coverBtn, button(T.ui.map, () => { asked = null; openMap(); }, { guide: 'storyMap' })));

  // ------------------------------------------------------------ Nguồn
  const srcBody = h('div', { class: 'story-src__body' });
  const srcClose = button(T.ui.close, () => openSources(false), { cls: 'btn--small', guide: 'storySources' });
  const sources = h('aside', { class: 'story-src', hidden: true, 'aria-label': T.ui.sources }, h('div', { class: 'story-src__head' }, h('h3', { text: T.ui.sources }), srcClose), srcBody);

  // ------------------------------------------------------------ Tự khám phá
  const hourRange = guide('storyHour', h('input', { type: 'range', class: 'range', min: 0, max: 24, step: 0.05, 'aria-label': T.free.hour }));
  const hourOut = h('output', { class: 'story-out' });
  const dayRange = guide('storyDay', h('input', { type: 'range', class: 'range', min: -183, max: 183, step: 1, 'aria-label': T.free.days }));
  const dayOut = h('output', { class: 'story-out' });
  hourRange.addEventListener('input', () => freeTo({ hour: Number(hourRange.value) }));
  dayRange.addEventListener('input', () => freeTo({ day: freeDay + Number(dayRange.value) }));
  const freeCheck = (label: string, key: keyof typeof freeOpt, hint?: string) =>
    checkbox(
      label,
      freeOpt[key],
      (v) => {
        freeOpt[key] = v;
        schedule();
      },
      { hint },
    ).el;
  const freeBox = h(
    'section',
    { class: 'story-card story-free', hidden: true, 'aria-label': T.free.title },
    h(
      'div',
      { class: 'story-card__scroll' },
      h('h3', { text: T.free.title }),
      h('p', { class: 'story-free__lede', text: T.free.lede }),
      h('label', { class: 'story-dial' }, h('span', { class: 'story-dial__label', text: T.free.hour }), hourOut, hourRange),
      h('label', { class: 'story-dial' }, h('span', { class: 'story-dial__label', text: T.free.days }), dayOut, dayRange),
      guide('storyLayers', h('div', { class: 'story-free__checks' }, freeCheck(T.free.lines, 'lines', T.free.linesHint), freeCheck(T.free.names, 'names'), freeCheck(T.free.guides, 'guides'))),
    ),
    h('div', { class: 'story-nav' }, button(T.free.reset, () => enterFree(), { guide: 'storyFreeReset' }), button(T.ui.freeOff, () => setFree(false), { cls: 'btn--primary story-next', guide: 'storyFree' })),
  );

  // ------------------------------------------------------------ Bản đồ hành trình
  // Mười hai sao nối nhau như một chòm sao (toạ độ %); trên điện thoại thành danh sách dọc.
  const SPOTS: readonly (readonly [number, number])[] = [[9, 20], [26, 8], [42, 22], [58, 8], [74, 22], [91, 10], [91, 52], [74, 66], [58, 50], [42, 68], [26, 52], [9, 66]];
  const nodes = STOPS.map((s, i) => {
    const x = T.stops[s.id];
    const mark = h('span', { class: 'sr-only' });
    const el = h(
      'li',
      { style: { left: `${SPOTS[i][0]}%`, top: `${SPOTS[i][1]}%` } },
      h(
        'button',
        { type: 'button', class: 'story-node', 'data-guide': 'storyNode', onclick: () => enter(i) },
        h('span', { class: 'story-node__dot', 'aria-hidden': 'true' }),
        h(
          'span',
          { class: 'story-node__text' },
          h('span', { class: 'story-node__meta', text: `${i + 1} · ${(T.map.years as Partial<Record<StopId, string>>)[s.id] ?? s.year ?? T.map.folkGroup}` }),
          h('span', { class: 'story-node__title', text: x.title }),
          h('span', { class: 'story-node__hook', text: x.hook }),
        ),
        mark,
      ),
    );
    return { el, mark };
  });
  const NS = 'http://www.w3.org/2000/svg';
  const lines = document.createElementNS(NS, 'svg');
  lines.setAttribute('viewBox', '0 0 100 100');
  lines.setAttribute('preserveAspectRatio', 'none');
  lines.setAttribute('class', 'story-map__lines');
  lines.setAttribute('aria-hidden', 'true');
  const path = document.createElementNS(NS, 'polyline');
  path.setAttribute('points', SPOTS.map((p) => p.join(',')).join(' '));
  lines.append(path);
  const progress = h('p', { class: 'story-map__progress' });
  const goBtn = button(T.map.start, () => enter(resumeIdx()), { cls: 'btn--primary story-next', guide: 'storyStart' });
  const goText = goBtn.querySelector<HTMLElement>('.btn__text')!;
  const mapGo = h('div', { class: 'story-map__go' }, goBtn, progress);
  let endBtn: HTMLButtonElement | null = null;
  const map = h(
    'section',
    { class: 'story-map', hidden: true, 'aria-label': T.ui.map },
    h(
      'div',
      { class: 'story-map__intro' },
      h('div', null, h('p', { class: 'story-map__lede', text: T.map.lede }), h('p', { class: 'story-map__real', text: T.map.real })),
      mapGo,
    ),
    h('div', { class: 'story-map__sky' }, lines, h('ol', { class: 'story-map__list' }, ...nodes.map((n) => n.el))),
  );

  // ------------------------------------------------------------ Ảnh thật khi phóng to
  const photoImg = h('img', { alt: '', decoding: 'async' });
  const photoTitle = h('p', { class: 'story-photo__title' });
  const photoText = h('p', { class: 'story-photo__text' });
  const photoCredit = h('p', { class: 'story-photo__credit' });
  const photoBox = h('figure', { class: 'story-photo', hidden: true }, h('div', { class: 'story-photo__frame' }, photoImg), h('figcaption', null, h('p', { class: 'story-photo__kicker', text: T.ui.photo }), photoTitle, photoText, photoCredit));
  let photoShown: PhotoId | null = null;
  let photoTimer = 0;
  let photoTurn = NaN;
  function showPhoto(id: PhotoId | null): void {
    if (id === photoShown) return;
    photoShown = id;
    clearTimeout(photoTimer);
    if (!id) {
      photoBox.classList.remove('is-on');
      measure();
      photoTimer = window.setTimeout(() => (photoBox.hidden = true), 450);
      return;
    }
    const p = T.photo[id];
    photoImg.setAttribute('src', PHOTO_URL[id]);
    photoBox.classList.toggle('is-sky', !!PHOTO_SKY[id]);
    photoTurn = NaN;
    turnPhoto();
    photoImg.setAttribute('alt', p.title);
    setText(photoTitle, p.title);
    setText(photoText, p.text);
    setText(photoCredit, p.credit);
    photoBox.hidden = false;
    photoTimer = window.setTimeout(() => photoBox.classList.add('is-on'), 30);
    measure();
  }
  /** Xoay ảnh cho hướng Bắc của ảnh trùng hướng Bắc tại chỗ nhóm sao trong khung cảnh. */
  function turnPhoto(): void {
    const k = photoShown && PHOTO_SKY[photoShown];
    if (!k) {
      if (photoImg.style.transform) photoImg.style.transform = photoImg.style.width = '';
      return;
    }
    const w = sky.where(k.group);
    const [f, a, z] = [cur.lat * RAD, w.alt * RAD, w.az * RAD];
    const north = Math.atan2(-Math.sin(z) * Math.cos(f), Math.sin(f) * Math.cos(a) - Math.cos(f) * Math.sin(a) * Math.cos(z)) / RAD;
    const turn = Math.round(north - k.north);
    if (turn === photoTurn) return;
    photoTurn = turn;
    photoImg.style.width = `${k.size}cqmin`;
    photoImg.style.transform = `rotate(${turn}deg) translate(${-k.x}%, ${-k.y}%)`;
  }
  /** Ảnh chụp thật của vật đang ở giữa khung hình, khi đã phóng đủ gần. */
  function photoNow(az: number, alt: number, fov: number, outside: boolean): PhotoId | null {
    if (picking || mapOpen) return null;
    const held = free ? undefined : STOPS[stopIdx].beats[beat]?.photo;
    if (held) return held;
    if (outside || fov > 36) return null;
    const near = (id: GroupId | 'sun' | 'moon'): boolean => {
      const w = sky.where(id);
      const c = Math.sin(alt * RAD) * Math.sin(w.alt * RAD) + Math.cos(alt * RAD) * Math.cos(w.alt * RAD) * Math.cos((w.az - az) * RAD);
      return Math.acos(clamp(c, -1, 1)) / RAD < fov * 0.42;
    };
    if (sky.sunCovered > 0.25 && sky.alt('sun') > -1 && near('sun')) return 'solar';
    if (sky.moonCovered > 0.3 && sky.alt('moon') > -1 && near('moon')) return 'lunar';
    for (const id of free ? PHOTO_GROUPS : [cur.follow, cur.pin, ...cur.show]) {
      if (!id || id === 'sun' || id === 'moon') continue;
      const p = PHOTO_OF[id];
      if (p && sky.alt(id) > -1 && near(id)) return p;
    }
    return null;
  }

  const root = h('div', { class: 'story' }, top, stageHost, h('div', { class: 'story-cine', 'aria-hidden': 'true' }), where, photoBox, panelHost, card, freeBox, sources, tip, veil, map, chapter, cover);
  clear(o.host);
  o.host.append(root);

  let stage: StoryStage | null = null;
  try {
    stage = new StoryStage(stageHost, T.ui.cardinal);
  } catch (err) {
    console.error(err);
    stageHost.append(h('p', { class: 'story-nogl', text: T.ui.noGl }));
  }

  // ------------------------------------------------------------ Vẽ
  const mags = catalogArrays().mag;
  const bright = Array.from({ length: mags.length }, (_, i) => i)
    .filter((i) => mags[i] < 2.1 && getCatalogStar(i).shortName)
    .sort((a, b) => mags[a] - mags[b]);

  function destView(): { az: number; alt: number } {
    const w = cur.follow ? sky.where(cur.follow) : target;
    // Nhìn rộng thì hạ mắt xuống một chút cho thấy chân trời.
    return { az: w.az, alt: w.alt - (cur.follow && cur.fov > 12 ? Math.min(6, cur.fov / 9) : 0) };
  }
  const fovNow = (): number => {
    // Nhịp chỉ kể, không có gì phải bấm: máy quay tiến vào rất chậm.
    const push = reduced || free || picking || dial || cur.fov < 20 ? 0 : 0.05 * (1 - Math.exp(-(clock - beatAt) / 14));
    return clamp(cur.fov * drag.zoom * (1 - push), 0.7, 100);
  };

  function labelsNow(outside: boolean, visible: boolean, fov: number): StageLabel[] {
    const out: StageLabel[] = [];
    if (fov > 8 && !(cur.gnomon && cur.dist < 2.6)) {
      const c = T.ui.cardinal;
      for (const [text, az] of [[c.n, 0], [c.e, 90], [c.s, 180], [c.w, 270]] as const) out.push({ text, az, alt: 0.6, cls: 'dir' });
    }
    const named = free ? (freeOpt.lines ? FREE_NAMED : NONE) : cur.show;
    if (visible) {
      for (const id of named) {
        const text = groupName(free ? 'kinh' : cur.names, id);
        if (!text) continue;
        const at = sky.where(id);
        // Chữ nằm ngay trên vòng khoanh, hoặc trên sao cao nhất của nhóm, để không che hình.
        const top = outside ? at.alt : RINGED.has(id) ? at.alt + ringRadius({ fov, dist: cur.dist }) : Math.max(...groupStars(id).map((i) => sky.stars.alt[i])) + fov * 0.01;
        const k = free ? undefined : ART_SPOT[id];
        const spot = k && cur.art.includes(k.art) ? (cur.names === 'kinh' && k.name) || k.at : undefined;
        out.push({ text, az: at.az, alt: top, spot });
      }
    }
    if (cur.limitLat !== null && cur.limitLat - cur.lat > 1.5) out.push({ text: T.limit, alt: cur.limitLat - cur.lat + 1.8, az: 180, cls: 'soft' });
    if (free && freeOpt.names && visible) {
      for (const i of bright) {
        if (out.length > 18) break;
        if (sky.stars.alt[i] > 1 || outside) out.push({ text: getCatalogStar(i).shortName, alt: sky.stars.alt[i], az: sky.stars.az[i], cls: 'soft' });
      }
    }
    return out;
  }

  function render(): void {
    if (!stage || disposed) return;
    sky.update(cur);
    sound.scene(cur.land, sky.alt('sun') < -4 && cur.dist < 400);
    const dest = destView();
    if (tween) {
      const k = ease(clamp((performance.now() - tween.t0) / tween.ms, 0, 1));
      view = { az: tween.view.az + wrap180(dest.az - tween.view.az) * k, alt: tween.view.alt + (dest.alt - tween.view.alt) * k };
    } else view = dest;
    const outside = isOutside(cur);
    const fov = fovNow();
    const [lo0, hi] = altRange(cur);
    const skyFirst = !free && !outside && !cur.follow && !cur.gnomon && !cur.through && !cur.filter && cur.xray < 0.4 && cur.dist < 1;
    // Kể chuyện thì chân trời nằm sát phụ đề, trời chiếm hết phần trên; riêng cảnh mở chặng nhìn người trước rồi mới ngước lên.
    const lift = opening ? (tween ? ease(clamp((performance.now() - tween.t0) / tween.ms, 0, 1)) : 0) : 1;
    const lo = skyFirst ? Math.max(lo0, stage.horizonAt(fov, 0.62 + 0.26 * lift)) : lo0;
    const bodyLabels: Partial<Record<keyof typeof T.bodies, string>> = {};
    if (fov > 3) for (const id of free ? (Object.keys(T.bodies) as (keyof typeof T.bodies)[]) : cur.bodies) bodyLabels[id] = T.bodies[id];
    let arc = null;
    if (cur.arc) {
      const a = cur.arc === 'pole' ? { alt: cur.lat, az: 0 } : sky.where(cur.arc);
      arc = { ...a, text: fmt(cur.arc === 'pole' ? T.arc.pole : T.arc.other, { alt: deg1(a.alt) }) };
    }
    stage.draw({
      m: sky.m,
      lat: cur.lat,
      az: view.az + drag.az,
      alt: clamp(view.alt + drag.alt, lo, hi),
      fov,
      dist: cur.dist,
      ty: cur.ty,
      px: cur.px,
      pz: cur.pz,
      hour: cur.hour,
      stars: sky.stars,
      bodies: sky.bodies,
      sunR: sky.solar.sunR,
      moonR: sky.solar.moonR,
      umbra: sky.umbra,
      land: cur.land,
      show: free ? (freeOpt.lines ? FREE_SHOW : NONE) : cur.show,
      draw: free ? (freeOpt.lines ? FREE_DRAW : NONE) : cur.draw,
      art: free ? NO_ART : cur.art,
      labels: labelsNow(outside, outside || sky.alt('sun') < -6 || cur.xray > 0.4, fov),
      xray: cur.xray,
      equator: cur.equator || (free && freeOpt.guides),
      ecliptic: cur.ecliptic || (free && freeOpt.guides),
      limitLat: cur.limitLat,
      gnomon: cur.gnomon,
      filter: cur.filter,
      through: cur.through,
      // Trời quay 15,041° mỗi giờ.
      trailFrom: cur.trailFrom === null ? null : sky.m.lst - (cur.hour - cur.trailFrom) * 15.0410686,
      arc,
      pin: cur.pin,
      bodyLabels,
    });
    showPhoto(photoNow(view.az + drag.az, clamp(view.alt + drag.alt, lo, hi), fov, outside));
    turnPhoto();
    setText(place, fmt(T.places[cur.place], { lat: fmtLat(cur.lat, 1) }));
    // Trời đang tự xoay thì đồng hồ nhảy từng 5 phút cho dễ đọc.
    const shown = cur.spin === null ? cur.hour : Math.floor(cur.hour * 12 + 1e-6) / 12;
    setText(when, `${dateText(cur.day, shown)} · ${clockText(shown)}`);
    panel?.update(cur.hour, beat);
  }

  function schedule(): void {
    dirty = true;
    wake();
  }
  function wake(): void {
    if (!raf && !disposed && !loading) raf = requestAnimationFrame(frame);
  }
  /** Có chuyển động nền không: không khi giảm chuyển động, đang mở bản đồ, hoặc thẻ bị ẩn. */
  const alive = () => !reduced && !!stage && !disposed && !mapOpen && !document.hidden;

  // Máy yếu: khung hình chậm kéo dài thì hạ độ phân giải từng nấc.
  const fixed = new URLSearchParams(location.search).get('quality') === 'fixed';
  let slow = 0;
  function pace(ms: number): void {
    if (fixed || !stage || ms > 250) return;
    slow = slow * 0.95 + (ms > 27 ? 1 : 0) * 0.05;
    if (slow > 0.6 && stage.pixelRatio > 0.8) {
      stage.setPixelRatio(Math.max(0.75, stage.pixelRatio * 0.8));
      slow = 0;
    }
  }

  /** Tốc độ trời xoay lúc nhanh nhất (giờ trong ngày mỗi giây) và tốc độ hiện tại. */
  const SPIN = 0.42;
  let spinV = 0;
  /** Cảnh vết sao còn chưa xoay tới giờ cuối. */
  const spinning = () => cur.spin !== null && cur.hour < cur.spin;
  function frame(now: number): void {
    raf = 0;
    if (loading) return;
    const dt = Math.min(0.1, (now - lastT) / 1000);
    if (alive()) {
      pace(now - lastT);
      clock += dt;
      stage!.clock(clock);
    }
    lastT = now;
    const redraw = dirty;
    dirty = false;
    let busy = false;
    if (tween) {
      const k = clamp((performance.now() - tween.t0) / tween.ms, 0, 1);
      const e = ease(k);
      for (const n of NUMS) {
        const [a, b] = [tween.from[n], target[n]];
        cur[n] = n === 'fov' ? a * Math.pow(b / a, e) : a + (b - a) * e;
      }
      if (k >= 1) {
        cur = { ...target };
        tween = null;
        opening = false;
      }
      busy = true;
    } else if (dial && !pending && !free) {
      if (dial.auto) {
        const goal = dial.auto.path[0];
        const s = dial.auto.speed * dt;
        dial.value = Math.abs(goal - dial.value) <= s ? goal : dial.value + Math.sign(goal - dial.value) * s;
        if (dial.value === goal) dial.auto.path.shift();
        if (!dial.auto.path.length) dial.auto = null;
        if (range) range.value = String(dial.value);
        busy = true;
      }
      const gap = dial.value - dial.shown;
      dial.shown = reduced || Math.abs(gap) < (dial.d.max - dial.d.min) * 2e-4 ? dial.value : dial.shown + gap * Math.min(1, dt * 10);
      dial.seen = { min: Math.min(dial.seen.min, dial.shown), max: Math.max(dial.seen.max, dial.shown) };
      Object.assign(target, dial.d.apply(dial.shown));
      cur = { ...target };
      if (dial.shown !== dial.value) busy = true;
    }
    // Cảnh vết sao: cả bầu trời quay quanh thiên cực, nhanh dần rồi chậm lại khi gần sáng.
    const turning = playing && spinning() && !tween && !pending && !free && alive();
    if (turning) {
      spinV = Math.min(SPIN, spinV + dt * SPIN * 0.5, 0.03 + (cur.spin! - cur.hour) * 0.5);
      cur.hour = Math.min(cur.spin!, cur.hour + spinV * dt);
    } else spinV = 0;
    if (busy || redraw || turning) {
      render();
      if (dial && !tween && !pending && !free) dialRead(dial);
    } else if (alive()) stage!.tick(clock);
    if (busy) schedule();
    else if (alive()) wake();
    followVoice();
    if (now > nextLineAt) autoLine();
  }

  /** Chuyển sang cảnh mới: lướt tới, hoặc (khi đổi nơi, đổi ngày, đổi kiểu nhìn) mờ dần rồi hiện. */
  function moveTo(next: Scene, opts: { ms?: number; glide?: boolean; cut?: boolean } = {}): void {
    const jump =
      !!opts.cut ||
      next.land !== cur.land ||
      next.gnomon !== cur.gnomon ||
      isOutside(next) !== isOutside(cur) ||
      (!opts.glide && (Math.abs(next.day - cur.day) > 0.5 || Math.abs(next.lat - cur.lat) > 3 || Math.abs(next.hour - cur.hour) > 3));
    // Giảm chuyển động: hiện luôn vết sao của cả đêm.
    target = reduced && next.spin !== null ? { ...next, hour: next.spin } : next;
    opening = false;
    const apply = () => {
      pending = false;
      if (disposed) return;
      const same = cur.follow === target.follow && cur.az === target.az && cur.alt === target.alt && !drag.az && !drag.alt && drag.zoom === 1 && NUMS.every((n) => cur[n] === target[n]);
      if (jump || reduced || same) {
        cur = { ...target };
        tween = null;
      } else {
        // Các công tắc của cảnh mới có hiệu lực ngay; các con số trôi dần.
        const from = { ...cur, fov: fovNow() };
        cur = { ...target };
        for (const n of NUMS) cur[n] = from[n];
        tween = { from, view: { az: view.az + drag.az, alt: view.alt + drag.alt }, t0: performance.now(), ms: opts.ms ?? 2000 };
      }
      drag = { az: 0, alt: 0, zoom: 1 };
      schedule();
    };
    if (jump && !opts.cut && !reduced) {
      pending = true;
      tween = null;
      veil.classList.add('is-on');
      later(() => {
        apply();
        veil.classList.remove('is-on');
      }, 320);
    } else apply();
  }

  // ------------------------------------------------------------ Kể chuyện
  const stopNow = () => STOPS[stopIdx];
  const actNow = () => stopNow().beats[beat].act;
  function resumeIdx(): number {
    if (asked !== null) return asked;
    if (last && !done.has(last)) return STOP_IDS.indexOf(last);
    const next = STOP_IDS.findIndex((id) => !done.has(id));
    return next < 0 ? 0 : next;
  }

  // ------------------------------------------------------------ Dựng trước bối cảnh
  // Dựng một nơi tốn vài trăm mili giây: chia nhỏ, làm lúc trình duyệt rảnh, ngay khi người xem còn ở bản đồ hoặc ở chặng trước.
  const landsOf = (i: number): Scene['land'][] => {
    const s = STOPS[i];
    return s ? [s.base.land ?? DEFAULT_SCENE.land, ...s.beats.flatMap((b) => b.scene?.land ?? [])] : [];
  };
  const idle = (f: (ms: number) => void): void => {
    if (window.requestIdleCallback) window.requestIdleCallback((d) => f(Math.min(6, d.timeRemaining())), { timeout: 1500 });
    else window.setTimeout(() => f(4), 40);
  };
  let warming = false;
  function warm(): void {
    if (warming || !stage || disposed) return;
    warming = true;
    idle((ms) => {
      warming = false;
      if (disposed) return;
      const now = mapOpen ? (hinted ?? resumeIdx()) : stopIdx;
      const next = [...landsOf(now), ...landsOf(now + 1)].find((l) => !ready.has(l));
      if (!next) return;
      if (stage!.prepare(next, Math.max(2, ms))) ready.add(next);
      warm();
    });
  }
  const ready = new Set<Scene['land']>();
  /** Chặng mà con trỏ hoặc tiêu điểm đang đặt trên bản đồ: rất có thể sắp được mở. */
  let hinted: number | null = null;
  nodes.forEach(({ el }, i) => {
    const hint = () => {
      hinted = i;
      warm();
    };
    el.addEventListener('pointerenter', hint);
    el.addEventListener('focusin', hint);
  });
  /** Dựng nốt nơi `land` dưới màn kín, mỗi khung hình một ít để chữ mở chặng vẫn chạy êm, rồi gọi `then`. */
  function whenReady(land: Scene['land'], then: () => void): void {
    const token = ++waiting;
    loading = true;
    const go = () => {
      if (disposed || token !== waiting) return;
      if (stage && !ready.has(land)) {
        if (!stage.prepare(land, 9)) return void requestAnimationFrame(go);
        ready.add(land);
      }
      loading = false;
      then();
      wake();
      warm();
    };
    go();
  }
  let waiting = 0;

  function goStop(i: number, quiet = false): void {
    gui?.dismiss();
    clearTimers();
    waiting++;
    loading = false;
    hinted = asked = null;
    leaveFree();
    sources.hidden = true;
    srcBtn.setAttribute('aria-expanded', 'false');
    hideMap();
    stopIdx = i;
    beat = 0;
    started = true;
    last = stopNow().id;
    save();
    const x = T.stops[stopNow().id];
    fillSources();
    syncTitle();
    const first = sceneAt(stopNow(), 0);
    sound.start();
    voice.wake();
    if (quiet) {
      moveTo(first, { cut: true });
      showBeat();
      warm();
      return focusCard();
    }
    sound.cue('bell');
    setText(chapNo, `${gm ? `${gm.actLabel(i)} · ` : ''}${fmt(T.ui.stopOf, { n: i + 1, total: STOPS.length })} · ${x.when}`);
    setText(chapTitle, x.title);
    setText(chapHook, x.hook);
    chapter.hidden = false;
    chapter.classList.remove('is-out');
    root.classList.add('is-chapter');
    showBeat();
    focusCard();
    // Bối cảnh thường đã dựng sẵn từ trước; chưa xong thì tên chặng hiện trên nền tối trong lúc dựng nốt, rồi mới mở màn.
    pending = true;
    tween = null;
    target = first;
    veil.classList.add('is-on');
    const open = !reduced && stopNow().open;
    later(() => {
      pending = false;
      // Người xem đã bấm đi tiếp hoặc mở chế độ tự khám phá trước khi màn kịp mở.
      if (beat || free) return veil.classList.remove('is-on');
      whenReady(first.land, () => {
        if (beat || free) return veil.classList.remove('is-on');
        moveTo({ ...first, ...open }, { cut: true });
        opening = !!open;
        later(() => {
          veil.classList.remove('is-on');
          // Cảnh mở: máy quay vào từ khung cảnh có người, rồi ngước lên trời.
          if (open && !beat && !free) {
            moveTo(first, { ms: 8500, glide: true });
            opening = true;
          }
          later(endChapter, 4600);
        }, 60);
      });
    }, 420);
  }
  function syncTitle(): void {
    setText(kicker, mapOpen ? T.map.kicker : `${gm ? `${gm.actLabel(stopIdx)} · ` : ''}${fmt(T.ui.stopOf, { n: stopIdx + 1, total: STOPS.length })}`);
    setText(title, mapOpen ? T.ui.title : T.stops[stopNow().id].title);
    address.show(cover.hidden ? (mapOpen ? null : stopNow().id) : STOP_IDS[asked!]);
  }

  function endChapter(): void {
    if (!chapterOn()) return;
    chapter.classList.add('is-out');
    root.classList.remove('is-chapter');
    later(() => (chapter.hidden = true), reduced ? 0 : 700);
    showLine(0);
  }
  const chapterOn = () => !chapter.hidden && !chapter.classList.contains('is-out');
  const focusCard = () => nextBtn.focus({ preventScroll: true });

  function markDone(): void {
    if (beat !== stopNow().beats.length - 1) return;
    done.add(stopNow().id);
    save();
  }

  function step(d: 1 | -1): void {
    if (mapOpen || free || gui?.isOpen()) return;
    if (chapterOn()) return endChapter();
    if (d > 0 && line < caps.length - 1) return showLine(line + 1);
    const beats = stopNow().beats;
    if (d < 0 && line > 0) return showLine(line - 1);
    if (d < 0 && beat === 0) return;
    if (d > 0 && beat === beats.length - 1) return enter(stopIdx + 1, stopIdx);
    beat += d;
    const b = beats[beat];
    moveTo(sceneAt(stopNow(), beat), d > 0 ? { ms: b.ms, glide: b.glide } : {});
    showBeat();
    markDone();
  }

  function showBeat(): void {
    const s = stopNow();
    const b = s.beats[beat];
    const x = beatText(s.id, beat);
    dial = null;
    picking = false;
    tip.hidden = true;
    voice.stop();
    clear(badges);
    badges.append(h('span', { class: 'story-layer', text: T.layer[b.layer ?? s.layer] }));
    const lines = reduced ? x.t.split('\n') : captions(x.t);
    capTerms = gm ? gm.lineTerms(s.id, beat, lines, explain ? 3 : 2) : [];
    caps = reduced ? [h('div', { class: 'story-all' }, ...lines.map((t, k) => h('p', null, ...richLine(t, k))))] : lines;
    if (x.quote) {
      const q = h(
        'blockquote',
        { class: 'story-quote' },
        x.quote.han ? h('p', { class: 'story-quote__han', lang: 'zh-Hant', text: x.quote.han }) : null,
        h('p', { text: x.quote.text }),
        h('footer', { text: x.quote.src }),
      );
      if (reduced) (caps[0] as HTMLElement).append(q);
      else caps.push(q);
    }
    clear(actHost);
    actHost.classList.remove('is-done');
    beatAt = clock;
    if (b.act && x.act) buildAct(x.act);
    clear(dots);
    dots.setAttribute('aria-label', fmt(T.ui.beatOf, { n: beat + 1, total: s.beats.length }));
    s.beats.forEach((_, i) => dots.append(h('i', { class: i === beat ? 'is-now' : i < beat ? 'is-past' : '' })));
    scroll.scrollTop = 0;
    const want = b.panel ?? null;
    if (want !== panelId) {
      clear(panelHost);
      panelId = want;
      panel = want ? buildPanel(want) : null;
      if (panel) panelHost.append(panel.el);
    }
    if (b.cue) sound.cue(b.cue);
    showLine(0);
    if (beat + 1 < s.beats.length) void voice.load(`${s.id}-${beat + 1}`);
  }

  /** Hiện một câu phụ đề; hết câu cuối thì mở thử thách (nếu có). */
  function showLine(i: number): void {
    line = i;
    const x = caps[i];
    clear(speech);
    const text = typeof x === 'string' ? x : (x.textContent ?? '');
    speech.append(h('div', { class: 'story-line' }, typeof x === 'string' ? h('p', null, ...richLine(x, i)) : x));
    backBtn.disabled = beat === 0 && i === 0;
    const end = i === caps.length - 1;
    const act = !!actNow();
    card.classList.toggle('is-act', end && act);
    actHost.hidden = !(end && act);
    // Đang ở trang mở chặng thì chưa tính giờ; gặp thử thách hoặc hết chặng thì chờ người xem.
    lineMs = captionMs(text) * (end ? 1.25 : 1);
    armLine();
    if (chapterOn()) void voice.load(voiceKey());
    else voice.tell(voiceKey(), i);
    syncNext(!act || !end || actHost.classList.contains('is-done'));
    scroll.scrollTop = 0;
    measure();
  }
  let lineMs = 0;
  /** Thuật ngữ được gạch chân trên từng câu phụ đề của nhịp đang kể. */
  let capTerms: string[][] = [];
  const richLine = (t: string, k: number): (string | Node)[] => (gm && gui && capTerms[k]?.length ? gm.termify(t, capTerms[k], gui.openTerm) : [t]);
  /** Câu cuối trước một thử thách hoặc cuối chặng: đứng lại chờ người xem. */
  const waiting4me = () => line === caps.length - 1 && (!!actNow() || beat === stopNow().beats.length - 1);
  function armLine(): void {
    nextLineAt = chapterOn() || waiting4me() ? Infinity : performance.now() + lineMs;
  }
  /** Giọng đang kể thì phụ đề đổi theo giọng; không có giọng thì theo giờ đọc. */
  function followVoice(): void {
    if (voice.at(voiceKey()) < 0) return;
    nextLineAt = Infinity;
    if (line < caps.length - 1 && voice.past(voiceKey(), line)) showLine(line + 1);
  }
  const syncVoice = () => voice.hold((!playing && !reduced) || free || mapOpen || held || !sources.hidden || document.hidden);
  function autoLine(): void {
    // Người xem đang dừng, đang đọc nguồn, cảnh còn đang lướt hay trời còn đang xoay: đợi thêm.
    if (!playing || free || mapOpen || held || !sources.hidden || pending || pointers.size || ((tween || spinning()) && line === caps.length - 1)) {
      nextLineAt = performance.now() + 900;
      return;
    }
    nextLineAt = Infinity;
    step(1);
  }
  function setPlaying(on: boolean): void {
    playing = on;
    syncToggles();
    syncVoice();
    if (on && nextLineAt < Infinity) nextLineAt = performance.now() + 1200;
  }
  function toggleSound(): void {
    sound.setEnabled(!sound.enabled);
    save();
    syncToggles();
  }
  function toggleVoice(): void {
    voiceOn = !voiceOn;
    voice.setEnabled(voiceOn);
    save();
    syncToggles();
    if (!started || chapterOn()) return;
    if (voiceOn) voice.tell(voiceKey(), line);
    else armLine();
  }
  function syncToggles(): void {
    const set = (b: HTMLButtonElement, icon: string, text: string) => {
      setText(b.querySelector<HTMLElement>('.btn__icon') ?? b, icon);
      b.setAttribute('aria-label', text);
      b.title = text;
    };
    set(playBtn, playing ? '❚❚' : '▶', playing ? T.ui.hold : T.ui.play);
    set(soundBtn, '♪', sound.enabled ? T.ui.soundOff : T.ui.soundOn);
    soundBtn.classList.toggle('is-off', !sound.enabled);
    const v = voiceOn ? T.ui.voiceOff : T.ui.voiceOn;
    voiceBtn.setAttribute('aria-label', v);
    voiceBtn.title = v;
    voiceBtn.classList.toggle('is-off', !voiceOn);
    playBtn.hidden = reduced;
  }

  /** Chữ trên nút đi tiếp: «Bỏ qua» khi thử thách chưa xong, tên chặng sau khi hết chặng. */
  function syncNext(solvedNow: boolean): void {
    const end = beat === stopNow().beats.length - 1 && line === caps.length - 1;
    card.classList.toggle('is-end', end);
    const n = stopIdx + 1;
    nextBtn.classList.toggle('btn--primary', solvedNow);
    setText(nextText, !solvedNow ? T.ui.skip : !end ? T.ui.next : n < STOPS.length ? fmt(T.ui.nextStop, { n: n + 1, title: T.stops[STOPS[n].id].title }) : T.ui.finish);
  }

  // ------------------------------------------------------------ Thử thách
  let range: HTMLInputElement | null = null;
  let readout: HTMLElement | null = null;
  let verdict: HTMLElement | null = null;
  let helpBtn: HTMLButtonElement | null = null;
  function say(text: string, cls = ''): void {
    if (!verdict) return;
    verdict.className = `story-verdict ${cls}`.trim();
    setText(verdict, text);
    verdict.hidden = false;
    measure();
    verdict.scrollIntoView({ block: 'nearest' });
  }
  function solve(text: string, ...parts: string[]): void {
    say(text, 'is-ok');
    voice.say(voiceKey(), ...parts);
    if (helpBtn) helpBtn.hidden = true;
    actHost.classList.add('is-done');
    sound.cue('found');
    syncNext(true);
  }

  function buildAct(x: ActText): void {
    const act = actNow()!;
    actHost.append(h('p', { class: 'story-q', text: x.q }));
    verdict = h('p', { class: 'story-verdict', role: 'status', hidden: true });
    helpBtn = null;
    readout = null;
    range = null;
    if (act.kind === 'find') {
      picking = true;
      helpBtn = button(T.ui.helpMe, () => found(), { cls: 'btn--small', guide: 'storyHelp' });
      actHost.append(helpBtn, verdict);
    } else if (act.kind === 'choice') {
      const btns = x.options!.map((op, i) =>
        h('button', {
          type: 'button',
          class: 'btn story-choice',
          'data-guide': 'storyChoice',
          text: op.a,
          onclick: () => {
            btns.forEach((b, j) => {
              b.classList.toggle('is-picked', j === i);
              b.classList.toggle('is-right', j === act.right);
              b.disabled = true;
            });
            solve(op.r, `r${i}`);
            focusCard();
            if (act.after) moveTo({ ...target, ...act.after }, { ms: act.ms, glide: act.glide });
          },
        }),
      );
      actHost.append(h('div', { class: 'story-choices' }, ...btns), verdict);
    } else if (act.kind === 'switch') {
      const seen = new Set<number>();
      const btns = x.options!.map((op, i) =>
        h('button', {
          type: 'button',
          class: 'btn story-choice',
          'aria-pressed': 'false',
          'data-guide': 'storySwitch',
          text: op.a,
          onclick: () => {
            seen.add(i);
            btns.forEach((b, j) => {
              b.setAttribute('aria-pressed', String(j === i));
              b.classList.toggle('is-picked', j === i);
            });
            moveTo({ ...target, ...act.options[i] });
            if (seen.size === btns.length) solve(`${op.r} ${x.ok ?? ''}`.trim(), `r${i}`, ...(x.ok ? ['ok'] : []));
            else {
              say(op.r);
              voice.say(voiceKey(), `r${i}`);
            }
          },
        }),
      );
      actHost.append(h('div', { class: 'story-choices story-choices--row' }, ...btns), verdict);
    } else if (act.kind === 'syzygy') buildSyzygy(x, verdict);
    else buildDial(x, act, verdict);
  }

  function buildDial(x: ActText, d: Dial, v: HTMLElement): void {
    const state: DialState = { d, value: d.start, shown: d.start, seen: { min: d.start, max: d.start }, auto: null, solved: false };
    dial = state;
    Object.assign(target, d.apply(d.start));
    readout = h('output', { class: 'story-readout' });
    const r = guide('storyDial', h('input', { type: 'range', class: 'range', min: d.min, max: d.max, step: d.step, 'aria-label': x.label }));
    range = r;
    r.value = String(d.start);
    r.addEventListener('input', () => {
      state.auto = null;
      state.value = Number(r.value);
      schedule();
    });
    helpBtn = button(
      T.ui.helpMe,
      () => {
        const sweep = d.read === 'both';
        state.auto = { path: sweep ? [d.max, d.min, d.answer] : [d.answer], speed: reduced ? Infinity : (d.max - d.min) / (sweep ? 7 : 4.5) };
        schedule();
      },
      { cls: 'btn--small', guide: 'storyHelp' },
    );
    actHost.append(h('label', { class: 'story-dial' }, h('span', { class: 'story-dial__label', text: x.label }), readout, r), helpBtn, v);
    schedule();
  }

  function readText(s: DialState): string {
    const R = T.read;
    const time = clockText(cur.hour);
    const lat = fmtLat(cur.lat, 1);
    switch (s.d.read) {
      case 'tua': {
        const a = sky.alt('tua');
        return fmt(R.tua, { n: Math.round(s.shown), alt: a > 0 ? fmt(R.tuaUp, { alt: deg0(a) }) : R.tuaDown });
      }
      case 'both': {
        const f = (a: number) => (a > 0 ? fmt(R.bothUp, { alt: deg0(a) }) : R.bothDown);
        return fmt(R.both, { a: f(sky.alt('ba')), b: f(sky.alt('scorpius')) });
      }
      case 'moonTua':
        return fmt(R.moonTua, { date: dateText(cur.day), sep: deg0(sky.moonToTua) });
      case 'century':
        return fmt(R.century, { year: Math.round(s.shown), alt: deg0(sky.alt('tua')) });
      case 'shadow': {
        const len = sky.shadow;
        if (Math.abs(len) < 0.35) return fmt(R.shadowNone, { lat });
        return fmt(R.shadow, { lat, len: num(Math.abs(len), 1), side: len > 0 ? R.toNorth : R.toSouth });
      }
      case 'fresh':
        return fmt(R.fresh, { lat, n: sky.fresh });
      case 'sunCover':
        return fmt(R.sunCover, { time, pct: pct(sky.sunCovered) });
      case 'moonCover':
        return fmt(R.moonCover, { time, pct: pct(sky.moonCovered), alt: deg0(sky.alt('moon')) });
      case 'polaris':
        return fmt(R.polaris, { time, alt: deg1(sky.alt('polaris')) });
      case 'clocks':
        return fmt(R.clocks, { time });
    }
  }
  function dialRead(s: DialState): void {
    if (!readout) return;
    const text = readText(s);
    setText(readout, text);
    range?.setAttribute('aria-valuetext', text);
    // Chỉ tính là xong khi đã dừng ở đó, không phải lướt ngang qua.
    if (!s.solved && s.shown === s.value && !s.auto && s.d.done(s.shown, sky, s.seen)) {
      s.solved = true;
      solve(beatText(stopNow().id, beat).act!.ok!, 'ok');
    }
  }

  function found(): void {
    const act = actNow();
    if (act?.kind !== 'find') return;
    picking = false;
    solve(beatText(stopNow().id, beat).act!.ok!, 'ok');
    focusCard();
    moveTo({ ...target, show: [act.group], ...act.after }, { ms: 1600 });
  }

  let moons: SolarPeak[] | null = null;
  function buildSyzygy(x: ActText, v: HTMLElement): void {
    const list = (moons ??= newMoons1817());
    const hits = new Set<number>();
    const result = h('output', { class: 'story-readout' });
    const M = T.panel.syzygy;
    const btns = list.map((p, i) =>
      h('button', {
        type: 'button',
        class: 'btn story-month',
        'aria-pressed': 'false',
        'aria-label': fmt(M.month, { n: i + 1 }),
        'data-guide': 'storyMonth',
        text: String(i + 1),
        onclick: () => {
          const t = fromJdUt(p.jdUt, SITES.HUE.lon);
          const hit = p.covered > 0;
          btns.forEach((b, j) => b.setAttribute('aria-pressed', String(j === i)));
          btns[i].classList.add(hit ? 'is-hit' : 'is-miss');
          setText(result, `${fmt(M.month, { n: i + 1 })} (${dateText(t.day)}): ${hit ? fmt(M.hit, { pct: pct(p.covered) }) : fmt(M.far, { sep: deg1(p.sep) })}`);
          moveTo({ ...target, ...t, fov: hit ? 5 : 16 }, { cut: true });
          if (hit) hits.add(i);
          if (hits.size === 2) solve(x.ok!, 'ok');
          else if (hits.size) say(fmt(M.gather, { n: hits.size }));
        },
      }),
    );
    actHost.append(h('div', { class: 'story-months' }, ...btns), result, v);
  }

  // ------------------------------------------------------------ Nguồn và bản đồ
  function fillSources(): void {
    const x = T.stops[stopNow().id];
    clear(srcBody);
    // Chặng nào dẫn trang theo Phạm Vũ Lộc thì ghi thêm tên đầy đủ của cuốn sách chung.
    const list = x.sources.some((s) => /(Lộc|Loc)[,.]/.test(s)) ? [...x.sources, T.ui.book] : x.sources;
    srcBody.append(h('ul', null, ...list.map((s) => h('li', { text: s }))), h('p', { class: 'story-src__caveat', text: x.caveat }));
  }
  function openSources(on: boolean): void {
    if (sources.hidden !== on) return;
    sources.hidden = !on;
    syncVoice();
    srcBtn.setAttribute('aria-expanded', String(on));
    (on ? srcClose : srcBtn).focus();
  }

  function openMap(): void {
    gui?.dismiss();
    clearTimers();
    waiting++;
    if (pending || loading) {
      pending = loading = false;
      cur = { ...target };
    }
    chapter.hidden = true;
    root.classList.remove('is-chapter');
    sources.hidden = true;
    leaveFree();
    mapOpen = true;
    map.hidden = false;
    cover.hidden = true;
    sound.hush(true);
    syncVoice();
    root.classList.add('is-map');
    mapBtn.setAttribute('aria-pressed', 'true');
    const all = done.size === STOPS.length;
    if (endBtn) endBtn.hidden = !all;
    syncTitle();
    setText(progress, all ? T.map.done : fmt(T.map.progress, { n: done.size, total: STOPS.length }));
    setText(goText, all ? T.map.again : done.size || last ? fmt(T.map.resume, { title: T.stops[STOPS[resumeIdx()].id].title }) : T.map.start);
    nodes.forEach(({ el, mark }, i) => {
      const id = STOP_IDS[i];
      el.classList.toggle('is-done', done.has(id));
      el.classList.toggle('is-next', i === resumeIdx() && !all);
      setText(mark, done.has(id) ? T.map.doneMark : '');
    });
    map.scrollTop = 0;
    goBtn.focus({ preventScroll: true });
    measure();
    warm();
  }
  function hideMap(): void {
    mapOpen = false;
    map.hidden = cover.hidden = true;
    root.classList.remove('is-map');
    sound.start();
    syncVoice();
    wake();
    mapBtn.setAttribute('aria-pressed', 'false');
  }
  /** Vào từ đường dẫn của một chặng: tên chặng và nút bắt đầu, thay cho bản đồ. */
  function openCover(i: number): void {
    const x = T.stops[STOP_IDS[i]];
    cover.prepend(
      h('p', { class: 'story-chapter__no', text: `${fmt(T.ui.stopOf, { n: i + 1, total: STOPS.length })} · ${x.when}` }),
      h('p', { class: 'story-chapter__title', text: x.title }),
      h('p', { class: 'story-chapter__hook', text: x.hook }),
    );
    cover.hidden = false;
    map.hidden = true;
    syncTitle();
    coverBtn.focus({ preventScroll: true });
  }
  function closeMap(): void {
    if (!started) return goStop(resumeIdx());
    hideMap();
    syncTitle();
    measure();
    focusCard();
  }

  // ------------------------------------------------------------ Tự khám phá
  /** Từ cảnh của nhịp đang kể: bỏ mọi phần riêng của lời kể, giữ nơi, ngày, giờ và hướng nhìn. */
  function enterFree(): void {
    const s: Scene = { ...sceneAt(stopNow(), beat), follow: null, filter: false, through: false, arc: null, trailFrom: null, spin: null, limitLat: null, pin: null };
    // Trời đang tự xoay: khám phá tiếp từ đúng giờ đang hiện.
    if (sceneAt(stopNow(), beat).spin !== null) s.hour = cur.hour;
    if (s.hour >= 24) {
      s.hour -= 24;
      s.day += 1;
    }
    s.day = Math.round(s.day - 0.5) + 0.5;
    if (s.fov < 30) s.fov = 60;
    if (!isOutside(s) && !s.gnomon) {
      s.az = view.az + drag.az;
      s.alt = Math.min(60, view.alt + drag.alt);
    }
    freeDay = s.day;
    hourRange.value = String(s.hour);
    dayRange.value = '0';
    // Giờ đã đổi cách ghi (24:33 hôm trước = 0:33 hôm nay): bầu trời vẫn thế nên không cần lướt qua một vòng.
    moveTo(s, { ms: 900, glide: true, cut: Math.abs(s.hour - cur.hour) > 12 });
    syncFree();
  }
  function freeTo(p: Partial<Scene>): void {
    tween = null;
    Object.assign(target, p);
    cur = { ...target };
    syncFree();
    schedule();
  }
  function syncFree(): void {
    const n = Number(dayRange.value);
    setText(hourOut, clockText(Number(hourRange.value)));
    setText(dayOut, n ? fmt(T.free.daysValue, { n: (n > 0 ? '+' : '−') + Math.abs(n) }) : T.free.daysZero);
    dayRange.setAttribute('aria-valuetext', dayOut.textContent ?? '');
    hourRange.setAttribute('aria-valuetext', hourOut.textContent ?? '');
  }
  function leaveFree(): void {
    free = false;
    syncVoice();
    freeBtn.setAttribute('aria-pressed', 'false');
    root.classList.remove('is-free');
    card.hidden = false;
    panelHost.hidden = false;
    freeBox.hidden = true;
    tip.hidden = true;
  }
  function setFree(on: boolean): void {
    if (free === on || (on && !started)) return;
    if (on) {
      gui?.dismiss();
      endChapter();
      if (mapOpen) closeMap();
      free = true;
      syncVoice();
      freeBtn.setAttribute('aria-pressed', 'true');
      root.classList.add('is-free');
      card.hidden = true;
      panelHost.hidden = true;
      freeBox.hidden = false;
      tip.hidden = true;
      enterFree();
      hourRange.focus({ preventScroll: true });
    } else {
      leaveFree();
      const act = actNow();
      const s = sceneAt(stopNow(), beat);
      if (dial) Object.assign(s, dial.d.apply(dial.value));
      else if (act && 'after' in act && actHost.classList.contains('is-done')) Object.assign(s, act.after);
      moveTo(s, { ms: 900 });
      freeBtn.focus({ preventScroll: true });
    }
    measure();
  }

  // ------------------------------------------------------------ Kéo, phóng, chạm
  const pointers = new Map<number, { x: number; y: number }>();
  let moved = 0;
  let pinch = 0;
  const spread = () => {
    const [a, b] = [...pointers.values()];
    return Math.hypot(a.x - b.x, a.y - b.y);
  };
  const zoomBy = (f: number) => {
    drag.zoom = clamp(drag.zoom * f, 0.7 / cur.fov, (isOutside(cur) ? 60 : 100) / cur.fov);
    schedule();
  };
  stageHost.addEventListener('pointerdown', (e) => {
    pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    try {
      stageHost.setPointerCapture(e.pointerId);
    } catch {
      /* con trỏ giả lập: không giữ được cũng không sao */
    }
    if (pointers.size === 1) moved = 0;
    else pinch = spread();
  });
  stageHost.addEventListener('pointermove', (e) => {
    const p = pointers.get(e.pointerId);
    if (!p) return;
    const [dx, dy] = [e.clientX - p.x, e.clientY - p.y];
    p.x = e.clientX;
    p.y = e.clientY;
    moved += Math.abs(dx) + Math.abs(dy);
    if (pointers.size > 1) {
      const g = spread();
      if (pinch > 0 && g > 0) zoomBy(pinch / g);
      pinch = g;
      return;
    }
    if (moved < 5) return;
    // Nhìn từ trong: kéo trời theo tay. Nhìn từ ngoài hoặc quanh cây biểu: xoay cả khối.
    const orbit = cur.dist > 1;
    const alt = view.alt + drag.alt;
    const k = orbit ? 0.28 : fovNow() / Math.max(300, root.clientHeight);
    drag.az += orbit ? -dx * k : (-dx * k) / Math.max(0.25, Math.cos((alt * Math.PI) / 180));
    const [lo, hi] = altRange(cur);
    drag.alt = clamp(alt + (orbit ? -dy : dy) * k, lo, hi) - view.alt;
    schedule();
  });
  const onUp = (e: PointerEvent) => {
    const had = pointers.delete(e.pointerId);
    pinch = 0;
    if (!had || e.type === 'pointercancel' || moved >= 8 || pointers.size) return;
    const r = stageHost.getBoundingClientRect();
    tap(e.clientX - r.left, e.clientY - r.top, e.pointerType === 'mouse' ? 22 : 34);
  };
  stageHost.addEventListener('pointerup', onUp);
  stageHost.addEventListener('pointercancel', onUp);
  stageHost.addEventListener(
    'wheel',
    (e) => {
      e.preventDefault();
      zoomBy(Math.exp(clamp(e.deltaY, -120, 120) * 0.0016));
    },
    { passive: false },
  );

  let tipTimer = 0;
  function tap(x: number, y: number, radius: number): void {
    if (!stage || !started) return;
    const hit = stage.pick(x, y, radius);
    const act = actNow();
    if (picking && !free && act?.kind === 'find') {
      const c = sky.where(act.group);
      const p = stage.project(c.alt, c.az);
      if ((p && Math.hypot(p.x - x, p.y - y) < radius + 14) || (hit?.star !== undefined && groupStars(act.group).includes(hit.star))) return found();
      say(beatText(stopNow().id, beat).act!.far!, 'is-far');
      voice.say(voiceKey(), 'far');
    }
    tip.hidden = !hit;
    if (!hit) return;
    let text: string;
    if (hit.body) text = T.bodies[hit.body];
    else {
      const i = hit.star!;
      const star = getCatalogStar(i);
      const name = star.shortName || star.designation || T.ui.unnamed;
      const folk = (free ? FREE_NAMED : cur.show).find((id) => groupStars(id).includes(i));
      const fn = folk ? groupName(free ? 'kinh' : cur.names, folk) : '';
      text = fn && fn !== name ? fmt(T.ui.tappedWith, { folk: fn, name }) : fmt(T.ui.tapped, { name });
    }
    setText(tip, text);
    tip.style.left = `${clamp(x, 90, root.clientWidth - 90)}px`;
    tip.style.top = `${y}px`;
    window.clearTimeout(tipTimer);
    tipTimer = window.setTimeout(() => (tip.hidden = true), 3200);
  }

  // ------------------------------------------------------------ Phím
  const onKey = (e: KeyboardEvent) => {
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    if (e.target instanceof HTMLElement && e.target.closest('input,select,textarea')) return;
    if (gui?.key(e)) {
      if (e.key.startsWith('Arrow')) e.preventDefault();
      return;
    }
    if (e.key === 'ArrowRight') step(1);
    else if (e.key === 'ArrowLeft') step(-1);
    else if (e.key.toLowerCase() === 'm') {
      if (mapOpen) closeMap();
      else openMap();
    } else return;
    e.preventDefault();
  };
  o.dialog.addEventListener('keydown', onKey);

  // ------------------------------------------------------------ Bố cục
  let box = '';
  function measure(): void {
    if (!stage || disposed) return;
    const [w, ht] = [root.clientWidth, root.clientHeight];
    if (!w || !ht) return;
    const el = free ? freeBox : card;
    // Chỉ chừa chỗ cho phụ đề ngắn; khi thử thách mở ra mới đẩy cảnh lên theo chiều cao thật của khung.
    const open = free || !actHost.hidden;
    const full = el.offsetHeight + 16;
    const inset = mapOpen ? 0 : open ? Math.min(full, ht * 0.55) : Math.min(full, w < 700 ? 190 : 150);
    o.dialog.style.setProperty('--story-inset', `${mapOpen ? 0 : full}px`);
    const size = `${w},${ht}`;
    if (size !== box) {
      box = size;
      stage.resize(w, ht);
    }
    // Có ảnh bên phải: cảnh lùi sang trái để thiên thể đang nói tới không bao giờ nằm sau ảnh.
    stage.setInset(inset, photoShown ? photoBox.offsetWidth + 16 : 0);
    schedule();
  }
  const ro = new ResizeObserver(measure);
  for (const el of [root, card, freeBox]) ro.observe(el);

  function clearTimers(): void {
    timers.forEach((t) => window.clearTimeout(t));
    timers = [];
    veil.classList.remove('is-on');
  }

  const onHide = () => {
    sound.hush(document.hidden || mapOpen);
    syncVoice();
    if (!document.hidden) wake();
  };
  document.addEventListener('visibilitychange', onHide);
  syncToggles();

  // ------------------------------------------------------------ Giảng giải
  /** Vào chặng `i` (hoặc kết thúc khi `i` = số chặng): ở chế độ «Giảng giải», trước đó là các trang giảng giải. */
  function enter(i: number, after: number | null = null): void {
    const end = i >= STOPS.length;
    const go = () => (end ? openMap() : goStop(i));
    if (!gui || !explain) return go();
    const pages: Page[] = [];
    if (after !== null) pages.push(gui.pages.keep(after));
    if (end) pages.push(...gui.pages.ending());
    else {
      if (i === 0 && !introSeen) {
        pages.push(...gui.pages.before());
        introSeen = true;
        save();
      }
      pages.push(...gui.pages.bridge(i), gui.pages.context(i));
      hinted = i;
      warm();
    }
    voice.stop();
    nextLineAt = Infinity;
    sound.start();
    gui.open(pages, end ? gm!.G.ui.toMap : fmt(gm!.G.ui.enter, { n: i + 1 }), go);
  }
  function hold(on: boolean): void {
    held = on;
    syncVoice();
    if (!on && started && !mapOpen && !free) armLine();
  }
  function setExplain(on: boolean): void {
    explain = on;
    save();
    syncMode();
  }
  function syncMode(): void {
    if (!gm) return;
    const U = gm.G.ui;
    setText(modeBtn.querySelector<HTMLElement>('.btn__text')!, U.explain);
    modeBtn.setAttribute('aria-pressed', String(explain));
    modeBtn.setAttribute('aria-label', U.explain);
    modeBtn.title = explain ? U.modeOn : U.modeOff;
    modeBtn.hidden = false;
  }
  void import('./guide')
    .then(async (m) => {
      const g = await m.loadGuide({ root, hold, refocus: () => (mapOpen ? goBtn : nextBtn).focus({ preventScroll: true }) });
      if (disposed) return;
      gm = m;
      gui = g;
      const U = m.G.ui;
      syncMode();
      map.insertBefore(m.actsLegend(), map.lastChild);
      endBtn = button(U.ending, () => gui!.open(gui!.pages.ending(), U.toMap, () => undefined), { guide: 'storyEnding' });
      endBtn.hidden = done.size < STOPS.length;
      mapGo.append(h('div', { class: 'story-map__more' }, button(U.before, () => {
        introSeen = true;
        save();
        gui!.open(gui!.pages.before(), U.go, () => enter(0));
      }, { guide: 'storyBefore' }), endBtn));
      syncTitle();
    })
    .catch(() => undefined);

  // Trang đầu: bản đồ hành trình trên nền trời thật (đêm đông, đồng bằng Bắc Bộ).
  moveTo({ ...sceneAt(STOPS[1], 0), alt: 24, fov: 80 }, { cut: true });
  const from = asked;
  openMap();
  if (from !== null) openCover(from);

  if (import.meta.env.DEV) {
    (window as unknown as Record<string, unknown>).__story = {
      go(i: number, b = 0) {
        goStop(i, true);
        while (beat < b) {
          line = caps.length - 1;
          step(1);
        }
        showLine(caps.length - 1);
      },
      /** Thử một góc máy: đổi vài số của cảnh rồi vẽ ngay. */
      look(p: Partial<Scene>) {
        tween = null;
        pending = false;
        clearTimers();
        Object.assign(target, p);
        cur = { ...target };
        render();
      },
      sky,
      stage,
      get state() {
        return { stop: stopNow().id, beat, cur, view, drag, line, lines: caps.length, busy: !!tween || dirty || pending || !!dial?.auto || (!!dial && dial.shown !== dial.value) };
      },
    };
  }

  return {
    escape() {
      if (gui?.escape()) return true;
      if (!sources.hidden) openSources(false);
      else if (free) setFree(false);
      else if (mapOpen && started) closeMap();
      else if (chapterOn()) endChapter();
      else return false;
      return true;
    },
    dispose() {
      disposed = true;
      address.restore();
      clearTimers();
      window.clearTimeout(tipTimer);
      if (raf) cancelAnimationFrame(raf);
      ro.disconnect();
      document.removeEventListener('visibilitychange', onHide);
      voice.dispose();
      sound.dispose();
      o.dialog.removeEventListener('keydown', onKey);
      stage?.dispose();
      clear(o.host);
    },
  };
}
