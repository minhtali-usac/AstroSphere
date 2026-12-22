import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import vi from '../i18n/story.vi.json';
import { isStoryPath, resolveLang } from '../i18n/locale';
import { stopFromPath, STORY_BASE, storyPath, STOP_SLUG } from '../story/paths';
import { STOP_IDS } from '../story/stops';
import { PAGE_DIRS, SITE } from './pages';
import { storyCard, storyPages } from './story';

const pages = storyPages(readFileSync('index.html', 'utf8'), vi, () => true);

describe('đường dẫn riêng của «Chuyện trời Việt»', () => {
  it('mỗi chặng một tên, không trùng, đọc ngược lại đúng chặng', () => {
    expect(Object.keys(STOP_SLUG)).toEqual([...STOP_IDS]);
    expect(new Set(Object.values(STOP_SLUG)).size).toBe(STOP_IDS.length);
    for (const id of STOP_IDS) {
      const path = storyPath(id);
      expect(path).toMatch(/^\/[a-z0-9/-]+\/$/);
      expect(stopFromPath(path)).toBe(id);
      expect(stopFromPath(path.slice(0, -1))).toBe(id);
      expect(isStoryPath(path)).toBe(true);
    }
    expect(stopFromPath(STORY_BASE)).toBeNull();
    expect(stopFromPath(`${STORY_BASE}khong-co/`)).toBeNull();
  });

  it('địa chỉ này luôn mở bản tiếng Việt, trước cả lựa chọn đã lưu', () => {
    expect(resolveLang('?lang=en', 'en', ['en'], STORY_BASE)).toBe('vi');
    expect(resolveLang('', 'en', ['vi'], '/')).toBe('en');
    expect(isStoryPath('/chuyen-troi-viet')).toBe(true);
    expect(isStoryPath('/chuyen-troi-viet-khac/')).toBe(false);
    expect(isStoryPath('/en/codex/')).toBe(false);
  });

  it('sinh đủ trang, tiêu đề và ảnh xem trước đúng chặng', () => {
    expect(pages).toHaveLength(STOP_IDS.length + 1);
    for (const p of pages) {
      expect(PAGE_DIRS.some((d) => p.file.startsWith(d)), p.file).toBe(true);
      expect(p.html).toContain(`<link rel="canonical" href="${p.url}" />`);
      expect(p.html).toContain(`<meta property="og:url" content="${p.url}" />`);
      expect(p.html).not.toContain('hreflang');
      expect(p.html).toContain('/src/boot.ts'); // vẫn là chính ứng dụng
      expect(() => JSON.parse(p.html.match(/ld\+json">([\s\S]*?)<\/script>/)![1])).not.toThrow();
    }
    const trang = pages.find((p) => p.file === 'chuyen-troi-viet/danh-thuc-the-tu-luc-nua-dem/index.html')!;
    expect(trang.html).toContain(`<title>${vi.stops.nam1620.title} | Chuyện trời Việt</title>`);
    expect(trang.html).toContain(`${SITE}/${storyCard('nam1620')}`);
  });

  it('có ảnh xem trước thật cho hành trình và mọi chặng', () => {
    for (const id of [null, ...STOP_IDS]) expect(readFileSync(`public/${storyCard(id)}`).length).toBeGreaterThan(5000);
  });
});
