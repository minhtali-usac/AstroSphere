# Nhật ký dự án AstroSphere

> **Dành cho AI agent (Claude, Codex, Cursor, Copilot…) và người mới vào dự án.**
> Đọc tệp này trước để biết dự án đã làm gì, vì sao làm thế và những bẫy đã gặp, khỏi phải lục lại git hay các phiên chat cũ.
> - Quy tắc bắt buộc khi sửa mã: `AGENTS.md`. Tệp này không thay cho nó.
> - Lỗi còn mở: `TODO.md`.
> - Muốn xem chi tiết một mục: `git show <hash>`.
>
> Cập nhật lần cuối: 24/12/2026 · nhánh `claude/vn-sky-story-8e6fd7` (chưa gộp vào `main`) · khoảng 320 commit.
> **Quy ước:** khi xong một việc, thêm một mục vào đầu phần «Nhật ký thay đổi» theo đúng mẫu: ngày, hash, việc đã làm, tệp chính, quyết định, bẫy.

---

## 1. Bức tranh tổng thể

AstroSphere là ứng dụng web tĩnh mô phỏng thiên cầu và các hệ toạ độ thiên văn, do CLB Thiên văn USAC (ĐH KHTN – ĐHQG TP.HCM) làm. Ứng dụng dùng Vite 8, TypeScript và Three.js 0.186, không có framework giao diện và không gọi mạng lúc chạy. Có hai ngôn ngữ (vi/en) và chạy ngoại tuyến được (PWA). Mỗi lần push lên `main`, ứng dụng tự deploy lên GitHub Pages tại `astrosphere.clbtvusac.com`.

| Phần | Thư mục / tệp chính | Gói |
|---|---|---|
| Lõi toán (thuần, có kiểm thử với astronomy-engine) | `src/astro/` | entry (trừ `nutation.ts`) |
| Hai khung nhìn 3D: Thiên cầu và Giản đồ chân trời | `src/scene/`, `scene/boot.ts` | lười |
| Trạng thái duy nhất | `src/state.ts` (Store + Actions, bất biến) | entry |
| Chế độ Cơ bản / Đầy đủ | `src/ui/mode.ts`, `ui/simpleControls.ts`, `ui/focusLayout.ts` | entry |
| Usui-chan (linh vật hướng dẫn) | `src/guide/` | entry |
| USACodex (bách khoa thu thập) | `src/codex/`, `i18n/codex.*.json` | lười |
| Thử thách SGK, mô hình Bài 4–6 | `src/games/`, `games/labs/` | lười, chỉ có ở giao diện tiếng Việt |
| «Bay vào vũ trụ» | `src/scene/flight/` | lười |
| «Bầu trời xưa» (6001 TCN – 3000) | `src/history/`, `scene/history/` | lười, ≈ 45 kB |
| «Chuyện trời Việt» (12 chặng) | `src/story/`, `scene/story/` | lười, ≤ 90 kB |
| «Trời thật» (đồng hồ thật) | `src/skyClock.ts` (entry), `skyRuntime.ts`, `ui/skyPanel.ts` | phần lớn lười |
| Hình vẽ chòm sao | `scene/constellationArt.ts` | lười |
| Trang tĩnh cho SEO | `src/seo/`, plugin `seoPages` trong `vite.config.ts` | lúc build |

**Ràng buộc quan trọng nhất hiện nay:** chunk entry đang ở **89,9 / 90 kB gzip**. Mọi chuỗi và mã mới phải nằm trong một chunk lười. Kiểm bằng `node docs/redesign/uat/bundle-size.mjs`.

---

## 2. Quyết định của chủ dự án và câu lạc bộ (đừng đảo ngược)

| Ngày | Quyết định | Lý do / ghi chú |
|---|---|---|
| 04/10 | Gỡ «câu chuyện dẫn dắt» cũ cùng màn hero (`3227a26`, `bd7e2f9`) | Chủ dự án quyết; sau đó kể chuyện bằng chính bố cục giao diện |
| 05/10 | Người mới vào lần đầu gặp chế độ Cơ bản | Thiết kế lại lần 2 |
| 05/10 | Ở chế độ Đầy đủ, thanh số liệu và bảng điều khiển mặc định đóng | Lựa chọn bố cục tập trung; TODO review-4 #2 vẫn chờ xem có mở lần đầu không |
| 05/10 | Vòng focus màu cam, không dùng vàng | Màu vàng là xích đạo trời trong cảnh |
| 26/11 | Thử thách SGK ẩn ở giao diện tiếng Anh | Theo SGK Việt Nam |
| 22/12 | Bỏ nhãn mức tin cậy A/B/C/D khỏi «Chuyện trời Việt» (`93b3451`) | Lời kể nói rõ bằng chữ chỗ nào là giả thuyết, chỗ nào là truyền thuyết |
| 22/12 | Đường dẫn chặng chỉ có tiếng Việt (`2ed7745`) | Bỏ `/en/vietnamese-sky-stories/`. Tên đường dẫn trong `story/paths.ts` đã cố định, không đổi |
| 22/12 | Gỡ Usui-chan khỏi «Chuyện trời Việt», dùng người dẫn chuyện trung tính | Giọng kể kiểu lịch sử, không dùng «mình» |
| 22/12 | Giọng đọc VieNeu-TTS «Đức Trí», tempo ×1,22 | CLB chọn; giao diện ghi rõ là giọng máy |
| 23/12 | Kiểu tranh vẽ tay bật cho cả 12 chặng (`da20a98`) | CLB duyệt bản thử ở cánh đồng |
| 23/12 | Lớp giảng giải mặc định bật, chỉ thêm mà không sửa lời kể | Lời kể do CLB biên tập; giữ nguyên từng chữ |
| — | Video giới thiệu chỉ lưu trên máy, không đưa vào kho mã | |

---

## 3. Bẫy đã gặp (đọc trước khi sửa)

1. **Đừng dùng top-level await trong `src/`.** Bundler sẽ tách entry thành nhiều mảnh nhỏ và vượt ngân sách dung lượng.
2. **Phải đăng ký service worker cả khi sự kiện `load` đã qua** (`9f0c9cc`). `main.ts` được import muộn sau `boot.ts`, nên trước đây SW không bao giờ được đăng ký và ứng dụng không chạy ngoại tuyến.
3. **Đừng bao giờ để hai lần `requestAnimationFrame` cùng chờ** (`b5a0a0d`). Lab SGK từng tự nhân đôi vòng lặp mỗi khung, lên tới 65.000 lần rAF mỗi giây và treo trang. Chỉ gọi qua `schedule()` của kit.
4. **Đừng làm tròn ngày theo mỗi khung** (`afd64b6`). `Math.round(day)` làm hình nhảy cóc trông như giật, dù vẫn đủ 60 fps. Hãy nội suy giữa hai ngày.
5. **Độ đậm chữ trên 700 sẽ chọn Arial Black trên Windows** (`f5efec6`), mà font này thiếu chữ tiếng Việt. Chỉ dùng đến 700.
6. **Lượt hậu kỳ của «Chuyện trời Việt» dùng half-float**, nên NaN hoặc alpha > 1 trong shader sẽ hiện ra thành lỗi (`3128dad`, `eaaeb1d`). Kẹp giá trị ngay tại nguồn. Vật liệu có sẵn của three.js phải bọc trong `srgbOut()`.
7. **Khối lá hình cầu cho tre và cau trông như cây cắt tỉa** khi tô mảng có nét mực, nên đã bỏ (`da20a98`).
8. **Thanh trên ở 375 px:** tám nút cần khoảng 396 px nên trước đây bị cuộn ngang. Nay ≤ 480 px xếp hai hàng (`6965906`).
9. **Bảng tên sao tra theo HIP nặng 10,7 kB**, hai mảng song song chỉ 6,6 kB (`4d9ae1c`). Phần dư này chính là chỗ đã dùng cho «Trời thật».
10. **Phải chuyển dòng LF cho `AGENTS.md`** (`febc523`): Windows từng đổi nó sang CRLF.
11. **Lấy dữ liệu bằng `npm run fetch-sky`** từng chỉ được chạy với fetch giả lập, vì lúc đó không có mạng (`2315d60`).
12. **Giá trị tính ra lệch với nguồn sử liệu thì báo lại**, không được chỉnh mã hay nới dung sai cho khớp (quy tắc ở `ephem.test.ts`).
13. **Đừng sửa tay các tệp sinh ra:** `src/data/generated/`, `src/data/fetched/`, atlas tranh chòm sao, `milkyway.webp`, `stars.bin`, `voice/*.mp3`, `storyVoice.json`, `dist/sw.js`.
14. **Sửa `story.vi.json` thì phải thu lại giọng** (`scripts/build-story-voice.py`). Nếu không, `voice.test.ts` sẽ fail.
15. **Ghi nguồn:** các trang dẫn theo anh Phạm Vũ Lộc thuộc Chương 1 của sách «Lược sử khoa học và kĩ thuật Việt Nam tiền hiện đại» (ba đồng tác giả), không phải sách riêng của anh (`ec477aa`).

---

## 4. Việc đang chờ

- CLB duyệt ba tài liệu: `docs/chuyen-troi-viet-loi-ke.docx`, `docs/chuyen-troi-viet-giang-giai.docx`, `docs/chuyen-troi-viet-mach-truyen.md` (commit `1a11f72`).
- Gộp nhánh `claude/vn-sky-story-8e6fd7` vào `main` (gộp xong sẽ deploy).
- `TODO.md` còn 10 mục mở:
  - Tooltip và vòng chọn vẽ xuyên Trái Đất.
  - Vòng chân trời bị đĩa đất che.
  - Mục K3 (ngoại tuyến) đã có SW, cần kiểm lại rồi đóng.
  - Chưa thử với người mới.
  - Dấu «ể» chưa kiểm trên máy thật.
  - Chú giải trạng thái cần hover nên điện thoại không xem được.
  - Đầy đủ mặc định ẩn bảng điều khiển: chờ chủ dự án quyết.
  - Các mục nhỏ của review-4 (#6, #7, #8, #9, #12, #13).
  - Trước đây có commit đặt tên một chữ cái.
- `docs/realtime-core.md` có lộ trình «Trời thật»: các bước còn lại xem mục «Đã làm» trong tệp đó.

---

## 5. Nhật ký thay đổi (mới nhất ở trên)

### 25/12/2026
- **docs:** «Chuyện trời Việt» được giữ toàn bộ bản quyền (quyết định của CLB): mã nguồn công khai chỉ để xem; cấm sao chép, sửa đổi và dùng ngoài AstroSphere. Tệp mới `LICENSE-STORY.md` liệt kê các tệp thuộc phạm vi này. `LICENSE` (MIT) có thêm đoạn ghi phạm vi, loại trừ tính năng này. `LICENSE-CONTENT.md`, `README.md`, `README.en.md` có thêm huy hiệu và dòng trong bảng giấy phép. README có thêm tính năng «Chuyện trời Việt» và «Trời thật». `THIRD-PARTY-NOTICES.md` có thêm ảnh NASA và Wikimedia. **Đừng** đưa mã hay chữ của «Chuyện trời Việt» sang dự án khác, và đừng nới phạm vi này.

### 25/12/2026
- Thêm ảnh tư liệu cho tám nhịp của «Chuyện trời Việt», theo yêu cầu của chủ dự án (dùng chung với 12 video chặng lưu trên máy): ruộng cấy (tuarua 5), Huình-Tịnh Paulus Của (cay 1), cụ Đặng Xuân Bảng (cay 5), trang đầu Truyện Kiều (cay 8), mộc bản Đại Nam nhất thống chí (muong 5), Đại Việt sử ký toàn thư (nam1188 2, nam1448 4), lịch Hiệp Kỷ 1944 (nam1817 6, docuc 5), bút phê vua Minh Mạng (docuc 0). Tất cả từ Wikimedia Commons, phạm vi công cộng hoặc CC BY-SA 3.0 (ruộng cấy), ghi nguồn trên thẻ ảnh. Không dùng chân dung vẽ phỏng đoán (Tự Đức, Nguyễn Du, Hán Minh Đế…): nhân vật không có ảnh thật thì dùng tư liệu gắn với họ. Wikimedia trả 429 khi tải nhiều ảnh gốc liền nhau: tải bản thu nhỏ theo kích cỡ chuẩn (500, 960, 1280, 1920 px).
- Chặng 3 «Đêm trăng tròn gặp Sao Đoi»: nhịp đầu hiện ảnh thật bộ thẻ tre Khách Đoi (Daderot, Wikimedia Commons, CC0; hiện vật Bảo tàng Dân tộc học Việt Nam), theo góp ý của chủ dự án. Một nhịp có thể giữ ảnh hiện vật bằng trường `photo` của `Beat`. Ảnh trong sách của nhóm anh Phạm Vũ Lộc (Báo Công Thương) có bản quyền nên không dùng.

### 24/12/2026
- `1a11f72` **docs:** xuất bản lời kể (docx), lớp giảng giải (docx) và mạch truyện (md) của «Chuyện trời Việt» để CLB duyệt.

### 23/12/2026: «Trời thật» và «Chuyện trời Việt» kiểu tranh
- `1ee8f84` **ui:** thẻ chặng 10 kể trung tính, bỏ lối «bước tiến quan trọng». Lịch Hiệp Kỷ được dùng từ năm 1813, tức là trước lời tâu năm 1815, nên bỏ chữ «sau đó».
- `5e8d28d` **ui:** lớp giảng giải (`src/story/guide.ts`, `i18n/storyGuide.*.json`, chunk lười riêng):
  - bốn hồi (`ACT_OF`);
  - «Trước khi lên đường» (5 trang), thẻ chuyển hồi, thẻ bối cảnh đầu chặng;
  - «Điều đọng lại» với hai câu hỏi tự kiểm tra, bốn trang kết;
  - 46 thuật ngữ được gạch chân lúc hiển thị (không ghi dấu vào `story.*.json`);
  - công tắc «Giảng giải» / «Nghe kể» (`plain` trong `astrosphere.story.v1`);
  - chặng 11 ghi «1828 hay 1837».
  - Dung lượng chặng sau thay đổi: 67,1 + 22,1 kB.
- `753a9d4` **scene:** `Kit.sway` lưu độ bay 0..1 của vải vào ba bit cao của byte chất liệu, và vertex shader cho vải bay theo gió. Áo người làm đồng dài quá hông, có vạt xoè và dải thắt lưng; tóc có búi và lọn; bàn tay to hơn.
- `da20a98` **scene:** kiểu tranh vẽ tay cho cả 12 chặng (`SetSpec.plain` để tắt cho từng bối cảnh). Lá cau to bản hơn; đã bỏ khối lá hình cầu (xem bẫy 7).
- `1644bcf` **scene:** đầu nhân vật ×1,1, mắt có đốm sáng, lông mày đậm hơn.
- `a38216e` **scene:** thử kiểu tranh ở cánh đồng:
  - `propShader`: `uPaint` tô sáng tối thành mảng, bờ mảng như vệt cọ (nhiễu theo toạ độ thế giới), phần tối ngả lạnh, phần sáng ngả ấm;
  - `post.ts`: nét mực lấy từ ảnh chiều sâu, nhạt dần tới 45 m, cộng thớ giấy;
  - `cloudMaterial`: dải mây dưới khoảng 8°, vẽ sau sao.
- `eaaeb1d` **scene:** ánh sáng nhân vật như đèn phim: wrap lighting, da tán xạ ấm, vải có ánh mịn, viền sáng ngược từ trăng và đèn.
- `3128dad` **scene:** hậu kỳ điện ảnh (`post.ts`):
  - render target half-float với MSAA 4×, bloom 5 tầng không ngưỡng, vai sáng mềm từ 0,72, lệch màu ở mép, vignette, hạt phim;
  - sao có lõi Gauss và quầng, bỏ tia chữ thập;
  - Ngân Hà có sắc theo kinh độ thiên hà và sợi bụi tối.
- `6965906` **ui:** thanh trên Đầy đủ xếp hai hàng ở ≤ 480 px (xem bẫy 8).
- `c8573e0` **docs:** `docs/realtime-core.md`: đo sai số của lõi cũ, so với Stellarium, thiết kế hai đồng hồ, lộ trình.
- `5071af2` **ui:** chế độ «Trời thật»:
  - trạng thái mới: `clock`, `time`, `timeScale`, `live`, `tz`; Actions `setClock`, `setTime`, `tickTime`, `setTimeScale`, `setTz`, `setNow`, `resyncClock`;
  - cảnh: `rot` mang ma trận của ngày, nhóm `dateFrame`, khúc xạ sao trong vertex shader;
  - Mặt Trăng có pha và năm hành tinh;
  - bảng điều khiển là chunk lười `ui/skyPanel.ts`; `addStrings` nay ghép chuỗi theo từng nhánh.
- `a5c12f1` **astro:** chương động và GAST tách sang `nutation.ts`, cố ý không export qua `astro/index.ts` để khỏi vào entry.
- `e17c5e4` **astro:** `precession.ts` (IAU 2006, tách khỏi `history.ts`); `apparent.ts` (khúc xạ Sæmundsson, khối khí Rozenberg, độ tắt dần). `riseSet` nhận thêm `h0`. Sai số so với astronomy-engine: sao < 0,5′, GAST < 0,05 s, Mặt Trời < 1,5′, giờ mọc < 1 phút.
- `4d9ae1c` **data:** tên sao thành hai mảng song song `name[]` và `desig[]` (xem bẫy 9).

### 22/12/2026: «Chuyện trời Việt»: giọng kể, đường dẫn, ảnh thật
- `2ed7745` bỏ đường dẫn tiếng Anh. `d50e25b` mỗi chặng có đường dẫn riêng `/chuyen-troi-viet/<chặng>/` (`story/paths.ts`, `story/address.ts`); `src/seo/story.ts` sinh một `index.html` cho mỗi địa chỉ lúc build.
- `fe18f08` giọng kể VieNeu-TTS: mỗi nhịp một tệp mp3, phụ đề chạy theo `storyVoice.json`. Các tệp mp3 không được precache.
- `b2a70f4` lời kể mới do CLB biên tập (167 đoạn). Câu dài được ngắt thành nhiều phụ đề. Mỗi lần chỉ tải tệp của ngôn ngữ đang dùng.
- `9f0c9cc` sửa lỗi SW không được đăng ký (bẫy 2).
- `46067fb` sửa các lỗi tìm được khi rà soát:
  - màn hình < 390 px làm nút «Tiếp» tràn ra ngoài;
  - «Tự khám phá» không giữ đúng giờ khi trời đang xoay;
  - đĩa Mặt Trời bị lẹm trên điện thoại khi có ảnh bên phải;
  - bản tiếng Anh dùng thống nhất tên Jiaozhou, Rinan…
- `ec477aa` ghi đúng tên sách và nhóm tác giả (bẫy 15).
- `4b9a5a6` vết sao và bầu trời xoay (`trailFrom`, `spin`) ở chặng 5 và 11. Lời kể đợi trời xoay xong mới sang nhịp.
- `919a316` đồ hình Thần Nông và Sao Vịt (`scene/story/skyArt.ts`) gắn vào bầu trời J2000: bốn sao Phòng chạy dọc lưng, ba sao Tâm nằm trên cày, các sao Vĩ trên con vịt. Không xoay hình cho vừa cảnh; muốn đổi thì chọn ngày và giờ khác.
- `333b875` ảnh Tua Rua và Chữ Thập xoay theo trời, đặt trong khung tròn (`PHOTO_SKY`, giá trị `north` đo bằng cách khớp sao với danh mục).
- `47373ec` ảnh ISS của Canopus và Chữ Thập Phương Nam (Donald Pettit).
- `93b3451` bỏ nhãn A/B/C/D.
- `be54d4b`, `0023d06`, `e681261` dựng cảnh khi trình duyệt rảnh (`warm()`, `stage.prepare`), các bối cảnh là generator, Ngân Hà và sao mờ dựng từ d3-celestial (`scripts/build-story-sky.py`). `sets.test.ts` bắn tia tới từng sao mà màn `find` yêu cầu để chắc cảnh không che sao.
- `d8b34fd` đạo cụ dựng bằng mảng có chỉ số, pháp tuyến và màu gói thành số nguyên.
- `4f75927` người dẫn chuyện, ảnh NASA hiện khi phóng gần (FOV ≤ 36°), bầu trời chiếm phần lớn khung hình.
- `8d62079` bỏ Usui-chan khỏi cảnh, Mặt Trăng dùng ảnh LRO, dùng lại hình học.
- `f5efec6` bỏ độ đậm 800 (bẫy 5).

### 20–21/12/2026: «Chuyện trời Việt» ra đời
- `1701be3` dựng lại như phim: bối cảnh 3D, cảnh mở (người ở tiền cảnh rồi máy quay ngẩng lên trời), phụ đề, âm thanh nền Web Audio (`story/sound.ts`, không dùng tệp âm thanh).
- `fe346d4` hành trình 12 chặng: `story/stops.ts` là kịch bản; mỗi nhịp gộp một phần `Scene`; các màn `find`, `choice`, `dial`, `switch`, `syzygy`. `88aba0a` UAT `docs/redesign/uat/story.mjs` chơi hết mọi nhịp.
- `b0daa82` tách phần dựng vòm dùng chung với «Bầu trời xưa» (`scene/history/parts.ts`).

### 17/12/2026
- `36d44b8` lớp «Hình vẽ chòm sao»: 85 tranh của Johan Meuris (Free Art License 1.3), atlas 2048 px, ma trận 3×3 từ ba sao neo, một mesh cho mỗi khung nhìn, chỉ vẽ mặt hướng về camera.
- `5307302`, `e774165` sổ tay hướng dẫn PDF 67 trang (`docs/huong-dan/build.mjs`, chụp bằng Playwright).

### 07/12/2026: SEO và sửa lab SGK
- `4869eb0` link «Sổ tay»: thanh trên từ 901 px, header USACodex ở mọi độ rộng.
- `afd64b6`, `b5a0a0d` sửa lab SGK giật và treo (bẫy 3, 4). UAT `sgk-labs.mjs` fail nếu > 300 lần rAF mỗi giây.
- `acc1f5b` trang tĩnh kiểu sổ tay có ảnh chụp (`npm run shots`, `scripts/capture-shots.mjs`). `?codex=` chấp nhận id có chữ số (m31…).
- `24f709d` trang tĩnh `/codex/`, `/en/codex/`, `/sgk/`; sitemap sinh lúc build (99 trang); SW chỉ phục vụ bản cache cho URL của ứng dụng.
- `1c8a13d` đổi tiêu đề trang (từ khoá mọi người tìm: «mô phỏng thiên cầu»). `3623769` JSON-LD và `#site-intro`. `d011d2e` robots, canonical.

### 05/12/2026
- `b209a4e` tối ưu lab SGK: lớp tĩnh, ghi DOM ~12 Hz, bảng Mặt Trời, `labs/proj.ts`, tạm dừng khung nhìn 3D khi USACodex mở.
- `a9a8ee8` «Học theo SGK»: 8 mô hình canvas (`games/labs/`), thêm Bài 6 (nhật thực, nguyệt thực, thuỷ triều) kèm quiz.

### 26/11/2026
- `0041aa0` giao diện tiếng Anh: `i18n/locale.ts`; `boot.ts` chỉ tải một từ điển; tên chòm sao theo IAU; chuỗi Help/About chuyển sang chunk dialogs. `c98e668` cập nhật docs.
- `23d9bf3` trang ủng hộ (`DONATE.md`, `docs/donate/`). `193cad7` logo STELLAR. `8f7568c` sửa nhãn sao «Bầu trời xưa».

### 16–18/11/2026: «Bầu trời xưa»
- `922e8ae` lõi toán `astro/history.ts`: lịch Julius/Gregory, ΔT Espenak–Meeus, tuế sai IAU 2006, chuyển động riêng.
- `2315d60` `fetch-sky` ghi `hip-motion.json`; `data/motion.ts` có bảng `CURATED` khoảng 65 sao làm dự phòng.
- `05c91c8` hộp thoại «Bầu trời xưa»: bản đồ 2D, các mốc có sẵn (Khufu, Cổ Loa, 1054…). Từ đây astronomy-engine thành dependency, chỉ nằm trong chunk lười.
- `ac84808`, `944e07c`, `454af8c`, `6832134`, `40e7a56`, `7aab86c`: vòm 3D, Usui-chan góc nhìn thứ nhất, tab điều khiển, tự xoay khi mở, thẻ chào.
- `4deba47` README vi/en, giấy phép (mã MIT; nội dung CC BY-NC-SA 4.0; tên, logo USAC và Usui-chan giữ bản quyền), `THIRD-PARTY-NOTICES.md`.

### 19/10/2026
- `2b4f6af` «Bay vào vũ trụ»: bay tự do giữa các thiên thể thật, floating origin, log depth.

### 04–06/10/2026: dựng nền và hai vòng thiết kế lại
- **Hiệu năng:** `906399a`, `ac0ae22`, `22784f7`, `5fcc197`, `001eda6`, `5c51d6f`:
  - không vẽ khung nhìn bị ẩn hoặc nằm ngoài màn hình; dừng vòng lặp khi tab ẩn;
  - fat line cập nhật tại chỗ;
  - chất lượng thích ứng;
  - three.js nằm trong chunk riêng.
- **Thương hiệu:** `5db5362` dùng token cam USAC; `9eff9da` cam chỉ dành cho thứ bấm được.
- **Liên kết số với hình:** `1c8c585`…`b5caf80`: hover vào một con số làm sáng hình tương ứng, và ngược lại.
- **Tên:** `06a75f5`, `9f7f803` dùng tên sao quốc tế và tên chòm sao Latin của IAU.
- **Trình chiếu** (phím F) `50988cb`; **Ôn tập** (đổi tên từ Học tập) `f3f96e3`.
- **Thiết kế lại lần 1** (`docs/redesign/`): ba vòng duyệt cùng các vòng sửa; giản đồ chân trời là vùng chính; dòng tiêu đề «φ = độ cao thiên cực».
- **Thiết kế lại lần 2** (`docs/redesign-2/`):
  - chế độ Cơ bản `ae4ba07`;
  - USACodex `1432e84`, `26ed361` (lối chơi khám phá, mở khoá mục);
  - Usui-chan `d83aa42` (lời chào một lần, chế độ giải thích);
  - bố cục tập trung `445f645`;
  - hộp thoại xác nhận «Đặt lại» `ad5a0ff`;
  - sàn cỡ chữ 13 px `d244f8b`;
  - bốn vòng sửa theo review-1 đến review-4.
