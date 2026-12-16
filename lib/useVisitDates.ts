'use client';

import { useEffect, useState } from 'react';

/*
  방문 희망 날짜 띠(오늘부터 N일)를 **브라우저에서만** 만든다.

  왜 이렇게까지 하나 —

  전에는 그리는 자리에서 바로 `new Date()` 를 불렀다. 그 코드는 서버에서 한 번,
  브라우저에서 또 한 번 돈다. 서버가 그려 둔 HTML 은 캐시에 남아 다음 날까지
  쓰이는데, 그러면 서버 HTML 은 "15일부터", 브라우저는 "16일부터"가 된다.

  React 는 글자가 한 자라도 다르면 **그 화면 전체를 버리고 처음부터 다시 그린다**
  (hydration 실패 — React #418 · #423 · #425). 데스크톱에서는 눈에 안 띄지만
  휴대폰에서는 화면이 떴다가 한 번 꺼졌다 다시 그려지고, 그 사이에 누른 것은
  전부 먹히지 않는다. "휴대폰에서 잘 안 된다"가 이것이었다.

  그래서 서버에서는 빈 배열을 돌려주고(띠 자리만 비워 둔다), 붙고 나서 채운다.
  서버가 날짜를 아예 안 그리면 날짜가 밀릴 일이 없다.

  ⚠ `toISOString()` 로 날짜를 만들지 않는다. 그건 UTC 기준이라, 한국 시간으로
    새벽 0시~오전 9시 사이에는 **전날**이 나온다. 직접 자릿수를 맞춘다.
*/
export interface VisitDate {
  /** 'YYYY-MM-DD' — 보고 계신 기기의 날짜다. */
  full: string;
  /** '월', '화' … */
  dayName: string;
  dateNum: number;
  weekend: boolean;
}

const DAY_NAMES = ['일', '월', '화', '수', '목', '금', '토'];

function build(days: number): VisitDate[] {
  return Array.from({ length: days }, (_, i) => {
    const d = new Date();
    d.setDate(d.getDate() + i);
    return {
      full: `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`,
      dayName: DAY_NAMES[d.getDay()],
      dateNum: d.getDate(),
      weekend: d.getDay() === 0 || d.getDay() === 6,
    };
  });
}

export function useVisitDates(days = 14): VisitDate[] {
  const [dates, setDates] = useState<VisitDate[]>([]);
  useEffect(() => {
    setDates(build(days));
  }, [days]);
  return dates;
}
