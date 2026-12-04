'use client';

// 차종 상세 — 헤이딜러의 모델 페이지와 같은 자리지만, 본문의 출처가 다르다.
//
// 거기 "고질병"은 사용자가 기억해서 쓴 말이고, 여기 "평가사가 실제로 본 것"은
// 평가사가 차 앞에서 적은 진단 결과다. 그래서 숫자를 그대로 내보인다 —
// "누유 58%"가 아니라 **"확인된 12대 중 7대"**로 쓴다. 분모를 숨기면 3대 중 2대도
// 67%가 되어 버리고, 그건 사실상 거짓말이다.

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import { useSession } from 'next-auth/react';
import { clsx } from 'clsx';
import { useApiToken } from '@/lib/useApiToken';
import { AutoScrollRail, RailHandle } from '@/components/AutoScrollRail';

/**
 * 후기가 이 수 미만이면 띠를 흘리지 않는다.
 *
 * ⚠ 되풀이가 거짓말이 되는 지점이다. 후기 3개를 무한 띠로 돌리면 같은 글이 여러 번
 *   지나가고, 보는 사람은 그만큼 많다고 읽는다. 차 카드는 "16대 진단"이라고 숫자가
 *   박혀 있어 괜찮지만 후기는 그런 닻이 없다. 적을 땐 그냥 세워 둔다.
 */
const REVIEWS_FLOW_FROM = 4;

const API = process.env.NEXT_PUBLIC_API_ENDPOINT ?? 'https://carvior.store/api/v1';

interface IssueStat { key: string; label: string; abnormal: number; known: number; unknown: number }
interface Review {
  id: number;
  displayName: string;
  rating: number;
  goodText: string | null;
  badText: string | null;
  carYear: number | null;
  trim: string | null;
  ownedMonths: number | null;
  verified: boolean;
  helpfulCount: number;
  createdAt: string;
}
interface NeighborBrief {
  slug: string; maker: string; name: string;
  photoUrl: string | null; inspectedCount: number;
}
interface ModelDetail {
  slug: string; maker: string; name: string; category: string;
  inspectedCount: number;
  avgMileage: number | null;
  avgRepairCost: number | null;
  repairCostKnown: number;
  issues: IssueStat[];
  avgTireTread: number | null;
  lastInspectedAt: string | null;
  lowSample: boolean;
  photos: { url: string }[];
  reviews: Review[];
  reviewCount: number;
  avgRating: number | null;
  prev: NeighborBrief | null;
  next: NeighborBrief | null;
  position: { index: number; total: number } | null;
}

function fmtKm(n: number | null) {
  if (!n) return '—';
  return n >= 10000 ? `${(n / 10000).toFixed(1)}만km` : `${n.toLocaleString()}km`;
}
function fmtWon(n: number | null) {
  if (!n) return '—';
  return n >= 10000 ? `${Math.round(n / 10000).toLocaleString()}만원` : `${n.toLocaleString()}원`;
}
function fmtOwned(m: number | null) {
  if (m == null) return null;
  if (m < 12) return `${m}개월 운행`;
  const y = Math.floor(m / 12), r = m % 12;
  return r ? `${y}년 ${r}개월 운행` : `${y}년 운행`;
}

function Stars({ value, size = 'text-sm' }: { value: number; size?: string }) {
  return (
    <span className={clsx('text-amber-400 tracking-tight', size)}>
      {'★★★★★'.slice(0, Math.round(value))}
      <span className="text-slate-200">{'★★★★★'.slice(Math.round(value))}</span>
    </span>
  );
}

/**
 * 항목 하나의 막대. 분모(확인된 대수)를 항상 같이 쓴다.
 * 확인 자체가 안 된 건수(unknown)도 숨기지 않는다 — 우리가 안 본 것을 "정상"이라고
 * 말하지 않기 위해서다.
 */
function IssueBar({ stat }: { stat: IssueStat }) {
  const pct = stat.known ? Math.round((stat.abnormal / stat.known) * 100) : 0;
  const none = stat.known === 0;
  const tone = none ? 'bg-slate-200' : pct >= 50 ? 'bg-rose-500' : pct >= 20 ? 'bg-amber-400' : 'bg-emerald-500';

  return (
    <div className="py-3.5 border-b border-slate-100 last:border-0">
      <div className="flex items-baseline justify-between gap-3">
        <p className="text-sm font-black text-slate-800">{stat.label}</p>
        {none ? (
          <p className="text-xs font-bold text-slate-300">확인된 차량 없음</p>
        ) : (
          <p className="text-xs font-bold text-slate-500">
            확인 {stat.known}대 중 <span className={clsx(pct >= 50 ? 'text-rose-600' : pct >= 20 ? 'text-amber-600' : 'text-emerald-600')}>
              {stat.abnormal}대
            </span>에서 발견
          </p>
        )}
      </div>
      <div className="mt-2 h-2 rounded-full bg-slate-100 overflow-hidden">
        <div className={clsx('h-full rounded-full transition-all duration-700', tone)} style={{ width: `${none ? 0 : pct}%` }} />
      </div>
      {stat.unknown > 0 && (
        <p className="mt-1.5 text-[11px] text-slate-400 font-medium">
          {stat.unknown}대는 이 항목 기록이 없어 집계에서 뺐어요
        </p>
      )}
    </div>
  );
}

/** 번호판을 가린 검수 사진들. 좌우 버튼·키보드·점으로 넘긴다. */
function PhotoStrip({ photos, title }: { photos: { url: string }[]; title: string }) {
  const [i, setI] = useState(0);
  const n = photos.length;

  const go = useCallback((d: number) => setI((v) => (n ? (v + d + n) % n : 0)), [n]);

  useEffect(() => {
    if (n < 2) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'ArrowLeft') go(-1);
      if (e.key === 'ArrowRight') go(1);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [n, go]);

  if (!n) {
    return (
      <div className="aspect-[16/9] rounded-2xl bg-gradient-to-br from-slate-100 to-slate-200 grid place-items-center">
        <div className="text-center px-6">
          <svg viewBox="0 0 500 280" fill="none" className="w-40 mx-auto opacity-25">
            <rect x="40" y="140" width="420" height="100" rx="20" fill="#0f172a" />
            <path d="M110 140 L155 75 H345 L390 140Z" fill="#0f172a" />
            <circle cx="130" cy="220" r="40" fill="#334155" />
            <circle cx="370" cy="220" r="40" fill="#334155" />
          </svg>
          <p className="mt-3 text-xs font-bold text-slate-400">아직 공개된 진단 사진이 없어요</p>
        </div>
      </div>
    );
  }

  return (
    <div className="relative rounded-2xl overflow-hidden bg-slate-900 group">
      <div className="aspect-[16/9]">
        <img src={photos[i].url} alt={`${title} 진단 사진 ${i + 1}`} className="w-full h-full object-cover" />
      </div>

      {/* 번호판을 왜 가렸는지 보는 사람이 알 수 있어야 한다 — 숨긴 게 아니라 지킨 것이다 */}
      <span className="absolute top-3 left-3 bg-black/55 text-white text-[10px] font-bold px-2.5 py-1 rounded-full backdrop-blur">
        차량번호는 가렸어요
      </span>
      <span className="absolute top-3 right-3 bg-black/55 text-white text-[10px] font-bold px-2.5 py-1 rounded-full backdrop-blur">
        {i + 1} / {n}
      </span>

      {n > 1 && (
        <>
          <button
            onClick={() => go(-1)} aria-label="이전 사진"
            className="absolute left-3 top-1/2 -translate-y-1/2 w-10 h-10 rounded-full bg-black/45 text-white text-lg opacity-0 group-hover:opacity-100 focus:opacity-100 transition-opacity backdrop-blur hover:bg-black/70"
          >‹</button>
          <button
            onClick={() => go(1)} aria-label="다음 사진"
            className="absolute right-3 top-1/2 -translate-y-1/2 w-10 h-10 rounded-full bg-black/45 text-white text-lg opacity-0 group-hover:opacity-100 focus:opacity-100 transition-opacity backdrop-blur hover:bg-black/70"
          >›</button>
          <div className="absolute bottom-3 left-1/2 -translate-x-1/2 flex gap-1.5">
            {photos.slice(0, 12).map((_, d) => (
              <button
                key={d} onClick={() => setI(d)} aria-label={`${d + 1}번째 사진`}
                className={clsx('h-1.5 rounded-full transition-all', d === i ? 'w-5 bg-white' : 'w-1.5 bg-white/45 hover:bg-white/80')}
              />
            ))}
          </div>
        </>
      )}
    </div>
  );
}

function ReviewCard({ r, onHelpful, onReport, canAct, compact }: {
  r: Review; onHelpful: () => void; onReport: () => void; canAct: boolean; compact?: boolean;
}) {
  const meta = [r.carYear ? `${r.carYear}년식` : null, r.trim, fmtOwned(r.ownedMonths)].filter(Boolean);
  const body = compact ? 'mt-1 text-sm text-slate-700 leading-relaxed clamp-4' : 'mt-1 text-sm text-slate-700 leading-relaxed whitespace-pre-wrap';
  return (
    <div className={clsx('rounded-2xl border border-slate-200 bg-white p-5', compact && 'h-full flex flex-col')}>
      <div className="flex items-center gap-2 flex-wrap">
        <Stars value={r.rating} />
        <span className="text-xs font-black text-slate-700">{r.displayName}</span>
        {r.verified && (
          <span className="bg-violet-100 text-violet-700 text-[10px] font-black px-2 py-0.5 rounded-full">
            ✦ 카비어 검차 고객
          </span>
        )}
      </div>
      {meta.length > 0 && (
        <p className="mt-1.5 text-[11px] font-bold text-slate-400">{meta.join(' · ')}</p>
      )}

      {r.goodText && (
        <div className="mt-3">
          <p className="text-xs font-black text-emerald-600">👍 좋았던 점</p>
          <p className={body}>{r.goodText}</p>
        </div>
      )}
      {r.badText && (
        <div className="mt-3">
          <p className="text-xs font-black text-rose-500">👎 아쉬웠던 점</p>
          <p className={body}>{r.badText}</p>
        </div>
      )}

      <div className={clsx('mt-4 pt-3 border-t border-slate-100 flex items-center gap-3', compact && 'mt-auto')}>
        <button
          onClick={onHelpful} disabled={!canAct}
          className="text-[11px] font-bold text-slate-500 hover:text-violet-600 disabled:text-slate-300 disabled:cursor-not-allowed transition-colors"
        >
          도움돼요 {r.helpfulCount > 0 && `(${r.helpfulCount})`}
        </button>
        <span className="text-slate-200">|</span>
        <button
          onClick={onReport} disabled={!canAct}
          className="text-[11px] font-bold text-slate-400 hover:text-rose-500 disabled:text-slate-300 disabled:cursor-not-allowed transition-colors"
        >
          신고
        </button>
      </div>
    </div>
  );
}

function ReviewForm({ slug, token, onDone }: { slug: string; token: string; onDone: () => void }) {
  const [rating, setRating] = useState(0);
  const [hover, setHover] = useState(0);
  const [good, setGood] = useState('');
  const [bad, setBad] = useState('');
  const [year, setYear] = useState('');
  const [trim, setTrim] = useState('');
  const [months, setMonths] = useState('');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');

  const submit = async () => {
    setErr('');
    if (!rating) return setErr('별점을 골라주세요.');
    if (!good.trim() && !bad.trim()) return setErr('좋았던 점이나 아쉬웠던 점 중 하나는 적어주세요.');
    setBusy(true);
    try {
      const res = await fetch(`${API}/car-models/${slug}/reviews`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify({
          rating,
          goodText: good.trim(),
          badText: bad.trim(),
          carYear: year ? Number(year) : undefined,
          trim: trim.trim() || undefined,
          ownedMonths: months ? Number(months) : undefined,
        }),
      });
      const data = await res.json().catch(() => null);
      if (!res.ok) throw new Error(data?.message ?? '후기를 남기지 못했어요.');
      onDone();
    } catch (e) {
      setErr(e instanceof Error ? e.message : '후기를 남기지 못했어요.');
    } finally {
      setBusy(false);
    }
  };

  const thisYear = new Date().getFullYear();

  return (
    <div className="rounded-2xl border-2 border-violet-200 bg-violet-50/40 p-5 sm:p-6">
      <p className="text-sm font-black text-slate-900">이 차, 타보셨나요?</p>
      <p className="mt-1 text-xs text-slate-500 font-medium">
        좋았던 점만큼 아쉬웠던 점이 다음 사람에게 도움이 됩니다.
      </p>

      <div className="mt-4 flex items-center gap-1">
        {[1, 2, 3, 4, 5].map((n) => (
          <button
            key={n}
            onClick={() => setRating(n)}
            onMouseEnter={() => setHover(n)}
            onMouseLeave={() => setHover(0)}
            aria-label={`${n}점`}
            className={clsx(
              'text-3xl leading-none transition-all active:scale-90',
              (hover || rating) >= n ? 'text-amber-400' : 'text-slate-200 hover:text-amber-200',
            )}
          >★</button>
        ))}
        {rating > 0 && <span className="ml-2 text-xs font-black text-slate-600">{rating}점</span>}
      </div>

      <div className="mt-4 space-y-3">
        <textarea
          value={good} onChange={(e) => setGood(e.target.value)} rows={3} maxLength={1000}
          placeholder="👍 좋았던 점 — 연비, 승차감, 공간 같은 걸 적어주세요"
          className="w-full rounded-xl border border-slate-200 p-3 text-sm outline-none focus:border-violet-500 bg-white resize-none"
        />
        <textarea
          value={bad} onChange={(e) => setBad(e.target.value)} rows={3} maxLength={1000}
          placeholder="👎 아쉬웠던 점 — 잔고장, 소음, 불편했던 점"
          className="w-full rounded-xl border border-slate-200 p-3 text-sm outline-none focus:border-violet-500 bg-white resize-none"
        />
        <div className="grid grid-cols-3 gap-2">
          <select
            value={year} onChange={(e) => setYear(e.target.value)}
            className="rounded-xl border border-slate-200 px-3 py-2.5 text-xs font-bold bg-white outline-none focus:border-violet-500"
          >
            <option value="">연식</option>
            {Array.from({ length: 25 }, (_, i) => thisYear - i).map((y) => (
              <option key={y} value={y}>{y}년식</option>
            ))}
          </select>
          <input
            value={trim} onChange={(e) => setTrim(e.target.value)} maxLength={60} placeholder="트림"
            className="rounded-xl border border-slate-200 px-3 py-2.5 text-xs font-bold bg-white outline-none focus:border-violet-500"
          />
          <input
            value={months} onChange={(e) => setMonths(e.target.value.replace(/\D/g, '').slice(0, 3))}
            inputMode="numeric" placeholder="탄 개월"
            className="rounded-xl border border-slate-200 px-3 py-2.5 text-xs font-bold bg-white outline-none focus:border-violet-500"
          />
        </div>
      </div>

      {err && <p className="mt-3 text-xs font-bold text-rose-600">{err}</p>}

      <button
        onClick={submit} disabled={busy}
        className="mt-4 w-full h-12 rounded-xl bg-violet-600 text-white text-sm font-black hover:bg-violet-700 disabled:bg-slate-300 transition-colors"
      >
        {busy ? '올리는 중…' : '후기 남기기'}
      </button>
      <p className="mt-2 text-[11px] text-slate-400 font-medium text-center">
        이름은 <b>조○○</b>처럼 가려서 올라가고, 차종당 한 번만 쓸 수 있어요.
      </p>
    </div>
  );
}

/** 옆 차종으로 넘어가는 카드. 한 대 보고 끝내지 말고 계속 구경하라는 자리다. */
function NeighborCard({ n, side }: { n: NeighborBrief; side: 'prev' | 'next' }) {
  const isNext = side === 'next';
  return (
    <Link
      href={`/cars/${n.slug}`}
      className={clsx(
        'group flex items-center gap-3 rounded-2xl border border-slate-200 bg-white p-3 hover:border-violet-300 hover:shadow-lg hover:shadow-violet-50 transition-all',
        isNext && 'flex-row-reverse text-right',
      )}
    >
      <div className="w-20 h-16 rounded-xl bg-slate-100 overflow-hidden shrink-0">
        {n.photoUrl ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={n.photoUrl} alt="" className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500" />
        ) : (
          <div className="w-full h-full grid place-items-center">
            <svg viewBox="0 0 500 280" fill="none" className="w-3/5 opacity-25">
              <rect x="40" y="140" width="420" height="100" rx="20" fill="#0f172a" />
              <path d="M110 140 L155 75 H345 L390 140Z" fill="#0f172a" />
              <circle cx="130" cy="220" r="40" fill="#334155" />
              <circle cx="370" cy="220" r="40" fill="#334155" />
            </svg>
          </div>
        )}
      </div>
      <div className="min-w-0 flex-1">
        <p className="text-[10px] font-black text-violet-500">{isNext ? '다음 차 →' : '← 이전 차'}</p>
        <p className="text-[11px] font-bold text-slate-400 mt-1 truncate">{n.maker}</p>
        <p className="text-sm font-black text-slate-900 truncate group-hover:text-violet-600 transition-colors">
          {n.name}
        </p>
        {n.inspectedCount > 0 && (
          <p className="text-[10px] font-bold text-slate-400 mt-0.5">{n.inspectedCount}대 진단</p>
        )}
      </div>
    </Link>
  );
}

export default function CarModelDetailPage() {
  const params = useParams<{ slug: string }>();
  const slug = String(params?.slug ?? '');
  const { data: session } = useSession();
  const { token } = useApiToken();

  const [data, setData] = useState<ModelDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [notFound, setNotFound] = useState(false);
  const [writing, setWriting] = useState(false);
  const [acted, setActed] = useState<Record<number, 'helpful' | 'reported'>>({});
  const [allReviews, setAllReviews] = useState(false);
  const reviewRail = useRef<RailHandle>(null);

  const load = useCallback(() => {
    if (!slug) return;
    setLoading(true);
    fetch(`${API}/car-models/${slug}`)
      .then((r) => (r.ok ? r.json() : Promise.reject(new Error(String(r.status)))))
      .then((d) => { setData(d); setNotFound(false); })
      .catch(() => setNotFound(true))
      .finally(() => setLoading(false));
  }, [slug]);

  useEffect(load, [load]);

  const act = async (id: number, kind: 'helpful' | 'report') => {
    if (!token) return;
    try {
      await fetch(`${API}/car-models/reviews/${id}/${kind}`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}` },
      });
      setActed((p) => ({ ...p, [id]: kind === 'report' ? 'reported' : 'helpful' }));
      if (kind === 'report') load();
    } catch { /* 눌림 표시만 못 할 뿐, 화면을 멈출 일은 아니다 */ }
  };

  // 발견된 게 많은 항목부터 보여준다 — 이 차를 살 사람이 제일 먼저 알아야 할 것이다.
  const rankedIssues = useMemo(() => {
    if (!data) return [];
    return [...data.issues].sort((a, b) => {
      const ra = a.known ? a.abnormal / a.known : -1;
      const rb = b.known ? b.abnormal / b.known : -1;
      return rb - ra;
    });
  }, [data]);

  if (loading) {
    return (
      <main className="min-h-screen bg-slate-50">
        <div className="max-w-5xl mx-auto px-5 sm:px-6 py-10 animate-pulse space-y-5">
          <div className="h-4 w-24 bg-slate-200 rounded" />
          <div className="h-8 w-56 bg-slate-200 rounded" />
          <div className="aspect-[16/9] bg-slate-200 rounded-2xl" />
          <div className="h-40 bg-slate-200 rounded-2xl" />
        </div>
      </main>
    );
  }

  if (notFound || !data) {
    return (
      <main className="min-h-screen bg-slate-50 grid place-items-center px-6">
        <div className="text-center">
          <p className="text-base font-black text-slate-800">찾는 차종이 없어요.</p>
          <Link href="/cars" className="mt-4 inline-block px-5 py-2.5 rounded-xl bg-violet-600 text-white text-xs font-black">
            차 구경하러 가기
          </Link>
        </div>
      </main>
    );
  }

  const mine = data.reviews.length;

  return (
    <main className="min-h-screen bg-slate-50 pb-16">
      <div className="max-w-5xl mx-auto px-5 sm:px-6 py-7 sm:py-10">
        <Link href="/cars" className="text-xs font-bold text-slate-400 hover:text-violet-600 transition-colors">
          ← 차 구경
        </Link>

        {/* ── 머리 ── */}
        <div className="mt-4 flex items-start justify-between gap-4 flex-wrap">
          <div>
            <p className="text-xs font-bold text-slate-400">{data.maker} · {data.category}</p>
            <h1 className="mt-1 text-2xl sm:text-3xl font-black text-slate-900">{data.name}</h1>
            <div className="mt-2 flex items-center gap-2 flex-wrap text-xs font-bold">
              {data.avgRating != null ? (
                <>
                  <Stars value={data.avgRating} size="text-base" />
                  <span className="text-slate-700">{data.avgRating.toFixed(1)}</span>
                  <span className="text-slate-300">·</span>
                  <span className="text-slate-400">후기 {data.reviewCount}개</span>
                </>
              ) : (
                <span className="text-slate-400">아직 후기가 없어요 — 첫 후기를 남겨주세요</span>
              )}
            </div>
          </div>

          {data.inspectedCount > 0 && (
            <div className="rounded-2xl bg-slate-900 text-white px-5 py-3">
              <p className="text-[10px] font-bold text-slate-400">카비어 평가사가 본 차</p>
              <p className="text-xl font-black">{data.inspectedCount}대</p>
            </div>
          )}
        </div>

        {/* ── 사진 ── */}
        <div className="mt-6">
          <PhotoStrip photos={data.photos} title={`${data.maker} ${data.name}`} />
        </div>

        {/* ── 숫자 세 개 ── */}
        <div className="mt-5 grid grid-cols-3 gap-3">
          {[
            { label: '평균 주행거리', value: fmtKm(data.avgMileage) },
            { label: '평균 복구견적', value: fmtWon(data.avgRepairCost), note: data.repairCostKnown ? `${data.repairCostKnown}대 기준` : null },
            { label: '타이어 잔존', value: data.avgTireTread ? `${data.avgTireTread}%` : '—' },
          ].map((s) => (
            <div key={s.label} className="rounded-2xl border border-slate-200 bg-white p-4 text-center">
              <p className="text-[10px] font-bold text-slate-400">{s.label}</p>
              <p className="mt-1 text-lg sm:text-xl font-black text-slate-900">{s.value}</p>
              {s.note && <p className="mt-0.5 text-[10px] font-medium text-slate-400">{s.note}</p>}
            </div>
          ))}
        </div>

        {/* ── 평가사가 실제로 본 것 ── */}
        <section className="mt-8">
          <div className="flex items-baseline justify-between gap-3 flex-wrap">
            <h2 className="text-lg font-black text-slate-900">평가사가 실제로 본 것</h2>
            <p className="text-[11px] font-bold text-slate-400">사용자 기억이 아니라 진단 기록입니다</p>
          </div>

          {data.inspectedCount === 0 ? (
            <div className="mt-3 rounded-2xl border border-slate-200 bg-white p-8 text-center">
              <p className="text-sm font-black text-slate-700">이 차종은 아직 진단한 적이 없어요.</p>
              <p className="mt-2 text-xs text-slate-400 font-medium">
                카비어가 이 차를 보게 되면 여기에 실측 결과가 쌓입니다.
              </p>
              <Link
                href="/inspection"
                className="mt-4 inline-block px-5 py-2.5 rounded-xl bg-violet-600 text-white text-xs font-black hover:bg-violet-700 transition-colors"
              >
                검차 신청하기
              </Link>
            </div>
          ) : (
            <>
              {data.lowSample && (
                /* 표본이 적을 때 비율만 보여주면 "3대 중 2대"가 67%라는 숫자로 둔갑한다.
                   그래서 경고를 띄우고, 막대 옆에는 늘 실제 대수를 쓴다. */
                <div className="mt-3 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3">
                  <p className="text-xs font-bold text-amber-800">
                    아직 {data.inspectedCount}대만 본 차종이에요. 경향으로 읽기엔 표본이 적습니다.
                  </p>
                </div>
              )}

              <div className="mt-3 rounded-2xl border border-slate-200 bg-white px-5">
                {rankedIssues.map((s) => <IssueBar key={s.key} stat={s} />)}
              </div>

              {data.lastInspectedAt && (
                <p className="mt-2 text-[11px] font-medium text-slate-400 text-right">
                  마지막 진단 {new Date(data.lastInspectedAt).toLocaleDateString('ko-KR')}
                </p>
              )}
            </>
          )}
        </section>

        {/* ── 타 본 사람들 이야기 ── */}
        <section className="mt-9">
          <div className="flex items-baseline justify-between gap-3">
            <h2 className="text-lg font-black text-slate-900">타 본 사람들 이야기</h2>
            <span className="text-xs font-bold text-slate-400">{mine}개</span>
          </div>

          <div className="mt-3">
            {!session ? (
              <div className="rounded-2xl border border-slate-200 bg-white p-6 text-center">
                <p className="text-sm font-black text-slate-700">후기를 남기려면 로그인이 필요해요.</p>
                <p className="mt-1.5 text-xs text-slate-400 font-medium">
                  같은 사람이 여러 번 쓰는 걸 막기 위한 것이고, 이름은 가려서 올라갑니다.
                </p>
                <Link
                  href={`/login?callbackUrl=/cars/${slug}`}
                  className="mt-4 inline-block px-5 py-2.5 rounded-xl bg-violet-600 text-white text-xs font-black hover:bg-violet-700 transition-colors"
                >
                  로그인하고 후기 쓰기
                </Link>
              </div>
            ) : writing && token ? (
              <ReviewForm slug={slug} token={token} onDone={() => { setWriting(false); load(); }} />
            ) : (
              <button
                onClick={() => setWriting(true)}
                className="w-full rounded-2xl border-2 border-dashed border-violet-200 bg-white py-5 text-sm font-black text-violet-600 hover:bg-violet-50 hover:border-violet-300 transition-colors"
              >
                ✎ 이 차 타보셨나요? 후기 남기기
              </button>
            )}
          </div>

          {mine === 0 ? (
            <p className="mt-5 text-center text-xs text-slate-400 font-medium">
              아직 후기가 없어요. 첫 번째로 남겨주시면 다음 사람이 덜 헤맵니다.
            </p>
          ) : allReviews || mine < REVIEWS_FLOW_FROM ? (
            <div className="mt-4 space-y-3">
              {data.reviews.map((r) => (
                <ReviewCard
                  key={r.id}
                  r={r}
                  canAct={!!token && !acted[r.id]}
                  onHelpful={() => act(r.id, 'helpful')}
                  onReport={() => {
                    if (confirm('이 후기를 신고할까요? 광고·비방·허위라고 판단되면 운영이 확인합니다.')) {
                      act(r.id, 'report');
                    }
                  }}
                />
              ))}
            </div>
          ) : (
            <>
              <div className="mt-4">
                {/* 글이라 차 카드보다 느리게 흐른다 — 빠르면 읽다가 놓친다. */}
                <AutoScrollRail
                  ref={reviewRail}
                  items={data.reviews}
                  speed={20}
                  minPerSet={6}
                  minToFlow={REVIEWS_FLOW_FROM}
                  fade="slate"
                  className="-mx-5 px-5 pb-2"
                  render={(r, i) => (
                    <div key={`${i}-${r.id}`} className="shrink-0 w-[85%] sm:w-[52%] lg:w-[34%]">
                      <ReviewCard
                        r={r}
                        compact
                        canAct={!!token && !acted[r.id]}
                        onHelpful={() => act(r.id, 'helpful')}
                        onReport={() => {
                          if (confirm('이 후기를 신고할까요? 광고·비방·허위라고 판단되면 운영이 확인합니다.')) {
                            act(r.id, 'report');
                          }
                        }}
                      />
                    </div>
                  )}
                />
              </div>
              <button
                onClick={() => setAllReviews(true)}
                className="mt-3 w-full rounded-xl border border-slate-200 bg-white py-3 text-xs font-black text-slate-600 hover:border-violet-300 hover:text-violet-600 transition-colors"
              >
                후기 {mine}개 모두 보기
              </button>
            </>
          )}
        </section>

        {/* ── 다음 차 ── */}
        {(data.prev || data.next) && (
          <div className="mt-10">
            <div className="flex items-center justify-center gap-3 mb-3">
              <span className="h-px flex-1 bg-slate-200" />
              <p className="text-[11px] font-black text-slate-400 shrink-0">
                다른 차도 구경해보세요
                {data.position && ` · ${data.position.index} / ${data.position.total}`}
              </p>
              <span className="h-px flex-1 bg-slate-200" />
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {data.prev ? <NeighborCard n={data.prev} side="prev" /> : <div className="hidden sm:block" />}
              {data.next && <NeighborCard n={data.next} side="next" />}
            </div>
          </div>
        )}

        {/* ── 마무리 ── */}
        <div className="mt-10 rounded-2xl bg-gradient-to-br from-violet-600 to-violet-700 p-6 sm:p-8 text-center">
          <p className="text-lg sm:text-xl font-black text-white leading-snug">
            이 차, 사기 전에 한 번 보고 가세요
          </p>
          <p className="mt-2 text-xs sm:text-sm text-violet-100 font-medium">
            평가사가 직접 가서 보고, 사진과 함께 리포트로 드립니다.
          </p>
          <Link
            href="/inspection"
            className="mt-5 inline-block px-7 py-3 rounded-xl bg-white text-violet-700 text-sm font-black hover:bg-violet-50 transition-colors"
          >
            검차 신청하기
          </Link>
        </div>
      </div>
    </main>
  );
}
