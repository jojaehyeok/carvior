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
  /** 배기량 범위 — 홍보물이 cc 로 나가서 화면에도 같이 적는다. */
  cc?: string;
}

// 차급 — 자기 차를 바로 찾을 수 있게 대표 차종을 같이 적는다.
// ⚠ 예시는 국산/수입이 달라야 한다. 수입차를 골랐는데 "모닝·스파크·레이"가 뜨면
// 고객은 이 표가 자기와 상관없는 것으로 보고 그 자리에서 나간다.
/*
  배기량 범위를 같이 적는다 — 홍보물 요금표가 cc 로 나가기 때문이다.
  배너에서 "1,600~1,999 → 99,000" 을 보고 들어온 분이 화면에서 "준·중형 99,000" 만
  보면 같은 칸인지 확신하지 못한다.

  ⚠ 기준은 배기량이 아니라 **차급**이다. 다운사이징 터보(쏘나타 1.6T·G80 2.5T)와
  전기차는 cc 로 재면 실제보다 작은 칸에 떨어진다. cc 는 길잡이로만 적고,
  어긋나면 차급을 따른다(아래 CC_NOTE 를 화면에 같이 띄운다).
*/
const CLASS_LABELS: { key: string; label: string; cc: string }[] = [
  { key: 'light',     label: '경형',     cc: '1,000cc 미만' },
  { key: 'small',     label: '소형',     cc: '1,000~1,599cc' },
  { key: 'mid',       label: '준·중형',  cc: '1,600~1,999cc' },
  { key: 'semilarge', label: '준대형',   cc: '2,000~2,999cc' },
  { key: 'large',     label: '대형',     cc: '3,000cc 이상' },
  { key: 'sports',    label: '스포츠카', cc: '배기량 무관' },
  { key: 'super',     label: '슈퍼카',   cc: '배기량 무관' },
];

/** 배기량과 차급이 어긋나는 경우 안내 — 신청 화면에 같이 띄운다. */
export const CC_NOTE =
  '배기량은 길잡이입니다. 터보·하이브리드·전기차처럼 배기량이 작아도 차 크기가 큰 경우에는 차급을 따릅니다.';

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

// ── 정상가 ─────────────────────────────────────────────────────────────
// 국산은 대형까지만 받는다(스포츠카·슈퍼카 구분이 없다).
//
// ⚠ 이 표는 프로모션 중에도 **그대로 둔다**. 한 번 내린 값을 정가로 덮어 버리면
// 프로모션이 끝났을 때 돌아갈 자리가 없다. 내려 받는 건 쉬워도 올리는 건 어렵다.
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

// ── 한시 프로모션가 ────────────────────────────────────────────────────
/*
  물량 확보 프로모션 (2026-12-29 ~ ).

  매칭률이 받쳐 주지 않아 **딜러·조합임원·일반 고객 세 경로를 같은 금액으로** 내린다.
  국산 77,000 / 수입 99,000 에서 차급이 오를 때마다 10,000 씩만 더한다
  (정상가는 대형에서 20,000 뛰는데, 프로모션에선 그 계단도 10,000 으로 눕힌다).

  ⚠ 끝내는 법: PROMO_UNTIL 을 지난 날짜로 바꾸거나 null 로 두면 전부 정상가로 돌아간다.
  금액을 지우지 말 것 — 다음에 또 쓴다.

  ⚠ 스포츠카·슈퍼카는 프로모션에서 뺐다. 300,000/500,000 을 받던 자리라 77,000 축에
  올리면 한 건 갈 때마다 손해가 난다. 프로모션표에 없는 차급은 정상가로 간다.
*/
export const PROMO_UNTIL: string | null = '2027-01-31';
export const PROMO_LABEL = '물량 확보 프로모션';

/*
  ⚠ 프로모션표는 **공급가**다. 부가세는 아래 priceFor() 가 10% 를 붙여 돌려준다.

  처음에 VAT 포함 금액(77,000 / 87,000 / 97,000 …)으로 적었다가 갈아엎었다.
  87,000 을 1.1 로 나누면 공급가가 79,090.9 원이라 세금계산서에 적을 숫자가 안 나온다.
  공급가를 10,000 씩 올리고 부가세를 정상으로 붙여야 양쪽이 다 떨어진다 —
  70,000 + 7,000 = 77,000, 80,000 + 8,000 = 88,000.
*/
const PROMO_SUPPLY: Record<CarOrigin, Record<string, number>> = {
  DOMESTIC: {
    light: 70_000,      // → 77,000
    small: 80_000,      // → 88,000
    mid: 90_000,        // → 99,000
    semilarge: 100_000, // → 110,000
    large: 110_000,     // → 121,000
  },
  IMPORTED: {
    light: 90_000,      // → 99,000
    small: 100_000,     // → 110,000
    mid: 110_000,       // → 121,000
    semilarge: 120_000, // → 132,000
    large: 130_000,     // → 143,000
  },
};

/** 부가세 — 공급가의 10%. 반올림을 한 곳에 몰아 둬야 화면마다 1원씩 어긋나지 않는다. */
export const vatOf = (supply: number) => Math.round(supply * 0.1);
export const withVat = (supply: number) => supply + vatOf(supply);

/** 프로모션 공급가(부가세 전). 없으면 null — 그 차급은 프로모션 대상이 아니다. */
export function promoSupplyFor(origin: CarOrigin, classKey: string): number | null {
  if (!promoActive()) return null;
  return PROMO_SUPPLY[origin]?.[classKey] ?? null;
}

/**
 * 프로모션이 아직 살아 있는지.
 *
 * 날짜 단위라 서버와 브라우저가 같은 답을 낸다(한국시간 그날 끝까지).
 */
export function promoActive(now: Date = new Date()): boolean {
  if (!PROMO_UNTIL) return false;
  return now.getTime() <= new Date(`${PROMO_UNTIL}T23:59:59+09:00`).getTime();
}

/** 정상가 — 프로모션 중 취소선으로 같이 보여 준다. */
export function listPriceFor(origin: CarOrigin, classKey: string): number | null {
  return PRICE[origin][classKey] ?? null;
}

/*
  안내 문구에 쓰는 최저가 — 표에서 끌어온다.

  홍보 페이지와 팝업에 99,000원이 박혀 있었는데 표가 바뀐 뒤에도 그대로 남아,
  고객이 "99,000원"을 보고 들어와 신청 화면에서 100,000원을 보는 상태였다.
  표를 고치면 안내도 같이 따라오게 여기서 계산한다 — 다시는 손으로 적지 말 것.
*/
export const LOWEST_PRICE = Math.min(
  ...Object.values(promoActive() ? PROMO_SUPPLY : PRICE).flatMap((tier) =>
    Object.values(tier).map((v) => (promoActive() ? withVat(v) : v)),
  ),
);

/**
 * 국산/수입 각각의 "~원부터" — 안내 문구용.
 *
 * 홈·가이드·FAQ 세 군데가 각자 숫자를 적고 있다가 표와 어긋났다. 여기서 끌어 쓴다.
 */
export function lowestFor(origin: CarOrigin): number {
  if (promoActive() && PROMO_SUPPLY[origin]) {
    return withVat(Math.min(...Object.values(PROMO_SUPPLY[origin])));
  }
  return Math.min(...Object.values(PRICE[origin]));
}

/** 수입 최고가 — "국산 N원 ~ 수입 M원" 안내에 쓴다(프로모션에서 빠진 슈퍼카 포함). */
export const HIGHEST_PRICE = Math.max(...Object.values(PRICE.IMPORTED));

/*
  조합임원 특가 — 차종·차급을 가리지 않는 정액이다.

  정상가의 최저가(국산 경차 100,000원)보다 낮게 잡은 값이라, 어떤 차를 가져와도
  이 값이 더 쌌다. 수입 대형(180,000원)이면 81,000원이 빠진다.

  ⚠ 프로모션 중에는 이 값이 더 이상 "특가"가 아니다 — 일반 프로모션가가 77,000 부터라
  조합임원만 99,000 을 내면 오히려 손해다. 그래서 unionPriceFor() 로 둘 중 싼 쪽을 준다.
*/
export const UNION_MEMBER_PRICE = 99_000;

/**
 * 조합임원이 실제로 내는 금액 — 특가와 그날의 일반가 중 **싼 쪽**.
 *
 * 세 경로를 같은 금액으로 맞추라는 결정(2026-12-29)에 따른 것이다. 조합임원 특가를
 * 그냥 두면 프로모션 기간에 조합임원이 일반 고객보다 비싸게 내는 역전이 생긴다.
 */
export function unionPriceFor(origin: CarOrigin, classKey: string): number {
  const normal = priceFor(origin, classKey);
  if (normal == null) return UNION_MEMBER_PRICE;
  return Math.min(UNION_MEMBER_PRICE, normal);
}

// ── 주말·야간·공휴일 할증 ──────────────────────────────────────────────
/*
  배정이 가장 안 되는 시간대에 붙이는 할증(2026-12-29 유저 지시).

  평일 낮에는 평가사가 움직이지만 토·일, 공휴일, 해 떨어진 뒤는 사람이 안 잡힌다.
  값을 그대로 두면 "배정 가능"을 약속해 놓고 못 보내는 건이 쌓인다 — 할증은
  고객에게 더 받으려는 게 아니라 그 시간에 나올 평가사를 만들기 위한 것이다.

  ⚠ VAT 포함 정액이다. 거리 할증(+20,000/+40,000)과 같은 자리에서 더하고,
  공급가에 섞지 않는다 — 안내문에 적힌 숫자가 그대로 청구되어야 한다.
*/
export const OFFHOUR_SURCHARGE = 20_000;

/** 이 시각부터 야간으로 본다(24시간제 '시'). */
export const NIGHT_FROM_HOUR = 18;

/*
  공휴일 — 양력으로 고정된 날만 적는다.

  ⚠ 설·추석·부처님오신날은 음력이라 해마다 양력 날짜가 바뀐다. 추측해서 적으면
  그날 할증이 안 붙거나 평일에 붙는다. **확정된 날짜를 받아서 여기 추가할 것.**
  비어 있는 동안 그 연휴는 '주말이면 주말 할증만' 붙는다.
*/
export const FIXED_HOLIDAYS_MMDD = [
  '01-01', // 신정
  '03-01', // 삼일절
  '05-05', // 어린이날
  '06-06', // 현충일
  '08-15', // 광복절
  '10-03', // 개천절
  '10-09', // 한글날
  '12-25', // 성탄절
];

/*
  음력 기준 공휴일과 대체공휴일 — 해마다 양력 날짜가 바뀌어서 연도별로 적는다.

  ⚠ 2028년이 되기 전에 다음 해를 추가할 것. 비어 있으면 그 연휴에 할증이 안 붙는다.
  ⚠ 토·일과 겹치는 날도 그냥 적어 둔다 — 어차피 주말로 한 번만 잡히고,
    빼 두면 나중에 달력을 다시 맞춰 봐야 한다.
*/
export const LUNAR_HOLIDAYS: string[] = [
  // 2027년 설 연휴 (설날 2/7, 2/9 대체공휴일)
  '2027-02-06',
  '2027-02-07',
  '2027-02-08',
  '2027-02-09',
  // 부처님오신날
  '2027-05-13',
  // 2027년 추석 연휴 (추석 9/15)
  '2027-09-14',
  '2027-09-15',
  '2027-09-16',
];

export type OffHourReason = '공휴일' | '주말' | '야간';

/**
 * 할증이 붙는 날·시간인지, 붙는다면 왜인지.
 *
 * @param date 'YYYY-MM-DD'
 * @param time 'HH:MM' (비어 있으면 시간은 보지 않는다)
 */
export function offHourReason(date: string, time?: string): OffHourReason | null {
  if (date) {
    const mmdd = date.slice(5);
    if (FIXED_HOLIDAYS_MMDD.includes(mmdd) || LUNAR_HOLIDAYS.includes(date)) return '공휴일';
    // 'YYYY-MM-DD'를 그대로 new Date 에 넣으면 UTC 로 읽혀 하루 밀린다.
    const [y, m, d] = date.split('-').map(Number);
    if (y && m && d) {
      const day = new Date(y, m - 1, d).getDay();
      if (day === 0 || day === 6) return '주말';
    }
  }
  if (time) {
    const hour = Number(time.slice(0, 2));
    if (Number.isFinite(hour) && hour >= NIGHT_FROM_HOUR) return '야간';
  }
  return null;
}

/** 주말·야간·공휴일 할증액. 겹쳐도 한 번만 받는다. */
export function offHourSurcharge(date: string, time?: string): number {
  return offHourReason(date, time) ? OFFHOUR_SURCHARGE : 0;
}

/*
  무료 검차 자리 — **상사별 1건, 전체 5개 상사**.

  '선착순 5분'에서 바뀌었다(2026-12-17 유저 결정). 사람 다섯으로 두면 한 상사가
  다섯 대를 넣고 끝날 수 있어서, 써 보신 상사가 하나뿐으로 남는다.

  '상사'는 **마이페이지에서 사무장이 승인한 소속**으로 가린다. 접수 폼에서 번호를
  받지 않는다 — 손으로 치면 아무 번호나 적고 상사별 1건을 우회할 수 있어서 검증이
  안 된다. 그래서 무료는 로그인하고 소속이 승인된 분만 받으신다.

  이 수를 넘으면 조합임원도 UNION_MEMBER_PRICE 를 낸다.
*/
export const UNION_FREE_LIMIT = 5;

/** 상사 하나가 쓸 수 있는 무료 건수. 서버의 UNION_FREE_PER_SHOP 과 같은 값이어야 한다. */
export const UNION_FREE_PER_SHOP = 1;

export function classesFor(origin: CarOrigin): CarClass[] {
  return CLASS_LABELS
    .filter(c => PRICE[origin][c.key] != null)
    .map(c => ({ ...c, hint: HINTS[origin][c.key] }));
}

/**
 * 실제로 받는 금액 — **부가세까지 포함된 입금액**이다.
 *
 * 프로모션 중이면 공급가에 10% 를 붙여 돌려준다(70,000 → 77,000).
 * 프로모션표에 없는 차급(스포츠카·슈퍼카)은 정상가 그대로다.
 */
export function priceFor(origin: CarOrigin, classKey: string): number | null {
  const supply = promoSupplyFor(origin, classKey);
  if (supply != null) return withVat(supply);
  return PRICE[origin][classKey] ?? null;
}

/** 프로모션으로 깎이는 차급인지 — 취소선을 그릴지 판단한다. */
export function isPromoPrice(origin: CarOrigin, classKey: string): boolean {
  return promoSupplyFor(origin, classKey) != null;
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
