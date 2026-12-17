// Hình vẽ chòm sao (lớp «Hình vẽ chòm sao», như Stellarium): hình minh họa của Johan Meuris trong Stellarium
// (văn hóa bầu trời «modern»), Free Art License 1.3. Cả 85 hình nằm trong một ảnh ghép xám nền đen
// (`src/assets/constellation-art.webp`); `constellationArt.json` cho mỗi chòm ô của nó trong ảnh ghép và ma trận
// 3×3 đưa tọa độ ảnh (u, v, 1) (u sang phải, v xuống dưới, 0…1) về vectơ hướng xích đạo J2000 — dựng từ ba sao neo
// như Stellarium. Cả hai tệp do `scripts/import-constellation-art.py` sinh ra; không sửa tay.
//
// Dữ liệu và ảnh chỉ được tải khi bật lớp lần đầu (import động), nên không vào gói khởi động.
// Ba chòm không có hình riêng: Puppis và Vela nằm trong hình con tàu Argo Navis (gắn với Carina), Serpens nằm trong
// hình Ophiuchus.

export interface ArtEntry {
  /** Ô trong ảnh ghép: [x, y, cạnh] (px, gốc ở góc trên trái). */
  rect: [number, number, number];
  /** Ma trận 3×3 theo hàng: (u, v, 1) → vectơ hướng (chưa chuẩn hóa) trong hệ xích đạo J2000. */
  m: number[];
  /** Ba sao neo [u, v, HIP] — dùng để kiểm thử căn chỉnh. */
  anchors: [number, number, number][];
}

export interface ArtData {
  meta: { source: string; author: string; license: string; licenseUrl: string; atlas: number; scale: number };
  art: Record<string, ArtEntry>;
}

export interface ConstellationArt {
  data: ArtData;
  /** Đường dẫn ảnh ghép (đã băm tên khi build, được service worker lưu sẵn). */
  url: string;
}

let pending: Promise<ConstellationArt> | null = null;

/** Tải dữ liệu căn chỉnh và đường dẫn ảnh ghép (một lần, dùng chung cho hai khung nhìn). */
export function loadConstellationArt(): Promise<ConstellationArt> {
  pending ??= Promise.all([import('./constellationArt.json'), import('../assets/constellation-art.webp')]).then(
    ([json, img]) => ({ data: json.default as unknown as ArtData, url: img.default }),
    (err) => {
      pending = null;
      throw err;
    },
  );
  return pending;
}

/** Hướng (vectơ đơn vị, hệ xích đạo J2000) của điểm (u, v) trên hình; ghi vào `out`, không cấp phát. */
export function artDirection(m: readonly number[], u: number, v: number, out: [number, number, number]): [number, number, number] {
  const x = m[0] * u + m[1] * v + m[2];
  const y = m[3] * u + m[4] * v + m[5];
  const z = m[6] * u + m[7] * v + m[8];
  const n = Math.hypot(x, y, z) || 1;
  out[0] = x / n;
  out[1] = y / n;
  out[2] = z / n;
  return out;
}
