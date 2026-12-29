// 스마트옥션 딜러 모집 — /recruit(평가사 모집)과 같은 섹션 구조로 맞춘다.
//
// 전에는 한 화면짜리 안내였는데, 들어온 딜러가 "그래서 뭘 받고 뭘 내는지" 를 알 수 없었다.
// 모집글은 모집글의 순서가 따로 있다: 왜 오는지 → 뭘 받는지 → 어떻게 시작하는지 →
// 누가 되는지 → 궁금한 것 → 신청. 그 순서를 그대로 쓴다.
//
// ⚠ 서버 컴포넌트다. 숫자(진행 중 대수·마감)는 여기서 직접 집계해 props 로 내린다.
// /api/auction/summary 로 두었다가 프로덕션에서 404 가 나 화면 전체가 죽었다 —
// Apache 가 /api/* 를 NestJS 로 넘기기 때문이다. 그 경로는 없앴다.

import Link from 'next/link';
import { loadAuctionSummary } from '@/lib/auctionSummary';
import AuctionPreview from '@/components/auction/AuctionPreview';
import DealerApplyForm from '@/components/auction/DealerApplyForm';
import AuctionCta from '@/components/auction/AuctionCta';

export const revalidate = 60;

const BENEFITS = [
  { icon: '🔎', title: '진단 끝난 차만', desc: '카비어 평가사가 직접 본 차량만 올라옵니다. 하부·누유·도막까지 숫자로 적힌 리포트를 그대로 봅니다.' },
  { icon: '🤐', title: '입찰가는 비공개', desc: '다른 딜러가 얼마를 넣었는지 서로 볼 수 없습니다. 몇 명이 넣었는지만 보입니다.' },
  { icon: '🚢', title: '내수 · 수출 · 폐차', desc: '취급하는 갈래만 골라서 봅니다. 수출 매입딜러에게 내수 매물을 섞어 보여주지 않습니다.' },
  { icon: '🚗', title: '안 가도 됩니다', desc: '타지역 차를 보러 왕복하는 시간이 그대로 비용입니다. 리포트로 거르고 필요한 차만 움직이세요.' },
  { icon: '🤝', title: '전속 아닌 파트너', desc: '다른 경매와 병행하셔도 됩니다. 전속 계약을 요구하지 않습니다.' },
  { icon: '🧰', title: '제휴 검차 따로', desc: '경매 밖에서 매입하는 차도 평가사를 부를 수 있습니다. 딜러 전용가로 운영합니다.' },
];

const STEPS = [
  { num: '01', title: '딜러 신청', desc: '아래 폼을 작성해 제출해주세요. 가입비는 없습니다.' },
  { num: '02', title: '서류 확인', desc: '매매종사원증 또는 사업자등록증을 확인합니다. 영업일 1~2일.' },
  { num: '03', title: '매물 열람', desc: '승인되면 진단 데이터 전체를 열어봅니다. 사진·리포트·이력까지.' },
  { num: '04', title: '입찰', desc: '원하는 가격을 직접 넣습니다. 낙찰되면 카비어가 거래를 중개합니다.' },
];

const QUALIFY = [
  { ok: true,  text: '자동차 매매업 등록 사업자 (매매상사 · 수출상사)' },
  { ok: true,  text: '매매종사원증을 보유한 딜러' },
  { ok: true,  text: '수출 매입딜러 · 수출 대행업체' },
  { ok: true,  text: '폐차장 · 자동차 부품 재활용업 등록 업체' },
  { ok: false, text: '개인 구매자는 입찰할 수 없습니다 — 정찰제 매물은 "차 구경하기"에서 보실 수 있습니다' },
];

const FAQS = [
  { q: '가입비나 월 회비가 있나요?', a: '없습니다. 열람과 입찰에 따로 받는 비용이 없습니다. 낙찰 이후의 중개 조건은 승인 안내 때 따로 설명드립니다.' },
  { q: '다른 딜러가 얼마를 넣었는지 볼 수 있나요?', a: '볼 수 없습니다. 서버가 애초에 내려주지 않습니다. 몇 명이 넣었는지와 본인이 넣은 금액만 보입니다. 담합을 막기 위한 구조입니다.' },
  { q: '어떤 차가 올라오나요?', a: '개인 판매자가 카비어에 내놓은 차 중 평가사 진단이 끝난 차량입니다. 내수 판매·수출·폐차 세 갈래로 나뉘어 있고, 취급하시는 갈래만 골라 보실 수 있습니다.' },
  { q: '차를 직접 보지 않고 사도 괜찮나요?', a: '진단 리포트에 외판 도막 수치, 하부 사진, 누유 여부, 사고·교환 이력이 들어갑니다. 그래도 직접 확인이 필요하면 제휴 검차로 평가사를 한 번 더 보낼 수 있습니다.' },
  { q: '딜러 전용 앱은 언제 나오나요?', a: '현재 개발 중입니다. 출시 전까지는 웹에서 그대로 쓰실 수 있고, 나오면 승인된 딜러분들께 먼저 안내드립니다.' },
];

export default async function AuctionPage() {
  const summary = await loadAuctionSummary().catch(() => null);

  return (
    <main className="min-h-screen bg-zinc-950 text-white font-sans">

      {/* 히어로 */}
      <section className="relative px-6 pt-20 pb-20 overflow-hidden">
        <div className="absolute inset-0 bg-gradient-to-br from-zinc-900 via-zinc-950 to-black" />
        <div className="absolute top-0 right-0 w-96 h-96 bg-violet-600/10 rounded-full blur-3xl" />
        <div className="relative max-w-2xl mx-auto text-center">
          <div className="inline-flex items-center gap-2 border border-zinc-700 rounded-full px-4 py-1.5 text-[11px] font-bold text-zinc-400 mb-8">
            <span className="w-1.5 h-1.5 rounded-full bg-green-400 animate-pulse inline-block" />
            스마트옥션 딜러 파트너 모집 중
          </div>
          <h1 className="text-4xl md:text-5xl font-black leading-tight mb-6 tracking-tight">
            진단이 끝난 차를<br />
            <span className="text-transparent bg-clip-text bg-gradient-to-r from-violet-400 to-violet-600">
              가장 먼저
            </span>
            {' '}봅니다
          </h1>
          <p className="text-zinc-400 text-base leading-relaxed mb-10 max-w-xl mx-auto">
            개인이 내놓은 차를 평가사가 먼저 보고 올립니다.<br />
            내수 · 수출 · 폐차, 취급하시는 갈래만 골라 입찰하세요.
          </p>
          <div className="flex flex-wrap gap-3 justify-center">
            <a
              href="#apply"
              className="inline-block bg-violet-600 text-white font-black px-10 py-4 rounded-2xl text-base hover:bg-violet-700 transition-all active:scale-[0.98] shadow-2xl shadow-violet-900/40"
            >
              딜러 신청하기
            </a>
            <Link
              href="/market"
              className="inline-block border border-zinc-700 text-zinc-300 font-bold px-8 py-4 rounded-2xl text-base hover:border-zinc-500 transition-colors"
            >
              매물 먼저 보기
            </Link>
          </div>
        </div>
      </section>

      {/* 지금 돌아가는 숫자 — 한 대도 없으면 통째로 숨는다 */}
      <AuctionPreview summary={summary} />

      {/* 딜러 전용 앱 */}
      <section className="py-16 px-6 border-y border-zinc-800">
        <div className="max-w-2xl mx-auto">
          <div className="bg-gradient-to-br from-violet-950/40 via-zinc-900 to-zinc-900 border border-violet-800/30 rounded-3xl p-7 md:p-9">
            <div className="inline-flex items-center gap-2 bg-violet-600/20 border border-violet-500/30 rounded-full px-3 py-1.5 text-[10px] font-black text-violet-300 mb-5">
              <span className="w-1.5 h-1.5 rounded-full bg-violet-400 animate-pulse inline-block" />
              개발 중
            </div>
            <h2 className="text-2xl font-black text-white mb-3 leading-snug">
              딜러 전용 앱,<br />지금 만들고 있습니다
            </h2>
            <p className="text-sm text-zinc-400 leading-relaxed mb-6">
              마감은 사무실에만 있을 때 오지 않습니다. 이동 중에도 놓치지 않도록 앱을 준비하고 있습니다.
            </p>
            <div className="space-y-3 mb-6">
              {[
                '찾으시는 조건의 차가 올라오면 바로 알림',
                '마감 임박 매물 푸시 — 사무실 밖에서도 입찰',
                '진단 리포트와 사진을 앱에서 그대로 열람',
              ].map(t => (
                <div key={t} className="flex items-start gap-3">
                  <span className="flex-shrink-0 w-5 h-5 rounded-full bg-violet-500/20 text-violet-300 flex items-center justify-center text-[10px] font-black mt-0.5">
                    ✓
                  </span>
                  <p className="text-sm text-zinc-300 leading-relaxed">{t}</p>
                </div>
              ))}
            </div>
            <p className="text-xs text-zinc-500 leading-relaxed">
              출시 전까지는 웹에서 그대로 쓰실 수 있습니다. 나오면 승인된 딜러분들께 먼저 안내드립니다.
            </p>
          </div>
        </div>
      </section>

      {/* 혜택 */}
      <section className="py-20 px-6">
        <div className="max-w-2xl mx-auto">
          <p className="text-[10px] font-black text-zinc-500 uppercase tracking-widest mb-3">딜러 파트너 혜택</p>
          <h2 className="text-2xl font-black text-white mb-10">스마트옥션에서<br />입찰하면 이런 점이 좋습니다</h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            {BENEFITS.map(b => (
              <div key={b.title} className="bg-zinc-900 border border-zinc-800 rounded-2xl p-5">
                <span className="text-2xl mb-3 block">{b.icon}</span>
                <h3 className="text-sm font-black text-white mb-1.5">{b.title}</h3>
                <p className="text-xs text-zinc-400 leading-relaxed">{b.desc}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* 참여 과정 */}
      <section className="py-16 px-6 bg-zinc-900/50">
        <div className="max-w-2xl mx-auto">
          <p className="text-[10px] font-black text-zinc-500 uppercase tracking-widest mb-3">참여 과정</p>
          <h2 className="text-2xl font-black text-white mb-10">이렇게 시작합니다</h2>
          <div className="space-y-6">
            {STEPS.map((s, i) => (
              <div key={s.num} className="flex gap-5">
                <div className="flex flex-col items-center">
                  <div className="w-10 h-10 rounded-2xl bg-violet-600 flex items-center justify-center text-xs font-black flex-shrink-0">
                    {s.num}
                  </div>
                  {i < STEPS.length - 1 && <div className="w-px flex-1 bg-zinc-800 my-1.5 min-h-[20px]" />}
                </div>
                <div className="pb-1">
                  <h3 className="text-sm font-black text-white mb-1">{s.title}</h3>
                  <p className="text-xs text-zinc-400 leading-relaxed">{s.desc}</p>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* 참여 자격 */}
      <section className="py-16 px-6">
        <div className="max-w-2xl mx-auto">
          <p className="text-[10px] font-black text-zinc-500 uppercase tracking-widest mb-3">참여 자격</p>
          <h2 className="text-2xl font-black text-white mb-8">이런 분이 입찰하실 수 있습니다</h2>
          <div className="bg-zinc-900 border border-zinc-800 rounded-2xl p-6 space-y-4">
            {QUALIFY.map((item, i) => (
              <div key={i} className="flex items-start gap-3">
                <span className={`flex-shrink-0 w-5 h-5 rounded-full flex items-center justify-center text-[10px] font-black ${item.ok ? 'bg-green-500/20 text-green-400' : 'bg-red-500/20 text-red-400'}`}>
                  {item.ok ? '✓' : '✕'}
                </span>
                <p className={`text-sm leading-relaxed ${item.ok ? 'text-zinc-200' : 'text-zinc-500'}`}>{item.text}</p>
              </div>
            ))}
          </div>
          <p className="text-[11px] text-zinc-600 leading-relaxed mt-4">
            매물 목록을 승인된 딜러에게만 여는 것은 자동차관리법 제65조의2에 따른 조치입니다.
          </p>
        </div>
      </section>

      {/* FAQ */}
      <section className="py-16 px-6 bg-zinc-900/50">
        <div className="max-w-2xl mx-auto">
          <p className="text-[10px] font-black text-zinc-500 uppercase tracking-widest mb-3">FAQ</p>
          <h2 className="text-2xl font-black text-white mb-8">자주 묻는 질문</h2>
          <div className="space-y-2">
            {FAQS.map((f, i) => (
              <details key={i} className="bg-zinc-900 border border-zinc-800 rounded-2xl group">
                <summary className="flex items-center justify-between px-5 py-4 list-none cursor-pointer">
                  <p className="text-sm font-bold text-zinc-200 pr-4">{f.q}</p>
                  <span className="flex-shrink-0 text-zinc-600 transition-transform duration-200 group-open:rotate-180">▼</span>
                </summary>
                <div className="px-5 pb-4">
                  <p className="text-xs text-zinc-400 leading-relaxed">{f.a}</p>
                </div>
              </details>
            ))}
          </div>
        </div>
      </section>

      {/* 신청 */}
      <section id="apply" className="py-20 px-6">
        <div className="max-w-xl mx-auto">
          <div className="text-center mb-10">
            <p className="text-[10px] font-black text-zinc-500 uppercase tracking-widest mb-3">딜러 파트너 신청</p>
            <h2 className="text-2xl font-black text-white mb-2">지금 신청하세요</h2>
            <p className="text-zinc-500 text-sm">가입비 없음 · 영업일 1~2일 내 연락</p>
          </div>
          <DealerApplyForm />
          <AuctionCta />
        </div>
      </section>

    </main>
  );
}
