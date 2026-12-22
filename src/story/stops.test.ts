// Chơi thử kịch bản mà không cần trình duyệt: chữ khớp nhịp, thử thách nào cũng giải được và không tự giải sẵn.
import { describe, expect, it } from 'vitest';
import vi from '../i18n/story.vi.json';
import en from '../i18n/story.en.json';
import { altAzSeparation } from './ephem';
import { GROUPS } from './asterisms';
import { Sky } from './sky';
import { captions } from './text';
import { sceneAt, STOP_IDS, STOPS, type Scene } from './stops';

interface BeatText {
  t: string;
  quote?: { text: string; src: string; han?: string };
  act?: { q: string; ok?: string; far?: string; label?: string; options?: { a: string; r: string }[] };
}
const beatsOf = (f: typeof vi, id: (typeof STOP_IDS)[number]): BeatText[] => f.stops[id].beats as BeatText[];

const strings = (v: unknown, out: string[] = []): string[] => {
  if (typeof v === 'string') out.push(v);
  else if (v && typeof v === 'object') Object.values(v).forEach((x) => strings(x, out));
  return out;
};

describe('lời dẫn', () => {
  it('phụ đề giữ nguyên mọi chữ của lời kể, và câu nào cũng đủ ngắn để đọc kịp', () => {
    for (const file of [vi, en as typeof vi])
      for (const id of STOP_IDS)
        for (const b of beatsOf(file, id)) {
          const cut = captions(b.t);
          expect(cut.join(' ')).toBe(b.t.replace(/\s+/g, ' '));
          for (const c of cut) expect(c.length, c).toBeLessThan(215);
        }
  });
  it('đủ mười hai chặng, số nhịp và thử thách khớp kịch bản ở cả hai ngôn ngữ', () => {
    expect(STOPS.map((s) => s.id)).toEqual([...STOP_IDS]);
    for (const file of [vi, en as typeof vi]) {
      expect(Object.keys(file.stops)).toEqual([...STOP_IDS]);
      for (const s of STOPS) {
        const text = beatsOf(file, s.id);
        expect(text, s.id).toHaveLength(s.beats.length);
        expect(file.stops[s.id].sources.length, s.id).toBeGreaterThan(1);
        expect(file.stops[s.id].caveat, s.id).toBeTruthy();
        s.beats.forEach((b, i) => {
          const at = `${s.id}[${i}]`;
          expect(!!text[i].act, at).toBe(!!b.act);
          if (b.act?.kind === 'choice' || b.act?.kind === 'switch') expect(text[i].act!.options!.length, at).toBeGreaterThan(1);
          if (b.act?.kind === 'switch') expect(text[i].act!.options, at).toHaveLength(b.act.options.length);
          if (b.act?.kind === 'choice' && b.act.right !== null) expect(b.act.right, at).toBeLessThan(text[i].act!.options!.length);
          if (b.act?.kind === 'dial') expect(text[i].act!.label && text[i].act!.ok, at).toBeTruthy();
          if (b.act?.kind === 'find') expect(text[i].act!.far && text[i].act!.ok, at).toBeTruthy();
        });
      }
    }
  });

  it('tiếng Việt: không từ tiếng Anh thông dụng; không gạch dài; gọi đúng «anh Phạm Vũ Lộc»', () => {
    const english = /\b(the|and|reset|help|about|start|pause|stop|speed|show|hide|stars?|trail|north|south|east|west|settings|loading|error)\b/i;
    const all = strings(vi);
    expect(all.filter((s) => english.test(s))).toEqual([]);
    expect([...all, ...strings(en)].filter((s) => s.includes('—'))).toEqual([]);
    // Trong lời kể (không phải trích dẫn nguồn) tên tác giả luôn đi với «anh».
    for (const s of STOPS) for (const b of beatsOf(vi, s.id)) for (const x of strings(b)) expect(x.replaceAll('anh Phạm Vũ Lộc', '').replaceAll('Anh Phạm Vũ Lộc', ''), s.id).not.toContain('Lộc');
    expect([...all, ...strings(en)].filter((s) => /chuyên gia đã (duyệt|xem)|reviewed by experts/i.test(s))).toEqual([]);
  });

  it('không có tên cung đình trong cảnh dân gian, và không vẽ hình sao Mường, Chăm', () => {
    for (const s of STOPS) {
      s.beats.forEach((b, i) => {
        const sc = sceneAt(s, i);
        const layer = b.layer ?? s.layer;
        if (layer === 'folk') expect(['kinh', 'cach1', 'cach2'], `${s.id}[${i}]`).toContain(sc.names);
        if (layer === 'peoples') expect(sc.draw, `${s.id}[${i}]`).toEqual([]);
      });
    }
    for (const id of ['tua', 'orion', 'scorpius'] as const) expect(GROUPS[id].segs).toEqual([]);
  });
});

describe('thử thách', () => {
  const each = (kind: string) => STOPS.flatMap((s) => s.beats.map((b, i) => ({ s, b, i })).filter((x) => x.b.act?.kind === kind));

  it.each(each('dial').map((x) => [`${x.s.id}[${x.i}]`, x] as const))('kéo %s: đáp án đúng, lúc mở ra chưa đúng', (_n, { s, b, i }) => {
    const d = b.act!;
    if (d.kind !== 'dial') throw new Error();
    const base = sceneAt(s, i);
    const put = (v: number): Sky => new Sky({ ...base, ...d.apply(v) } as Scene);
    expect(d.done(d.answer, put(d.answer), { min: d.min, max: d.max })).toBe(true);
    expect(d.done(d.start, put(d.start), { min: d.start, max: d.start })).toBe(false);
    for (const v of [d.start, d.answer]) {
      expect(v).toBeGreaterThanOrEqual(d.min);
      expect(v).toBeLessThanOrEqual(d.max);
    }
    // Ít nhất một nấc của thanh kéo phải trúng.
    let hits = 0;
    const n = Math.round((d.max - d.min) / d.step);
    for (let k = 0; k <= n; k += Math.max(1, Math.floor(n / 400))) if (d.done(d.min + k * d.step, put(d.min + k * d.step), { min: d.min, max: d.max })) hits++;
    expect(hits).toBeGreaterThan(0);
  });

  it.each(each('find').map((x) => [`${x.s.id}[${x.i}]`, x] as const))('tìm %s: nhóm sao ở trên chân trời, trong khung nhìn, trời đủ tối', (_n, { s, b, i }) => {
    const a = b.act!;
    if (a.kind !== 'find') throw new Error();
    const sc = sceneAt(s, i);
    const sky = new Sky(sc);
    const at = sky.where(a.group);
    expect(at.alt).toBeGreaterThan(4);
    expect(altAzSeparation(at.alt, at.az, sc.alt, sc.az)).toBeLessThan(sc.fov / 2);
    expect(sky.alt('sun')).toBeLessThan(-9);
    // Chưa khoanh sẵn.
    expect(sc.show).not.toContain(a.group);
  });
});

describe('cảnh của lời dẫn', () => {
  it('thứ lời kể nói tới có trên trời ở đúng nhịp', () => {
    const sky = (id: (typeof STOP_IDS)[number], i: number) => new Sky(sceneAt(STOPS.find((s) => s.id === id)!, i));
    expect(sky('tuarua', 1).alt('tua')).toBeGreaterThan(30);
    expect(sky('cay', 2).alt('scorpius')).toBeGreaterThan(20);
    expect(sky('cay', 9).alt('ba')).toBeGreaterThan(20);
    expect(sky('nam724', 5).alt('liet')).toBeGreaterThan(8);
    expect(sky('nam1448', 4).alt('moon')).toBeLessThan(1.5);
    expect(sky('nam1620', 3).moonCovered).toBe(1);
    expect(sky('nam1817', 3).sunCovered).toBeGreaterThan(0.87);
    expect(sky('nam1817', 5).sunCovered).toBeGreaterThan(0.74);
    // Rạng sáng kết thúc: Mặt Trời chưa mọc ở nhịp cuối chặng 12.
    expect(sky('nam1881', 5).alt('sun')).toBeLessThan(-12);
  });
});
