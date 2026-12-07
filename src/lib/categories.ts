import type { Category, Region } from './types';

export interface CategoryMeta {
  label: string;
  /** 아이콘·글자색 */
  color: string;
  /** 연한 배경 */
  bg: string;
  /** 지도 핀 색 */
  pin: string;
}

export const CATEGORIES: Record<Category, CategoryMeta> = {
  spot: { label: '관광', color: '#0F766E', bg: '#E3F5F2', pin: '#0F766E' },
  food: { label: '식당', color: '#C2410C', bg: '#FFF0E6', pin: '#C2410C' },
  stay: { label: '숙소', color: '#6D28D9', bg: '#F1EAFD', pin: '#6D28D9' },
  move: { label: '이동', color: '#4B5563', bg: '#EEF0F3', pin: '#6B7280' },
  etc: { label: '기타', color: '#3F4652', bg: '#F1F3F6', pin: '#3F4652' },
};

export const CATEGORY_ORDER: Category[] = ['spot', 'food', 'stay', 'move', 'etc'];

const STAY = /(호텔|hotel|스테이|stay|펜션|게스트\s?하우스|guest\s?house|리조트|resort|숙소|모텔|motel|호스텔|hostel|\binn\b|료칸|ryokan|airbnb|에어비앤비|booking\.com|agoda|아고다|야놀자|yanolja|여기어때|goodchoice|숙박|콘도|풀빌라|villa)/i;
const FOOD = /(식당|맛집|카페|cafe|café|coffee|커피|레스토랑|restaurant|국수|라멘|ramen|스시|sushi|초밥|고기|흑돼지|횟집|bar\b|베이커리|bakery|빵|분식|치킨|피자|pizza|버거|burger|이자카야|izakaya|야키토리|우동|소바|돈카츠|bistro|diner|점심|저녁|아침|브런치|brunch|음식|요리|tabelog|catchtable|캐치테이블|식사)/i;
const MOVE = /(공항|airport|역(?=$|[\s,)])|station|터미널|terminal|항구|port|ferry|페리|렌터카|rent\s?a?\s?car|버스|bus|기차|train|ktx|srt|항공|flight|비행|→)/i;

/** 이름·주소·링크 문자열로 종류를 추측합니다. */
export function detectCategory(...texts: string[]): Category {
  const text = texts.filter(Boolean).join(' ');
  if (!text.trim()) return 'spot';
  if (STAY.test(text)) return 'stay';
  if (MOVE.test(text)) return 'move';
  if (FOOD.test(text)) return 'food';
  return 'spot';
}

const DOMESTIC = /(한국|국내|대한민국|korea|서울|부산|제주|인천|대구|대전|광주|울산|세종|수원|성남|고양|용인|강릉|속초|양양|춘천|원주|평창|정선|홍천|가평|양평|경주|포항|안동|영주|여수|순천|목포|전주|군산|남원|담양|통영|거제|남해|진주|창원|김해|태안|보령|단양|제천|충주|공주|부여|강화|파주|포천|울릉|독도|강원|경기|충북|충남|전북|전남|경북|경남|충청|전라|경상|서귀포|해운대|애월|우도|협재)/i;

/** 여행지 이름으로 국내/해외를 추측합니다. 빈 값이면 null. */
export function detectRegion(destination: string): Region | null {
  const text = destination.trim();
  if (!text) return null;
  return DOMESTIC.test(text) ? 'domestic' : 'overseas';
}
