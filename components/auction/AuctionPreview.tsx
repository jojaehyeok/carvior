'use client';

/**
 * 대문에 올리는 매물 미리보기.
 *
 * 전에는 대문이 설명만 했다. 딜러가 들어와서 볼 게 없으면 그냥 나간다 — "진단 완료
 * 차량만 올라옵니다" 라는 문장 백 개보다 지금 올라온 차 여섯 대가 세다.
 *
 * ⚠ 여기는 로그인 전 화면이다. 차종·연식·주행거리까지만 내보내고 값과 차량번호는
 *   가린다. 입찰 화면(/auction/market)은 AuctionAccessGate 뒤에 그대로 둔다 —
 *   이 미리보기가 그 문을 대신 여는 것이 아니다.
 *
 * 가린 값은 숨기는 동시에 끌어당기는 자리다. 얼마인지 보려면 인증해야 한다.
 */

import { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import type { AuctionItem } from './shared';
import { NEW_MS, URGENT_MS, getTimeLeftMs } from './shared';

function firstPhoto(item: AuctionItem): string | null {
  const groups = item.photos ? Object.values(item.photos) : [];
  for (const g of groups) if (Array.isArray(g) && g[0]) return g[0];
  return null;
}

/** 마감일이 없는 매물은 정렬에서 맨 뒤로 — 급할 게 없다. */
const leftOf = (i: AuctionItem) => getTimeLeftMs(i.auctionEndAt) ?? Number.POSITIVE_INFINITY;

function leftLabel(ms: number): string {
  if (!Number.isFinite(ms)) return '진행 중';
  if (ms <= 0) return '마감';
  const h = Math.floor(ms / 3_600_000);
  const m = Math.floor((ms % 3_600_000) / 60_000);
  if (h >= 24) return `${Math.floor(h / 24)}일 남음`;
  if (h >= 1) return `${h}시간 ${m}분 남음`;
  return `${m}분 남음`;
}

export default function AuctionPreview() {
  const [items, setItems] = useState<AuctionItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [now, setNow] = useState(() => Date.now());

  useEffect(() => {
    fetch('/api/admin/store-items')
      .then(r => r.json())
      .then((d: AuctionItem[]) => setItems(Array.isArray(d) ? d.filter(i => i.status === 'active') : []))
      .catch(() => setItems([]))
      .finally(() => setLoading(false));
  }, []);

  // 남은 시간이 흐르는 걸 보여 준다. 멈춘 숫자는 아무도 급하게 만들지 않는다.
  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), 30_000);
    return () => clearInterval(id);
  }, []);

  const sorted = useMemo(
    () => [...items].sort((a, b) => leftOf(a) - leftOf(b)).slice(0, 6),
    [items],
  );

  const stats = useMemo(() => {
    const urgent = items.filter(i => {
      const l = leftOf(i);
      return l > 0 && l <= URGENT_MS;
    }).length;
    const fresh = items.filter(i => {
      if (!i.auctionStartAt) return false;
      return now - new Date(i.auctionStartAt).getTime() <= NEW_MS;
    }).length;
    const reported = items.filter(i => i.hasReport).length;
    return { total: items.length, urgent, fresh, reported };
  }, [items, now]);

  if (loading) {
    return (
      <div className="max-w-5xl mx-auto px-6 py-14">
        <div className="grid grid-cols-2 md:grid-cols-3 gap-4">
          {Array.from({ length: 6 }).map((_, i) => (
            <div key={i} className="rounded-2xl bg-zinc-100 animate-pulse h-[190px]" />
          ))}
        </div>
      </div>
    );
  }

  if (!items.length) return null;

  return (
    <div className="max-w-5xl mx-auto px-6 py-14">
      <div className="flex items-end justify-between gap-4 mb-2">
        <h2 className="text-[22px] font-black text-zinc-900 leading-tight">지금 입찰 중인 차량</h2>
        <Link href="/auction/market" className="shrink-0 text-[12.5px] font-bold text-purple-600 hover:text-purple-700">
          전체 보기 ›
        </Link>
      </div>
      <p className="text-[13px] text-zinc-500 mb-6">
        카비어 평가사가 직접 본 차량입니다. 값과 차량번호는 딜러 인증 후 열립니다.
      </p>

      {/* 숫자 띠 — 지금 장이 돌아가고 있다는 신호 */}
      <div className="grid grid-cols-3 gap-2 mb-6">
        <Stat label="입찰 진행 중" value={stats.total} unit="대" />
        <Stat label="오늘 마감" value={stats.urgent} unit="대" tone={stats.urgent > 0 ? 'urgent' : undefined} />
        <Stat label="진단 리포트" value={stats.reported} unit="대" />
      </div>

      <div className="grid grid-cols-2 md:grid-cols-3 gap-4">
        {sorted.map(item => {
          const left = leftOf(item);
          const urgent = left > 0 && left <= URGENT_MS;
          const fresh = item.auctionStartAt && now - new Date(item.auctionStartAt).getTime() <= NEW_MS;
          const photo = firstPhoto(item);

          return (
            <Link key={item.id} href="/auction/market"
              className="group rounded-2xl overflow-hidden border border-zinc-200 bg-white hover:border-purple-300 hover:shadow-lg transition-all">
              <div className="relative aspect-[4/3] bg-zinc-100 overflow-hidden">
                {photo ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={photo} alt={item.titleKo ?? ''} loading="lazy"
                    className="w-full h-full object-cover group-hover:scale-[1.03] transition-transform duration-300" />
                ) : (
                  <div className="w-full h-full flex items-center justify-center text-3xl text-zinc-300">🚗</div>
                )}

                <div className="absolute top-2 left-2 flex gap-1">
                  {urgent && (
                    <span className="bg-rose-500 text-white text-[9.5px] font-black px-2 py-1 rounded-full">
                      마감임박
                    </span>
                  )}
                  {fresh && !urgent && (
                    <span className="bg-purple-600 text-white text-[9.5px] font-black px-2 py-1 rounded-full">
                      NEW
                    </span>
                  )}
                  {item.hasReport && (
                    <span className="bg-white/90 text-zinc-800 text-[9.5px] font-black px-2 py-1 rounded-full">
                      리포트
                    </span>
                  )}
                </div>
              </div>

              <div className="p-3.5">
                <p className="text-[13.5px] font-black text-zinc-900 truncate leading-tight">
                  {item.titleKo || '차량'}
                </p>
                <p className="text-[11.5px] text-zinc-500 mt-1 truncate">
                  {[item.year ? `${item.year}년` : null,
                    item.mileage ? `${Math.round(item.mileage / 10000)}만km` : null,
                    item.fuel].filter(Boolean).join(' · ')}
                </p>

                <div className="flex items-center justify-between mt-3 pt-3 border-t border-zinc-100">
                  {/* 값은 가린다 — 여기가 인증으로 미는 자리다 */}
                  <span className="text-[12px] font-black text-zinc-300 blur-[3px] select-none tabular-nums">
                    0,000만원
                  </span>
                  <span className={`text-[11px] font-bold ${urgent ? 'text-rose-600' : 'text-zinc-400'}`}>
                    {leftLabel(left)}
                  </span>
                </div>
              </div>
            </Link>
          );
        })}
      </div>

      <Link href="/auction/market"
        className="mt-6 flex items-center justify-center gap-2 w-full py-4 rounded-2xl bg-zinc-900 text-white text-[14px] font-black hover:bg-zinc-800 transition-colors">
        딜러 인증하고 값 확인하기 ›
      </Link>
    </div>
  );
}

function Stat({ label, value, unit, tone }: { label: string; value: number; unit: string; tone?: 'urgent' }) {
  return (
    <div className={`rounded-xl border px-3 py-3 text-center ${
      tone === 'urgent' ? 'bg-rose-50 border-rose-200' : 'bg-zinc-50 border-zinc-100'
    }`}>
      <p className="text-[10.5px] font-bold text-zinc-400 mb-0.5">{label}</p>
      <p className={`text-[19px] font-black tabular-nums leading-none ${tone === 'urgent' ? 'text-rose-600' : 'text-zinc-900'}`}>
        {value}<span className="text-[11px] ml-0.5">{unit}</span>
      </p>
    </div>
  );
}
