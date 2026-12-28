'use client';

/**
 * 1단계 — 차번호 한 칸.
 *
 * 전에는 차번호와 소유자명을 같이 받았다. 두 칸이 한꺼번에 보이면 "뭘 이렇게 물어" 하고
 * 닫는다. 그래서 번호만 받아 조회를 시작하고, 소유자명은 도는 동안 모달로 묻는다.
 * 이미 시작한 일은 끝까지 가게 된다.
 *
 * 어두운 화면인 건 여기서만이다. 조회는 "확인하러 들어가는" 자리라 눌러 주고, 결과
 * 리포트는 읽는 자리라 밝게 간다.
 */

interface Props {
  carNumber: string;
  onChange: (v: string) => void;
  onStart: () => void;
  busy: boolean;
  /** 수출·내차팔기가 같은 입구를 쓰고 말만 갈라진다. */
  headline?: React.ReactNode;
  sub?: string;
  kicker?: string;
}

export default function PlateStep({ carNumber, onChange, onStart, busy, headline, sub, kicker }: Props) {
  const ready = carNumber.trim().length >= 4;

  return (
    <div className="min-h-[88vh] flex flex-col items-center justify-center px-5 py-16">
      <p className="text-[13px] font-bold text-violet-400 mb-3">{kicker ?? '내 차 수출'}</p>
      <h1 className="text-[30px] sm:text-[38px] font-black text-white text-center leading-[1.25] tracking-tight">
        {headline ?? (
          <>
            내 차, 지금 얼마일까?<br />
            <span className="text-violet-400">최고가로 팔기</span>
          </>
        )}
      </h1>
      <p className="text-[13.5px] text-slate-400 mt-4 text-center leading-relaxed">
        {sub ?? '차번호만 넣으시면 차량 정보와 숨은 이력까지 찾아 드립니다.'}
      </p>

      {/* 번호판 — 실제 판처럼. 양 끝의 작은 점은 볼트 자리다. */}
      <div className="mt-9 w-full max-w-[360px]">
        <div className="relative bg-white rounded-[14px] border-[3px] border-slate-900 shadow-lg shadow-black/40 px-9 py-3.5">
          <span className="absolute left-3 top-1/2 -translate-y-1/2 w-[7px] h-[7px] rounded-full bg-slate-300" />
          <span className="absolute right-3 top-1/2 -translate-y-1/2 w-[7px] h-[7px] rounded-full bg-slate-300" />
          <input
            value={carNumber}
            onChange={e => onChange(e.target.value.replace(/\s/g, ''))}
            onKeyDown={e => { if (e.key === 'Enter' && ready && !busy) onStart(); }}
            placeholder="12가3456"
            inputMode="text"
            maxLength={10}
            autoFocus
            className="w-full text-center text-[30px] sm:text-[34px] font-black tracking-tight text-slate-900 bg-transparent outline-none placeholder:text-slate-300 placeholder:font-bold"
          />
        </div>

        <button
          type="button"
          onClick={onStart}
          disabled={!ready || busy}
          className="mt-4 w-full py-4 rounded-2xl text-[15px] font-black transition-all bg-violet-600 text-white hover:bg-violet-500 active:scale-[0.99] disabled:bg-slate-700 disabled:text-slate-500 disabled:cursor-not-allowed"
        >
          {ready ? '내 차 이력 확인하기 ›' : '차번호를 입력해 주세요'}
        </button>

        <p className="mt-3.5 text-center text-[11.5px] text-slate-500 leading-relaxed">
          조회는 무료입니다. 파실지는 견적을 보고 정하시면 됩니다.
        </p>
      </div>
    </div>
  );
}
