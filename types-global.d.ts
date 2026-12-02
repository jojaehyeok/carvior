// 다음 우편번호 SDK는 스크립트 태그로 올라와서 타입이 없다.
// 원래 components/booking/AddressSelector.tsx가 react-daum-postcode를 끌고 오면서
// 딸려 들어오던 타입에 기대고 있었는데, 그 죽은 결제 플로우를 지우면서 같이 사라졌다.
// (/dealer-inspection·/marketing/karrot이 window.daum을 직접 쓴다)
interface Window {
  daum?: any;
}
