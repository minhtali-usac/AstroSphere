// Giọng kể tiếng Việt của «Chuyện trời Việt»: tệp thu sẵn cho từng nhịp (scripts/build-story-voice.py), tải khi cần.
// Mốc thời gian trong storyVoice.json cho biết lúc nào đổi phụ đề, nên phụ đề chạy theo giọng chứ không theo đồng hồ.

import times from '../data/storyVoice.json';
import { LANG } from '../i18n/locale';

/** Các phần trong một tệp, theo thứ tự: lời kể `t`, trích dẫn, câu hỏi `q`, rồi các câu đáp. Mỗi phần: các mốc giây. */
type Marks = Partial<Record<string, number[]>>;
const MARKS = times as unknown as Record<string, Marks>;
const URLS = import.meta.glob<string>('../assets/story/voice/*.mp3', { eager: true, query: '?url', import: 'default' });
const LEVEL = 0.95;

/** Giây bắt đầu của phụ đề thứ `line` (phụ đề sau lời kể là thẻ trích dẫn). */
const lineStart = (m: Marks, line: number): number => {
  const t = m.t!;
  return line < t.length - 1 ? t[line] : (m.quote?.[0] ?? t[t.length - 1]);
};
const lineEnd = (m: Marks, line: number): number => {
  const t = m.t!;
  return line < t.length - 1 ? t[line + 1] : (m.quote?.[1] ?? t[t.length - 1]);
};

export class StoryVoice {
  static readonly available = LANG === 'vi';
  private ctx: AudioContext | null = null;
  private src: AudioBufferSourceNode | null = null;
  private readonly bufs = new Map<string, Promise<AudioBuffer>>();
  private held = false;
  /** Lượt phát đang chạy: của nhịp nào, đang kể hay đang đáp, bắt đầu từ giây nào của tệp, lúc nào của đồng hồ âm thanh. */
  private run: { key: string; tell: boolean; from: number; t0: number } | null = null;
  /** Đổi mỗi khi có lệnh mới, để tệp tải xong muộn không phát chen vào. */
  private token = 0;

  constructor(
    private on: boolean,
    /** `true` khi bắt đầu nói; `false` khi thôi; `ended` = nói hết phần kể của nhịp. */
    private readonly changed: (talking: boolean, ended: boolean) => void,
  ) {}

  get enabled(): boolean {
    return this.on && StoryVoice.available;
  }
  setEnabled(on: boolean): void {
    this.on = on;
    if (on) this.wake();
    else this.stop();
  }

  /** Gọi trong một lần bấm của người xem, vì trình duyệt chỉ cho phát tiếng sau đó. */
  wake(): void {
    if (!this.enabled || typeof AudioContext === 'undefined') return;
    try {
      this.ctx ??= new AudioContext();
    } catch {
      return;
    }
    if (!this.held) void this.ctx.resume();
  }

  /** Ngừng giữa câu (dừng kể, mở nguồn, thẻ trình duyệt bị ẩn) rồi nói tiếp đúng chỗ đó. */
  hold(on: boolean): void {
    this.held = on;
    if (on) void this.ctx?.suspend();
    else this.wake();
  }

  stop(): void {
    this.token++;
    if (!this.src) return;
    this.src.onended = null;
    this.src.stop();
    this.src = null;
    this.run = null;
    this.changed(false, false);
  }

  /** Tải trước tệp của một nhịp; chỉ giữ vài tệp gần nhất vì âm thanh đã giải nén khá lớn. */
  load(key: string): Promise<AudioBuffer> | null {
    const url = URLS[`../assets/story/voice/${key}.mp3`];
    if (!this.enabled || !this.ctx || !url) return null;
    let b = this.bufs.get(key);
    if (!b) {
      const ctx = this.ctx;
      b = fetch(url)
        .then((r) => (r.ok ? r.arrayBuffer() : Promise.reject(new Error(String(r.status)))))
        .then((a) => ctx.decodeAudioData(a));
      b.catch(() => this.bufs.delete(key));
    }
    this.bufs.delete(key);
    this.bufs.set(key, b);
    for (const k of this.bufs.keys()) if (this.bufs.size > 3) this.bufs.delete(k);
    return b;
  }

  /** Kể từ phụ đề `line` tới hết câu hỏi của nhịp. Đang kể tới đúng chỗ đó rồi thì để nguyên cho liền mạch. */
  tell(key: string, line: number): void {
    const m = MARKS[key];
    if (!m) return;
    const from = lineStart(m, line);
    const at = this.at(key);
    if (at >= 0 && Math.abs(at - from) < 0.4) return;
    const last = m.q ?? m.quote ?? m.t!;
    this.play(key, from, last[last.length - 1], true);
  }

  /** Nói câu đáp của thử thách, lần lượt từng phần. */
  say(key: string, ...parts: string[]): void {
    const m = MARKS[key];
    const p = m?.[parts[0]];
    if (p) this.play(key, p[0], p[p.length - 1], false, () => parts.length > 1 && this.say(key, ...parts.slice(1)));
  }

  /** Đang kể tới giây nào của nhịp `key`; −1 nếu không đang kể nhịp ấy. */
  at(key: string): number {
    const r = this.run;
    return r?.tell && r.key === key ? r.from + Math.max(0, this.ctx!.currentTime - r.t0) : -1;
  }
  /** Phụ đề `line` của nhịp đã nói xong chưa. */
  past(key: string, line: number): boolean {
    return this.at(key) >= lineEnd(MARKS[key], line);
  }

  dispose(): void {
    this.stop();
    void this.ctx?.close();
    this.ctx = null;
    this.bufs.clear();
  }

  private play(key: string, from: number, to: number, tell: boolean, then?: () => void): void {
    this.stop();
    const token = this.token;
    this.load(key)?.then(
      (buf) => {
        const c = this.ctx;
        if (!c || token !== this.token) return;
        const s = c.createBufferSource();
        const g = c.createGain();
        const t0 = c.currentTime + 0.03;
        g.gain.setValueAtTime(0, t0);
        g.gain.linearRampToValueAtTime(LEVEL, t0 + 0.03);
        s.buffer = buf;
        s.connect(g).connect(c.destination);
        s.start(t0, from, to - from);
        this.src = s;
        this.run = { key, tell, from, t0 };
        s.onended = () => {
          this.src = null;
          this.run = null;
          this.changed(false, tell);
          then?.();
        };
        this.changed(true, false);
      },
      () => {}, // Không tải được (mất mạng): phụ đề vẫn chạy theo giờ như khi tắt giọng.
    );
  }
}
