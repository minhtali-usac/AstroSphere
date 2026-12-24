# «Chuyện trời Việt»: làm liền mạch và giảng giải trọn câu chuyện văn hoá

Bản nháp để câu lạc bộ duyệt. Chưa sửa gì trong mã.

Nguồn của bản này:
- phân tích của Claude;
- ba lượt phân tích của Antigravity: Gemini Hydrogen, Neon và Helium, đều ở mức XHigh, chạy qua `agy` ở chế độ chỉ đọc;
- báo cáo «Bầu trời của người Việt xưa» (tháng 12/2026).

Mọi ý lấy từ Antigravity đã được kiểm lại với báo cáo và mã. Những chỗ đã sửa hoặc bỏ được ghi ở mục 15.

## 0. Mục tiêu

Một người chưa từng tìm hiểu văn hoá Việt Nam (học sinh nước ngoài, hay người Việt chưa học sử) xem xong phải kể lại được câu chuyện:
- người trên đất Việt đã đọc bầu trời theo những cách nào;
- vì sao họ cần đọc trời;
- những cách đọc ấy còn để lại gì trong đời sống hôm nay.

«Chuyện trời Việt» vì thế phải dùng được để **kể**, để **giảng dạy** và để **chia sẻ**.

Hiện lời kể đã hay, nhưng ngầm cho rằng người xem đã biết sẵn rất nhiều thứ: Thăng Long là đâu, Bắc thuộc là gì, tháng nhuận, can chi, giờ Mão, Khâm Thiên Giám. Có ba việc phải làm:
1. nối mười hai chặng thành một câu chuyện (mục 2 đến 3);
2. giảng giải những gì người ngoài không biết (mục 4 đến 11);
3. không làm nặng mạch kể cho người đã biết (mục 1).

## 1. Nguyên tắc: giữ nguyên lời kể, giải thích theo ba tầng

### 1.1. Không sửa lời kể cũ

Bản đề xuất trước có sửa câu nối ở nhịp cuối của sáu chặng và thu lại khoảng tám file giọng. Cả ba lượt phân tích đều chỉ ra rằng làm vậy là không cần. Ba lý do:
- lời kể đã được câu lạc bộ biên tập, nên chỉ thêm vào, không viết lại;
- `src/story/voice.test.ts` băm chính chữ của nhịp (lời kể, trích dẫn, câu hỏi, câu trả lời) để khớp với file giọng, nên sửa một chữ là phải thu lại;
- `stops.test.ts` kiểm rằng phụ đề cắt ra ghép lại đúng nguyên văn.

Mọi phần mới (câu nối hồi, thẻ bối cảnh, giải thích, mở đầu, kết) nằm trong **một tệp chữ riêng, tải lười**: `storyGuide.vi.json` và `storyGuide.en.json`.

### 1.2. Ba tầng

| Tầng | Nằm ở đâu | Chứa gì | Ảnh hưởng tới nhịp kể |
|---|---|---|---|
| 1. Lời kể | `story.*.json`, có giọng đọc | câu chuyện, cảm xúc, câu hỏi gợi tò mò (giữ nguyên) | không đổi |
| 2. Giảng giải theo ngữ cảnh | `storyGuide.*.json`, không đọc thành tiếng | trang «Trước khi lên đường»; thẻ chuyển hồi; thẻ bối cảnh đầu chặng; thuật ngữ bấm được trong phụ đề; nút «Xem giải thích» ở nhịp khó; «Điều đọng lại» và câu hỏi tự kiểm tra cuối chặng; phần kết | người cần thì mở, người đã biết lướt qua |
| 3. Sổ tay văn hoá | phần tải lười riêng, mở trong giao diện USACodex | định nghĩa đầy đủ, nguyên văn chữ Hán kèm phiên âm và dịch, các cách hiểu khác nhau, liên kết tới hình giảng giải | dành cho người dạy, người muốn đào sâu, trang tĩnh để tra cứu |

### 1.3. Hai chế độ

Một công tắc ở thanh trên và ở trang «Trước khi lên đường»; lựa chọn được ghi nhớ trong `astrosphere.story.v1`.

- **«Giảng giải»** (đề xuất bật sẵn ở lần đầu, vì mục tiêu là giảng dạy):
  - tự hiện thẻ bối cảnh đầu chặng và thẻ chuyển hồi;
  - tự mở hình giảng giải ở các nhịp then chốt;
  - cuối chặng có «Điều đọng lại» và hai câu hỏi tự kiểm tra.
- **«Nghe kể»:**
  - giao diện điện ảnh như hiện nay;
  - thuật ngữ vẫn gạch chân nhưng chỉ ở lần xuất hiện đầu tiên trong chặng, tối đa hai đến ba từ mỗi dòng phụ đề;
  - hình giảng giải thu thành một nút nhỏ.

### 1.4. Cách làm kỹ thuật (đã kiểm với mã)

- **Thuật ngữ bấm được:**
  - Một bảng `src/story/terms.ts` (ví dụ `{ match: 'Khâm Thiên Giám', id: 'kham-thien-giam' }`) được dò lúc hiển thị phụ đề, rồi bọc chữ khớp bằng một nút.
  - Không chèn ký hiệu nào vào `story.vi.json`, nên giọng đọc và kiểm thử không đổi.
  - Bấm vào thì lời kể tạm dừng và hiện một thẻ nhỏ hai câu ngay trong hộp thoại của chuyện. Không mở hộp thoại USACodex chồng lên.
- **Sổ tay văn hoá không đưa thẳng vào `codex.vi.json`:**
  - `codex.test.ts` giới hạn USACodex ở 35 đến 45 mục, hiện đã có 44.
  - Mỗi mục USACodex cần một hành động «Xem trong mô phỏng» trên thiên cầu chính, mà mục văn hoá thì không có.
  - Đề xuất: một kệ «Sổ tay văn hoá» riêng, dùng chung khung giao diện USACodex, nút «Xem trong Chuyện trời Việt» thay cho «Xem trong mô phỏng», tiến độ khám phá tính riêng. Có trang tĩnh `/codex/van-hoa/<slug>/` như các mục khác.
- **Dung lượng:**
  - Mức 90 kB gzip của chặng hiện đã dùng 88,3 kB (66,2 kB mã, 22,1 kB lời kể). AGENTS.md còn ghi số cũ (64 + 22), phải cập nhật.
  - Vì phần giảng giải là tệp tải lười riêng, mức này không tăng.
  - Mã điều khiển thẻ và thuật ngữ thì nằm trong chunk của chặng, nên vẫn cần chừa chỗ: tách phần dựng cảnh 3D thành chunk riêng, hoặc nâng mức (sửa AGENTS.md và `bundle-size.mjs`).

## 2. Vì sao người xem thấy rời rạc

1. **Câu hỏi xuyên suốt đến quá muộn.** Câu «hôm nay là ngày nào, và ta đang ở đâu?» chỉ xuất hiện ở nhịp cuối chặng 12.
2. **Bản đồ phẳng.** Mười hai chấm đều nhau: bốn chặng đầu ghi «Chuyện truyền đời», tám chặng sau chỉ là con số năm.
3. **Năm bước nhảy thế kỷ được nối bằng hình ảnh, không bằng nguyên nhân:**
   - 4 → 5: từ lịch mùa vụ sang vua Hán hỏi chuyện bóng nắng;
   - 6 → 7: 464 năm, từ Giao Châu thời Bắc thuộc sang Thăng Long nhà Lý;
   - 8 → 9: 172 năm, sang Đàng Trong và giáo sĩ phương Tây;
   - 9 → 10: gần 200 năm, mất mối nối giữa sai số của phép lịch cũ (1620) và phép tính mới (1813 đến 1817);
   - 10 → 11: câu «kinh thành Huế nằm ở đâu» nghe như một chủ đề mới, không gợi lại chặng 5 và 6.
4. **Nhịp cuối của ba chặng phải làm hai việc ngược nhau:** vừa rào đón tư liệu (Mường, ba dân tộc, Borri), vừa mở sang chặng sau.
5. **Không có điểm đúc kết.** Hết chặng 12 là quay về bản đồ.
6. **Người ngoài thiếu kiến thức nền** (mục 6 và 9).

## 3. Sợi chỉ đỏ và bốn hồi

Câu hỏi kép, đặt ngay ở «Trước khi lên đường», nhắc lại ở đầu mỗi hồi, khép lại ở phần kết:

> **Hôm nay là ngày nào, và ta đang ở đâu dưới bầu trời này?**

Câu hỏi ngầm đi kèm: **ai là người trả lời?** Lần lượt là người cày ruộng, thầy mo, ngư dân, rồi các quan làm lịch của triều đình.

Ba điều phải giữ:
- **Ba lớp bầu trời** (báo cáo 11.3.1, nguyên tắc 3): dân gian, quan phương, các tộc người khác. Ghi chép của giáo sĩ phương Tây không phải lớp trời thứ tư mà là một **lớp tư liệu**: người ngoài kể về Việt Nam.
- **Các lớp cùng tồn tại**, lớp sau không thay lớp trước. Khi Huế in lịch Hiệp Kỷ, nông dân vẫn trông Tua Rua và ngư dân vẫn nhìn Sao Cá Liệt.
- **Không kể thành chuyện «tiến bộ» hay «phát minh»** (nguyên tắc 5). Chỉ kể những đóng góp có chứng cứ: lịch tự tính, đo kinh vĩ độ, các dự báo giao thực.

| Hồi | Chặng | Câu hỏi của hồi | Lớp |
|---|---|---|---|
| I. Cuốn lịch trên nền trời | 1 đến 4 | Bây giờ là mùa nào, tháng nào? | dân gian (1, 2); các tộc người (3, 4) |
| II. Vùng đất phía Nam Mặt Trời | 5, 6 | Mảnh đất này nằm ở đâu dưới gầm trời? | sử sách; cuối chặng 6 là dân gian (ngư dân) |
| III. Những người tự tính lịch | 7 đến 10 | Hôm nay là ngày nào, và có đoán trước được trời không? | sử sách; chặng 9 là ghi chép giáo sĩ |
| IV. Kinh tuyến Huế | 11, 12 | Hai câu hỏi nhập làm một | sử sách triều Nguyễn |

Nhãn lớp vẫn hiện theo **từng nhịp** như trong `stops.ts` (chặng 2 có nhịp quan phương, chặng 6 có nhịp dân gian). Hồi không làm phẳng lớp.

Trên bản đồ hành trình, 12 chấm gom thành bốn cụm, mỗi cụm có tên hồi và câu hỏi của hồi. Viền chấm theo lớp, có chú giải. Chặng 11 ghi «1828 hay 1837».

## 4. «Trước khi lên đường» (năm màn, bỏ qua được)

Mỗi màn có nút «Bỏ qua, vào thẳng chặng 1». Chữ ngắn, không đọc thành tiếng. Nếu sau này muốn thu giọng thì thu thành file mới, không đụng file cũ.

**Màn 1. Dải đất phía Nam chí tuyến**
- Lời: «Việt Nam là dải đất hình chữ S bên bờ biển Đông, từ núi rừng phía Bắc, qua đồng bằng sông Hồng, dải duyên hải miền Trung, tới đồng bằng phương Nam. Cả dải đất nằm ở phía Nam chí tuyến Bắc: giữa trưa ngày hạ chí, bóng nắng ở đây ngả về phía Nam, và đêm đêm hiện lên những ngôi sao phương Nam mà kinh đô phương Bắc không thấy.»
- Hình: bản đồ Việt Nam và chí tuyến Bắc; các địa danh của hành trình, mỗi nơi ghi tên xưa và tên nay:
  - đồng bằng Bắc Bộ, Mường Bi, Thăng Long (Hà Nội), Giao Châu, Khu Túc (vị trí giả định), Huế, Nước Mặn;
  - mũi tên chỉ lên Lạc Dương và Bắc Kinh.
- Người xem: bấm một địa danh để xem «Tên xưa / Nay là».

**Màn 2. Gần hai nghìn năm**
- Lời: «Mười hai chặng chia làm bốn hồi. Bốn chặng đầu là tri thức truyền miệng, không gắn với một năm nào. Tám chặng sau lần theo sử sách có ngày có tháng: từ thời Bắc thuộc, qua các triều Lý, Trần, Lê, thời Đàng Trong, Đàng Ngoài, Tây Sơn, đến triều Nguyễn.»
- Hình: dòng thời gian:
  - vùng «chuyện truyền đời» không có năm;
  - các dải triều đại: Bắc thuộc đến 938; Lý; Trần; Hồ; Lê sơ; Mạc; Lê Trung hưng cùng Đàng Trong; Tây Sơn; Nguyễn đến 1945;
  - một mốc nối với hôm nay: năm 1968.
- Người xem: chạm một dải để thấy những chặng thuộc thời kỳ đó.

**Màn 3. Ba bầu trời và một góc nhìn từ bên ngoài**
- Lời: «Cùng một bầu trời, người trên đất Việt đọc theo ba cách: nhà nông và ngư dân đặt tên sao theo cái cày, con cá; các tộc người như Mường, Chăm có lịch riêng; triều đình dùng hệ thống sao trong sách chữ Hán để làm lịch. Từ thế kỷ mười bảy có thêm ghi chép của giáo sĩ phương Tây. Lớp sau không thay lớp trước.»
- Hình: ba thẻ lớp và một thẻ tư liệu, cùng màu với viền chấm trên bản đồ.
- Người xem: chọn chế độ «Giảng giải» hay «Nghe kể».

**Màn 4. Hai nhịp quay của tờ lịch**
- Lời: «Lịch Việt xưa là lịch âm dương: tháng theo tuần trăng, khoảng hai mươi chín ngày rưỡi; mùa theo Mặt Trời. Mười hai tháng trăng ngắn hơn một năm chừng mười một ngày, nên vài năm lại phải thêm một tháng nhuận. Để biết mùa, người ta theo hai mươi bốn tiết khí. Ngày còn được đếm bằng một vòng sáu mươi tên gọi, gọi là can chi.»
- Hình: mô hình «lịch âm dương và tháng nhuận» (mục 7, hình 1) ở dạng rút gọn.
- Người xem: bấm «chạy ba năm» để thấy tháng trăng trôi lệch mùa, rồi «thêm tháng nhuận».

**Màn 5. Câu hỏi dẫn đường**
- Lời: «Hôm nay là ngày nào, và ta đang ở đâu dưới bầu trời này? Mười hai chặng sau đây đưa bạn về đúng nơi, đúng đêm xưa, để xem người trên đất Việt đã tự trả lời câu hỏi ấy ra sao.»
- Người xem: «Vào chặng 1» hoặc «Mở bản đồ».

## 5. Thẻ chuyển hồi (thay cho việc sửa câu nối)

Hiện giữa chặng cuối của hồi này và chặng đầu của hồi sau. Không đọc thành tiếng (hoặc thu file mới). Các câu đã sửa theo báo cáo.

- **I → II (sau chặng 4):** «Bốn chặng vừa qua là bầu trời của người cày ruộng và người miền núi, những tri thức truyền miệng còn sống mãi về sau. Từ đây ta mở những trang sử có ngày, có tháng. Câu hỏi không còn là mùa vụ, mà là mảnh đất phương Nam này nằm ở đâu dưới gầm trời. Người hỏi đầu tiên lại là một ông vua ở tận kinh đô phương Bắc.»
- **II → III (sau chặng 6):** «Hơn bốn thế kỷ sau chuyến đo năm 724, nước Việt đã tự chủ và định đô ở Thăng Long. Ban đầu lịch Việt vẫn trùng tháng nhuận với lịch phương Bắc, nhưng từ thời Lý về sau, triều đình tự tính lịch cho nước Việt. Hồi tiếp theo đi qua bốn lần trời tối hay trăng khuyết, mỗi lần là một phép thử cho người làm lịch.»
  - Chỗ sửa: bản cũ nói như thể định đô xong là tự tính lịch ngay. Báo cáo (Bảng 7.1) cho thấy từ 969 đến 1078 lịch Việt vẫn trùng lịch Trung Hoa. Năm 1080 là nhận định của Hoàng Xuân Hãn, còn anh Phạm Vũ Lộc dè dặt với mốc này (7.2).
- **Bên trong hồi III, sau chặng 9** (thẻ nhỏ, vì nối từ 1620 sang 1813 đến 1817): «Sai lệch năm 1620 không riêng gì Đàng Trong: cùng thời, quan thiên văn nhà Minh dùng cùng phép tính cũng đoán sai và bị phạt. Nhà Thanh đổi sang phép Thì Hiến từ năm 1645, còn nước Việt giữ phép cũ thêm hơn một thế kỷ. Thời Tây Sơn đã dùng phép Thì Hiến và tự tính lịch. Đầu triều Nguyễn, một vị quan từng làm việc cho nhà Tây Sơn mang về bộ sách lịch dày bốn mươi hai quyển, rồi dám báo trước hai lần nhật thực.»
  - Chỗ sửa: bản cũ viết «buổi đầu triều Nguyễn mới có người mang về phép tính mới», bỏ sót thời Tây Sơn (báo cáo 7.6, 7.7).
- **III → IV (sau chặng 10):** «Có phép tính mới rồi, muốn tờ lịch đúng với bầu trời nước Việt, triều đình phải tự trả lời lại câu hỏi từ thời Nhật Nam, Giao Châu hơn một nghìn năm trước: kinh thành và các tỉnh nằm ở vĩ độ nào, kinh độ nào?»

## 6. Giảng giải từng chặng

Mỗi chặng có:
- **thẻ bối cảnh:** ở đâu, khi nào, ai, vì sao quan trọng;
- **thuật ngữ bấm được;**
- **hình giảng giải** (số hình theo mục 7);
- **«Điều đọng lại»;**
- **hai câu hỏi tự kiểm tra.**

Chữ dưới đây là bản nháp. Đáp án gọn, dùng cho phiếu học tập và cho nút «Xem đáp án».

### Chặng 1. Chùm sao gọi mùa cấy
- **Bối cảnh:** đồng bằng Bắc Bộ; mùa hạ, trước bình minh; nhà nông.
- **Cần biết trước:**
  - Lúa nước ở Bắc Bộ có hai vụ chính: vụ chiêm gặt đầu hè, vụ mùa cấy ngay sau đó (⚠ chi tiết mùa vụ ngoài báo cáo, cần kiểm).
  - Bầu trời lúc trước bình minh đổi dần theo mùa, vì Mặt Trời mỗi ngày nhích chừng một độ trên nền sao.
- **Thuật ngữ:** cấy, vụ chiêm, vụ mùa, Tua Rua (Sao Rua), Sao Mạ, Sao Mang, tiết Mang Chủng, «quặt lại», ca dao.
- **Vì sao quan trọng:** không cần chữ viết hay bảng tính, nhà nông biến một chùm sao nhỏ thành chiếc đồng hồ mùa vụ, truyền qua ca dao.
- **Hình:** 2 (vòng tiết khí, đánh dấu khoảng bốn mươi ngày Tua Rua chìm trong nắng).
- **Điều đọng lại:** «Tua Rua biến mất khoảng bốn mươi ngày rồi hiện lại lúc rạng sáng, đúng mùa cấy vụ mùa.»
- **Câu hỏi:**
  1. Giữa tháng 5 dương lịch, vì sao không thấy Tua Rua? (Nó mọc gần cùng lúc với Mặt Trời nên chìm trong ánh sáng ban ngày.)
  2. «Tua Rua một tháng mười ngày» đo khoảng thời gian nào? (Khoảng Tua Rua vắng bóng trước khi hiện lại ở chân trời Đông lúc rạng sáng.)
- **Đời sống hôm nay:** tiết Mang Chủng từng bị đổi thành Mang Hiện rồi Mang Thực vì kiêng tên huý vua (3.1).

### Chặng 2. Cái cày và ông Thần Nông
- **Bối cảnh:** đồng bằng; quanh năm; nhà nông.
- **Cần biết trước:**
  - Bầu trời dân gian không theo bản đồ chòm sao quốc tế: cùng một vùng sao có thể có hai cách đọc hình.
  - Tên dân gian (Sao Cày) khác tên trong sách chữ Hán (Sâm).
- **Thuật ngữ:** Sao Cày, Sao Ba, Sao Thần Nông, Sao Vịt, Sâm Thương, Tả truyện, Truyện Kiều.
- **Vì sao quan trọng:**
  - Bầu trời được nhìn qua nông cụ và đồng ruộng.
  - Điển tích «Sâm Thương» đi từ sách chữ Hán vào văn chương Việt.
  - Hai cách đọc Thần Nông dạy cách nói thật khi tư liệu chưa ngã ngũ.
- **Hình:** không cần hình mới. Nhịp xoay trời có sẵn đã cho thấy Sâm và Thương không cùng lên cao.
- **Điều đọng lại:** «Sao Cày và Sao Thần Nông gần như đối nhau trên trời, nên thành chuyện hai người không bao giờ gặp.»
- **Câu hỏi:**
  1. Vì sao Sao Ba giúp tìm hướng Đông và Tây? (Ba sao nằm gần xích đạo trời nên mọc gần chính Đông, lặn gần chính Tây; ⚠ ngoài báo cáo, cần kiểm cách nói.)
  2. Trong «Sâm Thương chẳng vẹn chữ tòng», Sâm và Thương ứng với vùng sao nào? (Sâm là vùng Orion, Thương là vùng có sao đỏ Antares.)
- **Mở rộng:** Sao Cày, Sao Thần Nông, Sao Vịt được nhắc trong lời nhắn gửi Phạm Tuân, người Việt Nam đầu tiên bay vào vũ trụ năm 1980 (Chương 3).

### Chặng 3. Đêm trăng tròn gặp Sao Đoi
- **Bối cảnh:** Mường Bi (Hoà Bình); một năm của người Mường; thầy mo.
- **Cần biết trước:**
  - Việt Nam có nhiều dân tộc. Người Mường ở miền núi phía Bắc, có tiếng nói và lịch riêng.
  - Mặt Trăng đi hết một vòng nền sao trong 27,32 ngày, nhưng tròn khuyết một lần mất 29,53 ngày.
- **Thuật ngữ:** người Mường, thầy mo, Khách Đoi, Sao Đoi, Ngậm Đoi, tuần Cál, Lồông, Cối, tháng Chiêng, «ngày lui», tháng nhuận.
- **Vì sao quan trọng:**
  - Một cách làm lịch khác hẳn lịch triều đình: lấy đêm trăng tròn «phạm» Sao Đoi làm đầu năm.
  - Sử triều Nguyễn cũng chép lại tục này (Đại Nam nhất thống chí, báo cáo 4.1).
- **Hình:** 1 (phần tháng trăng) và một hình nhỏ: trăng tròn mỗi tháng lùi chừng hai ngày so với nền sao.
- **Điều đọng lại:** «Người Mường bắt đầu năm mới vào đêm trăng tròn đi qua Sao Đoi, tức Tua Rua.»
- **Câu hỏi:**
  1. Vì sao trong một năm chỉ có một lần trăng tròn gặp sát Sao Đoi? (Mỗi lần trăng tròn sau, Mặt Trăng đứng lệch đi so với nền sao, dịch dần qua cả vòng trong một năm.)
  2. «Ngày lui» là gì? (Tháng Mường bắt đầu khi thấy trăng non, nên ngày Cál 1 ứng với mồng 2 lịch Kinh.)
- **Ghi rõ:** không nối hình chòm sao Mường, vì chưa có chứng cứ.

### Chặng 4. Ba dân tộc, một bầu trời
- **Bối cảnh:** ba vùng (đồng bằng Bắc Bộ, miền núi Hoà Bình, duyên hải miền Trung), không phải «cả nước»; quanh năm; người Kinh, Mường, Chăm.
- **Cần biết trước:**
  - Người Chăm sống ở miền Trung, thuộc một ngữ hệ khác.
  - Có hai cộng đồng Chăm (Bani và Bà-la-môn) với hai lịch Sakawi.
- **Thuật ngữ:** người Chăm, Chăm Bani, Chăm Bà-la-môn, lịch Sakawi, bituk bingu rung, bituk caow, bituk lingal.
- **Vì sao quan trọng:**
  - Ba cộng đồng khác tiếng nói cùng dùng vài chòm sao quanh Tua Rua, Orion và Bọ Cạp làm mốc.
  - Đây là một **giả thuyết** đối chiếu, nói rõ chỗ tư liệu còn trống.
- **Hình:** không cần hình mới (cảnh nhìn từ ngoài thiên cầu đã có).
- **Điều đọng lại:** «Kinh, Mường, Chăm đặt tên khác nhau cho cùng mấy vùng sao làm mốc năm.»
- **Câu hỏi:**
  1. Vì sao không nối hình chòm sao cho người Mường và người Chăm? (Chưa có chứng cứ về hình họ hình dung.)
  2. Ba chòm sao mốc năm của người Chăm ứng với những gì? (Tua Rua, Bọ Cạp, thắt lưng Orion.)

### Chặng 5. Nơi bóng nắng đổ về Nam
- **Bối cảnh:** Lạc Dương (kinh đô nhà Hán) và đất Nhật Nam; thế kỷ 1, cùng các số đo về sau (Khu Túc chép trong sách đầu thế kỷ 6, Giao Châu năm 442); Trương Trọng, vua Hán Minh Đế.
- **Cần biết trước:**
  - Thời Bắc thuộc (207 TCN đến 938), phần đất phía Bắc Việt Nam là các quận của Trung Hoa.
  - Trung Nguyên nằm phía Bắc chí tuyến, nên giữa trưa bóng luôn ngả về Bắc. Việt Nam nằm phía Nam chí tuyến, nên quanh hạ chí bóng ngả về Nam.
- **Thuật ngữ:** Bắc thuộc, quận Nhật Nam, Giao Châu, Lâm Ấp, Khu Túc (vị trí giả định), cây biểu tám thước, tấc, hạ chí, chí tuyến Bắc, huyện Tỷ Ảnh.
- **Vì sao quan trọng:**
  - Tên «Nhật Nam» (phía Nam Mặt Trời) sinh ra từ phép đo bóng.
  - Các số đo bóng cho vĩ độ khớp với thực tế: Giao Châu năm 442 cho khoảng 21,3° Bắc (báo cáo, tóm tắt).
- **Hình:** 5 (chí tuyến và bóng nắng).
- **Điều đọng lại:** «Ở đất Việt, giữa trưa hạ chí, bóng nắng ngả về phía Nam; tên Nhật Nam ra đời từ đó.»
- **Câu hỏi:**
  1. Vì sao vua Hán thắc mắc về tên Nhật Nam? (Ở Lạc Dương, Mặt Trời giữa trưa luôn ở phía Nam, nên «phía Nam Mặt Trời» nghe như phải quay về Bắc mới thấy Mặt Trời.)
  2. Từ bóng dài 3 tấc 2 phân trên cây biểu 80 tấc, ta biết được gì? (Vĩ độ của nơi đo, khoảng 21,3° Bắc.)

### Chặng 6. Những ngôi sao không có trong sách
- **Bối cảnh:** vùng biển Giao Châu; tháng Tám âm lịch năm 724; Nguyên Thái trong đợt đo bóng của nhà Đường; cuối chặng là ngư dân Việt.
- **Cần biết trước:** đi về phía Nam, cực Bắc hạ thấp và một dải trời phương Nam nhô lên khỏi chân trời. Bản đồ sao vẽ ở Trung Nguyên không có dải trời ấy.
- **Thuật ngữ:** nhà Đường, Nguyên Thái, Đường hội yếu, cực Bắc, Sao Cá Liệt, Sao Nam Tào, «Ra Nam Tào, vào Bắc Đẩu».
- **Vì sao quan trọng:**
  - Ghi chép năm 724 là chứng cứ thành văn sớm về vùng trời phương Nam nhìn từ biển Việt.
  - Những sao vắng mặt trong sách chữ Hán lại có tên trong đời sống đi biển của ngư dân Việt (tên chép năm 1895).
- **Hình:** 6 (vĩ độ và độ cao cực Bắc).
- **Điều đọng lại:** «Đi xuống phương Nam, trời mở thêm những ngôi sao mà sách phương Bắc không có; ngư dân Việt gọi chúng là Cá Liệt, Nam Tào.»
- **Câu hỏi:**
  1. Vì sao bản đồ sao ở Lạc Dương không có vùng Chữ Thập Phương Nam? (Từ vĩ độ ấy, vùng sao này luôn ở dưới chân trời.)
  2. «Ra Nam Tào, vào Bắc Đẩu» dùng hai chòm sao nào? (Nam Tào là Crux ở phía Nam; Bắc Đẩu là bảy sao Đại Hùng ở phía Bắc.)
- **Ghi rõ:** Nam Tào của ngư dân khác Nam Đẩu của sách chữ Hán (báo cáo 3.6).

### Chặng 7. Một ngày, hai tháng
- **Bối cảnh:** Thăng Long; 24/8/1188; triều Lý.
- **Cần biết trước:** tháng nhuận (màn 4), và can chi là vòng 60 ngày không bao giờ đứt, không phụ thuộc tháng.
- **Thuật ngữ:** Thăng Long, nhà Lý, nhà Tống, ngày sóc, tháng nhuận, can chi, Giáp Tý, Đại Việt sử ký toàn thư, Việt sử lược.
- **Vì sao quan trọng:**
  - Cùng một lần nhật thực, sử Việt chép tháng Bảy, sử Tống chép tháng Tám, cả hai cùng ngày Giáp Tý.
  - Đó là bằng chứng nhà Lý tự tính lịch.
- **Hình:** 1 (tháng nhuận) và 3 (can chi), cạnh hai tờ lịch có sẵn.
- **Điều đọng lại:** «Nhật thực năm 1188 cho thấy nhà Lý tự tính lịch, khác lịch nhà Tống.»
- **Câu hỏi:**
  1. Làm sao biết «tháng Bảy, ngày Giáp Tý» và «tháng Tám, ngày Giáp Tý» là một ngày? (Ngày can chi đếm liên tục, và cùng gắn với một nhật thực thật.)
  2. Vì sao hai lịch lệch nhau cả tháng? (Hai triều đặt tháng nhuận ở chỗ khác nhau.)
- **Thêm cho người dạy:** sử Việt có chép cả nhật thực theo lịch dự báo, không thấy được ở Thăng Long (1028, 1075, tháng 2 năm 1188; báo cáo 8.2). Không phải mọi chữ «nhật thực» trong sử đều là quan sát.

### Chặng 8. Lời tâu bị chê là nói càn
- **Bối cảnh:** Thăng Long; rạng sáng 13/9/1448; quan Thái sử Bùi Thì Hanh, thời Lê sơ.
- **Cần biết trước:**
  - Ngày chia 12 giờ mang tên 12 chi, mỗi giờ dài bằng hai tiếng ngày nay (giờ Mão khoảng 5 đến 7 giờ sáng); đêm chia năm canh.
  - Triều đình làm lễ cứu nhật nguyệt khi có thiên thực, nên cần biết trước.
- **Thuật ngữ:** nhà Lê sơ, quan Thái sử, Tư Thiên Giám, giờ Mão, canh, nguyệt thực một phần, lễ cứu nhật nguyệt.
- **Vì sao quan trọng:**
  - Tính lại cho thấy Bùi Thì Hanh đoán đúng cả ngày lẫn giờ.
  - Trăng chỉ bị che một phần rất nhỏ, sát chân trời lúc trời đã sáng, nên không ai thấy và sử chép là «nói càn».
- **Hình:** 4 (giờ cổ) và 8 (giao thực).
- **Điều đọng lại:** «Năm 1448, lời dự báo đúng nhưng không ai thấy được, nên bị chép là nói càn.»
- **Câu hỏi:**
  1. Vì sao các quan không thấy nguyệt thực? (Phần bị che rất nhỏ, trăng sát chân trời Tây lúc trời sáng dần.)
  2. Chữ «nói càn» trong sử là sự thật thiên văn hay lời phán xét của người chép? (Lời phán xét.)

### Chặng 9. Đánh thức thế tử lúc nửa đêm
- **Bối cảnh:** Nước Mặn, Đàng Trong (thuộc Bình Định cũ, từ năm 2025 thuộc tỉnh Gia Lai); đêm 9/12/1620; phủ chúa Nguyễn và giáo sĩ dòng Tên.
- **Cần biết trước:**
  - Thế kỷ 17, đất nước chia Đàng Trong (chúa Nguyễn) và Đàng Ngoài (vua Lê, chúa Trịnh), mỗi bên có lịch riêng.
  - Giáo sĩ phương Tây đến để truyền đạo và dùng thiên văn để được tin dùng. Ghi chép của họ giàu chi tiết nhưng phải đọc dè dặt.
- **Thuật ngữ:** Đàng Trong, Đàng Ngoài, chúa Nguyễn, thế tử, dòng Tên, Borri, Francisco de Pina, rằm, La Hầu, Kế Đô, «rồng nuốt trăng», phép Đại Thống.
- **Vì sao quan trọng:**
  - Hai cách tính gặp nhau trong một đêm.
  - Sai số của phép lịch cũ là hạn chế chung: nhà Minh cùng thời cũng đoán sai và bị phạt (báo cáo 9.1).
  - Hình ảnh rồng nuốt trăng và hai điểm La Hầu, Kế Đô trong sách lịch nói về cùng một hình học (báo cáo 5.7).
- **Hình:** 8 (giao điểm và đầu, đuôi rồng).
- **Điều đọng lại:** «"Đầu rồng, đuôi rồng" trong dân gian và La Hầu, Kế Đô trong sách lịch là cùng hai điểm trên trời.»
- **Câu hỏi:**
  1. Có phải chỉ người làm lịch Đàng Trong mới đoán lệch? (Không; quan nhà Minh dùng cùng phép tính cũng sai.)
  2. Vì sao trăng tròn nhất có khi rơi vào ngày 16 chứ không phải 15? (Tuần trăng không đều, ngày rằm chỉ là trung bình.)

### Chặng 10. Hai lần báo trước
- **Bối cảnh:** Huế; lời tâu năm 1815, hai nhật thực năm 1817; Nguyễn Hữu Thận.
  - Ghi rõ thứ tự: 1809 đi sứ mua sách; 1812 ban lịch Hiệp Kỷ, dùng từ 1813; 1815 báo trước; 1817 nhật thực xảy ra.
- **Cần biết trước:**
  - Nhà Thanh dùng phép Thì Hiến từ năm 1645.
  - Bộ «Lịch tượng khảo thành» (42 quyển, soạn đời Khang Hy) hệ thống hoá phép tính ấy.
- **Thuật ngữ:** triều Nguyễn, Gia Long, Nguyễn Hữu Thận, Khâm Thiên Giám, lịch Hiệp Kỷ, phép Thì Hiến, Lịch tượng khảo thành, ngày sóc.
- **Vì sao quan trọng:**
  - Báo trước hai năm cả hai lần nhật thực và đều đúng, quan sát được ở Huế (báo cáo 8.4).
  - Lịch Hiệp Kỷ dùng đến năm 1945.
- **Hình:** 8 (vì sao chỉ tháng Tư và tháng Mười có nhật thực).
- **Điều đọng lại:** «Năm 1815, Nguyễn Hữu Thận báo trước hai lần nhật thực của năm 1817, và cả hai đều xảy ra.»
- **Câu hỏi:**
  1. Vì sao năm 1817 chỉ hai lần sóc có nhật thực? (Chỉ những lúc ấy Mặt Trăng ở gần hai giao điểm.)
  2. Bộ lịch của triều Nguyễn tên gì, dùng đến bao giờ? (Hiệp Kỷ, đến 1945.)
- **Ghi rõ cho người dạy:** lời tâu của Nguyễn Hữu Thận nói nhà Thanh vẫn dùng phép Đại Thống, điều này không đúng (báo cáo 7.7). Lời kể không cần nhắc, nhưng Sổ tay nên ghi.

### Chặng 11. Đo kinh thành bằng một ngôi sao
- **Bối cảnh:** Huế; đời Minh Mạng, năm 1828 hay 1837 (chưa chắc); vua Minh Mạng và Khâm Thiên Giám.
- **Cần biết trước:**
  - Độ cao của cực Bắc trên chân trời bằng vĩ độ nơi đứng.
  - Thời ấy sao Bắc Cực còn cách cực Bắc hơn một độ rưỡi, nên phải đo lúc cao nhất và lúc thấp nhất rồi lấy trung bình.
- **Thuật ngữ:** Minh Mạng, vĩ độ, kinh độ, cực Bắc, Quan Tượng Đài, kinh tuyến Huế.
- **Vì sao quan trọng:**
  - Triều đình tự đo vĩ độ kinh đô: 16°22′30″, lệch thực tế khoảng 6′.
  - Lập bảng toạ độ các tỉnh.
  - Từ năm 1839 lịch Hiệp Kỷ tính theo kinh tuyến Huế.
- **Hình:** 6 (độ cao cực Bắc), cạnh bảng vĩ độ có sẵn. Ghi chú thêm: đây là năm tỉnh tiêu biểu trong bảng của Khâm Thiên Giám.
- **Điều đọng lại:** «Đời Minh Mạng, triều đình tự đo vĩ độ kinh thành bằng một ngôi sao, rồi tính lịch theo kinh tuyến Huế.»
- **Câu hỏi:**
  1. Vì sao không đo một lần vào sao Bắc Cực lúc nào cũng được? (Sao ấy còn xa cực, mỗi đêm lên xuống hơn ba độ.)
  2. Tính lịch theo kinh tuyến Huế nghĩa là gì? (Giờ khắc trong lịch là giờ Mặt Trời ở Huế, không phải ở Bắc Kinh.)

### Chặng 12. Đông chí rơi vào hai ngày
- **Bối cảnh:** Huế và Bắc Kinh; 21/12/1881; vua Tự Đức và Khâm Thiên Giám.
- **Cần biết trước:**
  - Một thời khắc trên trời (Đông chí, trăng mới) xảy ra cùng lúc khắp nơi, nhưng đồng hồ Mặt Trời mỗi nơi chỉ giờ khác nhau.
  - Nơi ở phía Đông qua nửa đêm sớm hơn.
- **Thuật ngữ:** Tự Đức, tiết Đông chí, giờ Tý, khắc, kinh tuyến, giờ Mặt Trời địa phương.
- **Vì sao quan trọng:**
  - Hai bên tính gần như trùng nhau (chênh 7 phút). Vì thời khắc ấy sát nửa đêm, khác kinh tuyến là đủ để rơi vào hai ngày.
  - Khâm Thiên Giám tính đúng nguyên tắc nhưng không giải thích được với vua.
  - Cùng nguyên lý ấy, năm 1968 Tết Mậu Thân ở miền Bắc sớm hơn Trung Quốc một ngày (báo cáo 7.12).
- **Hình:** 7 (kinh tuyến), cạnh hai chiếc đồng hồ có sẵn.
- **Điều đọng lại:** «Nơi ta đứng trên Trái Đất quyết định cả bầu trời ta thấy lẫn ngày ghi trên tờ lịch.»
- **Câu hỏi:**
  1. Hai bên chỉ lệch 7 phút, sao lại khác ngày? (Thời khắc sát nửa đêm, và nửa đêm ở Bắc Kinh đến sớm hơn Huế 35 phút.)
  2. Chuyện năm 1881 giúp hiểu gì về Tết năm 1968? (Lịch tính theo giờ Hà Nội thì ngày sóc có thể khác ngày so với lịch tính theo giờ Bắc Kinh.)
- **Thuật ngữ khó trong phần nguồn:** «Tý sơ 3 khắc 4 phân», «Tý chính 2 khắc 1 phân». Cần một thẻ giải thích giờ sơ, giờ chính và khắc.

## 7. Hình giảng giải

Một chunk 2D tải lười, dùng lại bộ khung của các mô hình SGK (`labs/core.ts`):
- lớp tĩnh vẽ một lần;
- không tính lịch thiên văn mỗi khung hình;
- dừng khi bị che.

Mỗi hình ghi rõ «Dữ liệu thật» hay «Mô hình đơn giản».

| # | Khái niệm | Hình và cách tương tác | Nhãn | Chặng | Ưu tiên |
|---|---|---|---|---|---|
| 1 | Lịch âm dương, tháng nhuận | Hai thước chạy song song (năm Mặt Trời, tháng trăng); phần hụt cộng dồn; bấm «thêm tháng nhuận»; so cách đặt nhuận của nhà Lý và nhà Tống năm 1188 | Mô hình đơn giản; ví dụ 1188 là dữ liệu thật | mở đầu, 3, 7 | cao |
| 2 | 24 tiết khí | Vòng hoàng đạo chia 24 phần, kéo kim theo ngày; tô các tiết trong chuyện (Mang Chủng, Hạ chí, Đông chí…), khoảng Tua Rua vắng mặt | Dữ liệu thật | mở đầu, 1, 5, 12 | cao |
| 3 | Can chi | Hai vòng răng cưa 10 can và 12 chi; bấm +1 ngày, +30 ngày; 60 ngày mới lặp lại Giáp Tý | Quy tắc lịch | 7 | trung bình |
| 4 | Giờ cổ, khắc, canh | Mặt đồng hồ 24 giờ chia 12 giờ chi (sơ, chính), 96 khắc; vòng năm canh co giãn theo mùa ở Huế; màu cờ báo giờ của Quan Tượng Đài | Dữ liệu thật (giờ mọc lặn) | 8, 12 | trung bình |
| 5 | Chí tuyến và bóng ngả Nam | Lát cắt Trái Đất và cây biểu tám thước; kéo nơi đứng từ Lạc Dương xuống Huế, kéo ngày từ Đông chí tới Hạ chí; bóng đổi phía | Dữ liệu thật | mở đầu, 5 | cao |
| 6 | Vĩ độ và độ cao cực Bắc | Kéo vĩ độ: cực Bắc hạ xuống, Chữ Thập Phương Nam nhô lên; vòng của sao Bắc Cực quanh cực năm 1837 | Dữ liệu thật | 6, 11 | cao |
| 7 | Kinh tuyến và Đông chí hai ngày | Trái Đất nhìn từ cực Bắc, hai kinh tuyến Huế và Bắc Kinh quay qua vạch nửa đêm; đồng bộ với thanh giờ có sẵn | Dữ liệu thật | 12 | cao |
| 8 | Giao thực, La Hầu, Kế Đô | Đường đi của Mặt Trăng nghiêng chừng 5° so với đường đi của Mặt Trời, hai giao điểm ghi «đầu rồng / La Hầu», «đuôi rồng / Kế Đô»; chọn các năm 1188, 1448, 1620, 1817 | Dữ liệu thật; góc nghiêng vẽ phóng đại | 7 đến 10 | cao |
| 9 | Phận dã | Dải 28 tú phía trên, vùng đất phía dưới; công tắc «Hán thư» (Giao Chỉ chung với Ngô Việt, ứng Khiên Ngưu, Vụ Nữ) và «Nhất Hạnh» (An Nam ứng Dực, Chẩn) | Mô hình hệ thống cổ | Sổ tay | thấp |
| 10 | Dòng thời gian triều đại và lịch | Dải triều đại cùng các giai đoạn lịch Việt so với lịch Trung Hoa (Bảng 7.1); đánh dấu chặng đang xem | Theo báo cáo | mở đầu, mọi chặng | cao |

Ghi chú: phần giải thích vì sao không tháng nào cũng có thiên thực (góc nghiêng chừng 5°) là kiến thức phổ thông, **ngoài báo cáo**; báo cáo 5.7 chỉ nói về hai giao điểm.

## 8. Phần kết (bốn màn, sau nhịp cuối chặng 12)

Lời kết hiện có của chặng 12 giữ nguyên. Bốn màn sau mở tiếp:

1. **Hai câu hỏi nhập làm một:** «Muốn biết hôm nay là ngày nào, phải tính được Mặt Trời và Mặt Trăng. Muốn tờ lịch ấy đúng, lại phải biết nơi tính lịch nằm ở đâu: vĩ độ nào để thấy đúng sao và bóng nắng, kinh độ nào để định đúng nửa đêm.»
2. **Bốn hồi trong bốn dòng** (bấm vào để mở lại các chặng của hồi):
   - I: nhà nông, thầy mo và người Chăm dùng sao mọc lặn theo mùa để biết mùa vụ và đầu năm;
   - II: đo bóng cho thấy đất Việt nằm phía Nam chí tuyến; đi biển thấy những sao phương Nam mang tên của ngư dân;
   - III: năm 1188 nhà Lý tự tính lịch; năm 1448 lời dự báo đúng mà bị chê; năm 1620 phép cũ có sai số chung; năm 1817 phép tính mới báo đúng hai lần;
   - IV: đời Minh Mạng tự đo vĩ độ kinh thành (1828 hay 1837); từ 1839 lịch theo kinh tuyến Huế; năm 1881 Đông chí rơi vào hai ngày.
3. **Bầu trời xưa còn sống hôm nay** (phụ lục B): phố Khâm Thiên ở Hà Nội; chuông Ngọ Môn khắc 28 tú; Tết năm 1968; Sao Cày trong lời nhắn gửi Phạm Tuân.
4. **Đi tiếp:** mở Sổ tay văn hoá; thử «Bầu trời xưa»; về bản đồ; chia sẻ một chặng.

Phần kết không tự đánh giá độ chính xác của app và không nhận có chuyên gia duyệt.

## 9. Sổ tay văn hoá (khoảng 48 mục, 11 nhóm)

Mỗi mục có:
- một câu tóm tắt (dùng cho thẻ nổi);
- một đoạn giải thích;
- căn cứ trong báo cáo;
- các chặng liên quan;
- nếu có: nguyên văn chữ Hán, phiên âm, bản dịch, và hình giảng giải.

Mục đánh dấu ⚠ là hiểu biết chung ngoài báo cáo, phải kiểm trước khi đưa vào.

1. **Đất nước và địa danh:**
   - Việt Nam và ba miền ⚠;
   - Thăng Long (Hà Nội) ⚠;
   - Huế, Thừa Thiên;
   - Giao Châu, Giao Chỉ, Cửu Chân, Nhật Nam (5.6, 6.1);
   - Lâm Ấp và Khu Túc, vị trí giả định (6.1);
   - Đàng Trong, Đàng Ngoài (7.5);
   - Nước Mặn, ghi rõ «Bình Định cũ, từ năm 2025 thuộc tỉnh Gia Lai» (9.1, Bảng 11.3);
   - Lạc Dương và Bắc Kinh.
2. **Thời kỳ và triều đại:**
   - Bắc thuộc;
   - dải triều đại Lý đến Nguyễn ⚠ (năm đầu, năm cuối);
   - các giai đoạn lịch Việt so với lịch Trung Hoa (Bảng 7.1; ghi mốc 1080 là nhận định của Hoàng Xuân Hãn);
   - Tây Sơn (7.6).
3. **Các tộc người:**
   - người Kinh;
   - người Mường và thầy mo (4.1);
   - người Chăm, Bani và Bà-la-môn (4.2);
   - Thái, Tây Nguyên, Khmer, ghi rõ tư liệu còn mỏng (4.3).
4. **Lúa nước:**
   - vụ chiêm, vụ mùa, cấy ⚠;
   - ca dao và tục ngữ như một kho tri thức.
5. **Lịch và thời gian:**
   - lịch âm dương;
   - ngày sóc, rằm, tháng đủ, tháng thiếu;
   - tháng nhuận;
   - 24 tiết khí và chuyện đổi tên Mang Chủng: Mang Hiện, rồi Mang Thực năm 1847 (3.1);
   - can chi;
   - giờ, khắc, canh (lậu khắc 100 rồi 96; 7.9);
   - lịch Mường (Khách Đoi, «ngày lui»);
   - lịch Chăm (Sakawi);
   - Tết, và vì sao có năm Tết lệch nhau (7.1, 7.12).
6. **Triều đình và nghề làm lịch:**
   - vì sao triều đình ban lịch (Nghiêu điển, 5.1);
   - các cơ quan qua các triều: lầu Chính Dương, Thái sử cục, Thái Sử Viện, Tư Thiên Giám, Khâm Thiên Giám;
   - các bộ lịch: Hiệp Kỷ thời Trần lấy tên từ Hồng phạm; Thuận Thiên; Khâm Thụ; Vạn Toàn; Hiệp Kỷ triều Nguyễn;
   - các phép tính: Thụ Thì, Đại Thống, Thì Hiến;
   - lễ tiến lịch, ban lịch, ấn lịch;
   - chương trình học sáu năm của Khâm Thiên Giám (7.7);
   - Quan Tượng Đài (1827), ghi rõ công sảnh 82 Hàn Thuyên là từ cuối năm 1918 (7.8).
7. **Bầu trời dân gian trong 12 chặng:**
   - Tua Rua, Sao Mạ, Sao Mang;
   - Sao Cày, Sao Ba;
   - Thần Nông và Sao Vịt, hai cách đọc;
   - Cá Liệt và Nam Tào, ghi rõ khác Nam Đẩu.
   - **Mở rộng ngoài 12 chặng** (ghi rõ là không có trong chuyện):
     - Sao Gàu, Sao Bánh Lái (Bắc Đẩu);
     - Ngưu Lang, Chức Nữ và mưa Ngâu, tách Altair, Vega khỏi tú Ngưu, tú Nữ (3.7);
     - Sao Hôm, Sao Mai;
     - Sao Khuê.
8. **Bầu trời quan phương:**
   - 28 tú và Tứ tượng;
   - Tam viên (gốc tên Tử Cấm Thành);
   - thập nhị thứ;
   - phận dã, hai truyền thống, kèm cách đọc «Nam quốc sơn hà» ghi là một cách hiểu (5.6);
   - Sâm Thương là điển tích sách chữ Hán, không phải tên nhà nông gọi;
   - 28 tú trên hiện vật Việt: chuông Ngọ Môn, khánh Bình Trung, trần Minh Khiêm Đường (đã trùng tu không giữ nguyên trạng), cờ 28 tú.
9. **Đo trời, đo đất:**
   - cây biểu và phép đo bóng;
   - chí tuyến Bắc;
   - độ cao cực Bắc và vĩ độ;
   - kinh tuyến Huế;
   - Linh lung nghi của Đặng Lộ, cấu tạo còn tranh luận (7.3).
10. **Thiên thực và nghi lễ:**
    - nhật thực, nguyệt thực ⚠ (hình học);
    - La Hầu, Kế Đô và rồng nuốt Mặt Trời (5.7);
    - lễ cứu nhật nguyệt, và việc Minh Mạng phê phán đánh trống cứu nhật năm 1840 (7.10);
    - sử chép cả thiên thực theo dự báo (Chương 8).
11. **Tư liệu và người phương Tây:**
    - các bộ sử và sách được nhắc tên: Đại Việt sử ký toàn thư, Việt sử lược, Thuỷ kinh chú, Đường hội yếu, Đại Nam thực lục, Sử học bị khảo, Đại Nam quấc âm tự vị; mỗi sách ghi niên đại và chữ viết;
    - chữ Hán, chữ Nôm, chữ Quốc ngữ ⚠;
    - giáo sĩ dòng Tên và cách đọc ghi chép của họ (Chương 9);
    - Thiên Văn Nội Viện và Từ Tâm bá; thợ Nguyễn Văn Tú; Lê Quý Đôn đọc sách thiên văn phương Tây (9.3).
12. **Câu hỏi hay gặp** (đặt cuối sổ tay):
    - **Trống đồng Đông Sơn có phải bản đồ sao hay lịch không?** Chưa có chứng cứ; báo cáo không dùng số cánh sao làm chứng cứ lịch pháp (4.5).
    - **Người Lạc Việt có lịch riêng không?** Có hai giả thuyết từ cùng chứng cứ ngôn ngữ, chưa có chứng cứ khảo cổ (4.4).

## 10. Cho người dạy và chia sẻ

### 10.1. Một tiết 45 phút theo bốn hồi
- **Phút 0 đến 5:**
  - chiếu «Trước khi lên đường», màn 1 và màn 5;
  - hỏi lớp: không có điện thoại, không có lịch giấy, làm sao biết đã tới mùa cấy?
- **Phút 5 đến 13, hồi I:**
  - chặng 1: kéo ngày tìm lúc Tua Rua hiện lại;
  - chặng 3: tìm đêm trăng tròn gặp Sao Đoi;
  - so hai cách làm lịch.
- **Phút 13 đến 20, hồi II:**
  - chặng 5: kéo nơi đứng qua chí tuyến (hình 5);
  - chặng 6: tìm Chữ Thập Phương Nam.
- **Phút 20 đến 32, hồi III:**
  - chặng 7: hai tờ lịch, cùng ngày Giáp Tý;
  - chặng 8 hoặc 10: hình 8;
  - thảo luận vì sao năm 1448 bị chép là «nói càn».
- **Phút 32 đến 40, hồi IV:**
  - chặng 12: kéo giờ qua nửa đêm ở hai kinh tuyến;
  - nối sang Tết năm 1968.
- **Phút 40 đến 45:**
  - phần kết;
  - mỗi nhóm viết một «điều đọng lại» bằng lời của mình (lời học sinh, không phải lời app).

### 10.2. Phiếu học tập một trang A4
- bốn ô theo bốn hồi, mỗi ô có một câu điền và một câu giải thích;
- một bảng nối thuật ngữ với nghĩa;
- một câu hỏi mở: «Ở nơi bạn sống, có ngày lễ nào phụ thuộc vào Mặt Trăng?»

### 10.3. Câu hỏi theo bốn mức
- **Nhớ:** Tua Rua là chòm sao nào? Bộ lịch triều Nguyễn tên gì?
- **Hiểu:** vì sao lịch âm dương cần tháng nhuận?
- **Vận dụng:** cho bóng và chiều cao cây biểu, đoán nơi đo ở phía Bắc hay phía Nam chí tuyến.
- **Phân tích, đánh giá:**
  - sử chép «nói càn» thì có nên tin ngay không?
  - đọc ghi chép của giáo sĩ cần dè dặt ở chỗ nào?

### 10.4. Trình chiếu trên lớp
- chế độ toàn màn hình;
- chữ phụ đề lớn hơn;
- tắt tự chuyển dòng để người dạy bấm từng bước;
- phím mũi tên đi nhịp trước, nhịp sau.

### 10.5. Chia sẻ
- Mỗi chặng đã có địa chỉ riêng và ảnh xem trước.
- Thêm nút «Chia sẻ chặng này», chép kèm câu «Điều đọng lại».
- Bản tiếng Anh chưa có địa chỉ riêng (theo lựa chọn của câu lạc bộ), nên nút chia sẻ ở bản tiếng Anh dẫn về địa chỉ chung.

## 11. Bản tiếng Anh: giải thích, không chỉ dịch

- Lần đầu gặp, tên riêng đi kèm một cụm giải thích:
  - «Khâm Thiên Giám, the imperial Bureau of Astronomy»;
  - «Tết, the Lunar New Year»;
  - «Đàng Trong, the southern realm ruled by the Nguyễn lords».
- Can chi, giờ cổ và tiết khí luôn có quy đổi sang giờ và ngày hiện đại.
- `storyGuide.en.json` có cùng khoá và tham số như bản tiếng Việt; `en.test.ts` sẽ kiểm.

## 12. Những chỗ nhỏ trong dữ liệu hiện tại (câu lạc bộ quyết)

1. **Năm chặng 11:** `stops.ts` có `year: 1837`, nên bản đồ hiện «11 · 1837».
   - Nên đổi sang một nhãn «1828 hay 1837» dùng chung cho bản đồ, thẻ bối cảnh, dòng thời gian và trang chia sẻ.
   - Ngày dựng cảnh vẫn giữ một ngày cụ thể.
2. **Chặng 2, nhịp 0 nói «đêm tháng Chạp», nhưng cảnh đặt ngày 20/12/1901 dương lịch.**
   - Tính lại: ngày sóc 11/12/1901, Đông chí 22/12/1901, nên tháng ấy là tháng Một âm lịch (ngày 10); tháng Chạp bắt đầu ngày 10/01/1902.
   - Hai cách sửa:
     - dời ngày cảnh sang tháng 1/1902 (Sao Cày vẫn đẹp buổi tối, cần kiểm lại khung hình);
     - hoặc giữ nguyên, coi «tháng Chạp» là cách nói chung về mùa đông.
3. **Chặng 1, nhịp 2: «tháng Ba, tháng Tư, đầu tháng Năm» là tháng dương lịch** (cảnh đặt 1/5 và 12/5), trong khi các chặng sau dùng tháng âm lịch. Không sửa lời kể; thẻ bối cảnh hay thuật ngữ ghi rõ «tháng dương lịch».
4. **Chặng 10 không nêu tên «Lịch tượng khảo thành»:** đưa vào thẻ bối cảnh và Sổ tay.
5. **Bảng vĩ độ chặng 11** chỉ có năm tỉnh. Ghi «năm tỉnh tiêu biểu»; có thể thêm cột kinh độ (Bảng 7.4).
6. **AGENTS.md** ghi dung lượng chặng là 64 + 22 kB; thực tế 66,2 + 22,1 kB.

## 13. Chi phí và lưu ý

- Không thu lại file giọng nào. Phần mới không đọc thành tiếng. Nếu câu lạc bộ muốn có giọng cho mở đầu, kết và thẻ chuyển hồi thì thu file mới, sau khi đã thử với người xem thật.
- Toàn bộ chữ mới cần câu lạc bộ duyệt như lời cũ, và cần bản tiếng Anh.
- Khối lượng lớn nhất:
  - Sổ tay khoảng 48 mục, hai thứ tiếng;
  - mười hình giảng giải;
  - phần chữ cho 12 chặng.
- Có thể làm dần: mỗi bước dưới đây đều dùng được ngay.

## 14. Thứ tự làm đề xuất

1. **Sửa nhỏ:** nhãn năm chặng 11 (mục 12.1); bản đồ bốn hồi; dòng «Hồi · Chặng · Lớp» ở đầu chặng.
2. **Khung giảng giải:** `storyGuide.*.json`; công tắc «Giảng giải / Nghe kể»; thẻ bối cảnh, thẻ chuyển hồi, «Điều đọng lại», câu hỏi tự kiểm tra cho 12 chặng.
3. **«Trước khi lên đường» và phần kết,** cùng ba hình ưu tiên nhất: 1 (lịch âm dương), 5 (chí tuyến), 10 (dòng thời gian).
4. **Thuật ngữ bấm được** (`terms.ts`) và khoảng 20 mục Sổ tay đầu tiên, đủ cho các thuật ngữ trong phụ đề.
5. **Các hình còn lại** theo thứ tự 8, 7, 6, 2, 4, 3, 9.
6. **Sổ tay đủ khoảng 48 mục** và trang tĩnh.
7. **Phiếu học tập, chế độ trình chiếu, nút chia sẻ.**
8. **Thử với người chưa biết văn hoá Việt** (học sinh, bạn nước ngoài): cho xem rồi nhờ kể lại, sửa theo chỗ họ vấp.

## 15. Đã kiểm gì từ Antigravity

**Giữ lại, đã kiểm với báo cáo hoặc mã:**
- không sửa lời kể vì băm giọng đọc (`voice.test.ts`);
- giới hạn 35 đến 45 mục của USACodex (hiện 44);
- bỏ sót Tây Sơn trong câu nối 9 → 10 (7.6);
- mốc 1080 cần rào (7.2);
- ba lớp trời chứ không phải bốn (11.3.1);
- Sâm Thương thuộc sách chữ Hán (3.3);
- Nước Mặn từ năm 2025 thuộc Gia Lai (9.1);
- sử chép thiên thực theo dự báo (8.2);
- công sảnh 82 Hàn Thuyên từ năm 1918 (7.8);
- chuyện Mang Chủng (3.1);
- trống đồng và lịch Lạc Việt (4.4, 4.5);
- «tháng Chạp» ở chặng 2 (tính lại bằng astronomy-engine).

**Đã sửa khi đưa vào:**
- bỏ các chữ «mình» trong lời nháp;
- bỏ giọng ca ngợi («đáng nể», «không thể chối cãi», «bước chuyển mình») và chữ «bi kịch» về năm 1881;
- câu hỏi chặng 3 gán «ngày lui» cho Đại Nam nhất thống chí, nhưng sách ấy ghi «ngày nội, ngày ngoại», còn «ngày lui» là từ tục ngữ Mường;
- một số giải thích ngoài báo cáo được đánh dấu ⚠.

**Chưa đưa vào:**
- các chi tiết mùa vụ cụ thể chưa có nguồn.

(Con số «cách nhau khoảng 160°» giữa Sâm và Thương thật ra có trong báo cáo 3.3, dùng được.)

## Phụ lục A. Sợi dây nối với đời sống hôm nay

- Tết Mậu Thân 1968 ở miền Bắc sớm hơn Trung Quốc một ngày, vì lịch tính theo giờ Hà Nội (7.12).
- Phố Khâm Thiên ở Hà Nội mang tên đài quan sát xưa, ở gò đất đầu phố Yết Kiêu, bị san bằng khoảng giữa thập niên 1890 (7.4).
- Tên «Tử Cấm Thành» lấy từ Tử Vi viên quanh cực Bắc (5.4).
- Chuông Ngọ Môn (1822), bảo vật quốc gia năm 2024, khắc 28 tú và 12 vị thần cầm thẻ giờ (5.3, 7.9).
- Tiết Mang Chủng bị đổi thành Mang Hiện rồi Mang Thực vì kiêng tên huý vua (3.1).
- «Sâm Thương chẳng vẹn chữ tòng» trong Truyện Kiều; mưa Ngâu tháng Bảy (3.3, 3.7).
- Các tên Khâm Thiên Giám, lịch Khâm Thụ, Thụ Thì đều lấy từ một câu trong Nghiêu điển; tên Hiệp Kỷ lấy từ Hồng phạm (5.1).
- Sao Cày, Sao Thần Nông, Sao Vịt được nhắc trong lời nhắn gửi Phạm Tuân năm 1980 (Chương 3).
- Ba ấn lịch triều Nguyễn hiện ở Bảo tàng Lịch sử Quốc gia (7.7).
