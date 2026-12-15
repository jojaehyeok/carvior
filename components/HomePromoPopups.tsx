'use client';

import InspectionPromoPopup from './InspectionPromoPopup';

/*
  홈 팝업.

  한동안 전부 내려 뒀었다 — 들어오자마자 창이 뜨는 게 거슬린다는 이유였고, 그 판단은
  지금도 맞다. 그래서 다시 켜되 조건을 달았다:

   · 한 개만 띄운다(검차 선착순). 두 개 이상 겹치면 그때의 그 거슬림으로 돌아간다.
   · 화면을 덮지 않는다. 가운데를 가로막는 모달이 아니라 오른쪽 아래에 얹는다 —
     뒤의 내용을 계속 읽을 수 있고, 닫지 않아도 쓸 수 있다.
   · "오늘 하루 보지 않기"를 누르면 하루 동안 안 뜬다.
   · 모바일에서는 아래쪽 가운데에 붙이고 좌우 여백을 준다. 폭이 고정(w-80)이라
     그냥 두면 작은 화면에서 삐져나간다.

  CorporateNoticePopup / DealerPartnershipPopup 은 그대로 남겨 뒀다. 다시 띄울 일이
  생기면 여기 한 줄 넣으면 되지만, 겹쳐 띄우지는 말 것.
*/
export default function HomePromoPopups() {
  return (
    <div className="fixed z-40 bottom-4 left-1/2 -translate-x-1/2 sm:left-auto sm:translate-x-0 sm:right-5 sm:bottom-5 max-w-[calc(100vw-2rem)]">
      <InspectionPromoPopup />
    </div>
  );
}
