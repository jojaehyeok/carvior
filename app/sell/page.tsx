'use client';

/**
 * 내 차 팔기.
 *
 * 번호판 한 칸으로 시작해서, 아래로는 좌우가 번갈아 넘어가는 이야기 줄로 간다.
 * 줄마다 한쪽은 사진이고 한쪽은 글이며, 스크롤해서 보일 때 서로 다른 방향에서
 * 들어온다 — 참조한 내팔 홈과 같은 골격이다.
 *
 * 사진은 전부 우리가 현장에서 찍은 것만 쓴다. 스톡 일러스트는 넣지 않는다.
 * 남의 사진으로 "직접 본다"를 말하면 그 말부터 거짓이 된다.
 */

import React, { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import LookupHero from '@/components/export/LookupHero';
import StoryRow, { StoryPhoto, StoryStack } from '@/components/sell/StoryRow';
import Reveal from '@/components/sell/Reveal';
import InspectedModels from '@/components/sell/InspectedModels';
import AppDownload from '@/components/sell/AppDownload';

const STEPS = [
  { num: '01', icon: '📝', title: '차량 정보 입력', desc: '차종, 연식, 주행거리, 가격 등 기본 정보를 입력합니다. 5분이면 충분해요.' },
  { num: '02', icon: '📸', title: '사진 첨부', desc: '외관, 실내, 엔진룸 사진을 등록합니다. 사진이 많을수록 딜러의 신뢰도가 높아져요.' },
  { num: '03', icon: '✅', title: '카비어 검토', desc: '등록 신청 후 1~2 영업일 내에 카비어가 검토하고 스토어에 등록합니다.' },
  { num: '04', icon: '🤝', title: '딜러 연락', desc: '스토어에 노출된 매물을 본 딜러들이 직접 연락해 최고가를 제시합니다.' },
  { num: '05', icon: '💰', title: '최고가에 판매', desc: '가장 좋은 조건을 선택해 판매 완료. 수수료 없이 직접 거래합니다.' },
];

const FAQS = [
  { q: '등록 비용이 있나요?', a: '등록비는 없습니다. 딜러와 직접 거래 시에도 별도 수수료는 없습니다.' },
  { q: '일반인도 등록할 수 있나요?', a: '네, 딜러가 아닌 일반 개인도 등록 가능합니다. 카비어 검토 후 스토어에 노출됩니다.' },
  { q: '수출용 차량도 등록되나요?', a: '수출 셀프 등록도 가능합니다. 차량 정보 입력 시 수출 희망 여부를 체크해주세요.' },
  { q: '사진 없이도 등록할 수 있나요?', a: '기본 정보만으로 접수는 가능하나, 사진이 있는 매물이 딜러 관심을 3배 이상 더 받습니다.' },
  { q: '등록 후 수정·삭제할 수 있나요?', a: '등록 완료 후 수정·삭제가 필요하면 고객센터(070-4138-2017)로 연락 주세요.' },
  { q: '팔지 않아도 되나요?', a: '네. 견적만 받아 보셔도 됩니다. 판매 여부와 관계없이 청구되는 비용은 없습니다.' },
];

export default function SellPage() {
  const router = useRouter();
  const [openFaq, setOpenFaq] = useState<number | null>(null);
  const [scrolled, setScrolled] = useState(false);
  /** 조회가 돌거나 리포트가 떠 있으면 아래 설명은 걷어낸다 — 자기 차를 보는 중에 끼어들지 않게. */
  const [lookupBusy, setLookupBusy] = useState(false);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 200);
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  return (
    <div className="min-h-screen bg-white font-sans antialiased">

      {/* ── HERO — 번호판 한 칸에서 시작한다 ── */}
      <LookupHero
        kicker="내 차 팔기"
        headline={<>내 차, 지금 얼마일까?<br /><span className="text-violet-400">딜러 경쟁으로 최고가</span></>}
        sub="차번호만 넣으시면 차량 정보와 숨은 이력까지 찾아 드립니다. 등록비·수수료는 0원입니다."
        cta={{
          kicker: '다음 단계',
          title: '딜러들이 경쟁해서\n최고가를 부릅니다',
          desc: '조회한 차량 정보가 그대로 넘어갑니다. 등록비도 수수료도 없고, 파실지는 제시된 값을 보고 정하시면 됩니다.',
          label: '무료로 등록하기 ›',
        }}
        manualLabel="조회 없이 직접 등록할게요"
        onBusyChange={setLookupBusy}
        onProceed={r => {
          const q = new URLSearchParams();
          if (r.carNumber) q.set('carNumber', r.carNumber);
          if (r.owner) q.set('ownerName', r.owner);
          if (r.vehicle?.carName) q.set('carModel', String(r.vehicle.carName));
          if (r.vehicle?.year) q.set('year', String(r.vehicle.year));
          if (r.vehicle?.fuel) q.set('fuel', String(r.vehicle.fuel));
          if (r.vehicle?.color) q.set('color', String(r.vehicle.color));
          router.push('/sell/register?' + q.toString());
        }}
        onSkip={() => router.push('/sell/register')}
      />

      {!lookupBusy && (<>

      {/* ── 1. 소중한 내 차 ── */}
      <StoryRow
        kicker="MY CAR"
        title={'소중한 내 차,\n최고가로 보내기'}
        media={<StoryPhoto src="/images/inspection-hero.jpg" alt="카비어 평가사가 현장에서 차량을 직접 확인하는 모습" />}
        body={
          <>
            <p className="mb-3">
              수많은 시간을 함께한 차입니다. 보내는 마음이 가볍지는 않습니다.<br />
              &apos;그동안 고마웠어. 나보다 좋은 주인 만나라.&apos;
            </p>
            <p>
              차를 파는 분들의 마음입니다. 그래서 <b className="text-zinc-800">당신의 차는 제값을 받아야 합니다.</b>
            </p>
          </>
        }
      />

      {/* ── 2. 차번호 한 칸 — 내팔의 'AI 예상견적' 자리. 우리는 추정 대신 조회한다. ── */}
      <StoryRow
        flip
        bg
        kicker="30 SECONDS"
        title={'차번호 한 칸이면\n내 차가 나옵니다'}
        media={<PlateMock />}
        body={
          <>
            <p className="mb-3">
              내 차는 과연 얼마를 받을 수 있을까?<br />
              차량번호만 넣으시면 차명·연식·배기량·검사 유효기간까지 30초 안에 올라옵니다.
            </p>
            <p>
              <b className="text-zinc-800">추정한 값이 아니라 자동차 등록원부에서 그대로 가져온 것</b>입니다.
              침수·폐차 이력도 함께 확인합니다.
            </p>
          </>
        }
      />

      {/* ── 3. 부당감가 — 내팔의 '부당감가 걱정제로' 자리 ── */}
      <StoryStack
        kicker="NO SURPRISE"
        title={'현장에서\n깎이지 않습니다'}
        media={<StoryPhoto src="/images/diagnostic-3.jpg" alt="차량 하부를 직접 확인한 진단 사진" />}
        body={
          <>
            <p className="mb-3">
              값이 깎이는 자리는 늘 같습니다. 서류에 없던 상태가 현장에서 나올 때입니다.
            </p>
            <p>
              카비어는 사러 가기 전에 평가사가 직접 가서 하체까지 보고 사진으로 남깁니다.{' '}
              <b className="text-zinc-800">상태를 먼저 꺼내 놓고 시작하면, 뒤에 깎일 것이 없습니다.</b>
            </p>
          </>
        }
      />

      {/* ── 4. 실측 데이터 ── */}
      <section className="bg-zinc-50">
        <div className="max-w-5xl mx-auto px-5 py-16 md:py-24">
          <div className="grid md:grid-cols-2 gap-9 md:gap-14 items-center">
            <Reveal dir="right">
              <p className="text-[11px] font-bold text-violet-600 tracking-widest uppercase mb-2.5">REAL DATA</p>
              <h3 className="text-[26px] md:text-[34px] font-black text-zinc-900 leading-[1.25] mb-4 md:mb-5">
                AI가 추정한 값이 아니라<br />직접 보고 적은 기록
              </h3>
              <div className="text-[14px] md:text-[15px] text-zinc-500 leading-[1.85]">
                <p className="mb-3">
                  다른 곳은 &apos;AI 예상 시세&apos;를 보여 줍니다. 전국 매물의 호가를 평균 낸 값인데,
                  아무도 그 값에 사지 않습니다.
                </p>
                <p>
                  <b className="text-zinc-800">카비어는 평가사가 실제로 가서 본 차의 기록을 보여 드립니다.</b>{' '}
                  같은 차종을 몇 대나 봤고 그 차들의 평균 주행거리가 얼마였는지 — 우리가 직접 적은 숫자입니다.
                </p>
              </div>
            </Reveal>

            <Reveal dir="left" delay={400}>
              <InspectedModels />
            </Reveal>
          </div>
        </div>
      </section>

      {/* ── 5. 선언 — 내팔의 '중고차 시장의 문화를 새롭게' 자리 ── */}
      <StoryRow
        kicker="CARVIOR"
        title={'중고차 거래를\n다시 쓰고 있습니다'}
        media={<StoryPhoto src="/images/diagnostic-1.jpg" alt="진단기로 차량 전자 시스템을 점검한 결과 화면" />}
        body={
          <>
            <p className="mb-3">
              국내 중고차 거래는 한 해 380만 대에 이릅니다. 그런데도 허위 매물과 기울어진 정보 탓에
              중고차 거래는 여전히 어렵고 걱정스러운 일로 남아 있습니다.
            </p>
            <p className="mb-3">
              <b className="text-zinc-800">카비어는 파는 쪽과 사는 쪽이 같은 정보를 보고 거래하게 만듭니다.</b>
            </p>
            <p>그래서 차를 보러 가는 일부터 직접 합니다.</p>
          </>
        }
      />

      {/* ── 이용 방법 ── */}
      <section className="bg-zinc-50">
        <div className="max-w-2xl mx-auto px-5 py-16 md:py-20">
          <Reveal dir="up">
            <p className="text-[11px] font-bold text-violet-600 tracking-widest uppercase text-center mb-2.5">HOW IT WORKS</p>
            <h3 className="text-[24px] md:text-[30px] font-black text-zinc-900 text-center mb-2 leading-tight">
              이용방법, 어렵지 않아요
            </h3>
            <p className="text-zinc-400 text-sm text-center mb-10">5단계, 5분이면 완료</p>
          </Reveal>

          {STEPS.map((step, i) => (
            <Reveal key={step.num} dir="up" delay={i * 80}>
              <div className="flex gap-4">
                <div className="flex flex-col items-center">
                  <div className={`w-9 h-9 rounded-full flex items-center justify-center font-black text-xs border-2 flex-shrink-0 z-10 ${
                    i === 0 ? 'bg-violet-600 border-violet-600 text-white' : 'bg-white border-zinc-200 text-zinc-400'
                  }`}>
                    {step.num}
                  </div>
                  {i < STEPS.length - 1 && <div className="flex-1 w-px my-1 bg-zinc-200" style={{ minHeight: '28px' }} />}
                </div>
                <div className="pb-7 pt-1">
                  <div className="flex items-center gap-2 mb-0.5">
                    <span className="text-base">{step.icon}</span>
                    <p className={`font-extrabold text-sm ${i === 0 ? 'text-violet-700' : 'text-zinc-700'}`}>{step.title}</p>
                  </div>
                  <p className="text-xs text-zinc-400 leading-relaxed">{step.desc}</p>
                </div>
              </div>
            </Reveal>
          ))}
        </div>
      </section>

      {/* ── FAQ ── */}
      <section className="bg-white">
        <div className="max-w-2xl mx-auto px-5 py-16 md:py-20">
          <Reveal dir="up">
            <p className="text-[11px] font-bold text-violet-600 tracking-widest uppercase text-center mb-2.5">FAQ</p>
            <h3 className="text-[24px] md:text-[30px] font-black text-zinc-900 text-center mb-8">자주 묻는 질문</h3>
          </Reveal>
          <div className="space-y-2">
            {FAQS.map((faq, i) => (
              <div key={i} className="rounded-2xl border border-zinc-200 overflow-hidden bg-white">
                <button
                  onClick={() => setOpenFaq(openFaq === i ? null : i)}
                  className="w-full flex items-center justify-between p-4 text-left gap-3"
                >
                  <span className="text-sm font-extrabold text-zinc-900">Q. {faq.q}</span>
                  <span className={`text-zinc-400 text-xl font-bold flex-shrink-0 transition-transform duration-200 ${openFaq === i ? 'rotate-45' : ''}`}>+</span>
                </button>
                {openFaq === i && (
                  <div className="px-4 pb-4">
                    <p className="text-sm text-zinc-500 leading-relaxed border-t border-zinc-100 pt-3">{faq.a}</p>
                  </div>
                )}
              </div>
            ))}
          </div>
        </div>
      </section>

      <AppDownload />

      {/* ── 플로팅 CTA ── */}
      <div className={`fixed bottom-5 left-0 right-0 px-4 z-40 transition-all duration-300 ${
        scrolled ? 'translate-y-0 opacity-100' : 'translate-y-24 opacity-0 pointer-events-none'
      }`}>
        <div className="max-w-xl mx-auto">
          <button
            onClick={() => router.push('/sell/register')}
            className="w-full py-4 bg-violet-600 hover:bg-violet-500 active:scale-[0.98] text-white font-extrabold text-base rounded-2xl shadow-2xl shadow-violet-900/50 transition-all flex items-center justify-center gap-3 border border-violet-500/30"
          >
            <span>등록하기</span>
            <span className="bg-white/20 rounded-full px-2.5 py-0.5 text-xs font-black">0원</span>
          </button>
        </div>
      </div>
      </>)}

    </div>
  );
}

/**
 * 번호판 한 칸이 결과로 바뀌는 그림.
 *
 * 사진을 쓸 수도 있지만, 여기서 말하는 건 "이 화면이 이렇게 움직인다" 라서
 * 화면 자체를 그려 두는 편이 정확하다. 위에 있는 실제 입력 칸과 같은 모양이다.
 */
function PlateMock() {
  return (
    <div className="rounded-3xl bg-gradient-to-br from-zinc-900 to-zinc-800 p-7 md:p-9 shadow-xl shadow-zinc-900/20">
      <div className="bg-white rounded-xl border-[3px] border-slate-900 px-5 py-4 flex items-center justify-center gap-2 mb-5">
        <span className="w-1 h-1 rounded-full bg-slate-300" />
        <span className="text-[26px] md:text-[30px] font-black tracking-[0.1em] text-slate-900 tabular-nums">
          12가3456
        </span>
        <span className="w-1 h-1 rounded-full bg-slate-300" />
      </div>

      <div className="space-y-2">
        {[
          ['차명', '그랜저 IG'],
          ['연식 · 연료', '2021 · 가솔린'],
          ['검사 유효기간', '2025-03 ~ 2027-03'],
          ['침수 이력', '없음'],
        ].map(([k, v]) => (
          <div key={k} className="flex items-center justify-between rounded-lg bg-white/5 px-3.5 py-2.5">
            <span className="text-[12px] text-zinc-400">{k}</span>
            <span className="text-[13px] font-bold text-white">{v}</span>
          </div>
        ))}
      </div>

      <p className="mt-4 text-center text-[11px] text-zinc-500">실제 조회 화면입니다</p>
    </div>
  );
}
