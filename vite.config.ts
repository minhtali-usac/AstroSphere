import { createHash } from 'node:crypto';
import { existsSync, readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { join, relative, resolve, sep } from 'node:path';
import type { Plugin } from 'vite';
import { defineConfig } from 'vitest/config';
import { buildPages, NO_SHOTS, PAGE_DIRS, sitemap, type CodexContent, type GamesContent, type Shot, type Shots } from './src/seo/pages.ts';

/** Ảnh chụp từ ứng dụng (scripts/capture-shots.mjs): chỉ giữ ảnh có thật trong public/, thiếu tệp thì trang bỏ hình. */
function loadShots(root: string): Shots {
  const path = resolve(root, 'src/seo/shots.json');
  if (!existsSync(path)) return NO_SHOTS;
  const raw = JSON.parse(readFileSync(path, 'utf8')) as Shots;
  const ok = (s: Shot | undefined) => (s && existsSync(resolve(root, 'public', s.src.slice(1))) ? s : undefined);
  const codex = (lang: 'vi' | 'en') =>
    Object.fromEntries(Object.entries(raw.codex?.[lang] ?? {}).map(([id, r]) => [id, { ...r, fig: ok(r.fig), sim: ok(r.sim) }]));
  const sgk = Object.fromEntries(Object.entries(raw.sgk ?? {}).map(([id, list]) => [id, list.filter((s) => ok(s))]));
  return { codex: { vi: codex('vi'), en: codex('en') }, sgk };
}

/**
 * Trang tĩnh cho công cụ tìm kiếm (src/seo/pages.ts): mỗi bài USACodex (vi + en) và mỗi mô hình SGK một trang HTML,
 * cùng /pages.css và sitemap.xml. Phát ra trong generateBundle nên đã nằm trong dist trước khi `pwa` duyệt dist.
 */
function seoPages(): Plugin {
  let root = '.';
  return {
    name: 'astrosphere-seo-pages',
    apply: 'build',
    configResolved(config) {
      root = config.root;
    },
    generateBundle() {
      const json = (rel: string): unknown => JSON.parse(readFileSync(resolve(root, rel), 'utf8'));
      const pages = buildPages(
        json('src/i18n/codex.vi.json') as CodexContent,
        json('src/i18n/codex.en.json') as CodexContent,
        json('src/i18n/games.vi.json') as GamesContent,
        loadShots(root),
      );
      for (const p of pages) this.emitFile({ type: 'asset', fileName: p.file, source: p.html });
      this.emitFile({ type: 'asset', fileName: 'pages.css', source: readFileSync(resolve(root, 'src/seo/pages.css'), 'utf8') });
      this.emitFile({ type: 'asset', fileName: 'sitemap.xml', source: sitemap(pages) });
    },
  };
}

/**
 * PWA: sau khi build, ghi dist/sw.js từ scripts/sw.template.js với danh sách MỌI tệp trong dist (để dùng offline)
 * và số phiên bản băm từ nội dung — bản build nào đổi một byte thì trình duyệt nhận service worker mới.
 * Bỏ qua: CNAME, dist/.vite (manifest cho đo dung lượng), phông KaTeX dạng .ttf/.woff (trình duyệt có service worker
 * đều dùng .woff2), và trang tĩnh cho công cụ tìm kiếm (không thuộc ứng dụng; service worker tải chúng qua mạng).
 */
function pwa(): Plugin {
  let outDir = 'dist';
  let root = '.';
  const skip = (rel: string) =>
    rel === 'sw.js' ||
    rel === 'CNAME' ||
    rel === 'pages.css' ||
    rel.startsWith('.vite/') ||
    // Giọng kể (src/assets/story/voice): nặng, chỉ tải khi nghe; service worker giữ lại những tệp đã nghe.
    rel.endsWith('.mp3') ||
    PAGE_DIRS.some((d) => rel.startsWith(d)) ||
    /\.(ttf|woff)$/.test(rel);
  const walk = (dir: string): string[] =>
    readdirSync(dir).flatMap((name) => {
      const p = join(dir, name);
      return statSync(p).isDirectory() ? walk(p) : [p];
    });
  return {
    name: 'astrosphere-pwa',
    apply: 'build',
    configResolved(config) {
      root = config.root;
      outDir = resolve(config.root, config.build.outDir);
    },
    closeBundle() {
      const files = walk(outDir)
        .map((p) => relative(outDir, p).split(sep).join('/'))
        .filter((rel) => !skip(rel))
        .sort();
      const template = readFileSync(resolve(root, 'scripts/sw.template.js'), 'utf8');
      const hash = createHash('sha256').update(template);
      for (const rel of files) hash.update(rel).update(readFileSync(join(outDir, rel)));
      const urls = ['./', ...files.map((rel) => `./${rel}`)];
      const sw = template
        .replace("const VERSION = '__VERSION__';", `const VERSION = '${hash.digest('hex').slice(0, 12)}';`)
        .replace('const FILES = __FILES__;', `const FILES = ${JSON.stringify(urls, null, 2)};`);
      if (/^const (VERSION|FILES) = .*__/m.test(sw)) throw new Error('pwa: scripts/sw.template.js thiếu dòng VERSION/FILES');
      writeFileSync(join(outDir, 'sw.js'), sw);
    },
  };
}

export default defineConfig({
  plugins: [seoPages(), pwa()],
  // Đường dẫn tương đối để có thể triển khai trên bất kỳ máy chủ tĩnh nào.
  base: './',
  build: {
    target: 'es2022',
    // dist/.vite/manifest.json: docs/redesign/uat/bundle-size.mjs đọc để đo gói khởi động.
    manifest: true,
    // Chunk lớn nhất là three.js (~540 kB thô, chỉ tải động qua scene/boot). Ngưỡng 700 kB đủ cho nó
    // nhưng vẫn cảnh báo nếu ai đó vô tình gộp thêm thư viện lớn vào cùng một chunk.
    chunkSizeWarningLimit: 700,
    rolldownOptions: {
      output: {
        codeSplitting: {
          groups: [
            // three.js (lõi + addons) thành chunk riêng: cache được qua các lần triển khai khi chỉ mã cảnh đổi.
            // Trừ bộ nạp glTF (và tiện ích của nó): chỉ tải khi rảnh sau lần vẽ đầu (scene/horizonDiagram.ts).
            { name: 'three', test: /[\\/]node_modules[\\/]three[\\/](?!examples[\\/]jsm[\\/](loaders|utils)[\\/])/ },
          ],
        },
      },
    },
  },
  test: {
    include: ['src/**/*.test.ts'],
    setupFiles: ['src/i18n/testSetup.ts'],
  },
});
