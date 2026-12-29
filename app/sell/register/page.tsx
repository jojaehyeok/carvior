'use client';

import { useState, useRef, useCallback, useEffect, Suspense } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { useSession } from 'next-auth/react';
import { CAR_OPTION_GROUPS } from '@/lib/carOptions';
import { brandLogoSlug } from '@/lib/carBrand';

// ── 상수 ──────────────────────────────────────────────
const MAX_PHOTOS = 40;
const STEPS = ['차량정보', '사진', '가격·설명', '확인'] as const;
type StepKey = 0 | 1 | 2 | 3;

const PHOTO_CATS = [
  { key: 'exterior', label: '외부 사진', emoji: '🚗', desc: '전면·측면·후면·트렁크 등 외관 전체', required: true },
  { key: 'interior', label: '내부 사진', emoji: '💺', desc: '대시보드·운전석·뒷좌석·계기판 등',   required: true },
  { key: 'extra',    label: '옵션 사진', emoji: '📷', desc: '선루프·네비·특이사항·장점 부각 사진',  required: false },
] as const;

type CatKey = typeof PHOTO_CATS[number]['key'];

const FUEL_OPTIONS = ['가솔린', '디젤', '하이브리드', 'LPG', '전기', '기타'];
const TRANS_OPTIONS = ['자동', '수동'];
const REGION_OPTIONS = ['서울', '경기도', '인천', '부산', '대구', '광주', '대전', '울산', '세종', '강원', '충북', '충남', '전북', '전남', '경북', '경남', '제주'];
const SELL_TYPES = ['일반차량', '리스승계차량', '렌트차량'] as const;
const EXCHANGE_RATE = 1350;


function fmtPhone(raw: string) {
  const d = raw.replace(/\D/g, '').slice(0, 11);
  if (d.length > 7) return `${d.slice(0,3)}-${d.slice(3,7)}-${d.slice(7)}`;
  if (d.length > 3) return `${d.slice(0,3)}-${d.slice(3)}`;
  return d;
}

/*
  단계 표시 — PC 는 왼쪽 세로 목록, 모바일은 위쪽 가로 띠.

  전에는 좁은 카드 안에 가로 탭 넷을 욱여넣어서, 지금 어디쯤 왔고 뒤에 뭐가 남았는지가
  글씨 크기 11px 로만 구분됐다. 세로로 세우면 남은 단계가 한눈에 들어오고,
  본문에 쓸 수 있는 가로 폭도 같이 넓어진다.
*/
function StepNav({ step, onJump }: { step: StepKey; onJump: (s: StepKey) => void }) {
  return (
    <nav className="hidden md:block border-r border-zinc-100 bg-zinc-50/50 py-8 px-5">
      <ol className="space-y-1">
        {STEPS.map((label, i) => {
          const current = i === step;
          const past = i < step;
          return (
            <li key={label}>
              <button
                type="button"
                onClick={() => past && onJump(i as StepKey)}
                disabled={!past}
                className={`w-full text-left pl-4 pr-3 py-2.5 rounded-lg relative transition-colors ${
                  current ? 'text-zinc-900' : past ? 'text-zinc-400 hover:text-zinc-600 hover:bg-white' : 'text-zinc-300'
                } ${past ? 'cursor-pointer' : 'cursor-default'}`}
              >
                {/* 현재 단계만 왼쪽에 굵은 바 — 레퍼런스와 같은 표시다 */}
                {current && <span className="absolute left-0 top-1.5 bottom-1.5 w-[3px] rounded-full bg-zinc-900" />}
                <span className={`text-[13px] ${current ? 'font-black' : 'font-bold'}`}>
                  {past && <span className="text-violet-500 mr-1">✓</span>}
                  {label}
                </span>
              </button>
            </li>
          );
        })}
      </ol>
    </nav>
  );
}

/** 모바일용 가로 띠 — 세로 목록을 넣을 폭이 없다. */
function StepStrip({ step }: { step: StepKey }) {
  return (
    <div className="md:hidden flex border-b border-zinc-200 bg-white">
      {STEPS.map((label, i) => (
        <div
          key={label}
          className={`flex-1 py-3 text-center text-[11px] font-bold transition-colors relative ${
            i === step ? 'text-zinc-900' : i < step ? 'text-zinc-400' : 'text-zinc-300'
          }`}
        >
          {i < step && <span className="mr-0.5 text-violet-400">✓ </span>}
          {label}
          {i === step && <div className="absolute bottom-0 left-0 right-0 h-0.5 bg-zinc-900 rounded-full" />}
        </div>
      ))}
    </div>
  );
}

/*
  대표 여섯 컷 — 정면·후면·좌측·우측·실내·계기판.

  전에는 "외부/내부/옵션" 세 상자에 아무 사진이나 쌓는 방식이었다. 그러면 올리는 쪽은
  뭘 찍어야 하는지 모르고, 보는 쪽은 매물마다 사진 순서가 달라 비교가 안 된다.
  칸을 미리 그려 두면 둘 다 풀린다 — 빈 칸이 보이면 사람은 그걸 채운다.

  칸 = 배열의 자리다(exterior[0]=정면). 자리를 따로 저장하지 않아서 드래그로 순서를
  바꿔도 두 벌이 어긋날 일이 없다.
*/
const SHOT_SLOTS = [
  { cat: 'exterior', idx: 0, label: '정면', hint: '번호판이 보이게' },
  { cat: 'exterior', idx: 1, label: '후면', hint: '트렁크까지' },
  { cat: 'exterior', idx: 2, label: '좌측', hint: '옆면 전체' },
  { cat: 'exterior', idx: 3, label: '우측', hint: '옆면 전체' },
  { cat: 'interior', idx: 0, label: '실내', hint: '운전석 쪽' },
  { cat: 'interior', idx: 1, label: '계기판', hint: '주행거리 나오게' },
] as const;

/** 빈 칸에 깔리는 차 실루엣. 방향마다 다르게 그려서 어느 면인지 바로 보이게 한다. */
function CarGhost({ kind }: { kind: '정면' | '후면' | '좌측' | '우측' | '실내' | '계기판' }) {
  const stroke = 'currentColor';
  const common = { fill: 'none', stroke, strokeWidth: 3, strokeLinecap: 'round' as const, strokeLinejoin: 'round' as const };
  return (
    <svg viewBox="0 0 160 100" className="w-full h-full text-zinc-200" aria-hidden>
      {(kind === '정면' || kind === '후면') && (
        <>
          <path {...common} d="M34 70V47c0-3 2-6 5-7l10-3c3-7 8-11 16-12h30c8 1 13 5 16 12l10 3c3 1 5 4 5 7v23" />
          <path {...common} d="M52 38h56" />
          <path {...common} d="M34 70h92" />
          <circle {...common} cx="48" cy="70" r="6" />
          <circle {...common} cx="112" cy="70" r="6" />
          {kind === '정면'
            ? <path {...common} d="M62 56h36" />
            : <path {...common} d="M58 54h14M88 54h14" />}
        </>
      )}
      {(kind === '좌측' || kind === '우측') && (
        <g transform={kind === '우측' ? 'translate(160,0) scale(-1,1)' : undefined}>
          <path {...common} d="M20 68V54c0-3 2-5 5-6l18-4 14-13c2-2 5-3 8-3h34c3 0 6 1 8 3l13 13 18 4c3 1 5 3 5 6v14" />
          <path {...common} d="M20 68h123" />
          <circle {...common} cx="48" cy="68" r="8" />
          <circle {...common} cx="116" cy="68" r="8" />
          <path {...common} d="M62 31v18M86 31v18M48 49h66" />
        </g>
      )}
      {kind === '실내' && (
        <>
          <path {...common} d="M18 78c8-26 26-40 62-40s54 14 62 40" />
          <path {...common} d="M46 78c4-14 14-22 34-22s30 8 34 22" />
          <circle {...common} cx="60" cy="52" r="12" />
          <path {...common} d="M48 52h24M60 40v24" />
          <rect {...common} x="96" y="44" width="30" height="18" rx="3" />
        </>
      )}
      {kind === '계기판' && (
        <>
          <rect {...common} x="22" y="26" width="116" height="52" rx="10" />
          <circle {...common} cx="58" cy="52" r="16" />
          <circle {...common} cx="102" cy="52" r="16" />
          <path {...common} d="M58 52l9-8M102 52l-9-8" />
        </>
      )}
    </svg>
  );
}

function ShotSlot({
  label, hint, url, busy, onPick, onClear,
}: {
  label: typeof SHOT_SLOTS[number]['label'];
  hint: string;
  url?: string;
  busy: boolean;
  onPick: (files: FileList) => void;
  onClear: () => void;
}) {
  const ref = useRef<HTMLInputElement>(null);
  return (
    <div>
      <button
        type="button"
        onClick={() => ref.current?.click()}
        disabled={busy}
        className={`relative w-full aspect-[4/3] rounded-xl border overflow-hidden transition-colors group ${
          url ? 'border-zinc-200' : 'border-dashed border-zinc-200 hover:border-violet-400 bg-zinc-50/60'
        }`}
      >
        {url ? (
          <>
            <img src={url} alt={label} className="w-full h-full object-cover" />
            <span
              role="button"
              tabIndex={-1}
              onClick={e => { e.stopPropagation(); onClear(); }}
              className="absolute top-1.5 right-1.5 w-6 h-6 rounded-full bg-black/55 text-white text-[12px] leading-6 opacity-0 group-hover:opacity-100 transition-opacity"
            >
              ×
            </span>
          </>
        ) : (
          <>
            <span className="absolute inset-0 flex items-center justify-center p-5">
              <CarGhost kind={label} />
            </span>
            <span className="absolute inset-0 flex items-center justify-center text-xl text-zinc-300 group-hover:text-violet-400 transition-colors">
              ＋
            </span>
          </>
        )}
        {busy && (
          <span className="absolute inset-0 bg-white/70 flex items-center justify-center text-[11px] font-bold text-zinc-500">
            올리는 중…
          </span>
        )}
      </button>
      <p className={`text-center text-[12px] font-bold mt-1.5 ${url ? 'text-zinc-700' : 'text-zinc-400'}`}>{label}</p>
      {!url && <p className="text-center text-[10px] text-zinc-300 mt-0.5">{hint}</p>}
      <input
        ref={ref}
        type="file"
        accept="image/*"
        className="hidden"
        onChange={e => { if (e.target.files?.length) onPick(e.target.files); e.target.value = ''; }}
      />
    </div>
  );
}

// ── 필드 래퍼 ─────────────────────────────────────────
function Field({ label, required, children, hint }: { label: string; required?: boolean; children: React.ReactNode; hint?: string }) {
  return (
    <div>
      <div className="flex items-center gap-1 mb-2.5">
        <label className="text-sm font-black text-zinc-700">{label}</label>
        {required && <span className="text-red-400 text-sm">*</span>}
      </div>
      {children}
      {hint && <p className="text-xs text-zinc-400 mt-1.5">{hint}</p>}
    </div>
  );
}

const inp = 'w-full border border-zinc-200 rounded-2xl px-5 py-4 text-base font-bold text-zinc-800 focus:outline-none focus:border-violet-500 focus:ring-4 focus:ring-violet-100 transition bg-white placeholder:font-medium placeholder:text-zinc-300';

// 금액처럼 "크게 보여야 손이 가는" 칸에만 쓴다.
const inpXl = 'w-full border border-zinc-200 rounded-2xl px-5 py-5 text-2xl font-black text-zinc-900 focus:outline-none focus:border-violet-500 focus:ring-4 focus:ring-violet-100 transition bg-white placeholder:text-lg placeholder:font-bold placeholder:text-zinc-300';

// ── 사진 업로드 카드 (드래그앤드롭 + 순서 변경) ──────────
function PhotoCard({
  cat, urls, onAdd, onRemove, onReorder, uploading,
}: {
  cat: typeof PHOTO_CATS[number];
  urls: string[];
  onAdd: (files: FileList) => void;
  onRemove: (idx: number) => void;
  onReorder: (from: number, to: number) => void;
  uploading: boolean;
}) {
  const fileRef = useRef<HTMLInputElement>(null);
  const [dropOver, setDropOver]   = useState(false);   // 파일 드롭존
  const [dragSrc,  setDragSrc]    = useState<number | null>(null);  // 재정렬 출발
  const [dragDest, setDragDest]   = useState<number | null>(null);  // 재정렬 도착
  const isReordering = useRef(false);

  // 파일 드롭존 — 내부 재정렬 드래그는 무시
  const handleZoneDragOver = (e: React.DragEvent) => {
    e.preventDefault();
    if (isReordering.current || uploading) return;
    setDropOver(true);
  };
  const handleZoneDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setDropOver(false);
    if (isReordering.current || uploading) return;
    const files = e.dataTransfer.files;
    if (files.length > 0) onAdd(files);
  };

  // 사진 아이템 재정렬
  const handleItemDragStart = (e: React.DragEvent, i: number) => {
    isReordering.current = true;
    setDragSrc(i);
    e.dataTransfer.effectAllowed = 'move';
    // 투명 고스트 제거
    const ghost = document.createElement('div');
    ghost.style.position = 'fixed';
    ghost.style.top = '-9999px';
    document.body.appendChild(ghost);
    e.dataTransfer.setDragImage(ghost, 0, 0);
    setTimeout(() => document.body.removeChild(ghost), 0);
  };
  const handleItemDragOver = (e: React.DragEvent, i: number) => {
    e.preventDefault();
    e.stopPropagation();
    if (dragSrc === null || dragSrc === i) return;
    setDragDest(i);
  };
  const handleItemDrop = (e: React.DragEvent, i: number) => {
    e.preventDefault();
    e.stopPropagation();
    if (dragSrc !== null && dragSrc !== i) onReorder(dragSrc, i);
    setDragSrc(null);
    setDragDest(null);
    isReordering.current = false;
  };
  const handleItemDragEnd = () => {
    setDragSrc(null);
    setDragDest(null);
    isReordering.current = false;
  };

  return (
    <div className="rounded-2xl border border-zinc-200 overflow-hidden bg-white">
      <div className="flex items-center justify-between px-4 py-3 border-b border-zinc-100">
        <div className="flex items-center gap-2">
          <span className="text-lg">{cat.emoji}</span>
          <div>
            <p className="text-sm font-bold text-zinc-900">{cat.label}</p>
            <p className="text-[10px] text-zinc-400">{cat.desc}</p>
          </div>
        </div>
        <span className="text-xs font-bold text-zinc-400">{urls.filter(Boolean).length}장</span>
      </div>

      <div className="p-3 space-y-2">
        {/* 사진 그리드 — 드래그로 순서 변경 */}
        {urls.filter(Boolean).length > 0 && (
          <>
            <p className="text-[10px] text-zinc-300 px-0.5">사진을 드래그해서 순서를 바꿀 수 있어요</p>
            <div className="grid grid-cols-3 gap-2">
              {/* 대표 칸을 비우면 빈 문자열이 자리만 지킨다 — 썸네일로는 그리지 않는다 */}
              {urls.map((url, i) => (!url ? null : (
                <div
                  key={url + i}
                  draggable
                  onDragStart={e => handleItemDragStart(e, i)}
                  onDragOver={e => handleItemDragOver(e, i)}
                  onDrop={e => handleItemDrop(e, i)}
                  onDragEnd={handleItemDragEnd}
                  className={`
                    relative aspect-square rounded-xl overflow-hidden bg-zinc-100 group
                    cursor-grab active:cursor-grabbing select-none transition-all
                    ${dragSrc === i ? 'opacity-30 scale-95' : ''}
                    ${dragDest === i && dragSrc !== i ? 'ring-2 ring-violet-500 scale-105' : ''}
                  `}
                >
                  <img src={url} alt="" className="w-full h-full object-cover pointer-events-none" />
                  {/* 순서 번호 */}
                  <span className="absolute top-1.5 left-1.5 w-5 h-5 bg-black/60 rounded-full flex items-center justify-center text-white text-[9px] font-black">
                    {i + 1}
                  </span>
                  {/* 이동 핸들 힌트 */}
                  <span className="absolute bottom-1.5 left-1.5 opacity-0 group-hover:opacity-100 transition-opacity">
                    <svg width="12" height="12" fill="white" viewBox="0 0 24 24"><path d="M8 6h8M8 12h8M8 18h8"/><path stroke="white" strokeWidth="2" d="M8 6h8M8 12h8M8 18h8"/></svg>
                  </span>
                  <button
                    onClick={e => { e.stopPropagation(); onRemove(i); }}
                    className="absolute top-1.5 right-1.5 w-5 h-5 bg-black/60 rounded-full flex items-center justify-center text-white text-[11px] font-bold opacity-0 group-hover:opacity-100 transition-opacity"
                  >
                    ×
                  </button>
                </div>
              )))}
            </div>
          </>
        )}

        {/* 파일 드롭존 */}
        <div
          onDragOver={handleZoneDragOver}
          onDragLeave={() => setDropOver(false)}
          onDrop={handleZoneDrop}
          onClick={() => !uploading && fileRef.current?.click()}
          className={`
            cursor-pointer rounded-xl border-2 border-dashed transition-all
            flex flex-col items-center justify-center gap-1.5 py-5
            ${uploading
              ? 'opacity-50 cursor-not-allowed border-zinc-200 bg-zinc-50'
              : dropOver
                ? 'border-violet-500 bg-violet-50 scale-[1.01]'
                : 'border-zinc-200 bg-zinc-50 hover:border-violet-400 hover:bg-violet-50'
            }
          `}
        >
          {uploading ? (
            <>
              <span className="animate-spin text-xl text-violet-500">⟳</span>
              <p className="text-xs font-bold text-violet-500">업로드 중…</p>
            </>
          ) : dropOver ? (
            <>
              <svg width="22" height="22" fill="none" stroke="#7c3aed" strokeWidth={2} viewBox="0 0 24 24">
                <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4M17 8l-5-5-5 5M12 3v12"/>
              </svg>
              <p className="text-xs font-bold text-violet-600">여기에 놓으세요</p>
            </>
          ) : (
            <>
              <svg width="22" height="22" fill="none" stroke="#a1a1aa" strokeWidth={1.8} viewBox="0 0 24 24">
                <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4M17 8l-5-5-5 5M12 3v12"/>
              </svg>
              <p className="text-xs font-semibold text-zinc-400">드래그하거나 클릭해서 추가</p>
              <p className="text-[10px] text-zinc-300">여러 장 한 번에 가능</p>
            </>
          )}
        </div>

        <input
          ref={fileRef}
          type="file"
          accept="image/*"
          multiple
          className="hidden"
          onChange={e => e.target.files && onAdd(e.target.files)}
        />
      </div>
    </div>
  );
}

// ── 메인 페이지 ───────────────────────────────────────
export default function SelfRegisterPage() {
  return (
    <Suspense fallback={null}>
      <SelfRegisterForm />
    </Suspense>
  );
}

function SelfRegisterForm() {
  const router = useRouter();
  const { status } = useSession();
  const searchParams = useSearchParams();

  useEffect(() => {
    if (status === 'unauthenticated') {
      router.replace('/login?callbackUrl=/sell/register');
    }
  }, [status, router]);

  const [step, setStep] = useState<StepKey>(0);
  const [submitting, setSubmitting] = useState(false);
  const [done, setDone] = useState(false);

  // 차량 정보 — 이미 진단 완료된(구매완료) 차량이면 마이페이지에서 차량번호를 넘겨받아 미리 채워둠
  const [carNumber, setCarNumber] = useState(() => searchParams.get('carNumber')?.trim() ?? '');
  const [ownerName, setOwnerName] = useState(() => searchParams.get('ownerName')?.trim() ?? '');
  const [looking, setLooking] = useState(false);
  // /sell 에서 이미 조회를 마치고 왔으면 여기서 또 떼지 않는다 — 원부가 한 번에 80P 다.
  const [lookupDone, setLookupDone] = useState(() => !!searchParams.get('carModel'));
  const [car, setCar] = useState({
    maker: '', model: searchParams.get('carModel')?.trim() ?? '', year: searchParams.get('year')?.trim() ?? '', trim: '',
    fuel: searchParams.get('fuel')?.trim() || '가솔린', displacement: '', transmission: '자동',
    color: searchParams.get('color')?.trim() ?? '', mileage: '',
  });

  // 사진
  const [photos, setPhotos] = useState<Record<CatKey, string[]>>({
    exterior: [], interior: [], extra: [],
  });
  const [uploading, setUploading] = useState<CatKey | null>(null);

  // 자동차등록증 OCR
  const [ocrLoading, setOcrLoading] = useState(false);
  const [ocrDone, setOcrDone] = useState(false);
  const [ocrRaw, setOcrRaw] = useState<Record<string, unknown> | null>(null);
  const ocrFileRef = useRef<HTMLInputElement>(null);

  // 가격·설명
  const [sellType, setSellType] = useState<string>('일반차량');
  const [priceKRW, setPriceKRW] = useState('');
  // 개인 직거래(정찰제)가 기본 — 중개는 무료고, 딜러 경매는 선택이다
  const [listingType, setListingType] = useState<'personal' | 'auction'>('personal');
  // "더 올리기"는 기본으로 접어 둔다(2026-12-29 유저 지시).
  // 펼쳐 두면 여섯 컷이 아래 카드에도 똑같이 또 보여서 "왜 두 번 올라갔지"가 된다.
  // 고른 갈래만 연다 — 옵션 고르듯이.
  const [openCats, setOpenCats] = useState<CatKey[]>([]);

  // 옵션 — 저장은 이름 문자열 배열이라 lib/carOptions의 표기를 그대로 쓴다
  const [options, setOptions] = useState<string[]>([]);
  const [region, setRegion] = useState('서울');
  const [contact, setContact] = useState('');
  const [description, setDescription] = useState('');
  const [memo, setMemo] = useState('');

  // ── 차량 조회 ──────────────────────────────────────
  const handleLookup = async () => {
    if (!carNumber.trim()) { alert('차량번호를 입력해주세요.'); return; }
    setLooking(true);
    try {
      const res = await fetch('/api/carinfo', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ licensePlate: carNumber.replace(/\s/g, ''), ownerName: ownerName.trim() || '조회' }),
      });
      const data = await res.json();
      if (data.errCode && data.errCode !== '0000') {
        alert('차량 정보를 찾을 수 없습니다.\n직접 입력해주세요.');
        setLookupDone(true);
        return;
      }
      // carzen API 응답 파싱 (가능한 필드 자동 반영)
      const d = data?.DATA?.[0] ?? data ?? {};
      setCar(prev => ({
        ...prev,
        maker: d.MAKER_NM || d.maker || '',
        model: d.MDL_NM || d.model || '',
        year: d.PRYE || d.year || '',
        fuel: d.FUEL_NM || d.fuel || prev.fuel,
        displacement: d.DSPL || d.displacement ? String(d.DSPL || d.displacement) : '',
        transmission: d.GRBX_NM || d.transmission || prev.transmission,
        color: d.COLOR_NM || d.color || '',
        trim: d.SPEC_NM || d.trim || '',
      }));
      setLookupDone(true);
    } catch {
      alert('조회 중 오류가 발생했습니다.\n직접 입력해주세요.');
      setLookupDone(true);
    } finally {
      setLooking(false);
    }
  };

  // ── 자동차등록증 OCR ──────────────────────────────────
  const handleOcrUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setOcrLoading(true);
    try {
      const resized = await resizeImage(file, 1200, 0.85);
      const formData = new FormData();
      formData.append('file', resized, 'registration.jpg');
      const res = await fetch('https://carvior.kr/api/v1/external/ocr/registration', {
        method: 'POST',
        body: formData,
      });
      if (!res.ok) { alert('등록증 인식에 실패했습니다. 직접 입력해주세요.'); return; }
      const data = await res.json();
      if (data.error) { alert('등록증 인식에 실패했습니다. 직접 입력해주세요.'); return; }

      setOcrRaw(data);
      if (data.plateNumber) setCarNumber(String(data.plateNumber));
      if (data.ownerName) setOwnerName(String(data.ownerName));

      const fuelMatch = ['가솔린', '디젤', '하이브리드', 'LPG', '전기', '기타'].find(
        f => data.fuelType?.includes(f)
      );
      const transMatch = ['자동', '수동'].find(t => data.transmission?.includes(t));

      setCar(prev => ({
        ...prev,
        ...(data.carBrand     && { maker: String(data.carBrand) }),
        ...(data.carName      && { model: String(data.carName) }),
        ...(data.modelYear    && { year: String(data.modelYear) }),
        ...(data.displacement && { displacement: String(data.displacement) }),
        ...(fuelMatch         && { fuel: fuelMatch }),
        ...(transMatch        && { transmission: transMatch }),
        ...(data.color        && { color: String(data.color) }),
        ...(data.mileage      && { mileage: String(data.mileage) }),
      }));
      setOcrDone(true);
    } catch {
      alert('등록증 처리 중 오류가 발생했습니다.');
    } finally {
      setOcrLoading(false);
      e.target.value = '';
    }
  };

  // ── 사진 업로드 ───────────────────────────────────
  const resizeImage = (file: File, maxPx = 1600, quality = 0.82): Promise<File> =>
    new Promise(resolve => {
      const img = new Image();
      const url = URL.createObjectURL(file);
      img.onload = () => {
        URL.revokeObjectURL(url);
        const { width, height } = img;
        const scale = Math.min(1, maxPx / Math.max(width, height));
        const w = Math.round(width * scale);
        const h = Math.round(height * scale);
        const canvas = document.createElement('canvas');
        canvas.width = w; canvas.height = h;
        canvas.getContext('2d')!.drawImage(img, 0, 0, w, h);
        canvas.toBlob(blob => {
          resolve(blob ? new File([blob], file.name, { type: 'image/jpeg' }) : file);
        }, 'image/jpeg', quality);
      };
      img.onerror = () => { URL.revokeObjectURL(url); resolve(file); };
      img.src = url;
    });

  /** 올려서 URL 만 받아 온다 — 뒤에 붙일지 특정 칸에 넣을지는 부르는 쪽이 정한다. */
  const uploadFiles = useCallback(async (catKey: CatKey, files: File[]): Promise<string[]> => {
    const urls: string[] = [];
    const requestId = `sell-${carNumber.replace(/\s/g,'') || 'unknown'}-${Date.now()}`;
    for (const raw of files) {
      const file = raw.type.startsWith('image/') ? await resizeImage(raw) : raw;
      const formData = new FormData();
      formData.append('file', file);
      formData.append('carNumber', carNumber.replace(/\s/g,'') || 'SELF');
      formData.append('category', catKey);
      formData.append('requestId', requestId);
      try {
        const res = await fetch('https://carvior.kr/api/v1/external/inspection/upload', {
          method: 'POST',
          body: formData,
        });
        const data = await res.json();
        if (data.url) urls.push(data.url);
      } catch {
        // 업로드 실패 시 스킵
      }
    }
    return urls;
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [carNumber]);

  const handlePhotoAdd = useCallback(async (catKey: CatKey, files: FileList) => {
    const current = Object.values(photos).flat().filter(Boolean).length;
    const remaining = MAX_PHOTOS - current;
    if (remaining <= 0) { alert(`사진은 최대 ${MAX_PHOTOS}장까지 등록할 수 있습니다.`); return; }

    setUploading(catKey);
    const newUrls = await uploadFiles(catKey, Array.from(files).slice(0, remaining));
    setPhotos(prev => ({ ...prev, [catKey]: [...prev[catKey], ...newUrls] }));
    // 자동 블러는 쓰지 않는다 — 개인 직거래 매물은 사는 쪽이 차량번호까지 보고 판단하는데,
    // 번호판을 가려버리면 매물을 믿기 어려워진다(차량 조회도 못 한다).
    // 개인정보가 찍힌 사진은 등록 전에 본인이 빼는 쪽으로 안내한다.
    setUploading(null);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [carNumber, photos, uploadFiles]);

  /*
    지정 칸에 한 장 — 정면·후면·좌측·우측·실내·계기판.

    칸은 곧 배열의 자리다(exterior[0]=정면 …). 앞자리가 비어 있으면 빈 문자열로
    채워 두고, 제출할 때 filter(Boolean) 으로 턴다. 자리를 따로 들고 있으면
    드래그로 순서를 바꿨을 때 두 벌이 어긋난다.
  */
  const handleSlotUpload = useCallback(async (catKey: CatKey, idx: number, files: FileList) => {
    const file = files[0];
    if (!file) return;
    setUploading(catKey);
    const [url] = await uploadFiles(catKey, [file]);
    if (url) {
      setPhotos(prev => {
        const arr = [...prev[catKey]];
        while (arr.length <= idx) arr.push('');
        arr[idx] = url;
        return { ...prev, [catKey]: arr };
      });
    }
    setUploading(null);
  }, [uploadFiles]);

  const handlePhotoRemove = (catKey: CatKey, idx: number) => {
    setPhotos(prev => ({ ...prev, [catKey]: prev[catKey].filter((_, i) => i !== idx) }));
  };

  const handlePhotoReorder = (catKey: CatKey, from: number, to: number) => {
    setPhotos(prev => {
      const arr = [...prev[catKey]];
      const [moved] = arr.splice(from, 1);
      arr.splice(to, 0, moved);
      return { ...prev, [catKey]: arr };
    });
  };

  // ── 스텝 이동 ─────────────────────────────────────
  const goNext = () => {
    if (step === 0) {
      if (!carNumber.trim()) { alert('차량번호를 입력해주세요.'); return; }
      if (!car.mileage) { alert('주행거리를 입력해주세요.'); return; }
    }
    if (step === 2) {
      if (!priceKRW || Number(priceKRW) <= 0) { alert('판매가를 입력해주세요.'); return; }
      if (!contact.trim()) { alert('연락처를 입력해주세요.'); return; }
    }
    setStep(prev => Math.min(3, prev + 1) as StepKey);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const goBack = () => {
    setStep(prev => Math.max(0, prev - 1) as StepKey);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  // ── 최종 제출 ─────────────────────────────────────
  const handleSubmit = async () => {
    setSubmitting(true);
    try {
      const body = {
        carNumber: carNumber.replace(/\s/g,''),
        titleKo: `${car.maker} ${car.model}${car.trim ? ' ' + car.trim : ''}`.trim() || carNumber,
        titleEn: `${car.maker} ${car.model}`.trim(),
        trim: car.trim,
        year: Number(car.year) || new Date().getFullYear(),
        mileage: Number(car.mileage.replace(/,/g,'')) || 0,
        fuel: car.fuel,
        displacement: car.displacement,
        transmission: car.transmission,
        color: car.color,
        colorKo: car.color,
        accident: false,
        listingType,
        // 개인 직거래는 이 가격이 그대로 매물에 붙는다(정찰제).
        // 경매는 priceKRW가 "판매자 희망가(참고용)"라 askingPrice를 안 쓴다.
        askingPrice: listingType === 'personal' ? Number(priceKRW) * 10000 : null,
        priceKRW: Number(priceKRW) * 10000,
        priceUSD: Math.round(Number(priceKRW) * 10000 / EXCHANGE_RATE),
        category: 'SUV',
        region,
        hasReport: false,
        location: 'Korea',
        doors: 5, seats: 5,
        inspectedAt: new Date().toISOString().split('T')[0],
        registeredAt: new Date().toISOString(),
        status: 'pending',
        // 빈 칸(채우지 않은 대표 컷)은 자리만 지키던 빈 문자열이라 여기서 턴다
        photos: Object.fromEntries(
          Object.entries(photos).map(([k, v]) => [k, (v as string[]).filter(Boolean)]),
        ),
        specs: [
          { label: 'Year', value: String(car.year) },
          { label: 'Mileage', value: `${Number(car.mileage.replace(/,/g,'')).toLocaleString()} KM` },
          { label: 'Fuel', value: car.fuel },
          { label: 'Transmission', value: car.transmission },
          { label: 'Color', value: car.color },
          { label: 'Displacement', value: car.displacement },
        ].filter(s => s.value),
        options,
        adminMemo: `[셀프등록] 판매구분:${sellType} / 연락처:${contact} / 설명:${description}\n${memo}`,
        // 내차팔기로 들어온 차는 내수 판으로 간다. 수출·폐차는 /export-scrap 쪽이다.
        saleType: 'domestic',
        selfRegistered: true,
        sellerContact: contact,
        // 자동차관리법 시행규칙 제144조의3 — 등록증 스캔 시 이미 파싱해둔 원본을 그대로 전달해
        // 백엔드가 3년 보관용 컴플라이언스 기록을 남길 수 있게 함
        registrationOcr: ocrRaw ?? undefined,
      };
      const res = await fetch('/api/admin/store-items', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      });
      if (!res.ok) {
        const err = await res.json();
        alert(err.message ?? err.error ?? '등록 실패. 다시 시도해주세요.');
        return;
      }
      setDone(true);
    } finally {
      setSubmitting(false);
    }
  };

  // ── 완료 화면 ─────────────────────────────────────
  if (done) {
    return (
      <div className="min-h-screen bg-white flex flex-col items-center justify-center px-6 text-center">
        <div className="w-16 h-16 rounded-full bg-violet-100 flex items-center justify-center mx-auto mb-5">
          <svg width="28" height="28" fill="none" stroke="#7c3aed" strokeWidth={2.5} viewBox="0 0 24 24"><polyline points="20 6 9 17 4 12"/></svg>
        </div>
        <h1 className="text-2xl font-black text-zinc-900 mb-2">등록 완료!</h1>
        <p className="text-zinc-500 text-sm leading-relaxed mb-3">
          매물이 접수되었습니다.<br />
          1~2 영업일 내 카비어 검토 후 스토어에 노출됩니다.
        </p>
        <div className="bg-green-50 border border-green-100 rounded-2xl px-5 py-4 text-xs text-green-800 text-left mb-8 max-w-sm w-full">
          <p className="font-extrabold mb-1.5">등록 접수 완료</p>
          <p>별도 납부 없이 바로 검토가 시작됩니다.<br />
          문의: <span className="font-bold">070-4138-2017</span></p>
        </div>
        <div className="flex gap-3 w-full max-w-sm">
          <button onClick={() => router.push('/buy')} className="flex-1 py-3.5 rounded-xl border border-zinc-200 text-sm font-semibold text-zinc-600">
            매물 보기
          </button>
          <button onClick={() => router.push('/')} className="flex-1 py-3.5 rounded-xl bg-violet-600 text-white text-sm font-bold">
            홈으로
          </button>
        </div>
      </div>
    );
  }

  const totalPhotos = Object.values(photos).flat().filter(Boolean).length;

  /*
    차량 제목 — 조회가 끝나면 상단에 브랜드 로고와 함께 차 이름이 박힌다.

    전에는 네 단계 내내 "셀프등록" 넉 자만 떠 있어서, 지금 어느 차를 올리는 중인지
    위에서 확인할 방법이 없었다. 사진을 스무 장 올리다 보면 그게 생각보다 불안하다.
  */
  const carTitle = [car.maker, car.model, car.trim].filter(Boolean).join(' ').trim();
  const logoSlug = brandLogoSlug(car.maker || car.model);

  return (
    <div className="min-h-screen bg-zinc-100">
      {/* ── 차량 헤더 ─────────────────────────────── */}
      <div className="bg-white border-b border-zinc-200 sticky top-0 z-30">
        <div className="max-w-5xl mx-auto px-4 md:px-6 py-3.5 flex items-center gap-3">
          <button
            onClick={() => step === 0 ? router.back() : goBack()}
            className="w-8 h-8 -ml-1 flex items-center justify-center text-zinc-400 hover:text-zinc-700 shrink-0"
            aria-label="뒤로"
          >
            ←
          </button>
          {logoSlug && (
            <img
              src={`/brand-logos/${logoSlug}.png`}
              alt=""
              className="h-6 w-auto object-contain shrink-0"
              onError={e => { (e.currentTarget as HTMLImageElement).style.display = 'none'; }}
            />
          )}
          <h1 className="text-[15px] md:text-base font-black text-zinc-900 truncate">
            {carTitle || '셀프등록'}
          </h1>
          {carTitle && car.year && (
            <span className="text-[12px] font-bold text-zinc-400 shrink-0">{car.year}년</span>
          )}
        </div>
      </div>

      <div className="max-w-5xl mx-auto md:px-6 md:py-8">
        <div className="bg-white md:rounded-2xl md:border md:border-zinc-200 md:shadow-sm overflow-hidden">
          <StepStrip step={step} />

          <div className="grid md:grid-cols-[190px_1fr]">
            <StepNav step={step} onJump={setStep} />

            <div className="min-w-0">
      <div className="md:min-h-[520px]">
      {/* ══ STEP 0: 차량정보 ══════════════════════════ */}
      {step === 0 && (
        <div className="px-4 md:px-8 py-5 md:py-8 space-y-5 w-full">

          {/* 자동차등록증 스캔 */}
          {ocrDone ? (
            <div className="space-y-2">
              <div className="flex items-center gap-3 bg-green-50 border border-green-200 rounded-2xl px-4 py-3">
                <div className="w-9 h-9 bg-green-100 rounded-xl flex items-center justify-center flex-shrink-0">
                  <svg width="18" height="18" fill="none" stroke="#16a34a" strokeWidth={2.5} viewBox="0 0 24 24"><polyline points="20 6 9 17 4 12"/></svg>
                </div>
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-bold text-green-800">등록증 스캔 완료</p>
                  <p className="text-[11px] text-green-600">아래 정보를 확인·수정해주세요</p>
                </div>
                <button onClick={() => setOcrDone(false)} className="text-zinc-400 text-lg leading-none px-1">×</button>
              </div>
              {ocrRaw && (
                <div className="bg-zinc-900 rounded-2xl p-4 text-[11px] font-mono overflow-x-auto">
                  <p className="text-zinc-400 mb-2 font-sans font-bold text-xs">OCR 원시 결과</p>
                  {Object.entries(ocrRaw).map(([k, v]) => (
                    <div key={k} className="flex gap-2 py-0.5 border-b border-zinc-800 last:border-0">
                      <span className="text-violet-400 shrink-0 w-36">{k}</span>
                      <span className="text-green-300 break-all">{v == null ? <span className="text-zinc-600">null</span> : String(v)}</span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          ) : ocrLoading ? (
            <div className="bg-violet-600 rounded-2xl px-4 py-4 flex items-center gap-3">
              <div className="w-9 h-9 bg-white/20 rounded-xl flex items-center justify-center flex-shrink-0">
                <span className="animate-spin text-white text-xl">⟳</span>
              </div>
              <div>
                <p className="text-sm font-bold text-white">등록증 분석 중…</p>
                <p className="text-[11px] text-violet-200">차량 정보를 읽고 있어요</p>
              </div>
            </div>
          ) : (
            <button
              onClick={() => ocrFileRef.current?.click()}
              className="w-full bg-violet-600 hover:bg-violet-500 active:scale-[0.98] text-white rounded-2xl px-4 py-4 flex items-center gap-3 transition-all"
            >
              <div className="w-9 h-9 bg-white/20 rounded-xl flex items-center justify-center flex-shrink-0">
                <svg width="20" height="20" fill="none" stroke="white" strokeWidth={2} viewBox="0 0 24 24">
                  <path d="M3 7V5a2 2 0 0 1 2-2h2M17 3h2a2 2 0 0 1 2 2v2M21 17v2a2 2 0 0 1-2 2h-2M7 21H5a2 2 0 0 1-2-2v-2"/>
                  <rect x="7" y="7" width="10" height="10" rx="1"/>
                </svg>
              </div>
              <div className="text-left flex-1">
                <p className="text-sm font-extrabold">자동차등록증 스캔</p>
                <p className="text-[11px] text-violet-200 mt-0.5">사진 1장으로 차량 정보 자동 입력</p>
              </div>
              <svg width="18" height="18" fill="none" stroke="white" strokeWidth={2.5} viewBox="0 0 24 24"><path d="M9 18l6-6-6-6"/></svg>
            </button>
          )}
          <input
            ref={ocrFileRef}
            type="file"
            accept="image/*"
            className="hidden"
            onChange={handleOcrUpload}
          />

          {/* 차량번호 조회 */}
          <div className="bg-white rounded-2xl p-4 shadow-sm border border-zinc-100">
            <p className="text-xs font-bold text-violet-600 uppercase tracking-widest mb-3">차량번호로 자동 조회</p>
            <div className="space-y-3">
              <Field label="차량번호" required>
                <input
                  value={carNumber}
                  onChange={e => setCarNumber(e.target.value.toUpperCase())}
                  placeholder="예: 12가3456"
                  className={inp}
                />
              </Field>
              <Field label="소유자 이름" hint="조회 정확도를 높이기 위해 입력하면 좋아요 (선택)">
                <input
                  value={ownerName}
                  onChange={e => setOwnerName(e.target.value)}
                  placeholder="예: 홍길동"
                  className={inp}
                />
              </Field>
              <button
                onClick={handleLookup}
                disabled={looking || !carNumber.trim()}
                className="w-full py-3 bg-zinc-900 hover:bg-zinc-700 disabled:opacity-40 text-white text-sm font-bold rounded-xl transition-colors flex items-center justify-center gap-2"
              >
                {looking ? <><span className="animate-spin">⟳</span> 조회 중…</> : '🔍 차량정보 조회'}
              </button>
            </div>
          </div>

          {/* 차량 상세 정보 */}
          <div className="bg-white rounded-2xl p-4 shadow-sm border border-zinc-100">
            <p className="text-xs font-bold text-zinc-500 uppercase tracking-widest mb-3">
              {lookupDone ? '✅ 조회 완료 — 확인 후 수정 가능' : '직접 입력'}
            </p>
            <div className="space-y-3">
              <div className="grid grid-cols-2 gap-3">
                <Field label="제조사">
                  <input value={car.maker} onChange={e => setCar(p=>({...p,maker:e.target.value}))} placeholder="예: 기아" className={inp} />
                </Field>
                <Field label="모델">
                  <input value={car.model} onChange={e => setCar(p=>({...p,model:e.target.value}))} placeholder="예: 스포티지" className={inp} />
                </Field>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <Field label="연식">
                  <input value={car.year} onChange={e => setCar(p=>({...p,year:e.target.value}))} placeholder="예: 2021" className={inp} />
                </Field>
                <Field label="주행거리 (km)" required>
                  <input
                    value={car.mileage}
                    onChange={e => setCar(p=>({...p,mileage:e.target.value.replace(/[^0-9]/g,'')}))}
                    placeholder="예: 35000"
                    inputMode="numeric"
                    className={inp}
                  />
                </Field>
              </div>
              <Field label="트림 / 등급">
                <input value={car.trim} onChange={e => setCar(p=>({...p,trim:e.target.value}))} placeholder="예: 노블레스 그래비티" className={inp} />
              </Field>
              <div className="grid grid-cols-2 gap-3">
                <Field label="연료">
                  <select value={car.fuel} onChange={e => setCar(p=>({...p,fuel:e.target.value}))} className={inp}>
                    {FUEL_OPTIONS.map(o=><option key={o}>{o}</option>)}
                  </select>
                </Field>
                <Field label="변속기">
                  <select value={car.transmission} onChange={e => setCar(p=>({...p,transmission:e.target.value}))} className={inp}>
                    {TRANS_OPTIONS.map(o=><option key={o}>{o}</option>)}
                  </select>
                </Field>
              </div>
              <Field label="배기량">
                <input value={car.displacement} onChange={e => setCar(p=>({...p,displacement:e.target.value}))} placeholder="예: 1998cc" className={inp} />
              </Field>
              <Field label="색상">
                {(() => {
                  const COLORS = [
                    { ko: '흰색',    hex: '#F5F5F5' },
                    { ko: '검정',    hex: '#1A1A1A' },
                    { ko: '은색',    hex: '#C8C8C8' },
                    { ko: '회색',    hex: '#787878' },
                    { ko: '빨간색',  hex: '#CC2222' },
                    { ko: '파란색',  hex: '#1A52CC' },
                    { ko: '남색',    hex: '#0A1F6A' },
                    { ko: '하늘색',  hex: '#5BA3D9' },
                    { ko: '초록색',  hex: '#2A7A35' },
                    { ko: '베이지',  hex: '#D4B896' },
                    { ko: '갈색',    hex: '#6B4226' },
                    { ko: '노란색',  hex: '#F5C518' },
                    { ko: '주황색',  hex: '#E67E22' },
                    { ko: '보라색',  hex: '#7D3C98' },
                  ];
                  return (
                    <div className="space-y-2">
                      {/*
                        색 이름을 칩 밑에 적는다. 전에는 동그라미만 열넷이 깔려서
                        "은색"과 "회색", "남색"과 "파란색"을 눈으로 구분해 고르라는 화면이었다.
                      */}
                      <div className="flex flex-wrap gap-x-3 gap-y-2.5">
                        {COLORS.map(c => {
                          const on = car.color === c.ko;
                          return (
                            <button
                              key={c.ko}
                              type="button"
                              onClick={() => setCar(p => ({ ...p, color: on ? '' : c.ko }))}
                              className="flex flex-col items-center gap-1 w-11 group"
                            >
                              <span
                                className={`w-9 h-9 rounded-full border transition-all ${
                                  on
                                    ? 'border-zinc-900 ring-2 ring-offset-2 ring-zinc-900 scale-105'
                                    : 'border-zinc-200 group-hover:border-zinc-400'
                                }`}
                                style={{ backgroundColor: c.hex }}
                              />
                              <span className={`text-[10px] leading-none ${on ? 'font-black text-zinc-900' : 'font-medium text-zinc-400'}`}>
                                {c.ko}
                              </span>
                            </button>
                          );
                        })}
                      </div>
                      {car.color && (
                        <div className="flex items-center gap-2 pt-1">
                          <span className="text-xs text-zinc-500">선택:</span>
                          <span className="text-xs font-bold text-zinc-700">{car.color}</span>
                          <button type="button" onClick={() => setCar(p=>({...p,color:''}))} className="text-[10px] text-zinc-400 hover:text-zinc-600">✕</button>
                        </div>
                      )}
                      <input
                        value={car.color}
                        onChange={e => setCar(p=>({...p,color:e.target.value}))}
                        placeholder="직접 입력"
                        className={`${inp} text-xs py-2`}
                      />
                    </div>
                  );
                })()}
              </Field>
            </div>
          </div>
        </div>
      )}

      {/* ══ STEP 1: 사진 ════════════════════════════ */}
      {step === 1 && (
        <div className="px-4 md:px-8 py-5 md:py-8 space-y-4 w-full">
          <div className="flex items-end justify-between">
            <div>
              <h2 className="text-lg md:text-xl font-black text-zinc-900">차량 사진등록</h2>
              <p className="text-[13px] text-zinc-400 mt-1">
                아래 여섯 컷만 채워도 충분합니다. 많을수록 문의가 빨리 붙습니다.
              </p>
            </div>
            <span className="text-xs font-bold text-zinc-400 shrink-0">
              총 <strong className="text-zinc-700">{totalPhotos}</strong>장 / 최대 {MAX_PHOTOS}장
            </span>
          </div>

          {/* 대표 여섯 컷 — 빈 칸이 보이면 사람은 그걸 채운다 */}
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3">
            {SHOT_SLOTS.map(slot => (
              <ShotSlot
                key={slot.label}
                label={slot.label}
                hint={slot.hint}
                url={photos[slot.cat][slot.idx] || undefined}
                busy={uploading === slot.cat}
                onPick={files => handleSlotUpload(slot.cat, slot.idx, files)}
                onClear={() => setPhotos(prev => {
                  const arr = [...prev[slot.cat]];
                  arr[slot.idx] = '';
                  return { ...prev, [slot.cat]: arr };
                })}
              />
            ))}
          </div>

          <div className="bg-blue-50 border border-blue-100 rounded-xl px-3.5 py-2.5 text-[11px] text-blue-700 leading-relaxed">
            번호판은 가리지 않으셔도 됩니다 — 사는 분이 차량 조회로 확인하는 자리입니다.
            다만 <strong>얼굴·주소·서류가 찍힌 사진은 올리기 전에 빼 주세요.</strong>
          </div>

          <div className="pt-4 border-t border-zinc-100">
            <h3 className="text-lg font-black text-zinc-900 mb-1">더 올리기</h3>
            <p className="text-[13px] text-zinc-400 mb-4">
              휠·타이어·엔진룸·옵션·흠집 등 보여 주고 싶은 곳만 골라서 추가하세요.
            </p>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
              {PHOTO_CATS.map(cat => {
                const on = openCats.includes(cat.key);
                const count = photos[cat.key].filter(Boolean).length;
                return (
                  <button
                    key={cat.key}
                    type="button"
                    onClick={() =>
                      setOpenCats(prev => (on ? prev.filter(k => k !== cat.key) : [...prev, cat.key]))
                    }
                    className={`flex items-center gap-3 text-left px-4 py-4 rounded-2xl border-2 transition ${
                      on ? 'border-violet-500 bg-violet-50' : 'border-zinc-200 bg-white hover:border-zinc-300'
                    }`}
                  >
                    <span className="text-2xl leading-none shrink-0">{cat.emoji}</span>
                    <span className="min-w-0 flex-1">
                      <span className={`block text-sm font-black ${on ? 'text-violet-700' : 'text-zinc-700'}`}>
                        {cat.label}
                      </span>
                      <span className="block text-[11px] text-zinc-400 mt-0.5">
                        {count > 0 ? `${count}장 올림` : '눌러서 추가'}
                      </span>
                    </span>
                    <span
                      className={`shrink-0 text-lg font-black transition ${
                        on ? 'text-violet-600 rotate-45' : 'text-zinc-300'
                      }`}
                    >
                      +
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          {PHOTO_CATS.filter(cat => openCats.includes(cat.key)).map(cat => (
            <PhotoCard
              key={cat.key}
              cat={cat}
              urls={photos[cat.key]}
              uploading={uploading === cat.key}
              onAdd={files => handlePhotoAdd(cat.key, files)}
              onRemove={idx => handlePhotoRemove(cat.key, idx)}
              onReorder={(from, to) => handlePhotoReorder(cat.key, from, to)}
            />
          ))}
          {photos.exterior.filter(Boolean).length === 0 && (
            <div className="bg-amber-50 border border-amber-100 rounded-2xl px-4 py-3 text-xs text-amber-700">
              외관 사진은 필수입니다. 전면·측면·후면을 촬영해주세요.
            </div>
          )}
        </div>
      )}

      {/* ══ STEP 2: 가격·설명 ════════════════════════ */}
      {step === 2 && (
        <div className="px-4 md:px-8 py-5 md:py-8 space-y-5 w-full">
          <div className="bg-white rounded-3xl p-5 md:p-7 shadow-sm border border-zinc-100 space-y-6">
            <h2 className="text-lg md:text-xl font-black text-zinc-900">판매 정보</h2>

            {/* 거래 방식 — 개인 직거래가 기본. 둘은 보는 사람이 다르다.
                개인 직거래는 누구나 보는 /market에 올라가고, 딜러 경매는 승인된 딜러만 본다. */}
            <Field label="어떻게 파실래요?">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {([
                  {
                    key: 'personal' as const,
                    title: '개인에게 직접 팔기',
                    desc: '내가 정한 가격으로 올려요. 중개 수수료 없이 무료예요.',
                  },
                  {
                    key: 'auction' as const,
                    title: '딜러들에게 입찰받기',
                    desc: '승인된 딜러들이 가격을 제시해요. 빠르게 팔고 싶을 때 좋아요.',
                  },
                ]).map(opt => (
                  <button
                    key={opt.key}
                    onClick={() => setListingType(opt.key)}
                    className={`relative text-left p-5 rounded-2xl border-2 transition ${
                      listingType === opt.key
                        ? 'bg-violet-50 border-violet-500 shadow-sm'
                        : 'bg-white border-zinc-200 hover:border-zinc-300'
                    }`}
                  >
                    {/* 고른 칸은 한눈에 — 테두리만으로는 둘 다 비슷해 보인다 */}
                    <span
                      className={`absolute top-4 right-4 w-6 h-6 rounded-full grid place-items-center text-white text-xs font-black transition ${
                        listingType === opt.key ? 'bg-violet-600' : 'bg-zinc-200'
                      }`}
                    >
                      ✓
                    </span>
                    <p className={`text-base font-black pr-8 ${listingType === opt.key ? 'text-violet-700' : 'text-zinc-800'}`}>
                      {opt.title}
                    </p>
                    <p className="text-[13px] text-zinc-500 mt-1.5 leading-relaxed">{opt.desc}</p>
                  </button>
                ))}
              </div>
            </Field>

            <Field label="판매 구분">
              <div className="grid grid-cols-3 gap-2.5">
                {SELL_TYPES.map(t => (
                  <button
                    key={t}
                    onClick={() => setSellType(t)}
                    className={`flex-1 py-4 rounded-2xl text-sm font-black border-2 transition ${
                      sellType === t
                        ? 'bg-violet-600 border-violet-600 text-white shadow-sm'
                        : 'border-zinc-200 text-zinc-500 bg-white hover:border-zinc-300'
                    }`}
                  >
                    {t}
                  </button>
                ))}
              </div>
            </Field>

            <Field label={listingType === 'personal' ? "판매 가격 (이 금액으로 올라가요)" : "희망 판매가 (딜러 참고용)"} required>
              <div className="relative">
                <input
                  type="number"
                  value={priceKRW}
                  onChange={e => setPriceKRW(e.target.value)}
                  placeholder="예: 2500"
                  inputMode="numeric"
                  className={`${inpXl} pr-20`}
                />
                <span className="absolute right-5 top-1/2 -translate-y-1/2 text-zinc-400 text-base font-black pointer-events-none">만원</span>
              </div>
              {Number(priceKRW) > 0 && (
                <p className="text-sm text-violet-600 font-black mt-2">
                  = {Number(priceKRW).toLocaleString()}만원 ({(Number(priceKRW) * 10000).toLocaleString()}원)
                </p>
              )}
            </Field>

            <Field label="지역">
              <select value={region} onChange={e => setRegion(e.target.value)} className={inp}>
                {REGION_OPTIONS.map(o => <option key={o}>{o}</option>)}
              </select>
            </Field>
          </div>

          {/* 옵션 — 사는 쪽이 제일 많이 묻는 항목이라 안 적으면 문의가 그만큼 늘어난다 */}
          <div className="bg-white rounded-3xl p-5 md:p-7 shadow-sm border border-zinc-100 space-y-7">
            <div className="flex items-end justify-between gap-3">
              <div>
                <h2 className="text-lg md:text-xl font-black text-zinc-900">옵션</h2>
                <p className="text-[13px] text-zinc-400 mt-1">해당하는 것만 눌러주세요. 안 고르셔도 등록됩니다.</p>
              </div>
              <span
                className={`shrink-0 text-sm font-black px-3.5 py-2 rounded-full ${
                  options.length > 0 ? 'bg-violet-600 text-white' : 'bg-zinc-100 text-zinc-400'
                }`}
              >
                {options.length}개 선택
              </span>
            </div>

            {/* 칩을 빽빽하게 늘어놓으면 글자가 작아져서 손가락으로 못 누른다.
                한 칸을 크게 잡고 체크를 붙였다 — 고른 게 눈에 바로 들어온다. */}
            {CAR_OPTION_GROUPS.map(g => {
              const picked = g.options.filter(o => options.includes(o)).length;
              return (
                <div key={g.key}>
                  <div className="flex items-center gap-2 mb-3">
                    <p className="text-base font-black text-zinc-800">{g.label}</p>
                    {picked > 0 && (
                      <span className="text-xs font-black text-violet-600 bg-violet-50 px-2 py-0.5 rounded-full">
                        {picked}
                      </span>
                    )}
                  </div>
                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
                    {g.options.map(o => {
                      const on = options.includes(o);
                      return (
                        <button
                          key={o}
                          type="button"
                          onClick={() =>
                            setOptions(prev => (on ? prev.filter(v => v !== o) : [...prev, o]))
                          }
                          className={`flex items-center gap-2.5 text-left px-3.5 py-3.5 rounded-2xl border-2 transition ${
                            on
                              ? 'border-violet-500 bg-violet-50'
                              : 'border-zinc-200 bg-white hover:border-zinc-300'
                          }`}
                        >
                          <span
                            className={`shrink-0 w-5 h-5 rounded-md grid place-items-center text-[11px] font-black transition ${
                              on ? 'bg-violet-600 text-white' : 'bg-zinc-100 text-transparent'
                            }`}
                          >
                            ✓
                          </span>
                          <span className={`text-[13px] font-bold leading-snug ${on ? 'text-violet-700' : 'text-zinc-600'}`}>
                            {o}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              );
            })}
          </div>

          <div className="bg-white rounded-2xl p-4 shadow-sm border border-zinc-100 space-y-4">
            <p className="text-xs font-bold text-zinc-500 uppercase tracking-widest">판매자 정보</p>

            <Field label="연락처" required>
              <input
                type="tel"
                value={contact}
                onChange={e => setContact(fmtPhone(e.target.value))}
                placeholder="010-0000-0000"
                inputMode="numeric"
                className={inp}
              />
            </Field>

            <Field label="차량 설명글" hint="사고 여부, 관리 상태, 판매 이유, 특이사항 등">
              <textarea
                value={description}
                onChange={e => setDescription(e.target.value)}
                rows={5}
                placeholder={`▶ 차량설명\n- 관리상태:\n- 내/외관:\n\n▶ 판매이유:\n▶ 문의방법:`}
                className={`${inp} resize-none`}
              />
            </Field>

            <Field label="관리자 전달 메모" hint="내부 참고용 (외부 미노출)">
              <textarea
                value={memo}
                onChange={e => setMemo(e.target.value)}
                rows={2}
                placeholder="검토자에게 전달할 내용"
                className={`${inp} resize-none`}
              />
            </Field>
          </div>
        </div>
      )}

      {/* ══ STEP 3: 확인 ═════════════════════════════ */}
      {step === 3 && (
        <div className="px-4 md:px-8 py-5 md:py-8 space-y-5 w-full">
          {/* 등록 요약 */}
          <div className="bg-white rounded-2xl p-4 shadow-sm border border-zinc-100">
            <p className="text-xs font-bold text-zinc-500 uppercase tracking-widest mb-3">등록 정보 확인</p>
            <div className="space-y-2.5">
              {[
                { label: '차량번호', value: carNumber },
                { label: '차량', value: `${car.maker} ${car.model} ${car.trim}`.trim() },
                { label: '연식', value: car.year ? `${car.year}년` : '-' },
                { label: '주행거리', value: car.mileage ? `${Number(car.mileage).toLocaleString()} km` : '-' },
                { label: '연료', value: car.fuel },
                { label: '변속기', value: car.transmission },
                { label: '색상', value: car.color || '-' },
                { label: '판매구분', value: sellType },
                { label: '희망 판매가', value: Number(priceKRW) > 0 ? `${Number(priceKRW).toLocaleString()}만원` : '-' },
                { label: '지역', value: region },
                { label: '연락처', value: contact },
                { label: '사진', value: `총 ${totalPhotos}장` },
              ].map(({ label, value }) => (
                <div key={label} className="flex items-center gap-3">
                  <span className="text-xs text-zinc-400 w-20 flex-shrink-0">{label}</span>
                  <span className="text-sm font-semibold text-zinc-800">{value}</span>
                </div>
              ))}
            </div>
          </div>

          {/* 이용요금 */}
          <div className="bg-zinc-950 rounded-2xl p-5">
            <p className="text-zinc-500 text-[10px] font-bold uppercase tracking-widest mb-2">이용 요금</p>
            <div className="flex items-baseline gap-3 mb-1">
              <span className="text-white text-3xl font-black tabular-nums">
                0<span className="text-base font-bold text-zinc-400">원</span>
              </span>
            </div>
            <p className="text-zinc-500 text-xs">딜러 수수료도 없음</p>
          </div>

          <div className="bg-green-50 border border-green-100 rounded-2xl px-4 py-3.5 text-xs text-green-800 leading-relaxed">
            등록비 없이 신청할 수 있습니다.<br />
            등록 신청 후 <strong>1~2 영업일 내</strong> 검토를 거쳐 스토어에 노출됩니다.
          </div>

          <button
            onClick={handleSubmit}
            disabled={submitting}
            className="w-full py-4 bg-violet-600 hover:bg-violet-500 disabled:opacity-50 text-white font-extrabold text-base rounded-2xl transition-all"
          >
            {submitting ? '등록 중…' : '매물 등록 신청하기'}
          </button>
        </div>
      )}

      </div>

      {/* ── 하단 단계 이동 ──────────────────────────
          레퍼런스처럼 왼쪽에 이전 단계, 오른쪽에 다음 단계를 둔다. 가운데 꽉 찬
          보라 막대 하나보다, 어디서 왔고 어디로 가는지가 버튼에 적혀 있는 편이 낫다. */}
      {step < 3 && (
        <div className="bg-white border-t border-zinc-100 px-4 md:px-8 py-4 safe-area-bottom flex items-center gap-3">
          {step > 0 ? (
            <button
              onClick={goBack}
              className="inline-flex items-center gap-2 px-5 py-3.5 rounded-xl border border-zinc-200 text-[13px] font-bold text-zinc-600 hover:border-zinc-400 transition-colors"
            >
              <span className="text-zinc-400">‹</span> {STEPS[step - 1]}
            </button>
          ) : <span />}

          <button
            onClick={goNext}
            disabled={step === 1 && uploading !== null}
            className="ml-auto inline-flex items-center gap-2 bg-zinc-900 hover:bg-zinc-800 disabled:opacity-40 text-white font-black text-[13px] px-7 py-3.5 rounded-xl transition-colors"
          >
            {step === 1 ? `${STEPS[step + 1]} (사진 ${totalPhotos}장)` : STEPS[step + 1]}
            <span className="text-white/60">›</span>
          </button>
        </div>
      )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
