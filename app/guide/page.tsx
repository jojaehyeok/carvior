import Link from 'next/link';
import { lowestFor } from '@/lib/inspectionPricing';

// 이용가이드 — "카비어는 뭘 해주는 곳인가"를 한 장으로 설명한다.
//
// ⚠ 2026-12-04: 개인 직거래(개인↔개인 무료 중개) 설명을 전부 걷어냈다.
//   PG 계약 심사에서 개인간 거래가 계속 발목을 잡아 당분간 접기로 했는데,
//   들어갈 입구는 막아놓고 안내 문구만 "수수료 없이 개인에게 직접 파세요"라고
//   남겨두면 읽은 사람이 없는 기능을 찾아 헤매게 된다. 접을 거면 말도 같이 접는다.
//   (/market 라우트와 코드는 그대로 살아 있다 — 다시 열면 문구도 같이 되살릴 것)
export const metadata = {
  title: '이용가이드 | 카비어',
  description: '카비어 서비스를 시작하기 전 한눈에 쉽게 알아보기 — 차 구경, 검차 리포트, 딜러 경매.',
};

const TRADE_TYPES = [
  {
    tag: '차 구경 · 검차',
    icon: '🔍',
    headline: '사기 전에, 남의 눈으로 한 번 더',
    desc: '차종별로 평가사가 실제로 보고 적은 기록을 봅니다. 마음에 드는 차가 생기면 계약 전에 평가사를 부릅니다.',
    points: ['차종별 실측 기록과 타본 사람 후기', '어디서 찾은 매물이든 검차할 수 있음', '사진과 진단 결과가 리포트로 남음'],
    cta: { label: '차 구경하기', href: '/cars' },
    accent: 'violet',
  },
  {
    tag: '딜러 경매',
    icon: '🔨',
    headline: '여러 딜러가 경쟁해서 값을 올립니다',
    desc: '승인된 딜러들이 입찰하고, 판매자가 최종 선택합니다. 빨리 팔고 싶을 때 적합합니다.',
    points: ['전국 딜러가 입찰', '최고가·순위를 직접 확인', '낙찰 후 탁송까지 연결'],
    cta: { label: '스마트옥션 보기', href: '/auction' },
    accent: 'slate',
  },
];

const SELL_STEPS = [
  { no: '01', title: '차량 등록', desc: '차량번호와 사진을 올리고 희망 가격을 적습니다. 등록비는 없습니다.' },
  { no: '02', title: '카비어 검토', desc: '올려주신 내용을 1~2 영업일 안에 확인한 뒤 공개합니다.' },
  { no: '03', title: '딜러 연락', desc: '매물을 본 딜러들이 값을 제시합니다. 여러 곳을 비교할 수 있습니다.' },
  { no: '04', title: '최고가에 판매', desc: '가장 좋은 조건을 골라 거래합니다. 중개 수수료는 받지 않습니다.' },
];

const BUY_STEPS = [
  { no: '01', title: '차 구경하기', desc: '차종별로 평가사가 실제로 본 기록과, 타본 사람들의 후기를 읽습니다.' },
  { no: '02', title: '매물 고르기', desc: '마음에 드는 차를 찾습니다. 어디서 찾은 매물이든 상관없습니다.' },
  { no: '03', title: '평가사 부르기', desc: '계약 전에 평가사가 현장에 가서 봅니다. 유료 서비스입니다.' },
  { no: '04', title: '리포트 보고 결정', desc: '사진과 진단 결과를 보고 판단합니다. 잘못 산 차는 되돌리기 어렵습니다.' },
];

function StepList({ steps }: { steps: { no: string; title: string; desc: string }[] }) {
  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
      {steps.map((s) => (
        <div key={s.no} className="bg-white border border-violet-100 rounded-2xl p-5">
          <p className="text-[11px] font-black text-violet-400 mb-2">{s.no}</p>
          <h3 className="font-black text-slate-900 text-sm mb-1.5">{s.title}</h3>
          <p className="text-xs text-slate-500 leading-relaxed">{s.desc}</p>
        </div>
      ))}
    </div>
  );
}

export default function GuidePage() {
  return (
    <main className="min-h-screen bg-white">
      {/* 머리말 */}
      <section className="bg-gradient-to-br from-violet-50 via-white to-slate-50 border-b border-violet-100">
        <div className="max-w-5xl mx-auto px-6 py-14 md:py-20">
          <p className="text-[10px] font-black tracking-[0.2em] uppercase text-violet-500 mb-3">GUIDE</p>
          <h1 className="text-2xl sm:text-3xl md:text-4xl font-black text-slate-900 leading-[1.3]">
            카비어를 시작하기 전<br />
            한눈에 쉽게 알아보기
          </h1>
        </div>
      </section>

      {/* 거래 유형 구분 */}
      <section className="max-w-5xl mx-auto px-6 py-14 md:py-16">
        <div className="text-center mb-10">
          <h2 className="text-xl md:text-2xl font-black text-slate-900 mb-2">카비어를 쓰는 방법</h2>
          <p className="text-sm text-slate-500">사는 쪽과 파는 쪽, 두 갈래입니다.</p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          {TRADE_TYPES.map((t) => (
            <div
              key={t.tag}
              className={
                t.accent === 'violet'
                  ? 'bg-white border-2 border-violet-200 rounded-2xl overflow-hidden'
                  : 'bg-white border border-slate-200 rounded-2xl overflow-hidden'
              }
            >
              <div className="p-6">
                <div className="flex items-center gap-2.5 mb-4">
                  <span className="text-3xl">{t.icon}</span>
                  <span
                    className={
                      t.accent === 'violet'
                        ? 'text-xs font-black text-violet-700 bg-violet-50 border border-violet-100 px-2.5 py-1 rounded-full'
                        : 'text-xs font-black text-slate-600 bg-slate-50 border border-slate-100 px-2.5 py-1 rounded-full'
                    }
                  >
                    {t.tag}
                  </span>
                </div>
                <h3 className="text-lg font-black text-slate-900 mb-2 leading-snug">{t.headline}</h3>
                <p className="text-sm text-slate-500 leading-relaxed mb-5">{t.desc}</p>
                <ul className="space-y-2">
                  {t.points.map((p) => (
                    <li key={p} className="flex items-start gap-2 text-sm text-slate-600">
                      <span className={t.accent === 'violet' ? 'text-violet-500' : 'text-slate-400'}>•</span>
                      {p}
                    </li>
                  ))}
                </ul>
              </div>
              <div className="border-t border-slate-100 px-6 py-4">
                <Link
                  href={t.cta.href}
                  className={
                    t.accent === 'violet'
                      ? 'block text-center bg-violet-600 hover:bg-violet-700 text-white font-black py-3 rounded-xl text-sm transition-colors'
                      : 'block text-center bg-slate-100 hover:bg-slate-200 text-slate-700 font-black py-3 rounded-xl text-sm transition-colors'
                  }
                >
                  {t.cta.label}
                </Link>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* 검차가 어디에 끼는가 */}
      <section className="bg-slate-50 border-y border-slate-100">
        <div className="max-w-5xl mx-auto px-6 py-14">
          <div className="text-center mb-8">
            <h2 className="text-xl md:text-2xl font-black text-slate-900 mb-2">검차는 어디에 쓰나요?</h2>
            <p className="text-sm text-slate-500">
              거래 자체는 무료입니다. 카비어가 비용을 받는 건 <strong className="font-bold text-slate-700">검차(평가사 방문)</strong> 하나입니다.
            </p>
          </div>

          <div className="bg-white border border-violet-100 rounded-2xl p-6 md:p-8">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <div>
                <p className="text-sm font-black text-slate-900 mb-2">🔑 파는 분</p>
                <p className="text-sm text-slate-500 leading-relaxed">
                  리포트가 붙은 차는 딜러가 값을 깎을 구실이 줄어듭니다. 상태를 설명하느라 실랑이할 일도 없습니다.
                </p>
              </div>
              <div>
                <p className="text-sm font-black text-slate-900 mb-2">🛒 사는 분</p>
                <p className="text-sm text-slate-500 leading-relaxed">
                  계약 전에 평가사를 불러 차 상태를 확인합니다. 잘못 산 차는 되돌리기 어렵습니다.
                </p>
              </div>
            </div>
            <div className="border-t border-slate-100 mt-6 pt-6 flex flex-col sm:flex-row items-center justify-between gap-4">
              {/* 요금은 차급별 변동가격이다 — lib/inspectionPricing의 PRICE가 원본이고
                여기는 "부터" 하한만 적는다. 정찰가를 적으면 또 구요금이 남는다. */}
            <p className="text-sm text-slate-500">
              국산 {(lowestFor('DOMESTIC') / 10000).toLocaleString()}만원부터 · 수입 {(lowestFor('IMPORTED') / 10000).toLocaleString()}만원부터
              <span className="text-slate-400"> · 거리·시간 할증 별도</span>
            </p>
              <Link
                href="/inspection"
                className="shrink-0 bg-violet-600 hover:bg-violet-700 text-white font-black px-6 py-3 rounded-xl text-sm transition-colors"
              >
                평가사 부르기 →
              </Link>
            </div>
          </div>
        </div>
      </section>

      {/* 팔 때 / 살 때 */}
      <section className="max-w-5xl mx-auto px-6 py-14">
        <h2 className="text-xl font-black text-slate-900 mb-5">차를 팔 때</h2>
        <StepList steps={SELL_STEPS} />

        <h2 className="text-xl font-black text-slate-900 mb-5 mt-12">차를 살 때</h2>
        <StepList steps={BUY_STEPS} />
      </section>

      {/* 마무리 */}
      <section className="bg-gradient-to-br from-violet-50 to-slate-50 border-t border-violet-100">
        <div className="max-w-5xl mx-auto px-6 py-14 text-center">
          <h2 className="text-xl md:text-2xl font-black text-slate-900 mb-3">이제 시작해볼까요?</h2>
          <div className="flex flex-wrap justify-center gap-3 mt-6">
            <Link href="/sell/register" className="bg-violet-600 hover:bg-violet-700 text-white font-black px-7 py-3.5 rounded-xl text-sm transition-colors">
              내 차 팔기 (무료)
            </Link>
            <Link href="/cars" className="bg-white hover:bg-violet-50 border border-violet-200 text-violet-700 font-bold px-7 py-3.5 rounded-xl text-sm transition-colors">
              차 구경하기
            </Link>
          </div>
        </div>
      </section>
    </main>
  );
}
