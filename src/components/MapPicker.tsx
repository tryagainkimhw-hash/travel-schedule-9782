import { useState, type FormEvent } from 'react';
import type { LatLng } from '../lib/linkParse';
import { geocode, PROVIDER_LABEL } from '../lib/maps';
import type { MapProvider } from '../lib/types';
import { Icon } from './Icon';
import { MapView } from './MapView';

interface Props {
  provider: MapProvider;
  initial: LatLng | null;
  initialQuery: string;
  centerQuery: string;
  onDone: (ll: LatLng) => void;
  onCancel: () => void;
}

/** 지도를 눌러 위치를 지정하는 전체 화면 */
export function MapPicker({ provider, initial, initialQuery, centerQuery, onDone, onCancel }: Props) {
  const [picked, setPicked] = useState<LatLng | null>(initial);
  const [q, setQ] = useState(initialQuery);
  const [searching, setSearching] = useState(false);
  const [msg, setMsg] = useState('');

  async function search(e: FormEvent) {
    e.preventDefault();
    if (!q.trim()) return;
    setSearching(true);
    setMsg('');
    const r = await geocode(provider, q);
    setSearching(false);
    if (r) setPicked({ lat: r.lat, lng: r.lng });
    else setMsg(provider === 'naver' ? '주소로 찾지 못했어요. 도로명/지번 주소로 검색하거나 지도를 눌러 주세요.' : '찾지 못했어요. 지도를 직접 눌러 주세요.');
  }

  return (
    <div className="picker" role="dialog" aria-modal="true" aria-label="지도에서 위치 지정">
      <header className="topbar topbar--white">
        <button className="icon-btn" aria-label="닫기" onClick={onCancel}>
          <Icon name="close" size={22} />
        </button>
        <div className="topbar__title">
          <h1>위치 지정</h1>
          <div className="topbar__sub">{PROVIDER_LABEL[provider]} · 지도를 눌러 핀을 놓으세요</div>
        </div>
        <div className="topbar__right" />
      </header>
      <form className="picker__search" onSubmit={search}>
        <Icon name="search" size={18} className="muted" />
        <input
          className="picker__input"
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder={provider === 'naver' ? '주소로 찾기 (예: 제주 한림읍 협재리)' : '장소 이름이나 주소로 찾기'}
        />
        <button className="btn-chip" disabled={searching}>
          {searching ? '찾는 중' : '찾기'}
        </button>
      </form>
      {msg && <p className="error-text picker__msg">{msg}</p>}
      <MapView provider={provider} points={[]} picked={picked} onMapClick={setPicked} centerQuery={centerQuery} className="picker__map" />
      <div className="bottom-bar bottom-bar--fixed">
        <button className="btn btn--primary btn--block" disabled={!picked} onClick={() => picked && onDone(picked)}>
          이 위치로 정하기
        </button>
      </div>
    </div>
  );
}
