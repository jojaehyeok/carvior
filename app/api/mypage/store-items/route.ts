import { NextRequest, NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/auth';

const NEST = process.env.NEST_API_URL ?? 'http://localhost:4000/api';

/**
 * 로그인한 사람의 회원 번호.
 *
 * 세션에 번호가 없을 때가 있어서(소셜로 들어온 첫 세션 등) 이메일로 한 번 더 찾는다.
 * 못 찾으면 null — 부르는 쪽이 거절한다.
 */
async function currentUserId(): Promise<number | null> {
  const session = await getServerSession(authOptions);
  if (!session?.user) return null;

  let userId = (session.user as any).id;
  if (!userId || isNaN(Number(userId))) {
    const email = session.user.email;
    if (email) {
      try {
        const userRes = await fetch(`${NEST}/v1/users/by-email?email=${encodeURIComponent(email)}`, {
          signal: AbortSignal.timeout(3000),
        });
        if (userRes.ok) {
          const u = await userRes.json();
          userId = u.id;
        }
      } catch {}
    }
  }
  if (!userId || isNaN(Number(userId))) return null;
  return Number(userId);
}

export async function GET() {
  const userId = await currentUserId();
  if (userId == null) return NextResponse.json([]);

  try {
    const res = await fetch(`${NEST}/v1/admin/store-items/my?userId=${userId}`, {
      signal: AbortSignal.timeout(5000),
    });
    if (!res.ok) return NextResponse.json([], { status: 200 });
    return NextResponse.json(await res.json());
  } catch {
    return NextResponse.json([], { status: 200 });
  }
}

/**
 * 내 매물 고치기 — 판매완료 표시 같은 것.
 *
 * ⚠ 전에는 **로그인했는지만** 보고 번호를 그대로 넘겼다. 그래서 아무나 남의 매물
 *   번호를 적어 보내면 그 차를 판매완료로 바꿀 수 있었다. 내 것이 맞는지 먼저 본다.
 *
 * 내 것이 아니면 404 로 답한다. 403("남의 것입니다")으로 답하면 번호를 하나씩
 *   넣어 보는 것만으로 **어느 번호가 살아 있는지**를 알려주는 셈이 된다.
 */
export async function PATCH(req: NextRequest) {
  const userId = await currentUserId();
  if (userId == null) return NextResponse.json({ error: '로그인 필요' }, { status: 401 });

  const id = req.nextUrl.searchParams.get('id');
  if (!id || isNaN(Number(id))) return NextResponse.json({ error: 'id 필요' }, { status: 400 });

  /*
    주인 확인.

    내 매물 목록을 받아서 그 안에 있는 번호인지 본다. 매물 한 건을 직접 읽는 길
    (/store-items/:id)은 내부 열쇠가 걸려 있어 여기서 못 쓴다 — 목록 쪽이 이미
    userId 로 걸러서 나오므로 같은 답을 준다.
  */
  let mine = false;
  try {
    const res = await fetch(`${NEST}/v1/admin/store-items/my?userId=${userId}`, {
      signal: AbortSignal.timeout(5000),
    });
    if (!res.ok) return NextResponse.json({ error: '확인하지 못했습니다' }, { status: 502 });
    const rows = (await res.json()) as { id: number }[];
    mine = Array.isArray(rows) && rows.some((r) => Number(r.id) === Number(id));
  } catch {
    // 확인을 못 했으면 **막는다.** 못 열어서 전화가 오는 편이, 남의 차가 바뀌는 것보다 낫다.
    return NextResponse.json({ error: '확인하지 못했습니다' }, { status: 502 });
  }
  if (!mine) return NextResponse.json({ error: '찾을 수 없습니다' }, { status: 404 });

  const body = await req.json();
  try {
    const res = await fetch(`${NEST}/v1/admin/store-items?id=${id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(5000),
    });
    if (!res.ok) return NextResponse.json({ error: '업데이트 실패' }, { status: res.status });
    return NextResponse.json(await res.json());
  } catch {
    return NextResponse.json({ error: '서버 오류' }, { status: 500 });
  }
}
