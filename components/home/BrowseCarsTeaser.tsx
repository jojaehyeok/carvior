'use client';

// 홈 "차 구경하기" 띠 — 개인 직거래를 접으면서 비워진 자리(RecentListings)를 대신한다.
//
// ⚠ 여기엔 샘플 차를 섞지 않는다. 매물 목록에서 샘플을 쓰는 건 "살 수 있는 차가 있다"는
//   인상을 주기 위한 거였지만, 여긴 **우리가 실제로 본 차**를 세는 자리다. 보지도 않은
//   차를 지어내면 그 숫자 전체가 믿을 수 없는 게 된다. 비면 비었다고 쓴다.

import { useEffect, useState } from 'react';
import Link from 'next/link';

const API = process.env.NEXT_PUBLIC_API_ENDPOINT ?? 'https://carvior.store/api/v1';

interface ModelCard {
  slug: string;
  maker: string;
  name: string;
  inspectedCount: number;
  reviewCount: number;
  avgRating: number | null;
  photoUrl: string | null;
}

function Silhouette() {
  return (
    <div className="w-full h-full grid place-items-center bg-gradient-to-br from-slate-100 to-slate-200">
      <svg viewBox="0 0 500 280" fill="none" className="w-3/5 opacity-25">
        <rect x="40" y="140" width="420" height="100" rx="20" fill="#0f172a" />
        <path d="M110 140 L155 75 H345 L390 140Z" fill="#0f172a" />
        <circle cx="130" cy="220" r="40" fill="#334155" />
        <circle cx="370" cy="220" r="40" fill="#334155" />
      </svg>
    </div>
  );
}

export default function BrowseCarsTeaser() {
  const [cards, setCards] = useState<ModelCard[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetch(`${API}/car-models`)
      .then((r) => (r.ok ? r.json() : []))
      .then((list: ModelCard[]) => {
        const arr = Array.isArray(list) ? list : [];
        // 많이 본 차종부터. 우리가 할 말이 제일 많은 차가 앞에 와야 한다.
        arr.sort((a, b) => b.inspectedCount - a.inspectedCount || b.reviewCount - a.reviewCount);
        setCards(arr.slice(0, 8));
      })
      .catch(() => setCards([]))
      .finally(() => setLoading(false));
  }, []);

  const total = cards.reduce((a, c) => a + c.inspectedCount, 0);

  return (
    <section className="max-w-7xl mx-auto px-6 py-14 md:py-16">
      <div className="flex items-end justify-between gap-4 mb-6">
        <div>
          <p className="text-[10px] font-black tracking-[0.2em] uppercase text-violet-500 mb-2">BROWSE</p>
          <h2 className="text-xl md:text-2xl font-black text-slate-900 leading-snug">차 구경하기</h2>
          <p className="text-sm text-slate-500 mt-1.5 leading-relaxed">
            평가사가 <b className="text-slate-700">직접 보고 적은 것</b>과, 그 차를 타본 사람들의 이야기.
          </p>
        </div>
        <Link href="/cars" className="shrink-0 text-sm font-bold text-violet-600 hover:underline">
          전체 보기 →
        </Link>
      </div>

      {loading ? (
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          {Array.from({ length: 4 }).map((_, i) => (
            <div key={i} className="rounded-2xl border border-slate-200 bg-white overflow-hidden animate-pulse">
              <div className="aspect-[4/3] bg-slate-100" />
              <div className="p-4 space-y-2">
                <div className="h-3 w-10 bg-slate-100 rounded" />
                <div className="h-4 w-20 bg-slate-100 rounded" />
              </div>
            </div>
          ))}
        </div>
      ) : cards.length === 0 ? (
        <div className="rounded-2xl border border-slate-200 bg-white px-6 py-12 text-center">
          <p className="text-sm font-black text-slate-700">진단 기록을 모으는 중이에요.</p>
          <p className="mt-2 text-xs text-slate-400 font-medium leading-relaxed">
            평가사가 차를 볼 때마다 차종별로 쌓입니다.<br className="hidden sm:block" />
            먼저 어떤 차가 있는지 둘러보시겠어요?
          </p>
          <Link
            href="/cars"
            className="mt-5 inline-block px-5 py-2.5 rounded-xl bg-violet-600 text-white text-xs font-black hover:bg-violet-700 transition-colors"
          >
            차 구경하러 가기
          </Link>
        </div>
      ) : (
        <>
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
            {cards.slice(0, 4).map((c) => (
              <Link
                key={c.slug}
                href={`/cars/${c.slug}`}
                className="group rounded-2xl border border-slate-200 bg-white overflow-hidden hover:border-violet-300 hover:shadow-xl hover:shadow-violet-50 transition-all"
              >
                <div className="relative aspect-[4/3] bg-slate-50 overflow-hidden">
                  {c.photoUrl ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={c.photoUrl}
                      alt={`${c.maker} ${c.name}`}
                      loading="lazy"
                      className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
                    />
                  ) : (
                    <Silhouette />
                  )}
                  {c.inspectedCount > 0 && (
                    <span className="absolute top-3 left-3 bg-slate-900/80 text-white text-[10px] font-black px-2.5 py-1 rounded-full backdrop-blur">
                      ✦ {c.inspectedCount}대 진단
                    </span>
                  )}
                </div>
                <div className="p-4">
                  <p className="text-[11px] font-bold text-slate-400">{c.maker}</p>
                  <h3 className="text-sm font-black text-slate-900 mt-0.5 group-hover:text-violet-600 transition-colors">
                    {c.name}
                  </h3>
                  <p className="mt-1.5 text-[11px] font-bold text-slate-400">
                    {c.reviewCount > 0 ? (
                      <>
                        <span className="text-amber-400">★</span>{' '}
                        {c.avgRating?.toFixed(1)} · 후기 {c.reviewCount}
                      </>
                    ) : (
                      '후기를 기다리는 중'
                    )}
                  </p>
                </div>
              </Link>
            ))}
          </div>

          {total > 0 && (
            <p className="mt-5 text-center text-xs text-slate-400 font-medium">
              지금까지 <b className="text-violet-600">{total.toLocaleString()}대</b>를 직접 보고 적었어요.
            </p>
          )}
        </>
      )}
    </section>
  );
}
