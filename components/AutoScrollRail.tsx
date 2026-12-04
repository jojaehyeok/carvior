'use client';

// 가만히 둬도 옆으로 흐르는 무한 띠. 차 구경 띠·차종 후기 띠·평가사 후기 띠가 같이 쓴다.
//
// 움직임은 **CSS가 한다**(styles/globals.css의 carvior-marquee). 같은 한 벌을 두 벌 깔고
// translateX(-50%)까지 미는 게 전부다. 처음과 끝이 같은 그림이라 이음매가 안 보인다.
//
// ⚠ 전엔 rAF로 scrollLeft를 밀었는데 띠가 아예 안 움직였다. 초당 32px이면 한 프레임에
//   0.53px인데, scrollLeft에 0.53을 더하면 브라우저가 정수로 반올림해 되읽을 때 0이다.
//   매 프레임 0을 더하는 꼴이었다. transform은 소수점이 살아 있고 합성 단계에서 처리돼
//   리플로우도 없다. JS는 "몇 초에 한 바퀴냐"를 재서 넘겨주는 일만 한다.
//
// ⚠ 되풀이가 거짓말이 되는 경우가 있다. 항목이 적을 때 한 벌을 여러 번 깔면 보는 사람은
//   그만큼 많다고 읽는다(후기 3개가 12개처럼 보인다). 그래서 minToFlow 아래면 띠를
//   돌리지도 되풀이하지도 않는다. 판단 기준은 쓰는 쪽에서 넘긴다.

import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';

interface Props<T> {
  items: T[];
  render: (item: T, index: number) => React.ReactNode;
  /** 초당 흐르는 픽셀. 글이 많은 띠는 느려야 읽힌다. */
  speed?: number;
  /** 한 벌이 이것보다 적으면 화면이 비므로 되풀이해 채운다. */
  minPerSet?: number;
  /** 항목이 이 수 미만이면 흐르지 않고 되풀이도 하지 않는다. */
  minToFlow?: number;
  /** 양 끝 그라데이션 색 — 배경색에 맞춰야 자연스럽다. */
  fade?: 'white' | 'slate';
  /** 카드 사이 간격(rem). 꼬리 여백도 같은 값으로 들어간다(이음매 정렬). */
  gapRem?: number;
  className?: string;
}

export function AutoScrollRail<T>({
  items, render, speed = 32, minPerSet = 8, minToFlow = 2, fade = 'white', gapRem = 1, className = '',
}: Props<T>) {
  const trackRef = useRef<HTMLDivElement>(null);
  const [duration, setDuration] = useState(40);

  const flows = items.length >= minToFlow;

  const set = useMemo(() => {
    if (!items.length) return [];
    if (!flows) return items; // 적을 땐 있는 그대로. 되풀이하면 많아 보인다.
    const reps = Math.max(1, Math.ceil(minPerSet / items.length));
    return Array.from({ length: reps }).flatMap(() => items);
  }, [items, flows, minPerSet]);

  // 한 바퀴에 몇 초인지는 실제 폭에서 구한다 — 그래야 카드가 몇 장이든 체감 속도가 같다.
  // 고정 초로 두면 카드가 늘어날수록 빨라져서 글이 안 읽힌다.
  useLayoutEffect(() => {
    const el = trackRef.current;
    if (!el || !flows) return;

    const measure = () => {
      const oneSet = el.scrollWidth / 2;
      if (oneSet > 0) setDuration(Math.max(8, oneSet / speed));
    };
    measure();

    // 사진이 뒤늦게 뜨거나 창 크기가 바뀌면 폭이 달라진다.
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => ro.disconnect();
  }, [set, flows, speed]);

  // 사진이 다 로드된 뒤 한 번 더 재어준다(lazy 이미지가 폭을 늦게 바꾼다).
  useEffect(() => {
    if (!flows) return;
    const t = setTimeout(() => {
      const el = trackRef.current;
      if (!el) return;
      const oneSet = el.scrollWidth / 2;
      if (oneSet > 0) setDuration(Math.max(8, oneSet / speed));
    }, 1200);
    return () => clearTimeout(t);
  }, [set, flows, speed]);

  if (!items.length) return null;

  const fadeFrom = fade === 'slate' ? 'from-slate-50' : 'from-white';

  // 흐르지 않을 땐 평범한 가로 스크롤 줄로 둔다.
  if (!flows) {
    return (
      <div className={`flex overflow-x-auto no-scrollbar items-stretch ${className}`} style={{ gap: `${gapRem}rem` }}>
        {set.map((item, i) => render(item, i))}
      </div>
    );
  }

  return (
    <div className={`marquee relative overflow-hidden ${className}`}>
      {/* 띠가 화면 밖으로 이어진다는 신호.
          ⚠ pointer-events-none이 없으면 이 덮개가 카드 클릭을 먹는다. */}
      <div className={`pointer-events-none absolute inset-y-0 left-0 w-10 bg-gradient-to-r ${fadeFrom} to-transparent z-10`} />
      <div className={`pointer-events-none absolute inset-y-0 right-0 w-10 bg-gradient-to-l ${fadeFrom} to-transparent z-10`} />

      <div
        ref={trackRef}
        className="marquee-track items-stretch"
        style={{
          gap: `${gapRem}rem`,
          // 꼬리 여백은 gap과 같아야 -50%가 한 벌과 정확히 맞는다(위 CSS 주석 참고).
          paddingRight: `${gapRem}rem`,
          ['--marquee-duration' as string]: `${duration}s`,
        }}
      >
        {set.map((item, i) => render(item, i))}
        {/* 두 번째 벌 — 눈에만 있는 복제라 읽어주는 장치에서는 숨긴다. */}
        <div className="contents" aria-hidden="true">
          {set.map((item, i) => render(item, i + set.length))}
        </div>
      </div>
    </div>
  );
}
