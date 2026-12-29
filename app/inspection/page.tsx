'use client';

// 검차 신청(/inspection) — 비대면 / 동행 두 종류를 한 페이지에서 받는다.
//
// 예전엔 여기서 토스·네이버페이를 먼저 태웠는데, 법인 전환으로 PG가 전부 막혀
// 계좌이체만 받는 화면으로 다시 썼다. 결제 콜백용 하위 경로(success/fail/
// naverpay-return/cancel)는 PG가 다시 열릴 때를 위해 남겨뒀다.
//
// 결제는 계좌이체만 받는다. 법인 전환으로 PG(카드·간편결제)가 전부 막혀 있어서
// 결제창을 띄우면 실패만 겪는다. 입금을 확인한 뒤에 평가사를 배정한다.
//
// 금액은 차급별 변동가격이다(lib/inspectionPricing). 거리 할증은 쓰지 않는다 —
// 차급으로 이미 갈리는데 할증까지 붙이면 최종 금액이 언제 확정되는지 알 수 없다.
//
// 접수는 source='CARVIOR_INSPECTION' + requestType으로 들어간다. requestType이
// 리포트를 누가 받는지를 가르므로(백엔드 bookings.requestType) 반드시 같이 보낸다.

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { Suspense } from 'react';
import { BANK_INFO } from '@/lib/bank';
import { useVisitDates } from '@/lib/useVisitDates';
import { getCurrentAddress } from '@/lib/currentLocation';
import EvaluatorsNearby, { useCoverage } from '@/components/EvaluatorsNearby';
import PrivacyModal from '@/components/PrivacyModal';
import {
  CarOrigin, EV_SURCHARGE, INSPECTION_TYPES, InspectionType, PROMO_LABEL, UNION_MEMBER_PRICE,
  NIGHT_FROM_HOUR, OFFHOUR_SURCHARGE, classesFor, isPromoPrice, listPriceFor, offHourReason,
  promoSupplyFor, vatOf,
  priceFor, unionPriceFor,
} from '@/lib/inspectionPricing';

const API = 'https://carvior.kr/api/v1';

const TIME_SLOTS = [
  '09:00', '09:30', '10:00', '10:30', '11:00', '11:30', '12:00', '12:30',
  '13:00', '13:30', '14:00', '14:30', '15:00', '15:30', '16:00', '16:30',
  '17:00', '17:30', '18:00', '18:30', '19:00', '19:30', '20:00',
];

const won = (n: number) => `${n.toLocaleString()}원`;
const inputCls =
  'w-full border border-slate-200 rounded-xl px-4 py-3 text-sm outline-none focus:border-violet-500 transition-colors';

function InspectionInner() {
  const params = useSearchParams();
  const initialType = (params.get('type') === 'PURCHASE_ESCORT' ? 'PURCHASE_ESCORT' : 'REMOTE_INSPECTION') as InspectionType;

  const [type, setType] = useState<InspectionType>(initialType);
  const [origin, setOrigin] = useState<CarOrigin>('DOMESTIC');
  const [carClass, setCarClass] = useState<string>('');
  // 전기차 여부는 금액이 아니라 "평가사가 알고 가야 하는 정보"다.
  // 차급(크기)과 따로 받는 이유는 inspectionPricing.ts의 HINTS 주석 참고.
  const [isEv, setIsEv] = useState(false);
  const [form, setForm] = useState({
    name: '', contact: '',
    // /export-scrap 에서 넘어오신 분은 차량 정보를 이미 적으셨다 — 다시 묻지 않는다.
    // 한 번 더 적게 하면 거기서 떨어진다. memo 에도 출처를 남겨 담당자가 두 건을 잇는다.
    carNumber: params.get('carNumber') ?? '',
    carModel: params.get('carModel') ?? '',
    address: '', addressDetail: '', listingUrl: '',
    memo: params.get('from') === 'export' ? '수출·폐차 견적 신청에서 이어서 신청합니다.' : '',
  });
  const [date, setDate] = useState('');
  const [time, setTime] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [done, setDone] = useState<{ amount: number; unconfirmed?: boolean } | null>(null);
  // 개인정보 동의 — 접수하면 평가사·담당자에게 연락처와 주소가 넘어간다.
  // 동의 없이 받으면 안 되고, 받은 값을 서버에 같이 보낸다(privacyAgreed).
  const [privacyAgreed, setPrivacyAgreed] = useState(false);
  const [showPrivacyModal, setShowPrivacyModal] = useState(false);

  // 방문 주소+날짜로 "그 시간에 실제로 뛸 수 있는 평가사가 있는지"를 서버에 물어본다.
  // 2026-07(27aab50)에 넣었던 기능인데 11/15 결제화면 교체(439f150) 때 같이 날아갔다 —
  // 백엔드(available-slots)는 그대로 살아 있어서 화면만 다시 붙인 것이다.
  // 판정 기준이 자동배정(tryAutoAssign)과 같아서, 여기서 "가능"이면 접수 후에도 실제로 붙는다.
  // 조회는 공용 훅으로 모았다 — /dealer-inspection과 같은 코드를 쓴다.
  // 주소만 넣어도 평가사가 뜨고, 날짜를 고르면 그 날짜 기준으로 다시 조회된다.
  const [locating, setLocating] = useState(false);
  // 배정이 안 되는 지역·날짜에서 그냥 막아버리면 손님이 그 자리에서 나간다 —
  // 입력해둔 내용을 상담(buyer_requests)으로 넘겨 대시보드에 남긴다.
  const [consultSent, setConsultSent] = useState(false);
  const [consultSending, setConsultSending] = useState(false);

  const { coverage, loading: loadingSlots } = useCoverage(form.address, date || undefined);
  const regionCovered = coverage?.regionCovered ?? null;
  const areaDrivers = coverage?.activeDrivers ?? [];
  const slotMap: Record<string, boolean> | null = coverage
    ? Object.fromEntries(coverage.slots.map(x => [x.time, x.available]))
    : null;

  // 이미 골라둔 시간이 새 조회에서 불가로 바뀌면 선택을 풀어준다 —
  // 안 풀면 화면엔 비활성인데 값은 남아 그대로 접수된다.
  useEffect(() => {
    if (slotMap && time && slotMap[time] === false) setTime('');
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [coverage]);

  const useCurrentLocation = async () => {
    setLocating(true);
    const r = await getCurrentAddress();
    setLocating(false);
    if (r.ok) setForm(prev => ({ ...prev, address: r.address }));
    else alert(r.reason);
  };

  useEffect(() => {
    if (document.getElementById('daum-postcode')) return;
    const s = document.createElement('script');
    s.id = 'daum-postcode';
    s.src = '//t1.kakaocdn.net/mapjsapi/bundle/postcode/prod/postcode.v2.js';
    document.body.appendChild(s);
  }, []);

  // 차급 목록이 국산/수입에 따라 달라서(국산엔 스포츠카·슈퍼카가 없다),
  // 수입에서 슈퍼카를 고른 뒤 국산으로 바꾸면 고른 값이 사라져야 한다
  useEffect(() => {
    if (carClass && priceFor(origin, carClass) == null) setCarClass('');
  }, [origin, carClass]);

  // 서버에서 그리면 캐시된 어제 날짜가 남아 화면 전체가 다시 그려진다(useVisitDates 주석).
  const dates = useVisitDates(14);

  /*
    거리 할증 — 고객 접수에도 붙인다(2026-12-29 유저 지시).

    전에는 "차급으로 이미 갈리는데 할증까지 붙이면 최종 금액이 언제 확정되는지
    알 수 없다"는 이유로 안 받았다. 그 사이 기름값이 올랐고, 먼 매물은 평가사가
    실제로 그 거리를 간다 — 할증 없이 받으면 멀수록 손해 나는 구조라 배정이 안 된다.

    딜러 출장검차와 **같은 기준·같은 API**다(50km↑ +20,000 / 100km↑ +40,000).
    주소를 고르는 즉시 계산해서 보여 준다 — 접수하고 나서 알면 그게 분쟁이 된다.
  */
  const [estimate, setEstimate] = useState<{ km: number | null; roundTripKm: number | null; surcharge: number } | null>(null);
  const [estimating, setEstimating] = useState(false);

  const loadEstimate = useCallback(async (address: string) => {
    if (!address.trim()) { setEstimate(null); return; }
    setEstimating(true);
    try {
      const res = await fetch(`${API}/external/request/distance-estimate?address=${encodeURIComponent(address)}`);
      setEstimate(res.ok ? await res.json() : null);
    } catch {
      setEstimate(null);
    } finally {
      setEstimating(false);
    }
  }, []);

  const openPostcode = () => {
    const daum = (window as any).daum;
    if (!daum?.Postcode) {
      alert('주소 검색을 불러오는 중입니다. 잠시 후 다시 눌러주세요.');
      return;
    }
    new daum.Postcode({
      oncomplete: (data: any) => {
        let full = data.address;
        if (data.addressType === 'R') {
          const extra = [data.bname, data.buildingName].filter(Boolean).join(', ');
          if (extra) full += ` (${extra})`;
        }
        setForm(prev => ({ ...prev, address: full }));
        void loadEstimate(full);
      },
    }).open();
  };

  /*
    조합임원 여부.

    체크하면 차급과 무관하게 조합임원 특가가 된다. 증빙을 받지 않는다 — 조합원
    명부가 없어 서버도 확인할 방법이 없기 때문이다. 실제 확인은 접수 뒤 사람이 한다.

    ⚠ 선착순 무료는 여기에 두지 않는다 (2026-12-15 유저 결정). 자리가 다섯뿐이라
      딜러 출장검차(/dealer-inspection)로 몰아 준다 — 조합원은 전부 딜러다.
  */
  const [unionMember, setUnionMember] = useState(false);

  const basePrice = carClass ? priceFor(origin, carClass) : null;
  // EV_SURCHARGE가 0인 동안은 전기차를 골라도 금액이 그대로다(의도된 동작).
  const listPrice = basePrice == null ? null : basePrice + (isEv ? EV_SURCHARGE : 0);
  /*
    프로모션 정가 — 한시 적용가를 받는 동안 "원래 얼마였는지"를 취소선으로 같이 보여 준다.
    내려 받는 건 쉬워도 내린 자리에서 올리는 건 어려워서, 정가를 계속 눈에 둔다.
  */
  const promoOn = carClass ? isPromoPrice(origin, carClass) : false;
  // 공급가 — 세금계산서에 올라갈 숫자다. 조합임원 특가가 더 싸게 걸리면 그 값은 정액이라 안 보여 준다.
  const promoSupply = carClass && !unionMember ? promoSupplyFor(origin, carClass) : null;
  const strikePrice = carClass && promoOn
    ? (listPriceFor(origin, carClass) ?? 0) + (isEv ? EV_SURCHARGE : 0)
    : null;
  /*
    실제 청구액 — 조합임원은 특가와 그날 일반가 중 **싼 쪽**이다(2026-12-29).
    프로모션가가 77,000부터라 특가 99,000을 그대로 두면 조합임원이 더 비싸게 내게 된다.
  */
  const inspectionFee = listPrice == null
    ? null
    : unionMember ? Math.min(unionPriceFor(origin, carClass!), listPrice)
    : listPrice;

  /*
    거리 할증은 조합임원도 그대로 낸다(딜러 출장검차와 같은 규칙, 2026-12-15 결정).
    특가는 검차비 얘기지 거리 얘기가 아니다 — 할증까지 깎으면 멀수록 손해가 난다.
  */
  const surcharge = estimate?.surcharge ?? 0;
  // 주말·야간·공휴일 — 평가사가 가장 안 잡히는 시간대다. 겹쳐도 한 번만 받는다.
  const offReason = offHourReason(date, time);
  const offFee = offReason ? OFFHOUR_SURCHARGE : 0;
  const amount = inspectionFee == null ? null : inspectionFee + surcharge + offFee;
  const typeInfo = INSPECTION_TYPES.find(t => t.key === type)!;

  // 배정이 안 되는 지역/날짜라고 접수를 막아버리면 손님은 그 자리에서 나간다.
  // 그렇다고 상담(buyer_requests)으로 빼면 발주사 계정에서는 상담 목록 자체가 안 보여서
  // 묻힌다 — 그냥 예약으로 받고 "미확정"으로 표시한다(2026-11-26 유저 지시).
  // 담당자가 일정을 잡아 연락한 뒤 대시보드에서 확정으로 바꾼다.
  const unconfirmedReason = regionCovered === false ? '담당 평가사 없는 지역' : '희망 날짜 배정 불가';

  // unconfirmed=true면 시간 선택을 요구하지 않는다 — 어차피 그 날짜엔 고를 수 있는
  // 시간이 없어서 들어온 경로다. 날짜는 "희망일"로 받아 두고 담당자가 조율한다.
  const submit = async (unconfirmed = false) => {
    // ⚠ amount 는 무료건에서 0 이다. !amount 로 보면 0 이 걸려서 신청이 막힌다.
    if (!carClass || amount == null) return alert('차급을 선택해주세요.');
    if (!form.name.trim()) return alert('성함을 입력해주세요.');
    if (!form.contact.trim()) return alert('연락처를 입력해주세요.');
    if (!form.address.trim()) return alert('차량이 있는 주소를 입력해주세요.');
    if (!date) return alert('희망 방문 날짜를 선택해주세요.');
    if (!unconfirmed && !time) return alert('희망 방문 시간을 선택해주세요.');
    if (!privacyAgreed) return alert('개인정보 수집 및 이용에 동의해주세요.');

    if (unconfirmed) setConsultSending(true);
    setSubmitting(true);
    try {
      const res = await fetch(`${API}/external/request`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          source: 'CARVIOR_INSPECTION',
          requestType: type,
          // 신청 시점엔 차량번호를 모르는 경우가 많다 — 비우면 "미정"으로 받고
          // 평가사가 현장에서 채운다(다른 접수 폼과 같은 규칙)
          carNumber: form.carNumber.trim() || '미정',
          carOwner: '미정',
          carModel: form.carModel.trim() || null,
          contact: form.contact.replace(/-/g, '').trim(),
          dealerName: form.name.trim(),
          address: `${form.address} ${form.addressDetail}`.trim(),
          preferredDateTime: `${date} ${time || ''}`.trim(),
          // 일정이 안 잡힌 채로 받은 건이라는 표시 — 대시보드 신청 목록에 "미확정"으로 뜬다.
          unconfirmed,
          unconfirmedReason: unconfirmed ? unconfirmedReason : null,
          paymentMethod: 'BANK_TRANSFER',
          privacyAgreed,
          unionMember,
          carOrigin: origin,
          amount,
          listingUrl: form.listingUrl.trim() || '',
          additionalMemo: [
            unconfirmed ? `[일정 미확정] ${unconfirmedReason} — 담당자 일정 조율 필요` : null,
            `[검차 종류] ${typeInfo.label}`,
            estimate?.roundTripKm != null && surcharge > 0 ? `[출장비] 왕복 약 ${estimate.roundTripKm}km · 할증 ${won(surcharge)}` : null,
            offReason ? `[시간 할증] ${offReason} · ${won(offFee)}` : null,
            unionMember ? `[조합임원] 특가 ${won(inspectionFee ?? 0)} — 확인 필요` : null,
            `[차급] ${origin === 'DOMESTIC' ? '국산' : '수입'} · ${classesFor(origin).find(c => c.key === carClass)?.label}`,
            // 평가사가 현장에 뭘 들고 갈지 달라진다 — 메모 맨 앞쪽에 보이게 둔다.
            isEv ? '[전기차] 전기차 점검 준비 필요' : null,
            form.memo.trim(),
          ].filter(Boolean).join('\n'),
        }),
      });
      if (!res.ok) {
        const err = await res.json().catch(() => null);
        throw new Error(err?.message ?? '접수에 실패했습니다.');
      }
      // 서버가 이 건에만 쓰는 입금액을 정해준다 — 정가에 건마다 다른 끝 2자리가 붙는다.
      // 그 끝자리로 입금을 자동으로 찾아내므로, 화면에는 반드시 서버 값을 보여줘야 한다.
      // 못 받아오면 정가로 떨어진다(자동 매칭만 안 될 뿐 접수는 정상).
      const payload = await res.json().catch(() => null);
      const asked: number = Number(payload?.data?.depositAmount) || amount;

      if (unconfirmed) setConsultSent(true);
      setDone({ amount: asked, unconfirmed });
      window.scrollTo({ top: 0, behavior: 'smooth' });
    } catch (e: any) {
      alert(e?.message ?? '접수 중 오류가 발생했습니다. 잠시 후 다시 시도해주세요.');
    } finally {
      setSubmitting(false);
      setConsultSending(false);
    }
  };

  if (done) {
    return (
      <main className="min-h-screen bg-slate-50 flex items-center justify-center px-5 py-16">
        <div className="bg-white rounded-2xl border border-slate-200 p-8 max-w-md w-full text-center">
          <div className="w-14 h-14 bg-violet-50 rounded-full flex items-center justify-center mx-auto mb-4 text-2xl">🏦</div>
          <h1 className="text-xl font-black text-slate-900 mb-1.5">
            {done.unconfirmed ? '접수되었습니다 (일정 미확정)' : '신청이 접수되었습니다'}
          </h1>
          {done.unconfirmed ? (
            // 일정이 안 잡힌 건에 "입금하세요"부터 띄우면 안 된다 —
            // 방문 날짜가 정해지기도 전에 돈부터 받는 꼴이 된다.
            <p className="text-sm text-slate-500 leading-relaxed mb-6">
              선택하신 날짜에는 방문 가능한 평가사가 없어 <strong className="text-slate-800">일정을 조율한 뒤</strong> 연락드립니다.<br />
              입금은 방문 일정이 확정된 다음에 하셔도 됩니다.
            </p>
          ) : (
            <p className="text-sm text-slate-500 leading-relaxed mb-6">
              아래 계좌로 <strong className="text-slate-800">{won(done.amount)}</strong>을 입금해주세요.<br />
              입금이 확인되면 평가사가 배정되고 담당자가 연락드립니다.
            </p>
          )}
          <div className="bg-slate-50 rounded-xl p-4 text-left space-y-2 mb-6">
            {[['은행', BANK_INFO.bank], ['계좌번호', BANK_INFO.number], ['예금주', BANK_INFO.holder]].map(([l, v]) => (
              <div key={l} className="flex justify-between text-sm">
                <span className="text-slate-400">{l}</span>
                <span className="font-bold text-slate-900">{v}</span>
              </div>
            ))}
            <div className="border-t border-slate-200 pt-2 flex justify-between text-sm">
              <span className="text-slate-400">입금액</span>
              <span className="font-black text-violet-600">{won(done.amount)}</span>
            </div>
          </div>
          {!done.unconfirmed && (
            // 끝자리가 이 건의 식별번호다. 반올림해서 넣으면 자동 확인이 안 되고
            // 사람이 찾아야 하므로, 금액을 고치지 말라고 분명히 말해둔다.
            <p className="text-[11px] text-violet-600 font-bold leading-relaxed mb-2">
              ⚠️ 끝자리까지 정확히 입금해주세요. 이 금액으로 입금을 확인합니다.
            </p>
          )}
          <p className="text-[11px] text-slate-400 leading-relaxed mb-5">
            입금자명은 신청하신 성함으로 보내주시면 확인이 빠릅니다.
          </p>

          {/* 비회원도 접수가 되는데, 그러면 고객은 문자만 기다리고 끝난다.
              bookings엔 userId가 없어서 "접수한 번호 = 가입한 번호"일 때만 마이페이지에
              붙으므로, 그 조건을 여기서 분명히 알려준다. */}
          <div className="rounded-xl bg-violet-50 border border-violet-100 p-4 text-left mb-5">
            <p className="text-xs font-black text-violet-700 mb-1">진행상황을 직접 보시려면</p>
            <p className="text-[11px] text-slate-600 leading-relaxed">
              방금 적으신 번호(<strong>{form.contact}</strong>)로 가입하시면 마이페이지에서
              배정·진행상황과 리포트를 바로 보실 수 있습니다. 검차가 끝난 뒤 이 차를 팔고
              싶으실 때 출품도 거기서 하실 수 있습니다.
            </p>
            <Link href="/register" className="inline-block mt-2.5 text-[11px] font-black text-violet-600 hover:underline">
              회원가입하고 진행상황 보기 →
            </Link>
          </div>

          <Link href="/" className="block w-full bg-slate-900 hover:bg-slate-800 text-white font-black py-3 rounded-xl text-sm">
            홈으로
          </Link>
        </div>
      </main>
    );
  }

  return (
    <main className="min-h-screen bg-white">
      <section className="bg-gradient-to-br from-violet-50 via-white to-slate-50 border-b border-slate-100">
        <div className="max-w-3xl mx-auto px-5 sm:px-6 py-10 sm:py-14">
          <h1 className="text-2xl sm:text-3xl font-black text-slate-900 leading-snug mb-3">검차 신청</h1>
          <p className="text-sm text-slate-500 leading-relaxed">
            전문 진단평가사가 차량이 있는 곳으로 직접 방문해 상태를 확인하고 리포트를 드립니다.
          </p>
        </div>
      </section>

      <div className="max-w-3xl mx-auto px-5 sm:px-6 py-10 space-y-8">
        {/* 검차 종류 */}
        <section>
          <h2 className="text-sm font-black text-slate-900 mb-1">어떤 검차가 필요하신가요?</h2>
          <p className="text-xs text-slate-400 mb-4">고객님이 현장에 같이 가시는지에 따라 나뉩니다. 금액은 같습니다.</p>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {INSPECTION_TYPES.map(t => {
              const on = type === t.key;
              return (
                <button
                  key={t.key}
                  type="button"
                  onClick={() => setType(t.key)}
                  className={`text-left rounded-2xl border p-5 transition-colors ${
                    on ? 'border-violet-400 bg-violet-50/40' : 'border-slate-200 hover:border-slate-300'
                  }`}
                >
                  <p className={`text-base font-black mb-1 ${on ? 'text-violet-700' : 'text-slate-900'}`}>{t.label}</p>
                  <p className="text-xs font-bold text-slate-500 mb-2">{t.tagline}</p>
                  <p className="text-xs text-slate-500 leading-relaxed mb-3">{t.desc}</p>
                  <ul className="space-y-1">
                    {t.points.map(p => (
                      <li key={p} className="flex items-start gap-1.5 text-[11px] text-slate-500">
                        <span className="text-violet-400 shrink-0">✓</span>
                        <span className="leading-relaxed">{p}</span>
                      </li>
                    ))}
                  </ul>
                </button>
              );
            })}
          </div>
        </section>

        {/* 차급 → 금액 */}
        <section>
          <h2 className="text-sm font-black text-slate-900 mb-1">차급을 선택해주세요</h2>
          {/* ⚠ 딜러 출장검차(/dealer-inspection)로 가는 링크를 여기 걸지 말 것 —
              그쪽은 딜러 전용 요금표라 일반 고객에게 보이면 안 된다(2026-11-25 유저 지시). */}
          <p className="text-xs text-slate-400 mb-4">차급에 따라 금액이 달라집니다. 거리에 따른 추가 요금은 없습니다.</p>

          <div className="grid grid-cols-2 gap-2 mb-4">
            {([['DOMESTIC', '국산차'], ['IMPORTED', '수입차']] as [CarOrigin, string][]).map(([key, label]) => (
              <button
                key={key}
                type="button"
                onClick={() => setOrigin(key)}
                className={`py-3 rounded-xl border text-sm font-bold transition-colors ${
                  origin === key ? 'border-violet-500 bg-violet-50 text-violet-700' : 'border-slate-200 text-slate-500 hover:border-slate-300'
                }`}
              >
                {label}
              </button>
            ))}
          </div>

          <div className="space-y-2">
            {classesFor(origin).map(c => {
              const price = priceFor(origin, c.key)!;
              const on = carClass === c.key;
              return (
                <button
                  key={c.key}
                  type="button"
                  onClick={() => setCarClass(c.key)}
                  className={`w-full flex items-center justify-between gap-3 px-4 py-3.5 rounded-xl border transition-colors ${
                    on ? 'border-violet-500 bg-violet-50' : 'border-slate-200 hover:border-slate-300'
                  }`}
                >
                  <span className="text-left">
                    <span className={`block text-sm font-black ${on ? 'text-violet-700' : 'text-slate-800'}`}>{c.label}</span>
                    {c.hint && <span className="block text-[11px] text-slate-400 mt-0.5">{c.hint}</span>}
                  </span>
                  <span className="text-right shrink-0">
                    {isPromoPrice(origin, c.key) && (
                      <span className="block text-[11px] font-bold text-slate-400 line-through leading-none mb-0.5">
                        {won(listPriceFor(origin, c.key)!)}
                      </span>
                    )}
                    <span className={`text-sm font-black ${on ? 'text-violet-700' : 'text-slate-600'}`}>
                      {won(price)}
                    </span>
                  </span>
                </button>
              );
            })}
          </div>
          {origin === 'DOMESTIC' && (
            <p className="text-[11px] text-slate-400 mt-2">
              국산 스포츠카·슈퍼카는 수입차 기준으로 안내드립니다. 문의 주세요.
            </p>
          )}

          {/* 전기차 — 금액을 바꾸려고 받는 게 아니라 평가사가 준비하고 가게 하려고 받는다.
              할 수 없는 것(SOH 수치)을 여기서 미리 못 박아야 현장에서 분쟁이 안 난다. */}
          <label className="mt-3 flex items-start gap-3 px-4 py-3 rounded-xl border border-slate-200 cursor-pointer hover:border-slate-300">
            <input
              type="checkbox"
              checked={isEv}
              onChange={e => setIsEv(e.target.checked)}
              className="mt-0.5 h-4 w-4 shrink-0 accent-violet-600"
            />
            <span className="text-left">
              <span className="block text-sm font-bold text-slate-800">
                전기차입니다
                <span className="ml-1.5 text-[11px] font-bold text-slate-400">
                  {EV_SURCHARGE > 0 ? `+${won(EV_SURCHARGE)}` : '금액은 같습니다'}
                </span>
              </span>
              <span className="block text-[11px] text-slate-400 mt-0.5">
                평가사가 전기차 점검 준비를 하고 방문합니다.
                {EV_SURCHARGE > 0 ? '' : ' 배터리 수명(SOH) 수치 진단은 포함되지 않습니다.'}
              </span>
            </span>
          </label>
        </section>

        {/* 신청 정보 */}
        <section className="rounded-2xl border border-slate-200 p-6 space-y-6">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <Field label="성함" required>
              <input value={form.name} onChange={e => setForm({ ...form, name: e.target.value })} placeholder="홍길동" className={inputCls} />
            </Field>
            <Field label="연락처" required>
              <input value={form.contact} onChange={e => setForm({ ...form, contact: e.target.value })} placeholder="01012345678" inputMode="numeric" className={inputCls} />
            </Field>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <Field label="차량번호" hint="모르시면 비워두세요">
              <input value={form.carNumber} onChange={e => setForm({ ...form, carNumber: e.target.value.replace(/\s/g, '') })} placeholder="12가3456" className={inputCls} />
            </Field>
            <Field label="차량명" hint="선택">
              <input value={form.carModel} onChange={e => setForm({ ...form, carModel: e.target.value })} placeholder="그랜저 IG 2.4" className={inputCls} />
            </Field>
          </div>

          <Field label="차량이 있는 주소" required>
            <div className="flex gap-2">
              <input value={form.address} readOnly onClick={openPostcode} placeholder="주소 검색을 눌러주세요" className={`${inputCls} cursor-pointer bg-slate-50`} />
              <button type="button" onClick={openPostcode} className="shrink-0 bg-slate-900 hover:bg-slate-800 text-white text-xs font-black px-4 rounded-xl">
                주소 검색
              </button>
                <button
                  type="button"
                  onClick={useCurrentLocation}
                  disabled={locating}
                  className="shrink-0 border border-slate-300 text-slate-600 disabled:text-slate-300 text-xs font-black px-3 rounded-xl hover:bg-slate-50"
                  title="차 옆에서 신청하시면 현위치가 거의 정확합니다"
                >
                  {locating ? '찾는 중…' : '📍 현위치'}
                </button>
            </div>
            <input value={form.addressDetail} onChange={e => setForm({ ...form, addressDetail: e.target.value })} placeholder="상세 주소 (동/호, 주차 위치 등)" className={`${inputCls} mt-2`} />

            {/* 주소만 넣어도 이 지역 평가사가 뜬다 — 날짜까지 고르게 한 뒤에 보여주면
                "여기도 와주나?"를 확인하지 못한 채 폼을 떠난다. */}
            <div className="mt-3">
              <EvaluatorsNearby coverage={coverage} loading={loadingSlots} address={form.address} />
            </div>
          </Field>

          <div>
            <label className="block text-xs font-black text-slate-500 mb-2">
              희망 방문 날짜 <span className="text-violet-500">*</span>
            </label>
            <div className="flex gap-2 overflow-x-auto pb-2 min-h-[76px]">
              {dates.map(d => (
                <button
                  key={d.full}
                  type="button"
                  onClick={() => setDate(d.full)}
                  className={`shrink-0 w-14 h-[68px] rounded-xl border flex flex-col items-center justify-center transition-colors ${
                    date === d.full ? 'border-violet-500 bg-violet-50' : 'border-slate-200 hover:border-slate-300'
                  }`}
                >
                  <span className={`text-[10px] mb-1 ${date === d.full ? 'text-violet-500' : d.weekend ? 'text-red-400' : 'text-slate-400'}`}>
                    {d.dayName}
                  </span>
                  <span className={`text-lg font-black ${date === d.full ? 'text-violet-700' : 'text-slate-700'}`}>{d.dateNum}</span>
                </button>
              ))}
            </div>

            <label className="block text-xs font-black text-slate-500 mt-4 mb-2">
              희망 방문 시간 <span className="text-violet-500">*</span>
              {/* 날짜를 안 고르면 시간 버튼이 전부 흐려지는데, 이유를 안 적으면
                  "전부 마감"으로 읽고 그 자리에서 나간다. */}
              {!date && <span className="font-bold text-slate-400 ml-1.5">— 날짜를 먼저 선택해 주세요</span>}
              {date && !form.address && <span className="font-bold text-slate-400 ml-1.5">— 주소를 넣으면 가능한 시간만 남습니다</span>}
            </label>

            {loadingSlots && <p className="text-xs text-slate-400 mb-2">방문 가능한 평가사를 확인하는 중…</p>}

            {/* ① 담당 평가사가 아예 없는 지역 — 날짜를 바꿔도 소용없으니 상담으로 넘긴다 */}
            {!loadingSlots && regionCovered === false && (
              <div className="mb-3 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3">
                <p className="text-xs font-black text-rose-700 mb-1">이 지역은 아직 방문 가능한 평가사가 없습니다</p>
                <p className="text-[11px] text-rose-600 leading-relaxed mb-3">
                  날짜를 바꿔도 바로 배정이 어렵습니다. 그대로 접수해 두시면 가까운 평가사를 찾아 일정을 잡고 연락드리겠습니다.
                </p>
                {consultSent ? (
                  <p className="text-xs font-black text-rose-700">접수되었습니다. 일정을 잡아 연락드리겠습니다.</p>
                ) : (
                  <div className="flex gap-2">
                    <button
                      type="button"
                      onClick={() => submit(true)}
                      disabled={consultSending || submitting}
                      className="flex-1 bg-rose-600 hover:bg-rose-700 disabled:bg-rose-300 text-white text-xs font-black py-2.5 rounded-lg transition-colors"
                    >
                      {consultSending ? '접수 중…' : '일정 협의로 접수하기'}
                    </button>
                    <a
                      href="tel:07041382017"
                      className="shrink-0 border border-rose-300 text-rose-700 text-xs font-black px-4 py-2.5 rounded-lg hover:bg-rose-100 transition-colors"
                    >
                      전화
                    </a>
                  </div>
                )}
              </div>
            )}

            {/* ② 담당자는 있는데 그 날짜가 전부 찬 경우 — 먼저 다른 날짜를 권하고, 그래도 안 되면 상담 */}
            {!loadingSlots && regionCovered !== false && slotMap && Object.values(slotMap).every(v => !v) && (
              <div className="mb-3 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3">
                <p className="text-xs font-black text-amber-700 mb-1">이 날짜는 방문 가능한 평가사가 없습니다</p>
                <p className="text-[11px] text-amber-700/80 leading-relaxed mb-3">
                  다른 날짜를 선택해 주세요. 날짜를 바꾸기 어려우시면 그대로 접수해 두시면 담당자가 일정을 조율해 드립니다.
                </p>
                {consultSent ? (
                  <p className="text-xs font-black text-amber-700">접수되었습니다. 일정을 잡아 연락드리겠습니다.</p>
                ) : (
                  <button
                    type="button"
                    onClick={() => submit(true)}
                    disabled={consultSending || submitting}
                    className="w-full bg-amber-500 hover:bg-amber-600 disabled:bg-amber-200 text-white text-xs font-black py-2.5 rounded-lg transition-colors"
                  >
                    {consultSending ? '접수 중…' : '일정 협의로 접수하기'}
                  </button>
                )}
              </div>
            )}

            {/* 평가사 소개는 위 주소칸 아래 카드로 옮겼다(EvaluatorsNearby). */}

            <div className="grid grid-cols-4 sm:grid-cols-6 gap-2">
              {TIME_SLOTS.map(t => {
                // 서버 목록(PUBLIC_BOOKING_TIME_SLOTS)과 여기 TIME_SLOTS는 같아야 한다.
                // 한쪽이 짧으면 그 뒤 시간대는 slotMap에 아예 안 들어와서(undefined)
                // 검증 없이 열린 채로 접수된다. 둘 다 09:00~20:00이다.
                const slotClosed = !!slotMap && slotMap[t] === false;
                const disabled = !date || loadingSlots || slotClosed || regionCovered === false;
                return (
                  <button
                    key={t}
                    type="button"
                    disabled={disabled}
                    onClick={() => setTime(t)}
                    className={`py-2.5 rounded-lg border text-xs font-bold transition-colors ${
                      disabled ? 'opacity-30 border-slate-200'
                      : time === t ? 'border-violet-500 bg-violet-50 text-violet-700'
                      : 'border-slate-200 text-slate-500 hover:border-slate-300'
                    }`}
                  >
                    {t}
                  </button>
                );
              })}
            </div>
          </div>

          <Field label="매물 링크" hint="선택 — 엔카 매물이면 기록부를 미리 확인합니다">
            <input value={form.listingUrl} onChange={e => setForm({ ...form, listingUrl: e.target.value })} placeholder="https://" className={inputCls} />
          </Field>

          <Field label="요청사항" hint="선택">
            <textarea value={form.memo} onChange={e => setForm({ ...form, memo: e.target.value })} rows={2} placeholder="하부 위주로 봐주세요 / 판매자 연락처는 010-0000-0000" className={`${inputCls} resize-none`} />
          </Field>
        </section>

        {/* 금액 + 계좌 */}
        <section className="rounded-2xl bg-slate-50 border border-slate-200 p-6">
          <div className="flex items-center justify-between mb-3">
            <span className="text-sm font-black text-slate-700">
              {typeInfo.label} · {origin === 'DOMESTIC' ? '국산' : '수입'}
              {carClass && ` ${classesFor(origin).find(c => c.key === carClass)?.label}`}
              {isEv && ' · 전기차'}
            </span>
            <span className="text-xl font-black text-violet-600">
              {amount == null ? '차급 선택 필요'
                : amount === 0 ? '무료'
                : (
                  <>
                    {strikePrice != null && strikePrice > (inspectionFee ?? 0) && (
                      <span className="text-sm font-bold text-slate-400 line-through mr-2">
                        {won(strikePrice + surcharge)}
                      </span>
                    )}
                    {won(amount)}
                  </>
                )}
            </span>
          </div>

          {/*
            값이 어떻게 나왔는지 갈라서 보여 준다 — 총액만 띄우면 "77,000원이라더니"가 된다.
            거리 할증은 주소를 고른 뒤에 붙으므로, 고르기 전에도 줄 자체는 보여서
            "나중에 뭔가 더 붙는다"를 미리 알 수 있게 한다.
          */}
          {inspectionFee != null && amount !== 0 && (
            <div className="mb-3 space-y-1 rounded-xl bg-white border border-slate-200 px-4 py-3 text-[13px]">
              <div className="flex items-center justify-between">
                <span className="text-slate-500">검차비</span>
                <span className="font-bold text-slate-800">
                  {promoOn && strikePrice != null && (
                    <span className="text-slate-400 line-through font-medium mr-1.5">{won(strikePrice)}</span>
                  )}
                  {won(inspectionFee)}
                </span>
              </div>
              {/* 공급가·부가세를 갈라 적는다 — 세금계산서를 받으시는 분들이 그대로 옮겨 적을 수 있게 */}
              {promoSupply != null && (
                <div className="flex items-center justify-between text-[11px] text-slate-400">
                  <span className="pl-2">공급가 {won(promoSupply)} + 부가세 {won(vatOf(promoSupply))}</span>
                </div>
              )}
              <div className="flex items-center justify-between">
                <span className="text-slate-500">거리 할증</span>
                <span className="font-bold text-slate-800">
                  {estimating ? '계산 중…'
                    : estimate?.roundTripKm != null ? `${won(surcharge)} (왕복 약 ${estimate.roundTripKm}km)`
                    : form.address ? '0원'
                    : '주소 입력 후 계산'}
                </span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-slate-500">
                  주말·야간·공휴일
                  {offReason && <span className="text-amber-600 font-bold ml-1">({offReason})</span>}
                </span>
                <span className="font-bold text-slate-800">
                  {!date ? '날짜 선택 후 계산' : offFee ? won(offFee) : '0원'}
                </span>
              </div>
              <p className="text-[11px] text-slate-400 leading-relaxed pt-1">
                평가사가 차 있는 곳까지 실제로 이동합니다. 50km 이상 +20,000원 · 100km 이상 +40,000원
                (왕복 직선거리 기준). 토·일과 공휴일, {NIGHT_FROM_HOUR}시 이후 방문은 +{OFFHOUR_SURCHARGE.toLocaleString()}원이
                붙습니다(겹쳐도 한 번만). 부가세가 포함된 금액입니다.
              </p>
              {promoOn && (
                <p className="text-[11px] font-bold text-violet-600">
                  {PROMO_LABEL} 적용 중 — 검차비 {won((strikePrice ?? 0) - inspectionFee)} 할인
                </p>
              )}
            </div>
          )}

          {/* 조합임원 — 차급 무관 특가. 선착순 무료는 딜러 출장검차에만 있다. */}
          <label className="flex items-start gap-2.5 mb-3 rounded-xl border-2 border-amber-200 bg-amber-50 px-4 py-3 cursor-pointer">
            <input
              type="checkbox"
              checked={unionMember}
              onChange={e => setUnionMember(e.target.checked)}
              className="mt-0.5 w-4 h-4 accent-amber-600 shrink-0"
            />
            <span className="min-w-0">
              <span className="block text-sm font-black text-amber-900">조합임원입니다</span>
              <span className="block text-[11px] text-amber-700 mt-0.5 leading-relaxed">
                {promoOn
                  ? `지금은 ${PROMO_LABEL}로 모든 분이 같은 금액을 내십니다 — 조합임원 특가(${won(UNION_MEMBER_PRICE)})보다 쌀 때는 싼 쪽으로 받습니다.`
                  : `차급과 관계없이 ${won(UNION_MEMBER_PRICE)} 특가로 이용하실 수 있어요.`}
                <br />접수 후 조합임원 여부를 확인드립니다.
              </span>
            </span>
          </label>

          <div className="rounded-xl border border-violet-200 bg-violet-50/50 p-4">
            <p className="text-xs font-black text-violet-700 mb-1.5">입금 계좌 (계좌이체만 가능)</p>
            <p className="text-sm font-black text-slate-900">{BANK_INFO.bank} {BANK_INFO.number}</p>
            <p className="text-xs text-slate-500 mt-0.5">예금주 {BANK_INFO.holder}</p>
            <p className="text-[11px] text-slate-400 mt-2.5 leading-relaxed">
              카드·간편결제는 결제대행 전환 작업으로 잠시 중단되었습니다.
              접수 후 위 계좌로 입금해주시면, 확인 뒤 평가사가 배정됩니다.
            </p>
          </div>

          {/* 개인정보 동의 — 동의 전에는 신청 버튼을 못 누르게 막는다 */}
          <div className="mt-4 rounded-xl border border-slate-200 bg-white px-4 py-3.5">
            <div className="flex items-start gap-2.5">
              <input
                type="checkbox"
                id="privacy-agree"
                checked={privacyAgreed}
                onChange={e => setPrivacyAgreed(e.target.checked)}
                className="mt-0.5 w-4 h-4 accent-violet-600 cursor-pointer shrink-0"
              />
              <label htmlFor="privacy-agree" className="text-[11px] leading-relaxed text-slate-500 cursor-pointer select-none">
                <span className="font-black text-slate-900">[필수] </span>
                개인정보 수집 및 이용에 동의합니다. 접수하신 연락처·주소는 평가사 배정과 방문 일정 안내에만 사용됩니다.{' '}
                <button
                  type="button"
                  onClick={() => setShowPrivacyModal(true)}
                  className="font-bold underline underline-offset-2 text-slate-600 hover:text-slate-900"
                >
                  내용 보기
                </button>
              </label>
            </div>
          </div>

          <button
            type="button"
            onClick={() => submit()}
            disabled={submitting || amount == null || !privacyAgreed}
            className="w-full mt-3 bg-violet-600 hover:bg-violet-700 disabled:bg-slate-200 disabled:text-slate-400 text-white font-black py-4 rounded-xl text-sm transition-colors"
          >
            {submitting ? '접수 중…'
              : amount == null ? '차급을 선택해주세요'
              : !privacyAgreed ? '개인정보 수집 동의가 필요합니다'
              : `${typeInfo.label} 신청하기 (${amount === 0 ? '무료' : won(amount)})`}
          </button>
        </section>

        <p className="text-[11px] text-slate-400 leading-relaxed text-center">
          평가사 일정에 따라 희망 시간이 조정될 수 있습니다. 토·일과 공휴일, 18시 이후 방문은 +20,000원이 붙습니다.
        </p>
      </div>

      {showPrivacyModal && <PrivacyModal onClose={() => setShowPrivacyModal(false)} />}
    </main>
  );
}

function Field({
  label, required, hint, children,
}: { label: string; required?: boolean; hint?: string; children: React.ReactNode }) {
  return (
    <div>
      <label className="block text-xs font-black text-slate-500 mb-2">
        {label} {required && <span className="text-violet-500">*</span>}
        {hint && <span className="font-normal text-slate-300 ml-1">{hint}</span>}
      </label>
      {children}
    </div>
  );
}

export default function InspectionPage() {
  return (
    <Suspense fallback={<main className="min-h-screen bg-white" />}>
      <InspectionInner />
    </Suspense>
  );
}
