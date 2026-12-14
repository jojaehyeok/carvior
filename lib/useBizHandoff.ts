'use client';

import { useState } from 'react';
import { useApiToken } from '@/lib/useApiToken';

/** 카비어 비즈 주소 — 환경에 따라 달라서 env 로 둔다. */
export const BIZ_URL = process.env.NEXT_PUBLIC_BIZ_URL || 'https://biz.carvior.store';

/*
  카비어 비즈로 로그인된 채 넘어간다.

  백엔드에서 90초짜리 표를 끊어 주소 뒤(#)에 실어 보낸다. 물음표(?)가 아니라 #인
  이유: # 뒤는 서버로 안 가서 중간 프록시 접속기록·리퍼러에 표가 남지 않는다.

  로그인 토큰(apiToken)을 그대로 보내지 않는다 — 그건 30일짜리라, 주소에 실으면
  브라우저 기록에 남고 그 하나로 carvior 계정 전체가 열린다.

  표를 못 받아도 그냥 보낸다. 저쪽 로그인 화면이 뜰 뿐이고, 여기서 막아 세우면
  "눌러도 아무 일이 없다"가 된다 — 그게 제일 나쁘다.

  헤더 드롭다운과 마이페이지 두 군데서 쓴다. 각자 복사해 두면 한쪽만 고치는 날이
  반드시 오므로 여기 한 벌만 둔다.
*/
export function useBizHandoff() {
  const [bizBusy, setBizBusy] = useState(false);
  const { token: apiToken } = useApiToken();

  const goBiz = async () => {
    if (!apiToken) {
      window.open(BIZ_URL, '_blank', 'noopener');
      return;
    }
    setBizBusy(true);
    try {
      const res = await fetch(`${process.env.NEXT_PUBLIC_API_ENDPOINT}/biz/handoff`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${apiToken}` },
      });
      const data = await res.json().catch(() => null);
      const url = data?.token
        ? `${BIZ_URL}/#carvior=${encodeURIComponent(data.token)}`
        : BIZ_URL;
      window.open(url, '_blank', 'noopener');
    } catch {
      window.open(BIZ_URL, '_blank', 'noopener');
    } finally {
      setBizBusy(false);
    }
  };

  return { goBiz, bizBusy };
}
