// «Chuyện trời Việt»: phần tải ngay, giữ thật nhỏ: nút trên thanh trên cùng và hộp thoại toàn màn hình. Sân khấu, lời
// dẫn và phép tính chỉ tải khi mở lần đầu (src/story/index.ts).
//
// Esc lần lượt: đóng lớp đang mở trong câu chuyện (nguồn, tự khám phá, bản đồ) → lời giải thích của Usui-chan → đóng hộp.

import { t } from '../i18n';
import type { Guide } from '../guide/boot';
import type { StorySession } from '../story';
import { button, h, setText } from './dom';
import { storyIcon } from './icons';

interface StoryContext {
  guide: Guide;
  /** Tạm dừng / tiếp tục vẽ hai khung nhìn chính khi hộp thoại mở / đóng. */
  suspend(on: boolean): void;
}

let ctx: StoryContext;
let dlg: HTMLDialogElement | null = null;
let session: StorySession | null = null;
let opener: HTMLElement | null = null;
const host = h('div', { class: 'hsky-dlg__body' });
const status = h('p', { class: 'hsky-dlg__status', role: 'status' });

export function initStory(c: StoryContext): void {
  ctx = c;
}

export const isStoryOpen = (): boolean => !!dlg?.open;

function buildDialog(): HTMLDialogElement {
  const d = h('dialog', { id: 'dlg-story', class: 'hsky-dlg story-dlg', 'aria-label': t('story.title') }, host, status);
  d.addEventListener('cancel', (e) => {
    if (session?.escape() || ctx.guide.escape()) e.preventDefault();
  });
  d.addEventListener('close', () => {
    session?.dispose();
    session = null;
    ctx.guide.close();
    ctx.guide.dock(null);
    ctx.suspend(false);
    (opener?.isConnected ? opener : document.querySelector<HTMLElement>('.btn--top-story'))?.focus();
  });
  document.body.append(d);
  return d;
}

function openStory(): void {
  const d = (dlg ??= buildDialog());
  if (d.open) return;
  opener = document.activeElement instanceof HTMLElement ? document.activeElement : null;
  d.showModal();
  ctx.guide.dock(d);
  ctx.suspend(true);
  setText(status, t('story.wait'));
  status.hidden = false;
  import('../story')
    .then((m) => {
      // Người dùng đã đóng (hoặc đóng rồi mở lại) trong lúc đang tải: không dựng hai lần.
      if (!d.open || session) return;
      session = m.startStory({ dialog: d, host, close: () => d.close() });
      status.hidden = true;
    })
    .catch((err: unknown) => {
      console.error(err);
      setText(status, t('story.failed'));
    });
}

/** Nút trên thanh trên cùng. */
export function storyButton(): HTMLButtonElement {
  const b = button(t('top.story'), openStory, { cls: 'btn--top btn--top-aux btn--top-story', icon: '✦', title: t('top.storyTip'), guide: 'story' });
  b.querySelector('.btn__icon')?.replaceChildren(storyIcon());
  return b;
}
