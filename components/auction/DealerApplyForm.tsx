'use client';

/**
 * 딜러 파트너 신청 폼 — /recruit(평가사 모집)과 같은 구조로 맞춘다.
 *
 * 접수는 평가사 모집과 같은 창구(external/buyer-request)로 보내고 source 로 가른다.
 * 따로 테이블을 파면 운영자가 볼 곳이 두 군데가 된다.
 */

import { useState } from 'react';

const API = process.env.NEXT_PUBLIC_API_ENDPOINT ?? 'https://carvior.kr/api/v1';

const BIZ_TYPES = ['자동차 매매상사', '수출 상사', '수출 매입딜러', '폐차장 · 부품 재활용', '기타'];
const DEALS = ['내수 판매', '수출', '폐차'];

export default function DealerApplyForm() {
  const [form, setForm] = useState({
    company: '', name: '', contact: '', bizType: '', bizNo: '', memo: '',
  });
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
