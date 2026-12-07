/**
 * 지도 공유 링크/공유 텍스트 해석.
 * 브라우저(앱)와 서버 함수(api/resolve.ts)가 함께 씁니다. DOM에 의존하지 않습니다.
 */

export type LinkProvider = 'naver' | 'google' | 'other';

export interface LatLng {
  lat: number;
  lng: number;
}

export interface ParsedShare {
  url: string | null;
  name: string;
  address: string;
}

const URL_RE = /https?:\/\/[^\s<>"'`]+/i;

/** 텍스트 안의 첫 번째 링크 */
export function extractUrl(text: string): string | null {
  const m = text.match(URL_RE);
  if (!m) return null;
  return m[0].replace(/[),.\]]+$/, '');
}

function hostOf(url: string): string {
  try {
    return new URL(url).hostname.toLowerCase();
  } catch {
    return '';
  }
}

function endsWithHost(host: string, base: string): boolean {
  return host === base || host.endsWith('.' + base);
}

export function detectProvider(url: string | null | undefined): LinkProvider {
  if (!url) return 'other';
  const host = hostOf(url);
  if (!host) return 'other';
  if (host === 'naver.me' || endsWithHost(host, 'map.naver.com') || endsWithHost(host, 'place.naver.com')) return 'naver';
  let path = '';
  try {
    path = new URL(url).pathname;
  } catch {
    /* ignore */
  }
  if (host === 'maps.app.goo.gl' || (host === 'goo.gl' && path.startsWith('/maps'))) return 'google';
  if (/^maps\.google\./.test(host)) return 'google';
  if (/(^|\.)google\.[a-z.]+$/.test(host) && path.startsWith('/maps')) return 'google';
  if (host === 'g.co' && path.startsWith('/kgs')) return 'google';
  return 'other';
}

export function isShortLink(url: string): boolean {
  const host = hostOf(url);
  return host === 'naver.me' || host === 'maps.app.goo.gl' || host === 'goo.gl' || host === 'g.co';
}

const NOISE_LINE = /^[[(]?\s*(네이버\s?지도|naver\s?map|google\s?maps?|구글\s?지도|지도)\s*[\])]?$/i;

function looksLikeAddress(line: string): boolean {
  return (
    /(특별시|광역시|특별자치|도\s|시\s|군\s|구\s|읍|면|동\s|동$|로\s?\d|길\s?\d|번지|\d+-\d+)/.test(line) ||
    /\d/.test(line) && /,/.test(line) ||
    /(ward|city|prefecture|street|st\.|ave|road|rd\.|〒|丁目|区|市)/i.test(line)
  );
}

/**
 * 지도 앱의 "공유 > 복사" 텍스트를 해석합니다.
 * 예) "[네이버지도]\n협재해수욕장\n제주 제주시 한림읍 협재리\nhttps://naver.me/xxxx"
 */
export function parseShareText(text: string): ParsedShare {
  const url = extractUrl(text);
  const rest = url ? text.replace(url, ' ') : text;
  const lines = rest
    .split(/\r?\n/)
    .map((l) => l.replace(URL_RE, '').trim())
    .filter((l) => l && !NOISE_LINE.test(l));
  let name = '';
  let address = '';
  if (lines.length === 1) {
    name = lines[0];
  } else if (lines.length >= 2) {
    name = lines[0];
    address = lines.slice(1).find(looksLikeAddress) ?? lines[1];
  }
  name = name.replace(/^[[(]\s*(네이버\s?지도|naver\s?map)\s*[\])]\s*/i, '').trim();
  return { url, name: name.slice(0, 80), address: address.slice(0, 120) };
}

function validLatLng(lat: number, lng: number): LatLng | null {
  if (!Number.isFinite(lat) || !Number.isFinite(lng)) return null;
  if (Math.abs(lat) > 90 || Math.abs(lng) > 180) return null;
  if (lat === 0 && lng === 0) return null;
  return { lat, lng };
}

/** 링크 안에 들어 있는 좌표를 찾습니다 (주로 구글 지도 긴 링크). */
export function parseCoordsFromUrl(url: string | null | undefined): LatLng | null {
  if (!url) return null;
  let decoded = url;
  try {
    decoded = decodeURIComponent(url);
  } catch {
    /* keep raw */
  }
  const num = '(-?\\d{1,3}\\.\\d+)';
  // 구글: 장소 정확 좌표 !3d<lat>!4d<lng>
  let m = decoded.match(new RegExp(`!3d${num}!4d${num}`));
  if (m) return validLatLng(Number(m[1]), Number(m[2]));
  // 쿼리 파라미터 lat/lng (네이버 등)
  m = decoded.match(new RegExp(`[?&](?:lat|y)=${num}[^#]*?[?&](?:lng|lon|x)=${num}`));
  if (m) return validLatLng(Number(m[1]), Number(m[2]));
  // q=lat,lng / ll= / query= / destination= / center=
  m = decoded.match(new RegExp(`[?&](?:q|ll|query|destination|center|daddr)=${num},\\s?${num}`));
  if (m) return validLatLng(Number(m[1]), Number(m[2]));
  // 구글: 지도 중심 @lat,lng
  m = decoded.match(new RegExp(`@${num},${num}`));
  if (m) return validLatLng(Number(m[1]), Number(m[2]));
  return null;
}

/** 구글 지도 장소 링크에서 이름: /maps/place/<이름>/ */
export function parseNameFromGoogleUrl(url: string | null | undefined): string {
  if (!url) return '';
  const m = url.match(/\/maps\/place\/([^/@?#]+)/);
  if (!m) return '';
  try {
    return decodeURIComponent(m[1].replace(/\+/g, ' ')).trim();
  } catch {
    return m[1].replace(/\+/g, ' ').trim();
  }
}

/** "협재해수욕장 : 네이버" 같은 페이지 제목을 장소 이름으로 다듬습니다. */
export function cleanPageTitle(title: string): string {
  return title
    .replace(/\s*[:|·\-–]\s*(네이버\s?(지도|플레이스)?|naver(\s?map)?|google\s?maps?|구글\s?지도)\s*$/i, '')
    .replace(/\s*-\s*Google\s*검색$/i, '')
    .trim();
}

/** 서버 함수가 따라가도 되는 주소 (아무 주소나 대신 열어주는 프록시가 되지 않도록 제한) */
export function isAllowedResolveHost(host: string): boolean {
  const h = host.toLowerCase();
  return (
    h === 'naver.me' ||
    endsWithHost(h, 'map.naver.com') ||
    endsWithHost(h, 'place.naver.com') ||
    h === 'maps.app.goo.gl' ||
    h === 'goo.gl' ||
    h === 'g.co' ||
    /^maps\.google\.[a-z.]+$/.test(h) ||
    /^(www\.)?google\.[a-z.]+$/.test(h)
  );
}

/** HTML 문자열에서 <meta property="og:..."> 값 */
export function metaContent(html: string, property: string): string {
  const esc = property.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const a = html.match(new RegExp(`<meta[^>]+(?:property|name)=["']${esc}["'][^>]*content=["']([^"']*)["']`, 'i'));
  const b = a ?? html.match(new RegExp(`<meta[^>]+content=["']([^"']*)["'][^>]*(?:property|name)=["']${esc}["']`, 'i'));
  if (!b) return '';
  return b[1]
    .replace(/&amp;/g, '&')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .trim();
}
