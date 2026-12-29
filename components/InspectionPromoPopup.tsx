'use client';

import { useState, useEffect } from 'react';
import { useSession } from 'next-auth/react';
import Link from 'next/link';
import { isApprovedDealer } from '@/lib/dealerAccess';
import { LOWEST_PRICE, PROMO_LABEL, UNION_MEMBER_PRICE, promoActive } from '@/lib/inspectionPricing';

const FEATURES = [
  { icon: '📋', label: '100+ 항목 점검' },
  { icon: '🚗', label: '사고·누유·하부 확인' },
  { icon: '📄', label: '사진·PDF 리포트' },
  { icon: '📍', label: '매물 위치로 방문' },
];

export default function InspectionPromoPopup() {
  const [visible, setVisible] = useState(false);
  const { data: session } = useSession();
  const isDealer = isApprovedDealer(session ?? null);

  useEffect(() => {
    const stored = localStorage.getItem('inspection_popup_dismissed_at');
    if (!stored) { setVisible(true); return; }
    const daysSince = (Date.now() - Number(stored)) / 86400000;
    if (daysSince >= 1) setVisible(true);
  }, []);

  const dismissForDay = () => {
    localStorage.setItem('inspection_popup_dismissed_at', String(Date.now()));
    setVisible(false);
  };

  if (!visible) return null;

  return (
    <div className="w-80 shrink-0 bg-white rounded-2xl shadow-2xl border border-gray-100 overflow-hidden flex flex-col">
      {/* 상단 헤더 */}
      <div className="bg-gradient-to-r from-violet-600 to-indigo-600 px-5 py-4 flex items-center gap-3">
        <div className="w-10 h-10 bg-white/20 rounded-xl flex items-center justify-center text-xl shrink-0">🔍</div>
        <div className="flex-1 min-w-0">
          <p className="text-white font-black text-base leading-tight">중고차 구매 전, 전문가 출장검차</p>
          <p className="text-violet-200 text-xs mt-0.5">한 번의 진단으로 큰 손해를 막으세요</p>
        </div>
      </div>

      {/*
        선착순 띠 — 지금 들어온 사람이 제일 먼저 봐야 할 한 줄이라 맨 위에 둔다.

        ⚠ 남은 자리 숫자는 일부러 안 띄운다. 센다고 해 놓고 못 세면(신청 쪽에 조합임원
        표시가 없다) "3자리 남음"이 영영 3자리로 멈춰 있게 되는데, 그건 거짓말이 된다.
        정확히 셀 수 있게 되면 그때 숫자를 붙인다.
      */}
      <div className="bg-amber-50 border-b-2 border-amber-200 px-4 py-3">
        <p className="text-center text-[13px] font-black text-amber-900 leading-tight">
          🎉 조합임원 <span className="text-amber-600">상사별 1건</span> — 검차 1회 <span className="text-amber-600">무료</span>
        </p>
        <p className="text-center text-[11px] text-amber-700 mt-1">
          선착순 5개 상사 · 소속 승인된 계정에 드립니다
        </p>
      </div>

      {/* 내용 */}
      <div className="px-5 py-4 flex-1 flex flex-col justify-between">
        <div>
          {/* 기능 2x2 그리드 */}
          <div className="grid grid-cols-2 gap-2 mb-4">
            {FEATURES.map(f => (
              <div key={f.label} className="flex items-center gap-2 bg-violet-50 rounded-lg px-2.5 py-2">
                <span className="text-base shrink-0">{f.icon}</span>
                <span className="text-[11px] font-bold text-gray-700 leading-tight">{f.label}</span>
              </div>
            ))}
          </div>

          {/*
            선착순 마감 뒤 가격.

            조합임원 특가는 차종을 안 가린다 — 차급·수입 여부와 무관하게 99,000원이다.
            그래서 "수입차도 동일"을 반드시 같이 적는다. 그 한 줄이 없으면 조합임원
            입장에서 혜택이 없어 보인다.

            ⚠ 여기에 일반 요금을 숫자로 적지 않는다. 전에 "국산 99,000 · 수입 132,000"을
              박아 뒀다가 lib/inspectionPricing.ts 의 표가 바뀐 뒤에도 그대로 남아,
              고객이 99,000원을 보고 들어와 신청 화면에서 100,000원을 보는 상태였다.
          */}
          {/*
            ⚠ 프로모션 중에는 "조합임원 특가 99,000원"을 띄우지 않는다.
            물량 확보 프로모션으로 일반가가 77,000원부터라 특가가 오히려 비싸다 —
            그대로 두면 혜택이라고 적힌 자리가 손해를 가리키게 된다.
          */}
          <div className="rounded-xl border-2 border-violet-200 bg-gradient-to-b from-violet-50 to-white px-3 py-3 mb-3">
            <p className="text-center text-[11px] font-black text-violet-600 mb-2">선착순 마감 후 검차비</p>

            <div className="rounded-lg bg-white border border-violet-200 px-3 py-2.5 text-center mb-2">
              <span className="inline-block text-[10px] font-black text-white bg-violet-600 px-2 py-0.5 rounded-full mb-1">
                {promoActive() ? PROMO_LABEL : '조합임원 특가'}
              </span>
              <p className="text-2xl font-black text-gray-900 leading-none">
                {promoActive() ? LOWEST_PRICE.toLocaleString() : UNION_MEMBER_PRICE.toLocaleString()}
                <span className="text-xs font-bold">원{promoActive() ? '부터' : ''}</span>
              </p>
              <p className="text-[10px] font-bold text-violet-600 mt-1">
                {promoActive() ? '딜러 · 조합임원 · 일반 고객 동일 · VAT 포함' : '수입차도 동일 · VAT 포함'}
              </p>
            </div>

            <p className="text-center text-[10px] text-gray-400 leading-relaxed">
              {promoActive()
                ? '차급이 오를 때마다 10,000원씩 · 거리·시간 할증 별도 · 신청 화면에서 확인'
                : '일반 요금은 차급·수입 여부에 따라 다릅니다 · 신청 화면에서 확인'}
            </p>
          </div>

          {/*
            딜러 전용가 안내 — 승인된 딜러 계정에만 보인다.

            ⚠ 일반 고객에게 보이면 안 된다. 딜러가가 더 싸다는 걸 알면 "왜 나는 비싸냐"가
            되고, 그 질문에 답할 방법이 없다. 그래서 메뉴에서도 빼 둔 페이지다.
          */}
          {isDealer && (
            <Link
              href="/marketing/dealer-inspection"
              onClick={() => setVisible(false)}
              className="block rounded-xl border-2 border-emerald-200 bg-emerald-50 px-3 py-2.5 mb-4 hover:bg-emerald-100 transition-colors"
            >
              <p className="text-[11px] font-black text-emerald-800 leading-tight">
                🤝 딜러님은 전용가로 받으실 수 있어요
              </p>
              <p className="text-[11px] text-emerald-600 mt-0.5">
                일반 요금보다 저렴하게 — 자세히 보기 →
              </p>
            </Link>
          )}
        </div>

        <div>
          <Link
            href="/dealer-inspection"
            onClick={() => setVisible(false)}
            className="block w-full bg-gradient-to-r from-violet-600 to-indigo-600 hover:from-violet-500 hover:to-indigo-500 text-white font-black py-3.5 rounded-xl text-sm text-center transition-colors mb-2 shadow-lg shadow-violet-200"
          >
            지금 검차 신청하기 →
          </Link>
          <Link
            href="/marketing/carvior-inspection"
            onClick={() => setVisible(false)}
            className="block w-full text-center text-xs text-gray-400 hover:text-violet-500 transition-colors"
          >
            서비스 자세히 보기
          </Link>
        </div>
      </div>

      {/* 하단 바: 오늘 하루 보지 않기 | 닫기 */}
      <div className="flex items-stretch border-t border-gray-100">
        <button onClick={dismissForDay} className="flex-1 text-xs font-bold text-gray-400 hover:text-gray-600 py-2.5 transition-colors">
          오늘 하루 보지 않기
        </button>
        <button onClick={() => setVisible(false)} className="w-11 flex items-center justify-center bg-gray-900 hover:bg-gray-800 text-white/70 hover:text-white transition-colors text-base">
          ×
        </button>
      </div>
    </div>
  );
}
