'use client';

/**
 * 좌우로 번갈아 놓는 이야기 한 줄.
 *
 * 내팔의 .row / .row.bg / .column.col2 구조를 그대로 가져왔다. 한쪽은 사진,
 * 한쪽은 제목과 글이고, 다음 줄에서 좌우가 뒤집히며 배경색이 번갈아 깔린다.
 * 스크롤하면 양쪽이 서로 다른 방향에서 들어온다.
 *
 * 모바일에서는 세로로 쌓는데, flip 이어도 사진을 위에 둔다 — 작은 화면에서
 * 글부터 나오면 스크롤만 길어 보이고 아무것도 안 보여 준 셈이 된다.
 */

import type { ReactNode } from 'react';
import Reveal from './Reveal';

interface Props {
  title: ReactNode;
  body: ReactNode;
  media: ReactNode;
  /** 사진을 오른쪽으로 보낸다. 줄마다 번갈아 준다. */
  flip?: boolean;
  /** 회색 배경 — 내팔의 .row.bg. */
  bg?: boolean;
  /** 제목 위 작은 글씨. */
  kicker?: string;
}

export default function StoryRow({ title, body, media, flip = false, bg = false, kicker }: Props) {
  return (
    <section className={bg ? 'bg-zinc-50' : 'bg-white'}>
      <div className="max-w-5xl mx-auto px-5 py-16 md:py-24">
        <div className="grid md:grid-cols-2 gap-9 md:gap-14 items-center">
          <Reveal
            dir={flip ? 'left' : 'right'}
            delay={flip ? 400 : 0}
            className={flip ? 'md:order-2' : ''}
          >
            {media}
          </Reveal>

          <Reveal
            dir={flip ? 'right' : 'left'}
            delay={flip ? 0 : 400}
            className={flip ? 'md:order-1' : ''}
          >
            {kicker && (
              <p className="text-[11px] font-bold text-violet-600 tracking-widest uppercase mb-2.5">
                {kicker}
              </p>
            )}
            <h3 className="text-[26px] md:text-[34px] font-black text-zinc-900 leading-[1.25] mb-4 md:mb-5 whitespace-pre-line">
              {title}
            </h3>
            <div className="text-[14px] md:text-[15px] text-zinc-500 leading-[1.85]">{body}</div>
          </Reveal>
        </div>
      </div>
    </section>
  );
}

/**
 * 사진 한 장. 비율을 고정해서 줄마다 높이가 들쭉날쭉하지 않게 한다.
 *
 * ratio 는 원본 비율이 3:2 인 브랜드 사진(public/webp)을 위해 뒀다. 4:3 틀에 넣으면
 * 좌우가 잘리는데, 하필 잘리는 쪽에 사람이 서 있는 장이 있다.
 */
export function StoryPhoto({ src, alt, ratio = '4/3' }: { src: string; alt: string; ratio?: '4/3' | '3/2' }) {
  return (
    <div
      className={`relative rounded-3xl overflow-hidden bg-zinc-100 shadow-xl shadow-zinc-900/5 ${
        ratio === '3/2' ? 'aspect-[3/2]' : 'aspect-[4/3]'
      }`}
    >
      {/* 사진마다 밝기가 달라서 글과 붙었을 때 튄다. 아래쪽만 살짝 눌러 둔다. */}
      <img src={src} alt={alt} className="w-full h-full object-cover" loading="lazy" />
      <div className="absolute inset-0 bg-gradient-to-t from-black/10 to-transparent pointer-events-none" />
    </div>
  );
}

/**
 * 좌우로 가르지 않고 가운데에 쌓는 줄.
 *
 * 내팔의 .row.bg.brnone — 제목이 위에서 내려오고 사진이 아래에서 올라온다.
 * 좌우 교차가 계속되면 리듬이 단조로워져서, 한 번씩 이렇게 끊어 준다.
 */
export function StoryStack({
  kicker,
  title,
  body,
  media,
  bg = false,
}: {
  kicker?: string;
  title: ReactNode;
  body: ReactNode;
  media?: ReactNode;
  bg?: boolean;
}) {
  return (
    <section className={bg ? 'bg-zinc-50' : 'bg-white'}>
      <div className="max-w-3xl mx-auto px-5 py-16 md:py-24 text-center">
        <Reveal dir="down">
          {kicker && (
            <p className="text-[11px] font-bold text-violet-600 tracking-widest uppercase mb-2.5">
              {kicker}
            </p>
          )}
          <h3 className="text-[26px] md:text-[34px] font-black text-zinc-900 leading-[1.25] mb-4 md:mb-5 whitespace-pre-line">
            {title}
          </h3>
          <div className="text-[14px] md:text-[15px] text-zinc-500 leading-[1.85]">{body}</div>
        </Reveal>

        {media && (
          <Reveal dir="up" delay={400} className="mt-10 md:mt-12">
            {media}
          </Reveal>
        )}
      </div>
    </section>
  );
}
