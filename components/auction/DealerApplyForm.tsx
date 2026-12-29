'use client';

/**
 * 딜러 파트너 신청 폼 — /recruit(평가사 모집)과 같은 구조로 맞춘다.
 *
 * 접수는 평가사 모집과 같은 창구(external/buyer-request)로 보내고 source 로 가른다.
 * 따로 테이블을 파면 운영자가 볼 곳이 두 군데가 된다.
 */

import { useRef, useState } from 'react';

const API = process.env.NEXT_PUBLIC_API_ENDPOINT ?? 'https://carvior.kr/api/v1';

const BIZ_TYPES = ['자동차 매매상사', '수출 상사', '수출 매입딜러', '폐차장 · 부품 재활용', '기타'];
const DEALS = ['내수 판매', '수출', '폐차'];

export default function DealerApplyForm() {
  const [form, setForm] = useState({
    company: '', name: '', contact: '', bizType: '', bizNo: '', licenseNo: '', memo: '',
  });

  // 종사원증 — 승인 심사에 쓴다(2026-12-29 유저 지시).
  // 사업자번호만으로는 상사는 확인돼도 "이 사람이 그 상사 사람인지"가 안 걸러진다.
  // 업로드 창구는 검차 사진과 같은 걸 쓴다 — 새 엔드포인트를 파면 Apache 화이트리스트에 또 걸린다.
  const [licenseUrl, setLicenseUrl] = useState('');
  const [licenseName, setLicenseName] = useState('');
  const [licenseBusy, setLicenseBusy] = useState(false);
  const licenseRef = useRef<HTMLInputElement>(null);

  const uploadLicense = async (file: File) => {
    setLicenseBusy(true);
    try {
      const fd = new FormData();
      fd.append('file', file);
      fd.append('carNumber', 'DEALER-LICENSE');
      fd.append('category', 'license');
      fd.append('requestId', `dealer-${Date.now()}`);
      const res = await fetch(`${API}/external/inspection/upload`, { method: 'POST', body: fd });
      const data = await res.json();
      if (data.url) {
        setLicenseUrl(data.url);
        setLicenseName(file.name);
      } else {
        alert('사진 올리기에 실패했습니다. 다시 시도해 주세요.');
      }
    } catch {
      alert('사진 올리기에 실패했습니다. 다시 시도해 주세요.');
    } finally {
      setLicenseBusy(false);
    }
  };
  const [deals, setDeals] = useState<string[]>([]);
  const [submitted, setSubmitted] = useState(false);
  const [loading, setLoading] = useState(false);

  const change = (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) => {
    setForm(prev => ({ ...prev, [e.target.name]: e.target.value }));
  };

  const toggleDeal = (d: string) => {
    setDeals(prev => (prev.includes(d) ? prev.filter(x => x !== d) : [...prev, d]));
  };

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.company || !form.name || !form.contact) {
      alert('상호, 담당자명, 연락처는 필수입니다.');
      return;
    }
    setLoading(true);
    try {
      await fetch(`${API}/external/buyer-request`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ...form,
          // 백엔드가 모르는 필드를 걸러내도 메모에는 남는다 — 심사하는 쪽이 못 보면 받은 의미가 없다.
          memo: [
            form.memo,
            form.licenseNo && `[종사원증번호] ${form.licenseNo}`,
            licenseUrl && `[종사원증사진] ${licenseUrl}`,
          ].filter(Boolean).join('\n'),
          licenseNo: form.licenseNo,
          licenseUrl,
          deals: deals.join(', '),
          source: 'DEALER_RECRUIT',
          carOwner: `${form.company} ${form.name}`,
          address: '-',
          preferredDateTime: '-',
          privacyAgreed: true,
        }),
      });
      setSubmitted(true);
    } catch {
      alert('오류가 발생했습니다. 잠시 후 다시 시도해주세요.');
    } finally {
      setLoading(false);
    }
  };

  if (submitted) {
    return (
      <div className="max-w-xl mx-auto text-center py-16">
        <div className="w-14 h-14 rounded-full bg-green-500 flex items-center justify-center text-2xl mb-6 mx-auto">✓</div>
        <h2 className="text-2xl font-black text-white mb-3">신청 완료</h2>
        <p className="text-zinc-400 text-sm leading-relaxed mb-2">
          <span className="font-bold text-white">{form.company}</span> 접수가 완료됐습니다.
        </p>
        <p className="text-zinc-400 text-sm">서류 확인 후 영업일 1~2일 내 연락드립니다.</p>
        <p className="text-xs text-zinc-600 mt-8">문의 · 070-4138-2017</p>
      </div>
    );
  }

  return (
    <form onSubmit={submit} className="space-y-4">
      <div className="bg-zinc-900 border border-zinc-800 rounded-3xl p-6 space-y-5">
        <p className="text-[10px] font-black text-zinc-500 uppercase tracking-widest">사업자 정보</p>

        <div>
          <label className="text-xs text-zinc-400 font-bold mb-1.5 block">
            상호 <span className="text-red-400">*</span>
          </label>
          <input
            required name="company" value={form.company} onChange={change}
            placeholder="○○모터스"
            className="w-full p-3 bg-transparent border-b-2 border-zinc-700 focus:border-violet-500 outline-none text-white font-bold placeholder:text-zinc-600 transition-colors"
          />
        </div>

        <div>
          <label className="text-xs text-zinc-400 font-bold mb-1.5 block">
            담당자명 <span className="text-red-400">*</span>
          </label>
          <input
            required name="name" value={form.name} onChange={change}
            placeholder="홍길동"
            className="w-full p-3 bg-transparent border-b-2 border-zinc-700 focus:border-violet-500 outline-none text-white font-bold placeholder:text-zinc-600 transition-colors"
          />
        </div>

        <div>
          <label className="text-xs text-zinc-400 font-bold mb-1.5 block">
            연락처 <span className="text-red-400">*</span>
          </label>
          <input
            required name="contact" value={form.contact} onChange={change}
            placeholder="010-0000-0000" type="tel"
            className="w-full p-3 bg-transparent border-b-2 border-zinc-700 focus:border-violet-500 outline-none text-white font-bold placeholder:text-zinc-600 transition-colors"
          />
        </div>

        <div>
          <label className="text-xs text-zinc-400 font-bold mb-1.5 block">사업자 유형</label>
          <select
            name="bizType" value={form.bizType} onChange={change}
            className="w-full p-3 bg-zinc-900 border-b-2 border-zinc-700 focus:border-violet-500 outline-none text-white font-bold transition-colors"
          >
            <option value="">선택</option>
            {BIZ_TYPES.map(t => <option key={t}>{t}</option>)}
          </select>
        </div>

        <div>
          <label className="text-xs text-zinc-400 font-bold mb-2 block">주로 취급하는 갈래</label>
          <div className="flex flex-wrap gap-2">
            {DEALS.map(d => (
              <button
                key={d} type="button" onClick={() => toggleDeal(d)}
                className={`px-4 py-2 rounded-xl text-xs font-bold border transition-colors ${
                  deals.includes(d)
                    ? 'bg-violet-600 border-violet-500 text-white'
                    : 'bg-transparent border-zinc-700 text-zinc-400 hover:border-zinc-500'
                }`}
              >
                {d}
              </button>
            ))}
          </div>
        </div>

        <div>
          <label className="text-xs text-zinc-400 font-bold mb-1.5 block">사업자등록번호</label>
          <input
            name="bizNo" value={form.bizNo} onChange={change}
            placeholder="000-00-00000 (선택, 승인 때 확인합니다)"
            className="w-full p-3 bg-transparent border-b-2 border-zinc-700 focus:border-violet-500 outline-none text-white placeholder:text-zinc-600 transition-colors text-sm"
          />
        </div>

        {/* 종사원증 — 번호는 적고, 사진은 올리면 승인이 빨라진다. 둘 다 선택으로 둔다.
            필수로 막으면 폰으로 들어온 분이 여기서 그냥 나간다. */}
        <div className="rounded-2xl border border-zinc-700 bg-zinc-800/60 p-4 space-y-3">
          <div className="flex items-baseline justify-between gap-2">
            <label className="text-xs text-zinc-300 font-bold">자동차매매업 종사원증</label>
            <span className="text-[10px] text-zinc-500 font-bold shrink-0">승인 심사용</span>
          </div>

          <input
            name="licenseNo" value={form.licenseNo} onChange={change}
            placeholder="종사원증 번호 (선택)"
            className="w-full p-3 bg-transparent border-b-2 border-zinc-700 focus:border-violet-500 outline-none text-white placeholder:text-zinc-600 transition-colors text-sm"
          />

          <input
            ref={licenseRef}
            type="file"
            accept="image/*"
            className="hidden"
            onChange={e => {
              const f = e.target.files?.[0];
              if (f) void uploadLicense(f);
              e.target.value = '';
            }}
          />

          {licenseUrl ? (
            <div className="flex items-center gap-3 rounded-xl bg-zinc-900 border border-violet-600/40 px-3.5 py-3">
              <span className="w-7 h-7 rounded-full bg-violet-600 text-white text-xs font-black grid place-items-center shrink-0">✓</span>
              <span className="min-w-0 flex-1 text-[13px] text-zinc-300 font-bold truncate">{licenseName}</span>
              <button
                type="button"
                onClick={() => { setLicenseUrl(''); setLicenseName(''); }}
                className="text-[11px] font-black text-zinc-500 hover:text-zinc-300 shrink-0"
              >
                지우기
              </button>
            </div>
          ) : (
            <button
              type="button"
              disabled={licenseBusy}
              onClick={() => licenseRef.current?.click()}
              className="w-full rounded-xl border-2 border-dashed border-zinc-700 hover:border-violet-600 px-3.5 py-4 text-[13px] font-bold text-zinc-400 hover:text-violet-400 transition disabled:opacity-50"
            >
              {licenseBusy ? '올리는 중...' : '＋ 종사원증 사진 올리기'}
            </button>
          )}

          <p className="text-[11px] text-zinc-500 leading-relaxed">
            승인 확인에만 씁니다. 올려 주시면 통화 없이 승인되는 경우가 많습니다.
          </p>
        </div>

        <div>
          <label className="text-xs text-zinc-400 font-bold mb-1.5 block">추가 전달사항</label>
          <textarea
            name="memo" value={form.memo} onChange={change}
            rows={3}
            placeholder="찾으시는 차종, 월 매입 대수 등 적어주시면 맞춰서 안내드립니다"
            className="w-full p-4 bg-zinc-800 border border-zinc-700 rounded-xl outline-none text-white resize-none text-sm placeholder:text-zinc-600 focus:border-violet-500 transition-colors"
          />
        </div>
      </div>

      <button
        type="submit"
        disabled={loading}
        className="w-full py-5 rounded-2xl text-base font-black transition-all bg-violet-600 text-white hover:bg-violet-700 active:scale-[0.98] disabled:opacity-50 disabled:cursor-not-allowed shadow-2xl shadow-violet-900/30"
      >
        {loading ? '제출 중...' : '딜러 파트너 신청하기 →'}
      </button>
      <p className="text-center text-zinc-600 text-[11px]">가입비 없음 · 영업일 1~2일 내 연락 · 070-4138-2017</p>
    </form>
  );
}
