'use client';

/**
 * 1단계 — 차량번호와 소유자명으로 차를 조회한다.
 *
 * 전에는 조회할 방법이 없어서 "시작하기"로만 적어 뒀다. 이제 등록원부(APICK)가 붙어서
 * 진짜 조회한다 — 차명·연식·검사만료가 나오고, 침수와 폐차사고 이력도 같이 본다.
 *
 * ⚠ 유료 호출이다. 버튼을 한 번 누르면 한 번만 나가게 훅에서 막고 있다.
 * ⚠ 소유자명이 등록증과 다르면 조회가 실패한다. 실패해도 길이 막히지 않게 "직접
 *   입력할게요" 를 둔다 — 조회는 거들 뿐이고, 접수는 어떻게든 받아야 한다.
 */

import type { Quick, Vehicle, LookupState } from './useLookup';

interface Props {
  carNumber: string;
  owner: string;
  onChange: (patch: { carNumber?: string; owner?: string }) => void;
  state: LookupState;
  quick: Quick | null;
  vehicle: Vehicle | null;
  error: string | null;
  onLookup: () => void;
  onRetry: () => void;
  /** 조회가 됐다 — 차를 고르는 2단계를 건너뛰고 바로 나머지로. */
  onConfirm: () => void;
  /** 조회를 못 했거나 차가 다르다 — 2단계에서 직접 고른다. */
  onManual: () => void;
}

export default function PlateStep({
  carNumber, owner, onChange, state, quick, vehicle, error, onLookup, onRetry, onConfirm, onManual,
}: Props) {
  const ready = carNumber.trim().length >= 4 && owner.trim().length >= 2;

  return (
    <div className="w-full max-w-lg mx-auto">
      <div className="bg-white rounded-3xl shadow-xl shadow-slate-200/60 border border-slate-100 p-7 sm:p-9">
        <p className="text-[13px] font-bold text-violet-600 mb-2">내 차 수출</p>
        <h1 className="text-[26px] sm:text-3xl font-black text-slate-900 leading-tight mb-2">
          내 차 수출,<br />최고가로 팔기
        </h1>
        <p className="text-sm text-slate-500 leading-relaxed mb-7">
          차량번호와 소유자명만 넣으시면 차량 정보를 불러와 수출업자·폐차업체 견적을 모아 드립니다.
          신청은 무료이고, 파실지는 견적을 보고 정하시면 됩니다.
        </p>

        <label className="block text-xs font-bold text-slate-500 mb-1.5">차량번호</label>
        <input
          value={carNumber}
          onChange={e => onChange({ carNumber: e.target.value.replace(/\s/g, '') })}
          placeholder="12가 3456"
          inputMode="text"
          disabled={state === 'running'}
          className="w-full mb-4 px-5 py-4 text-center text-xl font-black tracking-wide bg-slate-50 border-2 border-slate-200 rounded-2xl outline-none text-slate-900 placeholder:text-slate-300 placeholder:font-normal placeholder:text-base focus:border-violet-500 focus:bg-white transition-colors disabled:opacity-60"
        />

        <label className="block text-xs font-bold text-slate-500 mb-1.5">소유자명</label>
        <input
          value={owner}
          onChange={e => onChange({ owner: e.target.value })}
          placeholder="자동차등록증상 소유자"
          disabled={state === 'running'}
          className="w-full mb-2 px-5 py-4 bg-slate-50 border-2 border-slate-200 rounded-2xl outline-none text-slate-900 placeholder:text-slate-300 focus:border-violet-500 focus:bg-white transition-colors disabled:opacity-60"
        />
        <p className="text-[11px] text-slate-400 mb-6 leading-relaxed">
          등록증과 똑같이 적어 주셔야 조회됩니다. 공동명의라면 대표자 한 분만 적어 주세요.
        </p>

        {/* ── 조회 결과 ── */}
        {state !== 'idle' && (
          <div className="mb-6 rounded-2xl border border-slate-200 bg-slate-50 p-5">
            {state === 'running' && (
              <div className="flex items-center gap-3 mb-1">
                <span className="w-4 h-4 rounded-full border-2 border-violet-500 border-t-transparent animate-spin shrink-0" />
                <p className="text-sm font-bold text-slate-700">차량 정보를 불러오는 중입니다</p>
              </div>
            )}
            {state === 'running' && (
              <p className="text-[11.5px] text-slate-400 leading-relaxed ml-7">
                등록원부 확인에 1~2분쯤 걸립니다. 이 화면을 닫지 말아 주세요.
              </p>
            )}

            {state === 'failed' && (
              <>
                <p className="text-sm font-bold text-slate-800 mb-1">차량 정보를 불러오지 못했습니다</p>
                <p className="text-[12px] text-slate-500 leading-relaxed mb-3">
                  {error || '잠시 후 다시 시도해 주세요.'} 소유자명이 자동차등록증과 다르면 조회되지 않습니다.
                </p>
                <button type="button" onClick={onRetry}
                  className="text-[12px] font-bold text-violet-600 underline underline-offset-2">
                  다시 조회하기
                </button>
              </>
            )}

            {vehicle && (
              <div className="mb-3">
                <p className="text-[11px] font-bold text-emerald-600 mb-1.5">조회 완료</p>
                <p className="text-lg font-black text-slate-900 leading-tight">
                  {vehicle.carName || '차명 미확인'}
                </p>
                <div className="mt-2.5 grid grid-cols-2 gap-x-4 gap-y-1.5 text-[12px]">
                  <Row label="연식" value={vehicle.year} />
                  <Row label="차종" value={vehicle.carType} />
                  <Row label="연료" value={vehicle.fuel} />
                  <Row label="배기량" value={vehicle.displacement} />
                  <Row label="최초등록" value={vehicle.firstRegisteredAt} />
                  <Row label="검사만료" value={vehicle.inspectionDue} />
                </div>
              </div>
            )}

            {quick && (quick.flooding !== null || quick.scrap !== null) && (
              <div className="flex flex-wrap gap-1.5 pt-3 border-t border-slate-200">
                {quick.flooding !== null && (
                  <Badge bad={quick.flooding} label={quick.flooding ? '침수 이력 있음' : '침수 이력 없음'} />
                )}
                {quick.scrap !== null && (
                  <Badge bad={quick.scrap} label={quick.scrap ? '폐차·사고 처리 이력 있음' : '폐차·사고 처리 이력 없음'} />
                )}
              </div>
            )}
          </div>
        )}

        {/* ── 버튼 ── */}
        {state === 'done' && vehicle ? (
          <>
            <button type="button" onClick={onConfirm}
              className="w-full py-4 rounded-2xl text-base font-black bg-violet-600 text-white hover:bg-violet-700 active:scale-[0.99] transition-all">
              이 차가 맞습니다 →
            </button>
            <button type="button" onClick={onManual}
              className="w-full mt-2 py-2.5 text-[12.5px] font-bold text-slate-400 hover:text-slate-600 transition-colors">
              다른 차예요 · 직접 고를게요
            </button>
          </>
        ) : (
          <>
            <button
              type="button"
              onClick={onLookup}
              disabled={!ready || state === 'running'}
              className="w-full py-4 rounded-2xl text-base font-black transition-all bg-violet-600 text-white hover:bg-violet-700 active:scale-[0.99] disabled:bg-slate-200 disabled:text-slate-400 disabled:cursor-not-allowed"
            >
              {state === 'running' ? '조회 중…' : ready ? '내 차 조회하기 →' : '차량번호와 소유자명을 입력해 주세요'}
            </button>
            {state !== 'running' && (
              <button type="button" onClick={onManual}
                className="w-full mt-2 py-2.5 text-[12.5px] font-bold text-slate-400 hover:text-slate-600 transition-colors">
                조회 없이 직접 입력할게요
              </button>
            )}
          </>
        )}
      </div>
    </div>
  );
}

function Row({ label, value }: { label: string; value: string | null }) {
  if (!value) return null;
  return (
    <div className="flex gap-2">
      <span className="text-slate-400 shrink-0">{label}</span>
      <span className="text-slate-800 font-semibold truncate">{value}</span>
    </div>
  );
}

function Badge({ bad, label }: { bad: boolean; label: string }) {
  return (
    <span className={`px-2.5 py-1 rounded-lg text-[11px] font-bold ${
      bad ? 'bg-rose-50 text-rose-600 border border-rose-200' : 'bg-emerald-50 text-emerald-700 border border-emerald-200'
    }`}>
      {bad ? '⚠ ' : '✓ '}{label}
    </span>
  );
}
