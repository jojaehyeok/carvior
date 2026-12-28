import { NextResponse } from 'next/server';
import fs from 'fs';
import path from 'path';

/**
 * 경매 대문에 띄울 숫자만.
 *
 * 매물 목록 자체는 자동차관리법 제65조의2 때문에 승인된 딜러에게만 내준다
 * (/api/admin/store-items 가 403 을 주는 이유다). 그 문은 그대로 둔다.
 *
 * 다만 "지금 몇 대가 올라와 있는지" 까지 가려 두면, 처음 온 딜러는 빈 페이지를
 * 보고 그냥 나간다. 그래서 대수와 마감 시각만 세어서 내보낸다. 차종도 가격도
 * 차량번호도 나가지 않는다 — 어느 한 대를 가리킬 수 있는 값은 하나도 없다.
 */

const NEST_BASE = 'http://localhost:4000/api/v1/admin/store-items';
const INTERNAL_KEY = process.env.STORE_ITEMS_INTERNAL_KEY ?? '';
const DATA_PATH = path.join(process.cwd(), 'data', 'store-items.json');

interface Row {
  status?: string;
  auctionEndAt?: string;
  hasReport?: boolean;
  inspections?: unknown[];
}

async function load(): Promise<Row[]> {
  try {
    const res = await fetch(NEST_BASE, {
      headers: { 'x-internal-key': INTERNAL_KEY },
      signal: AbortSignal.timeout(3000),
    });
    if (res.ok) {
      const data = await res.json();
      return Array.isArray(data) ? data : (data.items ?? []);
    }
  } catch {
    /* NestJS 가 안 떠 있으면 아래 파일로 떨어진다 */
  }
  try {
    return JSON.parse(fs.readFileSync(DATA_PATH, 'utf-8'));
  } catch {
    return [];
  }
}

export async function GET() {
  const rows = await load();
  const live = rows.filter(r => r.status === 'active');

  const now = Date.now();
  const DAY = 24 * 60 * 60 * 1000;

  const ends = live
    .map(r => (r.auctionEndAt ? new Date(r.auctionEndAt).getTime() : NaN))
    .filter(t => Number.isFinite(t) && t > now)
    .sort((a, b) => a - b);

  return NextResponse.json(
    {
      live: live.length,
      closingToday: ends.filter(t => t - now < DAY).length,
      withReport: live.filter(r => r.hasReport || (r.inspections?.length ?? 0) > 0).length,
      /** 가장 가까운 마감 시각. 없으면 null. */
      nextCloseAt: ends.length ? new Date(ends[0]).toISOString() : null,
    },
    // 대문에서 부르는 값이라 잠깐은 그대로 내준다 — 숫자 하나 때문에 매번 들어갈 일은 없다.
    { headers: { 'Cache-Control': 'public, max-age=60, s-maxage=60' } },
  );
}
