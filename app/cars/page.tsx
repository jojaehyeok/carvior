'use client';

// 차 구경하기 — 차종 단위로 "카비어가 실제로 본 것"을 모아 보는 화면.
//
// 매물 목록(/market)과 전혀 다른 것이다. 거기는 "지금 살 수 있는 차 한 대"를 보여주고,
// 여기는 "이 차종이 어떤 차냐"를 보여준다. 팔 물건이 없어도 성립하고, 검색으로 들어온
// 사람이 우리 진단을 처음 만나는 입구다.
//
// ⚠ 여기 깔리는 사진은 전부 번호판을 가린 사본이다(서버 blurForPublic). 원본 검수
//   사진 URL은 API 응답에 아예 들어오지 않는다 — 프런트에서 실수로 쓸 수 없게 막아둔 것.

import { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { clsx } from 'clsx';

const API = process.env.NEXT_PUBLIC_API_ENDPOINT ?? 'https://carvior.store/api/v1';

interface ModelCard {
  slug: string;
  maker: string;
  name: string;
  category: string;
  inspectedCount: number;
  avgMileage: number | null;
  avgRepairCost: number | null;
  lastInspectedAt: string | null;
  reviewCount: number;
  avgRating: number | null;
  photoUrl: string | null;
  lowSample: boolean;
}

const CATEGORIES = ['전체', '경차', '소형', '준중형', '중형', '준대형', '대형', 'SUV', 'RV', '스포츠', '상용'];
const ORIGINS = ['전체', '국산', '수입'] as const;
const DOMESTIC = new Set(['현대', '기아', '제네시스', '르노코리아', 'KG모빌리티', '쉐보레']);
const SORTS = ['진단 많은순', '후기 많은순', '최근 진단순', '이름순'] as const;

const FAV_KEY = 'carvior:favModels';

function fmtKm(n: number | null) {
  if (!n) return null;
  if (n >= 10000) return `${(n / 10000).toFixed(1)}만km`;
  return `${n.toLocaleString()}km`;
}
function fmtWon(n: number | null) {
  if (!n) return null;
  if (n >= 10000) return `${Math.round(n / 10000)}만원`;
  return `${n.toLocaleString()}원`;
}

/** 사진이 아직 없는 차종에 쓰는 실루엣. 남의 차 사진을 아무거나 끌어다 쓰지 않는다. */
function CarSilhouette() {
  return (
    <div className="w-full h-full flex items-center justify-center bg-gradient-to-br from-slate-100 to-slate-200">
      <svg viewBox="0 0 500 280" fill="none" className="w-3/5 opacity-25">
        <rect x="40" y="140" width="420" height="100" rx="20" fill="#0f172a" />
        <path d="M110 140 L155 75 H345 L390 140Z" fill="#0f172a" />
        <circle cx="130" cy="220" r="40" fill="#334155" />
        <circle cx="370" cy="220" r="40" fill="#334155" />
      </svg>
    </div>
  );
}

function Stars({ value }: { value: number }) {
  return (
    <span className="text-amber-400 tracking-tight" aria-label={`별점 ${value}점`}>
      {'★★★★★'.slice(0, Math.round(value))}
      <span className="text-slate-200">{'★★★★★'.slice(Math.round(value))}</span>
    </span>
  );
}

function Chips<T extends string>({ options, value, onChange }: {
  options: readonly T[]; value: T; onChange: (v: T) => void;
}) {
  return (
    <div className="flex flex-wrap gap-1.5">
      {options.map((o) => (
        <button
          key={o}
          onClick={() => onChange(o)}
          className={clsx(
            'px-3 py-1.5 rounded-full text-xs font-bold border transition-all active:scale-95',
            value === o
              ? 'bg-violet-600 border-violet-600 text-white shadow-sm shadow-violet-200'
              : 'bg-white border-slate-200 text-slate-600 hover:border-violet-300 hover:text-violet-600',
          )}
        >
          {o}
        </button>
      ))}
    </div>
  );
}

function ModelTile({ card, fav, onFav }: { card: ModelCard; fav: boolean; onFav: () => void }) {
  const km = fmtKm(card.avgMileage);
  const won = fmtWon(card.avgRepairCost);

  return (
    <div className="group relative bg-white rounded-2xl border border-slate-200 overflow-hidden hover:border-violet-300 hover:shadow-xl hover:shadow-violet-50 transition-all">
      {/* 관심 차종은 이 브라우저에만 저장된다(로그인 없이 쓰라고 일부러 그렇게 했다) */}
      <button
        onClick={(e) => { e.preventDefault(); onFav(); }}
        aria-label={fav ? '관심 해제' : '관심 등록'}
        className={clsx(
          'absolute top-3 right-3 z-10 w-9 h-9 rounded-full grid place-items-center text-lg transition-all active:scale-90',
          fav ? 'bg-rose-500 text-white shadow-md' : 'bg-white/90 text-slate-300 hover:text-rose-400 backdrop-blur',
        )}
      >
        {fav ? '♥' : '♡'}
      </button>

      <Link href={`/cars/${card.slug}`} className="block">
        <div className="relative aspect-[4/3] bg-slate-50 overflow-hidden">
          {card.photoUrl ? (
            <img
              src={card.photoUrl}
              alt={`${card.maker} ${card.name}`}
              loading="lazy"
              className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
            />
          ) : (
            <CarSilhouette />
          )}

          {card.inspectedCount > 0 && (
            <span className="absolute top-3 left-3 bg-slate-900/80 text-white text-[10px] font-black px-2.5 py-1 rounded-full backdrop-blur">
              ✦ 카비어 {card.inspectedCount}대 진단
            </span>
          )}
        </div>

        <div className="p-4">
          <p className="text-[11px] font-bold text-slate-400">{card.maker}</p>
          <h3 className="text-base font-black text-slate-900 leading-tight mt-0.5 group-hover:text-violet-600 transition-colors">
            {card.name}
          </h3>

          <div className="flex items-center gap-2 mt-2 text-[11px] font-bold">
            {card.avgRating != null ? (
              <>
                <Stars value={card.avgRating} />
                <span className="text-slate-500">{card.avgRating.toFixed(1)}</span>
                <span className="text-slate-300">·</span>
                <span className="text-slate-400">후기 {card.reviewCount}</span>
              </>
            ) : (
              <span className="text-slate-300">아직 후기가 없어요</span>
            )}
          </div>

          <div className="mt-3 pt-3 border-t border-slate-100 flex items-center gap-3 text-[11px] text-slate-500 font-bold">
            {km && <span>평균 {km}</span>}
            {won && (
              <>
                {km && <span className="text-slate-200">|</span>}
                <span>복구견적 {won}</span>
              </>
            )}
            {!km && !won && <span className="text-slate-300">진단 데이터 준비중</span>}
          </div>
        </div>
      </Link>
    </div>
  );
}

export default function CarsPage() {
  const [cards, setCards] = useState<ModelCard[]>([]);
  const [loading, setLoading] = useState(true);
  const [failed, setFailed] = useState(false);

  const [keyword, setKeyword] = useState('');
  const [origin, setOrigin] = useState<(typeof ORIGINS)[number]>('전체');
  const [category, setCategory] = useState('전체');
  const [sort, setSort] = useState<(typeof SORTS)[number]>('진단 많은순');
  const [favOnly, setFavOnly] = useState(false);
  const [showAll, setShowAll] = useState(false);
  const [favs, setFavs] = useState<string[]>([]);

  useEffect(() => {
    try {
      const raw = localStorage.getItem(FAV_KEY);
      if (raw) setFavs(JSON.parse(raw));
    } catch { /* 사생활 보호 모드 등에서 막힐 수 있다 — 없으면 그냥 빈 목록 */ }

    // 헤더 돋보기에서 /cars?q=그랜저 로 넘어온 경우. useSearchParams()를 쓰면
    // Suspense 경계가 없어서 빌드가 깨지므로 location에서 직접 읽는다.
    try {
      const q = new URLSearchParams(window.location.search).get('q');
      if (q) { setKeyword(q); setShowAll(true); }
    } catch { /* 없으면 그만 */ }
  }, []);

  const toggleFav = (slug: string) => {
    setFavs((prev) => {
      const next = prev.includes(slug) ? prev.filter((s) => s !== slug) : [...prev, slug];
      try { localStorage.setItem(FAV_KEY, JSON.stringify(next)); } catch { /* 저장 못해도 화면은 돈다 */ }
      return next;
    });
  };

  useEffect(() => {
    setLoading(true);
    fetch(`${API}/car-models${showAll ? '?all=1' : ''}`)
      .then((r) => (r.ok ? r.json() : Promise.reject(new Error(String(r.status)))))
      .then((list) => { setCards(Array.isArray(list) ? list : []); setFailed(false); })
      .catch(() => setFailed(true))
      .finally(() => setLoading(false));
  }, [showAll]);

  const filtered = useMemo(() => {
    const text = keyword.trim().toLowerCase();
    const list = cards.filter((c) => {
      if (favOnly && !favs.includes(c.slug)) return false;
      if (category !== '전체' && c.category !== category) return false;
      if (origin === '국산' && !DOMESTIC.has(c.maker)) return false;
      if (origin === '수입' && DOMESTIC.has(c.maker)) return false;
      if (text && !`${c.maker} ${c.name}`.toLowerCase().includes(text)) return false;
      return true;
    });
    return [...list].sort((a, b) => {
      if (sort === '후기 많은순') return b.reviewCount - a.reviewCount || b.inspectedCount - a.inspectedCount;
      if (sort === '이름순') return `${a.maker}${a.name}`.localeCompare(`${b.maker}${b.name}`, 'ko');
      if (sort === '최근 진단순') return String(b.lastInspectedAt ?? '').localeCompare(String(a.lastInspectedAt ?? ''));
      return b.inspectedCount - a.inspectedCount || b.reviewCount - a.reviewCount;
    });
  }, [cards, keyword, origin, category, sort, favOnly, favs]);

  const totalInspected = useMemo(() => cards.reduce((a, c) => a + c.inspectedCount, 0), [cards]);

  return (
    <main className="min-h-screen bg-slate-50">
      {/* ── 머리말 ── */}
      <section className="bg-gradient-to-b from-white to-slate-50 border-b border-slate-200">
        <div className="max-w-7xl mx-auto px-5 sm:px-6 py-10 sm:py-14">
          <h1 className="text-2xl sm:text-4xl font-black text-slate-900 leading-tight">
            차 구경하기
          </h1>
          <p className="mt-3 text-sm sm:text-base text-slate-500 font-medium leading-relaxed">
            카비어 평가사가 <b className="text-slate-800">직접 보고 적은 것</b>과, 그 차를 타본 사람들의 이야기.
            {totalInspected > 0 && (
              <>
                {' '}지금까지 <b className="text-violet-600">{totalInspected.toLocaleString()}대</b>를 진단했어요.
              </>
            )}
          </p>

          <div className="mt-6 relative max-w-xl">
            <input
              value={keyword}
              onChange={(e) => setKeyword(e.target.value)}
              placeholder="구경하고 싶은 차 검색 (예: 그랜저, 카니발)"
              className="w-full h-14 pl-12 pr-11 rounded-2xl border border-slate-200 bg-white text-sm font-bold outline-none focus:border-violet-500 focus:ring-4 focus:ring-violet-100 transition-all shadow-sm"
            />
            <span className="absolute left-4 top-1/2 -translate-y-1/2 text-xl text-slate-300">⌕</span>
            {keyword && (
              <button
                onClick={() => setKeyword('')}
                aria-label="검색어 지우기"
                className="absolute right-3 top-1/2 -translate-y-1/2 w-7 h-7 rounded-full bg-slate-100 text-slate-400 hover:bg-slate-200 text-sm"
              >
                ✕
              </button>
            )}
          </div>
        </div>
      </section>

      {/* ── 필터 ── */}
      <div className="sticky top-0 z-20 bg-white/85 backdrop-blur border-b border-slate-200">
        <div className="max-w-7xl mx-auto px-5 sm:px-6 py-3 space-y-2.5">
          <div className="flex items-center gap-2 overflow-x-auto no-scrollbar">
            <Chips options={ORIGINS} value={origin} onChange={setOrigin} />
            <span className="w-px h-5 bg-slate-200 shrink-0" />
            <button
              onClick={() => setFavOnly((v) => !v)}
              className={clsx(
                'shrink-0 px-3 py-1.5 rounded-full text-xs font-bold border transition-all active:scale-95',
                favOnly
                  ? 'bg-rose-500 border-rose-500 text-white'
                  : 'bg-white border-slate-200 text-slate-600 hover:border-rose-300 hover:text-rose-500',
              )}
            >
              ♥ 관심 {favs.length > 0 && `(${favs.length})`}
            </button>
          </div>

          <div className="overflow-x-auto no-scrollbar">
            <Chips options={CATEGORIES} value={category} onChange={setCategory} />
          </div>
        </div>
      </div>

      {/* ── 목록 ── */}
      <div className="max-w-7xl mx-auto px-5 sm:px-6 py-7">
        <div className="flex items-center justify-between mb-5 gap-3">
          <p className="text-sm font-black text-slate-900">
            {loading ? '불러오는 중…' : <>차종 <span className="text-violet-600">{filtered.length}</span>개</>}
          </p>
          <select
            value={sort}
            onChange={(e) => setSort(e.target.value as (typeof SORTS)[number])}
            className="border border-slate-200 rounded-lg px-3 py-2 text-xs font-bold bg-white outline-none focus:border-violet-500"
          >
            {SORTS.map((s) => <option key={s} value={s}>{s}</option>)}
          </select>
        </div>

        {failed && (
          <div className="rounded-2xl border border-amber-200 bg-amber-50 p-6 text-sm text-amber-800 font-bold">
            목록을 불러오지 못했어요. 잠시 뒤 새로고침해주세요.
          </div>
        )}

        {loading ? (
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            {Array.from({ length: 8 }).map((_, i) => (
              <div key={i} className="rounded-2xl border border-slate-200 bg-white overflow-hidden animate-pulse">
                <div className="aspect-[4/3] bg-slate-100" />
                <div className="p-4 space-y-2">
                  <div className="h-3 w-12 bg-slate-100 rounded" />
                  <div className="h-4 w-24 bg-slate-100 rounded" />
                  <div className="h-3 w-20 bg-slate-100 rounded" />
                </div>
              </div>
            ))}
          </div>
        ) : filtered.length === 0 ? (
          <div className="rounded-2xl border border-slate-200 bg-white p-12 text-center">
            <p className="text-sm font-black text-slate-700">
              {favOnly ? '관심 차종이 아직 없어요.' : '조건에 맞는 차종이 없어요.'}
            </p>
            <p className="mt-2 text-xs text-slate-400 font-medium">
              {showAll
                ? '검색어를 바꿔보세요.'
                : '아직 진단하지 않은 차종까지 보려면 아래 버튼을 눌러주세요.'}
            </p>
            {!showAll && (
              <button
                onClick={() => setShowAll(true)}
                className="mt-4 px-5 py-2.5 rounded-xl bg-violet-600 text-white text-xs font-black hover:bg-violet-700 transition-colors"
              >
                전체 차종 보기
              </button>
            )}
          </div>
        ) : (
          <>
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
              {filtered.map((c) => (
                <ModelTile key={c.slug} card={c} fav={favs.includes(c.slug)} onFav={() => toggleFav(c.slug)} />
              ))}
            </div>

            {!showAll && (
              <div className="mt-8 text-center">
                <p className="text-xs text-slate-400 font-medium">
                  찾는 차가 없나요? 아직 진단하지 않은 차종에도 후기를 남길 수 있어요.
                </p>
                <button
                  onClick={() => setShowAll(true)}
                  className="mt-3 px-5 py-2.5 rounded-xl border border-slate-200 bg-white text-xs font-black text-slate-700 hover:border-violet-300 hover:text-violet-600 transition-colors"
                >
                  전체 차종 보기
                </button>
              </div>
            )}
          </>
        )}
      </div>
    </main>
  );
}
