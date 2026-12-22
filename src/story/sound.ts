// Âm thanh nền của «Chuyện trời Việt», tổng hợp ngay trong trình duyệt (Web Audio), không có tệp âm thanh nào: gió, sóng, dế,
// ếch, lửa, chim, chợ, trống, chiêng, và vài nốt gảy ngũ cung thưa thớt. Chỉ để tạo không khí, không phải nhạc cổ phục dựng.

import type { LandKind } from '../scene/story/landscape';

type Layer = 'wind' | 'sea' | 'cricket' | 'fire' | 'crowd';
export type Cue = 'gong' | 'drum' | 'bell' | 'found';

/** Độ lớn của từng lớp ở mỗi nơi: [ban đêm, ban ngày]. */
const MIX: Record<LandKind, Partial<Record<Layer, readonly [number, number]>>> = {
  paddy: { wind: [0.12, 0.2], cricket: [0.5, 0.06] },
  mountain: { wind: [0.2, 0.25], cricket: [0.38, 0.05], fire: [0.5, 0.2] },
  three: { wind: [0.3, 0.3] },
  yard: { wind: [0.22, 0.3], cricket: [0.2, 0] },
  sea: { wind: [0.3, 0.3], sea: [0.75, 0.75] },
  citadel: { wind: [0.18, 0.15], cricket: [0.22, 0], crowd: [0, 0.4] },
  harbour: { wind: [0.16, 0.2], sea: [0.42, 0.42], crowd: [0.12, 0.3] },
  hue: { wind: [0.18, 0.22], cricket: [0.28, 0] },
};
/** Ngũ cung trên nốt Rê (Hz). */
const SCALE = [146.8, 164.8, 196, 220, 261.6, 293.7, 329.6, 392, 440];

export class StorySound {
  private ctx: AudioContext | null = null;
  private master!: GainNode;
  private echo!: GainNode;
  private noise!: AudioBuffer;
  private readonly gains = new Map<Layer, GainNode>();
  private timer = 0;
  private land: LandKind = 'paddy';
  private night = true;
  private note = 4;
  private nextNote = 0;
  /** Độ lớn chung; nhỏ lại khi có giọng kể. */
  private level = 0.55;

  constructor(private on: boolean) {}

  get enabled(): boolean {
    return this.on;
  }

  setEnabled(on: boolean): void {
    this.on = on;
    if (on) this.start();
    else this.hush(true);
  }

  /** Gọi trong một lần bấm của người xem, vì trình duyệt chỉ cho phát tiếng sau đó. */
  start(): void {
    if (!this.on) return;
    if (!this.ctx) {
      if (typeof AudioContext === 'undefined') return;
      try {
        this.build(new AudioContext());
      } catch {
        return;
      }
    }
    this.hush(false);
  }

  /** Tạm im (đóng bản đồ, thẻ trình duyệt bị ẩn) hoặc nói tiếp. */
  hush(quiet: boolean): void {
    const c = this.ctx;
    if (!c) return;
    window.clearInterval(this.timer);
    if (quiet || !this.on) {
      this.master.gain.setTargetAtTime(0, c.currentTime, 0.15);
      window.setTimeout(() => this.master.gain.value < 0.01 && void c.suspend(), 900);
    } else {
      void c.resume();
      this.master.gain.setTargetAtTime(this.level, c.currentTime, 0.8);
      this.timer = window.setInterval(() => this.sprinkle(), 240);
    }
  }

  duck(on: boolean): void {
    this.level = on ? 0.26 : 0.55;
    const c = this.ctx;
    if (c && this.on && this.master.gain.value > 0.02) this.master.gain.setTargetAtTime(this.level, c.currentTime, on ? 0.25 : 1);
  }

  scene(land: LandKind, night: boolean): void {
    if (land === this.land && night === this.night && this.gains.size) return;
    this.land = land;
    this.night = night;
    this.applyMix();
  }

  cue(c: Cue): void {
    if (!this.ctx || !this.on) return;
    if (c === 'gong') this.strike([98, 147.3, 201, 262, 331], 3.6, 0.2);
    else if (c === 'bell') this.strike([196, 392.6, 589, 823], 4.5, 0.12);
    else if (c === 'drum') this.boom();
    else [293.7, 392, 587.3].forEach((f, i) => this.pluck(f, 0.16, i * 0.13));
  }

  dispose(): void {
    window.clearInterval(this.timer);
    void this.ctx?.close();
    this.ctx = null;
  }

  private applyMix(): void {
    if (!this.ctx) return;
    const mix = MIX[this.land];
    for (const [k, g] of this.gains) g.gain.setTargetAtTime(mix[k]?.[this.night ? 0 : 1] ?? 0, this.ctx.currentTime, 1.2);
  }

  private build(c: AudioContext): void {
    this.ctx = c;
    this.master = c.createGain();
    this.master.gain.value = 0;
    this.master.connect(c.destination);
    const n = c.sampleRate * 4;
    this.noise = c.createBuffer(1, n, c.sampleRate);
    const d = this.noise.getChannelData(0);
    for (let i = 0; i < n; i++) d[i] = Math.random() * 2 - 1;
    // Vọng nhẹ: hai đường trễ hồi tiếp.
    this.echo = c.createGain();
    this.echo.gain.value = 0.32;
    for (const t of [0.29, 0.43]) {
      const dl = c.createDelay(1);
      const fb = c.createGain();
      dl.delayTime.value = t;
      fb.gain.value = 0.42;
      this.echo.connect(dl).connect(fb).connect(dl);
      dl.connect(this.master);
    }
    this.bed('wind', 'lowpass', 420, 0.6, 0.07, 0.5);
    this.bed('sea', 'lowpass', 620, 0.5, 0.13, 0.85);
    this.bed('crowd', 'bandpass', 520, 0.9, 0.9, 0.35);
    this.bed('fire', 'bandpass', 900, 0.5, 2.3, 0.4);
    this.crickets();
    this.applyMix();
  }

  /** Một lớp tiếng ồn lọc, to nhỏ theo nhịp `rate` (Hz). */
  private bed(k: Layer, type: BiquadFilterType, freq: number, q: number, rate: number, depth: number): void {
    const c = this.ctx!;
    const src = c.createBufferSource();
    src.buffer = this.noise;
    src.loop = true;
    src.playbackRate.value = k === 'wind' ? 0.6 : 1;
    const f = c.createBiquadFilter();
    f.type = type;
    f.frequency.value = freq;
    f.Q.value = q;
    const swell = c.createGain();
    swell.gain.value = 1 - depth / 2;
    const lfo = c.createOscillator();
    const amt = c.createGain();
    lfo.frequency.value = rate;
    amt.gain.value = depth / 2;
    lfo.connect(amt).connect(swell.gain);
    const g = c.createGain();
    g.gain.value = 0;
    src.connect(f).connect(swell).connect(g).connect(this.master);
    src.start();
    lfo.start();
    this.gains.set(k, g);
  }

  /** Tiếng dế: hai giọng cao, rung nhanh và ngắt quãng. */
  private crickets(): void {
    const c = this.ctx!;
    const g = c.createGain();
    g.gain.value = 0;
    for (const [f, trill, rest, v] of [[4150, 31, 1.7, 0.05], [4720, 27, 1.1, 0.03]] as const) {
      const o = c.createOscillator();
      o.frequency.value = f;
      const a = c.createGain();
      a.gain.value = 0;
      const t = c.createOscillator();
      t.type = 'square';
      t.frequency.value = trill;
      const ta = c.createGain();
      ta.gain.value = v;
      const r = c.createOscillator();
      r.frequency.value = rest;
      const gate = c.createGain();
      gate.gain.value = 0.35;
      const ra = c.createGain();
      ra.gain.value = 0.35;
      t.connect(ta).connect(a.gain);
      r.connect(ra).connect(gate.gain);
      o.connect(a).connect(gate).connect(g);
      for (const x of [o, t, r]) x.start();
    }
    g.connect(this.master);
    this.gains.set('cricket', g);
  }

  /** Những tiếng rải rác: nốt gảy, ếch, lửa nổ lách tách, chim ban ngày. */
  private sprinkle(): void {
    const c = this.ctx;
    if (!c || c.state !== 'running') return;
    const r = Math.random();
    const wet = this.land === 'paddy' || this.land === 'mountain';
    if (this.night && wet && r < 0.1) this.chirp(150 + 60 * Math.random(), 110, 0.09, 0.05, 'sawtooth', 3);
    if (this.land === 'mountain' && r > 0.72) this.tick();
    if (!this.night && r < 0.07) this.chirp(2600 + 900 * Math.random(), 3600, 0.07, 0.018, 'sine', 2 + Math.floor(Math.random() * 3));
    if (c.currentTime > this.nextNote) {
      this.note = Math.max(0, Math.min(SCALE.length - 1, this.note + [-2, -1, -1, 1, 1, 2][Math.floor(Math.random() * 6)]));
      this.pluck(SCALE[this.note], 0.1, 0);
      if (Math.random() < 0.3) this.pluck(SCALE[Math.max(0, this.note - 3)] / 2, 0.08, 0.02);
      this.nextNote = c.currentTime + 0.9 + 2.6 * Math.random();
    }
  }

  private env(v: number, at: number, dur: number, attack = 0.004): GainNode {
    const c = this.ctx!;
    const g = c.createGain();
    g.gain.setValueAtTime(0, at);
    g.gain.linearRampToValueAtTime(v, at + attack);
    g.gain.exponentialRampToValueAtTime(0.0001, at + dur);
    g.connect(this.master);
    g.connect(this.echo);
    return g;
  }

  /** Nốt gảy có nhấn nhá nhẹ cuối nốt. */
  private pluck(f: number, v: number, delay: number): void {
    const c = this.ctx!;
    const t = c.currentTime + 0.02 + delay;
    for (const [k, a, d] of [[1, 1, 2.6], [2, 0.35, 1.3], [3.01, 0.16, 0.7]] as const) {
      const o = c.createOscillator();
      o.type = 'triangle';
      o.frequency.setValueAtTime(f * k * 1.006, t);
      o.frequency.exponentialRampToValueAtTime(f * k, t + 0.08);
      o.frequency.setTargetAtTime(f * k * 1.012, t + 0.5, 0.25);
      o.connect(this.env(v * a, t, d));
      o.start(t);
      o.stop(t + d);
    }
  }

  private strike(fs: readonly number[], dur: number, v: number): void {
    const c = this.ctx!;
    const t = c.currentTime + 0.02;
    fs.forEach((f, i) => {
      const o = c.createOscillator();
      o.frequency.value = f;
      o.connect(this.env(v / (1 + i * 0.8), t, dur / (1 + i * 0.35), 0.01));
      o.start(t);
      o.stop(t + dur);
    });
  }

  private boom(): void {
    const c = this.ctx!;
    const t = c.currentTime + 0.02;
    const o = c.createOscillator();
    o.frequency.setValueAtTime(120, t);
    o.frequency.exponentialRampToValueAtTime(48, t + 0.25);
    o.connect(this.env(0.7, t, 1.1));
    o.start(t);
    o.stop(t + 1.2);
  }

  private chirp(f: number, to: number, len: number, v: number, type: OscillatorType, times: number): void {
    const c = this.ctx!;
    for (let i = 0; i < times; i++) {
      const t = c.currentTime + 0.02 + i * len * 1.9;
      const o = c.createOscillator();
      o.type = type;
      o.frequency.setValueAtTime(f, t);
      o.frequency.exponentialRampToValueAtTime(to, t + len);
      o.connect(this.env(v, t, len * 1.4, 0.015));
      o.start(t);
      o.stop(t + len * 1.5);
    }
  }

  private tick(): void {
    const c = this.ctx!;
    const s = c.createBufferSource();
    s.buffer = this.noise;
    s.connect(this.env(0.05 + 0.1 * Math.random(), c.currentTime, 0.03, 0.001));
    s.start(c.currentTime, Math.random() * 3, 0.04);
  }
}
