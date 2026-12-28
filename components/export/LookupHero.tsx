'use client';

/**
 * 번호판 한 칸으로 시작하는 조회 묶음 — 입구·진행·리포트를 한 덩어리로 감쌌다.
 *
 * 수출(/export-scrap)과 내차팔기(/sell)가 같은 조회를 쓰고 끝만 갈라진다. 끝나는
 * 자리의 문구와 다음 행선지는 prop 으로 받는다.
 *
 * ⚠ 조회는 유료다(원부 80P + 침수·폐차 60P ≈ 150원). 버튼을 눌러야만 나간다.
 *   페이지가 열리자마자 자동으로 부르게 고치지 말 것.
 */

import { useEffect, useRef, useState } from 'react';
import PlateStep from './PlateStep';
import OwnerModal from './OwnerModal';
import LookupProgress from './LookupProgress';
import CarReport from './CarReport';
import { useLookup, type Quick, type Vehicle } from './useLookup';

export interface LookupResult {
  carNumber: string;
  owner: string;
  vehicle: Vehicle | null;
  quick: Quick | null;
}

interface Props {
  headline: React.ReactNode;
  sub: string;
  kicker?: string;
  cta: { kicker?: string; title: string; desc: string; label: string };
  manualLabel: string;
  /** 리포트에서 다음으로 — 조회 결과를 들고 간다. */
  onProceed: (r: LookupResult) => void;
  /** 조회를 건너뛰거나 실패했다 — 그냥 직접 적게 보낸다. */
  onSkip: () => void;
  /** 조회가 돌거나 리포트가 떠 있는 동안은 true — 밑의 랜딩을 숨기라는 뜻이다. */
  onBusyChange?: (busy: boolean) => void;
}

export default function LookupHero({
  headline, sub, kicker, cta, manualLabel, onProceed, onSkip, onBusyChange,
}: Props) {
  const [carNumber, setCarNumber] = useState('');
  const [owner, setOwner] = useState('');
  const [askOwner, setAskOwner] = useState(false);
  const lookup = useLookup();

  const busy = lookup.state === 'running' || lookup.state === 'done';
  useEffect(() => { onBusyChange?.(busy); }, [busy, onBusyChange]);

  const pending = useRef<{ res: (v: string) => void; rej: (e: Error) => void } | null>(null);

  const start = () => {
    lookup.start(carNumber.trim(), () =>
      new Promise<string>((res, rej) => {
        pending.current = { res, rej };
        setAskOwner(true);
      }),
    );
  };

  const answerOwner = (v: string) => {
    setOwner(v);
    setAskOwner(false);
    pending.current?.res(v);
    pending.current = null;
  };

  const cancelOwner = () => {
    setAskOwner(false);
    pending.current?.rej(new Error('CANCEL'));
    pending.current = null;
    onSkip();
  };

  const proceed = () =>
    onProceed({ carNumber: carNumber.trim(), owner, vehicle: lookup.vehicle, quick: lookup.quick });

  // 조회가 끝났으면 리포트. 실패했으면 그 자리에서 알리고 직접 입력으로 보낸다.
  if (lookup.state === 'done') {
    return (
      <div className="bg-white">
        <CarReport
          carNumber={carNumber} owner={owner}
          vehicle={lookup.vehicle} quick={lookup.quick} cachedAt={lookup.cachedAt}
          onNext={proceed} onManual={onSkip}
          cta={cta} manualLabel={manualLabel}
        />
      </div>
    );
  }

  return (
    <div className="bg-[#0d1117]">
      {lookup.state === 'running' ? (
        <LookupProgress
          carNumber={carNumber} percent={lookup.percent} done={lookup.done}
          onCancel={() => { lookup.reset(); onSkip(); }}
        />
      ) : (
        <>
          <PlateStep
            carNumber={carNumber} onChange={setCarNumber}
            onStart={start} busy={false}
            headline={headline} sub={sub} kicker={kicker}
          />
          {lookup.state === 'failed' && (
            <div className="max-w-[360px] mx-auto px-5 pb-10 -mt-8">
              <div className="rounded-2xl bg-amber-500/10 border border-amber-500/30 p-4">
                <p className="text-[13px] font-bold text-amber-300 mb-1">조회하지 못했습니다</p>
                <p className="text-[12px] text-amber-200/70 leading-relaxed mb-3">
                  {lookup.error} 소유자명이 자동차등록증과 다르면 조회되지 않습니다.
                </p>
                <button type="button" onClick={onSkip}
                  className="text-[12px] font-bold text-amber-300 underline underline-offset-2">
                  직접 입력하고 계속하기 ›
                </button>
              </div>
            </div>
          )}
        </>
      )}

      {askOwner && <OwnerModal carNumber={carNumber} onSubmit={answerOwner} onCancel={cancelOwner} />}
    </div>
  );
}
