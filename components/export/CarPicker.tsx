'use client';

/**
 * 2단계 — 차를 고른다.
 *
 * /api/v1/car-models 가 주는 146개 카탈로그를 쓴다. 이 목록에는 우리가 실제로 진단한
 * 대수와 평균 주행거리가 같이 들어 있어서, 고르는 자리에서 바로 보여 준다 —
 * 남의 시세표를 베껴 쓰는 것이 아니라 우리가 본 차들이라는 점이 이 제품의 자리다.
 *
 * 목록에 없는 차도 판다. "목록에 없어요"로 직접 적게 열어 둔다 — 여기서 막으면
 * 희귀차·화물이 통째로 빠진다.
 */

import { useEffect, useMemo, useState } from 'react';

const API = process.env.NEXT_PUBLIC_API_ENDPOINT || 'https://carvior.kr/api/v1';

export interface CarModel {
  slug: string; maker: string; name: string; category?: string;
  inspectedCount?: number; avgMileage?: number; photoUrl?: string | null;
}

interface Props {
  value: string;
  onPick: (carModel: string) => void;
  onBack: () => void;
}

export default function CarPicker({ value, onPick, onBack }: Props) {
  const [models, setModels] = useState<CarModel[]>([]);
  const [maker, setMaker] = useState<string | null>(null);
  const [manual, setManual] = useState(value);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetch(`${API}/car-models`)
      .then(r => r.json())
      .then(j => setModels(Array.isArray(j) ? j : (j.items ?? [])))
      .catch(() => setModels([]))
      .finally(() => setLoading(false));
  }, []);

  const makers = useMemo(() => Array.from(new Set(models.map(m => m.maker))), [models]);
  const picked = useMemo(() => models.filter(m => m.maker === maker), [models, maker]);

  return (
    <div className="w-full max-w-lg mx-auto">
      <div className="bg-white rounded-3xl shadow-xl shadow-slate-200/60 border border-slate-100 p-6 sm:p-8">
        <button type="button" onClick={onBack} className="text-xs font-bold text-slate-400 hover:text-slate-600 mb-3">← 뒤로</button>
        <h2 className="text-xl font-black text-slate-900 mb-1">{maker ? `${maker} — 차종을 골라 주세요` : '어떤 차인가요?'}</h2>
        <p className="text-[13px] text-slate-500 mb-6">
          {maker ? '목록에 없으면 아래에 직접 적어 주세요.' : '제조사를 먼저 고르시면 차종이 나옵니다.'}
        </p>

        {loading && <p className="text-sm text-slate-400 py-10 text-center">불러오는 중…</p>}

        {!loading && !maker && (
          <div className="grid grid-cols-3 gap-2">
            {makers.map(m => (
              <button key={m} type="button" onClick={() => setMaker(m)}
                className="py-3.5 rounded-xl border-2 border-slate-200 text-sm font-bold text-slate-700 hover:border-violet-400 hover:bg-violet-50 transition-colors">
                {m}
              </button>
            ))}
          </div>
        )}

        {!loading && maker && (
          <div className="space-y-2 max-h-[46vh] overflow-y-auto -mx-1 px-1">
            {picked.map(m => (
              <button key={m.slug} type="button" onClick={() => onPick(`${m.maker} ${m.name}`)}
                className="w-full flex items-center gap-3 p-3 rounded-xl border-2 border-slate-200 hover:border-violet-400 hover:bg-violet-50 text-left transition-colors">
                <div className="flex-1 min-w-0">
                  <p className="font-bold text-slate-900 text-[15px]">{m.name}</p>
                  <p className="text-[11px] text-slate-400 mt-0.5">
                    {m.category ?? ''}
                    {m.inspectedCount ? ` · 카비어가 진단한 ${m.inspectedCount}대` : ''}
                    {m.avgMileage ? ` · 평균 ${Math.round(m.avgMileage / 10000)}만km` : ''}
                  </p>
                </div>
                <span className="text-slate-300 shrink-0">›</span>
              </button>
            ))}
            {picked.length === 0 && <p className="text-sm text-slate-400 py-6 text-center">이 제조사 차종이 아직 목록에 없습니다.</p>}
          </div>
        )}

        {!loading && (
          <div className="mt-6 pt-5 border-t border-slate-100">
            <label className="block text-xs font-bold text-slate-500 mb-1.5">목록에 없으신가요? 직접 적어 주세요</label>
            <div className="flex gap-2">
              <input value={manual} onChange={e => setManual(e.target.value)} placeholder="예) 포드 토러스 SHO"
                className="flex-1 px-4 py-3 bg-slate-50 border-2 border-slate-200 rounded-xl outline-none text-slate-900 text-sm placeholder:text-slate-300 focus:border-violet-500 focus:bg-white transition-colors" />
              <button type="button" onClick={() => manual.trim() && onPick(manual.trim())} disabled={!manual.trim()}
                className="px-5 rounded-xl text-sm font-black bg-slate-900 text-white hover:bg-slate-800 disabled:bg-slate-200 disabled:text-slate-400 transition-colors">
                확인
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
