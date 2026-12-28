import { NextRequest, NextResponse } from 'next/server';

/**
 * 카젠 차량정보 조회.
 *
 * ⚠ 외부 유료 조회다. 같은 차를 두 번 물으면 두 번 나간다. 그래서 한 번 받아 온
 *   답은 들고 있다가 그대로 돌려준다. 새로고침이나 뒤로가기로 같은 화면에 다시
 *   들어오는 일이 잦아서, 캐시가 없으면 그 횟수만큼 돈이 샌다.
 *
 * 프로세스 메모리에 둔다. 재배포하면 비는데, 그건 괜찮다 — 막으려는 건 한 사람이
 * 한자리에서 같은 차를 거듭 조회하는 경우다.
 */

const API_URL = 'https://datahub-dev.scraping.co.kr/assist/common/carzen/CarAllInfoInquiry';
const API_TOKEN = process.env.CARZEN_API_TOKEN || '24166635b0e744d69cc91bb2ae520fe19abcec3e';

const TTL_MS = 24 * 60 * 60 * 1000;
const MAX_ENTRIES = 500;

const cache = new Map<string, { at: number; data: unknown }>();

/** 실패한 답은 담지 않는다 — 다음에 다시 물어볼 여지를 남긴다. */
function isUsable(data: any): boolean {
  if (!data || typeof data !== 'object') return false;
  if (data.errCode && String(data.errCode) !== '0000') return false;
  return true;
}

export async function POST(request: NextRequest) {
  const { licensePlate, ownerName } = await request.json();

  const key = `${String(licensePlate ?? '').replace(/[\s-]/g, '')}|${String(ownerName ?? '').trim()}`;

  const hit = cache.get(key);
  if (hit && Date.now() - hit.at < TTL_MS) {
    return NextResponse.json(hit.data);
  }

  try {
    const response = await fetch(API_URL, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Token ${API_TOKEN}`,
      },
      body: JSON.stringify({
        REGINUMBER: licensePlate,
        OWNERNAME: ownerName,
      }),
    });

    if (!response.ok) {
      throw new Error(`API request failed with status ${response.status}`);
    }

    const data = await response.json();

    if (isUsable(data)) {
      // 오래된 것부터 버린다. 맵이 무한정 자라면 그게 더 큰 문제가 된다.
      if (cache.size >= MAX_ENTRIES) {
        let oldestKey: string | null = null;
        let oldestAt = Infinity;
        cache.forEach((v, k) => {
          if (v.at < oldestAt) { oldestAt = v.at; oldestKey = k; }
        });
        if (oldestKey) cache.delete(oldestKey);
      }
      cache.set(key, { at: Date.now(), data });
    }

    return NextResponse.json(data);
  } catch (error) {
    console.error('carinfo 조회 실패:', error);
    return NextResponse.json({ errCode: '9999', errMsg: 'Internal Server Error' }, { status: 500 });
  }
}
