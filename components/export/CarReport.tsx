'use client';

/**
 * 조회 결과 — 리포트 한 장.
 *
 * 세 칸이다. 왼쪽은 이 차가 뭔지, 가운데는 이력, 오른쪽은 값이다.
 *
 * 오른쪽 칸이 이 제품의 자리다. 남들은 거기에 "AI 시세"를 넣는데, 그건 결국 남의
 * 매물 호가를 평균 낸 값이다. 우리는 같은 차종을 실제로 몇 대 진단했고 그 차들의
 * 평균 주행거리가 얼마였는지를 넣는다 — 우리가 직접 본 차들이고, 그 수치를 가진
 * 곳이 우리뿐이다. 진단 이력이 없는 차종이면 그 칸은 통째로 숨긴다. 억지로 채우면
 * 다른 숫자까지 같이 의심받는다.
 *
 * ⚠ 주행거리·사고 보험처리 내역은 여기 없다. 그건 통합이력(488P·간편인증)에만 있다.
 *   없는 줄을 "정보 없음"으로라도 깔아 두면 빈 표처럼 보여서, 아예 빼고 아래쪽에서
 *   검차로 안내한다.
 */

import { useEffect, useMemo, useState } from 'react';
import type { CarModel } from './CarPicker';
import type { Quick, Vehicle } from './useLookup';

const API = process.env.NEXT_PUBLIC_API_ENDPOINT || 'https://carvior.kr/api/v1';

interface Props {
  carNumber: string;
  owner: string;
  vehicle: Vehicle | null;
  quick: Quick | null;
  onNext: () => void;
  onManual: () => void;
  /** 오른쪽 아래 상자 문구. 수출과 내차팔기가 같은 리포트를 쓰고 끝만 갈라진다. */
  cta?: { kicker?: string; title: string; desc: string; label: string };
  manualLabel?: string;
  /** 전에 받아 둔 표를 꺼내 준 경우, 그 조회 일자. */
  cachedAt?: string | null;
}

const EXPORT_CTA = {
  kicker: '다음 단계',
  title: '수출업자·폐차업체\n견적을 모아 드립니다',
  desc: '조회한 차량 정보가 그대로 넘어갑니다. 신청은 무료이고, 파실지는 견적을 보고 정하시면 됩니다.',
  label: '무료 견적 받기 ›',
};

export default function CarReport({
  carNumber, owner, vehicle, quick, onNext, onManual,
  cta = EXPORT_CTA, manualLabel = '다른 차예요 · 직접 고를게요', cachedAt = null,
}: Props) {
  const [models, setModels] = useState<CarModel[]>([]);

  useEffect(() => {
    fetch(`${API}/car-models`)
      .then(r => r.json())
      .then(j => setModels(Array.isArray(j) ? j : (j.items ?? [])))
      .catch(() => setModels([]));
  }, []);

  /**
   * 원부의 차명으로 카탈로그를 찾는다.
   *
   * 원부는 "더 뉴 스포티지" 처럼 적고 카탈로그는 "스포티지" 라서 정확히는 안 맞는다.
   * 공백을 털고 서로 포함하는지만 본다. 여러 개 걸리면 이름이 긴 쪽 — 더 좁게
   * 맞은 쪽을 택한다.
   */
  const model = useMemo(() => {
    const name = (vehicle?.carName || '').replace(/\s/g, '');
    if (!name || !models.length) return null;
    const hits = models.filter(m => {
      const n = m.name.replace(/\s/g, '');
      return n.length >= 2 && (name.includes(n) || n.includes(name));
    });
    return hits.sort((a, b) => b.name.length - a.name.length)[0] ?? null;
  }, [vehicle, models]);

  const clean = (v: unknown) => {
    const s = String(v ?? '').trim();
    return s && s !== '-' && s !== '정보없음' ? s : null;
  };

  /**
   * 침수·폐차는 APICK 쪽에서 "확인 못 함"(CAR_HISTORY_UNVERIFIED)이 돌아오는 차가 있다.
   * 그때 회색 "확인 못 함" 줄을 깔아 두면 조회가 고장 난 것처럼 보인다. 값을 못 받은
   * 줄은 아예 빼고, 아래 설명 상자에서 한 번만 말한다.
   */
  const hasFlood = typeof quick?.flooding === 'boolean';
  const hasScrap = typeof quick?.scrap === 'boolean';
  const anyHistory = hasFlood || hasScrap;

  const specs: [string, string | null][] = [
    ['최초등록일', clean(vehicle?.firstRegisteredAt)],
    ['연식', clean(vehicle?.year)],
    ['연료', clean(vehicle?.fuel)],
    ['배기량', clean(vehicle?.displacement)],
    ['외장색상', clean(vehicle?.color)],
    ['차종', clean(vehicle?.carType)],
    ['검사유효기간', clean(vehicle?.inspectionDue)],
  ];

  return (
    <div className="w-full max-w-[1100px] mx-auto px-5 py-10">
      {/* 머리 */}
      <div className="flex items-center justify-between gap-4 mb-7">
        <Plate value={clean(vehicle?.carNumber) || carNumber} />
        <p className="text-[22px] sm:text-[30px] font-black text-slate-200 tracking-tight select-none">
          차량 조회 리포트
        </p>
      </div>

      <div className="grid lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_minmax(0,1.1fr)] gap-7 lg:gap-9">
        {/* ── 왼쪽: 이 차가 뭔가 ── */}
        <section className="lg:border-r lg:border-slate-100 lg:pr-8">
          <div className="h-[132px] flex items-center justify-center mb-4">
            {model?.photoUrl ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={model.photoUrl} alt={vehicle?.carName ?? ''} className="max-h-[132px] object-contain" />
            ) : (
              <div className="w-full h-full rounded-2xl bg-slate-50 flex items-center justify-center text-4xl text-slate-200">🚗</div>
            )}
          </div>

          {model?.maker && <p className="text-[12px] font-bold text-slate-400 mb-1">{model.maker}</p>}
          <h2 className="text-[23px] font-black text-slate-900 leading-tight mb-1.5">
            {clean(vehicle?.carName) || '차명 미확인'}
          </h2>
          {clean(vehicle?.year) && (
            <p className="text-[13.5px] font-bold text-slate-500 mb-5">{vehicle?.year}년형</p>
          )}

          <dl className="space-y-0">
            {specs.filter(([, v]) => v).map(([k, v]) => (
              <div key={k} className="flex gap-4 py-[7px] border-b border-slate-50 last:border-0">
                <dt className="w-[86px] shrink-0 text-[12.5px] text-slate-400">{k}</dt>
                <dd className="text-[12.5px] font-bold text-slate-800 break-keep">{v}</dd>
              </div>
            ))}
          </dl>

          {owner && (
            <p className="mt-4 text-[11px] text-slate-400">조회 소유자 · {owner}</p>
          )}
          {/* 전에 받아 둔 표를 다시 보여 주는 거면 숨기지 않는다 — 언제 본 것인지 밝힌다. */}
          {cachedAt && (
            <p className="mt-1 text-[11px] text-slate-400">
              {new Date(cachedAt).toLocaleDateString('ko-KR')} 에 조회한 결과입니다
            </p>
          )}
        </section>

        {/* ── 가운데: 이력 ── */}
        <section className="lg:border-r lg:border-slate-100 lg:pr-8">
          {anyHistory && (
            <>
              <h3 className="text-[15px] font-black text-slate-900 mb-4">차량 이력</h3>
              <div className="space-y-2 mb-7">
                {hasFlood && <HistoryRow label="침수 이력" value={quick!.flooding} />}
                {hasScrap && <HistoryRow label="폐차·사고 처리" value={quick!.scrap} />}
              </div>
            </>
          )}

          {clean(vehicle?.firstRegisteredAt) && (
            <>
              <h3 className="text-[15px] font-black text-slate-900 mb-3.5">등록</h3>
              <div className="relative pl-4 border-l-2 border-slate-100">
                <span className="absolute -left-[5px] top-1.5 w-2 h-2 rounded-full bg-violet-500" />
                <p className="text-[12.5px] font-black text-slate-800">{vehicle?.firstRegisteredAt}</p>
                <p className="text-[12px] text-slate-500 mt-0.5">최초 등록</p>
              </div>
            </>
          )}

          {clean(vehicle?.inspectionDue) && (
            <div className="mt-6 rounded-2xl bg-slate-50 border border-slate-100 p-4">
              <p className="text-[11px] font-bold text-slate-400 mb-1">다음 정기검사</p>
              <p className="text-[14px] font-black text-slate-800">{vehicle?.inspectionDue}</p>
            </div>
          )}

          {/* 없는 것을 빈 줄로 깔지 않고, 왜 없는지 한 번만 말한다. */}
          <div className="mt-6 rounded-2xl border border-dashed border-slate-200 p-4">
            <p className="text-[12px] font-bold text-slate-600 mb-1">
              {anyHistory ? '주행거리 · 사고 보험처리는요?' : '침수 · 사고 이력은요?'}
            </p>
            <p className="text-[11.5px] text-slate-400 leading-relaxed">
              {anyHistory
                ? '그 둘은 소유자 본인 인증을 거쳐야 열람됩니다. 견적을 받는 데는 꼭 필요하지 않아, 여기서는 조회하지 않았습니다.'
                : '침수 · 사고 · 주행거리 이력은 소유자 본인 인증을 거쳐야 열람됩니다. 견적을 받는 데는 꼭 필요하지 않고, 검차를 보내시면 실제 상태를 직접 확인해 드립니다.'}
            </p>
          </div>
        </section>

        {/* ── 오른쪽: 값 ── */}
        <section>
          {model && (model.inspectedCount ?? 0) > 0 ? (
            <>
              <h3 className="text-[15px] font-black text-slate-900 mb-1">카비어 진단 데이터</h3>
              <p className="text-[12px] text-slate-500 leading-relaxed mb-4">
                같은 <span className="font-bold text-slate-700">{model.name}</span> 를 카비어가 직접
                진단한 기록입니다. 호가 평균이 아니라 실제로 본 차들입니다.
              </p>

              <div className="rounded-2xl bg-slate-50 border border-slate-100 p-5 mb-5">
                <div className="flex items-end justify-between mb-4 pb-4 border-b border-slate-200">
                  <span className="text-[12.5px] text-slate-500">진단한 차량</span>
                  <span className="text-[24px] font-black text-slate-900 tabular-nums leading-none">
                    {model.inspectedCount!.toLocaleString()}<span className="text-[13px] ml-0.5">대</span>
                  </span>
                </div>
                {!!model.avgMileage && (
                  <div className="flex items-end justify-between">
                    <span className="text-[12.5px] text-slate-500">평균 주행거리</span>
                    <span className="text-[18px] font-black text-slate-900 tabular-nums leading-none">
                      {Math.round(model.avgMileage).toLocaleString()}<span className="text-[12px] ml-0.5">km</span>
                    </span>
                  </div>
                )}
              </div>

              <a href={`/cars/${model.slug}`}
                className="block text-center text-[12px] font-bold text-violet-600 hover:text-violet-700 mb-7">
                이 차종 진단 데이터 자세히 보기 ›
              </a>
            </>
          ) : (
            <div className="mb-7">
              <h3 className="text-[15px] font-black text-slate-900 mb-2">수출가는 상태에서 갈립니다</h3>
              <p className="text-[12.5px] text-slate-500 leading-relaxed">
                연식과 주행거리가 같아도 실제 상태에 따라 수백만 원이 갈립니다.
                리포트가 없으면 업체는 일단 낮게 부르고 현장에서 또 깎습니다.
              </p>
            </div>
          )}

          <div className="rounded-2xl bg-violet-600 p-6 text-white">
            {cta.kicker && <p className="text-[11px] font-bold text-violet-200 mb-1.5">{cta.kicker}</p>}
            <h4 className="text-[17px] font-black leading-snug mb-2 whitespace-pre-line">{cta.title}</h4>
            <p className="text-[12px] text-violet-100 leading-relaxed mb-5">{cta.desc}</p>
            <button type="button" onClick={onNext}
              className="w-full py-3.5 rounded-xl bg-white text-violet-700 text-[14px] font-black hover:bg-violet-50 active:scale-[0.99] transition-all">
              {cta.label}
            </button>
          </div>

          <button type="button" onClick={onManual}
            className="w-full mt-3 py-2.5 text-[12px] font-bold text-slate-400 hover:text-slate-600 transition-colors">
            {manualLabel}
          </button>
        </section>
      </div>
    </div>
  );
}

function Plate({ value }: { value: string }) {
  return (
    <div className="relative inline-flex bg-white rounded-lg border-2 border-slate-900 px-6 py-1.5">
      <span className="absolute left-1.5 top-1/2 -translate-y-1/2 w-1 h-1 rounded-full bg-slate-300" />
      <span className="absolute right-1.5 top-1/2 -translate-y-1/2 w-1 h-1 rounded-full bg-slate-300" />
      <span className="text-[17px] sm:text-[19px] font-black tracking-tight text-slate-900">{value}</span>
    </div>
  );
}

/** true=이력 있음(빨강), false=없음(초록), null/undefined=확인 못 함(회색). */
function HistoryRow({ label, value }: { label: string; value: boolean | null | undefined }) {
  const tone =
    value === true ? 'bg-rose-50 border-rose-200 text-rose-700'
    : value === false ? 'bg-emerald-50 border-emerald-200 text-emerald-700'
    : 'bg-slate-50 border-slate-200 text-slate-400';
  const text = value === true ? '있음' : value === false ? '없음' : '확인 못 함';

  return (
    <div className={`flex items-center justify-between gap-3 px-4 py-3 rounded-xl border ${tone}`}>
      <span className="text-[13px] font-bold">{label}</span>
      <span className="text-[13px] font-black">
        {value === true ? '⚠ ' : value === false ? '✓ ' : ''}{text}
      </span>
    </div>
  );
}
