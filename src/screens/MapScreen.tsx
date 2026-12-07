import { useMemo, useState } from 'react';
import { CATEGORY_ICON, Icon } from '../components/Icon';
import { MapView, type MapPoint } from '../components/MapView';
import { CATEGORIES } from '../lib/categories';
import { openDirections, openUrl, placeUrl, PROVIDER_LABEL } from '../lib/maps';
import { go } from '../lib/router';
import { editingByOther } from '../lib/store';
import { dayEntries, memberName, type TripCtx } from './tripCtx';

export function MapScreen(ctx: TripCtx) {
  const { trip, items, me, days, day, setDay, now } = ctx;
  const entries = dayEntries(items, day).filter((e) => e.kind === 'item');
  const located = entries.filter((e) => e.item.lat !== null && e.item.lng !== null);
  const number = new Map(located.map((e, i) => [e.item.id, i + 1]));
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const selected = located.find((e) => e.item.id === selectedId)?.item ?? located[0]?.item ?? null;

  const points: MapPoint[] = useMemo(
    () =>
      located.map((e, i) => {
        const editor = editingByOther(e.item, me.uid, now);
        return {
          id: e.item.id,
          lat: e.item.lat as number,
          lng: e.item.lng as number,
          label: String(i + 1),
          color: CATEGORIES[e.item.category].pin,
          ring: editor ? (trip.members[editor]?.color ?? '#C8285E') : null,
        };
      }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [JSON.stringify(located.map((e) => [e.item.id, e.item.lat, e.item.lng, e.item.category, e.item.editingBy])), now],
  );

  const dayIndex = days.indexOf(day);

  return (
    <div className="screen map-screen">
      <MapView
        provider={trip.mapProvider}
        points={points}
        selectedId={selected?.id ?? null}
        onSelect={setSelectedId}
        showPath
        centerQuery={trip.destination}
        className="map-screen__map"
      />

      <div className="map-top">
        <div className="map-top__row">
          <button className="float-btn" aria-label="뒤로" onClick={() => go(`/trip/${trip.id}`)}>
            <Icon name="back" size={22} />
          </button>
          <div className="float-title">
            {trip.title}
            <span className="float-title__provider">{PROVIDER_LABEL[trip.mapProvider]}</span>
          </div>
        </div>
        <div className="map-top__days">
          {days.map((d, i) => (
            <button
              key={d}
              className={`day-chip ${d === day ? 'is-on' : ''}`}
              onClick={() => {
                setDay(d);
                setSelectedId(null);
              }}
            >
              Day {i + 1}
            </button>
          ))}
        </div>
      </div>

      <section className="sheet" aria-label={`Day ${dayIndex + 1} 장소 목록`}>
        <div className="sheet__handle" />
        <div className="sheet__head">
          <h1>
            Day {dayIndex + 1} 동선 <span>{located.length}곳</span>
          </h1>
          <a className="btn-chip" href={`#/trip/${trip.id}`}>
            <Icon name="list" size={15} />
            일정으로 보기
          </a>
        </div>

        {selected ? (
          <div className="sel-card">
            <div className="sel-card__head">
              <span className="num-badge" style={{ background: CATEGORIES[selected.category].pin }}>
                {number.get(selected.id)}
              </span>
              <div>
                <div className="sel-card__title">{selected.title}</div>
                <div className="sel-card__sub">
                  {[selected.time, CATEGORIES[selected.category].label, selected.address].filter(Boolean).join(' · ')}
                </div>
              </div>
            </div>
            <div className="grid-2">
              <button className="btn btn--primary" onClick={() => openDirections(trip.mapProvider, selected)}>
                <Icon name="nav" size={16} stroke={2.2} />
                길찾기
              </button>
              <button className={`btn btn--${trip.mapProvider}`} onClick={() => openUrl(placeUrl(trip.mapProvider, selected))}>
                <Icon name="external" size={16} stroke={2.2} />
                {PROVIDER_LABEL[trip.mapProvider]} 앱
              </button>
            </div>
          </div>
        ) : (
          <p className="hint" style={{ margin: '12px 0' }}>
            위치가 있는 일정이 없어요. 일정에 지도 링크를 붙여넣거나 지도에서 위치를 지정하세요.
          </p>
        )}

        <ol className="sheet__list">
          {entries.map((e) => {
            const n = number.get(e.item.id);
            const editor = editingByOther(e.item, me.uid, now);
            const cat = CATEGORIES[e.item.category];
            return (
              <li key={e.key}>
                <button
                  className={`sheet-row ${selected?.id === e.item.id ? 'is-on' : ''}`}
                  onClick={() => (n ? setSelectedId(e.item.id) : go(`/trip/${trip.id}/item/${e.item.id}`))}
                >
                  <span className="num-badge num-badge--sm" style={{ background: n ? cat.pin : '#D0D5DD' }}>
                    {n ?? <Icon name={CATEGORY_ICON[e.item.category]} size={12} />}
                  </span>
                  <span className="sheet-row__time">{e.item.time || '–'}</span>
                  <span className="sheet-row__title">{e.item.title}</span>
                  {editor ? (
                    <span className="editing-pill">{memberName(trip, editor)} 편집 중</span>
                  ) : !n ? (
                    <span className="muted small">위치 지정</span>
                  ) : null}
                </button>
              </li>
            );
          })}
        </ol>
      </section>
    </div>
  );
}
