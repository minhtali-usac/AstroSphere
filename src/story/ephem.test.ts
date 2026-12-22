// Số liệu thiên văn của từng chặng, so với báo cáo khảo cứu. Lệch với báo cáo thì ghi ở đây, không sửa phép tính cho khớp.
import { describe, expect, it } from 'vitest';
import { apparentNoon, dayOf, fromJdUt, jdUtOf, latitudeFromSouthShadow, lunarEclipse, minimize, momentAt, moonPhases, oldDegrees, skyTime, solarPeak, summerSolstice, winterSolstice } from './ephem';
import { BEIJING_LON, DEFAULT_SCENE, MUONG_MOONS, newMoons1817, SITES, TUA_LOST, type Scene } from './stops';
import { Sky } from './sky';

const at = (patch: Partial<Scene>): Sky => new Sky({ ...DEFAULT_SCENE, ...patch });
const peakAt = (y: number, m: number, d: number, site: { lat: number; lon: number }) => {
  const p = solarPeak(jdUtOf(skyTime(y, m, d, 12), site.lon), site);
  return { ...p, hour: fromJdUt(p.jdUt, site.lon).hour };
};
const MIN = 1 / 60;

describe('nhật thực và nguyệt thực', () => {
  it('24/8/1188 tại Thăng Long: che 94 %, 10:38, Mặt Trời cao 67°', () => {
    const p = peakAt(1188, 8, 24, SITES.THANGLONG);
    expect(p.covered).toBeCloseTo(0.938, 2);
    expect(Math.abs(p.hour - (10 + 38 / 60))).toBeLessThan(2 * MIN);
    expect(at({ ...SITES.THANGLONG, day: dayOf(1188, 8, 24), hour: p.hour }).alt('sun')).toBeCloseTo(67, -0.5);
  });

  it('13/9/1448: cực đại 5:17 trong giờ Mão, khoảng 4,5 % đĩa, trăng thấp', () => {
    const { lon } = SITES.THANGLONG;
    const e = lunarEclipse(jdUtOf(skyTime(1448, 9, 13, 5), lon))!;
    const hour = fromJdUt(e.peak, lon).hour;
    expect(Math.abs(hour - (5 + 17 / 60))).toBeLessThan(2 * MIN);
    expect(hour).toBeGreaterThan(5);
    expect(hour).toBeLessThan(7);
    expect(e.covered).toBeGreaterThan(0.04);
    expect(e.covered).toBeLessThan(0.05);
    expect(e.totalBegin).toBeNull();
    const sky = at({ ...SITES.THANGLONG, day: dayOf(1448, 9, 13), hour });
    expect(sky.alt('moon')).toBeCloseTo(7, 0);
    expect(sky.alt('sun')).toBeGreaterThan(-10);
    // Trăng chạm chân trời gần đúng lúc rời bóng tối.
    expect(Math.abs(at({ ...SITES.THANGLONG, day: dayOf(1448, 9, 13), hour: fromJdUt(e.end, lon).hour }).alt('moon'))).toBeLessThan(1);
  });

  it('9-10/12/1620 tại Nước Mặn: toàn phần 96 phút, cực đại 0:33, trăng gần đỉnh đầu', () => {
    const { lon } = SITES.NUOCMAN;
    const e = lunarEclipse(jdUtOf(skyTime(1620, 12, 10, 0), lon))!;
    expect(Math.abs(fromJdUt(e.begin, lon).hour - (22 + 46 / 60))).toBeLessThan(2 * MIN);
    expect(Math.abs(fromJdUt(e.peak, lon).hour - 33 / 60)).toBeLessThan(2 * MIN);
    expect((e.totalEnd! - e.totalBegin!) * 1440).toBeCloseTo(96, -0.5);
    expect(at({ ...SITES.NUOCMAN, day: dayOf(1620, 12, 9), hour: 24.55 }).alt('moon')).toBeGreaterThan(70);
  });

  it('1817 tại Huế: chỉ tháng 4 (88 %, 15:40) và tháng 10 (75 %, 7:29) có nhật thực', () => {
    const list = newMoons1817();
    expect(list.map((p, i) => (p.covered > 0 ? i + 1 : 0)).filter(Boolean)).toEqual([4, 10]);
    const [a, b] = [list[3], list[9]];
    expect(a.covered).toBeCloseTo(0.88, 1.5);
    expect(b.covered).toBeCloseTo(0.75, 1.5);
    expect(Math.abs(fromJdUt(a.jdUt, SITES.HUE.lon).hour - (15 + 40 / 60))).toBeLessThan(2 * MIN);
    expect(Math.abs(fromJdUt(b.jdUt, SITES.HUE.lon).hour - (7 + 29 / 60))).toBeLessThan(2 * MIN);
    expect(fromJdUt(a.jdUt, SITES.HUE.lon).day).toBe(dayOf(1817, 5, 16));
    expect(fromJdUt(b.jdUt, SITES.HUE.lon).day).toBe(dayOf(1817, 11, 9));
  });
});

describe('cây biểu', () => {
  it('vĩ độ từ bóng: Khu Túc khoảng 17,9°, Giao Châu năm 442 khoảng 21,35°', () => {
    const eps = momentAt(skyTime(442, 6, 20, 12), SITES.THANGLONG).eps;
    expect(latitudeFromSouthShadow(8, eps)).toBeCloseTo(17.9, 1);
    expect(latitudeFromSouthShadow(3.2, eps)).toBeCloseTo(21.35, 1);
  });

  it('bóng của Mặt Trời tính trong cảnh cho cùng vĩ độ, và ở Lạc Dương ngả về Bắc', () => {
    const day = fromJdUt(summerSolstice(442), 106).day;
    const shadow = (lat: number) => at({ lat, lon: 106, day, hour: apparentNoon(day, { lat, lon: 106 }) }).shadow;
    expect(shadow(34.6)).toBeGreaterThan(10);
    expect(minimize((lat) => Math.abs(shadow(lat) + 8), 15, 23, 1e-3)).toBeCloseTo(17.9, 1);
    expect(minimize((lat) => Math.abs(shadow(lat) + 3.2), 15, 23, 1e-3)).toBeCloseTo(21.35, 1);
  });

  it('độ cổ Trung Hoa', () => expect(oldDegrees(21.6)).toBeCloseTo(21.29, 2));
});

describe('các sao', () => {
  const DELTA = SITES.DELTA;
  it('Tua Rua vắng khoảng một tháng mười ngày (1901)', () => {
    const evening = (d: number) => at({ ...DELTA, day: TUA_LOST + d, hour: 19.3 });
    const morning = (d: number) => at({ ...DELTA, day: TUA_LOST + d, hour: 4.25 }).alt('tua');
    expect(evening(0).alt('tua')).toBeLessThan(6);
    let back = 0;
    while (morning(back) < 5) back++;
    expect(back).toBeGreaterThanOrEqual(36);
    expect(back).toBeLessThanOrEqual(42);
  });

  it('Orion và Scorpius: cùng ở trên chân trời chỉ khoảng 20 phút mỗi ngày, thấp hơn 3°', () => {
    let [minutes, best] = [0, 0];
    for (let k = 0; k < 1440; k += 2) {
      const s = at({ ...DELTA, day: dayOf(1901, 3, 1), hour: k / 60 });
      const low = Math.min(s.alt('ba'), s.alt('scorpius'));
      if (low > 0) minutes += 2;
      best = Math.max(best, low);
    }
    expect(minutes).toBeGreaterThan(14);
    expect(minutes).toBeLessThan(30);
    expect(best).toBeLessThan(3);
  });

  it('1896: trăng rằm gặp Sao Đoi ngày 20/11, cách khoảng 2°', () => {
    const sep = MUONG_MOONS.map((day) => at({ ...SITES.MUONG, day, hour: 19.5 }).moonToTua);
    const k = sep.indexOf(Math.min(...sep));
    expect(MUONG_MOONS[k]).toBe(dayOf(1896, 11, 20));
    expect(sep[k]).toBeLessThan(2.5);
    expect(sep.filter((x) => x < 5)).toHaveLength(1);
  });

  it('724: Canopus chỉ nhô khoảng 3° ở Lạc Dương, gần 17° ở Giao Châu; Crux mọc ban ngày vào tháng Tám âm lịch', () => {
    const top = (lat: number, id: 'canopus' | 'liet', day: number, from = 0, to = 24) => {
      let hi = -90;
      for (let h = from; h < to; h += 0.1) {
        const s = at({ lat, lon: 107, day, hour: h });
        if (to - from === 24 || s.alt('sun') < -10) hi = Math.max(hi, s.alt(id));
      }
      return hi;
    };
    const sep = dayOf(724, 9, 18);
    expect(top(34.6, 'canopus', sep)).toBeCloseTo(3, 0);
    expect(top(21, 'canopus', sep)).toBeCloseTo(16.6, 0);
    expect(top(20.6, 'liet', sep, 0, 23.99)).toBeLessThan(0);
    expect(top(20.6, 'liet', dayOf(725, 1, 14), 3, 7)).toBeGreaterThan(8);
  });

  it('1837: Polaris cao nhất 18,0° và thấp nhất 14,9° ở Huế; trung bình là vĩ độ', () => {
    const alt = (hour: number) => at({ ...SITES.HUE, day: dayOf(1837, 1, 5), hour }).alt('polaris');
    const [hi, lo] = [alt(18.08), alt(30.06)];
    expect(hi).toBeCloseTo(18.03, 1);
    expect(lo).toBeCloseTo(14.91, 1);
    expect((hi + lo) / 2).toBeCloseTo(16.47, 1);
    expect(hi).toBeGreaterThan(alt(17.5));
    expect(lo).toBeLessThan(alt(29.4));
  });
});

describe('Đông chí 1881', () => {
  it('23:11 ở Huế và 23:46 ở Bắc Kinh, cùng ngày 21/12', () => {
    const jd = winterSolstice(1881);
    const [hue, bk] = [fromJdUt(jd, SITES.HUE.lon), fromJdUt(jd, BEIJING_LON)];
    expect(Math.abs(hue.hour - (23 + 11 / 60))).toBeLessThan(2 * MIN);
    expect(Math.abs(bk.hour - (23 + 46 / 60))).toBeLessThan(2 * MIN);
    expect([hue.day, bk.day]).toEqual([dayOf(1881, 12, 21), dayOf(1881, 12, 21)]);
    // Nhà Thanh tính 0:31 giờ Bắc Kinh = 23:56 giờ Huế.
    expect(24 + 31 / 60 - (BEIJING_LON - SITES.HUE.lon) / 15).toBeCloseTo(23 + 56 / 60, 1);
  });

  it('kỳ vọng và kỳ sóc xen nhau', () => {
    const [full] = moonPhases(dayOf(1896, 11, 10), 1, 180);
    expect(fromJdUt(full, SITES.MUONG.lon).day).toBe(dayOf(1896, 11, 20));
  });
});
