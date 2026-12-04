'use client';

// 홈 "차 구경하기" 띠 — 가만히 둬도 옆으로 계속 흐르는 무한 띠.
//
// ⚠ 샘플 차를 섞지 않는다. 매물 목록에서 샘플을 쓴 건 "살 수 있는 차가 있다"는 인상을
//   주기 위한 거였지만, 여긴 **우리가 실제로 본 차**를 세는 자리다. 지어낸 차를 끼우면
//   "12대 진단" 같은 숫자 전체가 믿을 수 없게 된다. 비면 비었다고 쓴다.
//
// 저절로 움직이는 것에는 대가가 있다. 읽으려는 순간 글자가 도망가면 화만 난다. 그래서:
//   · 마우스를 올리거나 포커스가 들어오면 멈춘다(읽거나 누르려는 중이다)
//   · 손가락·트랙패드로 밀면 잠시 양보하고, 손을 떼고 조금 지나면 다시 흐른다
//   · 다른 탭에 가 있는 동안엔 돌리지 않는다(배터리를 쓸 이유가 없다)
//   · prefers-reduced-motion을 켠 사람에겐 **아예 움직이지 않는다** — 멀미나 전정기관
//     문제로 꺼둔 설정이라 "조금만 움직이는" 타협은 없다
//
// 무한은 목록을 두 벌 깔고, 한 벌 폭을 지나는 순간 scrollLeft에서 그만큼 빼는 방식이다.
// 같은 그림이 이어지므로 눈에는 끊김이 보이지 않는다.

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';

const API = process.env.NEXT_PUBLIC_API_ENDPOINT ?? 'https://carvior.store/api/v1';

/** 초당 흐르는 픽셀. 읽을 수 있을 만큼 느려야 한다 — 빠르면 그냥 광고 배너가 된다. */
const SPEED_PX_PER_SEC = 32;
/** 손으로 민 뒤 다시 저절로 흐르기까지. 너무 짧으면 손가락과 싸우는 느낌이 난다. */
const RESUME_DELAY_MS = 2500;
/** 한 벌이 이것보다 적으면 화면이 비므로 목록을 여러 번 되풀이해 한 벌을 만든다. */
const MIN_PER_SET = 8;

interface ModelCard {
  slug: string;
  maker: string;
  name: string;
  inspectedCount: number;
  reviewCount: number;
  avgRating: number | null;
  photoUrl: string | null;
}

function Silhouette() {
  return (
    <div className="w-full h-full grid place-items-center bg-gradient-to-br from-slate-100 to-slate-200">
      <svg viewBox="0 0 500 280" fill="none" className="w-3/5 opacity-25">
        <rect x="40" y="140" width="420" height="100" rx="20" fill="#0f172a" />
        <path d="M110 140 L155 75 H345 L390 140Z" fill="#0f172a" />
        <circle cx="130" cy="220" r="40" fill="#334155" />
        <circle cx="370" cy="220" r="40" fill="#334155" />
      </svg>
    </div>
  );
}

function Tile({ c }: { c: ModelCard }) {
  return (
    <Link
      href={`/cars/${c.slug}`}
      className="group shrink-0 w-[46%] sm:w-[31%] lg:w-[23%] rounded-2xl border border-slate-200 bg-white overflow-hidden hover:border-violet-300 hover:shadow-xl hover:shadow-violet-50 transition-all"
    >
      <div className="relative aspect-[4/3] bg-slate-50 overflow-hidden">
        {c.photoUrl ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={c.photoUrl}
            alt={`${c.maker} ${c.name}`}
            loading="lazy"
            draggable={false}
            className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
          />
        ) : (
          <Silhouette />
        )}
        {c.inspectedCount > 0 && (
          <span className="absolute top-3 left-3 bg-slate-900/80 text-white text-[10px] font-black px-2.5 py-1 rounded-full backdrop-blur">
            ✦ {c.inspectedCount}대 진단
          </span>
        )}
      </div>
      <div className="p-4">
        <p className="text-[11px] font-bold text-slate-400">{c.maker}</p>
        <h3 className="text-sm font-black text-slate-900 mt-0.5 group-hover:text-violet-600 transition-colors">
          {c.name}
        </h3>
        <p className="mt-1.5 text-[11px] font-bold text-slate-400">
          {c.reviewCount > 0 ? (
            <>
              <span className="text-amber-400">★</span> {c.avgRating?.toFixed(1)} · 후기 {c.reviewCount}
            </>
          ) : (
            '후기를 기다리는 중'
          )}
        </p>
      </div>
    </Link>
  );
}

export default function BrowseCarsTeaser() {
  const [cards, setCards] = useState<ModelCard[]>([]);
  const [loading, setLoading] = useState(true);
  const railRef = useRef<HTMLDivElement>(null);

  // rAF 안에서 읽는 값들 — state로 두면 매 프레임 리렌더가 돌아 띠가 끊긴다.
  const pausedRef = useRef(false);
  const resumeAtRef = useRef(0);

  useEffect(() => {
    fetch(`${API}/car-models`)
      .then((r) => (r.ok ? r.json() : []))
      .then((list: ModelCard[]) => {
        const arr = Array.isArray(list) ? list : [];
        // 많이 본 차종부터. 우리가 할 말이 제일 많은 차가 앞에 와야 한다.
        arr.sort((a, b) => b.inspectedCount - a.inspectedCount || b.reviewCount - a.reviewCount);
        setCards(arr.slice(0, 16));
      })
      .catch(() => setCards([]))
      .finally(() => setLoading(false));
  }, []);

  // 한 벌(set). 차종이 적어도 화면이 비지 않도록 되풀이해서 채운다.
  const set = useMemo(() => {
    if (!cards.length) return [];
    const reps = Math.max(1, Math.ceil(MIN_PER_SET / cards.length));
    return Array.from({ length: reps }).flatMap(() => cards);
  }, [cards]);

  const hold = useCallback(() => { resumeAtRef.current = Date.now() + RESUME_DELAY_MS; }, []);

  useEffect(() => {
    const el = railRef.current;
    if (!el || set.length === 0) return;

    // 움직임을 꺼둔 사람에겐 흐르지 않는다. 손으로 미는 것만 남는다.
    const reduce = window.matchMedia?.('(prefers-reduced-motion: reduce)');
    if (reduce?.matches) return;

    let raf = 0;
    let last = performance.now();

    const step = (now: number) => {
      const dt = Math.min(now - last, 100) / 1000; // 탭을 다시 열었을 때 확 튀지 않게 상한
      last = now;

      const running =
        !pausedRef.current && Date.now() >= resumeAtRef.current && !document.hidden;

      if (running) el.scrollLeft += SPEED_PX_PER_SEC * dt;

      // 두 벌 중 한 벌을 지났으면 그만큼 빼준다. 같은 그림이라 눈에는 안 보인다.
      //
      // ⚠ 왼쪽(scrollLeft===0)에서도 되감고 싶지만, 처음 켜질 때도 0이라 그렇게 하면
      //   띠가 뜨자마자 한 번 튄다. 브라우저가 0 아래로는 못 가게 막아주므로 왼쪽은
      //   그냥 벽으로 두고, 되감기는 왼쪽 화살표에서만 처리한다(아래 nudge).
      const half = el.scrollWidth / 2;
      if (half > 0 && el.scrollLeft >= half) el.scrollLeft -= half;

      raf = requestAnimationFrame(step);
    };

    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, [set]);

  const nudge = (dir: 1 | -1) => {
    const el = railRef.current;
    if (!el) return;
    hold();
    const amount = Math.max(el.clientWidth * 0.85, 240);
    // 왼쪽 끝에서 더 왼쪽을 누르면 두 번째 벌의 같은 자리로 순간이동한 뒤 민다.
    // 그림이 같으니 건너뛴 티가 안 나고, 띠가 왼쪽에서 막히지 않는다.
    if (dir === -1 && el.scrollLeft < amount) {
      const half = el.scrollWidth / 2;
      if (half > 0) el.scrollLeft += half;
    }
    el.scrollBy({ left: dir * amount, behavior: 'smooth' });
  };

  const total = cards.reduce((a, c) => a + c.inspectedCount, 0);

  return (
    <section className="max-w-7xl mx-auto px-6 py-14 md:py-16">
      <div className="flex items-end justify-between gap-4 mb-6">
        <div>
          <p className="text-[10px] font-black tracking-[0.2em] uppercase text-violet-500 mb-2">BROWSE</p>
          <h2 className="text-xl md:text-2xl font-black text-slate-900 leading-snug">차 구경하기</h2>
          <p className="text-sm text-slate-500 mt-1.5 leading-relaxed">
            평가사가 <b className="text-slate-700">직접 보고 적은 것</b>과, 그 차를 타본 사람들의 이야기.
          </p>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          {set.length > 1 && (
            <div className="hidden sm:flex items-center gap-1.5">
              <button
                onClick={() => nudge(-1)} aria-label="이전"
                className="w-9 h-9 rounded-full border border-slate-200 text-slate-500 grid place-items-center text-lg hover:border-violet-300 hover:text-violet-600 active:scale-90 transition-all"
              >‹</button>
              <button
                onClick={() => nudge(1)} aria-label="다음"
                className="w-9 h-9 rounded-full border border-slate-200 text-slate-500 grid place-items-center text-lg hover:border-violet-300 hover:text-violet-600 active:scale-90 transition-all"
              >›</button>
            </div>
          )}
          <Link href="/cars" className="text-sm font-bold text-violet-600 hover:underline">
            전체 보기 →
          </Link>
        </div>
      </div>

      {loading ? (
        <div className="flex gap-4 overflow-hidden">
          {Array.from({ length: 5 }).map((_, i) => (
            <div key={i} className="shrink-0 w-[46%] sm:w-[31%] lg:w-[23%] rounded-2xl border border-slate-200 bg-white overflow-hidden animate-pulse">
              <div className="aspect-[4/3] bg-slate-100" />
              <div className="p-4 space-y-2">
                <div className="h-3 w-10 bg-slate-100 rounded" />
                <div className="h-4 w-20 bg-slate-100 rounded" />
              </div>
            </div>
          ))}
        </div>
      ) : cards.length === 0 ? (
        <div className="rounded-2xl border border-slate-200 bg-white px-6 py-12 text-center">
          <p className="text-sm font-black text-slate-700">진단 기록을 모으는 중이에요.</p>
          <p className="mt-2 text-xs text-slate-400 font-medium leading-relaxed">
            평가사가 차를 볼 때마다 차종별로 쌓입니다.<br className="hidden sm:block" />
            먼저 어떤 차가 있는지 둘러보시겠어요?
          </p>
          <Link
            href="/cars"
            className="mt-5 inline-block px-5 py-2.5 rounded-xl bg-violet-600 text-white text-xs font-black hover:bg-violet-700 transition-colors"
          >
            차 구경하러 가기
          </Link>
        </div>
      ) : (
        <>
          <div className="relative">
            {/* 양 끝 그라데이션 — 띠가 화면 밖으로 이어진다는 걸 알려준다.
                pointer-events-none이 없으면 이 덮개가 카드 클릭을 먹는다. */}
            <div className="pointer-events-none absolute inset-y-0 left-0 w-10 bg-gradient-to-r from-white to-transparent z-10" />
            <div className="pointer-events-none absolute inset-y-0 right-0 w-10 bg-gradient-to-l from-white to-transparent z-10" />

            <div
              ref={railRef}
              onMouseEnter={() => { pausedRef.current = true; }}
              onMouseLeave={() => { pausedRef.current = false; }}
              onFocusCapture={() => { pausedRef.current = true; }}
              onBlurCapture={() => { pausedRef.current = false; }}
              onPointerDown={hold}
              onWheel={hold}
              onTouchStart={hold}
              className="flex gap-4 overflow-x-auto no-scrollbar -mx-6 px-6 pb-2"
            >
              {/* 같은 한 벌을 두 번 깐다. 두 번째 벌이 첫 번째 자리를 이어받아 끊김이 안 보인다.
                  ⚠ 두 번째 벌은 화면에 똑같이 보이는 복제라 읽어주는 장치에는 숨긴다. */}
              {set.map((c, i) => <Tile key={`a-${i}-${c.slug}`} c={c} />)}
              <div className="contents" aria-hidden="true">
                {set.map((c, i) => <Tile key={`b-${i}-${c.slug}`} c={c} />)}
              </div>
            </div>
          </div>

          {total > 0 && (
            <p className="mt-5 text-center text-xs text-slate-400 font-medium">
              지금까지 <b className="text-violet-600">{total.toLocaleString()}대</b>를 직접 보고 적었어요.
            </p>
          )}
        </>
      )}
    </section>
  );
}
