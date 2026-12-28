'use client';

/**
 * 내 차 수출 — 차번호 한 칸에서 시작한다.
 *
 * 흐름은 이렇다.
 *
 *   plate    차번호만 받는다 (어두운 화면)
 *   ↓ 조회 시작 — 침수·폐차는 번호만으로 바로 간다
 *   progress 도는 동안 소유자명을 모달로 묻는다 (어두운 화면)
 *   ↓
 *   report   조회 결과 리포트 (밝은 화면)
 *   ↓
 *   detail   연락처와 나머지
 *
 * 조회가 안 되거나 다른 차면 picker 로 빠져 직접 고른다. 조회는 거들 뿐이고, 접수는
 * 어떻게든 받아야 한다 — 여기서 막으면 희귀차·화물이 통째로 빠진다.
 *
 * ⚠ 조회는 유료다(원부 80P + 침수·폐차 60P ≈ 150원). 버튼을 눌러야만 나가고, 훅과
 *   서버 양쪽에 중복·과다 호출 자물쇠가 있다. 자동으로 부르지 말 것.
 *
 * 접수는 기존 그대로 source='EXPORT_SCRAP_QUOTE' 로 buyer-request 에 들어간다.
 * 백엔드·대시보드를 건드리지 않으려고 출처를 바꾸지 않았다.
 */

import { useRef, useState } from 'react';
import PlateStep from '@/components/export/PlateStep';
import OwnerModal from '@/components/export/OwnerModal';
import LookupProgress from '@/components/export/LookupProgress';
import CarReport from '@/components/export/CarReport';
import CarPicker from '@/components/export/CarPicker';
import DetailStep, { TYPE_OPTIONS, type DetailForm } from '@/components/export/DetailStep';
import { useLookup } from '@/components/export/useLookup';
import StoryRow, { StoryPhoto, StoryStack } from '@/components/sell/StoryRow';
import AppDownload from '@/components/sell/AppDownload';

const API = process.env.NEXT_PUBLIC_API_ENDPOINT || 'https://carvior.kr/api/v1';

type Stage = 'plate' | 'picker' | 'detail';


export default function ExportPage() {
  const [stage, setStage] = useState<Stage>('plate');
  const [carNumber, setCarNumber] = useState('');
  const [owner, setOwner] = useState('');
  const [carModel, setCarModel] = useState('');
  const [form, setForm] = useState<DetailForm>({
    name: '', contact: '', year: '', mileage: '', region: '', type: TYPE_OPTIONS[2], memo: '',
  });
  const [wantInspection, setWantInspection] = useState(false);
  const [privacyAgreed, setPrivacyAgreed] = useState(false);
  const [loading, setLoading] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [askOwner, setAskOwner] = useState(false);

  const lookup = useLookup();

  /**
   * 소유자명은 조회가 이미 시작된 뒤에 들어온다. 훅은 그걸 promise 로 기다리고,
   * 모달이 답하면 여기서 resolve 한다. 닫으면 reject — 훅이 'CANCEL' 로 알아듣는다.
   */
  const pending = useRef<{ res: (v: string) => void; rej: (e: Error) => void } | null>(null);

  const startLookup = () => {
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
    setStage('picker');
  };

  /** 리포트의 차를 그대로 쓴다. 원부 차명이 등록증에 적힌 이름이라 더 정확하다. */
  const acceptReport = () => {
    const v = lookup.vehicle;
    if (v?.carName) setCarModel(v.carName);
    if (v?.year) setForm(f => (f.year ? f : { ...f, year: String(v.year) }));
    setStage('detail');
  };

  const submit = async () => {
    setLoading(true);
    try {
      // 조회로 알아낸 건 접수 담당자가 바로 보도록 메모에 붙인다. 침수·폐차 이력은
      // 견적이 통째로 달라지는 값이라 빠뜨리면 안 된다.
      const v = lookup.vehicle;
      const q = lookup.quick;
      const found = [
        v?.carName ? `차명 ${v.carName}` : '',
        v?.fuel ? `연료 ${v.fuel}` : '',
        v?.displacement ? `배기량 ${v.displacement}` : '',
        v?.firstRegisteredAt ? `최초등록 ${v.firstRegisteredAt}` : '',
        v?.inspectionDue ? `검사만료 ${v.inspectionDue}` : '',
        q?.flooding === true ? '⚠ 침수 이력 있음' : q?.flooding === false ? '침수 이력 없음' : '',
        q?.scrap === true ? '⚠ 폐차·사고 처리 이력 있음' : q?.scrap === false ? '폐차·사고 처리 이력 없음' : '',
      ].filter(Boolean);

      const memo = [
        form.memo.trim(),
        owner.trim() ? `소유자명: ${owner.trim()}` : '',
        found.length ? `[조회 결과] ${found.join(' / ')}` : '',
        wantInspection ? '[검차 희망] 정확한 수출 견적을 위해 검차를 함께 신청하셨습니다.' : '',
      ].filter(Boolean).join('\n');

      await fetch(`${API}/external/buyer-request`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ...form,
          memo,
          source: 'EXPORT_SCRAP_QUOTE',
          carOwner: form.name,
          carNumber: carNumber.trim() || '미정',
          carModel,
          address: form.region,
          preferredDateTime: '-',
          privacyAgreed,
        }),
      });
      /**
       * 접수와 함께 매물로도 올린다.
       *
       * 전에는 buyer-request 로만 들어가서, 운영자가 전화를 돌리기 전까지 아무
       * 딜러도 이 차를 몰랐다. 이제 스마트옥션의 수출·폐차 판에 pending 으로
       * 올라가고, 카비어가 확인해 active 로 바꾸면 수출상사와 폐차업체가 값을
       * 부른다. 승인 전에는 공개되지 않으니 지금 흐름이 깨지지 않는다.
       *
       * 실패해도 접수 자체는 살린다 — 견적 신청이 주된 일이고 이건 덤이다.
       */
      void fetch('/api/admin/store-items', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          carNumber: carNumber.trim() || null,
          titleKo: carModel || (v?.carName ?? '차량'),
          year: Number(form.year) || null,
          mileage: Number(String(form.mileage).replace(/[^0-9]/g, '')) || null,
          fuel: v?.fuel ?? null,
          displacement: v?.displacement ?? null,
          color: v?.color ?? null,
          region: form.region || null,
          saleType: form.type === '폐차' ? 'scrap' : 'export',
          listingType: 'auction',
          status: 'pending',
          inspectedAt: new Date().toISOString().split('T')[0],
          registeredAt: new Date().toISOString(),
          photos: {},
          sellerContact: form.contact,
          selfRegistered: true,
          adminMemo: `[수출·폐차 견적] 희망:${form.type} / 연락처:${form.contact}\n${memo}`,
        }),
      }).catch(() => { /* 접수는 이미 됐다 */ });

      setSubmitted(true);
    } catch {
      alert('오류가 발생했습니다. 잠시 후 다시 시도해 주세요.');
    } finally {
      setLoading(false);
    }
  };

  // ───────────────────────── 완료 ─────────────────────────
  if (submitted) {
    // 검차로 바로 이어 갈 수 있게 차량 정보를 들고 넘어간다 — 다시 적지 않으시도록.
    const q = new URLSearchParams();
    if (carNumber.trim()) q.set('carNumber', carNumber.trim());
    if (carModel) q.set('carModel', carModel);
    q.set('from', 'export');

    return (
      <main className="min-h-screen bg-slate-50 flex flex-col items-center justify-center px-5 py-16">
        <div className="w-14 h-14 rounded-full bg-emerald-500 flex items-center justify-center text-2xl text-white mb-6">✓</div>
        <h2 className="text-2xl font-black text-slate-900 mb-2">신청 완료</h2>
        <p className="text-slate-500 text-sm text-center mb-1">
          <span className="font-bold text-slate-900">{form.name}</span>님, 접수가 완료됐습니다.
        </p>
        <p className="text-slate-500 text-sm text-center">수출업자·폐차업체 견적을 취합해 영업일 1~2일 안에 연락드립니다.</p>

        <div className="mt-10 w-full max-w-md bg-white border border-slate-200 rounded-2xl p-6 shadow-sm">
          <p className="text-xs font-black text-violet-600 mb-2">더 높은 값을 받으시려면</p>
          <h3 className="text-slate-900 font-black text-lg mb-2">검차 리포트를 함께 보내세요</h3>
          <p className="text-slate-500 text-[13px] leading-relaxed mb-5">
            리포트가 없으면 업체는 일단 낮게 부르고 현장에서 또 깎습니다. 카비어 진단 리포트가 있으면
            그 자리에서 확정 견적이 나옵니다. <span className="text-slate-700 font-semibold">영어·러시아어·아랍어 리포트와 수출용 영상</span>까지
            그대로 바이어에게 보냅니다.
          </p>
          <a href={'/inspection?' + q.toString()}
            className="block w-full py-4 rounded-xl text-center text-sm font-black bg-violet-600 text-white hover:bg-violet-700 transition-colors">
            검차 신청하기 →
          </a>
          <p className="text-center text-slate-400 text-[11px] mt-3">적어 주신 차량 정보가 그대로 넘어갑니다</p>
        </div>

        <p className="text-xs text-slate-400 mt-8">문의 · 070-4138-2017</p>
      </main>
    );
  }

  /**
   * 조회 결과로 화면이 갈린다. stage 를 따로 옮기지 않고 여기서 바로 판단한다 —
   * 렌더 중에 setStage 를 부르면 경고가 나고, 되돌아갈 때도 꼬인다.
   */
  const showReport = stage === 'plate' && lookup.state === 'done';
  const showPicker = stage === 'picker' || (stage === 'plate' && lookup.state === 'failed');
  const showPlate = stage === 'plate' && (lookup.state === 'idle' || lookup.state === 'running');

  // 조회하는 자리는 어둡게, 읽는 자리는 밝게.
  const dark = showPlate;

  return (
    <main className={dark ? 'min-h-screen bg-[#0d1117]' : 'min-h-screen bg-white'}>
      {showPlate && lookup.state !== 'running' && (
        <PlateStep
          carNumber={carNumber}
          onChange={setCarNumber}
          onStart={startLookup}
          busy={false}
        />
      )}

      {showPlate && lookup.state === 'running' && (
        <LookupProgress
          carNumber={carNumber}
          percent={lookup.percent}
          done={lookup.done}
          onCancel={() => { lookup.reset(); setStage('picker'); }}
        />
      )}

      {askOwner && (
        <OwnerModal carNumber={carNumber} onSubmit={answerOwner} onCancel={cancelOwner} />
      )}

      {showReport && (
        <CarReport
          carNumber={carNumber} owner={owner}
          vehicle={lookup.vehicle} quick={lookup.quick} cachedAt={lookup.cachedAt}
          onNext={acceptReport}
          onManual={() => setStage('picker')}
        />
      )}

      {showPicker && (
        <section className="px-5 py-12">
          {lookup.error && (
            <div className="max-w-lg mx-auto mb-4 rounded-2xl bg-amber-50 border border-amber-200 p-4">
              <p className="text-[13px] font-bold text-amber-800 mb-0.5">차량 정보를 불러오지 못했습니다</p>
              <p className="text-[12px] text-amber-700 leading-relaxed">
                {lookup.error} 소유자명이 자동차등록증과 다르면 조회되지 않습니다. 직접 골라 주시면 그대로 접수됩니다.
              </p>
            </div>
          )}
          <CarPicker value={carModel} onPick={m => { setCarModel(m); setStage('detail'); }} onBack={() => { lookup.reset(); setStage('plate'); }} />
        </section>
      )}

      {stage === 'detail' && (
        <section className="px-5 py-12">
          <DetailStep
            carNumber={carNumber} carModel={carModel} form={form}
            onChange={p => setForm(f => ({ ...f, ...p }))}
            wantInspection={wantInspection} onWantInspection={setWantInspection}
            privacyAgreed={privacyAgreed} onPrivacyAgreed={setPrivacyAgreed}
            loading={loading}
            onBack={() => setStage(lookup.vehicle ? 'plate' : 'picker')}
            onSubmit={submit}
          />
        </section>
      )}

      {/*
        왜 카비어인가 — 조회 전 화면에서만 보인다. 리포트를 읽는 중에 끼어들지 않게.
        내차팔기(/sell)와 같은 골격이다. 줄마다 한쪽은 사진, 한쪽은 글이고
        다음 줄에서 좌우가 뒤집힌다.
      */}
      {showPlate && lookup.state === 'idle' && (
        <>
          <StoryRow
            kicker="EXPORT"
            title={'국내에서 안 팔리는 차도\n밖에서는 팔립니다'}
            media={<StoryPhoto src="/images/inspection-hero.jpg" alt="카비어 평가사가 차량을 직접 확인하는 모습" />}
            body={
              <>
                <p className="mb-3">
                  연식이 오래됐거나 주행거리가 많아 국내 시세가 바닥인 차도,
                  해외 바이어에게는 값이 다릅니다.
                </p>
                <p>
                  <b className="text-zinc-800">해외 네트워크를 가진 수출업자에게 바로 넘깁니다.</b>{' '}
                  중간에 한 번 더 거치지 않습니다.
                </p>
              </>
            }
          />

          <StoryRow
            flip
            bg
            kicker="REPORT"
            title={'"가서 봐야 안다"는\n말을 막아 줍니다'}
            media={<StoryPhoto src="/images/diagnostic-2.jpg" alt="도막측정기로 도장 두께를 재는 모습" />}
            body={
              <>
                <p className="mb-3">
                  수출가는 차 상태에서 갈립니다. 상태를 모르면 바이어는 일단 깎고 봅니다.
                </p>
                <p>
                  카비어 평가사가 도막 두께까지 숫자로 재서 리포트로 남깁니다.{' '}
                  <b className="text-zinc-800">영어·러시아어·아랍어 리포트와 수출용 영상을 그대로
                  바이어에게 보냅니다.</b>
                </p>
              </>
            }
          />

          <StoryStack
            kicker="SCRAP"
            title={'폐차도\n제값 받고 보내세요'}
            body={
              <>
                <p className="mb-3">
                  굴러가지 않는 차라고 다 같은 값이 아닙니다. 부품과 고철 시세에 따라
                  업체마다 부르는 값이 다릅니다.
                </p>
                <p>
                  <b className="text-zinc-800">여러 업체 견적을 모아 비교해 드립니다.</b>{' '}
                  신청은 무료이고, 영업일 1~2일 안에 담당자가 연락드립니다.
                </p>
              </>
            }
          />

          <AppDownload />
        </>
      )}
    </main>
  );
}
