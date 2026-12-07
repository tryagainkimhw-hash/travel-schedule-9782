import { describe, expect, it } from 'vitest';
import { detectCategory, detectRegion } from './categories';
import { dDayLabel, dayTabLabel, longDate, nightsLabel, rangeLabel, tripDays } from './dates';
import {
  cleanPageTitle,
  detectProvider,
  extractUrl,
  isAllowedResolveHost,
  metaContent,
  parseCoordsFromUrl,
  parseNameFromGoogleUrl,
  parseShareText,
} from './linkParse';
import { editingByOther, isOnline, normalizeCode, sortItems } from './store';
import type { Item } from './types';

describe('공유 텍스트 해석', () => {
  it('네이버 지도 공유 텍스트에서 이름·주소·링크', () => {
    const r = parseShareText('[네이버지도]\n협재해수욕장\n제주 제주시 한림읍 협재리 2497-1\nhttps://naver.me/5Ab3Cd9X');
    expect(r).toEqual({ url: 'https://naver.me/5Ab3Cd9X', name: '협재해수욕장', address: '제주 제주시 한림읍 협재리 2497-1' });
  });

  it('구글 지도 공유 텍스트', () => {
    const r = parseShareText('Meiji Jingu\n1-1 Yoyogikamizonocho, Shibuya City, Tokyo\nhttps://maps.app.goo.gl/x7Qp2LmN');
    expect(r.url).toBe('https://maps.app.goo.gl/x7Qp2LmN');
    expect(r.name).toBe('Meiji Jingu');
    expect(r.address).toContain('Shibuya');
  });

  it('링크만 있으면 이름은 비움', () => {
    expect(parseShareText('https://maps.app.goo.gl/abc')).toEqual({ url: 'https://maps.app.goo.gl/abc', name: '', address: '' });
  });

  it('한 줄에 이름과 링크', () => {
    const r = parseShareText('애월 카페거리 https://naver.me/abc');
    expect(r.name).toBe('애월 카페거리');
  });

  it('링크 끝의 괄호/마침표 제거', () => {
    expect(extractUrl('여기 (https://naver.me/abc).')).toBe('https://naver.me/abc');
  });
});

describe('지도 서비스 판별', () => {
  it.each([
    ['https://naver.me/abc', 'naver'],
    ['https://map.naver.com/p/entry/place/123', 'naver'],
    ['https://m.place.naver.com/restaurant/123/home', 'naver'],
    ['https://maps.app.goo.gl/abc', 'google'],
    ['https://www.google.com/maps/place/Tokyo', 'google'],
    ['https://www.google.co.kr/maps/@35.6,139.7,15z', 'google'],
    ['https://goo.gl/maps/abc', 'google'],
    ['https://www.google.com/search?q=x', 'other'],
    ['https://www.airbnb.co.kr/rooms/1', 'other'],
  ])('%s → %s', (url, expected) => {
    expect(detectProvider(url)).toBe(expected);
  });
});

describe('링크 속 좌표', () => {
  it('구글 장소 좌표(!3d!4d)를 지도 중심(@)보다 우선', () => {
    const url = 'https://www.google.com/maps/place/Meiji+Jingu/@35.6763976,139.6993259,17z/data=!3m1!4b1!4m6!3m5!1s0x0:0x0!8m2!3d35.6764!4d139.6993';
    expect(parseCoordsFromUrl(url)).toEqual({ lat: 35.6764, lng: 139.6993 });
  });
  it('@lat,lng', () => {
    expect(parseCoordsFromUrl('https://www.google.com/maps/@37.5665,126.978,15z')).toEqual({ lat: 37.5665, lng: 126.978 });
  });
  it('q=lat,lng', () => {
    expect(parseCoordsFromUrl('https://maps.google.com/?q=33.394,126.2397')).toEqual({ lat: 33.394, lng: 126.2397 });
  });
  it('lat/lng 파라미터', () => {
    expect(parseCoordsFromUrl('https://example.com/?lat=33.5&lng=126.5')).toEqual({ lat: 33.5, lng: 126.5 });
  });
  it('좌표 없음', () => {
    expect(parseCoordsFromUrl('https://naver.me/abc')).toBeNull();
  });
  it('구글 장소 이름', () => {
    expect(parseNameFromGoogleUrl('https://www.google.com/maps/place/%EB%A9%94%EC%9D%B4%EC%A7%80+%EC%8B%A0%EA%B6%81/@35,139,17z')).toBe('메이지 신궁');
  });
});

describe('서버 함수 보조', () => {
  it('허용 주소만 따라감', () => {
    expect(isAllowedResolveHost('naver.me')).toBe(true);
    expect(isAllowedResolveHost('map.naver.com')).toBe(true);
    expect(isAllowedResolveHost('www.google.com')).toBe(true);
    expect(isAllowedResolveHost('maps.app.goo.gl')).toBe(true);
    expect(isAllowedResolveHost('evil.com')).toBe(false);
    expect(isAllowedResolveHost('naver.me.evil.com')).toBe(false);
    expect(isAllowedResolveHost('169.254.169.254')).toBe(false);
  });
  it('og:title 읽기와 다듬기', () => {
    const html = '<head><meta property="og:title" content="협재해수욕장 : 네이버"><meta content="제주 한림" property="og:description"></head>';
    expect(cleanPageTitle(metaContent(html, 'og:title'))).toBe('협재해수욕장');
    expect(metaContent(html, 'og:description')).toBe('제주 한림');
  });
});

describe('종류·지역 추측', () => {
  it.each([
    ['애월 오션뷰 스테이', 'stay'],
    ['신주쿠 호텔', 'stay'],
    ['점심 – 고기국수', 'food'],
    ['Blue Bottle Coffee', 'food'],
    ['김포공항 → 제주공항', 'move'],
    ['서울역', 'move'],
    ['협재해수욕장', 'spot'],
  ])('%s → %s', (text, expected) => {
    expect(detectCategory(text)).toBe(expected);
  });

  it('국내/해외', () => {
    expect(detectRegion('제주')).toBe('domestic');
    expect(detectRegion('강릉 경포대')).toBe('domestic');
    expect(detectRegion('도쿄, 일본')).toBe('overseas');
    expect(detectRegion('Paris')).toBe('overseas');
    expect(detectRegion('  ')).toBeNull();
  });
});

describe('날짜', () => {
  it('여행 날짜 목록과 표기', () => {
    expect(tripDays('2026-12-20', '2026-12-23')).toEqual(['2026-12-20', '2026-12-21', '2026-12-22', '2026-12-23']);
    expect(dayTabLabel('2026-12-20')).toBe('12.20 일');
    expect(longDate('2026-12-20')).toBe('12월 20일 일요일');
    expect(rangeLabel('2026-12-20', '2026-12-23')).toBe('2026.12.20 (일) – 12.23 (수)');
    expect(rangeLabel('2026-12-30', '2027-01-02')).toBe('2026.12.30 (수) – 2027.01.02 (토)');
    expect(nightsLabel('2026-12-20', '2026-12-23')).toBe('3박 4일');
    expect(nightsLabel('2026-12-20', '2026-12-20')).toBe('당일');
  });
  it('월말·윤년', () => {
    expect(tripDays('2028-02-28', '2028-03-01')).toEqual(['2028-02-28', '2028-02-29', '2028-03-01']);
    expect(tripDays('2026-12-23', '2026-12-20')).toEqual([]);
  });
  it('D-day', () => {
    expect(dDayLabel('2026-12-20', '2026-12-23', '2026-12-07')).toBe('D-13');
    expect(dDayLabel('2026-12-20', '2026-12-23', '2026-12-20')).toBe('D-DAY');
    expect(dDayLabel('2026-12-20', '2026-12-23', '2026-12-22')).toBe('여행 중');
    expect(dDayLabel('2026-12-20', '2026-12-23', '2026-12-24')).toBe('지난 여행');
  });
});

describe('동시 편집 보조', () => {
  const base: Item = {
    id: 'a',
    day: '2026-12-20',
    time: '14:00',
    endTime: '',
    category: 'spot',
    title: 'x',
    address: '',
    lat: null,
    lng: null,
    mapUrl: '',
    links: [],
    memo: '',
    checkoutDate: '',
    checkoutTime: '',
    updatedBy: 'me',
    updatedAt: 0,
    editingBy: null,
    editingAt: 0,
  };
  it('상대가 60초 안에 편집 신호를 보냈을 때만 편집 중', () => {
    const now = 1_000_000;
    expect(editingByOther({ ...base, editingBy: 'you', editingAt: now - 10_000 }, 'me', now)).toBe('you');
    expect(editingByOther({ ...base, editingBy: 'you', editingAt: now - 90_000 }, 'me', now)).toBeNull();
    expect(editingByOther({ ...base, editingBy: 'me', editingAt: now }, 'me', now)).toBeNull();
  });
  it('접속 상태', () => {
    expect(isOnline(1_000_000 - 30_000, 1_000_000)).toBe(true);
    expect(isOnline(1_000_000 - 80_000, 1_000_000)).toBe(false);
    expect(isOnline(undefined)).toBe(false);
  });
  it('초대 코드 정리', () => {
    expect(normalizeCode(' ab-c12 3x ')).toBe('ABC123');
  });
  it('날짜·시간순 정렬, 시간 없는 일정은 뒤로', () => {
    const items = [
      { ...base, id: '1', time: '' },
      { ...base, id: '2', time: '09:00' },
      { ...base, id: '3', day: '2026-12-19', time: '20:00' },
    ];
    expect(sortItems(items).map((i) => i.id)).toEqual(['3', '2', '1']);
  });
});
