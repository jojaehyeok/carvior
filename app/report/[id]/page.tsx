"use client";

import { useParams, useSearchParams } from "next/navigation";
import { memo, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import LightGallery from "lightgallery/react";
import lgZoom from "lightgallery/plugins/zoom";
import lgThumbnail from "lightgallery/plugins/thumbnail";
import type { LightGallery as LgInstance } from "lightgallery/lightgallery";
import { bust, sized, THUMB_W } from "@/lib/reportImage";
import { buildPhotoIndex, groupIndexOfPhoto } from "@/lib/reportPhotos";
import type { PhotoGroup } from "@/lib/reportPhotos";
import { attachHoverZoom, supportsHoverZoom, watchLoupeClick } from "@/lib/hoverZoom";
import {
  DOWNLOAD_KEY,
  LOUPE_KEY,
  watchGalleryKeys,
} from "@/lib/galleryKeys";
import {
  currentPhotoUrl,
  savePhotoOrOpen,
  watchGalleryDownload,
} from "@/lib/downloadPhoto";
import { watchWheelZoom } from "@/lib/wheelZoom";
import "lightgallery/css/lightgallery.css";
import "lightgallery/css/lg-zoom.css";
import "lightgallery/css/lg-thumbnail.css";
import html2canvas from "html2canvas";
import jsPDF from "jspdf";
import PdfTemplate from "./PdfTemplate";

// ─── 타입 ──────────────────────────────────────────────────────────────────────
interface ReportData {
  bookingId?: number;
  dealerName?: string | null;
  driverName?: string | null;
  assignedDriverId?: string | null;
  // 검차한 날 — firstCompletedAt은 최초 진단완료 시각이라 이후 리포트를 수정해도 안 바뀐다.
  completedAt?: string | null;
  firstCompletedAt?: string | null;
  driverPhotoUrl?: string | null;
  driverCompletedCount?: number;
  isConsumerBooking?: boolean;
  car_info: {
    number: string;
    type: string;
    owner?: string | null;
    mileage: number;
    color: string;
    repairCost: number;
  };
  evaluation: {
    leakDesc: string;
    driveDesc: string;
    optionsDesc: string;
    warningDesc: string;
    engineDesc: string;
    memo: string;
  };
  // 번역 전 원문(한국어) 기준 이상유무 — 리포트 언어를 바꿔도 정상/이상 배지 색상이
  // 깨지지 않도록 문자열 비교("이상 없음") 대신 이 값을 우선 사용한다.
  evaluationOk?: {
    leak: boolean;
    drive: boolean;
    options: boolean;
    warning: boolean;
    engine: boolean;
  };
  checklistPhotos?: {
    warning?: string[];
    options?: string[];
    leak?: string[];
    drive?: string[];
    engine?: string[];
  };
  // (구) 엔진 소음 확인용 단일 영상 — videoUrls로 대체됨, 과거 리포트 호환용
  engineNoiseVideoUrl?: string | null;
  // 엔진 이음/조향 이음/옵션작동 이상 등 평가사가 촬영한 영상 여러 개
  videoUrls?: string[];
  car_status: {
    keys: { smart: number; folding: number; general: number; special: number };
    paintNeeded: number;
    wheelScratch: number;
    tireTread: { back: number; front: number };
  };
  damages: string[][];
  images: {
    wheel?: string[];
    engine?: string[];
    exterior?: string[];
    interior?: string[];
    undercarriage?: string[];
    damage?: string[];
    extra?: string[];
    extraMemo?: string[];
    dashboard?: string[];
    registration?: string[];
    vin?: string[];
  };
}

// ─── 상수 ──────────────────────────────────────────────────────────────────────
const PART_NAMES = [
  "운전석 앞휀더", "운전석 앞도어", "운전석 A필러", "운전석 사이드실 패널",
  "운전석 B필러", "운전석 뒷도어", "운전석 C필러", "운전석 쿼터패널",
  "후드", "루프패널", "트렁크 리드",
  "조수석 앞휀더", "조수석 A필러", "조수석 앞도어", "조수석 사이드실 패널",
  "조수석 B필러", "조수석 뒷도어", "조수석 C필러", "조수석 쿼터패널",
  "라디에이터 서포트", "프런트 패널",
  "운전석 인사이드 패널", "운전석 프런트 사이드멤버", "조수석 프런트 사이드멤버",
  "조수석 인사이드 패널", "운전석 프런트 휠하우스", "조수석 프런트 휠하우스",
  "크로스 멤버", "대쉬 패널", "플로어 패널", "패키지 트레이",
  "운전석 리어 휠하우스", "운전석 리어 사이드멤버", "트렁크 플로어 패널",
  "조수석 리어 사이드멤버", "조수석 리어 휠하우스", "리어 패널",
];

// ─── 다국어(딜러 의뢰 리포트 전용 — 구매동행 리포트에는 노출 안 함) ──────────────────
// 고정 텍스트(라벨/부위명/범례)는 무료 API 호출 없이 직접 번역해서 여기 박아둔다.
// 평가사가 입력하는 자유 텍스트(메모 등)만 백엔드가 Azure Translator로 번역해서 내려줌.
type Lang = "ko" | "en" | "ru" | "ar";

const LANG_TABS: { code: Lang; label: string }[] = [
  { code: "ko", label: "한" },
  { code: "en", label: "EN" },
  { code: "ar", label: "AR" },
  { code: "ru", label: "RU" },
];

const PART_NAMES_EN = [
  "Driver Front Fender", "Driver Front Door", "Driver A-Pillar", "Driver Sill Panel",
  "Driver B-Pillar", "Driver Rear Door", "Driver C-Pillar", "Driver Quarter Panel",
  "Hood", "Roof Panel", "Trunk Lid",
  "Passenger Front Fender", "Passenger A-Pillar", "Passenger Front Door", "Passenger Sill Panel",
  "Passenger B-Pillar", "Passenger Rear Door", "Passenger C-Pillar", "Passenger Quarter Panel",
  "Radiator Support", "Front Panel",
  "Driver Inner Panel", "Driver Front Side Member", "Passenger Front Side Member",
  "Passenger Inner Panel", "Driver Front Wheel House", "Passenger Front Wheel House",
  "Cross Member", "Dash Panel", "Floor Panel", "Package Tray",
  "Driver Rear Wheel House", "Driver Rear Side Member", "Trunk Floor Panel",
  "Passenger Rear Side Member", "Passenger Rear Wheel House", "Rear Panel",
];

const PART_NAMES_RU = [
  "Переднее крыло (водитель)", "Передняя дверь (водитель)", "Стойка A (водитель)", "Порог (водитель)",
  "Стойка B (водитель)", "Задняя дверь (водитель)", "Стойка C (водитель)", "Заднее крыло (водитель)",
  "Капот", "Крыша", "Крышка багажника",
  "Переднее крыло (пассажир)", "Стойка A (пассажир)", "Передняя дверь (пассажир)", "Порог (пассажир)",
  "Стойка B (пассажир)", "Задняя дверь (пассажир)", "Стойка C (пассажир)", "Заднее крыло (пассажир)",
  "Опора радиатора", "Передняя панель",
  "Внутренняя панель (водитель)", "Передний лонжерон (водитель)", "Передний лонжерон (пассажир)",
  "Внутренняя панель (пассажир)", "Переднее колёсная арка (водитель)", "Переднее колёсная арка (пассажир)",
  "Поперечина", "Панель приборов", "Пол кузова", "Полка за задним сиденьем",
  "Заднее колёсная арка (водитель)", "Задний лонжерон (водитель)", "Пол багажника",
  "Задний лонжерон (пассажир)", "Заднее колёсная арка (пассажир)", "Задняя панель",
];

const PART_NAMES_AR = [
  "الرفرف الأمامي (السائق)", "الباب الأمامي (السائق)", "عمود A (السائق)", "لوحة العتبة (السائق)",
  "عمود B (السائق)", "الباب الخلفي (السائق)", "عمود C (السائق)", "اللوحة الجانبية الخلفية (السائق)",
  "غطاء المحرك", "لوحة السقف", "غطاء صندوق الأمتعة",
  "الرفرف الأمامي (الراكب)", "عمود A (الراكب)", "الباب الأمامي (الراكب)", "لوحة العتبة (الراكب)",
  "عمود B (الراكب)", "الباب الخلفي (الراكب)", "عمود C (الراكب)", "اللوحة الجانبية الخلفية (الراكب)",
  "دعامة الرادياتير", "اللوحة الأمامية",
  "اللوحة الداخلية (السائق)", "العارضة الجانبية الأمامية (السائق)", "العارضة الجانبية الأمامية (الراكب)",
  "اللوحة الداخلية (الراكب)", "قوس العجلة الأمامي (السائق)", "قوس العجلة الأمامي (الراكب)",
  "العارضة العرضية", "لوحة التابلوه", "لوحة الأرضية", "رف خلفي",
  "قوس العجلة الخلفي (السائق)", "العارضة الجانبية الخلفية (السائق)", "أرضية الصندوق",
  "العارضة الجانبية الخلفية (الراكب)", "قوس العجلة الخلفي (الراكب)", "اللوحة الخلفية",
];

function partName(i: number, lang: Lang): string {
  const arr = lang === "en" ? PART_NAMES_EN : lang === "ru" ? PART_NAMES_RU : lang === "ar" ? PART_NAMES_AR : PART_NAMES;
  return arr[i] ?? PART_NAMES[i];
}

const SYMBOL_LABEL_I18N: Record<string, Record<Lang, string>> = {
  X: { ko: "교환", en: "Replaced", ru: "Замена", ar: "استبدال" },
  W: { ko: "판금/용접", en: "Bodywork/Weld", ru: "Кузовной ремонт/сварка", ar: "أعمال هيكل/لحام" },
  M: { ko: "탈부착", en: "Removed/Reinstalled", ru: "Демонтаж/монтаж", ar: "فك وتركيب" },
  A: { ko: "흠집", en: "Scratch", ru: "Царапина", ar: "خدش" },
  U: { ko: "요철", en: "Dent", ru: "Вмятина", ar: "انبعاج" },
  T: { ko: "깨짐", en: "Crack", ru: "Трещина", ar: "تشقق" },
  C: { ko: "부식", en: "Corrosion", ru: "Коррозия", ar: "صدأ" },
  P: { ko: "도장필요", en: "Paint Needed", ru: "Требуется покраска", ar: "يحتاج طلاء" },
  B: { ko: "판금/용접", en: "Bodywork/Weld", ru: "Кузовной ремонт/сварка", ar: "أعمال هيكل/لحام" },
};

const STR = {
  reportBadge: { ko: "차량 진단 리포트", en: "Vehicle Inspection Report", ru: "Отчет о результатах диагностики автомобиля", ar: "تقرير فحص السيارة" },
  loading: { ko: "리포트를 불러오는 중...", en: "Loading report...", ru: "Загрузка отчета...", ar: "جارٍ تحميل التقرير..." },
  notFound: { ko: "리포트를 찾을 수 없습니다.", en: "Report not found.", ru: "Отчет не найден.", ar: "التقرير غير موجود." },
  dealer: { ko: "딜러", en: "Dealer", ru: "Дилер", ar: "الوكيل" },
  inspectedAt: { ko: "검차일", en: "Inspected", ru: "Дата осмотра", ar: "تاريخ الفحص" },
  inspector: { ko: "담당 진단평가사", en: "Inspector", ru: "Инспектор", ar: "الفاحص" },
  vehicleInfo: { ko: "차량 기본 정보", en: "Vehicle Information", ru: "Основная информация", ar: "معلومات السيارة" },
  estimatedRepairCost: { ko: "예상 정비비", en: "Estimated Repair Cost", ru: "Ориентировочная стоимость ремонта", ar: "تكلفة الإصلاح المتوقعة" },
  estimatedRepairCostNote: { ko: "평가사가 진단 시 산정한 예상 복구 비용이에요.", en: "Estimated by the inspector at the time of diagnosis.", ru: "Оценено инспектором на момент диагностики.", ar: "قدّرها الفاحص وقت التشخيص." },
  mileage: { ko: "주행거리", en: "Mileage", ru: "Пробег", ar: "المسافة المقطوعة" },
  keys: { ko: "열쇠", en: "Keys", ru: "Ключи", ar: "المفاتيح" },
  smartKey: { ko: "스마트키", en: "Smart", ru: "Смарт", ar: "ذكي" },
  generalKey: { ko: "일반", en: "Standard", ru: "Обычный", ar: "عادي" },
  foldingKey: { ko: "폴딩", en: "Folding", ru: "Складной", ar: "قابل للطي" },
  paintNeeded: { ko: "외판 도색 필요", en: "Paint Needed", ru: "Требуется покраска", ar: "يحتاج الطلاء" },
  wheelScratch: { ko: "휠 스크래치", en: "Wheel Scratches", ru: "Царапины на дисках", ar: "خدوش الجنوط" },
  tireTread: { ko: "타이어 잔존량", en: "Tire Tread Remaining", ru: "Остаток протектора шин", ar: "نسبة العمق المتبقي للإطارات" },
  frontTire: { ko: "앞 타이어", en: "Front Tires", ru: "Передние шины", ar: "الإطارات الأمامية" },
  rearTire: { ko: "뒤 타이어", en: "Rear Tires", ru: "Задние шины", ar: "الإطارات الخلفية" },
  docs: { ko: "서류 및 계기판", en: "Documents & Odometer", ru: "Документы и приборная панель", ar: "المستندات وعداد المسافات" },
  resultTitle: { ko: "진단 결과", en: "Inspection Results", ru: "Результаты диагностики", ar: "نتائج الفحص" },
  leak: { ko: "누유 상태", en: "Leak Status", ru: "Состояние утечек", ar: "حالة التسريب" },
  options: { ko: "옵션 상태", en: "Options Status", ru: "Состояние опций", ar: "حالة الخيارات" },
  warning: { ko: "경고등", en: "Warning Lights", ru: "Индикаторы приборной панели", ar: "أضواء التحذير" },
  engine: { ko: "이상 확인 영상", en: "Issue Check Videos", ru: "Видео проверки неисправностей", ar: "مقاطع فيديو فحص الأعطال" },
  noIssue: { ko: "이상 없음", en: "No Issues", ru: "Без замечаний", ar: "لا توجد مشاكل" },
  inspectorNote: { ko: "진단사 고지사항", en: "Inspector's Notes", ru: "Примечания инспектора", ar: "ملاحظات الفاحص" },
  damageArea: { ko: "손상 부위", en: "Damaged Areas", ru: "Поврежденные зоны", ar: "مناطق التلف" },
  partsSuffix: { ko: "개 부위", en: "parts", ru: "зон.", ar: "أجزاء" },
  noAccidentBadge: { ko: "무사고 차량", en: "No Accident History", ru: "Без ДТП", ar: "لا يوجد حوادث" },
  hoverHint: { ko: "마커를 누르면 부위명과 손상 내용, 데미지 사진을 볼 수 있어요", en: "Tap a marker to see the part name, damage type and photos", ru: "Нажмите на маркер, чтобы увидеть деталь, тип повреждения и фото", ar: "اضغط على العلامة لعرض اسم الجزء ونوع الضرر والصور" },
  noAccidentCard: { ko: "무사고 차량이예요 🎉", en: "No accident history 🎉", ru: "Без ДТП 🎉", ar: "لا يوجد حوادث 🎉" },
  photosTitle: { ko: "차량 사진", en: "Vehicle Photos", ru: "Фотографии автомобиля", ar: "صور السيارة" },
  footerNote: { ko: "본 리포트는 진단 시점 기준으로 작성되었습니다.", en: "This report reflects the vehicle's condition at the time of inspection.", ru: "Этот отчет составлен на момент диагностики.", ar: "يعكس هذا التقرير حالة السيارة وقت الفحص." },
  footerBrand: { ko: "© Carvior · 차량 진단 서비스", en: "© Carvior · Vehicle Inspection Service", ru: "© Carvior · Служба диагностики автомобилей", ar: "© Carvior · خدمة فحص السيارات" },
  pdfDownload: { ko: "PDF 다운로드", en: "Download PDF", ru: "Скачать PDF", ar: "تحميل PDF" },
  generating: { ko: "생성 중...", en: "Generating...", ru: "Формирование...", ar: "جارٍ الإنشاء..." },
  copyLink: { ko: "링크 복사", en: "Copy Link", ru: "Копировать ссылку", ar: "نسخ الرابط" },
  linkCopied: { ko: "복사됨", en: "Copied", ru: "Скопировано", ar: "تم النسخ" },
  photoZip: { ko: "사진 전체 다운로드", en: "Download All Photos", ru: "Скачать все фото", ar: "تحميل جميع الصور" },
  photoAlt: { ko: "사진", en: "Photo", ru: "Фото", ar: "صورة" },
} as const;

function t(key: keyof typeof STR, lang: Lang): string {
  return STR[key][lang];
}

const IMAGE_CATEGORY_I18N: Record<string, Record<Lang, string>> = {
  exterior:      { ko: "외관", en: "Exterior", ru: "Экстерьер", ar: "الهيكل الخارجي" },
  wheel:         { ko: "휠&트레드", en: "Wheels & Tread", ru: "Колёса и протектор", ar: "العجلات ونقش الإطار" },
  interior:      { ko: "실내", en: "Interior", ru: "Салон", ar: "المقصورة الداخلية" },
  extra:         { ko: "옵션", en: "Options", ru: "Опции", ar: "الخيارات" },
  engine:        { ko: "엔진룸", en: "Engine Bay", ru: "Моторный отсек", ar: "حجرة المحرك" },
  undercarriage: { ko: "하부 & 누유", en: "Undercarriage & Leaks", ru: "Днище и утечки", ar: "الهيكل السفلي والتسريبات" },
  damage:        { ko: "내외판 데미지", en: "Body & Panel Damage", ru: "Повреждения кузова", ar: "أضرار الهيكل" },
  extraMemo:     { ko: "기타사진", en: "Other Photos", ru: "Другие фото", ar: "صور أخرى" },
};

const DOC_IMAGE_I18N: Record<string, Record<Lang, string>> = {
  dashboard: { ko: "계기판", en: "Odometer", ru: "Приборная панель", ar: "عداد المسافات" },
  vin:       { ko: "보험이력", en: "Insurance History", ru: "История страхования", ar: "سجل التأمين" },
};

// 앱에서 가져온 원본 좌표 (SVG 원본 크기: 2109 x 4001)
const CHECK_POSITIONS = [
  { x: 311.83, y: 240.14 },
  { x: 260.03, y: 892.29 },
  { x: 509.3,  y: 762.29 },
  { x: 86.64,  y: 1111.77 },
  { x: 508.86, y: 1142.25 },
  { x: 260.03, y: 1333.65 },
  { x: 512.24, y: 1648.91 },
  { x: 374.88, y: 1910.12 },
  { x: 983.46, y: 458.1 },
  { x: 983.46, y: 1212.79 },
  { x: 983.46, y: 1816.54 },
  { x: 1667.97, y: 240.48 },
  { x: 1469.7,  y: 762.29 },
  { x: 1718.76, y: 892.63 },
  { x: 1892.36, y: 1111.77 },
  { x: 1470.94, y: 1142.58 },
  { x: 1718.76, y: 1333.98 },
  { x: 1466.56, y: 1648.24 },
  { x: 1604.92, y: 1910.45 },
  { x: 988.04,  y: 2101.36 },
  { x: 988.04,  y: 2241.4 },
  { x: 723.78,  y: 2411.14 },
  { x: 866.79,  y: 2488.66 },
  { x: 1099.87, y: 2488.4 },
  { x: 1244.45, y: 2411.14 },
  { x: 727.0,   y: 2622.66 },
  { x: 1237.35, y: 2622.66 },
  { x: 991.04,  y: 2784.37 },
  { x: 991.04,  y: 2922.09 },
  { x: 991.04,  y: 3153.39 },
  { x: 995.47,  y: 3403.48 },
  { x: 710.25,  y: 3552.65 },
  { x: 849.93,  y: 3590.53 },
  { x: 987.15,  y: 3590.53 },
  { x: 1124.26, y: 3590.53 },
  { x: 1264.94, y: 3550.65 },
  { x: 992.15,  y: 3764.23 },
];

const ORIGINAL_W = 2109;
const ORIGINAL_H = 4001;

/*
  확인사항 사진의 분류 이름.

  갤러리에서 크게 보면 "이게 어느 항목 사진인지" 가 사라진다 — 누유 사진 여덟 장과
  경고등 사진 세 장이 한 줄로 이어지기 때문이다. 아래 캡션에 적어 준다.
*/
const CHECK_LABEL_I18N: Record<string, Record<Lang, string>> = {
  leak:    { ko: "누유", en: "Leaks", ru: "Течи", ar: "تسريبات" },
  options: { ko: "옵션", en: "Options", ru: "Опции", ar: "الخيارات" },
  warning: { ko: "경고등", en: "Warning Lights", ru: "Индикаторы", ar: "أضواء التحذير" },
};

const SYMBOL_STYLE: Record<string, { label: string; bg: string; text: string; border: string }> = {
  X: { label: "교환",      bg: "#ef4444", text: "#ffffff", border: "#ef4444" },
  W: { label: "판금/용접", bg: "#3b82f6", text: "#ffffff", border: "#3b82f6" },
  M: { label: "탈부착",    bg: "#eab308", text: "#ffffff", border: "#eab308" },
  A: { label: "흠집",      bg: "#3b82f6", text: "#ffffff", border: "#3b82f6" },
  U: { label: "요철",      bg: "#a855f7", text: "#ffffff", border: "#a855f7" },
  T: { label: "깨짐",      bg: "#6b7280", text: "#ffffff", border: "#6b7280" },
  C: { label: "부식",      bg: "#22c55e", text: "#ffffff", border: "#22c55e" },
  P: { label: "도장필요",  bg: "#ec4899", text: "#ffffff", border: "#ec4899" },
  // B(판금)는 위 damages 정규화 단계에서 이미 W로 합쳐져서 여기까진 안 들어오지만,
  // 방어적으로 남겨둠(다른 값이 섞여 들어와도 라벨은 항상 동일하게)
  B: { label: "판금/용접", bg: "#3b82f6", text: "#ffffff", border: "#3b82f6" },
};

const IMAGE_CATEGORIES: { key: keyof ReportData["images"]; label: string; icon: string }[] = [
  { key: "exterior",     label: "외관",      icon: "🚗" },
  { key: "wheel",        label: "휠&트레드",   icon: "🛞" },
  { key: "interior",     label: "실내",      icon: "💺" },
  { key: "extra",        label: "옵션",      icon: "🔧" },
  { key: "engine",       label: "엔진룸",     icon: "⚙️" },
  { key: "undercarriage",label: "하부 & 누유", icon: "🔩" },
  { key: "damage",       label: "내외판 데미지", icon: "🔨" },
  { key: "extraMemo",    label: "기타사진",   icon: "📷" },
];

const DOC_IMAGES: { key: keyof ReportData["images"]; label: string }[] = [
  { key: "dashboard", label: "계기판" },
  { key: "vin",       label: "보험이력" },
  // registration(자동차등록증)은 개인정보 보호를 위해 사이트에 절대 표시하지 않음
];

// ─── 타이어 게이지 ──────────────────────────────────────────────────────────────
function TireGauge({ value, label }: { value: number; label: string }) {
  const color = value >= 60 ? "bg-green-500" : value >= 30 ? "bg-yellow-500" : "bg-red-500";
  return (
    <div className="flex flex-col items-center gap-1">
      <p className="text-xs text-gray-500">{label}</p>
      <div className="w-full h-3 overflow-hidden bg-gray-200 rounded-full">
        <div className={`h-full rounded-full ${color}`} style={{ width: `${value}%` }} />
      </div>
      <p className="text-sm font-bold">{value}%</p>
    </div>
  );
}

// ─── 차량 손상 다이어그램 ────────────────────────────────────────────────────────
function DamageChecker({
  damages,
  lang,
  selected,
  onSelect,
}: {
  damages: string[][];
  lang: Lang;
  // 선택된 부위 인덱스 — 마커를 눌러서 아래 상세(부위명·손상내용·사진)를 여는 데 쓴다.
  selected?: number | null;
  onSelect?: (index: number) => void;
}) {
  const containerRef = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(0);

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;
    const update = () => setWidth(el.clientWidth);
    update();
    const ro = new ResizeObserver(update);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const height = width > 0 ? (ORIGINAL_H / ORIGINAL_W) * width : 0;
  const wRatio = width / ORIGINAL_W;
  const hRatio = height / ORIGINAL_H;
  // 박스 크기: 원본 130 단위 → 70으로 축소, 최소 12px
  const boxSize = Math.max(wRatio * 120, 12);

  return (
    <div ref={containerRef} className="relative w-full">
      {/* SVG 배경 */}
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src="/car-damage-bg.svg"
        alt="차량 도면"
        className="block w-full h-auto"
        draggable={false}
      />

      {/* 손상 마커: 박스 중앙을 좌표에 맞춤 */}
      {width > 0 && CHECK_POSITIONS.map((pos, i) => {
        const syms = damages[i] ?? [];
        if (syms.length === 0) return null;

        const sym = syms[0];
        const style = SYMBOL_STYLE[sym] ?? SYMBOL_STYLE["X"];
        // 좌표 = 박스 중심점, translate로 보정
        const left = wRatio * (pos.x + 60) - boxSize / 2;
        const top  = hRatio * (pos.y + 60) - boxSize / 2;

        const isSelected = selected === i;

        return (
          <button
            key={i}
            type="button"
            onClick={() => onSelect?.(i)}
            title={`${partName(i, lang)}: ${syms.map(s => SYMBOL_LABEL_I18N[s]?.[lang] ?? SYMBOL_STYLE[s]?.label ?? s).join(", ")}`}
            style={{
              position: "absolute",
              left,
              top,
              width:  boxSize,
              height: boxSize,
              backgroundColor: style.bg,
              // 선택된 마커는 검은 테두리로 도드라지게 — 아래 상세와 어느 부위가 연결됐는지 보이게 한다.
              border: isSelected ? `2.5px solid #111827` : `1.5px solid ${style.border}`,
              boxShadow: isSelected ? '0 0 0 3px rgba(17,24,39,0.15)' : undefined,
              borderRadius: boxSize / 2,
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              cursor: onSelect ? "pointer" : "default",
              padding: 0,
              zIndex: isSelected ? 2 : 1,
            }}
          >
            <span
              style={{
                color: style.text,
                fontWeight: "bold",
                fontSize: boxSize * 0.52,
                lineHeight: 1,
                userSelect: "none",
              }}
            >
              {sym}
            </span>
          </button>
        );
      })}
    </div>
  );
}

// ─── 사진 갤러리 (리포트 전체에 하나) ──────────────────────────────────────────
//
// 🚨 memo 로 감싸는 게 핵심이다. 꾸밈이 아니라 **프리징의 원인 중 하나**였다.
//
// lightgallery 의 React 래퍼는 이렇게 생겼다:
//
//     useEffect(() => {
//       const lg = lightGallery($lg.current, restProps);
//       return () => lg.destroy();
//     }, [registerEvents, restProps]);
//
// `restProps` 는 매 렌더마다 새로 만들어지는 객체다. 그래서 **부모가 한 번 렌더될
// 때마다 갤러리를 통째로 부수고 다시 만든다.** 리포트 화면에는 부위 선택·FAB 열기·
// 링크 복사 같은 state 가 여럿이라, 손가락 한 번 댈 때마다 그 일이 벌어졌다 —
// 전에는 갤러리가 13개였으니 한 번에 13번이다. 갤러리가 열려 있는 동안 부모가
// 렌더되면 열려 있던 갤러리가 그 자리에서 무너진다.
//
// memo 로 감싸면 items 가 바뀔 때만 다시 만든다. 다른 props 는 전부 글자 그대로라
// 부모가 아무리 렌더돼도 이쪽은 가만히 있는다.
const LG_PLUGINS = [lgZoom, lgThumbnail];

/*
  캡션은 lightGallery 가 **HTML 로** 꽂는다(subHtml).

  분류 이름은 우리가 적은 글자라 지금은 탈이 없지만, 여기로 들어오는 글자가 나중에
  리포트 자료에서 오게 되면 그대로 태그가 된다. 들어가는 자리에서 막아 둔다.
*/
function escapeHtml(text: string): string {
  return text
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

/*
  갤러리 맨 위 분류 띠.

  116장을 한 줄로 세워 놓으면 "하부 사진" 을 보려고 화살표를 예순 번 눌러야 한다.
  분류 이름을 누르면 그 분류 첫 장으로 바로 뛴다.

  lightGallery 가 만든 DOM 안에 React 로 끼워 넣지 않는다 — 그쪽은 lightGallery 가
  제 마음대로 지웠다 만들었다 하는 자리라, React 가 같은 자리를 건드리면 둘이 싸운다.
  body 에 포털로 따로 띄우고 z-index 로 위에 올린다.

  띠 자체는 클릭을 받지 않는다(pointer-events:none). 칸만 받는다. 그래야 분류 이름
  사이 빈 자리를 눌렀을 때 뒤에 있는 갤러리가 그대로 반응한다.
*/
const GalleryTabs = memo(function GalleryTabs({
  groups,
  activeId,
  total,
  loupeOn,
  onPick,
  onLoupe,
}: {
  groups: PhotoGroup[];
  /** 지금 걸린 분류 id. null 이면 전체 */
  activeId: string | null;
  total: number;
  loupeOn: boolean;
  onPick: (groupId: string | null) => void;
  onLoupe: () => void;
}) {
  const barRef = useRef<HTMLDivElement | null>(null);

  // 켜진 칸이 띠 밖으로 밀려나 있으면 끌어다 보여 준다. 화살표로 넘기다 보면
  // 분류가 바뀌는데, 그때 켜진 칸이 안 보이면 지금 어디인지 알 수가 없다.
  useEffect(() => {
    const bar = barRef.current;
    if (!bar) return;
    const active = bar.querySelector<HTMLElement>('[data-active="1"]');
    active?.scrollIntoView({ block: "nearest", inline: "center", behavior: "smooth" });
  }, [activeId]);

  if (groups.length < 2) return null;

  return createPortal(
    <div className="rz-tabs" ref={barRef}>
      {/* 돋보기 — 켜면 사진 위에서 커서를 따라다닌다. 사진을 한 번 눌러도 켜고 꺼진다. */}
      <button
        type="button"
        data-active={loupeOn ? "1" : "0"}
        onClick={onLoupe}
        className="rz-tab rz-tab-loupe"
        title={`커서를 댄 자리를 크게 봅니다 (${LOUPE_KEY})`}
      >
        <span className="rz-tab-key">{LOUPE_KEY}</span> 돋보기
      </button>
      <span className="rz-tab-sep" aria-hidden="true" />
      <button
        type="button"
        data-active={activeId === null ? "1" : "0"}
        onClick={() => onPick(null)}
        className="rz-tab"
      >
        전체
        <span className="rz-tab-count">{total}</span>
      </button>
      {groups.map((g) => (
        <button
          key={g.id}
          type="button"
          data-active={g.id === activeId ? "1" : "0"}
          onClick={() => onPick(g.id)}
          className="rz-tab"
        >
          {g.label}
          <span className="rz-tab-count">{g.count}</span>
        </button>
      ))}
    </div>,
    document.body,
  );
});

const ReportGallery = memo(function ReportGallery({
  items,
  onReady,
  onOpen,
  onClose,
  onSlide,
}: {
  items: { src: string; thumb: string; alt: string; subHtml: string }[];
  onReady: (instance: LgInstance) => void;
  onOpen: () => void;
  onClose: () => void;
  onSlide: (index: number) => void;
}) {
  // 사진이 한 장도 없으면 올리지 않는다 — dynamicEl 이 비면 lightGallery 가 초기화에서 멈춘다.
  if (items.length === 0) return null;

  return (
    <LightGallery
      dynamic
      dynamicEl={items}
      plugins={LG_PLUGINS}
      speed={400}
      controls={items.length > 1}
      download
      /*
        앞뒤 한 장씩만 물고 있는다.

        기본값은 2라서 한 번에 다섯 장(±2)을 들고 있는다. 1이면 세 장이다 — 넘길 때
        끊기는 느낌은 없으면서 쥐고 있는 양은 절반 아래다. 크게 보는 자리라 슬라이드는
        원본을 쓰는데, 세 장이면 20MB 남짓이라 괜찮다. 무거운 건 썸네일 116장이었지
        슬라이드 세 장이 아니다.
      */
      preload={1}
      /*
        아래 사진 띠(네비).

        116장짜리 리포트에서 "아까 그 사진" 으로 돌아가려면 화살표를 수십 번 눌러야
        했다. 띠에 쓰는 그림은 **본문에서 이미 받아 둔 바로 그 384px 썸네일**이다 —
        주소가 글자까지 같아서 브라우저 캐시에 걸린다. 새로 받는 그림이 0장이라
        116칸을 깔아도 공짜다.
      */
      thumbWidth={80}
      thumbHeight="60px"
      thumbMargin={4}
      /*
        사진 옆 빈 자리를 눌러도 닫히지 않게 한다.

        가로 4:3 사진을 16:9 화면에 띄우면 좌우로 빈 자리가 화면의 40% 넘게 남는다.
        lightGallery 는 기본값(closeOnTap)으로 **그 빈 자리를 누르면 갤러리를 닫는다.**
        확대하려고 두 번 눌렀는데 사진을 살짝 빗나가면 확대 대신 창이 닫혔다 —
        "두 번 클릭이 될 때도 있고 안 될 때도 있다" 의 정체다.
        닫기는 ✕ 버튼·Esc·(폰에서) 아래로 밀기로 그대로 된다.
      */
      closeOnTap={false}
      /*
        오른쪽 위 돋보기(원본 크기) 버튼을 내린다.

        그 버튼이 하는 일은 사진을 두 번 누르는 것과 **똑같다**. PC 에서는 커서만
        대면 확대되고, 폰에서는 두 번 누르기·핀치가 있다. 같은 일을 하는 단추를
        도구막대에 하나 더 둘 이유가 없다.
      */
      actualSize={false}
      /*
        확대·축소 단추를 만들되 CSS 로 감춘다.

        도구막대에 단추를 더 늘리려는 게 아니다. **휠을 굴렸을 때 대신 눌러 줄
        단추**가 필요해서다(lib/wheelZoom.ts). 우리가 사진에 transform 을 직접
        걸면 두 번 누르기·핀치와 같은 자리를 두고 싸우는데, 단추를 누르면 계산을
        전부 lightGallery 가 하니 상태가 하나로 유지된다.
      */
      showZoomInOutIcons
      /*
        사진이 화면 전체를 쓰게 한다.

        기본값이면 lightGallery 가 위 도구막대(47px)와 아래 캡션·사진 띠(130px 쯤)
        몫을 빼고 남은 칸에 사진을 넣는다. 그래서 사진이 화면 가운데가 아니라
        위쪽으로 치우쳐 앉고, 확대하거나 아래 띠가 접혔다 펴질 때마다 자리가
        조금씩 달라진다 — "사진이 아래로 밀리는 느낌" 이 그것이다.

        이걸 켜면 사진은 늘 화면 한가운데에 가장 크게 앉고, 막대들이 그 위에
        덧그려진다(lightGallery 가 막대 뒤에 그늘을 깔아 준다). 자리가 바뀌지 않는다.
      */
      allowMediaOverlap
      onInit={(detail) => onReady(detail.instance)}
      onAfterOpen={onOpen}
      onAfterClose={onClose}
      onAfterSlide={(detail) => onSlide(detail.index)}
    />
  );
});

// ─── 사진 한 장 ────────────────────────────────────────────────────────────────
//
// 왜 컴포넌트로 뺐나. 사진이 안 뜨면 지금까지는 **깨진 빈칸**만 남았다. 원인이
// S3 일시 오류인지, 최적화 경로 문제인지, 아이폰 HEIC 인지 화면에서는 알 길이
// 없고 사용자는 새로고침밖에 할 게 없었다. 세 걸음으로 되살린다:
//
//   1차 — 같은 주소로 한 번 더 (현장 네트워크는 자주 한 번 끊긴다)
//   2차 — **원본 주소로** (최적화 경로만 죽은 경우를 살린다)
//   3차 — 포기하고 "다시 시도" 를 띄운다. 빈칸으로 두지 않는다.
function ReportPhoto({
  url,
  alt,
  className,
  onOpen,
}: {
  url: string;
  alt: string;
  className: string;
  onOpen?: () => void;
}) {
  const [attempt, setAttempt] = useState(0);
  const thumb = sized(url, THUMB_W);

  // 2차에서는 최적화를 포기하고 원본을 그대로 받는다.
  const src = attempt >= 2 ? url : bust(thumb, attempt);

  if (attempt > 2) {
    return (
      <button
        type="button"
        onClick={() => setAttempt(0)}
        className={`${className} flex flex-col items-center justify-center gap-1 bg-gray-50 border border-dashed border-gray-300 text-[10px] text-gray-400`}
      >
        <span>사진 없음</span>
        <span className="font-semibold text-gray-500 underline">다시 시도</span>
      </button>
    );
  }

  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      // 주소가 같아도 다시 받게 하려고 시도 횟수를 key 에 싣는다.
      key={attempt}
      src={src}
      alt={alt}
      loading="lazy"
      decoding="async"
      onClick={onOpen}
      onError={() => setAttempt((n) => n + 1)}
      className={`${className} ${onOpen ? "cursor-pointer hover:opacity-90 transition-opacity" : ""}`}
    />
  );
}

// ─── 이미지 갤러리 섹션 ─────────────────────────────────────────────────────────
function ImageSection({
  images,
  label,
  icon,
  lang,
  base,
  onOpen,
}: {
  images: string[];
  label: string;
  icon: string;
  lang: Lang;
  /** 이 분류 첫 장의 전체 번호 */
  base: number;
  onOpen: (index: number) => void;
}) {
  if (!images || images.length === 0) return null;

  return (
    <div>
      <h3 className="flex items-center gap-2 mb-3 text-base font-semibold">
        <span>{icon}</span>{label}
        <span className="text-xs font-normal text-gray-400">({images.length}{lang === "ko" ? "장" : ""})</span>
      </h3>
      <div className="grid grid-cols-4 gap-1">
        {images.map((url, i) => (
          <ReportPhoto
            key={i}
            url={url}
            alt={`${label} ${i + 1}`}
            onOpen={() => onOpen(base + i)}
            className="block w-full aspect-square object-cover overflow-hidden rounded-md bg-gray-100"
          />
        ))}
      </div>
    </div>
  );
}

// ─── 등급 계산 ─────────────────────────────────────────────────────────────────
function calcGrade(data: ReportData) {
  const { evaluation, car_status, damages, evaluationOk } = data;
  let score = 100;
  // evaluationOk는 번역 전 원문(한국어) 기준으로 백엔드가 판단해둔 값 — 리포트 언어를
  // 바꿔도(en/ru/ar) 채점이 깨지지 않도록 문자열 비교 대신 이 값을 우선 사용한다.
  const isOk = (v: string, key: keyof NonNullable<ReportData["evaluationOk"]>) =>
    evaluationOk ? evaluationOk[key] : (!v || v === "이상 없음");
  if (!isOk(evaluation.leakDesc, "leak"))       score -= 20;
  if (!isOk(evaluation.driveDesc, "drive"))     score -= 20;
  if (!isOk(evaluation.optionsDesc, "options")) score -= 10;
  if (!isOk(evaluation.warningDesc, "warning")) score -= 10;
  score -= Math.min(damages.filter(d => d.length > 0).length * 4, 30);
  const avgTire = (car_status.tireTread.front + car_status.tireTread.back) / 2;
  if (avgTire < 30) score -= 10;
  else if (avgTire < 50) score -= 5;
  if (score >= 85) return { grade:"A", color:"#16a34a", bg:"#dcfce7", desc:"상태 매우 양호" };
  if (score >= 70) return { grade:"B", color:"#2563eb", bg:"#dbeafe", desc:"상태 양호" };
  if (score >= 50) return { grade:"C", color:"#d97706", bg:"#fef3c7", desc:"일부 수리 필요" };
  return               { grade:"D", color:"#dc2626", bg:"#fee2e2", desc:"정비 권장" };
}

// ─── 메인 페이지 ───────────────────────────────────────────────────────────────
export default function PublicReportPage() {
  const { id } = useParams();
  // 검차 차량 보기(/vehicles) 공개 갤러리에서 넘어온 경우 딜러명·보험이력(헤이딜러 등으로
  // 개별 조회한 스크린샷이라 매물마다 신뢰도가 다름)은 노출하지 않는다.
  const isPublicGallery = useSearchParams().get("public") === "1";
  // ?sample=1 — 결제 전 고객에게 "리포트가 이렇게 생겼다"를 보여주는 예시 모드.
  // 실제 고객 차 리포트를 그대로 쓰므로 그 차와 거래를 특정할 수 있는 것은 전부 가린다:
  // 차량번호 · 딜러명 · 검차일 · 보험이력. (등록증 사진은 원래 어느 모드에서도 안 나온다.)
  // PDF·사진 zip도 막는다 — 받아보면 파일 안에 차량번호가 그대로 들어 있다.
  const isSample = useSearchParams().get("sample") === "1";
  const [data, setData] = useState<ReportData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);
  const [pdfLoading, setPdfLoading] = useState(false);
  const [linkCopied, setLinkCopied] = useState(false);
  const [fabOpen, setFabOpen] = useState(false);
  const pdfRef = useRef<HTMLDivElement>(null);
  // 딜러 의뢰 리포트(수출용 차량 등)에서만 노출되는 언어 전환 — 구매동행 리포트는 항상 ko
  const [lang, setLang] = useState<Lang>("ko");
  // 도면에서 선택한 손상 부위 — 마커/목록 어느 쪽을 눌러도 같은 값을 가리킨다.
  const [selectedPart, setSelectedPart] = useState<number | null>(null);

  const downloadPDF = () => {
    if (!data || pdfLoading) return;
    setPdfLoading(true);
  };

  const handleCopyLink = async () => {
    try {
      await navigator.clipboard.writeText(window.location.href);
    } catch {
      // 클립보드 권한이 없는 브라우저 대비 폴백
      window.prompt("아래 링크를 복사하세요", window.location.href);
      return;
    }
    setLinkCopied(true);
    setTimeout(() => setLinkCopied(false), 1500);
  };

  // pdfLoading=true → PdfTemplate 마운트 → useEffect 실행 순서 보장
  useEffect(() => {
    if (!pdfLoading || !pdfRef.current || !data) return;

    const run = async () => {
      try {
        // 1. 외부 이미지를 base64로 변환 (CORS 우회)
        const imgEls = pdfRef.current!.querySelectorAll<HTMLImageElement>("img");
        await Promise.all(
          Array.from(imgEls).map(async (img) => {
            if (!img.src || img.src.startsWith("data:") || img.src.startsWith("/")) return;
            try {
              const res = await fetch(img.src);
              const blob = await res.blob();
              const dataUrl = await new Promise<string>((resolve) => {
                const reader = new FileReader();
                reader.onloadend = () => resolve(reader.result as string);
                reader.readAsDataURL(blob);
              });
              img.src = dataUrl;
            } catch {}
          })
        );

        // 2. 각 .pdf-page를 순서대로 캡처
        const pages = pdfRef.current!.querySelectorAll<HTMLElement>(".pdf-page");
        const pdf = new jsPDF({ orientation: "portrait", unit: "mm", format: "a4" });
        const pdfW = pdf.internal.pageSize.getWidth();
        const pdfH = pdf.internal.pageSize.getHeight();

        for (let i = 0; i < pages.length; i++) {
          const canvas = await html2canvas(pages[i], {
            scale: 2,
            useCORS: true,
            backgroundColor: "#ffffff",
          });
          if (i > 0) pdf.addPage();
          pdf.addImage(canvas.toDataURL("image/jpeg", 0.92), "JPEG", 0, 0, pdfW, pdfH);
        }

        pdf.save(`카비어_안심리포트_${data.car_info.number}.pdf`);
      } finally {
        setPdfLoading(false);
      }
    };

    run();
  }, [pdfLoading, data]);

  useEffect(() => {
    if (!id) return;
    const controller = new AbortController();
    const url = `https://carvior.store/api/v1/external/inspection/report/by-hash/${id}${lang !== "ko" ? `?lang=${lang}` : ""}`;
    fetch(url, { signal: controller.signal })
      .then((r) => {
        if (!r.ok) throw new Error();
        return r.json();
      })
      .then(setData)
      .catch((err) => { if (err.name !== "AbortError") setError(true); })
      .finally(() => setLoading(false));
    return () => controller.abort();
  }, [id, lang]);

  /*
    🚨 아래 훅들은 **반드시 early return 위**에 있어야 한다.

    처음에 이걸 아래(데이터를 받은 뒤)에 뒀다가 리포트가 통째로 안 열렸다.
    로딩 중에는 `if (loading) return` 으로 빠져나가 훅이 하나도 안 불리고,
    자료가 도착한 렌더에서 갑자기 일곱 개가 불린다 — React 는 렌더마다 훅 개수가
    같아야 해서 그 자리에서 던지고, 화면에는 app/error.tsx 의 "Something went
    wrong!" 만 뜬다. tsc 도 빌드도 안 잡아 준다.

    그래서 data 가 아직 없을 수 있다 — `data?.` 로 읽는다.
  */
  /*
    리포트 사진 전체를 한 갤러리로 묶는다.

    전에는 분류마다 <LightGallery> 를 하나씩 붙여서 한 리포트에 최대 13개가 떴다.
    저마다 DOM·리스너를 따로 달았고, 넘기기도 그 분류 안에서만 됐다. 지금은 **하나**를
    dynamic 모드로 띄워 두고 썸네일이 번호로 연다.

    보험이력(vin)은 공개 갤러리·예시에서 숨기는데, 숨긴 사진이 색인에 남아 있으면
    번호가 밀려서 엉뚱한 사진이 열린다 — 그래서 같은 목록을 둘 다 쓴다.
  */
  const visibleDocImages = useMemo(
    () => ((isPublicGallery || isSample) ? DOC_IMAGES.filter((d) => d.key !== "vin") : DOC_IMAGES),
    [isPublicGallery, isSample],
  );

  const photoLabel = useCallback(
    (key: string) =>
      IMAGE_CATEGORY_I18N[key as keyof ReportData["images"]]?.[lang] ??
      DOC_IMAGE_I18N[key as keyof ReportData["images"]]?.[lang] ??
      CHECK_LABEL_I18N[key]?.[lang] ??
      key,
    [lang],
  );

  const { flat: allPhotos, offset: photoOffset, groups: photoGroups } = useMemo(
    () =>
      buildPhotoIndex(
        data?.images,
        data?.checklistPhotos,
        visibleDocImages.map((d) => d.key),
        IMAGE_CATEGORIES.map((c) => c.key),
        photoLabel,
      ),
    [data?.images, data?.checklistPhotos, visibleDocImages, photoLabel],
  );

  /*
    갤러리에서 크게 보는 사진도 원본이 아니라 줄인 것을 쓴다.

    휴대폰 화면에서는 1080px 과 원본이 구별되지 않는데, 디코딩 메모리는 1/2 이하다.
    원본은 "원본 받기" 로만 내려간다 — 보는 것과 받는 것을 가른다.
  */
  const dynamicEl = useMemo(
    () =>
      allPhotos.map((p) => ({
        /*
          슬라이드는 **원본 그대로**. 줄이지 않는다.

          처음엔 1080px 로 줄이고 "확대하는 순간에만 원본으로 갈아끼우기" 를 넣었는데,
          그게 로딩이 끝나지 않는 원인이었다. 갈아끼우는 자리를 MutationObserver 로
          잡았더니 lightGallery 가 .lg-outer 클래스를 건드릴 때마다(끌기·도구막대 등
          수시로 바뀐다) src 를 다시 넣어서, 같은 사진을 끝없이 다시 받았다.

          애초에 줄일 이유가 크지 않았다. 무거운 건 **썸네일 116장**이지 슬라이드
          세 장이 아니다. 원본을 쓰면 확대해도 선명하고, 갈아끼울 일이 없어 루프도 없다.
        */
        src: p.url,
        // 띠에 깔리는 그림. 본문 썸네일과 같은 주소라 다시 받지 않는다.
        thumb: sized(p.url, THUMB_W),
        alt: p.label,
        /*
          확대가 된다는 걸 적어 준다.

          핀치·더블탭 확대는 전부터 있었는데 아무도 몰랐다. 눌러 볼 것이 없으면
          있는 기능도 없는 것과 같다. 확대하는 순간 CSS 가 이 줄을 감춘다.
        */
        subHtml: `<p>${escapeHtml(p.label)}</p><p class="rz-hint">휠을 굴리면 확대 \u00b7 ${LOUPE_KEY} 돋보기 \u00b7 ${DOWNLOAD_KEY} 내려받기</p>`,
      })),
    [allPhotos],
  );

  const lgRef = useRef<LgInstance | null>(null);
  /*
    ⚠ 닫을 때 이 참조를 비우면 안 된다.

    lightGallery 는 닫아도 인스턴스가 살아 있어서 openGallery() 를 다시 부르면
    된다. 닫을 때 null 을 넣으면 **두 번째부터 안 열린다** — onInit 은 인스턴스를
    만들 때만 울리기 때문이다. 묵은 참조 걱정은 ReportGallery 가 다시 만들어질 때
    onInit 이 다시 울려서 저절로 풀린다.
  */
  const handleGalleryReady = useCallback((instance: LgInstance) => {
    lgRef.current = instance;
  }, []);
  const openPhoto = useCallback((index: number) => {
    // 사진이 하나도 없으면 갤러리 자체가 안 올라간다 — 그때는 조용히 아무 일도 안 한다.
    lgRef.current?.openGallery(index);
  }, []);

  /*
    갤러리가 열려 있는지, 지금 몇 번째 사진인지.

    분류 띠를 그리는 데만 쓴다. lightGallery 안쪽을 들여다보는 대신 그쪽이 알려
    주는 때(onAfterOpen / onAfterSlide / onAfterClose)만 받아 적는다.

    ⚠ 이 state 가 바뀌면 이 화면이 다시 그려진다. 그래도 <ReportGallery> 는 memo 라
      그대로 있는다 — 아래 세 콜백이 전부 useCallback 으로 고정돼 있어 props 가
      글자 그대로 같기 때문이다. 하나라도 매 렌더마다 새로 만들면 갤러리가 열린 채
      통째로 무너진다.
  */
  const [galleryOpen, setGalleryOpen] = useState(false);
  const [galleryIndex, setGalleryIndex] = useState(0);
  /** 지금 걸어 둔 분류. null 이면 전체 */
  const [groupFilter, setGroupFilter] = useState<string | null>(null);
  /** 돋보기를 켜 뒀나 */
  const [loupeOn, setLoupeOn] = useState(false);

  /*
    아래 refs 는 **렌더 중에 값을 넣는다.** state 가 아니라 "지금 값을 들고 있는
    상자"일 뿐이라 이렇게 써도 된다 — 리스너·콜백이 묵은 값을 보지 않게 하면서
    콜백 자체는 글자 그대로 고정해 둘 수 있다. 콜백이 흔들리면 <ReportGallery> 의
    memo 가 깨져 열려 있던 갤러리가 통째로 무너진다.
  */
  const allItemsRef = useRef(dynamicEl);
  allItemsRef.current = dynamicEl;
  const groupsRef = useRef(photoGroups);
  groupsRef.current = photoGroups;
  const photosRef = useRef(allPhotos);
  photosRef.current = allPhotos;
  const indexRef = useRef(0);
  indexRef.current = galleryIndex;

  const handleGalleryOpen = useCallback(() => setGalleryOpen(true), []);
  const handleGallerySlide = useCallback((index: number) => setGalleryIndex(index), []);

  /*
    분류를 걸면 **그 분류 사진만** 갤러리에 남긴다.

    "옵션 8장" 을 눌렀으면 아래 띠에도 8칸만 깔려야 한다. lightGallery 의
    updateSlides(items, index) 가 목록을 통째로 갈아 주고, 썸네일 플러그인이
    lgUpdateSlides 를 받아 띠를 다시 깐다.

    ⚠ 두 번째 인자는 **갈기 전 목록에서의 번호**다. lightGallery 는 그 번호의
      사진 주소를 기억해 두었다가 새 목록에서 같은 주소를 찾아 거기로 간다.
      분류를 바꾸면 그 주소가 새 목록에 없으니 자연스럽게 첫 장으로 간다.
  */
  const showGroup = useCallback((groupId: string | null) => {
    const lg = lgRef.current;
    if (!lg) return;

    const all = allItemsRef.current;
    let items = all;
    if (groupId !== null) {
      const g = groupsRef.current.find((x) => x.id === groupId);
      if (!g) return;
      items = all.slice(g.start, g.start + g.count);
    }
    if (items.length === 0) return;

    // 갈기 전 목록에서의 번호. 범위를 벗어나면 lightGallery 가 터진다.
    const from = Math.min(Math.max(lg.index ?? 0, 0), all.length - 1);
    lg.updateSlides(items, from);
    setGroupFilter(groupId);
    setGalleryIndex(0);
    // 띠가 접혀 있으면 펴 준다 — 접힌 채로 바뀌면 바뀐 걸 볼 수가 없다.
    lg.outer?.addClass?.('lg-components-open');
  }, []);

  const handleGalleryClose = useCallback(() => {
    setGalleryOpen(false);
    /*
      닫을 때 목록을 전체로 되돌린다.

      lightGallery 는 닫아도 인스턴스가 살아 있어서, 걸어 둔 분류가 그대로 남는다.
      그 상태로 본문 썸네일을 누르면 번호가 안 맞아 엉뚱한 사진이 열린다.
    */
    const lg = lgRef.current;
    const all = allItemsRef.current;
    if (lg && all.length > 0) {
      const from = Math.min(Math.max(lg.index ?? 0, 0), all.length - 1);
      lg.updateSlides(all, from);
    }
    setGroupFilter(null);
  }, []);

  const activeGroupId = useMemo(() => {
    if (groupFilter !== null) return groupFilter;
    // 전체로 보는 중에는 지금 사진이 든 분류를 켠다.
    const i = groupIndexOfPhoto(photoGroups, galleryIndex);
    return i < 0 ? null : photoGroups[i].id;
  }, [groupFilter, photoGroups, galleryIndex]);

  const toggleLoupe = useCallback(() => setLoupeOn((on) => !on), []);
  const armLoupe = useCallback(() => setLoupeOn(true), []);
  const disarmLoupe = useCallback(() => setLoupeOn(false), []);

  /*
    사진을 한 번 누르면 돋보기를 켜거나 끈다 — PC 에서만, **상태마다 한 방향**.

      안 커진 사진을 누르면  →  켠다
      커진 사진을 누르면     →  끈다

    켜고 끄기를 같은 자리에서 뒤집게 했더니 사진을 보며 여기저기 누를 때마다
    뒤집혀서 "됐다가 안 됐다가" 가 됐다. 그래서 방향을 상태에 묶었다 — 안 커진
    사진을 누르는 건 "크게 보자", 커진 사진을 누르는 건 "이거 치워" 다.
    띠의 돋보기 칸은 그대로 양방향이다 — 거기엔 켜졌는지가 불로 보인다.
    (두 번 누르기는 확대라 건드리지 않는다. 눌러 놓고 잠깐 기다렸다가 그 사이에
     두 번째가 오면 없던 일로 한다 — lib/hoverZoom.ts)
  */
  useEffect(() => {
    if (!galleryOpen) return;
    if (!supportsHoverZoom()) return;
    return watchLoupeClick(armLoupe, disarmLoupe);
  }, [galleryOpen, armLoupe, disarmLoupe]);

  /* 지금 보는 사진을 파일로 저장한다 — 내려받기 단추를 누른 것과 똑같이. */
  const downloadCurrent = useCallback(() => {
    const url = currentPhotoUrl();
    if (!url) return;
    const photo = photosRef.current[indexRef.current];
    savePhotoOrOpen(url, `카비어_${photo?.label ?? "사진"}_${indexRef.current + 1}`);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  /*
    글쇠 — F1 돋보기, F2 내려받기. 까닭은 lib/galleryKeys.ts 에 적어 두었다.
    (요약: ESC 는 갤러리를 닫고 화살표는 사진을 넘긴다. 겹치지 않는 글쇠를 쓴다.
     lightGallery 가 키를 window 의 bubble 에서 받으므로 우리는 capture 로
     먼저 받는다 — 글쇠가 안 먹는 것처럼 보이던 까닭이 그 순서였다.)
  */
  useEffect(() => {
    if (!galleryOpen) return;
    return watchGalleryKeys({ onLoupe: toggleLoupe, onDownload: downloadCurrent });
  }, [galleryOpen, toggleLoupe, downloadCurrent]);

  /*
    켜 둔 동안에만 돋보기가 커서를 따라다닌다.

    사진은 읽기만 하고 건드리지 않는다 — 자세한 내용은 lib/hoverZoom.ts.
  */
  useEffect(() => {
    if (!galleryOpen || !loupeOn) return;
    if (!supportsHoverZoom()) return;
    return attachHoverZoom();
  }, [galleryOpen, loupeOn]);

  /*
    내려받기를 누르면 **파일로 바로 저장**되게 가로챈다.

    그냥 두면 S3 주소라 브라우저가 download 속성을 무시하고 새 탭에 사진만 띄운다.
  */
  /* 휠을 굴리면 사진이 확대·축소된다. 갤러리 위에서는 페이지가 따라 굴러가지 않는다. */
  useEffect(() => {
    if (!galleryOpen) return;
    return watchWheelZoom();
  }, [galleryOpen]);

  useEffect(() => {
    if (!galleryOpen) return;
    return watchGalleryDownload(() => {
      const photo = photosRef.current[indexRef.current];
      const label = photo?.label ?? "사진";
      return `카비어_${label}_${indexRef.current + 1}`;
    });
  }, [galleryOpen]);

  if (loading) {
    return (
      <div className="flex flex-col items-center justify-center min-h-screen gap-4">
        <div className="w-10 h-10 border-4 border-blue-500 rounded-full border-t-transparent animate-spin" />
        <p className="text-sm text-gray-500">{t("loading", lang)}</p>
      </div>
    );
  }

  if (error || !data) {
    return (
      <div className="flex flex-col items-center justify-center min-h-screen gap-2">
        <p className="text-2xl">😥</p>
        <p className="text-gray-600">{t("notFound", lang)}</p>
      </div>
    );
  }

  const { dealerName, driverName, driverPhotoUrl, driverCompletedCount, car_info, evaluation, car_status, damages: rawDamages, images, checklistPhotos, isConsumerBooking, evaluationOk, engineNoiseVideoUrl, videoUrls } = data;
  const allIssueVideos = [...(videoUrls ?? []), ...(engineNoiseVideoUrl ? [engineNoiseVideoUrl] : [])];

  // 검차일(년월일) — 서버가 UTC로 돌아서 한국시간으로 맞춰 찍는다
  const inspectedRaw = data.firstCompletedAt || data.completedAt;
  const inspectedDate = inspectedRaw
    ? new Date(inspectedRaw).toLocaleDateString("ko-KR", {
        timeZone: "Asia/Seoul", year: "numeric", month: "2-digit", day: "2-digit",
      })
    : null;
  // 딜러가 B(판금)와 W(용접)를 구분하기 어려워해서, 평가사 앱 입력은 그대로 두고
  // 리포트 표시에서만 B를 W로 합쳐서 보여준다(라벨도 "판금/용접"으로 통합)
  const damages = rawDamages.map((syms) => syms.map((s) => (s === "B" ? "W" : s)));
  const totalKeys =
    car_status.keys.smart + car_status.keys.folding +
    car_status.keys.general + car_status.keys.special;

  const damagedParts = damages
    .map((syms, i) => ({ index: i, name: partName(i, lang), symbols: syms }))
    .filter((p) => p.symbols.length > 0);

  return (
    <div className="max-w-2xl px-4 py-8 pb-16 mx-auto" dir={lang === "ar" ? "rtl" : "ltr"}>
      {/* 언어 전환 — 딜러 의뢰 리포트(수출용 차량 등)에서만 노출, 구매동행 리포트는 항상 한국어 */}
      {!isConsumerBooking && (
        <div className="flex justify-center mb-6" dir="ltr">
          <div className="inline-flex gap-1 p-1 bg-gray-900 rounded-full">
            {LANG_TABS.map((tab) => (
              <button
                key={tab.code}
                onClick={() => setLang(tab.code)}
                className={`px-3.5 py-1.5 rounded-full text-xs font-bold transition-colors ${
                  lang === tab.code ? "bg-white text-gray-900" : "text-gray-300 hover:text-white"
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>
      )}

      {/* 헤더 */}
      <div className="mb-8 text-center">
        <div className="inline-flex items-center gap-2 bg-blue-600 text-white px-4 py-1.5 rounded-full text-sm font-medium mb-4">
          <span>🔍</span> {t("reportBadge", lang)}
        </div>
        <h1 className="mt-1 text-3xl font-bold text-gray-900">
          {isSample
            ? (car_info.type && car_info.type !== "알수없음" && car_info.type !== "미정" ? car_info.type : "예시 차량")
            : car_info.type && car_info.type !== "알수없음" && car_info.type !== "미정" ? `${car_info.type} ${car_info.number}` : car_info.number}
        </h1>
        {dealerName && !isPublicGallery && !isSample && <p className="mt-1 text-sm text-gray-400">{t("dealer", lang)}: {dealerName}</p>}
        {/* 검차일 — 언제 본 차인지가 리포트에 없어서 나중에 "이거 언제 찍은 거냐"는 문의가 있었다.
            최초 완료 시각(firstCompletedAt)을 쓴다. 이후 수정해도 검차한 날은 그대로다. */}
        {inspectedDate && !isSample && (
          <p className="mt-1 text-sm text-gray-400">{t("inspectedAt", lang)}: {inspectedDate}</p>
        )}
        {isSample && (
          <p className="max-w-xl mx-auto mt-4 text-xs leading-relaxed text-amber-700 bg-amber-50 border border-amber-200 rounded-xl px-4 py-3">
            실제 발행된 진단 리포트의 <strong>예시</strong>입니다. 차량번호·판매점·검차일 등
            차량을 특정할 수 있는 정보는 가렸습니다. 나머지 점검 내용과 사진은 실제 그대로입니다.
          </p>
        )}
        {driverName && (
          <div className="mt-3 inline-flex items-center gap-3 bg-gray-50 border border-gray-100 rounded-2xl px-4 py-2.5">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              // 44px 동그라미에 원본을 넣을 이유가 없다 — 2배 밀도까지 보고 96px 로 받는다.
              src={driverPhotoUrl ? sized(driverPhotoUrl, 96) : "/logo-icon.svg"}
              alt=""
              className={`w-11 h-11 rounded-full bg-white border border-gray-100 shrink-0 ${driverPhotoUrl ? "object-cover" : "p-2"}`}
            />
            <div className="text-left">
              <p className="text-sm font-bold text-gray-900">{driverName} {t("inspector", lang)}</p>
              {!!driverCompletedCount && driverCompletedCount > 0 && (
                <p className="text-xs text-gray-400">누적 진단 {driverCompletedCount.toLocaleString()}대</p>
              )}
            </div>
          </div>
        )}
      </div>

      {/* 차량 기본 정보 */}
      <div className="p-5 mb-5 bg-white border shadow-sm rounded-2xl">
        <h2 className="flex items-center gap-2 mb-4 font-semibold text-gray-800">
          <span>🚗</span> {t("vehicleInfo", lang)}
        </h2>
        <div className="grid grid-cols-2 gap-4">
          <div className="p-4 bg-gray-50 rounded-xl">
            <p className="mb-1 text-xs text-gray-400">{t("mileage", lang)}</p>
            <p className="text-lg font-bold text-gray-800">
              {car_info.mileage.toLocaleString()} km
            </p>
          </div>
          <div className="p-4 bg-gray-50 rounded-xl">
            <p className="mb-1 text-xs text-gray-400">{t("keys", lang)}</p>
            <p className="text-lg font-bold text-gray-800">{totalKeys}{lang === "ko" ? "개" : ""}</p>
            <p className="text-xs text-gray-400 mt-0.5">
              {car_status.keys.smart > 0 && `${t("smartKey", lang)} ${car_status.keys.smart}`}
              {car_status.keys.general > 0 && ` / ${t("generalKey", lang)} ${car_status.keys.general}`}
              {car_status.keys.folding > 0 && ` / ${t("foldingKey", lang)} ${car_status.keys.folding}`}
            </p>
          </div>
          <div className="p-4 bg-gray-50 rounded-xl">
            <p className="mb-1 text-xs text-gray-400">{t("paintNeeded", lang)}</p>
            <p className="text-lg font-bold text-gray-800">{car_status.paintNeeded}{lang === "ko" ? "개소" : ""}</p>
          </div>
          <div className="p-4 bg-gray-50 rounded-xl">
            <p className="mb-1 text-xs text-gray-400">{t("wheelScratch", lang)}</p>
            <p className="text-lg font-bold text-gray-800">{car_status.wheelScratch}{lang === "ko" ? "짝" : ""}</p>
          </div>
        </div>

        <div className="p-4 mt-4 bg-gray-50 rounded-xl">
          <p className="mb-3 text-xs text-gray-400">{t("tireTread", lang)}</p>
          <div className="grid grid-cols-2 gap-4">
            <TireGauge value={car_status.tireTread.front} label={t("frontTire", lang)} />
            <TireGauge value={car_status.tireTread.back}  label={t("rearTire", lang)} />
          </div>
        </div>

        {!!car_info.repairCost && car_info.repairCost > 0 && (
          <div className="p-4 mt-4 bg-violet-50 border border-violet-100 rounded-xl">
            <p className="mb-1 text-xs text-violet-500 font-bold">{t("estimatedRepairCost", lang)}</p>
            <p className="text-xl font-black text-violet-700">{car_info.repairCost.toLocaleString()}{lang === "ko" ? "원" : ""}</p>
            <p className="text-[11px] text-violet-400 mt-1">{t("estimatedRepairCostNote", lang)}</p>
          </div>
        )}

        {/* 계기판 / 등록증 / 보험이력 — 보험이력(vin)은 검차 차량 보기 갤러리에서는 숨김 */}
        {visibleDocImages.some((d) => images[d.key]?.length) && (
          <div className="mt-4">
            <p className="mb-2 text-xs text-gray-400">{t("docs", lang)}</p>
            <div className="flex gap-3 flex-wrap">
              {visibleDocImages.flatMap((d) =>
                (images[d.key] ?? []).map((url, i) => (
                  <div key={`${d.key}-${i}`} className="flex flex-col items-center gap-1">
                    <ReportPhoto
                      url={url}
                      alt={DOC_IMAGE_I18N[d.key]?.[lang] ?? d.label}
                      onOpen={() => openPhoto((photoOffset[`doc:${d.key}`] ?? 0) + i)}
                      className="w-[100px] h-[75px] object-cover rounded-lg border border-gray-200 bg-gray-100"
                    />
                    <p className="text-xs text-gray-500">{DOC_IMAGE_I18N[d.key]?.[lang] ?? d.label}</p>
                  </div>
                ))
              )}
            </div>
          </div>
        )}
      </div>

      {/* 진단 결과 */}
      <div className="p-5 mb-5 bg-white border shadow-sm rounded-2xl">
        <h2 className="flex items-center gap-2 mb-4 font-semibold text-gray-800">
          <span>📋</span> {t("resultTitle", lang)}
        </h2>
        <div className="space-y-3">
          {[
            { label: t("leak", lang),    value: evaluation.leakDesc,    icon: "💧", photoKey: "leak" as const },
            { label: t("options", lang), value: evaluation.optionsDesc, icon: "🔧", photoKey: "options" as const },
            { label: t("warning", lang), value: evaluation.warningDesc, icon: "⚡", photoKey: "warning" as const },
          ].map((item) => {
            const isOk = evaluationOk ? evaluationOk[item.photoKey] : (item.value === "이상 없음" || !item.value);
            const photos = checklistPhotos?.[item.photoKey] ?? [];
            return (
              <div
                key={item.photoKey}
                className={`p-3 rounded-xl border ${
                  isOk ? "bg-green-50 border-green-200" : "bg-red-50 border-red-200"
                }`}
              >
                <div className="flex items-start gap-3">
                  <span className="text-lg">{item.icon}</span>
                  <div className="flex-1 min-w-0">
                    <p className="text-xs text-gray-500">{item.label}</p>
                    <p className={`text-sm font-medium whitespace-pre-line ${isOk ? "text-green-700" : "text-red-700"}`}>
                      {item.value || t("noIssue", lang)}
                    </p>
                  </div>
                  <span className="text-lg">{isOk ? "✅" : "❌"}</span>
                </div>
                {photos.length > 0 && (
                  <div className="flex gap-2 mt-3 ml-8 flex-wrap">
                    {photos.map((url, i) => (
                      <ReportPhoto
                        key={i}
                        url={url}
                        alt={`${item.label} ${t("photoAlt", lang)} ${i + 1}`}
                        onOpen={() => openPhoto((photoOffset[`check:${item.photoKey}`] ?? 0) + i)}
                        className="object-cover w-16 h-16 border border-gray-200 rounded-lg bg-gray-100"
                      />
                    ))}
                  </div>
                )}
              </div>
            );
          })}

          {evaluation.memo && (
            <div className="p-3 border border-gray-200 bg-gray-50 rounded-xl">
              <p className="mb-1 text-xs text-gray-500">{t("inspectorNote", lang)}</p>
              <p className="text-sm text-gray-700 whitespace-pre-line">{evaluation.memo}</p>
            </div>
          )}
        </div>
      </div>

      {/* 이상 확인 영상 (엔진 이음/조향 이음/옵션작동 이상 등) */}
      {allIssueVideos.length > 0 && (
        <div className="p-5 mb-5 bg-white border shadow-sm rounded-2xl">
          <h2 className="flex items-center gap-2 mb-4 font-semibold text-gray-800">
            <span>🔩</span> {t("engine", lang)}
          </h2>
          <div className="flex flex-wrap gap-3">
            {allIssueVideos.map((url, i) => (
              <video
                key={i}
                controls
                playsInline
                preload="metadata"
                src={encodeURI(url)}
                className="w-full max-w-xs rounded-xl border border-gray-200"
              />
            ))}
          </div>
        </div>
      )}

      {/* 손상 다이어그램 */}
      <div className="p-5 mb-5 bg-white border shadow-sm rounded-2xl">
        <h2 className="flex items-center gap-2 mb-1 font-semibold text-gray-800">
          <span>🔍</span> {t("damageArea", lang)}
          {damagedParts.length > 0 ? (
            <span className="text-xs font-normal text-gray-400">({damagedParts.length}{lang === "ko" ? "" : " "}{t("partsSuffix", lang)})</span>
          ) : (
            <span className="text-xs font-semibold text-green-600 bg-green-50 border border-green-200 px-2 py-0.5 rounded-full">✅ {t("noAccidentBadge", lang)}</span>
          )}
        </h2>
        <p className="mb-4 text-xs text-gray-400">{t("hoverHint", lang)}</p>

        <DamageChecker
          damages={damages}
          lang={lang}
          selected={selectedPart}
          onSelect={(i) => setSelectedPart((prev) => (prev === i ? null : i))}
        />

        {/* 선택한 부위 상세 — 손상 내용과 내외판 데미지 사진을 같이 보여준다.
            사진은 부위별로 태깅되어 있지 않아서(평가사 앱이 데미지 사진을 한 묶음으로 저장),
            "이 부위 사진"이라고 단정하지 않고 데미지 사진 전체를 보여주고 그렇게 안내한다. */}
        {selectedPart !== null && (damages[selectedPart]?.length ?? 0) > 0 && (
          <div className="mt-4 border border-gray-900/10 bg-gray-50 rounded-xl p-4">
            <div className="flex items-start justify-between gap-3 mb-3">
              <div>
                <p className="text-sm font-bold text-gray-900">{partName(selectedPart, lang)}</p>
                <div className="flex flex-wrap gap-1 mt-1.5">
                  {damages[selectedPart].map((sym) => {
                    const s = SYMBOL_STYLE[sym];
                    const label = SYMBOL_LABEL_I18N[sym]?.[lang] ?? s?.label ?? sym;
                    return (
                      <span
                        key={sym}
                        className="text-xs px-2 py-0.5 rounded-full border font-medium"
                        style={s ? { backgroundColor: s.bg, color: s.text, borderColor: s.border } : {}}
                      >
                        {label}
                      </span>
                    );
                  })}
                </div>
              </div>
              <button
                onClick={() => setSelectedPart(null)}
                className="shrink-0 text-gray-400 hover:text-gray-700"
                aria-label="닫기"
              >
                <svg width="18" height="18" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24">
                  <path strokeLinecap="round" d="M6 6l12 12M18 6L6 18" />
                </svg>
              </button>
            </div>

            {(images.damage?.length ?? 0) > 0 ? (
              <>
                <div className="flex gap-2 overflow-x-auto pb-1">
                  {images.damage!.map((url, i) => (
                    <ReportPhoto
                      key={i}
                      url={url}
                      alt={`${photoLabel("damage")} ${i + 1}`}
                      onOpen={() => openPhoto((photoOffset["cat:damage"] ?? 0) + i)}
                      className="h-28 shrink-0 rounded-lg border border-gray-200 bg-gray-100"
                    />
                  ))}
                </div>
                <p className="text-[11px] text-gray-400 mt-2">
                  내외판 데미지 사진 전체입니다 — 부위별로 구분해서 저장되지는 않습니다.
                </p>
              </>
            ) : (
              <p className="text-xs text-gray-400">등록된 데미지 사진이 없습니다.</p>
            )}
          </div>
        )}

        {/* 손상 목록 */}
        {damagedParts.length > 0 ? (
          <div className="mt-4 space-y-1.5">
            {damagedParts.map((part) => (
              // 목록을 눌러도 도면의 해당 마커가 선택되게 — 부위명만 보고 위치를 찾기 어렵다.
              <button
                key={part.name}
                type="button"
                onClick={() => setSelectedPart((prev) => (prev === part.index ? null : part.index))}
                className={`w-full flex items-center gap-3 py-1.5 border-b border-gray-100 last:border-0 text-left rounded-md px-1 transition-colors ${
                  selectedPart === part.index ? 'bg-gray-100' : 'hover:bg-gray-50'
                }`}
              >
                <p className="flex-1 text-sm text-gray-700">{part.name}</p>
                <div className="flex flex-wrap justify-end gap-1">
                  {part.symbols.map((sym) => {
                    const s = SYMBOL_STYLE[sym];
                    const label = SYMBOL_LABEL_I18N[sym]?.[lang] ?? s?.label ?? sym;
                    return (
                      <span
                        key={sym}
                        className="text-xs px-2 py-0.5 rounded-full border font-medium"
                        style={s ? { backgroundColor: s.bg, color: s.text, borderColor: s.border } : {}}
                      >
                        {label}
                      </span>
                    );
                  })}
                </div>
              </button>
            ))}
          </div>
        ) : (
          <div className="py-6 mt-4 text-sm font-medium text-center text-green-600 border border-green-100 bg-green-50 rounded-xl">
            {t("noAccidentCard", lang)}
          </div>
        )}
      </div>

      {/* 이미지 갤러리 */}
      <div className="p-5 mb-5 bg-white border shadow-sm rounded-2xl">
        <h2 className="flex items-center gap-2 mb-5 font-semibold text-gray-800">
          <span>📸</span> {t("photosTitle", lang)}
        </h2>
        <div className="space-y-6">
          {IMAGE_CATEGORIES.map((cat) => (
            <ImageSection
              key={cat.key}
              images={images[cat.key] || []}
              label={IMAGE_CATEGORY_I18N[cat.key]?.[lang] ?? cat.label}
              icon={cat.icon}
              lang={lang}
              base={photoOffset[`cat:${cat.key}`] ?? 0}
              onOpen={openPhoto}
            />
          ))}
        </div>
      </div>

      {/* 사진 갤러리 — 리포트 전체에 하나. dynamic 모드라 이 자리에는 아무것도 안 그려진다. */}
      <ReportGallery
        items={dynamicEl}
        onReady={handleGalleryReady}
        onOpen={handleGalleryOpen}
        onClose={handleGalleryClose}
        onSlide={handleGallerySlide}
      />
      {galleryOpen && (
        <GalleryTabs
          groups={photoGroups}
          activeId={activeGroupId}
          total={allPhotos.length}
          loupeOn={loupeOn}
          onPick={showGroup}
          onLoupe={toggleLoupe}
        />
      )}

      {/* 푸터 */}
      <div className="mt-8 text-xs text-center text-gray-400">
        <p>{t("footerNote", lang)}</p>
        <p className="mt-1">{t("footerBrand", lang)}</p>
      </div>

      {/* 플로팅 버튼 그룹 — 화면을 너무 가려서 접었다 폈다 할 수 있는 FAB 메뉴로 전환.
          채널톡 위젯이 항상 우하단을 쓰므로 겹치지 않게 좌하단에 배치 */}
      <div className="fixed z-50 flex flex-col-reverse items-start gap-3 bottom-6 left-5">
        {/* 메인 토글 버튼 — 항상 보임 */}
        <button
          onClick={() => setFabOpen(v => !v)}
          aria-label={fabOpen ? "메뉴 닫기" : "메뉴 열기"}
          className="flex items-center justify-center w-14 h-14 text-xl text-white transition-transform bg-gray-900 rounded-full shadow-lg hover:bg-black active:scale-95"
        >
          {fabOpen ? "✕" : "☰"}
        </button>

        {/* PDF 다운로드 — 예시 모드에선 아예 렌더하지 않는다. 파일 안에 차량번호가
            그대로 박히고, 파일명도 `카비어_안심리포트_{차량번호}.pdf`다.
            ⚠ hidden 속성으로는 안 가려진다 — 아래 className의 Tailwind `flex`가
               display:flex로 덮어써서 그대로 보인다. */}
        {!isSample && (
        <button
          onClick={downloadPDF}
          disabled={pdfLoading}
          className={`flex items-center gap-2 px-5 py-3 text-sm font-semibold text-white transition-all duration-150 bg-blue-700 rounded-full shadow-lg hover:bg-blue-800 disabled:bg-blue-400 ${
            fabOpen ? "opacity-100 translate-y-0" : "opacity-0 translate-y-2 pointer-events-none"
          }`}
        >
          {pdfLoading ? (
            <>
              <div className="w-4 h-4 border-2 border-white rounded-full border-t-transparent animate-spin" />
              {t("generating", lang)}
            </>
          ) : (
            <>⬇️ {t("pdfDownload", lang)}</>
          )}
        </button>
        )}

        {/* 링크 복사 */}
        <button
          onClick={handleCopyLink}
          className={`flex items-center gap-2 px-5 py-3 text-sm font-semibold text-white transition-all duration-150 bg-zinc-700 rounded-full shadow-lg hover:bg-zinc-800 ${
            fabOpen ? "opacity-100 translate-y-0" : "opacity-0 translate-y-2 pointer-events-none"
          }`}
        >
          {linkCopied ? <>✅ {t("linkCopied", lang)}</> : <>🔗 {t("copyLink", lang)}</>}
        </button>

        {/* 사진 전체 다운로드(zip) — 등록증/차대번호 등 개인정보 사진은 리포트 화면과 동일하게
            제외되고 1,2,3...번 순서로 이름 붙여 압축됨 */}
        {!isSample && (
        <a
          href={`https://carvior.store/api/v1/external/inspection/report/by-hash/${id}/zip`}
          className={`flex items-center gap-2 px-5 py-3 text-sm font-semibold text-white transition-all duration-150 bg-emerald-700 rounded-full shadow-lg hover:bg-emerald-800 ${
            fabOpen ? "opacity-100 translate-y-0" : "opacity-0 translate-y-2 pointer-events-none"
          }`}
        >
          📦 {t("photoZip", lang)}
        </a>
        )}
      </div>

      {/* PDF 클릭 시에만 마운트 → 평소엔 이미지 이중 요청 없음 */}
      {pdfLoading && (
        <div style={{ position: "fixed", left: -9999, top: 0, zIndex: -1 }}>
          <div ref={pdfRef}>
            <PdfTemplate data={data} grade={calcGrade(data)} />
          </div>
        </div>
      )}
    </div>
  );
}
