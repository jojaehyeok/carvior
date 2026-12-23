/*
  갤러리에서 **마우스 휠을 굴리면 사진이 확대·축소**되게 한다.

  ── 왜 직접 안 그리나 ─────────────────────────────────────────────────────────

  lightGallery 에는 휠 확대가 없다. 그렇다고 우리가 사진에 transform 을 직접
  걸면, 두 번 누르기·핀치·끌기를 하는 lightGallery 의 확대와 같은 자리를 두고
  싸운다 — 어느 쪽이 지금 값을 들고 있는지 알 수 없게 된다.

  그래서 **lightGallery 가 이미 가진 확대·축소 단추를 대신 눌러 준다.** 단추는
  도구막대에 만들어 두되 CSS 로 감춘다(감춘 단추도 click() 은 그대로 먹는다).
  계산은 전부 lightGallery 가 하니 우리가 틀릴 자리가 없고, 두 번 누르기·핀치와도
  같은 상태를 쓴다.

  ── 지키는 것 ────────────────────────────────────────────────────────────────

  · 휠은 { passive: false } 로 들어야 preventDefault 가 먹는다. 안 막으면 뒤쪽
    페이지가 같이 굴러가거나 브라우저가 화면을 통째로 확대한다.
  · 휠은 한 번 굴려도 수십 번 울린다(특히 트랙패드). 그대로 단추를 누르면
    한 칸 굴렸는데 끝까지 확대된다 — 사이에 시간 간격을 둔다.
  · MutationObserver 를 쓰지 않는다. 리스너 하나다.
*/

/** 이 시간 안에 들어온 휠은 무시한다. 너무 짧으면 한 번 굴려도 끝까지 확대된다. */
const STEP_INTERVAL = 130;

/** 트랙패드의 아주 작은 움직임은 세지 않는다. */
const MIN_DELTA = 2;

/**
 * 휠 확대를 켠다. 끄는 함수를 돌려준다.
 *
 * 갤러리가 열려 있는 동안에만 부른다.
 */
export function watchWheelZoom(): () => void {
  const noop = () => {};
  if (typeof document === 'undefined') return noop;

  let last = 0;

  const onWheel = (event: WheelEvent) => {
    const target = event.target as HTMLElement | null;
    const host = target?.closest?.('.lg-outer') as HTMLElement | null;
    if (!host) return;

    /*
      갤러리 위에서는 휠이 페이지를 굴리거나 브라우저를 확대하지 못하게 막는다.

      ⚠ Ctrl+휠 도 똑같이 막는다. 처음엔 "브라우저 확대는 일부러 쓴 것일 수 있다"
        며 그대로 뒀는데, 그랬더니 그냥 굴리면 사진이 커지고 Ctrl 을 누른 채
        굴리면 화면 전체가 커져서 **같은 손짓이 두 가지로 갈렸다.** 사진을 보는
        중에 그 둘을 구분해 가며 쓸 사람은 없다 — 갤러리 안에서는 휠이 하는 일을
        하나로 못 박는다. 갤러리를 닫으면 브라우저 확대는 그대로 된다.
    */
    event.preventDefault();

    if (Math.abs(event.deltaY) < MIN_DELTA) return;

    const now = Date.now();
    if (now - last < STEP_INTERVAL) return;
    last = now;

    /*
      단추 id 는 lg-zoom-in-{갤러리번호} 꼴이고, 바깥 상자는 lg-outer-{같은 번호} 다.
      열려 있는 갤러리의 번호를 그 id 에서 떼어 쓴다 — 번호를 짐작하지 않는다.
    */
    const suffix = host.id.startsWith('lg-outer-') ? host.id.slice('lg-outer'.length) : '';
    const name = event.deltaY < 0 ? 'lg-zoom-in' : 'lg-zoom-out';
    const button = document.getElementById(name + suffix);
    button?.click();
  };

  document.addEventListener('wheel', onWheel, { passive: false, capture: true });
  return () => {
    document.removeEventListener('wheel', onWheel, { capture: true } as EventListenerOptions);
  };
}
