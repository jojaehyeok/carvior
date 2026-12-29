import Link from 'next/link';
import {
  NIGHT_FROM_HOUR, OFFHOUR_SURCHARGE, PROMO_LABEL, PROMO_UNTIL, UNION_MEMBER_PRICE, lowestFor, promoActive,
} from '@/lib/inspectionPricing';

// 공지사항 — 지금은 법인전환 안내 한 건뿐이지만, 앞으로 늘어날 걸 보고 목록 구조로 둔다.
// 새 공지는 아래 NOTICES 맨 앞에 추가하면 된다(본문은 JSX라 표·링크도 그대로 쓸 수 있음).
export const metadata = {
  title: '공지사항 | 카비어',
  description: '카비어 공지사항 — 법인전환 안내 등 서비스 운영 소식을 전해드립니다.',
};

const CORP_INFO = [
  { label: '법인명', value: '카비어 주식회사' },
  { label: '영문명', value: 'CarVior Corp.' },
  { label: '사업자등록번호', value: '889-81-03879' },
  { label: '대표자', value: '조재혁, 유진욱' },
  { label: '통신판매업 신고번호', value: '제 2026-경기안산-0474' },
  { label: '주소', value: '경기도 안산시 단원구 원포공원1로 59, A동 5층 2호 (초지동, 신명트윈타워)' },
];

export default function NoticePage() {
  return (
    <main className="min-h-screen bg-gray-50 py-16 px-6">
      <div className="max-w-3xl mx-auto">
        <p className="text-sm font-bold text-blue-600 mb-2">NOTICE</p>
        <h1 className="text-3xl font-black text-gray-900 mb-10">공지사항</h1>

        {/*
          물량 확보 프로모션 (2026-12-29).

          ⚠ 금액을 손으로 적지 않는다 — lib/inspectionPricing 에서 끌어온다.
             전에 공지에 박아 둔 숫자가 표와 어긋난 채로 한참 남아 있었다.
          ⚠ 종료일도 상수(PROMO_UNTIL)에서 가져온다. 날짜를 손으로 적으면
             프로모션이 끝난 뒤에도 공지가 그대로 살아 있게 된다.
        */}
        {promoActive() && (
          <article className="bg-white rounded-2xl border-2 border-violet-200 shadow-sm overflow-hidden mb-8">
            <header className="px-7 py-6 border-b border-violet-100 bg-violet-50/60">
              <div className="flex items-center gap-2 mb-3">
                <span className="text-[11px] font-black text-violet-800 bg-white border border-violet-200 px-2.5 py-1 rounded-full">
                  한시 적용가
                </span>
                <time className="text-xs text-gray-400" dateTime="2026-12-29">2026. 12. 29.</time>
              </div>
              <h2 className="text-2xl font-black text-gray-900">
                검차비 <span className="text-violet-600">{PROMO_LABEL}</span>
              </h2>
            </header>

            <div className="px-7 py-6 space-y-4 text-sm text-gray-600 leading-relaxed">
              <p>
                <strong className="font-bold text-gray-900">{PROMO_UNTIL}까지</strong> 검차비를 내려 받습니다.
                딜러 · 조합임원 · 일반 고객 <strong className="font-bold text-gray-900">모두 같은 금액</strong>입니다.
              </p>

              <div className="rounded-xl border border-gray-200 overflow-hidden">
                <div className="px-4 py-3 border-b border-gray-100 flex items-center justify-between">
                  <span className="font-bold text-gray-700">국산차</span>
                  <span className="font-black text-violet-600">
                    {lowestFor('DOMESTIC').toLocaleString()}원부터
                  </span>
                </div>
                <div className="px-4 py-3 flex items-center justify-between">
                  <span className="font-bold text-gray-700">수입차</span>
                  <span className="font-black text-violet-600">
                    {lowestFor('IMPORTED').toLocaleString()}원부터
                  </span>
                </div>
              </div>

              <p className="text-xs text-gray-400">
                차급이 한 단계 오를 때마다 10,000원씩 더해집니다. 스포츠카·슈퍼카는 점검 범위가 달라
                프로모션에서 제외되며 기존 요금으로 안내드립니다.
              </p>

              {/* 할증을 공지에 같이 적는다. 신청 화면에서만 알려 주면 "공지엔 77,000원이라더니"가 된다. */}
              <p className="text-xs text-gray-400">
                <strong className="font-bold text-gray-500">거리·시간 할증은 그대로 붙습니다</strong> —
                평가사 기준 왕복 직선거리 50km 이상 +20,000원 / 100km 이상 +40,000원,
                토·일과 공휴일 및 {NIGHT_FROM_HOUR}시 이후 방문 +{OFFHOUR_SURCHARGE.toLocaleString()}원(겹쳐도 한 번).
                평가사가 그 거리를 실제로 이동하고 그 시간에 실제로 나가기 때문입니다.
              </p>
            </div>
          </article>
        )}

        {/*
          조합임원 검차 혜택 (2026-12-16).

          ⚠ 남은 자리 수는 여기 적지 않는다. 공지는 손으로 쓰는 글이라 자리가 차도
             숫자가 안 바뀐다 — "3자리 남음"이 영영 남아 거짓말이 된다. 남은 자리는
             신청 화면이 서버에서 세어 보여준다.
          ⚠ 금액은 조합임원 특가 하나만 적는다. 일반 요금은 차급별이라 여기 적으면
             표가 바뀔 때 같이 안 고쳐진다(그래서 99,000/132,000이 한참 틀려 있었다).
        */}
        <article className="bg-white rounded-2xl border border-amber-200 shadow-sm overflow-hidden mb-8">
          <header className="px-7 py-6 border-b border-amber-100 bg-amber-50/50">
            <div className="flex items-center gap-2 mb-3">
              <span className="text-[11px] font-black text-amber-800 bg-white border border-amber-200 px-2.5 py-1 rounded-full">
                혜택
              </span>
              <time className="text-xs text-gray-400" dateTime="2026-12-17">2026. 12. 17.</time>
            </div>
            <h2 className="text-2xl font-black text-gray-900">
              조합임원 검차 <span className="text-amber-600">상사별 1건 무료</span>
            </h2>
          </header>
          {/*
            2026-12-17 — "선착순 5분"에서 "상사별 1건(선착순 5개 상사)"으로 바꿨다.

            사람 다섯으로 두면 한 상사가 다섯 대를 넣고 끝날 수 있어서, 써 보신 상사가
            하나뿐으로 남는다. 바꾼 시점에 무료로 나간 건이 0건이라 이미 받은 약속을
            깨지는 않는다. 상사는 마이페이지에서 사무장이 승인한 소속으로 가린다 —
            접수 폼에서 번호를 받으면 아무 번호나 적고 그만이라 검증이 안 된다.
          */}
          <div className="px-7 py-6 space-y-4 text-sm text-gray-600 leading-relaxed">
            <p>
              조합임원께 카비어 출장검차를 <strong className="font-bold text-gray-900">상사당 1건 무료</strong>로
              제공해 드립니다 (선착순 5개 상사). 자리가 마감된 뒤에도 조합임원께는
              <strong className="font-bold text-amber-600"> 차급과 관계없이 {UNION_MEMBER_PRICE.toLocaleString()}원</strong>의 특가로 이용하실 수 있습니다.{promoActive() && " 다만 지금은 물량 확보 프로모션이 더 싸서, 조합임원께도 둘 중 싼 쪽으로 받습니다."}
            </p>
            <div className="rounded-xl border border-gray-200 overflow-hidden">
              <div className="px-4 py-3 border-b border-gray-100 flex items-center justify-between">
                <span className="font-bold text-gray-700">상사별 1건 (선착순 5개 상사)</span>
                <span className="font-black text-amber-600">무료</span>
              </div>
              <div className="px-4 py-3 flex items-center justify-between">
                <span className="font-bold text-gray-700">이후 조합임원</span>
                <span className="font-black text-gray-900">{UNION_MEMBER_PRICE.toLocaleString()}원 (차급 무관)</span>
              </div>
            </div>
            <p className="text-xs text-gray-400">
              일반 요금은 차급에 따라 달라집니다. 신청 화면에서 차량을 고르시면 금액이 바로 표시됩니다.
            </p>
            {/* 할증은 공지에도 적어 둔다. 신청 화면에서만 알려 주면 "공지엔 99,000원이라더니"가 된다. */}
            <p className="text-xs text-gray-400">
              검차비는 차급과 관계없이 같지만,{" "}
              <strong className="font-bold text-gray-500">거리·시간 할증은 그대로 붙습니다</strong>
              {" "}(평가사 기준 왕복 직선거리 50km 이상 +20,000원 / 100km 이상 +40,000원,
              토·일과 공휴일 및 {NIGHT_FROM_HOUR}시 이후 방문 +{OFFHOUR_SURCHARGE.toLocaleString()}원).
              무료 건에는 할증도 받지 않습니다.
            </p>
            <p>
              무료 검차는 <strong className="font-bold text-gray-900">소속 상사가 승인된 계정</strong>만 받으실 수 있습니다.
              마이페이지 계정 설정에서 사업자등록번호로 소속을 신청하시면, 그 상사 사무장님이 승인해 주십니다 —
              상사당 1건이라 어느 상사인지 확인이 필요합니다. 신청하실 때
              <strong className="font-bold text-gray-900"> &quot;조합임원입니다&quot;</strong>에 체크해 주세요.
              남은 자리는 신청 화면에서 실시간으로 확인하실 수 있고, 접수 후 조합임원 여부를 확인드립니다.
            </p>
            {/*
              조합임원은 /dealer-inspection 으로 보낸다.

              조합은 전부 딜러다. /inspection 은 구매동행 — 리포트가 차주에게 가고
              차급별로 금액이 갈리는 상품이라, 매물 보러 보내는 딜러에게는 맞지 않는다.
              딜러 전용 출장검차는 리포트가 딜러에게 온다.
            */}
            <a
              href="/dealer-inspection"
              className="inline-block bg-amber-500 hover:bg-amber-400 text-white font-black px-6 py-3 rounded-xl text-sm transition-colors"
            >
              검차 신청하기 →
            </a>
            <p className="text-xs text-gray-400">
              구매하실 차를 같이 보러 가는 <a href="/inspection" className="font-bold text-gray-500 underline">구매동행</a>을
              찾으셨다면 이쪽입니다.
            </p>
          </div>
        </article>

        {/*
          도메인 이전 안내 — 2026-12-28 고쳐 씀.

          12/04 판에는 "두 주소 모두 정상 접속됩니다 / 지금 하실 일은 없습니다" 라고
          적혀 있었다. 그때는 맞는 말이었다. 그런데 carvior.store 를 **연장하지 않기로**
          해서 2026-12-29 에 만료된다. 만료되면 그 주소는 리다이렉트도 못 한다 —
          도메인 자체가 우리 손을 떠나기 때문이다.

          ⚠ 그래서 "기존 주소도 열린다" 는 문장을 전부 걷어냈다. 그대로 두면 공지가
            고객에게 거짓말을 한다. 지금은 **날짜를 못 박고, 하셔야 할 일을 적는다.**

          ⚠ 이미 카톡으로 나간 리포트 링크는 carvior.store/report/… 다. 경로는 그대로라
            주소만 .kr 로 바꾸면 열린다 — 그 방법을 공지에 적어 둔다.
        */}
        <article className="bg-white rounded-2xl border border-blue-200 shadow-sm overflow-hidden mb-8">
          <header className="px-7 py-6 border-b border-blue-100 bg-blue-50/40">
            <div className="flex items-center gap-2 mb-3">
              <span className="text-[11px] font-black text-blue-700 bg-white border border-blue-200 px-2.5 py-1 rounded-full">
                중요
              </span>
              <time className="text-xs text-gray-400" dateTime="2026-12-28">2026. 12. 28.</time>
            </div>
            <h2 className="text-2xl font-black text-gray-900">
              12월 29일부터 홈페이지 주소가 <span className="text-blue-600">carvior.kr</span> 하나로 바뀝니다
            </h2>
          </header>

          <div className="px-7 py-7">
            <p className="text-[15px] leading-relaxed text-gray-700 mb-7">
              카비어를 이용해 주시는 고객·딜러 여러분께 감사드립니다.<br />
              <strong className="font-bold">2026년 12월 29일</strong>부터 기존 주소{' '}
              <strong className="font-bold">carvior.store</strong> 는 더 이상 접속되지 않습니다.
              앞으로는 <strong className="font-bold text-blue-600">carvior.kr</strong> 로 들어와 주세요.
            </p>

            <div className="rounded-xl border border-gray-200 overflow-hidden mb-7">
              <div className="grid grid-cols-[110px_1fr] text-sm">
                <div className="bg-gray-50 px-4 py-3 font-bold text-gray-500 border-b border-gray-100">새 주소</div>
                <div className="px-4 py-3 border-b border-gray-100 font-bold text-blue-600">https://carvior.kr</div>
                <div className="bg-gray-50 px-4 py-3 font-bold text-gray-500 border-b border-gray-100">기존 주소</div>
                <div className="px-4 py-3 border-b border-gray-100 text-gray-700">
                  https://carvior.store — <strong className="font-bold text-red-600">12월 29일 종료</strong>
                </div>
                <div className="bg-gray-50 px-4 py-3 font-bold text-gray-500">바뀌는 것</div>
                <div className="px-4 py-3 text-gray-700">주소만 바뀝니다. 예약·리포트·계정은 그대로입니다</div>
              </div>
            </div>

            <div className="space-y-3 text-[15px] leading-relaxed text-gray-700 mb-7">
              <p>
                <strong className="font-bold">즐겨찾기를 새 주소로 바꿔 주세요.</strong> 기존 주소로
                저장해 두신 즐겨찾기는 29일부터 열리지 않습니다.
              </p>
              <p>
                <strong className="font-bold">이미 받으신 진단 리포트 링크는 주소만 바꾸면 그대로 열립니다.</strong><br />
                받으신 링크에서 <span className="font-mono text-[13px] bg-gray-100 px-1.5 py-0.5 rounded">carvior.store</span>{' '}
                부분만 <span className="font-mono text-[13px] bg-blue-50 text-blue-700 px-1.5 py-0.5 rounded">carvior.kr</span>{' '}
                로 고쳐서 들어오시면 됩니다. 뒤쪽은 그대로 두세요. 리포트가 사라지거나 바뀌는 것은 없습니다.
              </p>
              <p>
                <strong className="font-bold">진단 예약·리포트·계정은 전부 그대로입니다.</strong> 이전으로
                사라지거나 다시 가입해야 하는 것은 없습니다.
              </p>
              <p>
                <strong className="font-bold">카비어 앱을 쓰시는 평가사·딜러분은 앱을 꼭 업데이트해 주세요.</strong>{' '}
                예전 버전은 29일부터 접속이 되지 않습니다. 업데이트가 어려우시면 아래로 연락 주세요.
              </p>
              <p className="text-sm text-gray-500">
                ※ 카비어는 어떤 경우에도 문자·메신저로 <strong className="font-bold">계좌번호 변경이나 송금을
                요구하지 않습니다.</strong> 주소 이전을 빙자한 사칭 연락에 주의해 주세요.
                입금 계좌는 홈페이지에 표시된 <strong className="font-bold">농축협 351-1415-1061-83 (카비어 주식회사)</strong> 한 곳뿐입니다.
              </p>
              <p className="text-sm text-gray-500">
                문의: 카비어 운영 ☎ 010-2285-6017
              </p>
            </div>

            <p className="text-right text-sm font-black text-gray-900">카비어 주식회사</p>
          </div>
        </article>

        <article className="bg-white rounded-2xl border border-gray-200 shadow-sm overflow-hidden">
          <header className="px-7 py-6 border-b border-gray-100">
            <div className="flex items-center gap-2 mb-3">
              <span className="text-[11px] font-black text-blue-700 bg-blue-50 border border-blue-100 px-2.5 py-1 rounded-full">
                안내
              </span>
              <time className="text-xs text-gray-400" dateTime="2026-10-28">2026. 10. 28.</time>
            </div>
            <h2 className="text-2xl font-black text-gray-900">카비어 법인전환 안내</h2>
          </header>

          <div className="px-7 py-7">
            <p className="text-[15px] leading-relaxed text-gray-700 mb-7">
              카비어를 이용해 주시는 고객 여러분께 감사드립니다.<br />
              카비어가 법인으로 전환되어 아래와 같이 사업자 정보를 안내드립니다.
            </p>

            <dl className="bg-blue-50/60 border border-blue-100 rounded-xl divide-y divide-blue-100 mb-7">
              {CORP_INFO.map((row) => (
                <div key={row.label} className="flex flex-col sm:flex-row gap-1 sm:gap-4 px-5 py-3.5">
                  <dt className="text-sm font-bold text-blue-700 sm:w-44 shrink-0">{row.label}</dt>
                  <dd className="text-sm font-semibold text-gray-900">{row.value}</dd>
                </div>
              ))}
            </dl>

            <div className="space-y-2 text-[15px] leading-relaxed text-gray-700 mb-7">
              <p>
                서비스 이용 방법은 전과 동일하며, <strong className="font-bold">기존에 접수하신 진단 예약과 계약은
                그대로 유지</strong>됩니다. 이미 발급해 드린 진단 리포트와 결제 내역도 변경 없이 조회하실 수 있습니다.
              </p>
              <p>
                법인전환일 이후 발행되는 세금계산서와 현금영수증은 새 사업자등록번호
                <strong className="font-bold"> 889-81-03879</strong> 로 발행됩니다.
              </p>
              <p>앞으로도 더 나은 서비스로 보답하겠습니다. 변함없는 관심과 성원 부탁드립니다.</p>
            </div>

            <p className="text-right text-sm font-black text-gray-900">카비어 주식회사</p>
          </div>
        </article>

        <div className="mt-10 text-center">
          <Link href="/" className="text-sm font-bold text-gray-500 hover:text-blue-600 hover:underline">
            ← 홈으로 돌아가기
          </Link>
        </div>
      </div>
    </main>
  );
}
