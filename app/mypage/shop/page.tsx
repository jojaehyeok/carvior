'use client';

/*
  사무장이 보는 "우리 상사 소속 신청".

  왜 이 화면이 필요한가 — 전에는 상호나 사업자번호가 같으면 같은 상사로 보고 매물을
  열어 줬다. 값이 같은 것과 그 상사 사람인 것은 다르고, 그러면 남의 상사 번호를 자기
  계정에 적은 사람에게도 그대로 열린다. 확인하는 사람이 있어야 한다.

  그 사람이 사무장인 이유: 딜러는 상사에 소속된 경우가 많고 사무장은 사무실에 상주한다.
  누가 우리 상사 사람인지는 사무실에 계신 분이 가장 잘 안다.

  ⚠ 상사 번호를 화면에서 보내지 않는다. 서버가 부르는 사람의 계정에서 읽는다 —
    번호를 보내게 두면 아무 번호나 적어 넣고 남의 상사 신청자 명단을 꺼내 볼 수 있다.
*/

import { useSession } from 'next-auth/react';
import { useRouter } from 'next/navigation';
import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';

const API = process.env.NEXT_PUBLIC_API_ENDPOINT;

interface Applicant {
  id: number;
  name: string | null;
  email: string | null;
  phone: string | null;
  companyName: string | null;
  dealerStatus: string;
  shopStatus: string;
  createdAt: string;
}

const STATUS_LABEL: Record<string, { text: string; cls: string }> = {
  pending:  { text: '승인 대기', cls: 'bg-amber-50 text-amber-700 border-amber-200' },
  approved: { text: '승인됨',   cls: 'bg-emerald-50 text-emerald-700 border-emerald-200' },
  rejected: { text: '거절됨',   cls: 'bg-red-50 text-red-600 border-red-200' },
  none:     { text: '-',        cls: 'bg-gray-50 text-gray-400 border-gray-200' },
};

export default function MypageShopPage() {
  const { data: session, status } = useSession();
  const router = useRouter();
  const user = session?.user as { id?: number | string } | undefined;

  const [rows, setRows] = useState<Applicant[]>([]);
  const [loading, setLoading] = useState(true);
  const [denied, setDenied] = useState(false);
  const [busyId, setBusyId] = useState<number | null>(null);

  useEffect(() => {
    if (status === 'unauthenticated') router.push('/login');
  }, [status, router]);

  const load = useCallback(async () => {
    if (!user?.id) return;
    setLoading(true);
    try {
      const res = await fetch(`${API}/users/${user.id}/shop-applicants`);
      if (res.status === 401) { setDenied(true); return; }
      const data = await res.json();
      setRows(Array.isArray(data) ? data : []);
    } catch {
      /* 목록을 못 읽어도 화면은 열어 둔다 — 새로고침하면 된다 */
    } finally {
      setLoading(false);
    }
  }, [user?.id]);

  useEffect(() => {
    if (status === 'authenticated') void load();
  }, [status, load]);

  const review = async (targetId: number, action: 'approve' | 'reject') => {
    if (!user?.id) return;
    if (action === 'reject' && !confirm('이 분의 소속 신청을 거절하시겠습니까?')) return;

    setBusyId(targetId);
    try {
      const res = await fetch(`${API}/users/${user.id}/review-shop`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ targetId, action }),
      });
      const data = await res.json().catch(() => null);
      if (!res.ok) throw new Error(data?.message ?? '');
      await load();
    } catch (e: any) {
      alert(e?.message || '처리에 실패했습니다. 잠시 후 다시 시도해주세요.');
    } finally {
      setBusyId(null);
    }
  };

  if (status === 'loading' || (loading && !denied)) {
    return <div className="min-h-screen flex items-center justify-center text-sm text-gray-400">불러오는 중…</div>;
  }

  // 사무장이 아닌 분께는 왜 못 보는지 말해 준다 — 빈 화면만 뜨면 고장으로 보인다.
  if (denied) {
    return (
      <div className="min-h-screen bg-gray-50 px-5 py-10">
        <div className="max-w-lg mx-auto bg-white rounded-2xl border border-gray-100 shadow-sm px-6 py-8 text-center">
          <p className="text-sm font-black text-gray-800 mb-2">사무장님만 보실 수 있어요</p>
          <p className="text-xs text-gray-500 leading-relaxed mb-5">
            이 화면은 우리 상사로 들어온 소속 신청을 승인하는 자리예요.<br />
            사무장으로 가입하신 뒤 카비어의 승인을 받으시면 열립니다.
          </p>
          <Link href="/mypage/settings" className="text-xs font-bold text-violet-600 underline">
            계정 설정으로 돌아가기
          </Link>
        </div>
      </div>
    );
  }

  const pending = rows.filter(r => r.shopStatus === 'pending');
  const others  = rows.filter(r => r.shopStatus !== 'pending');

  return (
    <div className="min-h-screen bg-gray-50 px-5 py-8">
      <div className="max-w-lg mx-auto space-y-4">
        <div>
          <Link href="/mypage/settings" className="text-xs text-gray-400 hover:text-gray-600">← 계정 설정</Link>
          <h1 className="text-xl font-black text-gray-900 mt-2">우리 상사 소속 신청</h1>
          <p className="text-xs text-gray-500 mt-1 leading-relaxed">
            승인하신 분만 같은 상사 매물을 함께 보고 관리하실 수 있어요.
            모르는 분이면 승인하지 마세요 — 승인하면 우리 상사 매물이 그분께 열립니다.
          </p>
        </div>

        {/* 대기 중 — 할 일이 있는 것부터 */}
        <div className="bg-white rounded-2xl border border-gray-100 shadow-sm px-5 py-5">
          <p className="text-xs font-black text-gray-700 mb-3">
            승인 대기 {pending.length > 0 && <span className="text-amber-600">({pending.length})</span>}
          </p>
          {pending.length === 0 ? (
            <p className="text-xs text-gray-400 py-3">지금은 기다리는 신청이 없어요.</p>
          ) : (
            <ul className="space-y-2.5">
              {pending.map(r => (
                <li key={r.id} className="rounded-xl border border-amber-200 bg-amber-50/50 px-3.5 py-3">
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <p className="text-sm font-bold text-gray-900 truncate">{r.name ?? '이름 없음'}</p>
                      <p className="text-[11px] text-gray-500 mt-0.5">{r.phone ?? r.email ?? '-'}</p>
                      {r.dealerStatus === 'approved' && (
                        <span className="inline-block mt-1.5 text-[10px] font-bold text-violet-700 bg-violet-50 border border-violet-200 rounded-full px-2 py-0.5">
                          딜러 승인됨
                        </span>
                      )}
                    </div>
                    <div className="flex gap-1.5 shrink-0">
                      <button
                        onClick={() => review(r.id, 'approve')}
                        disabled={busyId === r.id}
                        className="px-3 py-2 rounded-lg bg-violet-600 text-white text-xs font-bold disabled:opacity-50 hover:bg-violet-500 transition-colors"
                      >
                        승인
                      </button>
                      <button
                        onClick={() => review(r.id, 'reject')}
                        disabled={busyId === r.id}
                        className="px-3 py-2 rounded-lg bg-white border border-gray-200 text-gray-500 text-xs font-bold disabled:opacity-50 hover:bg-gray-50 transition-colors"
                      >
                        거절
                      </button>
                    </div>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </div>

        {/* 이미 처리한 것 */}
        <div className="bg-white rounded-2xl border border-gray-100 shadow-sm px-5 py-5">
          <p className="text-xs font-black text-gray-700 mb-3">우리 상사 ({others.length})</p>
          {others.length === 0 ? (
            <p className="text-xs text-gray-400 py-3">아직 승인하신 분이 없어요.</p>
          ) : (
            <ul className="divide-y divide-gray-50">
              {others.map(r => {
                const badge = STATUS_LABEL[r.shopStatus] ?? STATUS_LABEL.none;
                return (
                  <li key={r.id} className="py-2.5 flex items-center justify-between gap-3">
                    <div className="min-w-0">
                      <p className="text-sm font-bold text-gray-800 truncate">{r.name ?? '이름 없음'}</p>
                      <p className="text-[11px] text-gray-400 mt-0.5">{r.phone ?? r.email ?? '-'}</p>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <span className={`text-[10px] font-bold border rounded-full px-2 py-0.5 ${badge.cls}`}>
                        {badge.text}
                      </span>
                      {r.shopStatus === 'approved' && (
                        <button
                          onClick={() => review(r.id, 'reject')}
                          disabled={busyId === r.id}
                          className="text-[11px] text-gray-400 underline disabled:opacity-50 hover:text-red-500"
                        >
                          내보내기
                        </button>
                      )}
                      {r.shopStatus === 'rejected' && (
                        <button
                          onClick={() => review(r.id, 'approve')}
                          disabled={busyId === r.id}
                          className="text-[11px] text-violet-600 underline disabled:opacity-50"
                        >
                          승인
                        </button>
                      )}
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      </div>
    </div>
  );
}
