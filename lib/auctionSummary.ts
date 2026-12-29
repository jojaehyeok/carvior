/**
 * 경매 현황 집계 — 대수와 마감 시각만.
 *
 * 전에는 이걸 app/api/auction/summary/route.ts 로 뒀는데, 그 주소가 프로덕션에서
 * 404 를 돌려줬다. Apache 가 /api/* 를 NestJS 로 넘기고 Next 라우트는 화이트리스트에만
 * 있어서다. 404 본문 {"statusCode":404} 가 그대로 상태에 들어가 sum.live 가 undefined 가
 * 됐고, 화면이 통째로 "Something went wrong" 으로 떨어졌다.
 *
 * 그래서 라우트를 없애고 서버 컴포넌트에서 직접 부른다. 왕복 한 번이 줄고,
 * 화이트리스트에 손댈 일도 없다.
 *
 * 매물 목록 자체는 자동차관리법 제65조의2 때문에 승인된 딜러에게만 내준다.
 * 그 문은 그대로 둔다 — 여기서 나가는 건 숫자뿐이고, 어느 한 대를 가리킬 수 있는
 * 값(차종·가격·차량번호)은 하나도 없다.
 */

import fs from 'fs';
import path from 'path';

const NEST_BASE = 'http://localhost:4000/api/v1/admin/store-items';
const INTERNAL_KEY = process.env.STORE_ITEMS_INTERNAL_KEY ?? '';
const DATA_PATH = path.join(process.cwd(), 'data', 'store-items.json');

export interface AuctionSummary {
  live: number;
  closingToday: number;
  withReport: number;
  /** 가장 가까운 마감 시각(ISO). 없으면 null. */
  nextCloseAt: string | null;
}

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
      cache: 'no-store',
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

export async function loadAuctionSummary(): Promise<AuctionSummary> {
  const rows = await load();
  const live = rows.filter(r => r.status === 'active');

  const now = Date.now();
  const DAY = 24 * 60 * 60 * 1000;

  const ends = live
    .map(r => (r.auctionEndAt ? new Date(r.auctionEndAt).getTime() : NaN))
    .filter(t => Number.isFinite(t) && t > now)
    .sort((a, b) => a - b);

  return {
    live: live.length,
    closingToday: ends.filter(t => t - now < DAY).length,
    withReport: live.filter(r => r.hasReport || (r.inspections?.length ?? 0) > 0).length,
    nextCloseAt: ends.length ? new Date(ends[0]).toISOString() : null,
  };
}
