import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { artDirection, loadConstellationArt, type ArtData } from './constellationArt';
import { loadAllFigures } from './constellations';
import names from './constellationNames.json';

const DEG = Math.PI / 180;
const vec = (ra: number, dec: number): [number, number, number] => [Math.cos(dec * DEG) * Math.cos(ra * DEG), Math.cos(dec * DEG) * Math.sin(ra * DEG), Math.sin(dec * DEG)];
const angle = (a: number[], b: number[]) => Math.acos(Math.min(1, a[0] * b[0] + a[1] * b[1] + a[2] * b[2])) / DEG;

// Vị trí J2000 theo số Hipparcos, cùng nguồn script nhập dùng (d3-celestial, dữ liệu HYG).
const stars = JSON.parse(readFileSync(new URL('../../node_modules/d3-celestial/data/stars.14.json', import.meta.url), 'utf8')) as {
  features: { id: number; geometry: { coordinates: [number, number] } }[];
};
function invert3(m: number[]): number[] {
  const [a, b, c, d, e, f, g, h, i] = m;
  const A = e * i - f * h;
  const B = -(d * i - f * g);
  const C = d * h - e * g;
  const det = a * A + b * B + c * C;
  return [A, -(b * i - c * h), b * f - c * e, B, a * i - c * g, -(a * f - c * d), C, -(a * h - b * g), a * e - b * d].map((x) => x / det);
}

const HIP = new Map(stars.features.map((f) => [f.id, f.geometry.coordinates]));

describe('hình vẽ chòm sao (Stellarium, Free Art License)', async () => {
  const { data, url } = await loadConstellationArt();
  const art = (data as ArtData).art;

  it('có hình cho 85 chòm; Puppis, Vela (trong Argo Navis) và Serpens (trong Ophiuchus) không có hình riêng', () => {
    const all = Object.keys(names);
    expect(all.length).toBe(88);
    expect(Object.keys(art).length).toBe(85);
    for (const k of Object.keys(art)) expect(all, k).toContain(k);
    expect(all.filter((k) => !(k in art)).sort()).toEqual(['Pup', 'Ser', 'Vel']);
    expect(typeof url).toBe('string');
    expect(data.meta.license).toBe('Free Art License 1.3');
  });

  it('ma trận đưa ba sao neo về đúng vị trí của chúng (sai < 0,01°)', () => {
    const out: [number, number, number] = [0, 0, 0];
    for (const [abbr, e] of Object.entries(art)) {
      for (const [u, v, hip] of e.anchors) {
        const [lon, lat] = HIP.get(hip)!;
        expect(angle(artDirection(e.m, u, v, out), vec(lon, lat)), `${abbr} HIP ${hip}`).toBeLessThan(0.01);
      }
    }
  });

  it('các sao của đường nối chòm đó rơi vào trong hình (hình không bị đặt nhầm chỗ hay lật sang nửa kia)', async () => {
    const figs = await loadAllFigures();
    let inside = 0;
    let total = 0;
    for (const [abbr, e] of Object.entries(art)) {
      const inv = invert3(e.m);
      let n = 0;
      let k = 0;
      for (const [ra, dec] of figs[abbr].stars) {
        const s = vec(ra, dec);
        const w = [0, 1, 2].map((r) => inv[r * 3] * s[0] + inv[r * 3 + 1] * s[1] + inv[r * 3 + 2] * s[2]);
        // w[2] > 0: sao ở cùng phía thiên cầu với hình (không phải ảnh đối xứng qua tâm).
        expect(w[2], `${abbr}`).toBeGreaterThan(0);
        const u = w[0] / w[2];
        const v = w[1] / w[2];
        n++;
        if (u >= 0 && u <= 1 && v >= 0 && v <= 1) k++;
      }
      // Đường nối (d3-celestial) và hình vẽ (Stellarium) theo hai truyền thống hơi khác nhau, nhất là ở các chòm nhỏ
      // phương Nam (Microscopium, Antlia…): đa số sao vẫn phải nằm trong hình.
      expect(k / n, abbr).toBeGreaterThanOrEqual(0.6);
      inside += k;
      total += n;
    }
    expect(inside / total).toBeGreaterThan(0.95);
  });

  it('các ô không chồng lên nhau và nằm trong ảnh ghép', () => {
    const rects = Object.values(art).map((e) => e.rect);
    const N = data.meta.atlas;
    for (const [x, y, s] of rects) {
      expect(x).toBeGreaterThanOrEqual(0);
      expect(y).toBeGreaterThanOrEqual(0);
      expect(x + s).toBeLessThanOrEqual(N);
      expect(y + s).toBeLessThanOrEqual(N);
    }
    for (let i = 0; i < rects.length; i++)
      for (let j = i + 1; j < rects.length; j++) {
        const [ax, ay, as] = rects[i];
        const [bx, by, bs] = rects[j];
        expect(ax + as <= bx || bx + bs <= ax || ay + as <= by || by + bs <= ay, `${i}/${j}`).toBe(true);
      }
  });
});
