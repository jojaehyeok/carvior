'use client';

// 가만히 둬도 옆으로 흐르는 무한 띠. 차 구경 띠와 후기 띠가 같이 쓴다.
//
// 무한은 같은 한 벌을 두 번 깔고, 한 벌 폭을 지나는 순간 scrollLeft에서 그만큼 빼는
// 방식이다. 같은 그림이 이어지므로 눈에는 끊김이 보이지 않는다.
//
// ⚠ 저절로 움직이는 것에는 대가가 있다. 읽으려는 순간 글자가 도망가면 화만 난다.
//   그래서 멈출 자리를 넉넉히 뒀다:
//     · 마우스를 올리거나 포커스가 들어오면 멈춘다(읽거나 누르려는 중이다)
//     · 밀거나 휠을 굴리면 잠시 양보한 뒤 다시 흐른다. 바로 재개하면 손가락과 싸운다
//     · 다른 탭에 가 있는 동안엔 돌리지 않는다(배터리를 쓸 이유가 없다)
//     · prefers-reduced-motion을 켠 사람에겐 **아예 움직이지 않는다** — 멀미·전정기관
//       문제로 꺼둔 설정이라 "조금만 움직이는" 타협은 없다. 손으로 미는 것만 남는다
//
// ⚠ 되풀이가 거짓말이 되는 경우가 있다. 항목이 적을 때 한 벌을 여러 번 깔면 보는 사람은
//   그만큼 많다고 읽는다(후기 3개가 12개처럼 보인다). 그래서 minToFlow 아래면 띠를
//   아예 돌리지 않고 되풀이도 하지 않는다. 판단은 쓰는 쪽에서 넘긴다.

import {
  forwardRef, useCallback, useEffect, useImperativeHandle, useMemo, useRef,
} from 'react';

export interface RailHandle {
  nudge: (dir: 1 | -1) => void;
}

interface Props<T> {
  items: T[];
  render: (item: T, index: number) => React.ReactNode;
  /** 초당 흐르는 픽셀. 글이 많은 띠는 느려야 읽힌다. */
  speed?: number;
  /** 한 벌이 이것보다 적으면 화면이 비므로 되풀이해 채운다. */
  minPerSet?: number;
  /** 항목이 이 수 미만이면 흐르지 않고 되풀이도 하지 않는다. */
  minToFlow?: number;
  /** 손으로 민 뒤 다시 흐르기까지(ms). */
  resumeDelay?: number;
  /** 양 끝 그라데이션 색 — 배경색에 맞춰야 자연스럽다. */
  fade?: 'white' | 'slate';
  className?: string;
}

function AutoScrollRailInner<T>(
  { items, render, speed = 32, minPerSet = 8, minToFlow = 2, resumeDelay = 2500, fade = 'white', className = '' }: Props<T>,
  ref: React.Ref<RailHandle>,
) {
  const railRef = useRef<HTMLDivElement>(null);
  // rAF 안에서 읽는 값들 — state로 두면 매 프레임 리렌더가 돌아 띠가 끊긴다.
  const pausedRef = useRef(false);
  const resumeAtRef = useRef(0);

  const flows = items.length >= minToFlow;

  const set = useMemo(() => {
    if (!items.length) return [];
    if (!flows) return items; // 적을 땐 있는 그대로. 되풀이하면 많아 보인다.
    const reps = Math.max(1, Math.ceil(minPerSet / items.length));
    return Array.from({ length: reps }).flatMap(() => items);
  }, [items, flows, minPerSet]);

  const hold = useCallback(() => { resumeAtRef.current = Date.now() + resumeDelay; }, [resumeDelay]);

  useImperativeHandle(ref, () => ({
    nudge: (dir: 1 | -1) => {
      const el = railRef.current;
      if (!el) return;
      hold();
      const amount = Math.max(el.clientWidth * 0.85, 240);
      // 왼쪽 끝에서 더 왼쪽을 누르면 두 번째 벌의 같은 자리로 옮겨놓고 민다.
      // 그림이 같아서 건너뛴 티가 안 나고, 띠가 왼쪽에서 막히지 않는다.
      if (flows && dir === -1 && el.scrollLeft < amount) {
        const half = el.scrollWidth / 2;
        if (half > 0) el.scrollLeft += half;
      }
      el.scrollBy({ left: dir * amount, behavior: 'smooth' });
    },
  }), [hold, flows]);

  useEffect(() => {
    const el = railRef.current;
    if (!el || !flows || set.length === 0) return;

    const reduce = window.matchMedia?.('(prefers-reduced-motion: reduce)');
    if (reduce?.matches) return;

    let raf = 0;
    let last = performance.now();

    const step = (now: number) => {
      const dt = Math.min(now - last, 100) / 1000; // 탭을 다시 열었을 때 확 튀지 않게 상한
      last = now;

      if (!pausedRef.current && Date.now() >= resumeAtRef.current && !document.hidden) {
        el.scrollLeft += speed * dt;
      }

      // ⚠ 왼쪽(scrollLeft===0)에서도 되감고 싶지만, 처음 켜질 때도 0이라 그렇게 하면
      //   띠가 뜨자마자 한 번 튄다. 왼쪽은 벽으로 두고 화살표에서만 처리한다(위 nudge).
      const half = el.scrollWidth / 2;
      if (half > 0 && el.scrollLeft >= half) el.scrollLeft -= half;

      raf = requestAnimationFrame(step);
    };

    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, [set, flows, speed]);

  if (!items.length) return null;

  const fadeFrom = fade === 'slate' ? 'from-slate-50' : 'from-white';

  return (
    <div className="relative">
      {/* 띠가 화면 밖으로 이어진다는 신호.
          ⚠ pointer-events-none이 없으면 이 덮개가 카드 클릭을 먹는다. */}
      <div className={`pointer-events-none absolute inset-y-0 left-0 w-10 bg-gradient-to-r ${fadeFrom} to-transparent z-10`} />
      <div className={`pointer-events-none absolute inset-y-0 right-0 w-10 bg-gradient-to-l ${fadeFrom} to-transparent z-10`} />

      <div
        ref={railRef}
        onMouseEnter={() => { pausedRef.current = true; }}
        onMouseLeave={() => { pausedRef.current = false; }}
        onFocusCapture={() => { pausedRef.current = true; }}
        onBlurCapture={() => { pausedRef.current = false; }}
        onPointerDown={hold}
        onWheel={hold}
        onTouchStart={hold}
        className={`flex gap-4 overflow-x-auto no-scrollbar items-stretch ${className}`}
      >
        {set.map((item, i) => render(item, i))}
        {/* 두 번째 벌 — 눈에만 있는 복제라 읽어주는 장치에서는 숨긴다. */}
        {flows && (
          <div className="contents" aria-hidden="true">
            {set.map((item, i) => render(item, i + set.length))}
          </div>
        )}
      </div>
    </div>
  );
}

// 제네릭을 유지한 채 forwardRef를 쓰려면 이 캐스팅이 필요하다(React 타입의 한계).
export const AutoScrollRail = forwardRef(AutoScrollRailInner) as <T>(
  p: Props<T> & { ref?: React.Ref<RailHandle> },
) => React.ReactElement;
