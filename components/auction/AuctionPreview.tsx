'use client';

/**
 * 대문에 띄우는 경매 현황 — 숫자와 마감만.
 *
 * 처음에는 매물 카드를 깔았는데, 목록 API 가 승인된 딜러에게만 열려 있어서
 * (자동차관리법 제65조의2) 로그인 전에는 한 대도 못 띄웠다. 그 문을 열지 않기로
 * 했으니, 가려도 되는 것만 센다 — 지금 몇 대가 올라와 있고 몇 대가 오늘 끝나는지.
 *
 * 차종도 가격도 차량번호도 여기 없다. 어느 한 대를 가리킬 수 있는 값은 하나도
 * 내보내지 않는다. 그래도 "지금 돌아가고 있다" 는 건 전해진다. 빈 페이지를 보고
 * 나가는 것보다는 낫다.
 *
 * ⚠ 숫자는 서버 컴포넌트에서 받아 props 로 내려온다. 전에는 여기서 /api/auction/summary 를
 * 불렀는데 프로덕션에서 404 가 났다 — Apache 가 /api/* 를 NestJS 로 넘기고 Next 라우트는
 * 화이트리스트에 있는 것만 통과한다. 404 본문 {"statusCode":404} 가 그대로 상태에 들어가
 * sum.live 가 undefined 가 됐고, toLocaleString() 에서 터져 화면 전체가 에러 바운더리로
 * 떨어졌다. fetch 를 걷어내 그 경로를 아예 없앴다.
 */

import { useEffect, useState } from 'react';
import type { AuctionSummary } from '@/lib/auctionSummary';

export default function AuctionPreview({ summary }: { summary: AuctionSummary | null }) {
  const sum = summary;
  const [now, setNow] = useState(() => Date.now());

  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), 30_000);
    return () => clearInterval(id);
  }, []);

  // 한 대도 없으면 통째로 숨긴다. "0대 진행 중" 은 안 쓰느니만 못하다.
  if (!sum || typeof sum.live !== 'number' || sum.live <= 0) return null;

  const left = sum.nextCloseAt ? new Date(sum.nextCloseAt).getTime() - now : null;

  return (
    <section className="bg-zinc-950 border-y border-white/10">
      <div className="max-w-5xl mx-auto px-5 py-12 md:py-16">
        <div className="flex items-center justify-center gap-2 mb-7">
          <span className="relative flex h-2 w-2">
            <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75" />
            <span className="relative inline-flex rounded-full h-2 w-2 bg-emerald-400" />
          </span>
          <p className="text-[12px] font-bold text-emerald-400 tracking-wide">지금 경매가 돌아가고 있습니다</p>
        </div>

        <div className="grid grid-cols-3 gap-3 md:gap-5 max-w-2xl mx-auto">
          <Stat value={sum.live} unit="대" label="입찰 진행 중" />
          <Stat value={sum.closingToday} unit="대" label="오늘 마감" accent={sum.closingToday > 0} />
          <Stat value={sum.withReport} unit="대" label="진단 리포트 보유" />
        </div>

        {left !== null && left > 0 && (
          <p className="text-center text-[12.5px] text-zinc-400 mt-7">
            가장 빠른 마감까지 <span className="font-black text-white tabular-nums">{fmt(left)}</span> 남았습니다
          </p>
        )}

        <p className="text-center text-[11.5px] text-zinc-600 mt-2.5 leading-relaxed">
          차종·연식·가격은 딜러 인증 후 확인하실 수 있습니다.
        </p>
      </div>
    </section>
  );
}

function Stat({ value, unit, label, accent = false }: {
  value: number; unit: string; label: string; accent?: boolean;
}) {
  return (
    <div className="rounded-2xl bg-white/5 border border-white/10 px-3 py-5 md:py-6 text-center">
      <p className={`text-[30px] md:text-[40px] font-black tabular-nums leading-none mb-2 ${
        accent ? 'text-rose-400' : 'text-white'
      }`}>
        {value.toLocaleString()}
        <span className="text-[13px] md:text-[15px] ml-0.5">{unit}</span>
      </p>
      <p className="text-[11px] md:text-[12px] text-zinc-400 font-medium">{label}</p>
    </div>
  );
}

/** 남은 시간. 하루가 넘으면 날짜로, 아니면 시:분으로. */
function fmt(ms: number): string {
  const m = Math.floor(ms / 60000);
  const d = Math.floor(m / (60 * 24));
  if (d >= 1) return `${d}일 ${Math.floor((m % (60 * 24)) / 60)}시간`;
  const h = Math.floor(m / 60);
  if (h >= 1) return `${h}시간 ${m % 60}분`;
  return `${m}분`;
}
