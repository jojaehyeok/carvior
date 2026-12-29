'use client';

/**
 * 허위매물 감지 표시.
 *
 * ⚠ 영원히 도는 스피너는 쓰지 않는다. 검사가 끝나지 않는 것처럼 보이면 그 자체가 거짓말이고,
 * 사람들은 몇 번 보고 나면 그냥 장식으로 읽는다. 돌다가 멈추고, 멈춘 자리에 무엇을
 * 확인했는지 숫자로 남긴다.
 *
 * 여기서 말하는 "감지"는 실제로 하는 세 가지다 —
 *  1. 등록 때 차량번호로 조회해 실재하는 차인지 확인한다(없는 번호는 등록 자체가 막힌다)
 *  2. 평가사 진단이 끝난 매물은 실물을 사람이 본 것이다
 *  3. 화면 채우기용 샘플에는 "샘플" 배지를 달고 상세로 못 들어가게 막는다
 * 하지 않는 것(가격 이상치 자동판정 같은 것)은 적지 않는다.
 */

import { useEffect, useState } from 'react';

export default function FakeListingScan({ total, verified }: { total: number; verified: number }) {
  const [done, setDone] = useState(false);
  const [open, setOpen] = useState(false);

  useEffect(() => {
    setDone(false);
    const id = setTimeout(() => setDone(true), 1400);
    return () => clearTimeout(id);
  }, [total, verified]);

  return (
    <div className="mb-4">
      <button
        type="button"
        onClick={() => setOpen(v => !v)}
        className="inline-flex items-center gap-2 bg-white border border-slate-200 rounded-full pl-2.5 pr-3.5 py-1.5 hover:border-slate-300 transition-colors"
      >
        {done ? (
          <span className="flex items-center justify-center w-4 h-4 rounded-full bg-blue-500 text-white text-[9px] font-black">
            ✓
          </span>
        ) : (
          <span className="block w-4 h-4 rounded-full border-2 border-slate-200 border-t-blue-500 animate-spin" />
        )}
        <span className="text-[12px] font-bold text-slate-500">
          허위매물감지
          {done && total > 0 && (
            <span className="text-slate-400 font-medium ml-1.5">
              {total}대 확인
              {verified > 0 && <span className="text-blue-600 font-bold"> · 평가사 진단 {verified}대</span>}
            </span>
          )}
        </span>
        <span className={`text-slate-300 text-[10px] transition-transform ${open ? 'rotate-180' : ''}`}>▼</span>
      </button>

      {open && (
        <div className="mt-2.5 bg-white border border-slate-200 rounded-2xl p-4 max-w-xl">
          <p className="text-[12px] font-black text-slate-700 mb-2.5">무엇을 확인하나요?</p>
          <ul className="space-y-2">
            {[
              '등록할 때 차량번호로 실제 등록된 차인지 조회합니다. 없는 번호는 등록되지 않습니다.',
              '평가사 진단이 끝난 매물은 사람이 직접 실물을 본 차량입니다.',
              '화면 예시용 샘플에는 「샘플」 배지가 붙고 상세로 들어갈 수 없습니다.',
            ].map(t => (
              <li key={t} className="flex items-start gap-2.5">
                <span className="flex-shrink-0 w-4 h-4 rounded-full bg-blue-50 text-blue-600 flex items-center justify-center text-[9px] font-black mt-0.5">✓</span>
                <p className="text-[12px] text-slate-500 leading-relaxed">{t}</p>
              </li>
            ))}
          </ul>
          <p className="text-[11px] text-slate-400 leading-relaxed mt-3 pt-3 border-t border-slate-100">
            가격이나 상태가 의심스러운 매물을 보시면 알려주세요. 확인 후 내립니다.
          </p>
        </div>
      )}
    </div>
  );
}
