// 검차 금액 — 차급별 변동가격.
//
// 예전처럼 "국산 10만 / 수입 13만" 정찰이 아니다. 차가 커질수록 볼 게 많아져서
// 차급으로 나눈다. 거리 할증은 쓰지 않는다 — 금액이 이미 차급으로 갈리는데
// 할증까지 붙이면 신청 화면에서 최종 금액이 언제 확정되는지 알 수 없게 된다.
//
// ⚠ 여기 금액은 VAT 포함 입금액이다(계좌이체로 이 금액을 그대로 받는다).
// 바꾸면 신청 화면·안내 문구가 전부 같이 움직이므로 여기서만 고친다.

export type CarOrigin = 'DOMESTIC' | 'IMPORTED';

export interface CarClass {
  key: string;
  label: string;
  hint?: string;
}

// 차급 — 자기 차를 바로 찾을 수 있게 대표 차종을 같이 적는다.
// ⚠ 예시는 국산/수입이 달라야 한다. 수입차를 골랐는데 "모닝·스파크·레이"가 뜨면
// 고객은 이 표가 자기와 상관없는 것으로 보고 그 자리에서 나간다.
const CLASS_LABELS: { key: string; label: string }[] = [
  { key: 'light',     label: '경형' },
  { key: 'small',     label: '소형' },
  { key: 'mid',       label: '준·중형' },
  { key: 'semilarge', label: '준대형' },
  { key: 'large',     label: '대형' },
  { key: 'sports',    label: '스포츠카' },
  { key: 'super',     label: '슈퍼카' },
];

// ⚠ 전기차는 별도 차급으로 빼지 않는다. 전기/내연은 "크기" 축과 직교해서
// 한 칸으로 묶으면 모델 3(준·중형)와 모델 S(대형)가 같은 금액이 되어 버린다.
// 앞으로 전기차 비중이 커질수록 그 한 칸이 표 전체를 망가뜨린다.
// 그래서 크기 차급은 그대로 두고, 각 차급의 예시에 전기차를 같이 적는다.
const HINTS: Record<CarOrigin, Record<string, string>> = {
  DOMESTIC: {
    light: '모닝 · 레이 · 캐스퍼 · 캐스퍼 일렉트릭',
    small: '아반떼 · 베뉴 · 셀토스 · 코나 일렉트릭',
    mid: '쏘나타 · K5 · 투싼 · 아이오닉 5 · EV6',
    semilarge: '그랜저 · K8 · 쏘렌토 · 아이오닉 6',
    large: 'G80 · 카니발 · 팰리세이드 · EV9',
  },
  IMPORTED: {
    light: '미니 쿠퍼 · 피아트 500',
    small: 'BMW 1·2시리즈 · 벤츠 A클래스 · 아우디 A3',
    mid: 'BMW 3·4시리즈 · 벤츠 C클래스 · 테슬라 모델 3·Y · 폴스타 2',
    semilarge: 'BMW 5·6시리즈 · 벤츠 E클래스 · EQE',
    large: 'BMW 7시리즈 · 벤츠 S클래스 · EQS · 테슬라 모델 S·X',
    sports: '포르쉐 911 · 타이칸 · BMW Z4 · AMG GT',
    super: '페라리 · 람보르기니 · 맥라렌',
  },
};

// 전기차 추가금 — 지금은 0원이다.
// 배터리 수명(SOH) 수치 진단을 아직 제공하지 않아서 전기차라고 더 받을 근거가 없다.
// "그럼 뭐가 더 되는데요?"에 답이 없는 추가금은 그 자리에서 신뢰를 깎는다.
// SOH 진단이 가능해지면 이 숫자만 올리면 된다 — 신청 화면의 금액·입금 안내가
// 전부 여기서 계산되므로 다른 곳은 손댈 필요가 없다.
// (올릴 때 /inspection의 전기차 체크박스 설명 문구도 같이 고쳐야 한다.)
export const EV_SURCHARGE = 0;

export const CAR_CLASSES: CarClass[] = CLASS_LABELS;

// 국산은 대형까지만 받는다(스포츠카·슈퍼카 구분이 없다).
const PRICE: Record<CarOrigin, Record<string, number>> = {
  DOMESTIC: {
    light: 100_000,
    small: 110_000,
    mid: 120_000,
    semilarge: 130_000,
    large: 150_000,
  },
  IMPORTED: {
    light: 120_000,
    small: 130_000,
    mid: 140_000,
    semilarge: 160_000,
    large: 180_000,
    sports: 300_000,
    super: 500_000,
  },
};

/*
  안내 문구에 쓰는 최저가 — 표에서 끌어온다.

  홍보 페이지와 팝업에 99,000원이 박혀 있었는데 표가 바뀐 뒤에도 그대로 남아,
  고객이 "99,000원"을 보고 들어와 신청 화면에서 100,000원을 보는 상태였다.
  표를 고치면 안내도 같이 따라오게 여기서 계산한다 — 다시는 손으로 적지 말 것.
*/
export const LOWEST_PRICE = Math.min(
  ...Object.values(PRICE).flatMap((tier) => Object.values(tier)),
);

/*
  조합임원 특가 — 차종·차급을 가리지 않는 정액이다.

  일반 표의 최저가(국산 경차 100,000원)보다도 낮게 잡은 값이라, 어떤 차를 가져와도
  이 값이 더 싸다. 수입 대형(180,000원)이면 81,000원이 빠진다.
*/
export const UNION_MEMBER_PRICE = 99_000;

/*
  무료 검차 자리 — **상사별 1건, 전체 5개 상사**.

  '선착순 5분'에서 바뀌었다(2026-12-17 유저 결정). 사람 다섯으로 두면 한 상사가
  다섯 대를 넣고 끝날 수 있어서, 써 보신 상사가 하나뿐으로 남는다. 한 상사당 한 대로
  끊어야 다섯 상사가 한 번씩 써 본다.

  '상사'는 **사업자등록번호**로 가린다. 상호는 손으로 치는 값이라 "애니원모터스"와
  "애니원 모터스"가 다른 상사가 되어 1건 제한이 그냥 뚫린다.

  이 수를 넘으면 조합임원도 UNION_MEMBER_PRICE 를 낸다.
*/
export const UNION_FREE_LIMIT = 5;

/** 상사 하나가 쓸 수 있는 무료 건수. 서버의 UNION_FREE_PER_SHOP 과 같은 값이어야 한다. */
export const UNION_FREE_PER_SHOP = 1;

/** 사업자등록번호에서 숫자만 — 서버가 세는 모양과 같아야 한다. */
export function bizDigits(value: string): string {
  return value.replace(/[^0-9]/g, '');
}

/** 123-45-67890 모양으로 보기 좋게. 치는 동안에도 어색하지 않게 뒤를 자르지 않는다. */
export function formatBizNumber(value: string): string {
  const d = bizDigits(value).slice(0, 10);
  if (d.length <= 3) return d;
  if (d.length <= 5) return `${d.slice(0, 3)}-${d.slice(3)}`;
  return `${d.slice(0, 3)}-${d.slice(3, 5)}-${d.slice(5)}`;
}

export function classesFor(origin: CarOrigin): CarClass[] {
  return CLASS_LABELS
    .filter(c => PRICE[origin][c.key] != null)
    .map(c => ({ ...c, hint: HINTS[origin][c.key] }));
}

export function priceFor(origin: CarOrigin, classKey: string): number | null {
  return PRICE[origin][classKey] ?? null;
}

// 검차 종류 — 서버의 requestType과 같은 값이라 바꾸면 안 된다.
// 리포트를 누가 받는지가 이 값으로 갈린다(bookings.requestType 주석 참고).
export const INSPECTION_TYPES = [
  {
    key: 'REMOTE_INSPECTION',
    label: '비대면 검차',
    tagline: '못 가시는 차, 평가사가 대신 봅니다',
    desc: '고객님은 안 가셔도 됩니다. 평가사가 차 있는 곳으로 가서 확인하고 리포트를 보내드립니다.',
    points: ['타지역 매물·시간이 없을 때', '현장 사진 30장 이상 + 진단 리포트', '리포트는 신청하신 분께'],
  },
  {
    key: 'PURCHASE_ESCORT',
    label: '동행 검차',
    tagline: '같이 가서 옆에서 봐드립니다',
    desc: '계약 자리에 평가사가 같이 갑니다. 차를 보면서 바로 설명을 듣고 판단하실 수 있습니다.',
    points: ['계약 직전·흥정이 필요할 때', '현장에서 바로 설명', '리포트는 신청하신 분께'],
  },
] as const;

export type InspectionType = (typeof INSPECTION_TYPES)[number]['key'];
