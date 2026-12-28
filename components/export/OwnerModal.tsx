'use client';

/**
 * 소유자명을 묻는 모달.
 *
 * 조회가 이미 돌기 시작한 뒤에 뜬다. 등록원부는 소유자명이 있어야 떼지는데, 첫 화면에서
 * 같이 물으면 거기서 그만두는 분이 많았다. 침수·폐차 조회는 번호만으로 이미 가고 있다.
 *
 * ⚠ 등록증과 한 글자라도 다르면 원부가 안 나온다. 그 말을 여기서 해 둬야 뒤에서
 *   "조회 실패" 만 보고 의아해하지 않는다.
 */

import { useEffect, useRef, useState } from 'react';

interface Props {
  carNumber: string;
  onSubmit: (owner: string) => void;
  onCancel: () => void;
}

export default function OwnerModal({ carNumber, onSubmit, onCancel }: Props) {
  const [value, setValue] = useState('');
  const ref = useRef<HTMLInputElement>(null);
  const ready = value.trim().length >= 2;

  useEffect(() => {
    const t = setTimeout(() => ref.current?.focus(), 120);
    const esc = (e: KeyboardEvent) => { if (e.key === 'Escape') onCancel(); };
    window.addEventListener('keydown', esc);
    return () => { clearTimeout(t); window.removeEventListener('keydown', esc); };
  }, [onCancel]);

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center">
      <div className="absolute inset-0 bg-slate-900/70 backdrop-blur-sm" onClick={onCancel} />

      <div className="relative w-full sm:max-w-[400px] bg-white rounded-t-[26px] sm:rounded-[22px] p-7 pb-9 sm:pb-7 shadow-2xl animate-[slideUp_.24s_ease-out]">
        <button type="button" onClick={onCancel}
          className="absolute right-5 top-5 w-7 h-7 flex items-center justify-center text-slate-300 hover:text-slate-500 text-xl leading-none transition-colors">
          ×
        </button>

        <p className="text-[11px] font-bold text-violet-600 mb-1.5 tracking-wide">{carNumber}</p>
        <h3 className="text-[21px] font-black text-slate-900 leading-tight mb-2">
          소유자명을 알려주세요
        </h3>
        <p className="text-[12.5px] text-slate-500 leading-relaxed mb-5">
          자동차등록원부를 떼려면 소유자명이 필요합니다.
          <span className="text-slate-700 font-semibold"> 등록증에 적힌 그대로</span> 넣어 주세요.
        </p>

        <input
          ref={ref}
          value={value}
          onChange={e => setValue(e.target.value)}
          onKeyDown={e => { if (e.key === 'Enter' && ready) onSubmit(value.trim()); }}
          placeholder="홍길동"
          className="w-full px-5 py-4 bg-slate-50 border-2 border-slate-200 rounded-2xl outline-none text-[15px] text-slate-900 placeholder:text-slate-300 focus:border-violet-500 focus:bg-white transition-colors"
        />
        <p className="text-[11px] text-slate-400 mt-2.5 mb-6 leading-relaxed">
          공동명의·리스·법인 차량이면 등록증 맨 앞의 대표 한 분만 적어 주세요.
        </p>

        <button
          type="button"
          onClick={() => ready && onSubmit(value.trim())}
          disabled={!ready}
          className="w-full py-4 rounded-2xl text-[15px] font-black transition-all bg-violet-600 text-white hover:bg-violet-500 active:scale-[0.99] disabled:bg-slate-200 disabled:text-slate-400 disabled:cursor-not-allowed"
        >
          확인
        </button>

        <button type="button" onClick={onCancel}
          className="w-full mt-2 py-2.5 text-[12.5px] font-bold text-slate-400 hover:text-slate-600 transition-colors">
          모르겠어요 · 직접 입력할게요
        </button>
      </div>

      <style jsx>{`
        @keyframes slideUp {
          from { transform: translateY(16px); opacity: 0; }
          to   { transform: translateY(0); opacity: 1; }
        }
      `}</style>
    </div>
  );
}
