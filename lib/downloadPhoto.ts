/*
  갤러리 "내려받기" 를 눌렀을 때 사진이 **파일로 바로 저장되게** 한다.

  ── 왜 가로채나 ───────────────────────────────────────────────────────────────

  lightGallery 의 내려받기 단추는 <a download href="…"> 다. 그런데 `download`
  속성은 **같은 사이트 주소에만 먹는다.** 우리 사진은 S3(다른 사이트)에 있어서
  브라우저가 그 속성을 무시하고 그냥 사진을 새 탭에 띄운다 — 받으려면 거기서
  오른쪽 눌러 다시 저장해야 했다.

  그래서 주소를 fetch 로 받아 blob 으로 만든 뒤, 우리 사이트가 만든 주소
  (blob:…)로 바꿔 저장한다. 같은 사이트 주소라 `download` 가 먹고, 파일 이름도
  우리가 정할 수 있다.

  ── 지키는 것 ────────────────────────────────────────────────────────────────

  · 가로채기는 document 에 건 click 리스너 하나다. MutationObserver 를 쓰지 않는다.
  · 받다가 실패하면(네트워크·CORS) 원래 하던 대로 새 탭에 띄운다 — 아무 일도
    안 일어나는 것보다는 낫다.
*/

/** 파일 이름에 쓸 수 없는 글자를 밑줄로 바꾼다. */
export function safeFileName(name: string): string {
  return (name || 'photo')
    .replace(/[\\/:*?"<>|]/g, '_')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 80);
}

/**
 * 사진 주소에서 확장자를 집어낸다.
 *
 * S3 주소에는 `?X-Amz-...` 같은 꼬리가 붙기도 한다 — 물음표 앞만 본다.
 * 모르는 꼴이면 jpg 로 둔다(우리 사진은 거의 전부 jpg 다).
 */
export function extensionOf(url: string): string {
  const path = (url || '').split('?')[0].split('#')[0];
  const dot = path.lastIndexOf('.');
  if (dot < 0) return 'jpg';
  const ext = path.slice(dot + 1).toLowerCase();
  return /^[a-z0-9]{2,5}$/.test(ext) ? ext : 'jpg';
}

/**
 * 받다가 틀어졌을 때 화면에 한 줄 띄운다.
 *
 * 전에는 실패하면 조용히 새 탭만 띄웠다 — 사용자 눈에는 "다운로드가 안 되고
 * 화면만 켜진다" 로 보이고, 왜 그런지는 아무 데도 안 남는다. 개발자 도구를
 * 열지 않아도 까닭이 보이게 한다.
 */
function toast(message: string): void {
  if (typeof document === 'undefined') return;
  const el = document.createElement('div');
  el.className = 'rz-toast';
  el.setAttribute('role', 'status');
  el.textContent = message;
  document.body.appendChild(el);
  setTimeout(() => el.remove(), 6000);
}

/*
  ⚠ 캐시를 건너뛰고 새로 받는다 — 이게 없으면 CORS 로 막힌다.

  S3 는 **Origin 머리글이 붙어 온 요청에만** Access-Control-Allow-Origin 을
  돌려준다. 갤러리는 사진을 먼저 <img> 로 띄우는데, <img> 는 Origin 을 안 붙여
  보내므로 그 응답에는 그 머리글이 없다. 그게 브라우저 캐시에 들어앉는다.

  그 뒤 fetch(mode:'cors') 를 하면 브라우저가 **캐시에 있던 그 응답을 그대로**
  내주고, 거기엔 머리글이 없으니 "No 'Access-Control-Allow-Origin' header" 로
  막는다. S3 설정은 멀쩡한데 브라우저 안에서 벌어지는 일이라 서버에서 확인하면
  늘 정상으로 보인다.

  cache:'reload' 를 주면 캐시를 건너뛰고 망으로 나간다. 이번에는 Origin 이
  붙으니 S3 가 머리글을 돌려주고, 받은 응답이 캐시도 바로잡아 준다.
*/
const FETCH_OPTIONS: RequestInit = { mode: 'cors', credentials: 'omit', cache: 'reload' };

/** 주소를 받아 blob 으로 만든 뒤 파일로 저장한다. */
export async function savePhoto(url: string, baseName: string): Promise<void> {
  const res = await fetch(url, FETCH_OPTIONS);
  if (!res.ok) throw new Error('HTTP ' + res.status);
  const blob = await res.blob();

  const href = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = href;
  a.download = `${safeFileName(baseName)}.${extensionOf(url)}`;
  a.style.display = 'none';
  document.body.appendChild(a);
  a.click();
  a.remove();

  // 바로 지우면 저장이 시작되기 전에 주소가 사라질 수 있다. 조금 두었다 지운다.
  setTimeout(() => URL.revokeObjectURL(href), 20000);
}

/**
 * 받아서 저장한다. 못 받으면 새 탭에 띄우고 까닭을 한 줄 보여 준다.
 *
 * 단추를 눌렀을 때와 글쇠(F2)를 눌렀을 때가 똑같이 움직여야 한다 — 그래서
 * 실패 처리까지 여기 한 군데에 둔다.
 */
export function savePhotoOrOpen(url: string, baseName: string): void {
  savePhoto(url, baseName).catch((err: unknown) => {
    const why = err instanceof Error ? err.message : String(err);
    // eslint-disable-next-line no-console
    console.warn('[carvior] 사진 내려받기 실패:', why, url);
    toast('사진을 파일로 받지 못해 새 탭에서 엽니다 — ' + why);
    // 못 받으면 원래 하던 대로 — 새 탭에 띄운다.
    window.open(url, '_blank', 'noopener');
  });
}

/**
 * 지금 갤러리가 보여 주는 사진의 원본 주소.
 *
 * lightGallery 가 내려받기 단추의 href 를 사진 넘길 때마다 고쳐 둔다. 그걸
 * 그대로 읽는다 — 우리가 따로 "지금 몇 번째" 를 들고 다니지 않아도 된다.
 */
export function currentPhotoUrl(): string | null {
  if (typeof document === 'undefined') return null;
  const link = document.querySelector<HTMLAnchorElement>(
    'a.lg-download, a[id^="lg-download"]',
  );
  const url = link?.href;
  if (!url || url.startsWith('blob:')) return null;
  return url;
}

/**
 * 갤러리 내려받기 단추를 가로챈다.
 *
 * @param nameFor 지금 보는 사진에 붙일 파일 이름(확장자 빼고)을 돌려주는 함수
 * @returns 끄는 함수
 */
export function watchGalleryDownload(nameFor: () => string): () => void {
  const noop = () => {};
  if (typeof document === 'undefined') return noop;

  const onClick = (event: MouseEvent) => {
    const target = event.target as HTMLElement | null;
    /*
      lightGallery 의 내려받기 단추. class 와 id 둘 다로 찾는다 —
      판이 바뀌어 한쪽이 달라져도 다른 쪽으로 걸린다.
    */
    const link = target?.closest?.(
      'a.lg-download, a[id^="lg-download"]',
    ) as HTMLAnchorElement | null;
    if (!link) return;

    const url = link.href;
    if (!url || url.startsWith('blob:')) return;

    event.preventDefault();
    event.stopPropagation();

    savePhotoOrOpen(url, nameFor());
  };

  document.addEventListener('click', onClick, true);
  return () => document.removeEventListener('click', onClick, true);
}
