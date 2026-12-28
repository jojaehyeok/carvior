'use client';

/**
 * 내 차 수출 — 차량번호부터 시작하는 세 단계.
 *
 * 전에는 긴 폼 하나였다. 차 정보를 한 화면에서 다 받으니 쓰다가 그만두는 분이 많았다.
 * 1) 차량번호·소유자명 → 2) 차 고르기 → 3) 나머지, 로 쪼갠다.
 *
 * 1단계에서 등록원부(APICK)를 실제로 조회한다. 차명·연식이 나오면 2단계를 건너뛰고
 * 바로 3단계로 간다 — 이미 아는 걸 또 고르게 할 이유가 없다. 조회가 실패하거나 차가
 * 다르면 그때 CarPicker 로 간다. 침수·폐차사고 이력도 같이 보고 메모에 붙여 둔다.
 *
 * ⚠ 조회는 유료다(원부 80P + 침수·폐차 60P ≈ 150원). 그래서 버튼을 눌러야 나가고,
 *   훅과 서버 양쪽에 중복·과다 호출 자물쇠가 있다. 자동으로 부르지 말 것.
 *
 * 접수는 기존 그대로 source='EXPORT_SCRAP_QUOTE' 로 buyer-request 에 들어간다.
 * 백엔드·대시보드를 건드리지 않으려고 출처를 바꾸지 않았다.
 */

import { useState } from 'react';
import PlateStep from '@/components/export/PlateStep';
import CarPicker from '@/components/export/CarPicker';
import DetailStep, { TYPE_OPTIONS, type DetailForm } from '@/components/export/DetailStep';
import { useLookup } from '@/components/export/useLookup';

const API = process.env.NEXT_PUBLIC_API_ENDPOINT || 'https://carvior.kr/api/v1';

const REASONS = [
  { icon: '🌏', title: '수출업자에게 직접 연결', desc: '해외 바이어 네트워크를 가진 수출업자에게 바로 넘겨 국내 시세보다 높은 값을 받으실 수 있습니다.' },
  { icon: '📋', title: '검차 리포트로 값을 올려요', desc: '수출가는 차 상태에서 갈립니다. 리포트가 있으면 "가서 봐야 안다"며 깎지 못합니다. 영어·러시아어·아랍어 리포트와 수출용 영상까지 그대로 바이어에게 보냅니다.' },
  { icon: '♻️', title: '폐차도 제값 받고', desc: '단순 폐차가 아니라 부품·고철 시세까지 반영한 견적을 여러 업체에서 비교해 드립니다.' },
  { icon: '⚡', title: '빠른 견적 · 무료', desc: '차량 정보만 남기시면 영업일 1~2일 안에 담당자가 연락드립니다. 신청 비용은 없습니다.' },
];

export default function ExportPage() {
  const [step, setStep] = useState<1 | 2 | 3>(1);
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
  const lookup = useLookup();

  /**
   * 조회된 차가 맞다 — 차를 고르는 2단계를 건너뛴다.
   *
   * 원부에서 온 차명을 그대로 carModel 로 쓴다. CarPicker 목록(146종)에 없는 이름이어도
   * 백엔드는 문자열로 받으니 상관없고, 오히려 등록증에 적힌 이름이라 더 정확하다.
   */
  const confirmLookup = () => {
    const v = lookup.vehicle;
    if (v?.carName) setCarModel(v.carName);
    if (v?.year) setForm(f => (f.year ? f : { ...f, year: String(v.year) }));
    setStep(3);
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
        `소유자명: ${owner.trim()}`,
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
      setSubmitted(true);
    } catch {
      alert('오류가 발생했습니다. 잠시 후 다시 시도해 주세요.');
    } finally {
      setLoading(false);
    }
  };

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

  return (
    <main className="min-h-screen bg-slate-50">
      <section className="px-5 pt-10 pb-14">
        <div className="max-w-lg mx-auto mb-5 flex items-center justify-center gap-1.5">
          {[1, 2, 3].map(n => (
            <span key={n} className={`h-1.5 rounded-full transition-all ${n === step ? 'w-7 bg-violet-600' : n < step ? 'w-4 bg-violet-300' : 'w-4 bg-slate-200'}`} />
          ))}
        </div>

        {step === 1 && (
          <PlateStep
            carNumber={carNumber} owner={owner}
            onChange={p => { if (p.carNumber !== undefined) setCarNumber(p.carNumber); if (p.owner !== undefined) setOwner(p.owner); }}
            state={lookup.state} quick={lookup.quick} vehicle={lookup.vehicle} error={lookup.error}
            onLookup={() => lookup.start(carNumber, owner)}
            onRetry={() => { lookup.reset(); lookup.start(carNumber, owner); }}
            onConfirm={confirmLookup}
            onManual={() => setStep(2)}
          />
        )}
        {step === 2 && (
          <CarPicker value={carModel} onPick={m => { setCarModel(m); setStep(3); }} onBack={() => setStep(1)} />
        )}
        {step === 3 && (
          <DetailStep
            carNumber={carNumber} carModel={carModel} form={form}
            onChange={p => setForm(f => ({ ...f, ...p }))}
            wantInspection={wantInspection} onWantInspection={setWantInspection}
            privacyAgreed={privacyAgreed} onPrivacyAgreed={setPrivacyAgreed}
            loading={loading} onBack={() => setStep(2)} onSubmit={submit}
          />
        )}
      </section>

      <section className="px-5 pb-20">
        <div className="max-w-lg mx-auto">
          <h2 className="text-lg font-black text-slate-900 mb-4 text-center">왜 카비어인가요</h2>
          <div className="space-y-2.5">
            {REASONS.map(r => (
              <div key={r.title} className="flex gap-3.5 p-4 bg-white border border-slate-200 rounded-2xl">
                <span className="text-xl shrink-0">{r.icon}</span>
                <div>
                  <p className="font-black text-slate-900 text-sm mb-1">{r.title}</p>
                  <p className="text-[12.5px] text-slate-500 leading-relaxed">{r.desc}</p>
                </div>
              </div>
            ))}
          </div>
          <p className="text-center text-slate-400 text-[11px] mt-6">카비어 · 070-4138-2017</p>
        </div>
      </section>
    </main>
  );
}
