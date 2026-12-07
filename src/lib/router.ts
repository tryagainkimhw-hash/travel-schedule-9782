import { useEffect, useState } from 'react';

/** 아주 작은 해시 라우터: #/trip/abc/item/new?day=2026-12-20 */

function parse(hash: string): string[] {
  const path = hash.replace(/^#\/?/, '').split('?')[0];
  return path ? path.split('/').filter(Boolean).map(decodeURIComponent) : [];
}

export function useRoute(): string[] {
  const [hash, setHash] = useState(() => window.location.hash);
  useEffect(() => {
    const on = () => setHash(window.location.hash);
    window.addEventListener('hashchange', on);
    return () => window.removeEventListener('hashchange', on);
  }, []);
  return parse(hash);
}

export function routeQuery(): URLSearchParams {
  return new URLSearchParams(window.location.hash.split('?')[1] ?? '');
}

export function go(path: string, replace = false) {
  const hash = '#' + (path.startsWith('/') ? path : '/' + path);
  if (replace) {
    window.history.replaceState(null, '', hash);
    window.dispatchEvent(new HashChangeEvent('hashchange'));
  } else {
    window.location.hash = hash;
  }
}

/** 뒤로 가기. 앱 안에서 돌아갈 곳이 없으면(설치 앱 첫 화면 등) fallback 으로 이동 */
export function back(fallback = '/') {
  const before = window.location.hash;
  window.history.back();
  window.setTimeout(() => {
    if (window.location.hash === before) go(fallback, true);
  }, 350);
}
