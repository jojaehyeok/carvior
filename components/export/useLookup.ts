'use client';

/**
 * 차량 조회 — 침수·폐차사고와 등록원부를 같이 불러온다.
 *
 * 두 호출의 성격이 달라서 한 상태로 묶지 않는다.
 *
 *   quick  : 차량번호만. 몇 초면 온다. 침수 / 폐차사고 두 개의 예·아니오.
 *   vehicle: 차량번호 + 소유자명. 1~2분 걸려서 접수하고 되물어야 한다. 차명·연식·검사만료.
 *
 * 그래서 quick 이 먼저 뜨고 vehicle 이 뒤따라 채워진다. 기다리는 동안 화면이 비어 있지
 * 않도록 일부러 이렇게 나눴다.
 *
 * ⚠ 둘 다 유료다. 버튼을 두 번 눌러도 두 번 나가지 않게 running 중에는 start 를 막는다.
 *   서버 쪽에도 10분 재사용 캐시와 아이피별 제한이 걸려 있지만, 여기서 먼저 막는 게 싸다.
 */

import { useCallback, useEffect, useRef, useState } from 'react';

const API = process.env.NEXT_PUBLIC_API_ENDPOINT || 'https://carvior.kr/api/v1';

/** 폴링 간격. 뒤로 갈수록 뜸하게 — APICK 권장값이다. 다 합쳐 약 2분. */
const BACKOFF_MS = [5000, 5000, 10000, 10000, 20000, 20000, 30000, 30000];

export interface Quick {
  flooding: boolean | null;
  scrap: boolean | null;
}

export interface Vehicle {
  carNumber: string | null;
  carName: string | null;
  carType: string | null;
  year: string | null;
  color: string | null;
  firstRegisteredAt: string | null;
  inspectionDue: string | null;
  displacement: string | null;
  fuel: string | null;
}

export type LookupState = 'idle' | 'running' | 'done' | 'failed';

export function useLookup() {
  const [state, setState] = useState<LookupState>('idle');
  const [quick, setQuick] = useState<Quick | null>(null);
  const [vehicle, setVehicle] = useState<Vehicle | null>(null);
  const [error, setError] = useState<string | null>(null);

  /** 언마운트 뒤에 폴링이 setState 를 때리지 않게. */
  const alive = useRef(true);
  useEffect(() => () => { alive.current = false; }, []);

  const post = async (path: string, body: unknown) => {
    const res = await fetch(`${API}/external/vehicle-lookup${path}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    });
    const json = await res.json().catch(() => null);
    if (!res.ok) throw new Error(json?.message || '조회에 실패했습니다.');
    return json;
  };

  const start = useCallback(async (carNumber: string, ownerName: string) => {
    if (state === 'running') return;

    setState('running');
    setError(null);
    setQuick(null);
    setVehicle(null);

    // 침수·폐차사고는 빨리 오니까 따로 띄운다. 실패해도 원부 조회는 계속 간다.
    void post('/quick', { carNumber })
      .then(q => { if (alive.current) setQuick({ flooding: q?.flooding ?? null, scrap: q?.scrap ?? null }); })
      .catch(() => { /* 조용히 넘긴다 — 없으면 안 보여줄 뿐이다 */ });

    try {
      const { transactionId } = await post('', { carNumber, ownerName });
      if (!transactionId) throw new Error('조회를 접수하지 못했습니다.');

      for (const wait of BACKOFF_MS) {
        await new Promise(r => setTimeout(r, wait));
        if (!alive.current) return;

        const r = await post('/result', { transactionId });
        if (r?.status === 'SUCCESS' || r?.status === 'PARTIAL_SUCCESS') {
          if (!alive.current) return;
          setVehicle(r.vehicle ?? null);
          setState('done');
          return;
        }
        if (r?.status && !['PENDING', 'COLLECTING', 'AUTH_WAITING', 'AUTH_COMPLETED'].includes(r.status)) {
          throw new Error(r.message || '차량을 찾지 못했습니다.');
        }
      }
      throw new Error('조회가 오래 걸립니다.');
    } catch (e) {
      if (!alive.current) return;
      setError((e as Error).message);
      setState('failed');
    }
  }, [state]);

  const reset = useCallback(() => {
    setState('idle');
    setQuick(null);
    setVehicle(null);
    setError(null);
  }, []);

  return { state, quick, vehicle, error, start, reset };
}
