'use client';

import { useEffect, useState } from 'react';

/**
 * "이 지역에 이런 평가사가 있습니다" 카드.
 *
 * 빈 시간표만 보여주는 것보다, 실제로 뛰는 사람 얼굴과 누적 건수를 보여주는 쪽이
 * 훨씬 믿음이 간다. 서버(available-slots)가 이미 사진·평점·후기·누적건수를 다
 * 내려주고 있었는데 화면에서는 "N명"이라는 한 줄로만 쓰고 있었다(2026-12-04 유저 지적).
 *
 * 날짜 없이 주소만으로도 뜬다 — regionCovered·activeDrivers는 날짜와 무관한 값이라
 * 날짜를 고르기 전에 보여줘야 "여기도 와주는구나"를 먼저 알게 된다.
 *
 * 판정 기준은 자동배정(tryAutoAssign)과 같은 함수라, 여기 뜬 사람은 실제 배정 후보다.
 */

const API = 'https://carvior.store/api/v1';

export interface AreaDriver {
  name: string;
  rating: number;
  reviewCount: number;
  highlight: string | null;
  photoUrl: string | null;
  completedCount: number;
}

export interface Coverage {
  regionCovered: boolean;
  slots: { time: string; available: boolean }[];
  activeDrivers: AreaDriver[];
}

/** 주소가 바뀌면 그 지역 평가사·가능시간을 다시 조회한다. date를 안 주면 오늘로 본다. */
export function useCoverage(address: string, date?: string) {
  const [coverage, setCoverage] = useState<Coverage | null>(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    const addr = address.trim();
    if (!addr) { setCoverage(null); return; }
    // 날짜를 아직 안 골랐으면 오늘로 물어본다 — 지역 담당자 유무는 날짜와 무관하다.
    const d = date || new Date().toISOString().slice(0, 10);
    let cancelled = false;
    setLoading(true);
    fetch(`${API}/external/request/available-slots?address=${encodeURIComponent(addr)}&date=${d}`)
      .then(r => (r.ok ? r.json() : null))
      .then(data => { if (!cancelled) setCoverage(data); })
      // 조회 실패는 "모름"이지 "없음"이 아니다 — 아무것도 안 띄운다.
      .catch(() => { if (!cancelled) setCoverage(null); })
      .finally(() => { if (!cancelled) setLoading(false); });
    return () => { cancelled = true; };
  }, [address, date]);

  return { coverage, loading };
}

function initial(name: string) {
  return name ? name.slice(-2) : '평';
}

export default function EvaluatorsNearby({
  coverage,
  loading,
  address,
}: {
  coverage: Coverage | null;
  loading: boolean;
  address: string;
}) {
  if (!address.trim()) return null;

  if (loading) {
    return (
      <div className="rounded-2xl border border-slate-200 bg-slate-50 px-4 py-3">
        <p className="text-xs text-slate-400">이 지역 평가사를 확인하는 중…</p>
      </div>
    );
  }

  if (!coverage) return null;

  if (!coverage.regionCovered || coverage.activeDrivers.length === 0) {
    return (
      <div className="rounded-2xl border border-amber-200 bg-amber-50 px-4 py-3">
        <p className="text-xs font-black text-amber-700 mb-0.5">
          {coverage.regionCovered ? '지금은 활동 중인 평가사가 없습니다' : '이 지역은 담당 평가사가 아직 없습니다'}
        </p>
        <p className="text-[11px] leading-relaxed text-amber-700/80">
          접수해 두시면 가까운 평가사를 찾아 일정을 잡고 연락드립니다. 급하시면 070-4138-2017로 알려주세요.
        </p>
      </div>
    );
  }

  return (
    <div className="rounded-2xl border border-emerald-200 bg-emerald-50/60 p-4">
      <p className="mb-3 text-xs font-black text-emerald-800">
        이 지역에서 활동 중인 평가사 {coverage.activeDrivers.length}명
      </p>

      <div className="space-y-2.5">
        {coverage.activeDrivers.map(d => (
          <div key={d.name} className="flex items-start gap-3 rounded-xl bg-white px-3 py-2.5 border border-emerald-100">
            {/* 사진이 없는 평가사도 있다 — 빈 칸 대신 이름 끝 두 글자를 쓴다. */}
            {d.photoUrl ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={d.photoUrl}
                alt=""
                className="h-11 w-11 shrink-0 rounded-full object-cover bg-slate-100"
                loading="lazy"
              />
            ) : (
              <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-emerald-100 text-xs font-black text-emerald-700">
                {initial(d.name)}
              </div>
            )}

            <div className="min-w-0 flex-1">
              <p className="text-sm font-black text-slate-800">
                {d.name}
                <span className="ml-1 text-[11px] font-bold text-slate-400">평가사</span>
              </p>
              <p className="mt-0.5 text-[11px] text-slate-500">
                {/* 후기가 0건이면 평점을 띄우지 않는다 — 기본값 5.0을 실적처럼 보여주면 거짓말이 된다. */}
                {d.reviewCount > 0 && (
                  <>
                    <span className="font-bold text-amber-500">★ {d.rating.toFixed(1)}</span>
                    <span className="text-slate-300"> · </span>
                    후기 {d.reviewCount}건
                    <span className="text-slate-300"> · </span>
                  </>
                )}
                누적 진단 {d.completedCount.toLocaleString()}건
              </p>
              {d.highlight && (
                <p className="mt-1 truncate text-[11px] text-slate-400">&ldquo;{d.highlight}&rdquo;</p>
              )}
            </div>
          </div>
        ))}
      </div>

      <p className="mt-2.5 text-[11px] text-emerald-700/70">
        실제 배정은 일정에 따라 이 중 한 분으로 정해집니다.
      </p>
    </div>
  );
}
