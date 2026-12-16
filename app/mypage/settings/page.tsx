'use client';

import { useSession } from 'next-auth/react';
import { useRouter } from 'next/navigation';
import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';

const API = process.env.NEXT_PUBLIC_API_ENDPOINT;

export default function MypageSettingsPage() {
  const { data: session, status, update } = useSession();
  const router = useRouter();
  const user = session?.user as any;
  const fileRef = useRef<HTMLInputElement>(null);

  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [image, setImage] = useState('');
  const [uploading, setUploading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);

  // 소속 상호명 — 카비어 비즈(상사 통합관리)가 이 이름으로 상사를 가린다.
  // /register 의 "사업자 있어요" 칸에만 있어서, 카카오·네이버로 가입한 사람은 영영
  // 비어 있었다 — 그러면 비즈로 넘어가도 합류할 상사를 못 찾는다.
  const [companyName, setCompanyName] = useState('');
  // 등록된 상사 상호 목록. 손으로 치면 띄어쓰기 하나로 매칭이 깨지므로 고르게 한다.
  const [shopNames, setShopNames] = useState<string[]>([]);

  /*
    소속 상사 — 사무장이 승인해야 확정된다.

    상호만 적던 때와 다르다. 전에는 상호 글자가 같으면 같은 상사로 쳤는데, 그러면 남의
    상호를 적은 사람에게도 그 상사 매물이 열렸다 — 확인한 사람이 아무도 없었기 때문이다.
    이제는 사업자등록번호로 신청을 올리고, 그 상사 사무장이 승인해야 들어온다.
  */
  const [shopBizNo, setShopBizNo]     = useState('');
  const [shopStatus, setShopStatus]   = useState('none');
  const [shopRole, setShopRole]       = useState('none');
  const [shopSaving, setShopSaving]   = useState(false);
  const [shopNotice, setShopNotice]   = useState('');

  const [marketingConsent, setMarketingConsent] = useState(false);
  const [consentSaving, setConsentSaving] = useState(false);

  const [newPassword, setNewPassword] = useState('');
  const [newPassword2, setNewPassword2] = useState('');
  const [pwSaving, setPwSaving] = useState(false);
  const [pwSaved, setPwSaved] = useState(false);

  useEffect(() => {
    if (status === 'unauthenticated') router.push('/login');
  }, [status, router]);

  useEffect(() => {
    if (!user) return;
    setName(user.name ?? '');
    setImage(user.image ?? '');
  }, [user]);

  useEffect(() => {
    if (status !== 'authenticated') return;
    fetch('/api/mypage/marketing-consent')
      .then(r => r.json())
      .then(data => setMarketingConsent(!!data.marketingConsent))
      .catch(() => {});
  }, [status]);

  /*
    등록된 상사 목록을 받아 "소속" 칸의 후보로 쓴다.

    실패해도 조용히 넘어간다 — 목록이 비면 그냥 직접 입력 칸이 된다. 여기서 에러를
    띄우면 비즈가 잠깐 멈춘 동안 계정 설정 화면 전체가 못 쓰게 보인다.
  */
  useEffect(() => {
    fetch(`${API}/biz/shop-names`)
      .then(r => r.json())
      .then(d => setShopNames(Array.isArray(d) ? d : []))
      .catch(() => {});
  }, []);

  // 세션엔 phone이 안 들어있어서(next-auth 콜백에 phone 미포함) 백엔드에서 직접 조회
  useEffect(() => {
    if (status !== 'authenticated' || !user?.email) return;
    fetch(`${API}/users/by-email?email=${encodeURIComponent(user.email)}`)
      .then(r => r.json())
      .then(data => {
        setPhone(data?.phone ?? '');
        setCompanyName(data?.companyName ?? '');
        setShopBizNo(data?.shopBizNumber ?? '');
        setShopStatus(data?.shopStatus ?? 'none');
        setShopRole(data?.shopRole ?? 'none');
      })
      .catch(() => {});
  }, [status, user?.email]);

  const toggleMarketingConsent = async () => {
    const next = !marketingConsent;
    setMarketingConsent(next);
    setConsentSaving(true);
    try {
      await fetch('/api/mypage/marketing-consent', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ marketingConsent: next }),
      });
    } catch {
      setMarketingConsent(!next);
    } finally {
      setConsentSaving(false);
    }
  };

  const handleImageChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploading(true);
    try {
      const fd = new FormData();
      fd.append('file', file);
      const res = await fetch(`${API}/users/upload-doc`, { method: 'POST', body: fd });
      const data = await res.json();
      if (data.url) setImage(data.url);
      else alert('이미지 업로드에 실패했습니다.');
    } catch {
      alert('이미지 업로드 중 오류가 발생했습니다.');
    } finally {
      setUploading(false);
    }
  };

  /*
    소속 신청.

    상호 저장(handleSave)과 따로 둔다. 상호는 그냥 적는 값이고 이건 승인을 거치는
    값이라, 한 버튼으로 묶으면 "저장했는데 왜 소속이 안 바뀌죠"가 된다.
  */
  const applyShop = async () => {
    if (!user?.id) return;
    const digits = shopBizNo.replace(/[^0-9]/g, '');
    if (digits.length < 10) { alert('사업자등록번호를 정확히 입력해주세요.'); return; }

    setShopSaving(true);
    setShopNotice('');
    try {
      const res = await fetch(`${API}/users/${user.id}/apply-shop`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ shopBizNumber: digits, companyName }),
      });
      const data = await res.json().catch(() => null);
      if (!res.ok) throw new Error(data?.message ?? '');
      setShopStatus(data?.shopStatus ?? 'pending');
      setShopNotice(
        data?.hasManager
          ? '신청이 올라갔습니다. 대표님이 승인하시면 같은 상사 매물을 함께 보실 수 있어요.'
          : '신청이 올라갔습니다. 아직 대표님이 등록되지 않은 상사라 카비어가 확인해 드릴게요.',
      );
    } catch (e: any) {
      alert(e?.message || '소속 신청에 실패했습니다. 잠시 후 다시 시도해주세요.');
    } finally {
      setShopSaving(false);
    }
  };

  const handleSave = async () => {
    if (!user?.id) return;
    setSaving(true);
    setSaved(false);
    try {
      const res = await fetch(`${API}/users/${user.id}/admin-info`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name, phone, companyName, profileImage: image }),
      });
      if (!res.ok) throw new Error();
      await update({ name, image });
      setSaved(true);
      setTimeout(() => setSaved(false), 2000);
    } catch {
      alert('저장에 실패했습니다. 잠시 후 다시 시도해주세요.');
    } finally {
      setSaving(false);
    }
  };

  const handleSetPassword = async () => {
    if (!user?.id) return;
    if (newPassword.length < 8) { alert('비밀번호는 8자 이상이어야 합니다.'); return; }
    if (newPassword !== newPassword2) { alert('비밀번호가 일치하지 않습니다.'); return; }
    setPwSaving(true);
    setPwSaved(false);
    try {
      const res = await fetch(`${API}/users/${user.id}/password`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ password: newPassword }),
      });
      if (!res.ok) throw new Error();
      setNewPassword('');
      setNewPassword2('');
      setPwSaved(true);
      setTimeout(() => setPwSaved(false), 2000);
    } catch {
      alert('비밀번호 설정에 실패했습니다. 잠시 후 다시 시도해주세요.');
    } finally {
      setPwSaving(false);
    }
  };

  if (status === 'loading') {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gray-50">
        <div className="w-8 h-8 border-4 border-violet-200 border-t-violet-600 rounded-full animate-spin" />
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gray-50">
      <div className="bg-zinc-800 text-white px-6 py-6">
        <div className="max-w-lg mx-auto flex items-center gap-3">
          <Link href="/mypage" className="text-white/50 hover:text-white transition-colors">←</Link>
          <p className="font-bold text-lg">계정 설정</p>
        </div>
      </div>

      <div className="max-w-lg mx-auto px-4 py-8 space-y-6">
        {/* 프로필 */}
        <div className="bg-white rounded-2xl border border-gray-100 shadow-sm px-5 py-6">
          <p className="text-xs font-black text-gray-700 mb-4">프로필</p>

          <div className="flex flex-col items-center mb-5">
            <button
              onClick={() => fileRef.current?.click()}
              className="relative w-20 h-20 rounded-full overflow-hidden ring-2 ring-gray-100 group"
            >
              {image ? (
                <img src={image} alt="" className="w-full h-full object-cover" />
              ) : (
                <div className="w-full h-full bg-violet-500 flex items-center justify-center text-2xl font-black text-white">
                  {name?.[0] ?? '?'}
                </div>
              )}
              <div className="absolute inset-0 bg-black/40 opacity-0 group-hover:opacity-100 flex items-center justify-center text-white text-[10px] font-bold transition-opacity">
                {uploading ? '업로드 중…' : '사진 변경'}
              </div>
            </button>
            <input ref={fileRef} type="file" accept="image/*" className="hidden" onChange={handleImageChange} />
          </div>

          <label className="block">
            <span className="text-xs font-bold text-gray-500 mb-1.5 block">닉네임</span>
            <input
              type="text"
              value={name}
              onChange={e => setName(e.target.value)}
              placeholder="닉네임을 입력하세요"
              className="w-full px-4 py-3 rounded-xl border border-gray-200 text-sm focus:outline-none focus:border-violet-500"
            />
          </label>

          <label className="block mt-4">
            <span className="text-xs font-bold text-gray-500 mb-1.5 block">휴대폰번호</span>
            <input
              type="tel"
              value={phone}
              onChange={e => setPhone(e.target.value)}
              placeholder="010-0000-0000"
              className="w-full px-4 py-3 rounded-xl border border-gray-200 text-sm focus:outline-none focus:border-violet-500"
            />
            <span className="text-[11px] text-gray-400 mt-1 block">검차 신청 내역 확인 등에 사용돼요.</span>
          </label>

          <label className="block">
            <span className="text-xs font-bold text-gray-500 mb-1.5 block">소속 (상호명)</span>
            <input
              type="text"
              list="carvior-shop-names"
              value={companyName}
              onChange={e => setCompanyName(e.target.value)}
              placeholder={shopNames.length > 0 ? '상호를 입력하거나 목록에서 고르세요' : '예) 애니원모터스'}
              className="w-full px-4 py-3 rounded-xl border border-gray-200 text-sm focus:outline-none focus:border-violet-500"
            />
            {/* 등록된 상사는 고르게, 아직 안 들어온 상사는 직접 치게 — 둘 다 막지 않는다 */}
            <datalist id="carvior-shop-names">
              {shopNames.map(n => <option key={n} value={n} />)}
            </datalist>
            <span className="text-[11px] text-gray-400 mt-1 block">
              {shopNames.includes(companyName.trim()) && companyName.trim()
                ? '✓ 등록된 상사예요. 카비어 비즈에서 바로 들어가실 수 있어요.'
                : '상사에 소속돼 계시면 상호를 적어주세요. 칸을 누르면 등록된 상사 목록이 나와요.'}
            </span>
          </label>

          {/*
            소속 승인 — 사업자등록번호로 신청하고 사무장이 승인한다.

            상호 칸과 나란히 두되 버튼을 따로 둔다. 상호는 그냥 적는 값이고 이건 승인을
            거치는 값이라, 한 버튼으로 묶으면 "저장했는데 왜 소속이 안 바뀌죠"가 된다.
          */}
          <div className="rounded-xl border border-gray-200 bg-gray-50/70 px-4 py-4 mt-1">
            <p className="text-xs font-bold text-gray-700 mb-1">소속 상사 승인</p>
            <p className="text-[11px] text-gray-400 mb-3 leading-relaxed">
              사업자등록번호로 신청하시면 그 상사 대표님·사무장님이 승인합니다. 승인되신 뒤에야
              같은 상사 분들이 올린 매물을 함께 보고 관리하실 수 있어요.
            </p>

            {shopRole === 'owner' || shopRole === 'manager' ? (
              <div className="rounded-lg bg-amber-50 border border-amber-200 px-3 py-2.5">
                <p className="text-xs font-bold text-amber-800">
                  {shopRole === 'owner' ? '상사 대표님으로 승인되셨어요' : '사무장님으로 지정되셨어요'}
                </p>
                <a href="/mypage/shop" className="text-[11px] text-amber-700 underline mt-0.5 inline-block">
                  우리 상사 소속 신청 보러 가기 →
                </a>
              </div>
            ) : (
              <>
                <div className="flex gap-2">
                  <input
                    type="text"
                    inputMode="numeric"
                    value={shopBizNo}
                    onChange={e => setShopBizNo(e.target.value)}
                    placeholder="사업자등록번호 (000-00-00000)"
                    className="flex-1 px-3 py-2.5 rounded-lg border border-gray-200 text-sm focus:outline-none focus:border-violet-500 bg-white"
                  />
                  <button
                    onClick={applyShop}
                    disabled={shopSaving}
                    className="px-4 py-2.5 rounded-lg bg-violet-600 text-white text-xs font-bold disabled:opacity-50 hover:bg-violet-500 transition-colors shrink-0"
                  >
                    {shopSaving ? '신청 중…' : shopStatus === 'approved' ? '다시 신청' : '소속 신청'}
                  </button>
                </div>

                {/* 지금 어디쯤 와 있는지 — 아무 말도 없으면 눌렀는지도 모른다 */}
                <p className="text-[11px] mt-2 leading-relaxed">
                  {shopNotice ? (
                    <span className="text-violet-600">{shopNotice}</span>
                  ) : shopStatus === 'approved' ? (
                    <span className="text-emerald-600 font-bold">
                      ✓ 소속이 승인됐어요. 같은 상사 매물을 함께 보실 수 있어요.
                    </span>
                  ) : shopStatus === 'pending' ? (
                    <span className="text-amber-600">대표님 승인을 기다리는 중이에요.</span>
                  ) : shopStatus === 'rejected' ? (
                    <span className="text-red-500">
                      승인이 거절됐어요. 번호를 확인하시고 다시 신청해 주세요.
                    </span>
                  ) : (
                    <span className="text-gray-400">사무실에 계신 분께 여쭤보시면 번호를 아세요.</span>
                  )}
                </p>
              </>
            )}
          </div>

          <button
            onClick={handleSave}
            disabled={saving || uploading || !name.trim()}
            className="w-full mt-4 py-3 rounded-xl bg-violet-600 text-white text-sm font-bold disabled:opacity-50 hover:bg-violet-500 transition-colors"
          >
            {saving ? '저장 중…' : saved ? '저장됨 ✓' : '저장하기'}
          </button>
        </div>

        {/* 비밀번호 설정 */}
        <div className="bg-white rounded-2xl border border-gray-100 shadow-sm px-5 py-6">
          <p className="text-xs font-black text-gray-700 mb-1">이메일 로그인 비밀번호</p>
          <p className="text-[11px] text-gray-400 mb-4">
            카카오·네이버로 가입하셨어도 여기서 비밀번호를 설정하면 이메일+비밀번호로도 로그인하실 수 있어요.
          </p>
          <div className="space-y-2.5">
            <input
              type="password"
              value={newPassword}
              onChange={e => setNewPassword(e.target.value)}
              placeholder="새 비밀번호 (8자 이상)"
              className="w-full px-4 py-3 rounded-xl border border-gray-200 text-sm focus:outline-none focus:border-violet-500"
            />
            <input
              type="password"
              value={newPassword2}
              onChange={e => setNewPassword2(e.target.value)}
              placeholder="새 비밀번호 확인"
              className="w-full px-4 py-3 rounded-xl border border-gray-200 text-sm focus:outline-none focus:border-violet-500"
            />
          </div>
          <button
            onClick={handleSetPassword}
            disabled={pwSaving || !newPassword || !newPassword2}
            className="w-full mt-3 py-3 rounded-xl bg-violet-600 text-white text-sm font-bold disabled:opacity-50 hover:bg-violet-500 transition-colors"
          >
            {pwSaving ? '설정 중…' : pwSaved ? '설정됨 ✓' : '비밀번호 설정하기'}
          </button>
        </div>

        {/* 계정 설정 */}
        <div className="bg-white rounded-2xl border border-gray-100 shadow-sm px-5 py-6">
          <p className="text-xs font-black text-gray-700 mb-3">알림 설정</p>

          <label className="flex items-center justify-between gap-2.5 cursor-pointer select-none">
            <span className="text-sm text-gray-700">광고성 정보 수신 동의</span>
            <div
              onClick={toggleMarketingConsent}
              className={`w-10 h-6 rounded-full transition-colors relative shrink-0 ${consentSaving ? 'opacity-50' : ''} ${marketingConsent ? 'bg-violet-600' : 'bg-gray-200'}`}
            >
              <span className={`absolute top-1 w-4 h-4 bg-white rounded-full shadow transition-transform ${marketingConsent ? 'translate-x-5' : 'translate-x-1'}`} />
            </div>
          </label>

          <div className="flex gap-4 mt-4 pt-3 border-t border-gray-100">
            <a href="/policy/privacy" target="_blank" rel="noopener noreferrer" className="text-[11px] text-gray-400 underline">개인정보처리방침</a>
            <a href="/policy/terms" target="_blank" rel="noopener noreferrer" className="text-[11px] text-gray-400 underline">이용약관</a>
          </div>
        </div>
      </div>
    </div>
  );
}
