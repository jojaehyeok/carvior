'use client';

/**
 * 스크롤해서 보이면 떠오른다 — AOS(data-aos) 가 하던 일.
 *
 * 라이브러리를 넣지 않는다. 쓰는 건 fade-up / fade-left / fade-right 셋과 delay 뿐인데,
 * 그걸 위해 번들을 늘릴 이유가 없다. IntersectionObserver 하나면 된다.
 *
 * 방향 이름은 AOS 를 그대로 따른다 — 'right' 는 "오른쪽으로 들어온다", 즉 왼쪽에서
 * 밀려 온다는 뜻이다. 헷갈리기 쉬운데 참조한 쪽과 어긋나면 더 헷갈린다.
 *
 * 한 번 보이면 끝이다. 되감지 않는다 — 스크롤을 오르내릴 때마다 글이 깜빡이면
 * 읽던 사람이 멀미한다.
 */

import { useEffect, useRef, useState, type ReactNode } from 'react';

type Direction = 'up' | 'down' | 'left' | 'right';

interface Props {
  children: ReactNode;
  dir?: Direction;
  /** ms. 같은 줄의 두 번째 덩어리를 조금 늦게 띄울 때 쓴다. */
  delay?: number;
  className?: string;
}

export default function Reveal({ children, dir = 'up', delay = 0, className = '' }: Props) {
  const ref = useRef<HTMLDivElement>(null);
  const [shown, setShown] = useState(false);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;

    // 움직임을 줄이기로 해 둔 분에게는 처음부터 그냥 보여 준다.
    if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) {
      setShown(true);
      return;
    }

    const io = new IntersectionObserver(
      ([entry]) => {
        if (!entry.isIntersecting) return;
        setShown(true);
        io.disconnect();
      },
      { threshold: 0.12, rootMargin: '0px 0px -40px 0px' },
    );
    io.observe(el);
    return () => io.disconnect();
  }, []);

  const from =
    dir === 'right' ? '-translate-x-10'
      : dir === 'left' ? 'translate-x-10'
      : dir === 'down' ? '-translate-y-10'
      : 'translate-y-10';

  return (
    <div
      ref={ref}
      style={{ transitionDelay: `${delay}ms` }}
      className={`transition-all duration-700 ease-out will-change-transform ${
        shown ? 'opacity-100 translate-x-0 translate-y-0' : `opacity-0 ${from}`
      } ${className}`}
    >
      {children}
    </div>
  );
}
