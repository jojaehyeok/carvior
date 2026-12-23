/*
  갤러리 글쇠 — F1 돋보기, F2 내려받기.

  ── 왜 F1·F2 인가 ────────────────────────────────────────────────────────────

  ESC 를 먼저 써 봤는데 lightGallery 가 ESC 로 갤러리를 닫는다. 가로채서 막을
  수야 있지만 그러면 "창을 닫으려고 눌렀는데 안 닫힌다" 가 된다. 화살표도
  lightGallery 가 사진 넘기기로 쓴다. 그래서 겹치지 않는 기능키를 쓴다.

  F1 은 브라우저 도움말을 여는 글쇠라 preventDefault 로 막아야 한다. 막힌다 —
  Ctrl+T 처럼 브라우저가 쥐고 안 놓는 글쇠가 아니다. F2 는 브라우저가 쓰지 않는다.

  ── 왜 capture 로 듣나 ───────────────────────────────────────────────────────

  lightGallery 는 키를 **window 의 bubble** 에서 받는다
  (lightgallery.es5.js — `$LG(window).on('keydown.lg.global…')`). 그 자리는
  전파의 맨 끝이다. 우리가 document 에서 capture 로 들으면 언제나 먼저 받는다.
  "사진 슬라이드 때문에 글쇠가 안 먹는" 것처럼 보이던 까닭이 이 순서였다.

  ── 지키는 것 ────────────────────────────────────────────────────────────────

  · 입력칸(input·textarea·select·contentEditable)에 글자를 치는 중이면 비켜 준다.
  · 조합 글쇠(Ctrl·Alt·Shift·Cmd)가 섞이면 다른 뜻이므로 흘려 보낸다.
  · 우리가 쓰는 글쇠만 막는다. ESC·화살표는 건드리지 않는다.
*/

/** 돋보기를 켜고 끄는 글쇠. */
export const LOUPE_KEY = 'F1';

/** 지금 보는 사진을 내려받는 글쇠. */
export const DOWNLOAD_KEY = 'F2';

export interface GalleryKeyHandlers {
  /** F1 — 돋보기를 뒤집는다 */
  onLoupe: () => void;
  /** F2 — 지금 사진을 내려받는다 */
  onDownload: () => void;
}

/** 글자를 치는 중인가. 리포트 화면에는 입력칸이 있다. */
function isTyping(): boolean {
  const active = document.activeElement as HTMLElement | null;
  if (!active) return false;
  const tag = active.tagName;
  return tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || active.isContentEditable;
}

/**
 * 갤러리 글쇠를 듣는다.
 *
 * 갤러리가 열려 있는 동안에만 부르고, 닫힐 때 돌려받은 함수를 부른다.
 *
 * @returns 끄는 함수
 */
export function watchGalleryKeys(handlers: GalleryKeyHandlers): () => void {
  const noop = () => {};
  if (typeof document === 'undefined') return noop;

  const onKeyDown = (event: KeyboardEvent) => {
    if (event.key !== LOUPE_KEY && event.key !== DOWNLOAD_KEY) return;
    if (event.ctrlKey || event.altKey || event.metaKey || event.shiftKey) return;
    if (isTyping()) return;

    event.preventDefault();
    event.stopPropagation();

    if (event.key === LOUPE_KEY) handlers.onLoupe();
    else handlers.onDownload();
  };

  document.addEventListener('keydown', onKeyDown, true);
  return () => document.removeEventListener('keydown', onKeyDown, true);
}
