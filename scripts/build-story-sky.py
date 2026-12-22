"""Dựng nền trời của «Chuyện trời Việt» từ dữ liệu có sẵn trong node_modules/d3-celestial (không tải gì từ mạng).

    python scripts/build-story-sky.py      (cần Pillow và numpy, chạy sau npm ci)

Ghi hai tệp, không sửa tay:
  src/assets/story/milkyway.webp  Dải Ngân Hà theo toạ độ thiên hà: ngang = kinh độ -180..180, dọc = vĩ độ +32..-32.
      Hình dạng và khe tối lấy từ các đường đồng độ sáng thật (milkyway.json) và mật độ sao thật (stars.14.json);
      vân nhỏ hơn chừng 1 độ là nhiễu thêm vào cho mềm, chỉ để minh hoạ.
  src/assets/story/stars.bin      Các sao mờ tới cấp 6,5 không có trong danh mục chính: mỗi sao bốn số int16
      (vectơ J2000 x, y, z nhân 32767, rồi cấp sao và chỉ số màu gói chung).
"""
import json
import math
import sys
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw, ImageFilter

sys.stdout.reconfigure(encoding="utf-8")
ROOT = Path(__file__).resolve().parent.parent
SRC = ROOT / "node_modules/d3-celestial/data"
OUT = ROOT / "src/assets/story"
W, H, SPAN = 4096, 728, 64.0  # SPAN: bề cao (độ) của dải
MAG_LIMIT = 6.5


def load(name):
    return json.loads((SRC / name).read_text(encoding="utf-8"))


def unit(ra, dec):
    ra, dec = np.radians(ra), np.radians(dec)
    return np.stack([np.cos(dec) * np.cos(ra), np.cos(dec) * np.sin(ra), np.sin(dec)], -1)


N = unit(192.85948, 27.12825)
C = unit(266.40499, -28.93617)
Q = np.cross(N, C)


def galactic(ra, dec):
    v = unit(np.asarray(ra, float), np.asarray(dec, float))
    return np.degrees(np.arctan2(v @ Q, v @ C)), np.degrees(np.arcsin(np.clip(v @ N, -1, 1)))


def px(l, b):
    return (l / 360 + 0.5) * W, (0.5 - b / SPAN) * H


def blur(a, deg, wrap=512):
    """Làm nhoè theo độ; hai mép trái phải nối nhau."""
    pad = np.concatenate([a[:, -wrap:], a, a[:, :wrap]], 1)
    out = pad.astype(np.float32)
    r = deg * W / 360
    n = max(1, int(3 * r))
    k = np.exp(-0.5 * (np.arange(-n, n + 1) / r) ** 2)
    k /= k.sum()
    for axis in (0, 1):
        size = out.shape[axis] + 2 * n
        f = np.fft.rfft(np.pad(out, [(n, n) if i == axis else (0, 0) for i in (0, 1)], mode="edge"), size * 2, axis)
        g = np.fft.rfft(k, size * 2)
        r2 = np.fft.irfft(f * (g[:, None] if axis == 0 else g[None, :]), size * 2, axis)
        out = np.take(r2, range(2 * n, 2 * n + out.shape[axis]), axis)
    return out[:, wrap:-wrap]


def region(rings):
    """Miền chẵn lẻ của các vòng. Vòng chạy trọn 360 độ thì khép xuống mép dưới."""
    acc = np.zeros((H, W), bool)
    for ring in rings:
        lon, lat = np.array(ring).T
        l, b = galactic(lon, lat)
        l = np.degrees(np.unwrap(np.radians(l)))
        turn = round((l[-1] - l[0]) / 360)
        for k in (-720, -360, 0, 360, 720):
            x, y = px(l + k, b)
            if x.max() < 0 or x.min() > W:
                continue
            pts = list(zip(x, y))
            if turn:
                pts = pts[:-1] + [(pts[-1][0], 4 * H), (pts[0][0], 4 * H)]
            im = Image.new("1", (W, H))
            ImageDraw.Draw(im).polygon(pts, fill=1)
            acc ^= np.array(im)
    return acc


def fractal(seed, base, octaves):
    """Nhiễu nhiều tầng, tuần hoàn theo chiều ngang, trung bình 0."""
    rng = np.random.default_rng(seed)
    out = np.zeros((H, W), np.float32)
    amp = 1.0
    for o in range(octaves):
        nx = base * 2**o
        ny = max(2, round(nx * H / W))
        g = rng.standard_normal((ny + 3, nx)).astype(np.float32)
        g = np.concatenate([g[:, -2:], g, g[:, :3]], 1)
        cell = W / nx
        im = Image.fromarray(g, "F").resize((round(g.shape[1] * cell), round(g.shape[0] * cell)), Image.BICUBIC)
        x0 = round(2 * cell)
        out += amp * np.array(im)[round(cell) : round(cell) + H, x0 : x0 + W]
        amp *= 0.55
    return out / out.std()


def milky():
    levels = [region(f["geometry"]["coordinates"]) for f in load("milkyway.json")["features"]]
    print("diện tích từng mức:", [round(float(a.mean()), 3) for a in levels])
    # Mỗi mức cộng thêm một nấc; mức ngoài nhoè nhiều, mức trong giữ khe tối sắc hơn.
    base = sum(w * blur(a.astype(np.float32), s) for a, w, s in zip(levels, (0.16, 0.2, 0.24, 0.24, 0.24), (1.6, 0.9, 0.55, 0.5, 0.5)))

    s = [f for f in load("stars.14.json")["features"] if f["properties"]["mag"] > 6]
    l, b = galactic([f["geometry"]["coordinates"][0] for f in s], [f["geometry"]["coordinates"][1] for f in s])
    x, y = px(l, b)
    ok = (y >= 0) & (y < H)
    dens = np.zeros((H, W), np.float32)
    np.add.at(dens, (y[ok].astype(int), x[ok].astype(int) % W), 1)
    ratio = blur(dens, 0.9) / (blur(dens, 5) + 1e-5)

    n = fractal(3, 48, 7)
    fine = fractal(8, 200, 5)
    k = base * np.clip(0.55 + 0.45 * ratio, 0.5, 1.7) * np.exp(0.20 * n + 0.08 * fine)
    # Sợi bụi: nơi độ sáng thật đổi nhanh, vân nhiễu ăn sâu hơn.
    gy, gx = np.gradient(blur(base, 0.35))
    edge = np.hypot(gx, gy)
    edge /= np.percentile(edge, 99)
    k *= 1 - 0.45 * np.clip(edge, 0, 1) * np.clip(0.5 + 0.7 * fractal(21, 90, 6), 0, 1)
    yy = np.abs(np.linspace(-1, 1, H))[:, None]
    k *= np.clip((1 - yy) / 0.25, 0, 1) ** 1.5
    # Quầng rộng mờ quanh dải, rồi nén êm phần sáng để không chỗ nào thành mảng phẳng.
    k = 0.8 * k + 0.35 * blur(k, 2.2) + 0.25 * blur(k, 6)
    k = 1 - np.exp(-k / np.percentile(k, 96.5))
    k = np.clip(k / k.max(), 0, 1)

    lon = np.abs(np.linspace(-180, 180, W))[None, :]
    core = np.exp(-((lon / 42) ** 2)) * np.exp(-((yy * SPAN / 2 / 16) ** 2))
    warm = np.clip(core * (0.55 + 0.6 * k), 0, 1)[..., None]
    rgb = k[..., None] * ((1 - warm) * np.array([0.78, 0.87, 1.0]) + warm * np.array([1.0, 0.90, 0.78]))
    img = Image.fromarray((np.clip(rgb, 0, 1) * 255).round().astype(np.uint8), "RGB").filter(ImageFilter.GaussianBlur(0.6))
    path = OUT / "milkyway.webp"
    img.save(path, quality=78, method=6)
    print(path.name, path.stat().st_size)


def faint():
    known = set(json.loads((ROOT / "src/data/generated/stars.json").read_text(encoding="utf-8"))["hip"])
    rows = []
    for f in load("stars.8.json")["features"]:
        m = f["properties"]["mag"]
        if m > MAG_LIMIT or f["id"] in known:
            continue
        try:
            bv = float(f["properties"]["bv"])
        except ValueError:
            bv = 0.6
        x, y, z = unit(*f["geometry"]["coordinates"])
        hi = max(0, min(127, round((m - 3) * 30)))
        lo = max(0, min(255, round((bv + 0.4) * 100)))
        rows.append((m, [round(x * 32767), round(y * 32767), round(z * 32767), hi * 256 + lo]))
    rows.sort(key=lambda r: r[0])
    a = np.array([r[1] for r in rows], "<i2")
    path = OUT / "stars.bin"
    path.write_bytes(a.tobytes())
    print(path.name, path.stat().st_size, len(a), "sao, cấp", rows[0][0], "tới", rows[-1][0])


assert math.isclose(float(N @ C), 0, abs_tol=1e-4)
milky()
faint()
