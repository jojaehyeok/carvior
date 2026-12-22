/*
  갤러리 사진 위에 커서를 대면, 그 자리를 **옆 확대창**에 크게 보여 준다 — PC 전용.

  ── 생긴 모양 ─────────────────────────────────────────────────────────────────

      ┌──────────────────┐        ┌──────────────┐
      │        ┌───┐     │        │              │
      │  사진  │렌즈│     │  ───▶ │   확대창      │
      │        └───┘     │        │              │
      └──────────────────┘        └──────────────┘

  사진 위에는 "지금 보는 자리" 를 알려 주는 네모(렌즈)만 얹고, 확대한 그림은
  사진 **옆 빈 자리**에 따로 띄운다. 사진을 덮지 않으니 전체와 부분을 같이 본다.

  ── 왜 계산을 함수로 떼어 냈나 ───────────────────────────────────────────────

  이 기능은 두 번 깨졌다. 두 번 다 **좌표 계산**이 틀려서였다. 그런 버그는
  터지지 않는다 — 그림이 엉뚱한 자리에 엉뚱한 크기로 뜰 뿐이라 테스트가 없으면
  눈으로 볼 때까지 모른다.

  그래서 자리 계산을 전부 planHoverZoom() 하나에 몰아넣었다. 이 함수는 DOM 을
  모르고 숫자만 받아 숫자만 돌려준다 — 테스트가 닿는다. DOM 쪽은 그 숫자를
  style 에 옮겨 적기만 한다.

  ── 지키는 것 ────────────────────────────────────────────────────────────────

  · 원래 <img> 는 읽기만 한다. src 도 style 도 class 도 건드리지 않는다.
    (슬라이드 src 를 바꿨다가 무한 로딩을 낸 적이 있다.)
  · MutationObserver 를 쓰지 않는다. mousemove 하나만 듣는다.
  · 두 상자 모두 document.body 에 붙인다. lightGallery 가 만든 상자 안에 넣으면
    그쪽이 제 마음대로 지웠다 만들었다 하는 데다, 겹치기 순서도 꼬인다.
  · pointer-events: none — 떠 있어도 두 번 누르기·끌기는 사진이 받는다.
*/

export interface Rect {
  left: number;
  top: number;
  width: number;
  height: number;
}

export interface HoverZoomPlan {
  /** 사진 위에 얹는 네모 — 뷰포트 좌표 */
  lens: Rect;
  /** 확대창 — 뷰포트 좌표 */
  panel: Rect;
  /** 확대창의 background-size(px) 와 background-position(px) */
  bg: { width: number; height: number; x: number; y: number };
  /** 실제로 몇 배로 보이는가 — 안내에 쓴다 */
  scale: number;
}

/** 확대 배율. 2배 아래면 확대한 티가 안 나고, 5배 위면 1600px 사진이 뭉갠다. */
export const MIN_ZOOM = 2;
export const MAX_ZOOM = 5;
export const DEFAULT_ZOOM = 3;

/** 확대창 한 변의 최대·최소 */
const PANEL_MAX = 440;
const PANEL_MIN = 200;

/** 확대창과 사진·화면 가장자리 사이 여백 */
const GAP = 16;

/**
 * 위쪽 도구막대(47px) + 분류 띠(42px) 아래로 확대창을 내린다.
 * 그 위에 겹치면 ✕ 와 분류 칸을 가린다.
 */
const TOP_SAFE = 96;

/**
 * 이보다 작게 보이는 그림은 건너뛴다.
 *
 * 아래 사진 띠의 썸네일이 80×60 이다. 그쪽은 class 로도 걸러지지만, 숫자로도
 * 한 번 더 막아 둔다 — 띠에서 확대창이 뜨면 띠를 가린다.
 */
export const MIN_SIDE = 120;

function clamp(n: number, lo: number, hi: number): number {
  if (!Number.isFinite(n)) return lo;
  if (hi < lo) return lo;
  if (n < lo) return lo;
  if (n > hi) return hi;
  return n;
}

/**
 * 렌즈와 확대창의 자리·크기를 계산한다.
 *
 * @param image    사진이 화면에서 차지한 자리 (getBoundingClientRect 값 그대로)
 * @param cursor   커서 자리 (clientX / clientY)
 * @param viewport 창 크기
 * @param zoom     바라는 배율 — 2~5 로 깎는다
 *
 * @returns 자리 계산 결과. 사진이 너무 작으면 null.
 */
export function planHoverZoom(args: {
  image: Rect;
  cursor: { x: number; y: number };
  viewport: { width: number; height: number };
  zoom?: number;
}): HoverZoomPlan | null {
  const { image, cursor, viewport } = args;

  if (!(image.width >= MIN_SIDE) || !(image.height >= MIN_SIDE)) return null;
  if (!(viewport.width > 0) || !(viewport.height > 0)) return null;

  const zoom = clamp(args.zoom ?? DEFAULT_ZOOM, MIN_ZOOM, MAX_ZOOM);

  // ── 1. 확대창을 어느 쪽에 둘까 ─────────────────────────────────────────────
  // 가로 사진을 16:9 화면에 띄우면 좌우에 빈 자리가 남는다.
  //
  // **오른쪽을 먼저 쓴다.** 넓은 쪽을 고르게 했더니 사진이 조금만 왼쪽으로 치우쳐도
  // 확대창이 왼쪽으로 넘어갔다 — 볼 때마다 자리가 바뀌면 눈이 따라가지 못한다.
  // 오른쪽에 들어갈 자리가 없을 때만 왼쪽으로 넘긴다.
  const roomRight = viewport.width - (image.left + image.width) - GAP * 2;
  const roomLeft = image.left - GAP * 2;
  const putRight = roomRight >= PANEL_MIN || roomRight >= roomLeft;
  const room = putRight ? roomRight : roomLeft;

  // 세로로도 넘치면 안 된다.
  const roomTall = viewport.height - TOP_SAFE - GAP;

  // 빈 자리가 모자라면 사진 위에 겹쳐 띄운다(아예 안 보여 주는 것보다 낫다).
  const overlay = room < PANEL_MIN;
  const widthBudget = overlay ? viewport.width * 0.38 : room;

  const size = Math.floor(
    clamp(Math.min(PANEL_MAX, widthBudget, roomTall), PANEL_MIN, PANEL_MAX),
  );

  // ── 2. 렌즈 크기 ─────────────────────────────────────────────────────────
  // 렌즈 한 변 × 배율 = 확대창 한 변. 그래야 렌즈 안이 확대창을 꽉 채운다.
  // 사진이 작아 렌즈가 사진보다 커지면 사진 크기로 깎는다 — 그만큼 더 확대된다.
  const lensSize = Math.min(size / zoom, image.width, image.height);
  // 깎인 뒤의 실제 배율. 확대창을 꽉 채우려면 이 값을 써야 한다.
  const scale = size / lensSize;

  // ── 3. 렌즈 자리 — 커서를 가운데 두되 사진 밖으로 나가지 않게 ───────────────
  const lensLeft = clamp(
    cursor.x - lensSize / 2,
    image.left,
    image.left + image.width - lensSize,
  );
  const lensTop = clamp(
    cursor.y - lensSize / 2,
    image.top,
    image.top + image.height - lensSize,
  );

  // ── 4. 확대창 자리 ───────────────────────────────────────────────────────
  let panelLeft = putRight ? image.left + image.width + GAP : image.left - GAP - size;
  if (overlay) {
    // 겹칠 때는 화면 가장자리에 붙인다.
    panelLeft = putRight ? viewport.width - GAP - size : GAP;
  }
  panelLeft = clamp(panelLeft, GAP, Math.max(GAP, viewport.width - GAP - size));

  // 세로는 커서를 따라가되, 위 도구막대와 아래 가장자리를 넘지 않는다.
  const panelTop = clamp(
    cursor.y - size / 2,
    TOP_SAFE,
    Math.max(TOP_SAFE, viewport.height - GAP - size),
  );

  // ── 5. 확대창에 깔 그림의 크기와 밀어 넣을 양 ─────────────────────────────
  // 사진 전체를 scale 배로 깔고, 렌즈 왼쪽 위가 확대창 왼쪽 위에 오도록 민다.
  return {
    lens: { left: lensLeft, top: lensTop, width: lensSize, height: lensSize },
    panel: { left: panelLeft, top: panelTop, width: size, height: size },
    bg: {
      width: image.width * scale,
      height: image.height * scale,
      x: -(lensLeft - image.left) * scale,
      y: -(lensTop - image.top) * scale,
    },
    scale,
  };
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

  const lens = document.createElement('div');
  lens.className = 'rz-lens';
  lens.setAttribute('aria-hidden', 'true');

  const panel = document.createElement('div');
  panel.className = 'rz-panel';
  panel.setAttribute('aria-hidden', 'true');

  document.body.appendChild(lens);
  document.body.appendChild(panel);

  // 지금 확대창에 깔아 둔 사진 주소. mousemove 는 1초에 수십 번 울리는데 그때마다
  // background-image 를 새로 쓰면 브라우저가 매번 그림을 다시 그린다.
  let paintedSrc = '';
  let shown = false;

  const hide = () => {
    if (!shown) return;
    shown = false;
    lens.style.display = 'none';
    panel.style.display = 'none';
    paintedSrc = '';
  };
  lens.style.display = 'none';
  panel.style.display = 'none';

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
      이미 확대(두 번 누르기·핀치)했거나 끌고 있는 중이면 비켜 준다.
      두 가지 확대가 겹치면 어느 쪽이 움직이는 건지 알 수 없게 된다.
    */
    if (host.classList.contains('lg-zoomed') || host.classList.contains('lg-dragging')) {
      hide();
      return;
    }

    const img = target as HTMLImageElement;
    const box = img.getBoundingClientRect();
    const plan = planHoverZoom({
      image: { left: box.left, top: box.top, width: box.width, height: box.height },
      cursor: { x: event.clientX, y: event.clientY },
      viewport: { width: window.innerWidth, height: window.innerHeight },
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

    lens.style.left = `${plan.lens.left}px`;
    lens.style.top = `${plan.lens.top}px`;
    lens.style.width = `${plan.lens.width}px`;
    lens.style.height = `${plan.lens.height}px`;

    panel.style.left = `${plan.panel.left}px`;
    panel.style.top = `${plan.panel.top}px`;
    panel.style.width = `${plan.panel.width}px`;
    panel.style.height = `${plan.panel.height}px`;

    if (paintedSrc !== src) {
      // url(...) 안에서 따옴표만 막으면 된다. 주소는 우리 S3 에서 온 것이다.
      panel.style.backgroundImage = `url("${src.replace(/"/g, '%22')}")`;
      paintedSrc = src;
    }
    panel.style.backgroundSize = `${plan.bg.width}px ${plan.bg.height}px`;
    panel.style.backgroundPosition = `${plan.bg.x}px ${plan.bg.y}px`;

    if (!shown) {
      shown = true;
      lens.style.display = 'block';
      panel.style.display = 'block';
    }
  };

  /*
    창 밖으로 커서가 나가면 mousemove 가 더 이상 울리지 않아 상자가 켜진 채 남는다.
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
    lens.remove();
    panel.remove();
  };
}
