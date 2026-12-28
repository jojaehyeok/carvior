'use client';

/**
 * 앱 다운로드.
 *
 * 내팔의 .row.appdown 과 같은 골격이다 — 왼쪽은 QR, 오른쪽은 스토어 배지.
 *
 * ⚠ 스토어 링크는 아래 STORE 한 곳에만 둔다. 아직 심사가 안 끝나서 비어 있는데,
 *   없는 링크로 배지를 깔아 두면 눌러 본 사람이 404 를 본다. 비어 있으면 섹션이
 *   알아서 "준비 중" 으로 바뀌고, 링크를 채우는 순간 QR 과 배지가 같이 켜진다.
 */

import Reveal from './Reveal';

const STORE = {
  /** 예: https://apps.apple.com/kr/app/.../id0000000000 */
  ios: '',
  /** 예: https://play.google.com/store/apps/details?id=com.carvior.app */
  android: '',
};

/** QR 은 외부 서비스를 부르지 않고 링크가 정해지면 파일로 넣는다. */
const QR_IMAGE = '';

export default function AppDownload() {
  const ready = !!(STORE.ios || STORE.android);

  return (
    <section className="bg-zinc-950">
      <div className="max-w-5xl mx-auto px-5 py-16 md:py-24">
        <Reveal dir="up">
          <h3 className="text-[26px] md:text-[34px] font-black text-white text-center mb-3">
            카비어 앱
          </h3>
          <p className="text-[14px] text-zinc-400 text-center mb-12">
            차번호 한 칸이면 조회부터 등록까지 앱에서 끝납니다
          </p>
        </Reveal>

        {!ready ? (
          <Reveal dir="up" delay={200}>
            <div className="max-w-md mx-auto rounded-3xl border border-dashed border-white/15 bg-white/[0.03] p-8 text-center">
              <p className="text-[15px] font-black text-white mb-2">출시 준비 중입니다</p>
              <p className="text-[12.5px] text-zinc-400 leading-relaxed mb-6">
                스토어 심사가 끝나는 대로 여기에 설치 링크가 올라옵니다.<br />
                그때까지는 웹에서 그대로 이용하실 수 있습니다.
              </p>
              <a
                href="/sell"
                className="inline-block px-6 py-3 rounded-xl bg-violet-600 hover:bg-violet-500 text-white text-[13.5px] font-black transition-colors"
              >
                웹에서 내 차 조회하기 ›
              </a>
            </div>
          </Reveal>
        ) : (
          <div className="grid md:grid-cols-2 gap-6 md:gap-8 max-w-3xl mx-auto">
            <Reveal dir="right">
              <div className="h-full rounded-3xl bg-white/[0.04] border border-white/10 p-7 text-center">
                <p className="text-[15px] font-black text-white mb-1.5">QR코드 스캔</p>
                <p className="text-[12px] text-zinc-400 leading-relaxed mb-6">
                  스마트폰으로 QR코드를 스캔하면<br />설치 페이지로 이동합니다
                </p>
                {QR_IMAGE ? (
                  <img
                    src={QR_IMAGE}
                    alt="카비어 앱 설치 QR코드"
                    className="w-36 h-36 mx-auto rounded-2xl bg-white p-2.5"
                  />
                ) : (
                  <div className="w-36 h-36 mx-auto rounded-2xl bg-white/5 border border-white/10 flex items-center justify-center">
                    <span className="text-[11px] text-zinc-500">준비 중</span>
                  </div>
                )}
              </div>
            </Reveal>

            <Reveal dir="left" delay={400}>
              <div className="h-full rounded-3xl bg-white/[0.04] border border-white/10 p-7">
                <p className="text-[15px] font-black text-white mb-1.5">스토어에서 다운</p>
                <p className="text-[12px] text-zinc-400 leading-relaxed mb-6">
                  App Store와 Google Play에서 받으실 수 있습니다
                </p>
                <div className="space-y-3">
                  <StoreButton href={STORE.ios} label="App Store" sub="iPhone · iPad" />
                  <StoreButton href={STORE.android} label="Google Play" sub="Android" />
                </div>
              </div>
            </Reveal>
          </div>
        )}
      </div>
    </section>
  );
}

/** 링크가 없는 스토어는 눌리지 않게 둔다 — 404 로 보내는 것보다 낫다. */
function StoreButton({ href, label, sub }: { href: string; label: string; sub: string }) {
  if (!href) {
    return (
      <div className="flex items-center gap-3 rounded-2xl border border-white/10 bg-white/[0.02] px-4 py-3.5 opacity-50">
        <div className="flex-1">
          <p className="text-[13.5px] font-black text-zinc-400">{label}</p>
          <p className="text-[11px] text-zinc-600">준비 중</p>
        </div>
      </div>
    );
  }
  return (
    <a
      href={href}
      target="_blank"
      rel="noopener noreferrer"
      className="flex items-center gap-3 rounded-2xl border border-white/15 bg-white/5 hover:bg-white/10 px-4 py-3.5 transition-colors"
    >
      <div className="flex-1">
        <p className="text-[13.5px] font-black text-white">{label}</p>
        <p className="text-[11px] text-zinc-400">{sub}</p>
      </div>
      <span className="text-violet-400 text-lg">›</span>
    </a>
  );
}
