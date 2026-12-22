// Thanh địa chỉ và tiêu đề trang đi theo câu chuyện: đang ở chặng nào thì chép địa chỉ là gửi được đúng chặng ấy.
// Đường dẫn riêng chỉ có tiếng Việt: ở giao diện tiếng Anh thì địa chỉ của ứng dụng giữ nguyên.

import { t } from '../i18n';
import { canonicalUrl, isStoryPath, LANG, SITE_URL } from '../i18n/locale';
import { stopFromPath, storyPath } from './paths';
import type { StopId } from './stops';
import { T } from './text';

export interface StoryAddress {
  /** Chặng ghi trên địa chỉ lúc mở trang (người xem bấm vào một đường dẫn được gửi tới). */
  readonly asked: StopId | null;
  show(stop: StopId | null): void;
  /** Đóng câu chuyện: trả lại địa chỉ của ứng dụng. */
  restore(): void;
}

export function storyAddress(): StoryAddress {
  if (LANG !== 'vi') return { asked: null, show() {}, restore() {} };
  const linked = isStoryPath(location.pathname);
  const home = linked ? '/?lang=vi' : location.pathname + location.search + location.hash;
  // Tham số kỹ thuật `?quality=` còn cần khi tải lại trang; các tham số khác không thuộc về địa chỉ của chặng.
  const quality = new URLSearchParams(location.search).get('quality');
  const set = (url: string, title: string, canonical: string) => {
    history.replaceState(history.state, '', url);
    document.title = title;
    document.querySelector('link[rel="canonical"]')?.setAttribute('href', canonical);
  };
  return {
    asked: linked ? stopFromPath(location.pathname) : null,
    show(stop) {
      const path = storyPath(stop);
      set(path + (quality ? `?quality=${encodeURIComponent(quality)}` : ''), stop ? `${T.stops[stop].title} | ${T.ui.title}` : `${T.ui.title} | AstroSphere`, SITE_URL + path.slice(1));
    },
    restore() {
      set(home, t('meta.title'), canonicalUrl(new URL(home, SITE_URL).search));
    },
  };
}
