/**
 * "현위치" 버튼용 — 브라우저 위치를 받아 도로명/지번 주소 문자열로 바꾼다.
 *
 * 차가 눈앞에 있는데 주소를 타이핑하게 만들면 거기서 이탈한다. 딜러는 상사 단지
 * 안에서, 고객은 차 옆에서 신청하는 경우가 대부분이라 현위치가 거의 정답이다.
 *
 * 주의:
 * - HTTPS(또는 localhost)에서만 동작한다. 그 외에는 브라우저가 거부한다.
 * - 사용자가 권한을 거부할 수 있다. 거부는 오류가 아니라 정상 흐름이라
 *   "주소 검색으로 넣어주세요"로 안내하고 끝낸다.
 * - GPS는 건물 안에서 수십~수백 m 틀릴 수 있다. 그래서 받은 주소를 그대로 확정하지
 *   않고 입력칸에 채워만 두고, 맞는지는 사람이 본다.
 */

// 카카오 로컬 REST 키 — 브라우저에서 쓰는 공개 키지만, 소스에 박아두면 키를 바꿀 때
// 코드를 고쳐 배포해야 한다. .env의 NEXT_PUBLIC_KAKAO_REST_KEY를 쓴다.
// (같은 키를 app/marketing/simple-request/[id]/page.tsx가 아직 inline으로 들고 있다 —
//  이 파일이 먼저 env로 옮긴 것이고, 그쪽도 같은 값으로 맞춰 옮기면 된다.)
const KAKAO_REST_KEY = process.env.NEXT_PUBLIC_KAKAO_REST_KEY ?? '';

export type CurrentLocationResult =
  | { ok: true; address: string }
  | { ok: false; reason: string };

export async function getCurrentAddress(): Promise<CurrentLocationResult> {
  if (!KAKAO_REST_KEY) {
    // 키가 없으면 좌표를 주소로 바꿀 수 없다 — 조용히 실패하면 버튼이 고장난 것처럼 보인다.
    return { ok: false, reason: '현위치 기능이 아직 설정되지 않았어요. 주소 검색으로 넣어주세요.' };
  }
  if (typeof window === 'undefined' || !navigator.geolocation) {
    return { ok: false, reason: '이 브라우저에서는 현위치를 쓸 수 없어요. 주소 검색으로 넣어주세요.' };
  }

  let coords: GeolocationCoordinates;
  try {
    coords = await new Promise<GeolocationCoordinates>((resolve, reject) => {
      navigator.geolocation.getCurrentPosition(
        pos => resolve(pos.coords),
        err => reject(err),
        // 10초를 넘기면 사용자는 고장으로 여긴다. 캐시된 위치(1분)도 받아들인다.
        { enableHighAccuracy: true, timeout: 10000, maximumAge: 60000 },
      );
    });
  } catch (e) {
    const err = e as GeolocationPositionError;
    if (err?.code === 1) {
      return { ok: false, reason: '위치 권한이 꺼져 있어요. 브라우저 주소창의 자물쇠에서 위치를 허용하거나, 주소 검색을 눌러주세요.' };
    }
    return { ok: false, reason: '위치를 가져오지 못했어요. 주소 검색으로 넣어주세요.' };
  }

  try {
    const res = await fetch(
      `https://dapi.kakao.com/v2/local/geo/coord2address.json?x=${coords.longitude}&y=${coords.latitude}`,
      { headers: { Authorization: `KakaoAK ${KAKAO_REST_KEY}` } },
    );
    if (!res.ok) throw new Error('coord2address 실패');
    const data = await res.json();
    const doc = data?.documents?.[0];
    // 도로명이 있으면 도로명, 없으면 지번(신축·공터는 도로명이 비어 있는 경우가 있다).
    const address: string | undefined = doc?.road_address?.address_name || doc?.address?.address_name;
    if (!address) {
      return { ok: false, reason: '현위치의 주소를 찾지 못했어요. 주소 검색으로 넣어주세요.' };
    }
    return { ok: true, address };
  } catch {
    return { ok: false, reason: '주소로 바꾸는 데 실패했어요. 주소 검색으로 넣어주세요.' };
  }
}
