# Lõi thời gian thực cho AstroSphere: nghiên cứu và lộ trình

Ngày 23/12/2026. Mục 1–8 là bản nghiên cứu ban đầu; mục 9 ghi những gì đã làm (cùng ngày) và chỗ khác với đề xuất.

## 1. Mục tiêu

AstroSphere hiện là một **mô hình quay**: trạng thái chỉ giữ giờ thiên văn Greenwich (`gst`) và một ngày riêng cho Mặt Trời (`sunDate`). Sao đứng yên ở tọa độ J2000; bầu trời quay theo `gst`.

Mục tiêu là thêm một chế độ **trời thật lúc này**, như lõi của Stellarium:
- đồng hồ chạy đúng 1× theo thời gian thật, cũng tua được ×10, ×60, ×3600…;
- sao, Mặt Trời, Mặt Trăng và hành tinh ở đúng chỗ người quan sát thấy;
- số đọc (α, δ, h, A, giờ mọc lặn) khớp với Stellarium trong vài phút cung.

Điều kiện: lõi vẫn nhẹ, chạy tốt trên máy cấu hình thấp, và gói khởi động không lớn thêm (đang 90,0/90 kB gzip).

## 2. Lõi hiện tại sai bao nhiêu

Đo bằng script so với `astronomy-engine` (VSOP87 rút gọn, IAU 2000B), khoảng 1900–2100:

| Thành phần | Cách tính hiện tại | Sai tối đa | Ghi chú |
|---|---|---|---|
| Sao | tọa độ J2000, không tuế sai | **22,8′** (năm 2026) | tăng khoảng 0,84′ mỗi năm |
| Khúc xạ | không có | **29′** ở chân trời, 5,4′ ở 10° | sao mọc sớm, lặn muộn khoảng 2–3 phút |
| Giờ thiên văn | GMST IAU 1982 | 1,1 s (0,29′) | bỏ phương trình điểm xuân phân; không đáng kể |
| Mặt Trời so với lý thuyết | Almanac rút gọn, theo ngày | 0,9′ | tốt |
| **Mặt Trời so với sao đang vẽ** | tọa độ *của ngày* vẽ trong khung *J2000* | **21′ (2026), 42′ (2050)** | lỗi nhất quán: hai khung khác nhau |
| Mặt Trời trong ngày | chỉ tính lúc 12h UT của `sunDate` | đến khoảng 30′ | Mặt Trời đi khoảng 1° mỗi ngày |
| Mặt Trăng (chỉ dùng trong «Bay vào vũ trụ») | Meeus ch. 47, 27/18/13 số hạng | 2,8′ | |
| **Thị sai Mặt Trăng** | địa tâm | **61′** | tại TP.HCM; Mặt Trăng lệch hai lần đường kính của nó |
| Hành tinh (chỉ dùng trong «Bay vào vũ trụ») | phần tử Kepler JPL, bảng 1 | Sao Mộc 9,9′, **Sao Thổ 22′**, các hành tinh khác 1–4′ | thiếu nhiễu loạn Mộc–Thổ |

Ở khung nhìn 3D khoảng 600 px, 1 px tương ứng khoảng 0,3°, nên mắt chưa thấy phần lớn các sai số này. Nhưng chúng lộ ra ở ba chỗ:
1. **số đọc**: người dùng so với Stellarium sẽ thấy α của Polaris lệch tới 0,4°;
2. **Mặt Trăng**: lệch 1° là thấy được bằng mắt;
3. **giờ mọc lặn**: lệch vài phút.

**Tốc độ không phải vấn đề.** Thời gian mỗi lần gọi, đo trên Node:

| Hàm | µs |
|---|---|
| `sunPosition` (lõi hiện tại) | 0,11 |
| `moonGeo` (lõi hiện tại) | 0,69 |
| engine: `GeoVector(Sun)` | 2,2 |
| engine: `GeoMoon` | 4,6 |
| engine: `GeoVector(Mars)` | 5,3 |
| engine: `Equator(Moon, tâm người quan sát, của ngày)` | 5,4 |
| engine: `Rotation_EQJ_EQD` (tuế sai + chương động) | 0,24 |

Tính trọn Mặt Trời, Mặt Trăng và 7 hành tinh bằng engine mất khoảng 45 µs, tức 0,3% của một khung hình 16 ms. Trên một máy chậm gấp 10 lần vẫn dưới 0,5 ms.

Cái nặng thật sự là **dung lượng tải** và **cách vẽ**, không phải phép tính thiên văn.

## 3. Stellarium làm gì

Theo chương độ chính xác của sổ tay Stellarium ([app_accuracy.tex](https://sources.debian.org/src/stellarium/25.4-1/guide/app_accuracy.tex), [ghi chú phát hành 0.14.0](https://launchpad.net/stellarium/0.14/0.14.0)):
- **Một đồng hồ duy nhất:** ngày Julius theo UT và TT, với ΔT chọn được.
- **Trục Trái Đất:** tuế sai IAU 2006 bản dài hạn của Vondrák (2011, 2012) và chương động IAU 2000B. Chương động chỉ áp dụng trong khoảng 1500–2500.
- **Hành tinh:** VSOP87 (khoảng 1″), có thể thay bằng JPL DE430/431/440/441.
- **Hiệu ứng nhìn:** khúc xạ, tắt dần (extinction) và độ sáng nền trời theo khí quyển.

So với AstroSphere:

| Lớp | Stellarium | AstroSphere đã có | Còn thiếu |
|---|---|---|---|
| Thang thời gian UTC→UT→TT, ΔT | có | `deltaT` (Espenak & Meeus) trong `astro/history.ts` | dùng nó trong khung nhìn chính |
| Tuế sai | Vondrák 2011 | IAU 2006 trong `astro/history.ts` | dùng nó trong khung nhìn chính |
| Chương động | IAU 2000B | — | 4 số hạng là đủ (sai khoảng 0,5″) |
| Quang sai năm | có | — | 20″; có thể bỏ qua |
| Chuyển động riêng | có | `data/motion.ts` (cần `hip-motion.json`) | áp một lần cho mỗi năm |
| Mặt Trời, Mặt Trăng, hành tinh | VSOP87 / DE | engine trong gói lười của «Bầu trời xưa» | đưa vào khung nhìn chính |
| Thị sai tại chỗ người quan sát | có | engine có | đưa vào khung nhìn chính |
| Khúc xạ | có (theo nhiệt độ, áp suất) | — | công thức Saemundsson, vài phép tính |
| Tắt dần, nền trời chạng vạng | có | — | giai đoạn sau |

Không cần chép cả Stellarium. AstroSphere đã có sẵn khoảng 70% lõi (ΔT, tuế sai, lịch, chuyển động riêng, engine), nhưng các phần đó đang nằm riêng trong «Bầu trời xưa» và «Chuyện trời Việt».

## 4. Thiết kế đề xuất

### 4.1 Một đồng hồ chính

Thêm vào `AppState` một thời điểm tuyệt đối:

```ts
/** Thời điểm mô phỏng: mili giây UTC (như Date.getTime()). Nguồn duy nhất của thời gian. */
t: number;
/** 'teach' = mô hình quay như hiện nay; 'sky' = trời thật. */
clock: 'teach' | 'sky';
/** Hệ số thời gian ở chế độ 'sky': 1 = thời gian thật; âm = chạy lùi. */
timeScale: number;
```

- `gst` trở thành **giá trị suy ra** từ `t` (GMST cộng phương trình điểm xuân phân, giữ liên tục để vết sao vẫn tính được quãng đã quay).
- `sunDate` cũng suy ra từ `t`: Mặt Trời đi đúng theo giờ, không còn đứng ở 12h.
- Kéo thanh «Giờ thiên văn» ở chế độ `teach` vẫn đổi `t` theo đúng tỉ lệ ngày thiên văn, nên mọi bài học và bài «Ôn tập» giữ nguyên hành vi.

**Chạy 1×:**
- `Animator` cộng `dt × timeScale` vào `t`.
- Ở 1×, `t` được neo vào `Date.now()` lúc bắt đầu và đồng bộ lại khi tab hiện trở lại (`visibilitychange`), nên không trôi dù vòng lặp dừng khi tab ẩn.
- Ở 1×, khung nhìn chỉ cần vẽ lại khoảng 4 lần mỗi giây: bầu trời quay 0,25′ mỗi giây, nhỏ hơn 1 px. **Máy yếu có lợi**: chế độ trời thật nhẹ hơn cả hoạt ảnh hiện nay.

### 4.2 Một ma trận cho mọi ngôi sao

Vị trí sao trên GPU **giữ nguyên tọa độ J2000** (không tải lại bộ đệm). Mỗi khung hình CPU tính một ma trận 3×3:

```
M = Chân_trời(φ, LAST) · Chương_động(t) · Tuế_sai(t)
```

- Tuế sai và chương động chỉ tính lại khi `t` đổi quá 1 giờ (sai số khi giữ nguyên dưới 0,01″).
- Chi phí cho 1000 sao hay 100 000 sao là như nhau: một uniform.
- Cách này đúng với quy tắc «không cấp phát trong `frame()`» và «không `createBuffer` khi chạy».
- Chuyển động riêng: dịch vị trí sao **một lần** khi năm mô phỏng đổi quá 1 năm (dưới 1″/năm với hầu hết sao). Với 1000 sao, việc này mất dưới 1 ms.
- Quang sai năm (≤ 20″): bỏ qua và ghi rõ trong phần độ chính xác.

### 4.3 Khúc xạ ở vertex shader

Công thức Saemundsson (độ cao thật h, theo độ, ra phút cung):

```
R = 1.02 / tan(h + 10.3 / (h + 5.11))   ·   (P / 101) · (283 / (273 + T))
```

- Áp dụng trong shader của sao và nhãn, theo độ cao tính từ ma trận `M`, khoảng 10 phép tính mỗi đỉnh. Áp dụng ở CPU cho số đọc và giờ mọc lặn.
- Có công tắc «Khí quyển»: bật mặc định ở chế độ `sky`, tắt ở chế độ `teach`, vì bài học trên SGK dùng độ cao thật.
- Số đọc hiện cả «độ cao thật» lẫn «độ cao biểu kiến», như Stellarium.

### 4.4 Mặt Trời, Mặt Trăng, hành tinh: dùng chung engine

Có hai cách:

| | A. Dùng chung `astronomy-engine` (khuyên dùng) | B. Lõi tự viết, rút gọn |
|---|---|---|
| Độ chính xác | khoảng 1′ hoặc tốt hơn, đã kiểm thử | Mặt Trăng khoảng 10″ (Meeus đủ 60 số hạng), hành tinh 1–3′ (Kepler + nhiễu loạn) |
| Dung lượng | khoảng 30 kB gzip, đã có trong gói của «Bầu trời xưa», đã precache | khoảng 6–8 kB gzip |
| Công sức | ít: `history/bodies.ts` đã làm gần hết | nhiều: viết, kiểm thử, giữ đúng |
| Một nguồn sự thật | có: «Bầu trời xưa», «Chuyện trời Việt» và khung nhìn chính cùng số liệu | hai lõi phải giữ khớp nhau |

Cách A:
- Tách `history/bodies.ts` thành một gói lười chung `src/ephem/`. Gói này được nạp khi trình duyệt rảnh, sau khi cảnh đã hiện. Gói khởi động **không thêm byte nào**.
- Trong lúc gói chưa nạp xong (hoặc nạp lỗi khi ngoại tuyến), dùng `sunPosition` hiện có, quay về J2000, và ẩn Mặt Trăng và hành tinh.

Nhịp tính:
- Mặt Trăng: tính lại khi `t` đổi quá 10 s (nó đi khoảng 0,5″ mỗi giây).
- Hành tinh: tính lại khi `t` đổi quá 10 phút.
- Khi tua nhanh, nội suy tuyến tính giữa hai lần tính.

Ở mọi tốc độ, việc này tốn dưới 0,1 ms mỗi khung hình.

Thị sai tại chỗ người quan sát lấy từ engine (`Observer`). Nó quan trọng nhất cho Mặt Trăng.

### 4.5 Khung tọa độ nhất quán

**Mọi thiên thể vẽ trong cùng một khung J2000**, rồi quay một lần bằng `M`. Riêng Mặt Trời hiện đang tính theo khung của ngày: đổi nó về J2000, như vậy sửa luôn độ lệch 21′ so với sao. Đây là lỗi nên sửa trước tiên, kể cả khi chưa làm chế độ trời thật.

Số đọc hiện cả hai: «α, δ (J2000)» và «α, δ (của ngày)».

## 5. Độ chính xác nhắm tới, so với Stellarium

| Đại lượng | Bây giờ | Sau khi làm |
|---|---|---|
| Sao (α, δ của ngày) | 23′ | < 0,5′ (bỏ quang sai) |
| Độ cao gần chân trời | 29′ | < 1′ (khúc xạ chuẩn) |
| Mặt Trời | 21–42′ | < 0,5′ |
| Mặt Trăng (tại chỗ người quan sát) | không có trong khung nhìn chính (lệch khoảng 1° nếu dùng `moonGeo`) | < 1′ |
| Hành tinh | không có trong khung nhìn chính | khoảng 1′ |
| Giờ mọc lặn | 2–3 phút | < 1 phút (ngoài sai khác do khí quyển thật) |

## 6. Chi phí cho máy yếu

| Hạng mục | Chi phí |
|---|---|
| Gói khởi động | +0 kB: mã mới nằm trong `scene/boot` và gói `ephem` lười. Ma trận tuế sai và chương động khoảng 1,5 kB gzip, cũng đặt trong `scene/boot` |
| Gói `ephem` | khoảng 30 kB gzip, nạp khi rảnh, precache một lần (đã có sẵn, chỉ dời chỗ) |
| CPU mỗi khung hình | khoảng 1 µs cho ma trận, dưới 0,1 ms cho thiên thể theo nhịp |
| GPU | thêm khoảng 10 phép tính mỗi đỉnh cho khúc xạ |
| Ở 1× | chỉ vẽ lại khoảng 4 Hz nếu người dùng không kéo |

Ngân sách FPS (≥ 50 FPS với khoảng 1000 sao) không bị ảnh hưởng.

## 7. Lộ trình

**Bước 0: sửa lỗi nhất quán (nhỏ, làm ngay được).**
- Mặt Trời vẽ trong khung J2000, theo đúng giờ (dùng `gst` và `sunDate` để suy ra thời điểm, như `scene/flight/boot.ts` đã làm).
- Kiểm thử: góc giữa Mặt Trời và một sao gần hoàng đạo khớp engine trong 1′.

**Bước 1: đồng hồ chính (`t`) và chế độ `sky`.**
- Thêm `t`, `clock`, `timeScale` vào state; `gst` và `sunDate` suy ra từ đó.
- Thêm nút «Bây giờ · 1×» và các mức tua.
- Mọi UAT ở chế độ `teach` phải giữ nguyên kết quả.
- Kiểm thử: `gst(t)` khớp `SiderealTime` của engine trong 0,1 s; đi tới đi lui không trôi.

**Bước 2: ma trận tuế sai + chương động + khúc xạ.**
- Dời `precessionMatrix` từ `astro/history.ts` sang một file dùng chung, rồi thêm chương động 4 số hạng (`astro/nutation.ts`) và khúc xạ (`astro/refraction.ts`).
- Áp ma trận trong `skyLayer` và `horizonLayer`; công tắc «Khí quyển».
- Kiểm thử: 20 sao sáng ở 1900, 2026, 2100 khớp `Equator(…, ofdate)` của engine trong 0,5′, và độ cao biểu kiến khớp `Horizon(…, 'normal')`.

**Bước 3: Mặt Trăng và hành tinh trong khung nhìn chính.**
- Gói `src/ephem/` dùng chung với «Bầu trời xưa» và «Chuyện trời Việt».
- Lớp vẽ: đĩa Mặt Trăng có pha, 5 hành tinh thấy bằng mắt thường.
- Mỗi thiên thể có bảng thông tin và giờ mọc lặn.
- Ngân sách dung lượng: kiểm bằng `bundle-size.mjs`.

**Bước 4 (tùy chọn): như Stellarium hơn.**
- Tắt dần theo khối khí (sao mờ gần chân trời), nền trời chạng vạng theo độ cao Mặt Trời, cấp sao giới hạn theo nền trời.
- Thêm sao tới cấp 6,5 bằng `stars.bin` của «Chuyện trời Việt» (đã có, vẽ bằng GPU).

## 8. Cần quyết định

1. **Engine dùng chung (A) hay lõi tự viết (B)?** Bản này khuyên A.
2. **Chế độ mặc định khi mở app:** giữ cảnh quay chậm như hiện nay, hay mở vào «trời thật lúc này»?
3. **Khúc xạ ở chế độ `teach`:** tắt (đúng với SGK), hay cho người dùng tự bật?

## 9. Đã làm

Ba câu hỏi ở mục 8 chọn theo khuyến nghị: engine dùng chung (A); app vẫn mở ở «Mô hình»; khúc xạ chỉ có ở «Trời thật» (hộp «Khí quyển», bật sẵn).

**Trạng thái và đồng hồ** (`src/state.ts`, `src/skyClock.ts`, `src/animator.ts`)
- `clock: 'teach' | 'sky'`, `time` (ms UTC), `timeScale` (1, 60, 600, 3600, 86 400; âm là chạy lùi), `live` (bám đồng hồ máy), `tz` (phút).
- Ở «Trời thật», `gst` = GAST liên tục và `sunDate` = ngày của `time` theo múi giờ; kéo giờ thiên văn, «±1 giờ», đổi ngày đều đổi `time`.
- Khi `live`, vòng lặp chỉ đọc `Date.now()` khi sang giây mới.

**Toán** (`src/astro/`, kiểm thử với astronomy-engine trong `apparent.test.ts`)
- `precession.ts` (tách từ `history.ts`), `nutation.ts` (4 số hạng, GAST, ma trận N·P), `apparent.ts` (khúc xạ Sæmundsson, khối khí, Mặt Trời J2000).
- Sai số đo được: chương động < 1″, GAST < 0,05 s, sao của ngày < 0,5′ (1900–2100), khúc xạ < 0,3′, Mặt Trời < 1,5′, giờ Mặt Trời mọc < 1 phút.
- `riseSet` nhận độ cao chân trời h₀ (−0,5667°, Mặt Trời −0,8333°).

**Khung nhìn** (`src/scene/`)
- Mọi vật lưu ở J2000. Nhóm `rot` = chân trời · Rz(−LAST) · (N·P); các vòng vẽ theo xích đạo của ngày (vòng giờ 0h, lưới xích đạo, đường đi trong ngày của Mặt Trời, vết sao) nằm trong nhóm con `dateFrame` = (N·P)ᵀ.
- Khúc xạ của sao làm ở vertex shader; Mặt Trời, thiên thể và vòng chọn làm trên CPU.
- Nhãn và đường chòm sao không khúc xạ (lệch ≤ 0,5° sát chân trời).
- Giản đồ chân trời có thêm độ tắt dần theo khối khí (k = 0,2) và làm mờ sao ban ngày.
- Mặt Trăng là quả cầu có pha (12 % ánh sáng tro). Khi máy quay ở ngoài mái vòm, shader lấy đối xứng nửa quay ra ngoài, nên pha luôn là pha người ở tâm thấy.
- Năm hành tinh là chấm màu có nhãn, chọn được (`Selection` kiểu `body`).

**Gói tải** (khác đề xuất ở mục 6)
- Gói khởi động không còn chỗ cho 1,5 kB. Đổi tên sao trong `stars.json` sang hai mảng song song với `hip` bớt được 4,4 kB.
- Phần chỉ cần ở «Trời thật» (`src/skyRuntime.ts`: chương động, GAST, giờ mọc lặn theo đồng hồ, chi tiết Mặt Trăng và hành tinh, astronomy-engine qua `history/bodies.ts`) tải khi vào chế độ này lần đầu, khoảng 27 kB gzip, dùng chung với «Bầu trời xưa».
- Bảng điều khiển «Trời thật» của chế độ Đầy đủ (`src/ui/skyPanel.ts`, chữ trong `skyPanel.*.json`) cũng tải lười.
- Trước khi gói tải xong (khoảng 0,1 s): `gst` dùng GMST, ma trận của ngày chỉ có tuế sai. Khi tải xong, `resyncClock()` tính lại.
- Gói khởi động sau khi làm: 89,9/90 kB.

**Giao diện**
- Công tắc «Mô hình | Trời thật» ở bảng Hoạt ảnh và dải Cơ bản.
- Bảng «Trời thật» có: đồng hồ, ô ngày giờ (1900–2100), «Bây giờ», mức tua, «Chạy lùi», múi giờ, «Khí quyển», «Mặt Trăng và năm hành tinh».
- Thẻ thông tin có thêm α, δ J2000. Ở «Trời thật», giờ mọc, qua kinh tuyến và lặn hiện theo đồng hồ (vật di chuyển được lặp bốn lần).
- Ở chế độ Cơ bản, «Chậm» nghĩa là «bây giờ, 1×», «Nhanh» nghĩa là 3600×.

**Chưa làm**
- Quang sai năm (20″) và chuyển động riêng của sao trong khung nhìn chính.
- Sao tới cấp 6,5 (`stars.bin`).
- Cấp sao giới hạn theo độ sáng nền trời.
- Áp suất và nhiệt độ do người dùng nhập.

## Phụ lục: cách đo

Script đo nằm ngoài kho mã. Script đóng gói các file `src/astro/*.ts` bằng `rolldown`, rồi so từng hàm với `astronomy-engine` 2.1.19, cứ khoảng 3,7 ngày lấy một mẫu, trong khoảng 1900–2100. Riêng phép đo thị sai lấy 30 ngày tại TP.HCM (10,8° B, 106,7° Đ). Tốc độ đo trên Node 26 bằng `performance.now()`.
