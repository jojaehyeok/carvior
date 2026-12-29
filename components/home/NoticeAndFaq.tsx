'use client';

// 홈 하단 "공지사항 / 자주 묻는 질문" — 거래 사이트에서 사람들이 가장 먼저 찾는 두 가지다.
// 공지는 /notice에 쌓이고, 여기엔 최근 것만 제목으로 건다.

import Link from 'next/link';
import { useState } from 'react';
import { NIGHT_FROM_HOUR, OFFHOUR_SURCHARGE, PROMO_LABEL, lowestFor, promoActive } from '@/lib/inspectionPricing';

const NOTICES = [
  // 프로모션 공지는 살아 있는 동안만 맨 위에 건다 — 끝난 혜택이 목록에 남으면 그게 거짓말이 된다.
  ...(promoActive()
    ? [{
        title: `검차비 ${PROMO_LABEL} — 딜러·조합·고객 모두 국산 ${lowestFor('DOMESTIC').toLocaleString()}원부터`,
        date: '2026.12.29',
        href: '/notice',
      }]
    : []),
  { title: '조합임원 검차 상사별 1건 무료 · 차급 무관 99,000원 특가', date: '2026.12.17', href: '/notice' },
  { title: '홈페이지 주소가 carvior.kr 로 바뀝니다', date: '2026.12.04', href: '/notice' },
  { title: '카비어 법인전환 안내', date: '2026.10.28', href: '/notice' },
];

// ⚠ 2026-12-04: "개인 간 직거래" 문구를 걷어냈다. 개인 직거래를 당분간 접기로 했는데
//    (PG 심사 때문) 들어갈 입구는 막아놓고 FAQ만 "개인에게 직접 파세요"로 남겨두면
//    읽은 사람이 없는 기능을 찾게 된다. 다시 열 때 문구도 같이 되살릴 것.
const FAQS: { tag: string; q: string; a: string; href?: string }[] = [
  {
    tag: '거래',
    q: '중개 수수료가 정말 없나요?',
    a: '네. 차를 사고파는 연결에는 수수료를 받지 않습니다. 카비어가 비용을 받는 건 차량 진단(검차) 하나입니다.',
  },
  {
    tag: '거래',
    q: '차량 상태는 어떻게 믿나요?',
    a: '계약 전에 카비어 검차를 받으시면 진단평가사가 차량이 있는 곳으로 직접 방문해 상태를 확인하고 사진과 함께 리포트를 드립니다. 어디서 찾은 매물이든 부를 수 있습니다.',
    href: '/cars',
  },
  {
    tag: '판매',
    q: '내 차를 올리려면 어떻게 하나요?',
    a: '차량번호와 사진을 올리면 카비어가 검토한 뒤 공개합니다. 등록비는 없고, 매물을 본 딜러들이 값을 제시합니다.',
  },
  {
    // 태그가 이미 "검차"라 질문에 또 "검차"를 넣으면 화면에서 두 번 겹쳐 보인다.
    tag: '검차',
    q: '비용은 얼마인가요?',
    a: `차급에 따라 달라집니다. 국산차는 ${(lowestFor('DOMESTIC') / 10000).toLocaleString()}만원부터, 수입차는 ${(lowestFor('IMPORTED') / 10000).toLocaleString()}만원부터입니다. 진단평가사가 차량이 있는 곳으로 직접 방문하며, 왕복 50km 이상이면 거리 할증이, 토·일과 공휴일 및 ${NIGHT_FROM_HOUR}시 이후 방문은 +${OFFHOUR_SURCHARGE.toLocaleString()}원이 붙습니다.`,
  },
  // ⚠ 딜러 출장검차 요금을 여기 적지 말 것 — 딜러 전용이라 일반 고객에게
  //    보이면 안 된다(2026-11-25 유저 지시).
];

export default function NoticeAndFaq() {
  const [openIdx, setOpenIdx] = useState<number | null>(null);

  return (
    <section className="bg-gray-50 border-t border-gray-100">
      <div className="max-w-7xl mx-auto px-6 py-16 grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* 공지사항 */}
        <div className="bg-white rounded-2xl border border-gray-200 overflow-hidden">
          <div className="flex items-center justify-between px-6 py-5 border-b border-gray-100">
            <p className="font-black text-gray-900">공지사항</p>
            <Link href="/notice" className="text-xs font-bold text-gray-400 hover:text-violet-600">
              더보기 →
            </Link>
          </div>
          <ul className="divide-y divide-gray-50">
            {NOTICES.map((n) => (
              <li key={n.title}>
                <Link href={n.href} className="flex items-center justify-between gap-4 px-6 py-4 hover:bg-gray-50 transition-colors">
                  <span className="text-sm text-gray-700 truncate">{n.title}</span>
                  <span className="text-xs text-gray-400 shrink-0">{n.date}</span>
                </Link>
              </li>
            ))}
          </ul>
        </div>

        {/* 자주 묻는 질문 */}
        <div className="bg-white rounded-2xl border border-gray-200 overflow-hidden">
          <div className="px-6 py-5 border-b border-gray-100">
            <p className="font-black text-gray-900">자주 묻는 질문</p>
          </div>
          <ul className="divide-y divide-gray-50">
            {FAQS.map((f, i) => (
              <li key={f.q}>
                <button
                  onClick={() => setOpenIdx(openIdx === i ? null : i)}
                  className="w-full flex items-start gap-3 px-6 py-4 text-left hover:bg-gray-50 transition-colors"
                >
                  <span className="text-[10px] font-black text-violet-600 bg-violet-50 border border-violet-100 px-2 py-0.5 rounded-full shrink-0 mt-0.5">
                    {f.tag}
                  </span>
                  <span className="flex-1 text-sm text-gray-700">{f.q}</span>
                  <span className="text-gray-300 shrink-0">{openIdx === i ? '−' : '+'}</span>
                </button>
                {openIdx === i && (
                  <div className="px-6 pb-4 pl-[4.25rem] text-[13px] leading-relaxed text-gray-500">
                    <p>{f.a}</p>
                    {f.href && (
                      <Link href={f.href} className="inline-block mt-2 font-bold text-violet-600 hover:underline">
                        요금표 보기 →
                      </Link>
                    )}
                  </div>
                )}
              </li>
            ))}
          </ul>
        </div>
      </div>
    </section>
  );
}
