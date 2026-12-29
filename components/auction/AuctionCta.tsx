'use client';

/** 신청 폼 아래 보조 줄 — 채널톡은 window 를 만져야 해서 클라이언트로 뗀다. */

import Link from 'next/link';

export default function AuctionCta() {
  const openChannelTalk = () => {
    (window as any).ChannelIO?.('show');
  };

  return (
    <div className="mt-10 pt-8 border-t border-zinc-800 flex flex-wrap items-center gap-3 justify-center">
      <p className="text-xs text-zinc-500 w-full text-center mb-1">
        이미 승인된 딜러이신가요?
      </p>
      <Link
        href="/auction/market"
        className="bg-zinc-800 hover:bg-zinc-700 text-white font-black px-5 py-2.5 rounded-xl text-xs transition-colors"
      >
        입찰 화면으로
      </Link>
      <button
        onClick={openChannelTalk}
        className="border border-zinc-700 text-zinc-400 font-bold px-5 py-2.5 rounded-xl text-xs hover:border-zinc-500 transition-colors"
      >
        문의하기
      </button>
    </div>
  );
}
