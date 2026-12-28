'use client';

/**
 * 조회 중 화면.
 *
 * 등록원부가 1~2분 걸린다. 그 동안 빈 스피너만 돌면 고장 난 줄 알고 닫는다. 그래서
 * 지금 뭘 떼고 있는지 네 줄로 보여주고, 끝난 줄에 체크를 켠다.
 *
 * ⚠ 여기 적힌 네 가지는 실제로 가져오는 것뿐이다(useLookup 의 STEPS). 그럴듯해 보이려고
 *   없는 항목을 끼워 넣으면 결과 화면에서 바로 들통난다.
 */

import { STEPS } from './useLookup';

interface Props {
  carNumber: string;
  percent: number;
  done: boolean[];
  onCancel: () => void;
}

export default function LookupProgress({ carNumber, percent, done, onCancel }: Props) {
  const pct = Math.round(percent);
  const current = done.findIndex(d => !d);

  return (
    <div className="min-h-[88vh] flex flex-col items-center justify-center px-5 py-16">
      <div className="w-full max-w-[400px] bg-white rounded-[24px] shadow-2xl shadow-black/30 overflow-hidden">
        {/* 상단 진행 막대 */}
        <div className="h-1.5 bg-slate-100">
          <div className="h-full bg-violet-600 transition-[width] duration-300 ease-out" style={{ width: `${pct}%` }} />
        </div>

        <div className="p-7">
          <div className="flex items-start justify-between gap-4 mb-1">
            <h2 className="text-[19px] font-black text-slate-900 leading-snug">
              <span className="text-violet-600">{carNumber}</span>
              <br />이력을 조회하고 있어요
            </h2>
            <button type="button" onClick={onCancel}
              className="shrink-0 mt-0.5 text-[12.5px] font-bold text-slate-400 hover:text-slate-600 transition-colors">
              취소
            </button>
          </div>

          <p className="text-[28px] font-black text-violet-600 tabular-nums mt-3 mb-5">{pct}%</p>

          <div className="rounded-2xl bg-slate-50 border border-slate-100 divide-y divide-slate-100">
            {STEPS.map((label, i) => {
              const ok = done[i];
              const now = i === current;
              return (
                <div key={label} className="flex items-center gap-3 px-4 py-3.5">
                  <span className={`shrink-0 w-[18px] h-[18px] rounded-full flex items-center justify-center text-[10px] font-black transition-colors ${
                    ok ? 'bg-violet-600 text-white'
                       : now ? 'border-2 border-violet-400' : 'border-2 border-slate-200'
                  }`}>
                    {ok ? '✓' : ''}
                    {!ok && now && <span className="w-1.5 h-1.5 rounded-full bg-violet-500 animate-pulse" />}
                  </span>
                  <span className={`text-[13.5px] font-bold transition-colors ${
                    ok ? 'text-slate-800' : now ? 'text-slate-600' : 'text-slate-300'
                  }`}>
                    {label}
                  </span>
                  {now && <span className="ml-auto text-[11px] font-bold text-violet-500">조회 중</span>}
                </div>
              );
            })}
          </div>

          <p className="text-[11.5px] text-slate-400 mt-5 leading-relaxed text-center">
            등록원부 확인에 1~2분쯤 걸립니다.<br />이 화면을 닫지 말아 주세요.
          </p>
        </div>
      </div>
    </div>
  );
}
