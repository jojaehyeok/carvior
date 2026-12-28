'use client';

/**
 * 차량 조회 — 침수·폐차사고와 등록원부를 단계로 나눠 불러온다.
 *
 * 두 호출의 성격이 다르다.
 *
 *   quick  : 차량번호만. 몇 초면 온다. 침수 / 폐차사고 두 개의 예·아니오.
 *   vehicle: 차량번호 + 소유자명. 1~2분 걸려서 접수하고 되물어야 한다. 차명·연식·검사만료.
 *
 * 그래서 화면도 둘로 나눴다. 차번호만 받고 quick 을 먼저 던진 뒤, 그게 도는 동안
 * 소유자명을 묻는다. 처음부터 두 칸을 다 보여주면 거기서 그만두는 분이 많다.
 *
 * ⚠ 둘 다 유료다. 버튼을 두 번 눌러도 두 번 나가지 않게 ref 로 막는다. state 로 막으면
 *   연타했을 때 리렌더 전에 두 번 들어간다.
 */

import { useCallback, useEffect, useRef, useState } from 'react';

const API = process.env.NEXT_PUBLIC_API_ENDPOINT || 'https://carvior.kr/api/v1';

/** 폴링 간격. 뒤로 갈수록 뜸하게 — APICK 권장값이다. 다 합쳐 약 2분. */
const BACKOFF_MS = [5000, 5000, 10000, 10000, 20000, 20000, 30000, 30000];

/** 조회 중 보여 줄 항목. 실제로 가져오는 것만 적는다 — 없는 걸 적으면 거짓말이 된다. */
export const STEPS = ['침수 이력', '폐차·사고 처리', '자동차 등록원부', '검사 유효기간'] as const;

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
  /** STEPS 와 같은 길이. 끝난 항목이 true. */
  const [done, setDone] = useState<boolean[]>([false, false, false, false]);
  const [percent, setPercent] = useState(0);
  /** 서버가 적어 둔 걸 꺼내 준 경우, 그게 언제 조회한 것인지. */
  const [cachedAt, setCachedAt] = useState<string | null>(null);
  /** 서버가 말한 실제 진행률. 중간에 끊겼을 때 몇 할까지 갔는지 보여 주려고 든다. */
  const [serverProgress, setServerProgress] = useState<number | null>(null);

  const alive = useRef(true);
  const busy = useRef(false);
  useEffect(() => () => { alive.current = false; }, []);

  /**
   * 퍼센트를 끝난 항목 수로만 올리면 1~2분 동안 숫자가 멈춰 있는다. 멈춰 있으면
   * 고장 난 줄 알고 닫는다. 그래서 목표치까지 조금씩 기어가게 둔다 — 다 끝나기
   * 전에는 95 를 넘지 않는다.
   */
  useEffect(() => {
    if (state !== 'running') return;
    const id = setInterval(() => {
      setPercent(p => {
        const floor = done.filter(Boolean).length * 25;
        const target = Math.min(95, floor + 22);
        if (p >= target) return p;
        return Math.min(target, p + (target - p) * 0.08 + 0.3);
      });
    }, 180);
    return () => clearInterval(id);
  }, [state, done]);

  const mark = (i: number) => {
    if (!alive.current) return;
    setDone(d => (d[i] ? d : d.map((v, k) => (k === i ? true : v))));
  };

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

  /**
   * 조회를 시작한다. 소유자명은 뒤늦게 들어오므로 promise 로 받는다.
   *
   * quick 은 소유자명을 기다리지 않고 바로 던진다 — 몇 초면 끝나니 사용자가
   * 소유자명을 치는 동안 이미 두 칸이 채워져 있다.
   */
  const start = useCallback(async (carNumber: string, ownerName: () => Promise<string>) => {
    if (busy.current) return;
    busy.current = true;

    setState('running');
    setError(null);
    setQuick(null);
    setVehicle(null);
    setDone([false, false, false, false]);
    setPercent(0);
    setCachedAt(null);
    setServerProgress(null);

    void post('/quick', { carNumber })
      .then(q => {
        if (!alive.current) return;
        setQuick({ flooding: q?.flooding ?? null, scrap: q?.scrap ?? null });
        mark(0);
        mark(1);
      })
      .catch(() => { mark(0); mark(1); /* 못 가져왔어도 진행은 막지 않는다 */ });

    try {
      const name = await ownerName();
      if (!alive.current) return;

      const { transactionId } = await post('', { carNumber, ownerName: name });
      if (!transactionId) throw new Error('조회를 접수하지 못했습니다.');

      /**
       * 'cached:' 로 시작하면 서버가 전에 받아 둔 표를 가리킨다. 포인트도 안 나가고
       * 기다릴 것도 없으니 곧장 한 번만 묻는다.
       */
      const fromKept = String(transactionId).startsWith('cached:');
      const waits = fromKept ? [0] : BACKOFF_MS;
      let seen = 0;

      for (const wait of waits) {
        await new Promise(r => setTimeout(r, wait));
        if (!alive.current) return;

        const r = await post('/result', { transactionId });
        if (typeof r?.progress === 'number') seen = r.progress;
        if (r?.status === 'SUCCESS' || r?.status === 'PARTIAL_SUCCESS') {
          if (!alive.current) return;
          setVehicle(r.vehicle ?? null);
          setCachedAt(r.cachedAt ?? null);
          setServerProgress(typeof r.progress === 'number' ? r.progress : 100);
          mark(2);
          mark(3);
          setPercent(100);
          setState('done');
          busy.current = false;
          return;
        }
        if (r?.status && !['PENDING', 'COLLECTING', 'AUTH_WAITING', 'AUTH_COMPLETED'].includes(r.status)) {
          setServerProgress(seen || null);
          throw new Error(withProgress(r.message || '차량을 찾지 못했습니다.', seen));
        }
      }
      setServerProgress(seen || null);
      throw new Error(withProgress('조회가 오래 걸립니다. 잠시 후 다시 시도해 주세요.', seen));
    } catch (e) {
      busy.current = false;
      if (!alive.current) return;
      // 소유자명 모달을 닫은 것은 실패가 아니다. 조용히 처음으로 돌린다.
      if ((e as Error).message === 'CANCEL') { reset(); return; }
      setError((e as Error).message);
      setState('failed');
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const reset = useCallback(() => {
    busy.current = false;
    setState('idle');
    setQuick(null);
    setVehicle(null);
    setError(null);
    setDone([false, false, false, false]);
    setPercent(0);
    setCachedAt(null);
    setServerProgress(null);
  }, []);

  return { state, quick, vehicle, error, done, percent, cachedAt, serverProgress, start, reset };
}

/** 중간에 끊겼으면 어디까지 갔는지 함께 말한다. 0 이면 붙이지 않는다. */
function withProgress(message: string, percent: number): string {
  if (!percent || percent >= 100) return message;
  return `${message} (${percent}% 까지 받았습니다)`;
}
