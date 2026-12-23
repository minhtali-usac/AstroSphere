// Lớp giảng giải của «Chuyện trời Việt»: đủ chữ cho mười hai chặng, thuật ngữ khớp đúng chỗ và không đổi lời kể.
import { beforeAll, describe, expect, it } from 'vitest';
import en from '../i18n/storyGuide.en.json';
import vi from '../i18n/storyGuide.vi.json';
import { ACT_OF, lineTerms, termSpans, termsIn, useGuideText } from './guide';
import { STOP_IDS, STOPS } from './stops';
import { beatText, captions, loadText } from './text';

/** Mọi chuỗi lá của một bảng chữ. */
const leaves = (v: unknown): string[] => (typeof v === 'string' ? [v] : v && typeof v === 'object' ? Object.values(v).flatMap(leaves) : []);

beforeAll(async () => {
  await loadText();
  useGuideText(vi);
});

describe('chữ giảng giải', () => {
  it('đủ thẻ bối cảnh, điều đọng lại và hai câu hỏi cho mỗi chặng', () => {
    expect(Object.keys(vi.stops).sort()).toEqual([...STOP_IDS].sort());
    for (const x of Object.values(vi.stops)) {
      for (const k of ['where', 'when', 'who', 'why', 'keep'] as const) expect(x[k].length).toBeGreaterThan(8);
      expect(x.check).toHaveLength(2);
      for (const c of x.check) expect(c.q.endsWith('?') && c.a.length > 20).toBe(true);
    }
  });

  it('bốn hồi phủ mười hai chặng; thẻ chuyển hồi đứng trước một chặng có thật', () => {
    expect(ACT_OF).toHaveLength(STOPS.length);
    expect(vi.acts).toHaveLength(4);
    expect(Math.max(...ACT_OF)).toBe(3);
    for (const id of Object.keys(vi.bridges)) expect(STOP_IDS).toContain(id);
    expect(vi.before).toHaveLength(5);
    expect(vi.ending).toHaveLength(4);
  });

  it('không có gạch dài, không có chữ tiếng Anh thông dụng trong bản tiếng Việt', () => {
    const english = /\b(the|and|reset|help|about|start|pause|stop|speed|show|hide|stars?|trail|north|south|east|west|settings|loading|error)\b/i;
    for (const s of [...leaves(vi), ...leaves(en)]) expect(s, s).not.toContain('—');
    for (const s of leaves(vi)) expect(english.test(s), s).toBe(false);
  });

  it('năm chặng 11 ghi là chưa chắc', () => {
    expect(vi.stops.docuc.when).toContain('1828 hoặc 1837');
  });
});

describe('thuật ngữ bấm được', () => {
  const narration = () => STOPS.flatMap((s) => s.beats.map((_, i) => beatText(s.id, i).t)).join('\n');
  const guideText = [...vi.before.map((x) => x.text), ...Object.values(vi.bridges).map((x) => x.text), ...Object.values(vi.stops).flatMap((x) => [x.where, x.when, x.who, x.why]), ...vi.ending.map((x) => x.text), ...Object.values(vi.terms).map((x) => x.text)].join('\n');

  it('mỗi thuật ngữ có chữ khớp đều gặp được trong lời kể hay trong trang giảng giải', () => {
    const all = `${narration()}\n${guideText}`;
    const unused = Object.entries(vi.terms)
      .filter(([id, x]) => x.match && !termsIn(all).includes(id))
      .map(([id]) => id);
    expect(unused).toEqual([]);
  });

  it('chỗ gạch chân nằm gọn trong câu, không chồng lên nhau', () => {
    for (const s of STOPS)
      s.beats.forEach((_, b) => {
        const lines = captions(beatText(s.id, b).t);
        lineTerms(s.id, b, lines, 3).forEach((ids, k) => {
          const spans = termSpans(lines[k], ids);
          expect(spans).toHaveLength(ids.length);
          spans.forEach((x, j) => expect(x.at >= (spans[j - 1]?.end ?? 0) && x.end <= lines[k].length).toBe(true));
        });
      });
  });

  it('mỗi thuật ngữ chỉ gạch chân ở lần đầu trong chặng, nhiều nhất hai từ một dòng khi chỉ nghe kể', () => {
    for (const s of STOPS) {
      const seen: string[] = [];
      s.beats.forEach((_, b) => {
        for (const ids of lineTerms(s.id, b, captions(beatText(s.id, b).t), 2)) {
          expect(ids.length).toBeLessThanOrEqual(2);
          seen.push(...ids);
        }
      });
      expect(new Set(seen).size, s.id).toBe(seen.length);
    }
  });

  it('chữ «khoảnh khắc» không bị nhận là đơn vị khắc', () => {
    expect(termsIn('Dân gian gọi khoảnh khắc ấy là Tua Rua quặt lại.')).toEqual(['tua-rua']);
    expect(termsIn('tính giờ khắc theo kinh tuyến Huế')).toEqual(['khac', 'kinh-tuyen']);
  });

  it('bản tiếng Anh: chữ khớp dựng được, mỗi thẻ có tên và lời giải thích', () => {
    useGuideText(en as typeof vi);
    try {
      for (const x of Object.values(en.terms)) expect(x.word && x.text.length > 40).toBeTruthy();
      expect(termsIn('Farmers watched Tua Rua before the winter solstice.')).toEqual(['tua-rua', 'dong-chi']);
    } finally {
      useGuideText(vi);
    }
  });
});
