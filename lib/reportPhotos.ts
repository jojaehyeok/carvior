// 리포트에 뜨는 사진 전부를 한 줄로 세운다.
//
// 갤러리를 **한 개만** 띄우기 위한 색인이다. 전에는 LightGallery 가 분류마다 하나씩,
// 한 리포트에 최대 13개 붙어 있었다(분류 8 + 서류 1 + 확인사항 4). 저마다 DOM 과
// 이벤트 리스너를 따로 달았고, 넘기기도 그 분류 안에서만 됐다.
//
// ⚠ 차례가 **화면에 그려지는 차례와 같아야 한다.** 갤러리에서 넘길 때 눈으로 본
//   차례대로 넘어가야 하기 때문이다: 서류 → 확인사항 → 분류별 사진.
//
// ⚠ 여기 계산이 한 칸이라도 틀리면 **누른 사진과 다른 사진이 열린다.** 그런 버그는
//   터지지 않고 조용히 틀리기만 해서 아무도 모른다 — 그래서 화면에서 떼어내
//   테스트가 닿는 자리에 두었다.

export interface FlatPhoto {
  url: string;
  label: string;
}

/** 갤러리 위쪽 분류 띠 한 칸 */
export interface PhotoGroup {
  /** doc:registration / check:leak / cat:exterior 같은 id */
  id: string;
  /** 사람이 읽는 분류 이름 */
  label: string;
  /** 이 분류 첫 장의 전체 번호 */
  start: number;
  /** 이 분류에 든 사진 수 */
  count: number;
}

export interface PhotoIndex {
  /** 갤러리에 넘길 사진 전체, 화면 차례대로 */
  flat: FlatPhoto[];
  /** 분류 id → 그 분류 첫 장의 전체 번호 */
  offset: Record<string, number>;
  /**
   * 갤러리 위쪽 분류 띠에 깔 목록 — **사진이 한 장이라도 있는 분류만**.
   *
   * offset 은 빈 분류에도 자리를 적어 두지만(번호가 밀리면 안 되니까), 띠에는
   * 빈 칸을 올리지 않는다. 눌러도 갈 데가 없는 칸은 고장 난 것처럼 보인다.
   */
  groups: PhotoGroup[];
}

/** 확인사항 사진의 분류 — 화면에 그려지는 차례와 같아야 한다. */
export const CHECK_PHOTO_KEYS = ['leak', 'options', 'warning'] as const;

type UrlMap = Record<string, string[] | undefined> | undefined;

/**
 * @param images         분류별 사진 묶음
 * @param checklistPhotos 확인사항 사진 묶음
 * @param docKeys        서류 사진 분류 — **화면에 실제로 보이는 것만** 넘겨야 한다.
 *                       숨긴 사진(공개 갤러리의 보험이력)이 색인에 남아 있으면 그 뒤
 *                       번호가 전부 한 칸씩 밀려 엉뚱한 사진이 열린다.
 * @param categoryKeys   사진 분류 차례
 * @param labelOf        분류 이름 — 갤러리 캡션에 쓴다
 */
export function buildPhotoIndex(
  images: UrlMap,
  checklistPhotos: UrlMap,
  docKeys: readonly string[],
  categoryKeys: readonly string[],
  labelOf: (key: string) => string,
): PhotoIndex {
  const flat: FlatPhoto[] = [];
  const offset: Record<string, number> = {};
  const groups: PhotoGroup[] = [];

  const push = (groupId: string, urls: string[] | undefined, label: string) => {
    // 빈 분류에도 자리를 적어 둔다. 안 적으면 그 분류를 가리키는 쪽이 undefined 를
    // 받아 0번(첫 사진)을 열게 된다 — 조용히 틀리는 쪽이라 더 나쁘다.
    const start = flat.length;
    offset[groupId] = start;
    for (const url of urls ?? []) {
      // 빈 주소는 자리만 차지하고 빈칸으로 뜬다. 세지 않는다.
      if (url) flat.push({ url, label });
    }
    const count = flat.length - start;
    if (count > 0) groups.push({ id: groupId, label, start, count });
  };

  for (const key of docKeys) push(`doc:${key}`, images?.[key], labelOf(key));
  for (const key of CHECK_PHOTO_KEYS) push(`check:${key}`, checklistPhotos?.[key], labelOf(key));
  for (const key of categoryKeys) push(`cat:${key}`, images?.[key], labelOf(key));

  return { flat, offset, groups };
}

/**
 * 지금 보는 사진이 어느 분류인지 — 분류 띠에서 켜 둘 칸을 고른다.
 *
 * groups 는 start 오름차순이다. 뒤에서부터 훑어 start <= index 인 첫 칸을 쓴다.
 * 못 찾으면(번호가 범위를 벗어나면) -1 — 그때는 아무 칸도 켜지 않는다.
 */
export function groupIndexOfPhoto(groups: readonly PhotoGroup[], index: number): number {
  if (index < 0) return -1;
  for (let i = groups.length - 1; i >= 0; i -= 1) {
    const g = groups[i];
    if (index >= g.start && index < g.start + g.count) return i;
  }
  return -1;
}
