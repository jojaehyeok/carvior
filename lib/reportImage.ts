// 리포트 사진 주소를 "화면에 그릴 크기"로 줄여서 돌려준다.
//
// ── 왜 필요한가 ───────────────────────────────────────────────────────────────
// 리포트는 지금까지 **원본을 그대로** 썸네일로 썼다. 4칸 그리드의 90px짜리 칸에
// 1600×1200 사진을 넣어도 브라우저는 원본을 통째로 디코딩해서 들고 있는다 —
// 파일이 300KB라도 메모리에 풀린 비트맵은 1600×1200×4 = **약 7.3MB**다.
// 파일 크기만 보면 멀쩡해 보여서 네트워크 탭으로는 안 잡힌다.
//
//   30장  ≈ 220MB
//   50장  ≈ 366MB
//   100장 ≈ 732MB
//
// 안드로이드 WebView는 이보다 훨씬 적은 양에서 죽는다. 갤러리를 누르면 같은 사진이
// 큰 화면용으로 한 벌 더 풀리면서 그 자리에서 넘어간다.
//
// ── 어떻게 줄이나 ─────────────────────────────────────────────────────────────
// Next 의 이미지 최적화 경로(`/_next/image`)를 쓴다. 서버를 고칠 필요가 없고,
// next.config.js 의 remotePatterns 에 S3 버킷이 이미 등록돼 있다.
//
// ⚠ `w` 는 아무 값이나 못 쓴다. Next 는 images.deviceSizes + images.imageSizes 에
//   있는 값만 받고, 나머지는 **400** 으로 떨군다(1280 이 그렇다 — 실제로 확인했다).
//   그래서 쓸 수 있는 값을 여기 박아 두고 가장 가까운 값으로 맞춘다.
const ALLOWED_WIDTHS = [16, 32, 48, 64, 96, 128, 256, 384, 640, 750, 828, 1080, 1200, 1920, 2048, 3840];

/** 목록·그리드 썸네일. 3배 밀도 휴대폰에서도 또렷하면서 메모리는 원본의 1/18이다. */
export const THUMB_W = 384;

/** 갤러리에서 크게 보는 한 장. 휴대폰 화면에서는 원본과 구별이 안 된다. */
export const SLIDE_W = 1080;

/**
 * 최적화를 걸 수 있는 호스트.
 *
 * next.config.js 의 remotePatterns 와 **같이 맞춰야 한다.** 여기 없는 호스트에
 * 최적화를 걸면 Next 가 `"url" parameter is not allowed` 로 400 을 주고, 사진이
 * 통째로 빈칸이 된다 — 줄이려다 안 보이게 만드는 쪽이 훨씬 나쁘다. 그래서 모르는
 * 호스트는 건드리지 않고 원본 주소를 그대로 돌려준다.
 */
const OPTIMIZABLE_HOSTS = ['carvior-bucket.s3.ap-northeast-2.amazonaws.com'];

function nearestWidth(w: number): number {
  return ALLOWED_WIDTHS.reduce((best, cur) => (Math.abs(cur - w) < Math.abs(best - w) ? cur : best), ALLOWED_WIDTHS[0]);
}

/**
 * 원본 주소를 `w` 픽셀짜리 최적화 주소로 바꾼다.
 *
 * 바꿀 수 없으면(빈 값·상대경로·data:·모르는 호스트) **원본을 그대로** 돌려준다.
 * 이 함수가 사진을 사라지게 만드는 일은 없어야 한다.
 */
export function sized(url: string | undefined | null, w: number, q = 70): string {
  const raw = (url ?? '').trim();
  if (!raw) return '';
  // 상대경로·data: 는 이미 우리 것이거나 이미 작다. 건드릴 이유가 없다.
  if (!/^https?:\/\//i.test(raw)) return raw;

  let host: string;
  try {
    host = new URL(raw).hostname;
  } catch {
    return raw;
  }
  if (!OPTIMIZABLE_HOSTS.includes(host)) return raw;

  return `/_next/image?url=${encodeURIComponent(raw)}&w=${nearestWidth(w)}&q=${q}`;
}

/** 최적화를 거친 주소인가 — 재시도할 때 캐시 우회를 붙여도 되는지 가린다. */
export function isProxied(url: string): boolean {
  return url.startsWith('/_next/image?');
}

/**
 * 다시 받아 보게 주소를 살짝 바꾼다.
 *
 * 우리 최적화 주소에만 붙인다. S3 서명 주소에 멋대로 파라미터를 붙이면 서명이
 * 깨져서, 재시도가 오히려 확실한 실패가 된다.
 */
export function bust(url: string, attempt: number): string {
  if (attempt <= 0 || !isProxied(url)) return url;
  return `${url}&_r=${attempt}`;
}
