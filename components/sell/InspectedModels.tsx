'use client';

/**
 * 많이 진단한 차종.
 *
 * 내팔은 이 자리에 "AI 예상견적 / 빅데이터"를 둔다. 그건 결국 전국 매물의 호가를
 * 평균 낸 값이다 — 아무도 그 값에 사지 않는다. 우리는 그 자리에 실제로 가서 본
 * 대수를 둔다. 적으면 적은 대로 적는다. 숫자를 부풀리면 나머지 숫자까지 같이
 * 의심받는다.
 *
 * 못 가져오면 통째로 숨긴다. "불러오는 중"이나 0 대가 깔린 표는 없느니만 못하다.
 */

import { useEffect, useState } from 'react';

const API = process.env.NEXT_PUBLIC_API_ENDPOINT || 'https://carvior.kr/api/v1';

interface Model {
  slug: string;
  maker: string;
  name: string;
  inspectedCount?: number;
  avgMileage?: number;
}

export default function InspectedModels() {
  const [tops, setTops] = useState<Model[]>([]);
  const [total, setTotal] = useState(0);

  useEffect(() => {
    let alive = true;
    fetch(`${API}/car-models`)
      .then(r => r.json())
      .then(j => {
        if (!alive) return;
        const all: Model[] = Array.isArray(j) ? j : (j.items ?? []);
        const seen = all.filter(m => (m.inspectedCount ?? 0) > 0);
        setTotal(seen.reduce((sum, m) => sum + (m.inspectedCount ?? 0), 0));
        setTops([...seen].sort((a, b) => (b.inspectedCount ?? 0) - (a.inspectedCount ?? 0)).slice(0, 6));
      })
      .catch(() => { /* 조용히 숨긴다 */ });
    return () => { alive = false; };
  }, []);

  if (!tops.length) return null;

  return (
    <div className="rounded-3xl bg-white border border-zinc-100 p-6 md:p-8 shadow-xl shadow-zinc-900/5">
      <div className="flex items-end justify-between mb-5 pb-5 border-b border-zinc-100">
        <div className="text-left">
          <p className="text-[11px] font-bold text-zinc-400 mb-1">카비어가 직접 진단한 차</p>
          <p className="text-[13px] text-zinc-500">호가 평균이 아니라 실제로 본 대수입니다</p>
        </div>
        <p className="text-[32px] md:text-[38px] font-black text-zinc-900 tabular-nums leading-none">
          {total.toLocaleString()}
          <span className="text-[14px] ml-1 font-bold">대</span>
        </p>
      </div>

      <ul className="space-y-1">
        {tops.map((m, i) => (
          <li key={m.slug}>
            <a
              href={`/cars/${m.slug}`}
              className="flex items-center gap-3 py-2.5 px-2 -mx-2 rounded-xl hover:bg-zinc-50 transition-colors"
            >
              <span className="w-5 text-[12px] font-black text-violet-500 tabular-nums">{i + 1}</span>
              <span className="flex-1 text-left text-[14px] font-bold text-zinc-800 truncate">
                {m.maker} {m.name}
              </span>
              {!!m.avgMileage && (
                <span className="hidden sm:block text-[12px] text-zinc-400 tabular-nums">
                  평균 {Math.round(m.avgMileage / 10000)}만km
                </span>
              )}
              <span className="text-[13px] font-black text-zinc-900 tabular-nums">
                {m.inspectedCount!.toLocaleString()}대
              </span>
            </a>
          </li>
        ))}
      </ul>

      <a
        href="/cars"
        className="block mt-5 text-center text-[13px] font-bold text-violet-600 hover:text-violet-700"
      >
        차종별 진단 데이터 전체 보기 ›
      </a>
    </div>
  );
}
