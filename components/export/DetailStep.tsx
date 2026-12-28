'use client';

/**
 * 3단계 — 나머지와 동의.
 *
 * ⚠ privacyAgreed 는 실제 체크값을 보낸다. 전에 true 로 박아 보낸 적이 있는데,
 *   동의를 받은 적이 없는데 받았다고 기록되던 것이다. 이 폼은 받은 정보를
 *   제휴 수출업자·폐차업체(제3자)에게 넘기므로 수집·이용과 제3자 제공을 같이 받는다.
 */

import PrivacyModal from '@/components/PrivacyModal';
import { useState } from 'react';

export const TYPE_OPTIONS = ['수출', '폐차', '둘 다 상관없이 높은 곳으로'];

export interface DetailForm {
  name: string; contact: string; year: string; mileage: string;
  region: string; type: string; memo: string;
}

interface Props {
  carNumber: string;
  carModel: string;
  form: DetailForm;
  onChange: (patch: Partial<DetailForm>) => void;
  wantInspection: boolean;
  onWantInspection: (v: boolean) => void;
  privacyAgreed: boolean;
  onPrivacyAgreed: (v: boolean) => void;
  loading: boolean;
  onBack: () => void;
  onSubmit: () => void;
}

const field = 'w-full px-4 py-3.5 bg-slate-50 border-2 border-slate-200 rounded-xl outline-none text-slate-900 text-sm placeholder:text-slate-300 focus:border-violet-500 focus:bg-white transition-colors';

export default function DetailStep(p: Props) {
  const [showPrivacy, setShowPrivacy] = useState(false);
  const ready = p.form.name.trim() && p.form.contact.trim() && p.privacyAgreed;

  return (
    <div className="w-full max-w-lg mx-auto">
      <div className="bg-white rounded-3xl shadow-xl shadow-slate-200/60 border border-slate-100 p-6 sm:p-8">
        <button type="button" onClick={p.onBack} className="text-xs font-bold text-slate-400 hover:text-slate-600 mb-3">← 뒤로</button>

        <div className="flex items-center gap-2 mb-6 p-3.5 bg-violet-50 border border-violet-100 rounded-xl">
          <span className="px-2.5 py-1 bg-white rounded-lg text-sm font-black text-slate-900 border border-violet-200">{p.carNumber}</span>
          <span className="text-sm font-bold text-slate-700 truncate">{p.carModel}</span>
        </div>

        <div className="grid grid-cols-2 gap-3 mb-3">
          <div>
            <label className="block text-xs font-bold text-slate-500 mb-1.5">연식</label>
            <input value={p.form.year} onChange={e => p.onChange({ year: e.target.value })} placeholder="2015" inputMode="numeric" className={field} />
          </div>
          <div>
            <label className="block text-xs font-bold text-slate-500 mb-1.5">주행거리 (km)</label>
            <input value={p.form.mileage} onChange={e => p.onChange({ mileage: e.target.value })} placeholder="120000" inputMode="numeric" className={field} />
          </div>
        </div>

        <label className="block text-xs font-bold text-slate-500 mb-1.5">어느 쪽으로 보실까요</label>
        <select value={p.form.type} onChange={e => p.onChange({ type: e.target.value })} className={field + ' mb-3'}>
          {TYPE_OPTIONS.map(o => <option key={o} value={o}>{o}</option>)}
        </select>

        <div className="grid grid-cols-2 gap-3 mb-3">
          <div>
            <label className="block text-xs font-bold text-slate-500 mb-1.5">이름 *</label>
            <input value={p.form.name} onChange={e => p.onChange({ name: e.target.value })} placeholder="홍길동" className={field} />
          </div>
          <div>
            <label className="block text-xs font-bold text-slate-500 mb-1.5">연락처 *</label>
            <input value={p.form.contact} onChange={e => p.onChange({ contact: e.target.value })} placeholder="010-0000-0000" inputMode="tel" className={field} />
          </div>
        </div>

        <label className="block text-xs font-bold text-slate-500 mb-1.5">차량 위치</label>
        <input value={p.form.region} onChange={e => p.onChange({ region: e.target.value })} placeholder="예) 경기 안양시" className={field + ' mb-3'} />

        <label className="block text-xs font-bold text-slate-500 mb-1.5">더 알려 주실 것</label>
        <textarea value={p.form.memo} onChange={e => p.onChange({ memo: e.target.value })} rows={3}
          placeholder="사고이력, 침수여부 등 참고할 내용이 있으면 적어 주세요"
          className={field + ' resize-none mb-5'} />

        {/* 검차를 함께 — 수출가는 상태에서 갈려서, 리포트가 있으면 현장 감가가 안 생긴다 */}
        <label className="flex items-start gap-3 p-4 mb-3 bg-violet-50 border border-violet-200 rounded-xl cursor-pointer">
          <input type="checkbox" checked={p.wantInspection} onChange={e => p.onWantInspection(e.target.checked)}
            className="mt-0.5 w-4 h-4 accent-violet-600 cursor-pointer shrink-0" />
          <span className="text-[12px] leading-relaxed text-slate-600 select-none">
            <span className="font-black text-violet-700">검차도 같이 받고 싶어요</span>
            <span className="block mt-1">
              진단 리포트가 있으면 업체가 현장에서 깎지 못합니다. 담당자가 견적과 검차 일정을 같이 잡아 드립니다.
              (검차비는 별도이며 연락드릴 때 안내합니다)
            </span>
          </span>
        </label>

        <label className="flex items-start gap-3 p-4 mb-5 bg-slate-50 border border-slate-200 rounded-xl cursor-pointer">
          <input type="checkbox" checked={p.privacyAgreed} onChange={e => p.onPrivacyAgreed(e.target.checked)}
            className="mt-0.5 w-4 h-4 accent-violet-600 cursor-pointer shrink-0" />
          <span className="text-[11px] leading-relaxed text-slate-500 select-none">
            <span className="font-black text-slate-900">[필수] </span>
            개인정보 수집·이용 및 제3자 제공에 동의합니다. 남겨 주신 이름·연락처·차량 정보는 견적 산정을 위해
            카비어 제휴 수출업자·폐차업체에 제공되며, 제공받은 업체가 직접 연락드립니다.{' '}
            <button type="button" onClick={e => { e.preventDefault(); setShowPrivacy(true); }}
              className="font-bold underline underline-offset-2 text-slate-700 hover:text-slate-900">내용 보기</button>
          </span>
        </label>

        <button type="button" onClick={p.onSubmit} disabled={!ready || p.loading}
          className="w-full py-4 rounded-2xl text-base font-black transition-all bg-violet-600 text-white hover:bg-violet-700 active:scale-[0.99] disabled:bg-slate-200 disabled:text-slate-400 disabled:cursor-not-allowed">
          {p.loading ? '보내는 중…' : !p.privacyAgreed ? '개인정보 제공 동의가 필요합니다' : '무료 견적 신청하기 →'}
        </button>
        <p className="text-center text-slate-400 text-[11px] mt-3">상담 무료 · 영업일 1~2일 내 연락 · 070-4138-2017</p>
      </div>
      {showPrivacy && <PrivacyModal onClose={() => setShowPrivacy(false)} />}
    </div>
  );
}
