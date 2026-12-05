# Học theo SGK: mô hình trực quan (2026-12-05)

Phần «Thử thách SGK» trong USACodex trước đây chỉ có trò chơi chấm điểm cho Bài 4 và Bài 5. Bản này thêm, cho mỗi bài, các
**mô hình trực quan** để giáo viên giảng và học sinh tự khám phá, và thêm **Bài 6** (nhật thực, nguyệt thực, thủy triều).

## Căn cứ chương trình

Chuyên đề học tập Vật lí 10 (Kết nối tri thức), chuyên đề 1 «Trái Đất và bầu trời», thuộc Chương trình GDPT 2018:

| Bài | Yêu cầu cần đạt (tóm tắt) | Mô hình |
|---|---|---|
| 4 · Xác định phương hướng | Nhận ra chòm Gấu Lớn, Gấu Bé, Thiên Hậu; tìm sao Bắc Cực và hướng Bắc | Bầu trời quay quanh sao Bắc Cực |
| 5 · Chuyển động nhìn thấy | Dùng mô hình giải thích chuyển động nhìn thấy của Mặt Trời, Mặt Trăng, Kim tinh, Thủy tinh; so sánh mô hình địa tâm và nhật tâm | Một ngày của Mặt Trời · Năm của Trái Đất · Một tháng của Mặt Trăng · Sao Hôm – Sao Mai · Hỏa tinh đi lùi |
| 6 · Nhật thực, nguyệt thực, thủy triều | Dùng hình ảnh, mô hình giải thích sơ lược và định tính các hiện tượng | Nhật thực và nguyệt thực · Thủy triều |

SGK nhấn mạnh «sử dụng mô hình, tài liệu đa phương tiện». Vì vậy mỗi mô hình đi kèm «Khám phá từng bước»: một câu hỏi
quan sát, bấm «Xem nhận xét» mới hiện kết luận (Quan sát → Nhận xét, đúng nhịp tiết học), và mỗi bước tự đặt mô hình về
đúng ngày, giờ, nơi quan sát cần thấy.

## Nguyên tắc

- **Số liệu thật khi có thể.** Vị trí Mặt Trời, hành tinh (phần tử quỹ đạo JPL) và Mặt Trăng (Meeus) dùng chung với
  «Bay vào vũ trụ»; `labs/model.ts` được kiểm thử với `astronomy-engine`: độ dài ngày ở Hà Nội, ly giác lớn nhất của Kim tinh
  15/8/2026, Hỏa tinh đi lùi đầu năm 2027, nguyệt thực toàn phần 3/3/2026, nhật thực hình khuyên 17/2/2026… Nhãn
  «Dữ liệu thật» hay «Mô hình đơn giản» (Mặt Trăng, thủy triều: mô hình cân bằng, phình nước được phóng đại) ghi rõ trên thẻ.
- **Một hiện tượng, nhiều góc nhìn cùng lúc.** Ví dụ bốn mùa: quỹ đạo nhìn từ trên + Trái Đất nhìn ngang + số liệu; Kim tinh:
  quỹ đạo trong hệ quy chiếu gắn với Trái Đất + bầu trời Hà Nội lúc chạng vạng + biểu đồ góc ly giác hai năm.
- **Kéo được.** Kéo trên hình hay biểu đồ để đổi ngày giờ; dải thời gian của nhật/nguyệt thực đánh dấu «mùa thực».
- **Lớp học trước.** «Trình chiếu» phóng mô hình toàn màn hình cho máy chiếu; không tự chạy khi người dùng chọn giảm chuyển
  động; chỉ vẽ khi có thay đổi và dừng hẳn khi mô hình khuất hoặc tab ẩn.

## Mượt trên máy yếu (2026-12-05)

Bản đầu giật trên máy của lớp học: mỗi khung hình tính lại cả nghìn phép lượng giác (gần nghìn sao, đường đi Mặt Trời,
730 vị trí Mặt Trăng cho «mùa thực»), tô từng ngôi sao một, ghi DOM 60 lần mỗi giây, trong khi hai khung nhìn 3D phía
sau hộp USACodex vẫn vẽ. Cách sửa, áp dụng cho mọi mô hình mới:

- **Hai khung nhìn 3D ngừng vẽ khi hộp USACodex mở** (`loop.suspend('codex', …)`, như «Bay vào vũ trụ», «Bầu trời xưa»).
- **Lớp tĩnh.** `kit.view(…, layers)`: phần không đổi theo thời gian (lưới, nhãn, vòng sao, biểu đồ cả năm…) vẽ một lần vào
  canvas phụ, mỗi khung hình chỉ chép lại (`layer('tên')` trong hàm vẽ). Lớp vẽ lại khi `key()` đổi (vĩ độ, công tắc,
  ngày…) hoặc khung đổi cỡ. Trong `key()` phải có mọi thứ lớp đọc.
- **Không tính lại thứ đã biết.** Bảng Mặt Trời nửa ngày một mốc (`sunOfDay`, `sunDecOfDay`, sai lệch dưới 0,001°);
  vị trí Mặt Trăng mỗi giờ được nhớ lại; mùa thực, giờ nước lớn, bầu trời chạng vạng chỉ tính khi đổi ngày.
- **Chiếu sao không lượng giác** (`labs/proj.ts`): cos/sin của α, δ tính sẵn, mỗi khung hình chỉ nhân cộng. Phép chiếu
  nổi giữ đường tròn nên vệt sao là một cung qua ba điểm, chân trời là một đường tròn (dùng để cắt vệt).
- **Gộp lệnh vẽ.** Sao cùng nhóm độ sáng tô bằng một lệnh (`dot`); đường Hỏa tinh đã đi là hai nét (thuận, lùi);
  không tạo `Path2D`, mảng nét đứt hay chuỗi màu mới mỗi khung hình (`litMoon`, `NO_DASH`, `alpha`/`mix` nhớ chuỗi).
- **Nhịp.** DOM (bảng số, thanh trượt, nhãn trợ năng) ghi tối đa ~12 lần/giây khi đang chạy; màn hình 120–240 Hz vẽ một
  trong 2–3 khung (60–80 khung/giây, đều nhịp); rớt khung liên tục thì canvas tự hạ độ phân giải 2 → 1,5 → 1
  (`?quality=fixed` tắt, như phần mô phỏng chính).

## Mã nguồn

- `src/games/labs/model.ts`: toán thuần, `labs.test.ts` kiểm thử.
- `src/games/labs/proj.ts`: phép chiếu nổi nhanh và đường tròn qua ba điểm (cũng kiểm thử trong `labs.test.ts`).
- `src/games/labs/core.ts`: bộ dụng cụ chung (khung canvas có lớp tĩnh, thanh trượt, nút chọn, bảng số, trình phát, các
  bước, nhịp vẽ).
- `src/games/labs/l*.ts`: tám mô hình; `index.ts`: danh mục và hình biểu tượng.
- Chữ: `labs` và `quiz.b6` trong `src/i18n/games.vi.json`; màu: các token `--sgk-*` trong `src/styles.css`.

## Nguồn tham khảo

- Chuyên đề học tập Vật lí 10, Kết nối tri thức (NXB Giáo dục Việt Nam), chuyên đề 1, Bài 4–6.
- Chương trình GDPT 2018 môn Vật lí (Thông tư 32/2018/TT-BGDĐT), chuyên đề 10.1 «Trái Đất và bầu trời».
