// Danh sách ảnh minh họa của sổ tay và cách chụp chúng từ chính ứng dụng (bản build, `vite preview`).
//
// Mỗi ảnh: dựng trạng thái (chế độ, kích thước màn hình, các thao tác bấm), rồi vẽ chú thích lên trang trước khi chụp:
// một khung cam quanh điều khiển và một huy hiệu số. Lớp chú thích là một phần tử `popover` nên nằm trên cả các hộp
// thoại gốc (`<dialog>` mở bằng showModal). Danh sách số → nhãn được ghi vào img/shots.json để build.mjs in phần chú
// giải dưới mỗi hình; một điều khiển không tìm thấy thì bị bỏ qua (và báo trong log), nên số trên ảnh luôn khớp chú giải.
//
// Mỗi dấu (mark): { sel | text, within?, label, pos?, pad? }
//   sel    bộ chọn CSS (lấy phần tử đầu tiên đang hiện);
//   text   chữ chính xác của phần tử (lấy phần tử nhỏ nhất có đúng chữ đó, ví dụ nhãn trong cảnh 3D);
//   within giới hạn tìm kiếm trong một phần tử;
//   pos    chỗ đặt huy hiệu so với khung: tl, tr, bl, br, l, r, t, b (mặc định tl);
//   pad    khoảng hở giữa khung và phần tử (px).

import { writeFileSync, mkdirSync } from 'node:fs';
import { resolve } from 'node:path';

const DESKTOP = { width: 1720, height: 1000 };
const TALL = { width: 1720, height: 1500 };

/** Ghi vào localStorage trước khi trang chạy. */
function initScript({ mode, hello, hint, historyIntro }) {
  try {
    localStorage.setItem('astrosphere.mode.v1', JSON.stringify(mode));
    if (hello) localStorage.setItem('astrosphere.guide.v1', JSON.stringify({ hello: true }));
    if (hint) localStorage.setItem('astrosphere.hint.v1', JSON.stringify(true));
    if (historyIntro) localStorage.setItem('astrosphere.history.v1', JSON.stringify({ intro: true }));
  } catch {
    /* bộ nhớ bị chặn */
  }
}

const wait = (page, ms) => page.waitForTimeout(ms);
const click = async (page, sel) => {
  await page.locator(sel).first().click();
  await wait(page, 500);
};
const clickText = async (page, within, text) => {
  await page.locator(within).getByText(text, { exact: true }).first().click();
  await wait(page, 500);
};
/** Mở bảng điều khiển (bố cục tập trung) và chọn một thẻ. */
const openPanel = async (page, key) => {
  if ((await page.locator('.focus-toggle--panels').getAttribute('aria-expanded')) !== 'true') await click(page, '.focus-toggle--panels');
  await click(page, `.paneltabs [data-panel=${key}]`);
};
const openSgk = async (page) => {
  await page.goto(`${page.__base}/?quality=fixed&codex=sgk`);
  await page.waitForSelector('.sgk-hub', { timeout: 60000 });
  await wait(page, 1200);
};

/**
 * Các ảnh. `clip`: bộ chọn của vùng cần chụp (bỏ trống = cả màn hình); `margin`: phần thêm quanh vùng đó (px).
 * `setup(page)`: các thao tác trước khi chụp.
 */
export const SHOTS = [
  // ------------------------------------------------------------------------------------ Bố cục, chế độ
  {
    id: 'bia',
    mode: 'full',
    viewport: { width: 1600, height: 900 },
    scale: 1.25,
    marks: [],
  },
  {
    id: 'tong-quan-day-du',
    mode: 'full',
    marks: [
      { sel: '.brand', label: 'Logo CLB Thiên văn USAC, logo nhóm STELLAR và tên ứng dụng', pos: 'b' },
      { sel: '[data-guide=mode]', label: 'Công tắc chế độ «Cơ bản | Đầy đủ»', pos: 'b' },
      { sel: '[data-guide=language]', label: 'Nút đổi ngôn ngữ «EN»', pos: 'b' },
      { sel: '.topbar__actions', label: 'Thanh công cụ chính', pos: 'bl' },
      { sel: '#view-horizon .view__head', label: 'Khung nhìn «Giản đồ chân trời»', pos: 'l' },
      { sel: '#view-sphere .view__head', label: 'Khung nhìn «Thiên cầu»', pos: 'l' },
      { sel: '.infocard', label: 'Thẻ thông tin của thiên thể đang chọn', pos: 'l' },
      { sel: '.view__key', label: 'Dòng cốt lõi: vĩ độ φ và độ cao thiên cực', pos: 'tl' },
      { sel: '.legend', label: 'Chú giải màu', pos: 'tr' },
      { sel: '.focus-toggle--data', label: 'Nút «Số liệu» và dải số liệu thu gọn', pos: 'tr' },
      { sel: '.focus-toggle--panels', label: 'Nút «Bảng điều khiển»', pos: 't' },
      { sel: '.guide-avatar', label: 'Usui-chan: bấm để bật chế độ giải thích', pos: 'l' },
    ],
  },
  {
    id: 'thanh-cong-cu',
    mode: 'full',
    clip: '.topbar',
    margin: { top: 4, right: 8, bottom: 40, left: 8 },
    marks: [
      { sel: '[data-guide=mode]', label: 'Cơ bản | Đầy đủ', pos: 'b' },
      { sel: '[data-guide=language]', label: 'EN (đổi sang tiếng Anh)', pos: 'b' },
      { sel: '[data-guide=learn]', label: 'Ôn tập', pos: 'b' },
      { sel: '[data-guide=present]', label: 'Trình chiếu', pos: 'b' },
      { sel: '[data-guide=reset]', label: 'Đặt lại', pos: 'b' },
      { sel: '[data-guide=codex]', label: 'USACodex (con số: mục mới chưa đọc)', pos: 'b' },
      { sel: '[data-guide=handbook]', label: 'Sổ tay (mở thẻ mới)', pos: 'b' },
      { sel: '[data-guide=flight]', label: 'Bay vào vũ trụ', pos: 'b' },
      { sel: '[data-guide=history]', label: 'Bầu trời xưa', pos: 'b' },
      { sel: '[data-guide=help]', label: 'Trợ giúp', pos: 'b' },
      { sel: '[data-guide=about]', label: 'Giới thiệu', pos: 'b' },
    ],
  },
  {
    id: 'che-do-co-ban',
    mode: 'simple',
    hint: false,
    marks: [
      { sel: '#simple-cue', label: 'Lời nhắc đầu tiên: bấm vào một ngôi sao', pos: 'l' },
      { sel: '[data-guide=simplePlaces]', label: '«1. Bạn đứng ở đâu?»: các nơi chọn nhanh', pos: 'l' },
      { sel: '[data-guide=simpleLat]', label: 'Thanh trượt «Vĩ độ»', pos: 'l' },
      { sel: '[data-guide=simplePlay]', label: 'Nút «▶ Bắt đầu» / «⏸ Tạm dừng»', pos: 'l' },
      { sel: '[data-guide=simpleSpeed]', label: 'Tốc độ «Chậm» / «Nhanh»', pos: 'r' },
      { sel: '.simple .checks', label: '«3. Hiện trên bầu trời»: trục quay, xích đạo trời, tô màu vùng mọc – lặn, hình vẽ chòm sao', pos: 'l' },
      { sel: '.infocard', label: 'Thẻ thông tin (ở chế độ Cơ bản nằm trong dải điều khiển)', pos: 'l' },
      { sel: '.simple__more', label: 'Gợi ý chuyển sang «Đầy đủ»', pos: 'l' },
      { sel: '[data-guide=firstPerson]', label: 'Nhìn từ người quan sát', pos: 'b' },
      { sel: '#view-horizon [data-guide=resetCamera]', label: 'Góc nhìn mặc định', pos: 'b' },
    ],
  },
  {
    id: 'dien-thoai-co-ban',
    mode: 'simple',
    viewport: { width: 390, height: 844 },
    scale: 2,
    mobile: true,
    marks: [],
  },
  {
    id: 'dien-thoai-day-du',
    mode: 'full',
    viewport: { width: 390, height: 844 },
    scale: 2,
    mobile: true,
    marks: [],
  },
  // ------------------------------------------------------------------------------------ Hai khung nhìn
  {
    id: 'khung-chan-troi',
    mode: 'full',
    clip: '#view-horizon',
    margin: 6,
    marks: [
      { text: 'Thiên đỉnh', within: '#view-horizon', label: 'Thiên đỉnh: điểm ngay trên đầu', pos: 'l' },
      { text: 'Thiên cực Bắc', within: '#view-horizon', label: 'Thiên cực Bắc (trục thiên cực màu xanh lam chĩa vào đây)', pos: 'l' },
      { text: 'Polaris', within: '#view-horizon', label: 'Polaris, đang được chọn (vòng trắng)', pos: 'r' },
      { text: 'Xích đạo trời', within: '#view-horizon', label: 'Xích đạo trời (vàng)', pos: 't' },
      { text: 'B', within: '#view-horizon', label: 'Các hướng B, Đ, N, T trên đường chân trời (xanh lá)', pos: 'r' },
      { sel: '#view-horizon [data-guide=firstPerson]', label: 'Nhìn từ người quan sát', pos: 'b' },
      { sel: '#view-horizon [data-guide=resetCamera]', label: 'Góc nhìn mặc định (phím C)', pos: 'b' },
      { sel: '#view-horizon .view__key', label: 'Dòng cốt lõi φ = độ cao thiên cực', pos: 't' },
      { sel: '#view-horizon .view__hint', label: 'Dòng gợi ý thao tác', pos: 't' },
    ],
  },
  {
    id: 'khung-thien-cau',
    mode: 'full',
    clip: '#view-sphere',
    margin: 6,
    marks: [
      { text: 'Thiên cực Bắc', within: '#view-sphere', label: 'Thiên cực Bắc', pos: 'l' },
      { text: 'Người quan sát', within: '#view-sphere', label: 'Người quan sát (chấm trắng trên Trái Đất)', pos: 'tr' },
      { text: 'Xích đạo trời', within: '#view-sphere', label: 'Xích đạo trời', pos: 'b' },
      { text: 'Thiên đỉnh', within: '#view-sphere', label: 'Thiên đỉnh của người quan sát', pos: 'l' },
      { sel: '#view-sphere [data-guide=resetCamera]', label: 'Góc nhìn mặc định', pos: 'l' },
    ],
  },
  {
    id: 'nhin-tu-nguoi-quan-sat',
    mode: 'full',
    clip: '#view-horizon',
    margin: 6,
    setup: async (page) => {
      await click(page, '#view-horizon [data-guide=firstPerson]');
      await wait(page, 1500);
    },
    marks: [{ sel: '#view-horizon [data-guide=firstPerson]', label: 'Nút đang bật (viền cam): bấm lần nữa để ra ngoài', pos: 'b' }],
  },
  {
    id: 'the-thong-tin',
    mode: 'full',
    viewport: TALL,
    clip: '.infocard',
    margin: { top: 16, right: 16, bottom: 12, left: 44 },
    setup: async (page) => {
      // Thẻ hẹp ở góc khung thiên cầu: cho nó rộng ra để đọc được hết các dòng.
      await page.addStyleTag({ content: '.infocard{width:360px!important;max-height:none!important}' });
      await click(page, '[data-guide=infoCollapse]');
      await wait(page, 600);
    },
    marks: [
      { sel: '.infocard__head', label: 'Thanh tiêu đề: tên thiên thể (kéo để dời thẻ)', pos: 'l' },
      { sel: '[data-guide=infoCollapse]', label: 'Thu gọn / Chi tiết', pos: 'b' },
      { sel: '[data-guide=infoClose]', label: 'Đóng thẻ (bỏ chọn)', pos: 'b' },
      { sel: '[data-guide=infoFly]', label: 'Bay tới', pos: 'l' },
      { text: 'Hệ tọa độ xích đạo', within: '.infocard', label: 'Hệ tọa độ xích đạo: α, δ, H', pos: 'l' },
      { text: 'Hệ tọa độ chân trời', within: '.infocard', label: 'Hệ tọa độ chân trời: A, h', pos: 'l' },
      { text: 'Mọc – lặn', within: '.infocard', label: 'Mọc – lặn: trạng thái, giờ mọc, qua kinh tuyến, lặn', pos: 'l' },
      { sel: '.infocard .term', label: 'Dấu ? mở mục giải thích trong USACodex', pos: 'tr' },
    ],
  },
  {
    id: 'dai-so-lieu',
    mode: 'full',
    clip: '.focusbar',
    margin: { top: 36, right: 6, bottom: 6, left: 6 },
    setup: async (page) => {
      await click(page, '.focus-toggle--data');
      await wait(page, 600);
    },
    marks: [
      { sel: '.focus-toggle--data', label: 'Nút «Số liệu» (đang mở)', pos: 't' },
      { sel: '[data-guide=dataLat]', label: 'Vĩ độ', pos: 't' },
      { sel: '[data-guide=dataPole]', label: 'Độ cao thiên cực', pos: 't' },
      { sel: '[data-guide=dataIncl]', label: 'Góc xích đạo trời – chân trời', pos: 't' },
      { sel: '[data-guide=dataLon]', label: 'Kinh độ', pos: 't' },
      { sel: '[data-guide=dataLst]', label: 'Giờ thiên văn (LST)', pos: 't' },
      { sel: '[data-guide=dataGst]', label: 'Giờ Greenwich (GST)', pos: 't' },
      { sel: '[data-guide=dataSelected]', label: 'Đối tượng đang chọn', pos: 't' },
    ],
  },
  // ------------------------------------------------------------------------------------ Bảng điều khiển
  {
    id: 'bang-vi-tri',
    mode: 'full',
    viewport: TALL,
    clip: '#panels',
    margin: { top: 8, right: 8, bottom: 8, left: 40 },
    setup: (page) => openPanel(page, 'location'),
    marks: [
      { sel: '.paneltabs', label: 'Bốn thẻ: Vị trí, Hoạt ảnh, Hiển thị, Sao', pos: 'l' },
      { sel: '[data-guide=latLonInput]', label: 'Ô «Vĩ độ», «Kinh độ» và hộp chọn Bắc/Nam, Đông/Tây', pos: 'l' },
      { sel: '[data-guide=latSlider]', label: 'Thanh «Kéo vĩ độ»', pos: 'l' },
      { sel: '#pole-line', label: 'Dòng «Thiên cực … cao … — đúng bằng vĩ độ của bạn»', pos: 'l' },
      { sel: '[data-guide=worldMap]', label: 'Bản đồ thế giới: bấm hoặc kéo để chọn nơi', pos: 'l' },
      { sel: '#panel-location fieldset', label: 'Nhóm «Việt Nam»', pos: 'l' },
      { sel: '#panel-location fieldset + fieldset', label: 'Nhóm «Trường hợp đặc biệt»', pos: 'l' },
    ],
  },
  {
    id: 'bang-hoat-anh',
    mode: 'full',
    viewport: TALL,
    clip: '#panels',
    margin: { top: 8, right: 8, bottom: 8, left: 40 },
    setup: (page) => openPanel(page, 'animation'),
    marks: [
      { sel: '[data-guide=play]', label: 'Nút «▶ Bắt đầu» / «⏸ Tạm dừng» (phím cách)', pos: 'l' },
      { sel: '[data-guide=animMode]', label: 'Chế độ chạy', pos: 'r' },
      { sel: '[data-guide=lstSlider]', label: 'Thanh «Giờ thiên văn (LST)»', pos: 'l' },
      { sel: '[data-guide=stepHour]', label: '«◀ 1 giờ», «1 giờ ▶», «Bây giờ»', pos: 'l' },
      { sel: '[data-guide=rate]', label: 'Thanh «Tốc độ»', pos: 'l' },
      { sel: '#panel-animation .note', label: 'Ghi chú về ngày thiên văn', pos: 'l' },
    ],
  },
  {
    id: 'bang-hien-thi',
    mode: 'full',
    viewport: TALL,
    clip: '#panels',
    margin: { top: 8, right: 8, bottom: 8, left: 40 },
    setup: (page) => openPanel(page, 'display'),
    marks: [
      { sel: 'details[data-group=sky] > summary', label: 'Tiêu đề nhóm (bấm để mở / đóng)', pos: 'l' },
      { sel: 'details[data-group=sky] .checks label', label: 'Hộp kiểm có ô màu (màu của đường trong cảnh)', pos: 'l' },
      { sel: 'details[data-group=sky] .term', label: 'Dấu ?: mở mục giải thích trong USACodex', pos: 'r' },
      { sel: 'details[data-group=horizon] > summary', label: '«Chân trời của bạn»', pos: 'l' },
      { sel: 'details[data-group=coords] > summary', label: '«Hai hệ tọa độ»', pos: 'l' },
      { sel: 'details[data-group=riseSet] > summary', label: '«Mọc – lặn»', pos: 'l' },
      { sel: 'details[data-group=extra] > summary', label: '«Mở rộng»', pos: 'l' },
      { sel: 'details[data-group=labels] > summary', label: '«Nhãn»', pos: 'l' },
    ],
  },
  {
    id: 'bang-hien-thi-mo-rong',
    mode: 'full',
    viewport: TALL,
    clip: '#panels',
    margin: { top: 8, right: 8, bottom: 8, left: 40 },
    setup: async (page) => {
      await openPanel(page, 'display');
      await click(page, 'details[data-group=sky] > summary');
      await click(page, 'details[data-group=extra] > summary');
      await clickText(page, 'details[data-group=extra]', 'Hạ chí');
      await click(page, 'details[data-group=labels] > summary');
    },
    marks: [
      { text: 'Hoàng đạo', within: 'details[data-group=extra]', label: 'Hoàng đạo', pos: 'l' },
      { text: 'Mặt Trời theo ngày', within: 'details[data-group=extra]', label: 'Mặt Trời theo ngày', pos: 'l' },
      { text: 'Thiên thể sâu (Messier, NGC)', within: 'details[data-group=extra]', label: 'Thiên thể sâu (Messier, NGC)', pos: 'l' },
      { sel: '#sun-date', label: 'Ô «Ngày (vị trí Mặt Trời)»', pos: 'l' },
      { sel: 'details[data-group=extra] .chips', label: 'Xuân phân, Hạ chí, Thu phân, Đông chí', pos: 'l' },
      { sel: 'details[data-group=extra] p.hint', label: 'Xích vĩ Mặt Trời và độ dài ban ngày', pos: 'l' },
      { sel: 'details[data-group=extra] [data-guide=catalog]', label: '«📋 Bảng tra cứu thiên thể»', pos: 'l' },
      { sel: 'details[data-group=labels] .checks', label: '«Hiện nhãn» và năm loại nhãn', pos: 'l' },
    ],
  },
  {
    id: 'bang-sao',
    mode: 'full',
    viewport: TALL,
    clip: '#panels',
    margin: { top: 8, right: 8, bottom: 8, left: 40 },
    setup: async (page) => {
      await openPanel(page, 'stars');
      await click(page, '#panel-stars .btn--primary'); // «Thêm» chòm Ursa Major
    },
    marks: [
      { sel: '#tpl-select', label: 'Hộp chọn mẫu chòm sao', pos: 'l' },
      { text: 'Thêm', within: '#panel-stars', label: 'Nút «Thêm»', pos: 'r' },
      { sel: '.chips--figures', label: 'Chòm đã thêm (× để xóa)', pos: 'l' },
      { text: '+1 sao ngẫu nhiên', within: '#panel-stars', label: '«+1 sao ngẫu nhiên», «+10 sao ngẫu nhiên»', pos: 'l' },
      { sel: '#panel-stars .manual', label: 'Ô «Xích kinh α (giờ)», «Xích vĩ δ (độ)», «Tên (tùy chọn)»', pos: 'l' },
      { text: 'Thêm sao (α, δ)', within: '#panel-stars', label: '«Thêm sao (α, δ)»', pos: 'l' },
      { text: 'Xóa tất cả sao', within: '#panel-stars', label: '«Xóa tất cả sao»', pos: 'r' },
      { sel: '[data-guide=realSky] .checks', label: '«Bầu trời thật»: sao sáng thật, đường nối chòm sao, hình vẽ chòm sao', pos: 'l' },
      { sel: '[data-guide=trails] .radios', label: '«Vết sao»: Không / Ngắn / Dài', pos: 'l' },
      { text: 'Đặt lại vết sao', within: '#panel-stars', label: '«Đặt lại vết sao» (phím V)', pos: 'l' },
    ],
  },
  // Lớp «Hình vẽ chòm sao» (tắt mặc định): bật ở bảng Sao, nhóm «Bầu trời thật».
  {
    id: 'hinh-ve-chom-sao',
    mode: 'full',
    clip: '#view-horizon .view__stage',
    margin: 0,
    setup: async (page) => {
      await openPanel(page, 'stars');
      await clickText(page, '#panel-stars', 'Hình vẽ chòm sao (như Stellarium)');
      await click(page, '.focus-toggle--panels');
      await page.addStyleTag({ content: '.view__tools{visibility:hidden!important}' });
      await wait(page, 2500);
    },
    marks: [],
  },
  {
    id: 'hinh-ve-chom-sao-nguoi-quan-sat',
    mode: 'full',
    clip: '#view-horizon .view__stage',
    margin: 0,
    setup: async (page) => {
      await openPanel(page, 'stars');
      await clickText(page, '#panel-stars', 'Hình vẽ chòm sao (như Stellarium)');
      await click(page, '.focus-toggle--panels');
      await click(page, '#view-horizon [data-guide=firstPerson]');
      await page.addStyleTag({ content: '.view__tools{visibility:hidden!important}' });
      await wait(page, 2500);
    },
    marks: [],
  },
  // ------------------------------------------------------------------------------------ Bài thực hành
  ...['Bắc Cực', 'Hà Nội', 'Xích đạo'].map((place, i) => ({
    id: `vung-${['bac-cuc', 'ha-noi', 'xich-dao'][i]}`,
    mode: 'simple',
    viewport: { width: 1280, height: 860 },
    clip: '#view-horizon .view__stage',
    margin: 0,
    setup: async (page) => {
      await page.addStyleTag({ content: '.view__tools{visibility:hidden!important}' });
      await clickText(page, '[data-guide=simplePlaces]', place);
      await click(page, '[data-guide=simpleZones] input');
      await wait(page, 1200);
    },
    marks: [],
  })),
  {
    id: 'vet-sao-polaris',
    mode: 'full',
    clip: '#view-horizon .view__stage',
    margin: 0,
    setup: async (page) => {
      await openPanel(page, 'stars');
      await page.locator('[data-guide=trails] label').nth(2).click();
      await click(page, '.focus-toggle--panels');
      await page.addStyleTag({ content: '.view__tools{visibility:hidden!important}' });
      await wait(page, 1500);
    },
    marks: [{ text: 'Polaris', within: '#view-horizon', label: 'Polaris gần như đứng yên ở tâm các vòng vết sao', pos: 'r' }],
  },
  {
    id: 'sirius-toa-do',
    mode: 'full',
    viewport: TALL,
    clip: '#panels',
    margin: { top: 8, right: 8, bottom: 8, left: 40 },
    setup: async (page) => {
      await openPanel(page, 'stars');
      await page.fill('#panel-stars .manual input >> nth=0', '6h45m');
      await page.fill('#panel-stars .manual input >> nth=1', '-16,7');
      await page.fill('#panel-stars .manual input >> nth=2', 'Sao A');
      await clickText(page, '#panel-stars', 'Thêm sao (α, δ)');
    },
    marks: [
      { sel: '#panel-stars .manual', label: 'Nhập α = 6h45m, δ = −16,7, tên «Sao A»', pos: 'l' },
      { text: 'Thêm sao (α, δ)', within: '#panel-stars', label: 'Bấm «Thêm sao (α, δ)»', pos: 'l' },
      { sel: '#panel-stars .field-msg', label: 'Thông báo «Đã thêm Sao A.»', pos: 'l' },
    ],
  },
  // ------------------------------------------------------------------------------------ Ôn tập, trình chiếu, hộp thoại
  {
    id: 'on-tap',
    mode: 'full',
    viewport: TALL,
    clip: '#learn',
    margin: { top: 8, right: 8, bottom: 8, left: 40 },
    setup: async (page) => {
      await click(page, '[data-guide=learn]');
      await page.waitForSelector('#learn:not([hidden])');
      await wait(page, 800);
    },
    marks: [
      { sel: '.learn__score', label: 'Điểm và số nhiệm vụ đã xong', pos: 'l' },
      { sel: '.learn__task h3', label: 'Tên nhiệm vụ và câu hỏi', pos: 'l' },
      { text: '⚙ Thiết lập mô phỏng', within: '.learn__task', label: '«⚙ Thiết lập mô phỏng»', pos: 'l' },
      { sel: '.learn__task input', label: 'Ô trả lời', pos: 'l' },
      { text: 'Kiểm tra', within: '.learn__task', label: '«Kiểm tra»', pos: 'b' },
      { text: 'Gợi ý', within: '.learn__task', label: '«Gợi ý»', pos: 'b' },
      { sel: '#learn .learn__head .icon-btn', label: 'Đóng Ôn tập (Esc)', pos: 'l' },
    ],
  },
  {
    id: 'trinh-chieu',
    mode: 'full',
    setup: async (page) => {
      await click(page, '[data-guide=present]');
      await wait(page, 1500);
    },
    marks: [{ sel: '[data-guide=present]', label: 'Thoát trình chiếu (hoặc phím F / Esc)', pos: 'l' }],
  },
  {
    id: 'dat-lai',
    mode: 'full',
    clip: '#dlg-reset',
    margin: { top: 8, right: 8, bottom: 36, left: 8 },
    setup: async (page) => {
      await click(page, '[data-guide=reset]');
      await page.waitForSelector('#dlg-reset[open]');
    },
    marks: [
      { sel: '#dlg-reset [data-guide=resetCancel]', label: '«Hủy»: giữ nguyên mọi thứ', pos: 'b' },
      { sel: '#dlg-reset [data-guide=resetConfirm]', label: '«Đặt lại»', pos: 'b' },
    ],
  },
  {
    id: 'tro-giup',
    mode: 'full',
    clip: 'dialog[open]',
    margin: 8,
    setup: async (page) => {
      await click(page, '[data-guide=help]');
      await page.waitForSelector('dialog[open] .katex', { timeout: 30000 });
      await wait(page, 600);
    },
    marks: [],
  },
  {
    id: 'danh-muc',
    mode: 'full',
    clip: 'dialog[open]',
    margin: 8,
    setup: async (page) => {
      await page.evaluate(() => window.dispatchEvent(new Event('open-catalog')));
      await page.waitForSelector('dialog[open] table', { timeout: 30000 });
      await wait(page, 600);
    },
    marks: [],
  },
  // ------------------------------------------------------------------------------------ Usui-chan
  {
    id: 'usui-chao',
    mode: 'simple',
    hello: false,
    setup: async (page) => {
      await page.waitForSelector('.guide-hello', { timeout: 30000 });
      await wait(page, 1200);
    },
    marks: [
      { text: 'Giải thích các nút', within: '.guide-hello', label: '«Giải thích các nút»: bật chế độ giải thích', pos: 'l' },
      { text: 'Để sau', within: '.guide-hello', label: '«Để sau»: đóng lời chào', pos: 'r' },
    ],
  },
  {
    id: 'usui-giai-thich',
    mode: 'full',
    setup: async (page) => {
      await click(page, '.guide-avatar');
      await page.hover('[data-guide=present]');
      await page.waitForSelector('.guide-tip:not([hidden])', { timeout: 10000 }).catch(() => {});
      await wait(page, 900);
    },
    marks: [
      { sel: '.guide-banner', label: 'Dải «Chế độ giải thích» với nút «Thoát»', pos: 'tl' },
      { sel: '[data-guide-on]', label: 'Điều khiển đang được giải thích (rê chuột tới)', pos: 'b' },
      { sel: '.guide-tip', label: 'Lời giải thích của Usui-chan, có «Dùng nút này»', pos: 'l' },
      { sel: '.guide-avatar', label: 'Bấm lại chân dung để tắt', pos: 'l' },
    ],
  },
  // ------------------------------------------------------------------------------------ USACodex
  {
    id: 'usacodex',
    mode: 'full',
    clip: '#dlg-codex',
    margin: { top: 8, right: 8, bottom: 8, left: 40 },
    setup: async (page) => {
      await click(page, '[data-guide=codex]');
      await page.waitForSelector('#dlg-codex[open]');
      await wait(page, 800);
    },
    marks: [
      { sel: '#dlg-codex .cdx__head h2, #dlg-codex .cdx__head [id]', label: 'Tiêu đề và số mục đã khám phá', pos: 'l' },
      { sel: '#dlg-codex .cdx-progress', label: 'Thanh tiến độ', pos: 'l' },
      { sel: '#dlg-codex .cdx-tile', label: 'Bảy danh mục bài viết', pos: 'l' },
      { sel: '#dlg-codex .cdx-tile--sgk', label: '«Học theo SGK» (Thử thách SGK)', pos: 'l' },
      { sel: '#dlg-codex .cdx-card', label: 'Thẻ bài viết trong danh mục', pos: 'tl' },
      { sel: '#dlg-codex [data-guide=handbook]', label: '«Sổ tay»: bản trang web của mọi bài', pos: 'b' },
      { sel: '#dlg-codex .cdx__head .icon-btn', label: 'Đóng USACodex (Esc)', pos: 'b' },
    ],
  },
  {
    id: 'usacodex-bai',
    mode: 'full',
    viewport: TALL,
    clip: '#dlg-codex',
    margin: { top: 8, right: 8, bottom: 8, left: 40 },
    url: '&codex=latPole',
    setup: async (page) => {
      await page.waitForSelector('#dlg-codex[open] .cdx-page__title');
      await wait(page, 1200);
    },
    marks: [
      { sel: '#dlg-codex .cdx-page__title', label: 'Tên bài', pos: 'l' },
      { sel: '#dlg-codex .cdx-page__state', label: 'Trạng thái: đã khám phá / chưa khám phá', pos: 'r' },
      { sel: '#dlg-codex .cdx-figure', label: 'Hình minh họa', pos: 'l' },
      { sel: '#dlg-codex .cdx-page__sim button', label: '«Xem trong mô phỏng»', pos: 'l' },
      { sel: '#dlg-codex .cdx-facts', label: 'Ô công thức / số liệu', pos: 'r' },
      { sel: '#dlg-codex .cdx-page__related', label: '«Liên quan»: các bài gần', pos: 'l' },
    ],
  },
  // ------------------------------------------------------------------------------------ Thử thách SGK
  {
    id: 'sgk-bang-chon',
    mode: 'full',
    viewport: { width: 1720, height: 1900 },
    clip: '#dlg-codex',
    margin: { top: 8, right: 8, bottom: 8, left: 40 },
    setup: async (page) => {
      await openSgk(page);
      await page.addStyleTag({
        content:
          '#dlg-codex{max-height:none!important;height:auto!important;margin-top:0!important;top:0!important}' +
          '#dlg-codex .cdx__body,#dlg-codex .cdx-main,#dlg-codex .cdx-games{max-height:none!important;height:auto!important;overflow:visible!important}',
      });
      await wait(page, 800);
    },
    marks: [
      { sel: '.sgk-hub__title', label: 'Học theo SGK: Trái Đất và Bầu Trời', pos: 'l' },
      { sel: '.sgk-teacher', label: '«Dành cho giáo viên»', pos: 'l' },
      { sel: '.sgk-jump', label: '«Đi tới» Bài 4, 5, 6', pos: 'l' },
      { sel: '.sgk-lesson__goal', label: '«Yêu cầu cần đạt» của bài', pos: 'l' },
      { sel: '.sgk-labcard', label: 'Thẻ «Mô hình trực quan» (nhãn Dữ liệu thật / Mô hình đơn giản)', pos: 'l' },
      { sel: '.sgk-row', label: 'Một hoạt động «Thử thách»: ô chọn, thời lượng, «▶ Chơi ngay»', pos: 'l' },
      { sel: '.sgk-opts', label: '«Tùy chọn»: gợi ý, xáo trộn, số câu đố', pos: 'l' },
      { sel: '.sgk-hub__foot', label: 'Tóm tắt lựa chọn và nút «Bắt đầu»', pos: 'l' },
    ],
  },
  {
    id: 'sgk-mo-hinh',
    mode: 'full',
    viewport: { width: 1720, height: 1300 },
    clip: '.sgk-lab',
    margin: { top: 8, right: 8, bottom: 8, left: 40 },
    setup: async (page) => {
      await openSgk(page);
      await page.locator('.sgk-labcard').first().click();
      await page.waitForSelector('.sgk-lab__view canvas');
      await page.addStyleTag({
        content:
          '#dlg-codex{max-height:none!important;height:auto!important;margin-top:0!important;top:0!important}' +
          '#dlg-codex .cdx__body,#dlg-codex .cdx-main,#dlg-codex .cdx-games{max-height:none!important;height:auto!important;overflow:visible!important}',
      });
      await wait(page, 1500);
    },
    marks: [
      { text: '← Bảng chọn', within: '.sgk-lab', label: '«← Bảng chọn»', pos: 'l' },
      { text: '⛶ Trình chiếu', within: '.sgk-lab', label: '«⛶ Trình chiếu»: mô hình toàn màn hình', pos: 'b' },
      { sel: '.sgk-lab__stage', label: 'Khung mô hình (kéo trực tiếp được ở nhiều mô hình)', pos: 'tl' },
      { sel: '.sgk-lab__side .btn--play, .sgk-lab__side button', label: 'Chạy / Tạm dừng và các mức tốc độ', pos: 'l' },
      { text: 'Nơi quan sát', within: '.sgk-lab__side', label: 'Nơi quan sát', pos: 'l' },
      { text: 'Thời gian', within: '.sgk-lab__side', label: 'Thời gian: thanh giờ và ngày', pos: 'l' },
      { text: 'Hiển thị', within: '.sgk-lab__side', label: 'Hiển thị: đường dóng, tên chòm sao', pos: 'l' },
      { sel: '.sgk-lab__stepshost', label: '«Khám phá từng bước»: câu hỏi, «Xem nhận xét», bước trước / sau', pos: 'l' },
    ],
  },
  {
    id: 'sgk-thu-thach',
    mode: 'full',
    viewport: { width: 1720, height: 1300 },
    clip: '#dlg-codex',
    margin: { top: 8, right: 8, bottom: 8, left: 40 },
    setup: async (page) => {
      await openSgk(page);
      const row = page.locator('.sgk-row', { hasText: 'Truy tìm sao Bắc Cực' }).first();
      await row.getByText('Chơi ngay').click();
      await wait(page, 1500);
      await page.addStyleTag({
        content:
          '#dlg-codex{max-height:none!important;height:auto!important;margin-top:0!important;top:0!important}' +
          '#dlg-codex .cdx__body,#dlg-codex .cdx-main,#dlg-codex .cdx-games{max-height:none!important;height:auto!important;overflow:visible!important}',
      });
      await wait(page, 800);
    },
    marks: [
      { text: '← Bảng chọn', within: '#dlg-codex', label: '«← Bảng chọn»: dừng chơi', pos: 'l' },
      { sel: '.sgk-run__head', label: 'Tên hoạt động, lượt, điểm', pos: 'b' },
      { sel: '.sgk-task', label: 'Nhiệm vụ của lượt này', pos: 'l' },
      { sel: '.sgk-stage', label: 'Bản đồ sao: bấm để đặt dấu', pos: 'tl' },
      { text: 'Thêm một đoạn αβ', within: '#dlg-codex', label: '«Thêm một đoạn αβ» (thước đo)', pos: 'l' },
      { text: 'Kiểm tra', within: '#dlg-codex', label: '«Kiểm tra»', pos: 'b' },
      { text: 'Gợi ý', within: '#dlg-codex', label: '«Gợi ý»', pos: 'b' },
    ],
  },
  // ------------------------------------------------------------------------------------ Bầu trời xưa
  {
    id: 'bau-troi-xua-gioi-thieu',
    mode: 'full',
    historyIntro: false,
    setup: async (page) => {
      await click(page, '[data-guide=history]');
      await page.waitForSelector('.hsky-intro__card', { timeout: 60000 });
      await wait(page, 1500);
    },
    marks: [{ sel: '.hsky-intro__actions button', label: '«Bắt đầu khám phá»', pos: 'l' }],
  },
  {
    id: 'bau-troi-xua',
    mode: 'full',
    historyIntro: true,
    setup: async (page) => {
      await click(page, '[data-guide=history]');
      await page.waitForSelector('#dlg-history[open] .hsky-stage', { timeout: 60000 });
      await wait(page, 4000);
    },
    marks: [
      { sel: '[data-guide=historyClose]', label: '«← Về hiện tại» (Esc)', pos: 'b' },
      { sel: '[data-guide=historyIntro]', label: '«Giới thiệu»', pos: 'b' },
      { sel: '[data-guide=historyView]', label: 'Bầu trời của thời điểm đã chọn', pos: 'l' },
      { sel: '[data-guide=historyMode]', label: '«Khối 3D», «Bản đồ phẳng», «Nhìn từ người quan sát», «Góc nhìn mặc định»', pos: 'b' },
      { sel: '[data-guide=historyTabs]', label: 'Năm thẻ: Thời gian, Vị trí, Hoạt ảnh, Hiển thị, Số liệu', pos: 'l' },
      { sel: '[data-guide=historyPresets]', label: '«Thời điểm tiêu biểu»', pos: 'l' },
      { sel: '[data-guide=historyYear]', label: 'Năm, TCN / SCN, loại lịch', pos: 'l' },
      { sel: '[data-guide=historySlider]', label: 'Thanh kéo năm', pos: 'l' },
      { sel: '[data-guide=historyDate]', label: 'Ngày / Tháng', pos: 'l' },
      { sel: '[data-guide=historyTime]', label: 'Giờ (giờ Mặt Trời tại chỗ)', pos: 'l' },
      { sel: '[data-guide=historyStep]', label: '−1000 / −100 / +100 / +1000 năm', pos: 'l' },
    ],
  },
  {
    id: 'bau-troi-xua-hien-thi',
    mode: 'full',
    historyIntro: true,
    viewport: TALL,
    clip: '.hsky-side',
    margin: { top: 8, right: 8, bottom: 8, left: 40 },
    setup: async (page) => {
      await click(page, '[data-guide=history]');
      await page.waitForSelector('#dlg-history[open] .hsky-stage', { timeout: 60000 });
      await clickText(page, '.hsky-tabs', 'Hiển thị');
      await wait(page, 1500);
    },
    marks: [
      { sel: '[data-guide=historyPrecession]', label: 'Trục Trái Đất đổi hướng (tuế sai)', pos: 'l' },
      { sel: '[data-guide=historyMotion]', label: 'Các sao tự di chuyển', pos: 'l' },
      { sel: '[data-guide=historyDeltaT]', label: 'Trái Đất quay chậm dần (ΔT)', pos: 'l' },
      { sel: '[data-guide=historyLayers]', label: 'Các lớp hiển thị', pos: 'l' },
      { sel: '[data-guide=historyDaylight]', label: 'Hiện sao cả lúc trời sáng', pos: 'l' },
    ],
  },
  {
    id: 'bau-troi-xua-so-lieu',
    mode: 'full',
    historyIntro: true,
    viewport: TALL,
    clip: '.hsky-side',
    margin: { top: 8, right: 8, bottom: 8, left: 40 },
    setup: async (page) => {
      await click(page, '[data-guide=history]');
      await page.waitForSelector('#dlg-history[open] .hsky-stage', { timeout: 60000 });
      await clickText(page, '.hsky-presets', 'Kim tự tháp Khufu');
      await clickText(page, '.hsky-tabs', 'Số liệu');
      await wait(page, 1500);
    },
    marks: [
      { sel: '[data-guide=historyReadout]', label: '«Bầu trời lúc này»: lịch, giờ, ΔT, sao Bắc Cực thời đó, Mặt Trời, Mặt Trăng', pos: 'l' },
      { sel: '.hsky-selected, .hsky-sel', label: '«Ngôi sao đang chọn»', pos: 'l' },
      { sel: '[data-guide=historyPole]', label: '«Cực Bắc thiên cầu qua các thời đại»', pos: 'l' },
      { sel: '.hsky-notes', label: '«Bầu trời xưa đáng tin đến đâu?»', pos: 'l' },
    ],
  },
  {
    id: 'bau-troi-xua-ban-do',
    mode: 'full',
    historyIntro: true,
    clip: '#dlg-history .hsky-stage',
    margin: 0,
    setup: async (page) => {
      await click(page, '[data-guide=history]');
      await page.waitForSelector('#dlg-history[open] .hsky-stage', { timeout: 60000 });
      await clickText(page, '.hsky-presets', 'Kim tự tháp Khufu');
      await clickText(page, '.hsky-modes', 'Bản đồ phẳng');
      await wait(page, 2500);
    },
    marks: [],
  },
  // ------------------------------------------------------------------------------------ Bay vào vũ trụ
  {
    id: 'bay-vao-vu-tru',
    mode: 'full',
    setup: async (page) => {
      await click(page, '[data-guide=flight]');
      await page.waitForSelector('#dlg-flight[open] .flight__dest', { timeout: 60000 });
      await wait(page, 8000);
    },
    marks: [
      { sel: '[data-guide=flightClose]', label: '«← Về Trái Đất» (Esc)', pos: 'b' },
      { sel: '[data-guide=flightDestToggle]', label: '«Điểm đến»: mở / thu gọn danh sách', pos: 'r' },
      { sel: '.flight__dest-body h3', label: 'Nhóm «Hệ Mặt Trời», «Tìm sao», «Sao có hành tinh»', pos: 'r' },
      { sel: '[data-guide=flightSearch]', label: 'Ô tìm sao theo tên', pos: 'r' },
      { sel: '.flight__info', label: 'Bảng thông tin thiên thể', pos: 'l' },
      { sel: '[data-guide=flightGo]', label: '«Bay tới»', pos: 'l' },
      { sel: '.flight__readout', label: 'Trạng thái, khoảng cách, tốc độ', pos: 't' },
      { sel: '.flight__toggles', label: '«Quỹ đạo», «Đường nối chòm sao»', pos: 't' },
      { sel: '.flight__holds', label: 'Giữ «Lùi» / «Tiến» để bay', pos: 't' },
    ],
  },
];

/** Vẽ khung + huy hiệu số lên trang (trong lớp popover, nằm trên mọi hộp thoại). Trả về số → nhãn. */
async function annotate(page, marks) {
  return page.evaluate((marks) => {
    const visible = (el) => {
      const r = el.getBoundingClientRect();
      if (r.width < 2 || r.height < 2) return false;
      const cs = getComputedStyle(el);
      return cs.visibility !== 'hidden' && cs.display !== 'none' && Number(cs.opacity) > 0.05;
    };
    const find = (m) => {
      const scope = m.within ? document.querySelector(m.within) : document;
      if (!scope) return null;
      if (m.sel) return [...scope.querySelectorAll(m.sel)].find(visible) ?? null;
      let best = null;
      let area = Infinity;
      for (const el of scope.querySelectorAll('*')) {
        if (el.textContent.trim() !== m.text || !visible(el)) continue;
        const r = el.getBoundingClientRect();
        if (r.width * r.height < area) {
          area = r.width * r.height;
          best = el;
        }
      }
      return best;
    };
    document.getElementById('hd-ann')?.remove();
    const root = document.createElement('div');
    root.id = 'hd-ann';
    root.setAttribute('popover', 'manual');
    root.style.cssText =
      'position:fixed;inset:0;margin:0;padding:0;border:0;background:transparent;pointer-events:none;width:100vw;height:100vh;max-width:none;max-height:none;overflow:visible;';
    document.body.append(root);
    root.showPopover?.();
    const out = [];
    const missing = [];
    let n = 0;
    const R = 14; // bán kính huy hiệu
    const placed = [];
    for (const m of marks) {
      const el = find(m);
      if (!el) {
        missing.push(m.label);
        continue;
      }
      n += 1;
      const r = el.getBoundingClientRect();
      const pad = m.pad ?? 4;
      const x = r.left - pad;
      const y = r.top - pad;
      const w = r.width + 2 * pad;
      const hh = r.height + 2 * pad;
      const box = document.createElement('div');
      box.style.cssText = `position:fixed;left:${x}px;top:${y}px;width:${w}px;height:${hh}px;border:3px solid #F26522;border-radius:8px;box-shadow:0 0 0 2px rgba(255,255,255,.9),0 0 0 5px rgba(0,0,0,.35);box-sizing:border-box;`;
      root.append(box);
      const pos = m.pos ?? 'tl';
      let cx = x;
      let cy = y;
      const off = R + 6;
      if (pos.includes('r')) cx = x + w + off;
      else if (pos.includes('l')) cx = x - off;
      else cx = x + w / 2;
      if (pos.includes('t')) cy = y - off;
      else if (pos.includes('b')) cy = y + hh + off;
      else cy = y + Math.min(hh / 2, 22);
      if (pos === 'tl' || pos === 'tr' || pos === 'bl' || pos === 'br') {
        cx = pos.includes('r') ? x + w : x;
        cy = pos.includes('b') ? y + hh : y;
      }
      cx = Math.max(R + 3, Math.min(innerWidth - R - 3, cx));
      cy = Math.max(R + 3, Math.min(innerHeight - R - 3, cy));
      // Tránh hai huy hiệu chồng lên nhau.
      for (let k = 0; k < 6 && placed.some(([px, py]) => Math.hypot(px - cx, py - cy) < 2 * R + 2); k++) cy += 2 * R + 4;
      placed.push([cx, cy]);
      const badge = document.createElement('div');
      badge.textContent = String(n);
      badge.style.cssText = `position:fixed;left:${cx - R}px;top:${cy - R}px;width:${2 * R}px;height:${2 * R}px;border-radius:50%;background:#F26522;color:#0a0a0a;font:700 16px/${2 * R - 4}px Arial,Helvetica,sans-serif;text-align:center;border:2px solid #fff;box-sizing:border-box;box-shadow:0 2px 6px rgba(0,0,0,.6);`;
      root.append(badge);
      out.push({ n, label: m.label });
    }
    return { marks: out, missing };
  }, marks);
}

/** Vùng chụp: hình chữ nhật của `clip` (cộng lề), cắt theo màn hình. */
async function clipRect(page, sel, margin, viewport) {
  if (!sel) return null;
  const m = typeof margin === 'number' ? { top: margin, right: margin, bottom: margin, left: margin } : { top: 8, right: 8, bottom: 8, left: 8, ...margin };
  const r = await page.locator(sel).first().boundingBox();
  if (!r) throw new Error(`không thấy vùng chụp ${sel}`);
  const x = Math.max(0, r.x - m.left);
  const y = Math.max(0, r.y - m.top);
  const right = Math.min(viewport.width, r.x + r.width + m.right);
  const bottom = Math.min(viewport.height, r.y + r.height + m.bottom);
  return { x, y, width: right - x, height: bottom - y };
}

export async function captureAll({ chromium, base, outDir, only }) {
  mkdirSync(outDir, { recursive: true });
  const meta = {};
  const browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  try {
    for (const shot of SHOTS) {
      if (only && !only.has(shot.id)) continue;
      const viewport = shot.viewport ?? DESKTOP;
      const ctx = await browser.newContext({
        locale: 'vi-VN',
        viewport,
        deviceScaleFactor: shot.scale ?? 1,
        isMobile: !!shot.mobile,
        hasTouch: !!shot.mobile,
        reducedMotion: 'reduce',
        colorScheme: 'dark',
      });
      await ctx.addInitScript(initScript, {
        mode: shot.mode,
        hello: shot.hello ?? true,
        hint: shot.hint ?? true,
        historyIntro: shot.historyIntro ?? true,
      });
      const page = await ctx.newPage();
      page.__base = base;
      try {
        await page.goto(`${base}/?quality=fixed${shot.url ?? ''}`);
        await page.waitForFunction(() => document.querySelectorAll('.view__canvas canvas').length >= 2, null, { timeout: 90000 });
        // Mô hình Usui-chan trong giản đồ chân trời tải lúc rảnh: chờ một chút để nó hiện.
        await wait(page, 3500);
        if (shot.setup) await shot.setup(page);
        const clip = await clipRect(page, shot.clip, shot.margin ?? 8, viewport);
        const { marks, missing } = await annotate(page, shot.marks ?? []);
        await wait(page, 150);
        const file = `${shot.id}.jpg`;
        await page.screenshot({ path: resolve(outDir, file), type: 'jpeg', quality: 86, ...(clip ? { clip } : {}) });
        const size = clip ?? viewport;
        meta[shot.id] = { file, w: Math.round(size.width), h: Math.round(size.height), marks };
        console.log(`ảnh ${shot.id}: ${marks.length} chú thích${missing.length ? ` · THIẾU: ${missing.join(' | ')}` : ''}`);
      } catch (err) {
        console.error(`LỖI ảnh ${shot.id}: ${err.message.split('\n')[0]}`);
      } finally {
        await ctx.close();
      }
    }
  } finally {
    await browser.close();
  }
  return meta;
}

export function saveMeta(outDir, meta, previous = {}) {
  const merged = { ...previous, ...meta };
  writeFileSync(resolve(outDir, 'shots.json'), `${JSON.stringify(merged, null, 2)}\n`);
  return merged;
}
