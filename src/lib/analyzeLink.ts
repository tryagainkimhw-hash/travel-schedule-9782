import { detectCategory } from './categories';
import { geocode } from './maps';
import { detectProvider, isShortLink, parseCoordsFromUrl, parseNameFromGoogleUrl, parseShareText, type LinkProvider } from './linkParse';
import type { Category, MapProvider } from './types';

export interface LinkAnalysis {
  url: string | null;
  provider: LinkProvider;
  name: string;
  address: string;
  lat: number | null;
  lng: number | null;
  category: Category;
  /** 위치(좌표)를 어디서 얻었는지 */
  coordsFrom: 'link' | 'geocode' | null;
}

interface ResolveResponse {
  finalUrl?: string;
  name?: string;
  title?: string;
  description?: string;
  lat?: number | null;
  lng?: number | null;
}

async function resolveShortLink(url: string): Promise<ResolveResponse | null> {
  try {
    const res = await fetch(`/api/resolve?url=${encodeURIComponent(url)}`, { signal: AbortSignal.timeout(9000) });
    if (!res.ok) return null;
    const type = res.headers.get('content-type') ?? '';
    if (!type.includes('json')) return null; // 서버 함수가 없는 환경(정적 호스팅)
    return (await res.json()) as ResolveResponse;
  } catch {
    return null;
  }
}

/**
 * 붙여넣은 공유 텍스트/링크에서 장소 정보를 최대한 채웁니다.
 * 1) 공유 텍스트의 이름·주소  2) 링크 안의 좌표  3) 짧은 링크 따라가기(서버 함수)  4) 주소·이름으로 좌표 찾기
 */
export async function analyzeLink(text: string, tripProvider: MapProvider): Promise<LinkAnalysis> {
  const parsed = parseShareText(text);
  const url = parsed.url;
  const provider = detectProvider(url);
  let name = parsed.name;
  let address = parsed.address;
  let coords = parseCoordsFromUrl(url);
  let coordsFrom: LinkAnalysis['coordsFrom'] = coords ? 'link' : null;

  if (url && provider === 'google' && !name) name = parseNameFromGoogleUrl(url);

  if (url && provider !== 'other' && (isShortLink(url) || !name || !coords)) {
    const r = await resolveShortLink(url);
    if (r) {
      if (!coords && typeof r.lat === 'number' && typeof r.lng === 'number') {
        coords = { lat: r.lat, lng: r.lng };
        coordsFrom = 'link';
      }
      if (!name) name = (r.name || r.title || '').trim();
      if (!address && r.description && r.description.length < 80) address = r.description.trim();
    }
  }

  if (!coords) {
    // 해외 링크라도 지도는 여행의 지도 서비스로 찾습니다.
    const geoProvider: MapProvider = provider === 'google' ? 'google' : provider === 'naver' ? 'naver' : tripProvider;
    const queries = geoProvider === 'naver' ? [address] : [[name, address].filter(Boolean).join(' '), address, name];
    for (const q of queries) {
      if (!q) continue;
      const g = await geocode(geoProvider, q);
      if (g) {
        coords = { lat: g.lat, lng: g.lng };
        coordsFrom = 'geocode';
        if (!address) address = g.address;
        break;
      }
    }
  }

  return {
    url,
    provider,
    name,
    address,
    lat: coords?.lat ?? null,
    lng: coords?.lng ?? null,
    category: detectCategory(name, url ?? '', text),
    coordsFrom,
  };
}
