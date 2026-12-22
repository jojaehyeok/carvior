// 마우스를 올린 자리를 그 자리에서 확대해 보여준다(ezPlus 의 inner 모드와 같은 동작).
//
// ── 왜 직접 만드나 ────────────────────────────────────────────────────────────
// MagicZoom 은 유료고, elevateZoom-plus(ezPlus)는 MIT 라 공짜지만 **jQuery 가 있어야**
// 돈다. 카비어 웹은 React/Next 라 jQuery 를 안 쓴다. 돋보기 하나 때문에 30KB 를
// 더 받게 할 이유가 없다 — 하는 일은 결국 "커서 자리를 배경으로 깔고 확대"다.
//
// ── 왜 사진 위에 덮나 ─────────────────────────────────────────────────────────
// lightGallery 의 <img> 에 직접 transform 을 걸면 그쪽이 쥐고 있는 확대·끌기 상태와
// 싸운다. 겹쳐 둔 상자에 background-image 로 그리면 저쪽 DOM 은 한 글자도 안 건드린다.
// 그래서 lightGallery 버전이 올라가도 깨질 자리가 없다.

/** 몇 배로 볼까. 1600px 원본을 1080px 칸에 넣고 2.5배면 원본 해상도를 넘어서지 않는다. */
const ZOOM = 2.5;

export interface HoverZoom {
  /** 어느 사진을 확대할지 바꾼다. 원본 주소를 준다. */
  setSource(originalUrl: string | null): void;
  /** 떼어낸다. 다시 부르면 아무 일도 안 한다. */
  destroy(): void;
}

/**
 * 마우스가 있는 기기에서만 붙인다.
 *
 * 손가락에는 "올린다" 가 없다. 휴대폰에서는 핀치·더블탭이 맞는 손이고, 그쪽은
 * lightGallery 가 이미 해 준다 — 여기서 또 끼어들면 두 확대가 서로 싸운다.
 */
export function supportsHoverZoom(): boolean {
  if (typeof window === 'undefined') return false;
  return window.matchMedia('(pointer: fine)').matches;
}

/**
 * @param host     돋보기 상자를 담을 곳(position 이 잡혀 있어야 한다)
 * @param targetOf 지금 확대할 <img> 를 찾아 준다. 없으면 null.
 * @param pausedIf 참이면 돋보기를 쉰다 — lightGallery 가 이미 확대 중일 때 쓴다.
 */
export function attachHoverZoom(
  host: HTMLElement,
  targetOf: () => HTMLImageElement | null,
  pausedIf: () => boolean,
): HoverZoom {
  let source: string | null = null;
  let dead = false;

  const lens = document.createElement('div');
  lens.className = 'rz-lens';
  lens.setAttribute('aria-hidden', 'true');
  host.appendChild(lens);

  const hide = () => { lens.style.display = 'none'; };
  hide();

  const draw = (e: MouseEvent) => {
    if (dead) return;
    const img = targetOf();
    // 확대 중이면 lightGallery 에 맡긴다. 둘이 같이 그리면 화면이 떨린다.
    if (!img || !source || pausedIf()) { hide(); return; }

    const r = img.getBoundingClientRect();
    if (r.width === 0 || r.height === 0) { hide(); return; }

    const x = e.clientX - r.left;
    const y = e.clientY - r.top;
    // 사진 밖으로 나가면 끈다 — 슬라이드 여백은 사진이 아니다.
    if (x < 0 || y < 0 || x > r.width || y > r.height) { hide(); return; }

    const hostRect = host.getBoundingClientRect();
    lens.style.display = 'block';
    lens.style.left = `${r.left - hostRect.left}px`;
    lens.style.top = `${r.top - hostRect.top}px`;
    lens.style.width = `${r.width}px`;
    lens.style.height = `${r.height}px`;
    lens.style.backgroundImage = `url("${source}")`;
    lens.style.backgroundSize = `${r.width * ZOOM}px ${r.height * ZOOM}px`;
    // 커서가 짚은 지점이 확대본에서도 같은 자리에 오게 민다.
    lens.style.backgroundPosition = `${-(x * ZOOM - x)}px ${-(y * ZOOM - y)}px`;
  };

  host.addEventListener('mousemove', draw);
  host.addEventListener('mouseleave', hide);

  return {
    setSource(originalUrl) {
      source = originalUrl;
      hide();
      // 미리 받아 둔다. 안 그러면 처음 올렸을 때 한 박자 늦게 또렷해진다.
      if (originalUrl) {
        const warm = new Image();
        warm.src = originalUrl;
      }
    },
    destroy() {
      if (dead) return;
      dead = true;
      host.removeEventListener('mousemove', draw);
      host.removeEventListener('mouseleave', hide);
      lens.remove();
    },
  };
}
