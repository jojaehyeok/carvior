'use client';

/*
  홈에는 팝업을 띄우지 않는다 (2026-12-16 유저 지시).

  들어오자마자 창이 뜨는 대신 화면에서 바로 찾게 한다는 원래 판단으로 돌아왔다.
  알릴 것은 홈 하단 공지사항(components/home/NoticeAndFaq)과 /notice 에 쌓는다.

  검차 선착순 안내 팝업은 carvior.store 가 아니라 biz.carvior.store(상사 통합관리)
  에 올라가 있다 — 보는 사람이 거기에 있어서다.

  세 컴포넌트(CorporateNoticePopup / InspectionPromoPopup / DealerPartnershipPopup)는
  지우지 않고 남겨뒀다. 다시 띄울 일이 생기면 import 해서 아래에 한 줄 넣으면 된다.
*/
export default function HomePromoPopups() {
  return null;
}
