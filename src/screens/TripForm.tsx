import { useState, type FormEvent } from 'react';
import { TopBar } from '../components/ui';
import { detectRegion } from '../lib/categories';
import { addDays, diffDays, isValidDate, nightsLabel, today } from '../lib/dates';
import { store } from '../lib/hooks';
import { go } from '../lib/router';
import { toast } from '../lib/toast';
import type { MapProvider, Region, Trip } from '../lib/types';

interface Props {
  /** 있으면 수정 모드 */
  trip?: Trip;
}

export function TripForm({ trip }: Props) {
  const editing = !!trip;
  const [title, setTitle] = useState(trip?.title ?? '');
  const [destination, setDestination] = useState(trip?.destination ?? '');
  const [regionChoice, setRegionChoice] = useState<Region | null>(trip?.region ?? null);
  const [providerChoice, setProviderChoice] = useState<MapProvider | null>(trip?.mapProvider ?? null);
  const [start, setStart] = useState(trip?.startDate ?? addDays(today(), 7));
  const [end, setEnd] = useState(trip?.endDate ?? addDays(today(), 9));
  const [busy, setBusy] = useState(false);

  const autoRegion = detectRegion(destination);
  const region: Region = regionChoice ?? autoRegion ?? 'domestic';
  const regionIsAuto = regionChoice === null && autoRegion !== null;
  const provider: MapProvider = providerChoice ?? (region === 'domestic' ? 'naver' : 'google');
  const providerIsAuto = providerChoice === null;

  const datesValid = isValidDate(start) && isValidDate(end) && diffDays(start, end) >= 0 && diffDays(start, end) <= 59;
  const suggestedTitle = destination.trim() && datesValid ? `${destination.trim().split(/[,\s]/)[0]} ${nightsLabel(start, end)}` : '';
  const finalTitle = title.trim() || suggestedTitle;
  const canSubmit = !!finalTitle && !!destination.trim() && datesValid && !busy;

  async function submit(e: FormEvent) {
    e.preventDefault();
    if (!canSubmit) return;
    setBusy(true);
    const input = { title: finalTitle.slice(0, 40), destination: destination.trim().slice(0, 40), region, mapProvider: provider, startDate: start, endDate: end };
    try {
      if (trip) {
        await store.updateTrip(trip.id, input);
        store.logActivity(trip.id, '여행 정보 수정');
        toast('여행 정보를 바꿨어요');
        go(`/trip/${trip.id}/share`, true);
      } else {
        const id = await store.createTrip(input);
        go(`/trip/${id}`, true);
      }
    } catch (err) {
      console.error(err);
      toast('저장하지 못했어요');
      setBusy(false);
    }
  }

  function onStart(v: string) {
    setStart(v);
    if (isValidDate(v) && (!isValidDate(end) || end < v)) setEnd(v);
  }

  return (
    <div className="screen screen--white">
      <TopBar title={editing ? '여행 정보 수정' : '새 여행'} backIcon="close" />
      <form className="form" onSubmit={submit}>
        <div className="field">
          <label className="field-label" htmlFor="trip-dest">
            여행지
          </label>
          <input
            id="trip-dest"
            className="input"
            value={destination}
            placeholder="예: 제주, 도쿄, 다낭"
            maxLength={40}
            onChange={(e) => setDestination(e.target.value)}
          />
          {destination.trim() && (
            <div className="dest-chip">
              <span>{destination.trim()}</span>
              <span className={`badge ${region === 'overseas' ? 'badge--amber' : 'badge--teal'}`}>{region === 'overseas' ? '해외' : '국내'}</span>
            </div>
          )}
        </div>

        <fieldset className="field">
          <legend className="field-label">국내 / 해외 {regionIsAuto && <span className="badge badge--blue">자동</span>}</legend>
          <div className="seg">
            {(['domestic', 'overseas'] as Region[]).map((r) => (
              <button
                type="button"
                key={r}
                className={`seg__item ${region === r ? 'is-on' : ''}`}
                aria-pressed={region === r}
                onClick={() => {
                  setRegionChoice(r);
                  setProviderChoice(null);
                }}
              >
                {r === 'domestic' ? '국내' : '해외'}
              </button>
            ))}
          </div>
        </fieldset>

        <fieldset className="field">
          <legend className="field-label">지도 서비스</legend>
          <p className="hint" style={{ marginTop: 0 }}>
            국내는 네이버 지도, 해외는 구글 지도로 자동 선택돼요. 바꿀 수도 있어요.
          </p>
          <div className="grid-2">
            {(['naver', 'google'] as MapProvider[]).map((p) => (
              <label key={p} className={`radio-card ${provider === p ? 'is-on' : ''}`}>
                <span className="radio-card__top">
                  <b>{p === 'naver' ? '네이버 지도' : '구글 지도'}</b>
                  <input type="radio" name="provider" checked={provider === p} onChange={() => setProviderChoice(p)} />
                </span>
                <span className="radio-card__sub">
                  {p === 'naver' ? '국내 여행' : '해외 여행'}
                  {provider === p && providerIsAuto && <span className="badge badge--solid">자동</span>}
                </span>
              </label>
            ))}
          </div>
          <p className="hint">장소 링크, 지도 보기, 길찾기가 모두 {provider === 'naver' ? '네이버 지도' : '구글 지도'}로 연결돼요.</p>
        </fieldset>

        <div className="field">
          <div className="field-label row-between">
            <span>날짜</span>
            {datesValid && <span className="accent-text">{nightsLabel(start, end)}</span>}
          </div>
          <div className="grid-2">
            <label className="date-box">
              <span>출발</span>
              <input type="date" value={start} onChange={(e) => onStart(e.target.value)} required />
            </label>
            <label className="date-box">
              <span>도착</span>
              <input type="date" value={end} min={start} onChange={(e) => setEnd(e.target.value)} required />
            </label>
          </div>
          {!datesValid && <p className="error-text">날짜를 확인해 주세요 (최대 60일)</p>}
        </div>

        <div className="field">
          <label className="field-label" htmlFor="trip-title">
            여행 이름
          </label>
          <input
            id="trip-title"
            className="input"
            value={title}
            placeholder={suggestedTitle || '예: 제주 3박 4일'}
            maxLength={40}
            onChange={(e) => setTitle(e.target.value)}
          />
        </div>

        {!editing && <p className="hint">동행자는 여행을 만든 뒤 ‘함께 편집’에서 초대 코드로 1명까지 초대할 수 있어요.</p>}

        <div className="bottom-bar">
          <button className="btn btn--primary btn--block" disabled={!canSubmit}>
            {editing ? '저장' : '여행 만들기'}
          </button>
        </div>
      </form>
    </div>
  );
}
