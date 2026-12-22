import { createHash } from 'node:crypto';
import { existsSync, readdirSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import times from '../data/storyVoice.json';
import vi from '../i18n/story.vi.json';
import { captions, type BeatText } from './text';

const DIR = 'src/assets/story/voice';
const marks = times as unknown as Record<string, Record<string, number[]> & { h: string }>;
const beats = Object.entries(vi.stops).flatMap(([id, s]) => (s.beats as BeatText[]).map((b, i) => [`${id}-${i}`, b] as const));

describe('giọng kể thu sẵn', () => {
  it('có đúng một tệp cho mỗi nhịp', () => {
    expect(Object.keys(marks).sort()).toEqual(beats.map(([k]) => k).sort());
    expect(readdirSync(DIR).sort()).toEqual(beats.map(([k]) => `${k}.mp3`).sort());
  });

  it.each(beats)('%s: khớp lời hiện nay (lệch thì chạy lại scripts/build-story-voice.py)', (key, b) => {
    const a = b.act;
    const parts = [b.t, b.quote?.text, a?.q, a?.ok, a?.far, ...(a?.options ?? []).map((o) => o.r)].filter((s) => s);
    const m = marks[key];
    expect(m.h).toBe(createHash('sha1').update(parts.join('|')).digest('hex').slice(0, 8));
    expect(existsSync(`${DIR}/${key}.mp3`)).toBe(true);
    // Mỗi phụ đề có một mốc đầu và mốc cuối, tăng dần, và không nhanh chậm bất thường.
    const caps = captions(b.t);
    expect(m.t).toHaveLength(caps.length + 1);
    caps.forEach((c, i) => {
      const s = m.t[i + 1] - m.t[i];
      expect(s, c).toBeGreaterThan(0.6);
      expect(c.length / s, c).toBeLessThan(26);
      expect(c.length / s, c).toBeGreaterThan(6);
    });
  });
});
