/*
  갤러리 사진 위에 커서를 대면, 그 자리에 **돋보기 창**이 뜬다 — PC 전용.

  ── 생긴 모양 ─────────────────────────────────────────────────────────────────

      ┌─────────────────────────┐
      │        ┌───────┐        │
      │  사진  │ 돋보기 │        │   ← 커서를 따라다니는 네모 하나.
      │        └───────┘        │     그 안에 커서 밑 자리가 크게 보인다.
      └─────────────────────────┘

  네모 하나가 전부다. 사진 옆이 아니라 **사진 안**에서, 커서를 따라다니며
  그 밑에 있는 것을 크게 보여 준다.

  (사진 옆 빈 자리에 큰 확대창을 띄워 봤는데, 눈이 사진과 창 사이를 왔다 갔다
   해야 해서 오히려 불편했다. 보는 자리에서 바로 커지는 쪽이 낫다.)

  ── 왜 계산을 함수로 떼어 냈나 ───────────────────────────────────────────────

  이 기능은 좌표 계산이 틀려서 두 번 깨졌다. 그런 버그는 터지지 않는다 —
  그림이 엉뚱한 자리에 엉뚱한 크기로 뜰 뿐이라 테스트가 없으면 눈으로 볼 때까지
  모른다. 그래서 자리 계산을 planHoverZoom() 하나에 몰아넣었다. 이 함수는 DOM 을
  모르고 숫자만 받아 숫자만 돌려준다 — 테스트가 닿는다. DOM 쪽은 그 숫자를
  style 에 옮겨 적기만 한다.

  ── 지키는 것 ────────────────────────────────────────────────────────────────

  · 원래 <img> 는 읽기만 한다. src 도 style 도 class 도 건드리지 않는다.
    (슬라이드 src 를 바꿨다가 무한 로딩을 낸 적이 있다.)
  · MutationObserver 를 쓰지 않는다. mousemove 하나만 듣는다.
  · 돋보기 창은 document.body 에 붙인다. lightGallery 가 만든 상자 안에 넣으면
    그쪽이 제 마음대로 지웠다 만들었다 하는 데다, 겹치기 순서도 꼬인다.
  · pointer-events: none — 떠 있어도 두 번 누르기·끌기는 사진이 받는다.
  · CSS 는 styles/globals.css 에 적는다. app/globals.css 는 아무도 안 읽는다.
*/

export interface Rect {
  left: number;
  top: number;
  width: number;
  height: number;
}

export interface HoverZoomPlan {
  /** 돋보기 창 — 뷰포트 좌표, 정사각 */
  loupe: Rect;
  /** 돋보기 창의 background-size(px) 와 background-position(px) */
  bg: { width: number; height: number; x: number; y: number };
  /** 실제로 몇 배로 보이는가 */
  scale: number;
}

/** 확대 배율. 2배 아래면 확대한 티가 안 나고, 5배 위면 1600px 사진이 뭉갠다. */
export const MIN_ZOOM = 2;
export const MAX_ZOOM = 5;
export const DEFAULT_ZOOM = 3;

/**
 * 돋보기 창 한 변 — 사진 짧은 변의 이 비율로 잡는다.
 *
 * 너무 크면 사진을 가리고, 너무 작으면 볼 것이 없다. 사진 짧은 변의 1/4 쯤이
 * 손에 쥔 돋보기와 비슷하게 느껴진다.
 */
const LOUPE_RATIO = 0.26;
const LOUPE_MIN = 130;
const LOUPE_MAX = 260;

/**
 * 원본 픽셀 기준 총 배율 상한.
 *
 * 사진이 이미 두 번 누르기로 커져 있으면, 거기에 또 3배를 하면 원본 픽셀의
 * 9배가 된다 — 사진이 아니라 네모가 보인다. 그래서 "화면에 보이는 크기"가
 * 아니라 **원본 픽셀**을 기준으로 한도를 둔다. 사진이 커져 있을수록 돋보기
 * 배율은 저절로 줄고, 더 줄일 수 없으면 아예 뜨지 않는다.
 */
export const MAX_TOTAL_ZOOM = 4;

/** 이 배율 아래면 보여 줄 것이 없다 — 창만 뜨고 사진은 그대로다. */
const MIN_USEFUL_ZOOM = 1.15;

/**
 * 이보다 작게 보이는 그림은 건너뛴다.
 *
 * 아래 사진 띠의 썸네일이 80×60 이다. 그쪽은 class 로도 걸러지지만, 숫자로도
 * 한 번 더 막아 둔다 — 띠에서 돋보기가 뜨면 띠를 가린다.
 */
export const MIN_SIDE = 120;

/** 한 번 누르기를 두 번 누르기와 가르는 시간. 브라우저 기본 간격이 이쯤이다. */
const DOUBLE_CLICK_GRACE = 260;

function clamp(n: number, lo: number, hi: number): number {
  if (!Number.isFinite(n)) return lo;
  if (hi < lo) return lo;
  if (n < lo) return lo;
  if (n > hi) return hi;
  return n;
}

/**
 * 돋보기 창의 자리·크기와, 그 안에 깔 그림을 얼마나 밀어 넣을지 계산한다.
 *
 * @param image  사진이 화면에서 차지한 자리 (getBoundingClientRect 값 그대로)
 * @param cursor 커서 자리 (clientX / clientY)
 * @param viewport 화면 크기. 주면 돋보기를 화면 안에 가둔다 — 확대한 사진은
 *                 화면 밖으로 삐져나가므로 이게 있어야 한다.
 * @param naturalWidth 사진 원본 가로 픽셀. 주면 총 배율에 한도를 건다.
 * @param zoom   바라는 배율 — 2~5 로 깎는다
 *
 * @returns 자리 계산 결과. 보이는 조각이 너무 작거나, 더 키울 여지가 없으면 null.
 */
export function planHoverZoom(args: {
  image: Rect;
  cursor: { x: number; y: number };
  viewport?: { width: number; height: number };
  naturalWidth?: number;
  zoom?: number;
}): HoverZoomPlan | null {
  const { image, cursor } = args;

  // ── 0. 화면에 실제로 보이는 조각 ───────────────────────────────────────────
  // 두 번 누르기로 커진 사진은 화면 밖으로 넘친다. 돋보기를 사진 기준으로만
  // 가두면 화면 밖에 뜬다. **사진과 화면이 겹친 자리** 안에 가둔다.
  const view = args.viewport;
  const visLeft = view ? Math.max(image.left, 0) : image.left;
  const visTop = view ? Math.max(image.top, 0) : image.top;
  const visRight = view
    ? Math.min(image.left + image.width, view.width)
    : image.left + image.width;
  const visBottom = view
    ? Math.min(image.top + image.height, view.height)
    : image.top + image.height;
  const visWidth = visRight - visLeft;
  const visHeight = visBottom - visTop;

  if (!(visWidth >= MIN_SIDE) || !(visHeight >= MIN_SIDE)) return null;

  // ── 1. 배율 — 원본 픽셀을 넘겨 키우지 않는다 ───────────────────────────────
  let scale = clamp(args.zoom ?? DEFAULT_ZOOM, MIN_ZOOM, MAX_ZOOM);
  if (args.naturalWidth !== undefined && args.naturalWidth > 0 && image.width > 0) {
    const room = (args.naturalWidth * MAX_TOTAL_ZOOM) / image.width;
    if (room < scale) scale = room;
  }
  // 이미 원본 한도까지 커져 있으면 돋보기가 할 일이 없다.
  if (!(scale >= MIN_USEFUL_ZOOM)) return null;

  // ── 2. 돋보기 창 크기 ─────────────────────────────────────────────────────
  // 보이는 조각보다 커지면 안 된다 — 보험이력처럼 좁고 긴 사진이 있다.
  const side = Math.floor(
    Math.min(
      clamp(Math.min(visWidth, visHeight) * LOUPE_RATIO, LOUPE_MIN, LOUPE_MAX),
      visWidth,
      visHeight,
    ),
  );

  // ── 3. 자리 — 커서를 가운데 두되 보이는 조각 밖으로 나가지 않게 ─────────────
  const left = clamp(cursor.x - side / 2, visLeft, visRight - side);
  const top = clamp(cursor.y - side / 2, visTop, visBottom - side);

  // ── 4. 창 안에 깔 그림 ────────────────────────────────────────────────────
  // 사진 전체를 scale 배로 깔고, **창 한가운데에 창 한가운데가 오도록** 민다.
  //
  // 창 가운데가 가리키는 사진 속 자리(원래 크기 기준):
  const centerInImageX = left + side / 2 - image.left;
  const centerInImageY = top + side / 2 - image.top;

  const bgWidth = image.width * scale;
  const bgHeight = image.height * scale;

  // 그 자리를 scale 배 한 뒤 창 가운데로 끌어온다.
  // 사진 가장자리에서는 창에 빈칸이 생기므로, 그림이 창을 덮는 범위로 깎는다.
  const bgX = clamp(side / 2 - centerInImageX * scale, side - bgWidth, 0);
  const bgY = clamp(side / 2 - centerInImageY * scale, side - bgHeight, 0);

  return {
    loupe: { left, top, width: side, height: side },
    bg: { width: bgWidth, height: bgHeight, x: bgX, y: bgY },
    scale,
  };
}

/**
 * 사진을 한 번 누르면 돋보기를 켜거나 끈다 — **상태마다 한 방향으로만**.
 *
 *   안 커진 사진 위  →  켜기만   (끄기는 안 한다)
 *   커진 사진 위     →  끄기만   (켜기는 안 한다)
 *
 * ⚠ 같은 자리에서 켜고 끄기를 뒤집게 했더니 "됐다가 안 됐다가" 가 됐다. 사진을
 *   보며 여기저기 누르다 보면 누를 때마다 뒤집히는데, 누른 사람은 자기가 껐다는
 *   걸 모른다. 그래서 방향을 상태에 묶었다 — 안 커진 사진에서 누르는 건 "크게
 *   보자", 커진 사진에서 누르는 건 "이거 치워" 다. 어느 쪽도 뒤집히지 않는다.
 *   (띠의 돋보기 칸은 그대로 양방향이다. 거긴 켜졌는지가 눈에 보인다.)
 *
 * ⚠ 한 번 누르기와 두 번 누르기는 같이 온다 — 두 번 누르면 click 이 먼저 두 번
 *   울리고 그 뒤에 dblclick 이 온다. 그대로 두면 확대하려고 두 번 누를 때마다
 *   돋보기가 켜진다. 그래서 누르고 나서 잠깐 기다렸다가, 그 사이에 dblclick 이
 *   오면 없던 일로 한다.
 *
 * @param onArm    안 커진 사진을 눌렀을 때 — 켠다
 * @param onDisarm 커진 사진을 눌렀을 때 — 끈다
 * @returns 끄는 함수
 */
export function watchLoupeClick(onArm: () => void, onDisarm: () => void): () => void {
  const noop = () => {};
  if (typeof document === 'undefined') return noop;

  let timer: ReturnType<typeof setTimeout> | null = null;
  const cancel = () => {
    if (timer === null) return;
    clearTimeout(timer);
    timer = null;
  };

  const onClick = (event: MouseEvent) => {
    const target = event.target as HTMLElement | null;
    if (!target || target.tagName !== 'IMG' || !target.classList.contains('lg-image')) return;
    const host = target.closest<HTMLElement>('.lg-outer');
    if (!host) return;

    /*
      이미 커진(두 번 누르기·휠·핀치) 사진 위에서 누른 것이면 끈다.

      커져 있는 사진을 또 눌렀다는 건 "크게 보자" 가 아니다 — 눈앞을 가리는
      네모를 치우려는 것이다. 띠의 돋보기 칸도 있지만 확대 중에는 작게 남아
      있어서 찾기 어렵다. 사진을 누르는 쪽이 손에 익는다.
    */
    const zoomed = host.classList.contains('lg-zoomed');

    cancel();
    timer = setTimeout(() => {
      timer = null;
      if (zoomed) onDisarm();
      else onArm();
    }, DOUBLE_CLICK_GRACE);
  };

  const onDouble = () => cancel();

  document.addEventListener('click', onClick, true);
  document.addEventListener('dblclick', onDouble, true);

  return () => {
    cancel();
    document.removeEventListener('click', onClick, true);
    document.removeEventListener('dblclick', onDouble, true);
  };
}

/**
 * 돋보기를 켜고 끄는 글쇠.
 *
 * ⚠ ESC 는 쓸 수 없다 — lightGallery 가 ESC 로 갤러리를 닫는다. 가로채서 막을
 *   수야 있지만, 그러면 "창을 닫으려고 ESC 를 눌렀는데 안 닫힌다" 가 된다.
 *   겹치지 않는 글쇠를 따로 쓴다.
 *
 * F1 은 브라우저 도움말을 여는 글쇠라 preventDefault 로 막아야 한다. 막힌다 —
 * Ctrl+T 처럼 브라우저가 쥐고 안 놓는 글쇠가 아니다.
 */
export const LOUPE_KEY = 'F1';

/**
 * 글쇠 하나로 돋보기를 켜고 끈다.
 *
 * ⚠ document 에서 **capture 로** 듣는다. lightGallery 는 키를 window 의 bubble
 *   에서 받는데(lightgallery.es5.js keyPress), 그 자리는 전파의 맨 끝이다.
 *   capture 로 들으면 우리가 먼저 받고, stopPropagation 하면 저쪽까지 가지
 *   않는다. "사진 슬라이드 때문에 글쇠가 안 먹는" 것을 이렇게 막는다.
 *
 * ⚠ 글자를 치는 중일 때는 비켜 준다 — 리포트에 입력칸이 있다.
 *
 * @param onToggle 누를 때 부를 함수
 * @returns 끄는 함수
 */
export function watchLoupeKey(onToggle: () => void): () => void {
  const noop = () => {};
  if (typeof document === 'undefined') return noop;

  const onKeyDown = (event: KeyboardEvent) => {
    if (event.key !== LOUPE_KEY) return;
    // 조합 글쇠가 섞이면 다른 뜻이다. 그대로 흘려 보낸다.
    if (event.ctrlKey || event.altKey || event.metaKey || event.shiftKey) return;

    const active = document.activeElement as HTMLElement | null;
    if (active) {
      const tag = active.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || active.isContentEditable) {
        return;
      }
    }

    event.preventDefault();
    event.stopPropagation();
    onToggle();
  };

  document.addEventListener('keydown', onKeyDown, true);
  return () => document.removeEventListener('keydown', onKeyDown, true);
}

/**
 * 커서로 확대할 수 있는 환경인가.
 *
 * 손가락으로 쓰는 화면에는 "커서를 댄다" 가 없다. 거기서는 두 번 누르기·핀치가
 * 이미 있으니 아무것도 하지 않는다.
 */
export function supportsHoverZoom(): boolean {
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return false;
  return window.matchMedia('(hover: hover) and (pointer: fine)').matches;
}

/**
 * 커서 확대를 켠다. 끄는 함수를 돌려준다.
 *
 * 갤러리가 열려 있는 동안에만 부르고, 닫힐 때 돌려받은 함수를 부르면 상자도
 * 리스너도 같이 사라진다.
 */
export function attachHoverZoom(zoom: number = DEFAULT_ZOOM): () => void {
  const noop = () => {};
  if (typeof document === 'undefined') return noop;

  const loupe = document.createElement('div');
  loupe.className = 'rz-loupe';
  loupe.setAttribute('aria-hidden', 'true');
  loupe.style.display = 'none';
  document.body.appendChild(loupe);

  // 지금 창에 깔아 둔 사진 주소. mousemove 는 1초에 수십 번 울리는데 그때마다
  // background-image 를 새로 쓰면 브라우저가 매번 그림을 다시 그린다.
  let paintedSrc = '';
  let shown = false;

  /*
    돋보기가 떠 있는 동안에는 화살표 커서를 감춘다.

    커서가 가리키는 자리를 돋보기가 그대로 덮고 있어서, 그 위에 화살표까지
    떠 있으면 거슬리기만 한다.

    ⚠ 표시는 **body 의 class** 로 한다. lightGallery 가 만든 상자에 붙이면
      그쪽이 class 를 갈아 끼울 때 같이 날아갈 수 있다. body 는 우리 것이다.
  */
  const CURSOR_HIDDEN = 'rz-loupe-on';

  const hide = () => {
    if (!shown) return;
    shown = false;
    loupe.style.display = 'none';
    document.body.classList.remove(CURSOR_HIDDEN);
    paintedSrc = '';
  };

  const onMove = (event: MouseEvent) => {
    const target = event.target as HTMLElement | null;

    // 사진 위가 아니면 끈다. 도구막대·분류 칸·사진 띠·빈 자리 전부 여기로 걸린다.
    if (!target || target.tagName !== 'IMG' || !target.classList.contains('lg-image')) {
      hide();
      return;
    }

    const host = target.closest<HTMLElement>('.lg-outer');
    if (!host) {
      hide();
      return;
    }

    /*
      끌고 있는 중이면 비켜 준다 — 사진이 손을 따라 움직이는 동안 돋보기까지
      따라다니면 어느 쪽이 움직이는 건지 알 수 없다.

      ⚠ 확대(lg-zoomed) 는 더 이상 막지 않는다. 예전엔 여기서 껐는데, 그러면
        두 번 눌러 키운 뒤에는 돋보기를 켜고 끌 방법이 없었다. 겹쳐 쓰는 건
        planHoverZoom 이 원본 픽셀 기준 한도로 막는다 — 사진이 이미 한도까지
        커져 있으면 null 을 돌려주므로 저절로 안 뜬다.
    */
    if (host.classList.contains('lg-dragging')) {
      hide();
      return;
    }

    const img = target as HTMLImageElement;
    const box = img.getBoundingClientRect();
    const plan = planHoverZoom({
      image: { left: box.left, top: box.top, width: box.width, height: box.height },
      cursor: { x: event.clientX, y: event.clientY },
      viewport: { width: window.innerWidth, height: window.innerHeight },
      naturalWidth: img.naturalWidth || undefined,
      zoom,
    });
    if (!plan) {
      hide();
      return;
    }

    // currentSrc 를 먼저 본다 — srcset 을 쓰면 브라우저가 실제로 받은 주소가 이쪽이다.
    const src = img.currentSrc || img.src;
    if (!src) {
      hide();
      return;
    }

    loupe.style.left = `${plan.loupe.left}px`;
    loupe.style.top = `${plan.loupe.top}px`;
    loupe.style.width = `${plan.loupe.width}px`;
    loupe.style.height = `${plan.loupe.height}px`;

    if (paintedSrc !== src) {
      // url(...) 안에서 따옴표만 막으면 된다. 주소는 우리 S3 에서 온 것이다.
      loupe.style.backgroundImage = `url("${src.replace(/"/g, '%22')}")`;
      paintedSrc = src;
    }
    loupe.style.backgroundSize = `${plan.bg.width}px ${plan.bg.height}px`;
    loupe.style.backgroundPosition = `${plan.bg.x}px ${plan.bg.y}px`;

    if (!shown) {
      shown = true;
      loupe.style.display = 'block';
      document.body.classList.add(CURSOR_HIDDEN);
    }
  };

  /*
    창 밖으로 커서가 나가면 mousemove 가 더 이상 울리지 않아 창이 켜진 채 남는다.
    나가는 순간을 따로 듣는다.
  */
  const onLeaveWindow = () => hide();

  // capture 로 듣는다. lightGallery 가 중간에서 이벤트를 멈춰도 우리는 받는다.
  document.addEventListener('mousemove', onMove, true);
  document.addEventListener('mouseleave', onLeaveWindow);
  window.addEventListener('blur', onLeaveWindow);

  return () => {
    document.removeEventListener('mousemove', onMove, true);
    document.removeEventListener('mouseleave', onLeaveWindow);
    window.removeEventListener('blur', onLeaveWindow);
    document.body.classList.remove(CURSOR_HIDDEN);
    loupe.remove();
  };
}
