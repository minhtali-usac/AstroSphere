"""Nhập hình vẽ chòm sao của Stellarium thành một ảnh ghép (atlas) và bảng căn chỉnh cho lớp «Hình vẽ chòm sao».

Chạy (cần Python 3 với Pillow và numpy, và một bản Stellarium đã cài):

    python scripts/import-constellation-art.py ["C:/Program Files/Stellarium/skycultures/modern"]

Nguồn: thư mục văn hóa bầu trời «modern» của Stellarium (index.json + illustrations/*.png).
Hình vẽ: Johan Meuris, phát hành theo Free Art License 1.3 (https://artlibre.org/licence/lal/en/).
Tọa độ sao neo (J2000): d3-celestial (node_modules/d3-celestial/data/stars.14.json, khớp theo số Hipparcos).

Ghi ra:
  src/assets/constellation-art.webp   ảnh ghép xám, nền đen (vẽ cộng sáng nên nền đen là trong suốt)
  src/data/constellationArt.json      với mỗi chòm: ô trong ảnh ghép, ma trận 3×3 từ tọa độ ảnh (u, v, 1) sang
                                      vectơ hướng xích đạo J2000, và ba sao neo để kiểm thử
Không sửa tay hai tệp này: chạy lại script.
"""

import json
import math
import sys
from pathlib import Path

import numpy as np
from PIL import Image

ROOT = Path(__file__).resolve().parent.parent
SRC = Path(sys.argv[1] if len(sys.argv) > 1 else "C:/Program Files/Stellarium/skycultures/modern")
ATLAS = 2048          # cạnh ảnh ghép (px): vừa mọi GPU, ≈ 21 MB bộ nhớ đồ họa mỗi khung nhìn kể cả mipmap
GUTTER = 4            # khoảng đen giữa các ô để mipmap không lem sang hình bên cạnh
QUALITY = 82          # chất lượng WebP

index = json.loads((SRC / "index.json").read_text(encoding="utf-8"))
stars = json.loads((ROOT / "node_modules/d3-celestial/data/stars.14.json").read_text(encoding="utf-8"))
hip_pos = {}
for f in stars["features"]:
    lon, lat = f["geometry"]["coordinates"]
    hip_pos[f["id"]] = ((lon % 360 + 360) % 360, lat)


def eq_vec(ra, dec):
    r, d = math.radians(ra), math.radians(dec)
    return np.array([math.cos(d) * math.cos(r), math.cos(d) * math.sin(r), math.sin(d)])


items = []
for con in index["constellations"]:
    img = con.get("image")
    if not img:
        continue
    abbr = con["id"].split()[-1]
    w, h = img["size"]
    pic = Image.open(SRC / img["file"]).convert("L")
    if pic.size != (w, h):
        # index.json ghi cỡ "danh nghĩa"; tọa độ neo tính theo cỡ đó.
        pic = pic.resize((w, h), Image.LANCZOS)
    P = np.zeros((3, 3))
    V = np.zeros((3, 3))
    anchors = []
    for k, a in enumerate(img["anchors"]):
        u, v = a["pos"][0] / w, a["pos"][1] / h
        ra, dec = hip_pos[a["hip"]]
        P[:, k] = (u, v, 1)
        V[:, k] = eq_vec(ra, dec)
        anchors.append([round(u, 5), round(v, 5), a["hip"]])
    if abs(np.linalg.det(P)) < 1e-4:
        raise SystemExit(f"{abbr}: ba sao neo gần thẳng hàng")
    M = V @ np.linalg.inv(P)
    # Bốn góc ảnh phải nằm cùng phía của thiên cầu với tâm ảnh (phép chiếu không đi qua gốc).
    c = M @ np.array([0.5, 0.5, 1])
    for cu, cv in ((0, 0), (1, 0), (0, 1), (1, 1)):
        if np.dot(M @ np.array([cu, cv, 1]), c) <= 0:
            raise SystemExit(f"{abbr}: góc ảnh ({cu}, {cv}) rơi sang nửa kia thiên cầu")
    items.append({"abbr": abbr, "pic": pic, "M": M, "anchors": anchors, "file": img["file"]})


def pack(scale):
    """Xếp kệ (shelf): ô lớn trước. Trả về {abbr: (x, y, cạnh)} hoặc None nếu không vừa."""
    order = sorted(items, key=lambda it: -it["pic"].size[0])
    x = y = shelf = 0
    out = {}
    for it in order:
        side = max(16, round(it["pic"].size[0] * scale))
        if x + side > ATLAS:
            x, y, shelf = 0, y + shelf + GUTTER, 0
        if y + side > ATLAS:
            return None
        out[it["abbr"]] = (x, y, side)
        x += side + GUTTER
        shelf = max(shelf, side)
    return out


lo, hi = 0.1, 1.0
best = None
for _ in range(30):
    mid = (lo + hi) / 2
    p = pack(mid)
    if p:
        lo, best = mid, p
    else:
        hi = mid
scale = lo

atlas = Image.new("L", (ATLAS, ATLAS), 0)
for it in items:
    x, y, side = best[it["abbr"]]
    atlas.paste(it["pic"].resize((side, side), Image.LANCZOS), (x, y))
# Mức xám rất thấp (nhiễu nén của ảnh gốc) thành đen: nền sạch hơn và ảnh nhẹ hơn.
atlas = atlas.point(lambda g: 0 if g < 6 else g)
out_img = ROOT / "src/assets/constellation-art.webp"
atlas.convert("RGB").save(out_img, "WEBP", quality=QUALITY, method=6)

data = {
    "meta": {
        "source": "Stellarium, sky culture «modern» (illustrations)",
        "author": "Johan Meuris",
        "license": "Free Art License 1.3",
        "licenseUrl": "https://artlibre.org/licence/lal/en/",
        "atlas": ATLAS,
        "scale": round(scale, 4),
    },
    "art": {
        it["abbr"]: {
            "rect": list(best[it["abbr"]]),
            "m": [round(float(x), 7) for x in it["M"].flatten()],
            "anchors": it["anchors"],
        }
        for it in sorted(items, key=lambda it: it["abbr"])
    },
}
(ROOT / "src/data/constellationArt.json").write_text(json.dumps(data, ensure_ascii=False, separators=(",", ":")) + "\n", encoding="utf-8")
print(f"{len(items)} hình, tỉ lệ {scale:.3f}, {out_img.stat().st_size / 1024:.0f} KB")
