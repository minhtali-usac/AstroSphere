# «Chuyện trời Việt»: giữ toàn bộ bản quyền

**Tiếng Việt** · [English](#english)

Bản quyền © 2026 CLB Thiên văn USAC (Trường ĐH Khoa học Tự nhiên – ĐHQG TP.HCM). Giữ toàn bộ bản quyền.

Tính năng «Chuyện trời Việt» (tiếng Anh: «Vietnamese Sky Stories») **không** thuộc giấy phép MIT trong [`LICENSE`](LICENSE), và cũng **không** thuộc giấy phép CC BY-NC-SA 4.0 trong [`LICENSE-CONTENT.md`](LICENSE-CONTENT.md). Mã nguồn của tính năng này được công khai **chỉ để xem**.

## Bạn được làm gì

- Đọc mã nguồn và tài liệu của tính năng này trên kho mã.
- Dùng tính năng này bên trong AstroSphere, tại <https://astrosphere.clbtvusac.com> hoặc trên bản ứng dụng đã cài (PWA).
- Chia sẻ đường dẫn tới hành trình và từng chặng.

## Bạn không được làm gì

Nếu chưa có sự đồng ý bằng văn bản của CLB Thiên văn USAC, bạn **không được**:

1. sao chép tính năng này, toàn bộ hay từng phần: mã, lời kể, lời giảng giải, giọng đọc, hình vẽ, bối cảnh, kịch bản chặng;
2. sửa đổi, chỉnh sửa, dịch hay làm bản phái sinh từ tính năng này;
3. dùng tính năng này hay bất kỳ phần nào của nó bên ngoài AstroSphere, kể cả trong một bản fork, một ứng dụng hay trang web khác, một bài giảng, video hay ấn phẩm;
4. phân phối lại, bán, cho thuê hay đưa lên máy chủ khác.

Tính năng gửi yêu cầu sửa (pull request) vào kho của AstroSphere không mở rộng các quyền trên. Điều khoản của GitHub cho phép người dùng xem và fork kho công khai trên GitHub, nhưng một bản fork không cho bạn quyền dùng, sửa hay phát hành tính năng này.

## Phạm vi

Giấy phép này áp dụng cho:

- `src/story/`, `src/scene/story/`;
- `src/ui/story.ts`, `src/seo/story.ts`, `src/seo/story.test.ts`;
- `src/i18n/story.vi.json`, `src/i18n/story.en.json`, `src/i18n/storyGuide.vi.json`, `src/i18n/storyGuide.en.json`;
- `src/data/storyVoice.json`, `src/assets/story/` (giọng đọc trong `voice/`, hình Thần Nông và Sao Vịt…);
- `public/shots/chuyen-troi-viet/`;
- `scripts/build-story-sky.py`, `scripts/build-story-voice.py`, `scripts/capture-story-cards.mjs`;
- `docs/redesign/uat/story.mjs`, `docs/redesign/uat/story-links.mjs`, cùng mọi tài liệu `docs/chuyen-troi-viet-*`.

**Ngoại lệ:** các thành phần của bên thứ ba vẫn giữ giấy phép gốc của chúng, xem [`THIRD-PARTY-NOTICES.md`](THIRD-PARTY-NOTICES.md) và chú thích trong ứng dụng. Các thành phần này gồm ảnh của NASA, ảnh và bản quét từ Wikimedia Commons, cùng dữ liệu Ngân Hà và sao mờ dựng từ d3-celestial. Mã dùng chung với phần khác của AstroSphere, như `src/history/` và `src/scene/history/`, vẫn theo giấy phép MIT.

Mọi đề nghị cấp phép, xin liên hệ CLB: clb.usac@gmail.com.

---

## English

Copyright © 2026 USAC Astronomy Club (University of Science, VNU-HCM). All rights reserved.

The «Chuyện trời Việt» feature («Vietnamese Sky Stories») is **not** covered by the MIT license in [`LICENSE`](LICENSE), and it is **not** covered by the CC BY-NC-SA 4.0 license in [`LICENSE-CONTENT.md`](LICENSE-CONTENT.md). Its source is published **for viewing only**.

You may:

- read its source code and documentation in the repository;
- use the feature inside AstroSphere, at <https://astrosphere.clbtvusac.com> or in the installed app (PWA);
- share links to the journey and to its stops.

Without the club's written permission, you may **not**:

1. copy any part of it: code, narration, explanations, voice recordings, artwork, scenes or stop scripts;
2. modify it, translate it or make derivative works from it;
3. use any part of it outside AstroSphere, including in a fork, another app or website, a lesson, a video or a publication;
4. redistribute, sell, rent or host it elsewhere.

Being able to open pull requests does not grant these rights. GitHub's terms allow users to view and fork public repositories on GitHub, but a fork gives no right to use, modify or publish this feature.

The scope is the same list of files as in the Vietnamese section above. Third-party materials keep their own licenses: NASA images, Wikimedia Commons photographs and scans, and the Milky Way and faint-star data derived from d3-celestial (see [`THIRD-PARTY-NOTICES.md`](THIRD-PARTY-NOTICES.md)). Code shared with the rest of AstroSphere, such as `src/history/` and `src/scene/history/`, stays under MIT.

Licensing requests: clb.usac@gmail.com.
