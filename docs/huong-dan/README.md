# Hướng dẫn sử dụng AstroSphere (PDF)

`AstroSphere-Huong-dan-su-dung.pdf` là sách hướng dẫn tiếng Việt, khổ A4, dựng từ:

| Tệp | Vai trò |
|---|---|
| `manual.html` | Nội dung. `<figure data-shot="mã">chú thích</figure>` chèn ảnh `img/<mã>.jpg` kèm chú thích số; `<h1>`/`<h2>` được đánh số và đưa vào mục lục |
| `manual.css` | Trình bày khi in (A4, đầu/chân trang, số trang, màu thương hiệu) |
| `shots.mjs` | Danh sách ảnh chụp từ ứng dụng thật và các ô đánh số trên ảnh |
| `build.mjs` | Chụp ảnh → ghép HTML → in PDF (hai lượt để mục lục có số trang) |
| `img/` | Ảnh đã chụp và `shots.json` (các ô đánh số tìm được trên mỗi ảnh) |

## Dựng lại

```sh
npm ci
npm run build
npx vite preview --port 4175 --strictPort      # để chạy trong cửa sổ khác
PLAYWRIGHT=/đường/dẫn/playwright/index.mjs node docs/huong-dan/build.mjs
```

- `--no-shots`: chỉ in lại PDF từ ảnh có sẵn (không cần máy chủ).
- `--only=id,id`: chụp lại vài ảnh.
- `MANUAL_URL`: địa chỉ khác cho ứng dụng (mặc định `http://localhost:4175`).

Chụp lại ảnh sau khi giao diện thay đổi. Nếu một nút không còn, `build.mjs` cảnh báo và ảnh có ít ô số hơn: khi đó sửa số ①… trong `manual.html` cho khớp chú thích dưới hình.

## Việc còn mở

Mục 4.5 «Hình vẽ chòm sao» (đánh dấu `TODO(hinh-ve-chom-sao)` trong `manual.html`) mô tả lớp hình minh họa chòm sao đang phát triển ở nhánh khác. Khi tính năng hợp nhất: thêm ảnh chụp, ghi đúng tên tùy chọn và vị trí của nó, rồi bỏ hộp «Đang phát triển».
