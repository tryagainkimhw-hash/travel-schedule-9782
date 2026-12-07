import { useEffect, useRef, useState } from 'react';
import type { LatLng } from '../lib/linkParse';
import { geocode, googleMapId, loadGoogleMaps, loadNaverMaps, mapKeyConfigured, PROVIDER_LABEL } from '../lib/maps';
import type { MapProvider } from '../lib/types';

export interface MapPoint {
  id: string;
  lat: number;
  lng: number;
  label: string;
  color: string;
  /** 상대방이 편집 중일 때 테두리 색 */
  ring?: string | null;
}

interface Props {
  provider: MapProvider;
  points: MapPoint[];
  selectedId?: string | null;
  onSelect?: (id: string) => void;
  onMapClick?: (ll: LatLng) => void;
  showPath?: boolean;
  /** 위치 지정용 핀 */
  picked?: LatLng | null;
  /** 점이 없을 때 가운데로 잡을 지역 이름 (예: 여행지) */
  centerQuery?: string;
  className?: string;
}

const FALLBACK_CENTER: Record<MapProvider, LatLng> = {
  naver: { lat: 37.5666, lng: 126.9784 },
  google: { lat: 35.6812, lng: 139.7671 },
};

function escapeHtml(s: string): string {
  return s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c] as string);
}

function pinStyle(p: MapPoint, selected: boolean): { size: number; css: string } {
  const size = selected ? 40 : 30;
  const ring = p.ring ? `box-shadow:0 0 0 3px ${p.ring},0 2px 6px rgba(16,24,40,.3);` : '';
  return {
    size,
    css: `background:${p.color};width:${size}px;height:${size}px;font-size:${selected ? 15 : 13}px;${ring}`,
  };
}

function pointsKey(points: MapPoint[], picked?: LatLng | null): string {
  return points.map((p) => `${p.id}:${p.lat.toFixed(5)},${p.lng.toFixed(5)}`).join('|') + (picked ? `|picked` : '');
}

export function MapView(props: Props) {
  if (!mapKeyConfigured(props.provider)) {
    return (
      <div className={`map-fallback ${props.className ?? ''}`}>
        <strong>{PROVIDER_LABEL[props.provider]} 키가 설정되지 않았어요</strong>
        <span>설치 가이드의 ‘지도 키 넣기’를 따라 .env에 키를 넣으면 지도가 보여요.</span>
      </div>
    );
  }
  return props.provider === 'naver' ? <NaverMapView {...props} /> : <GoogleMapView {...props} />;
}

function MapError({ message, className }: { message: string; className?: string }) {
  return (
    <div className={`map-fallback ${className ?? ''}`}>
      <strong>지도를 불러오지 못했어요</strong>
      <span>{message}</span>
    </div>
  );
}

function useLatest<T>(value: T) {
  const ref = useRef(value);
  ref.current = value;
  return ref;
}

/* ───────── 네이버 ───────── */

function NaverMapView({ points, selectedId, onSelect, onMapClick, showPath, picked, centerQuery, className }: Props) {
  const el = useRef<HTMLDivElement>(null);
  const mapRef = useRef<naver.maps.Map | null>(null);
  const overlays = useRef<{ markers: naver.maps.Marker[]; line: naver.maps.Polyline | null; picked: naver.maps.Marker | null }>({
    markers: [],
    line: null,
    picked: null,
  });
  const fitKey = useRef('');
  const [ready, setReady] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const onSelectRef = useLatest(onSelect);
  const onClickRef = useLatest(onMapClick);
  const initial = useLatest({ points, picked, centerQuery });

  useEffect(() => {
    let cancelled = false;
    loadNaverMaps()
      .then((nv) => {
        if (cancelled || !el.current) return;
        const first = initial.current.picked ?? initial.current.points[0] ?? FALLBACK_CENTER.naver;
        const map = new nv.maps.Map(el.current, {
          center: new nv.maps.LatLng(first.lat, first.lng),
          zoom: 13,
          zoomControl: false,
          mapDataControl: false,
          scaleControl: false,
        });
        nv.maps.Event.addListener(map, 'click', (e: { coord: { lat?: () => number; lng?: () => number; x: number; y: number } }) => {
          const c = e.coord;
          const lat = typeof c.lat === 'function' ? c.lat() : c.y;
          const lng = typeof c.lng === 'function' ? c.lng() : c.x;
          onClickRef.current?.({ lat, lng });
        });
        mapRef.current = map;
        setReady(true);
        const { points: pts, picked: pk, centerQuery: cq } = initial.current;
        if (!pts.length && !pk && cq) {
          geocode('naver', cq).then((g) => g && map.setCenter(new nv.maps.LatLng(g.lat, g.lng)));
        }
      })
      .catch((err: Error) => !cancelled && setError(err.message));
    return () => {
      cancelled = true;
      mapRef.current?.destroy();
      mapRef.current = null;
    };
  }, [initial, onClickRef]);

  useEffect(() => {
    const map = mapRef.current;
    const nv = window.naver;
    if (!ready || !map || !nv) return;
    const o = overlays.current;
    o.markers.forEach((m) => m.setMap(null));
    o.line?.setMap(null);
    o.picked?.setMap(null);
    o.markers = points.map((p) => {
      const selected = p.id === selectedId;
      const { size, css } = pinStyle(p, selected);
      const marker = new nv.maps.Marker({
        map,
        position: new nv.maps.LatLng(p.lat, p.lng),
        zIndex: selected ? 100 : 10,
        icon: {
          content: `<div class="map-pin" style="${css}">${escapeHtml(p.label)}</div>`,
          anchor: new nv.maps.Point(size / 2, size / 2),
        },
      });
      nv.maps.Event.addListener(marker, 'click', () => onSelectRef.current?.(p.id));
      return marker;
    });
    o.line =
      showPath && points.length > 1
        ? new nv.maps.Polyline({
            map,
            path: points.map((p) => new nv.maps.LatLng(p.lat, p.lng)),
            strokeColor: '#2350E6',
            strokeWeight: 3,
            strokeOpacity: 0.85,
            strokeStyle: 'shortdash',
          })
        : null;
    o.picked = picked
      ? new nv.maps.Marker({
          map,
          position: new nv.maps.LatLng(picked.lat, picked.lng),
          zIndex: 200,
          icon: { content: '<div class="map-pick"></div>', anchor: new nv.maps.Point(14, 28) },
        })
      : null;

    const key = pointsKey(points, picked);
    if (key !== fitKey.current) {
      fitKey.current = key;
      const all = [...points, ...(picked ? [picked] : [])];
      if (all.length === 1) {
        map.setCenter(new nv.maps.LatLng(all[0].lat, all[0].lng));
        if (!picked) map.setZoom(15);
      } else if (all.length > 1 && !picked) {
        const bounds = new nv.maps.LatLngBounds(new nv.maps.LatLng(all[0].lat, all[0].lng), new nv.maps.LatLng(all[0].lat, all[0].lng));
        all.forEach((p) => bounds.extend(new nv.maps.LatLng(p.lat, p.lng)));
        map.fitBounds(bounds, { top: 140, right: 50, bottom: 60, left: 50 });
      }
    }
  }, [ready, points, selectedId, showPath, picked, onSelectRef]);

  useEffect(() => {
    const map = mapRef.current;
    const nv = window.naver;
    const p = points.find((x) => x.id === selectedId);
    if (ready && map && nv && p) map.panTo(new nv.maps.LatLng(p.lat, p.lng));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedId, ready]);

  if (error) return <MapError message={error} className={className} />;
  return <div ref={el} className={`map-canvas ${className ?? ''}`} />;
}

/* ───────── 구글 ───────── */

function GoogleMapView({ points, selectedId, onSelect, onMapClick, showPath, picked, centerQuery, className }: Props) {
  const el = useRef<HTMLDivElement>(null);
  const mapRef = useRef<google.maps.Map | null>(null);
  const overlays = useRef<{
    markers: google.maps.marker.AdvancedMarkerElement[];
    line: google.maps.Polyline | null;
    picked: google.maps.marker.AdvancedMarkerElement | null;
  }>({ markers: [], line: null, picked: null });
  const fitKey = useRef('');
  const [ready, setReady] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const onSelectRef = useLatest(onSelect);
  const onClickRef = useLatest(onMapClick);
  const initial = useLatest({ points, picked, centerQuery });

  useEffect(() => {
    let cancelled = false;
    loadGoogleMaps()
      .then(({ maps }) => {
        if (cancelled || !el.current) return;
        const first = initial.current.picked ?? initial.current.points[0] ?? FALLBACK_CENTER.google;
        const map = new maps.Map(el.current, {
          center: first,
          zoom: 13,
          mapId: googleMapId(),
          disableDefaultUI: true,
          clickableIcons: false,
          gestureHandling: 'greedy',
        });
        map.addListener('click', (e: google.maps.MapMouseEvent) => {
          if (e.latLng) onClickRef.current?.({ lat: e.latLng.lat(), lng: e.latLng.lng() });
        });
        mapRef.current = map;
        setReady(true);
        const { points: pts, picked: pk, centerQuery: cq } = initial.current;
        if (!pts.length && !pk && cq) {
          geocode('google', cq).then((g) => g && map.setCenter({ lat: g.lat, lng: g.lng }));
        }
      })
      .catch((err: Error) => !cancelled && setError(err.message || '구글 지도 키와 허용 도메인을 확인하세요'));
    return () => {
      cancelled = true;
      mapRef.current = null;
    };
  }, [initial, onClickRef]);

  useEffect(() => {
    const map = mapRef.current;
    if (!ready || !map) return;
    const o = overlays.current;
    o.markers.forEach((m) => (m.map = null));
    o.line?.setMap(null);
    if (o.picked) o.picked.map = null;

    o.markers = points.map((p) => {
      const selected = p.id === selectedId;
      const content = document.createElement('div');
      content.className = 'map-pin map-pin--google';
      content.style.cssText = pinStyle(p, selected).css;
      content.textContent = p.label;
      const marker = new google.maps.marker.AdvancedMarkerElement({
        map,
        position: { lat: p.lat, lng: p.lng },
        content,
        zIndex: selected ? 100 : 10,
        gmpClickable: true,
      });
      marker.addListener('click', () => onSelectRef.current?.(p.id));
      return marker;
    });
    o.line =
      showPath && points.length > 1
        ? new google.maps.Polyline({
            map,
            path: points.map((p) => ({ lat: p.lat, lng: p.lng })),
            strokeOpacity: 0,
            icons: [{ icon: { path: 'M 0,-1 0,1', strokeOpacity: 0.9, strokeColor: '#2350E6', scale: 3 }, offset: '0', repeat: '12px' }],
          })
        : null;
    if (picked) {
      const content = document.createElement('div');
      content.className = 'map-pick';
      o.picked = new google.maps.marker.AdvancedMarkerElement({ map, position: picked, content, zIndex: 200 });
    } else {
      o.picked = null;
    }

    const key = pointsKey(points, picked);
    if (key !== fitKey.current) {
      fitKey.current = key;
      const all = [...points, ...(picked ? [picked] : [])];
      if (all.length === 1) {
        map.setCenter(all[0]);
        if (!picked) map.setZoom(15);
      } else if (all.length > 1 && !picked) {
        const bounds = new google.maps.LatLngBounds();
        all.forEach((p) => bounds.extend(p));
        map.fitBounds(bounds, { top: 140, right: 50, bottom: 60, left: 50 });
      }
    }
  }, [ready, points, selectedId, showPath, picked, onSelectRef]);

  useEffect(() => {
    const map = mapRef.current;
    const p = points.find((x) => x.id === selectedId);
    if (ready && map && p) map.panTo({ lat: p.lat, lng: p.lng });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedId, ready]);

  if (error) return <MapError message={error} className={className} />;
  return <div ref={el} className={`map-canvas ${className ?? ''}`} />;
}
