'use client';

/**
 * 1단계 — 차량번호와 소유자명.
 *
 * ⚠ 지금은 이 두 값으로 국토부를 조회하지 못한다(CODEF 미연동, EnCAR 구독 끊김).
 *   그래서 "조회"라고 쓰지 않고 "시작하기"로 적는다 — 조회한 척하면 다음 화면에서
 *   차를 직접 고르게 되는 순간 거짓이 된다. 두 값은 접수 담당자가 등록원부로 확인할 때 쓴다.
 *   CODEF 를 붙이면 여기서 2단계를 건너뛰고 차종을 자동으로 채우면 된다.
 */

interface Props {
  carNumber: string;
  owner: string;
  onChange: (patch: { carNumber?: string; owner?: string }) => void;
  onNext: () => void;
}

export default function PlateStep({ carNumber, owner, onChange, onNext }: Props) {
  const ready = carNumber.trim().length >= 4 && owner.trim().length >= 2;

  return (
    <div className="w-full max-w-lg mx-auto">
      <div className="bg-white rounded-3xl shadow-xl shadow-slate-200/60 border border-slate-100 p-7 sm:p-9">
        <p className="text-[13px] font-bold text-violet-600 mb-2">내 차 수출</p>
        <h1 className="text-[26px] sm:text-3xl font-black text-slate-900 leading-tight mb-2">
          내 차 수출,<br />최고가로 팔기
        </h1>
        <p className="text-sm text-slate-500 leading-relaxed mb-7">
          차량번호와 소유자명만 넣으시면 수출업자·폐차업체 견적을 모아 드립니다.
          신청은 무료이고, 파실지는 견적을 보고 정하시면 됩니다.
        </p>

        <label className="block text-xs font-bold text-slate-500 mb-1.5">차량번호</label>
        <input
          value={carNumber}
          onChange={e => onChange({ carNumber: e.target.value.replace(/\s/g, '') })}
          placeholder="12가 3456"
          inputMode="text"
          className="w-full mb-4 px-5 py-4 text-center text-xl font-black tracking-wide bg-slate-50 border-2 border-slate-200 rounded-2xl outline-none text-slate-900 placeholder:text-slate-300 placeholder:font-normal placeholder:text-base focus:border-violet-500 focus:bg-white transition-colors"
        />

        <label className="block text-xs font-bold text-slate-500 mb-1.5">소유자명</label>
        <input
          value={owner}
          onChange={e => onChange({ owner: e.target.value })}
          placeholder="자동차등록증상 소유자"
          className="w-full mb-2 px-5 py-4 bg-slate-50 border-2 border-slate-200 rounded-2xl outline-none text-slate-900 placeholder:text-slate-300 focus:border-violet-500 focus:bg-white transition-colors"
        />
        <p className="text-[11px] text-slate-400 mb-6 leading-relaxed">
          공동명의라면 대표자 한 분만 적어 주세요. 등록증과 다르면 접수가 늦어집니다.
        </p>

        <button
          type="button"
          onClick={onNext}
          disabled={!ready}
          className="w-full py-4.5 py-4 rounded-2xl text-base font-black transition-all bg-violet-600 text-white hover:bg-violet-700 active:scale-[0.99] disabled:bg-slate-200 disabled:text-slate-400 disabled:cursor-not-allowed"
        >
          {ready ? '시작하기 →' : '차량번호와 소유자명을 입력해 주세요'}
        </button>
      </div>
    </div>
  );
}
