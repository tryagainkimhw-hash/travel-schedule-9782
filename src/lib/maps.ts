import { importLibrary, setOptions } from '@googlemaps/js-api-loader';
import { detectProvider, type LatLng } from './linkParse';
import type { Item, MapProvider } from './types';

const env = import.meta.env;

export const PROVIDER_LABEL: Record<MapProvider, string> = {
  naver: '네이버 지도',
  google: '구글 지도',
};

export function mapKeyConfigured(provider: MapProvider): boolean {
  return provider === 'naver' ? !!env.VITE_NAVER_MAP_KEY_ID : !!env.VITE_GOOGLE_MAPS_API_KEY;
}

/* ───────── 네이버 지도 ───────── */

declare global {
  interface Window {
    __naverMapsReady?: () => void;
    navermap_authFailure?: () => void;
  }
}

let naverPromise: Promise<typeof naver> | null = null;

export function loadNaverMaps(): Promise<typeof naver> {
  if (naverPromise) return naverPromise;
  naverPromise = new Promise<typeof naver>((resolve, reject) => {
    const keyId = env.VITE_NAVER_MAP_KEY_ID;
    if (!keyId) {
      reject(new Error('네이버 지도 키(VITE_NAVER_MAP_KEY_ID)가 없어요'));
      return;
    }
    if (window.naver?.maps?.Service) {
      resolve(window.naver);
      return;
    }
    const timer = window.setTimeout(() => reject(new Error('네이버 지도를 불러오지 못했어요')), 15000);
    window.__naverMapsReady = () => {
      window.clearTimeout(timer);
      resolve(window.naver);
    };
    window.navermap_authFailure = () => {
      window.clearTimeout(timer);
      reject(new Error('네이버 지도 인증 실패: Client ID와 등록된 서비스 URL을 확인하세요'));
    };
    const script = document.createElement('script');
    script.src = `https://oapi.map.naver.com/openapi/v3/maps.js?ncpKeyId=${encodeURIComponent(keyId)}&submodules=geocoder&callback=__naverMapsReady`;
    script.async = true;
    script.onerror = () => {
      window.clearTimeout(timer);
      naverPromise = null;
      reject(new Error('네이버 지도를 불러오지 못했어요'));
    };
    document.head.appendChild(script);
  });
  return naverPromise;
}

/* ───────── 구글 지도 ───────── */

let googleConfigured = false;

export interface GoogleLibs {
  maps: google.maps.MapsLibrary;
  marker: google.maps.MarkerLibrary;
}

let googlePromise: Promise<GoogleLibs> | null = null;

export function loadGoogleMaps(): Promise<GoogleLibs> {
  if (googlePromise) return googlePromise;
  const key = env.VITE_GOOGLE_MAPS_API_KEY;
  if (!key) return Promise.reject(new Error('구글 지도 키(VITE_GOOGLE_MAPS_API_KEY)가 없어요'));
  if (!googleConfigured) {
    setOptions({ key, v: 'weekly', language: 'ko', region: 'KR' });
    googleConfigured = true;
  }
  googlePromise = Promise.all([importLibrary('maps'), importLibrary('marker')])
    .then(([maps, marker]) => ({ maps, marker }))
    .catch((err) => {
      googlePromise = null;
      throw err;
    });
  return googlePromise;
}

export function googleMapId(): string {
  return env.VITE_GOOGLE_MAP_ID || 'DEMO_MAP_ID';
}

/* ───────── 주소/이름 → 좌표 ───────── */

export interface GeocodeResult extends LatLng {
  address: string;
}

export async function geocode(provider: MapProvider, queryText: string): Promise<GeocodeResult | null> {
  const q = queryText.trim();
  if (!q || !mapKeyConfigured(provider)) return null;
  try {
    if (provider === 'naver') {
      const nv = await loadNaverMaps();
      return await new Promise<GeocodeResult | null>((resolve) => {
        nv.maps.Service.geocode({ query: q }, (status, response) => {
          if (status !== nv.maps.Service.Status.OK) return resolve(null);
          const a = response.v2?.addresses?.[0];
          if (!a) return resolve(null);
          resolve({ lat: Number(a.y), lng: Number(a.x), address: a.roadAddress || a.jibunAddress });
        });
      });
    }
    await loadGoogleMaps();
    const { Geocoder } = await importLibrary('geocoding');
    const res = await new Geocoder().geocode({ address: q });
    const r = res.results[0];
    if (!r) return null;
    return { lat: r.geometry.location.lat(), lng: r.geometry.location.lng(), address: r.formatted_address };
  } catch (err) {
    console.warn('geocode failed', err);
    return null;
  }
}

/* ───────── 지도 앱/웹으로 열기 ───────── */

function hasCoords(item: Pick<Item, 'lat' | 'lng'>): item is { lat: number; lng: number } {
  return typeof item.lat === 'number' && typeof item.lng === 'number';
}

/** 저장된 링크가 있으면 그 링크, 없으면 이름으로 검색 */
export function placeUrl(provider: MapProvider, item: Pick<Item, 'title' | 'address' | 'lat' | 'lng' | 'mapUrl'>): string {
  if (item.mapUrl) return item.mapUrl;
  const q = [item.title, item.address].filter(Boolean).join(' ');
  if (provider === 'naver') return `https://map.naver.com/p/search/${encodeURIComponent(q || `${item.lat},${item.lng}`)}`;
  const query = q || (hasCoords(item) ? `${item.lat},${item.lng}` : '');
  return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(query)}`;
}

/** 링크 버튼에 붙일 이름 */
export function linkLabel(url: string, fallback: MapProvider): string {
  const p = detectProvider(url);
  if (p === 'naver') return PROVIDER_LABEL.naver;
  if (p === 'google') return PROVIDER_LABEL.google;
  return url ? '지도 링크' : PROVIDER_LABEL[fallback];
}

/** 길찾기 열기. 네이버는 네이버 지도 앱을 먼저 시도하고, 앱이 없으면 웹으로 엽니다. */
export function openDirections(provider: MapProvider, item: Pick<Item, 'title' | 'address' | 'lat' | 'lng' | 'mapUrl'>) {
  if (provider === 'google') {
    const dest = hasCoords(item) ? `${item.lat},${item.lng}` : [item.title, item.address].filter(Boolean).join(' ');
    window.open(`https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(dest)}`, '_blank', 'noopener');
    return;
  }
  const web = placeUrl('naver', item);
  if (!hasCoords(item)) {
    window.open(web, '_blank', 'noopener');
    return;
  }
  const appUrl = `nmap://route/public?dlat=${item.lat}&dlng=${item.lng}&dname=${encodeURIComponent(item.title)}&appname=${encodeURIComponent(location.hostname || 'travel-schedule')}`;
  const started = Date.now();
  const fallback = window.setTimeout(() => {
    if (document.visibilityState === 'visible' && Date.now() - started < 2500) window.open(web, '_blank', 'noopener');
  }, 1500);
  const cancel = () => {
    if (document.visibilityState === 'hidden') window.clearTimeout(fallback);
  };
  document.addEventListener('visibilitychange', cancel, { once: true });
  window.location.href = appUrl;
}

export function openUrl(url: string) {
  window.open(url, '_blank', 'noopener');
}
