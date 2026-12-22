// Điểm vào phần tải lười của «Chuyện trời Việt»: nạp bảng chữ của ngôn ngữ đang dùng rồi mới nhập câu chuyện
// (nhiều mô-đun đọc T ngay khi được nhập).

import { loadText } from './text';

export const loadStory = async () => {
  await loadText();
  return import('./index');
};
