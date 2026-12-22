/*
  갤러리 사진 위에 커서를 대면 그 자리를 확대해 보여 준다 — PC 전용.

  ── 왜 이렇게 짰나 ────────────────────────────────────────────────────────────

  전에 한 번 만들었다가 걷어냈다. 그때는 사진 **옆에** 확대창을 띄우고 사진 위에는
  "지금 보는 자리" 를 알려 주는 네모(렌즈)를 얹는 방식이었는데, 그 네모의 자리와
  크기를 손으로 계산하다 어긋나서 사진 밖으로 삐져나왔다.

  이번에는 계산할 것을 없앴다.

  1. 확대한 그림을 **사진이 있던 바로 그 자리에, 그 크기 그대로** 덮는다.
     자리·크기는 getBoundingClientRect() 값을 position:fixed 에 글자 그대로 넣는다.
     더하거나 빼는 값이 없으니 어긋날 수가 없다.
  2. 확대는 background-size / background-position 으로 한다. 브라우저가 하는
     계산이라 우리가 틀릴 자리가 없다. 커서가 사진의 30% 지점에 있으면
     background-position 도 30% — 그게 전부다.
  3. 원래 <img> 는 **건드리지 않는다.** src 도, style 도, class 도 그대로 둔다.
     전에 로딩이 끝나지 않았던 사고는 슬라이드의 src 를 바꾼 데서 났다.
     여기서는 읽기만 한다.
  4. MutationObserver 를 쓰지 않는다. mousemove 하나만 듣는다.

  겹치기 순서: lightGallery 안에서 사진은 z-index 1060, 아래 사진 띠는 1080,
  위 도구막대는 1082다. 덮개를 **1070** 에 두면 사진 위, 띠·도구막대 아래가 된다 —
  확대 중에도 ✕ 와 사진 띠는 가려지지 않는다. 그래서 body 가 아니라 .lg-outer
  **안에** 넣는다(body 에 넣으면 .lg-outer 통째로 위에 떠서 도구막대를 가린다).
*/

/** 몇 배로 확대할지. 1600px 사진이 화면에서 1066px 로 보이니 2.6배면 원본 픽셀을 넘어선다. */
const DEFAULT_ZOOM = 2.6;

/** 이보다 작게 보이는 사진은 건너뛴다 — 확대해 봐야 볼 것이 없고, 띠의 썸네일일 수도 있다. */
const MIN_SIDE = 40;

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

function clamp01(n: number): number {
  if (!Number.isFinite(n)) return 0;
  if (n < 0) return 0;
  if (n > 1) return 1;
  return n;
}

/**
 * 커서 확대를 켠다. 끄는 함수를 돌려준다.
 *
 * 갤러리가 열려 있는 동안에만 부르고, 닫힐 때 돌려받은 함수를 부르면 된다.
 * .lg-outer 가 아직 없으면(갤러리가 안 열렸으면) 아무것도 하지 않는다.
 */
export function attachHoverZoom(zoom: number = DEFAULT_ZOOM): () => void {
  const noop = () => {};
  if (typeof document === 'undefined') return noop;

  const outer = document.querySelector<HTMLElement>('.lg-outer');
  if (!outer) return noop;

  const lens = document.createElement('div');
  lens.className = 'rz-lens';
  lens.setAttribute('aria-hidden', 'true');
  outer.appendChild(lens);

  // 지금 덮개에 깔아 둔 사진 주소. 같은 사진이면 다시 넣지 않는다 —
  // mousemove 는 1초에 수십 번 울리는데 그때마다 background-image 를 새로 쓰면
  // 브라우저가 매번 그림을 다시 그린다.
  let paintedSrc = '';

  const hide = () => {
    if (lens.style.display === 'none' || lens.style.display === '') return;
    lens.style.display = 'none';
    paintedSrc = '';
  };
  hide();

  const onMove = (event: MouseEvent) => {
    const target = event.target as HTMLElement | null;

    // 사진 위가 아니면 끈다. 도구막대·사진 띠·빈 자리 전부 여기로 걸린다.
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
      이미 확대(두 번 누르기·핀치)한 상태면 비켜 준다.

      두 가지 확대가 겹치면 어느 쪽이 움직이는 건지 알 수 없게 된다.
      끌어서 옮기는 중(lg-dragging)에도 마찬가지다.
    */
    if (host.classList.contains('lg-zoomed') || host.classList.contains('lg-dragging')) {
      hide();
      return;
    }

    const img = target as HTMLImageElement;
    const rect = img.getBoundingClientRect();
    if (rect.width < MIN_SIDE || rect.height < MIN_SIDE) {
      hide();
      return;
    }

    // currentSrc 를 먼저 본다 — srcset 을 쓰면 브라우저가 실제로 받은 주소가 이쪽이다.
    const src = img.currentSrc || img.src;
    if (!src) {
      hide();
      return;
    }

    // 사진이 있던 자리에 글자 그대로 포갠다. 더하고 빼는 값이 없다.
    lens.style.left = `${rect.left}px`;
    lens.style.top = `${rect.top}px`;
    lens.style.width = `${rect.width}px`;
    lens.style.height = `${rect.height}px`;

    if (paintedSrc !== src) {
      // url(...) 안에서 따옴표만 막으면 된다. 주소는 우리 S3 에서 온 것이다.
      lens.style.backgroundImage = `url("${src.replace(/"/g, '%22')}")`;
      paintedSrc = src;
    }
    lens.style.backgroundSize = `${rect.width * zoom}px ${rect.height * zoom}px`;

    const px = clamp01((event.clientX - rect.left) / rect.width);
    const py = clamp01((event.clientY - rect.top) / rect.height);
    lens.style.backgroundPosition = `${px * 100}% ${py * 100}%`;

    lens.style.display = 'block';
  };

  /*
    창 밖으로 커서가 나가면 mousemove 가 더 이상 울리지 않아 덮개가 켜진 채 남는다.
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
  };
}
