/**
 * 판매 유형 — 스마트옥션의 가장 큰 갈래.
 *
 * 같은 차라도 내수로 파느냐 수출로 보내느냐 폐차로 넘기느냐에 따라 값을 부르는
 * 사람이 다르다. 내수 딜러에게 폐차 직전 차를 보여 주면 판 전체가 지저분해 보이고,
 * 수출 매입딜러는 연식 오래된 차를 찾으러 왔는데 깨끗한 내수 매물만 보인다.
 *
 * 예전 매물에는 이 값이 없다. 없으면 내수로 본다.
 */

export type SaleType = 'domestic' | 'export' | 'scrap';

export const SALE_TYPES: { key: SaleType; label: string; who: string }[] = [
  { key: 'domestic', label: '내수 판매', who: '국내 매매상사·딜러' },
  { key: 'export', label: '수출', who: '수출상사·수출 매입딜러' },
  { key: 'scrap', label: '폐차', who: '폐차장·부품 업체' },
];

export const saleTypeOf = (v?: string | null): SaleType =>
  v === 'export' || v === 'scrap' ? v : 'domestic';

export const saleTypeLabel = (v?: string | null): string =>
  SALE_TYPES.find(t => t.key === saleTypeOf(v))!.label;
