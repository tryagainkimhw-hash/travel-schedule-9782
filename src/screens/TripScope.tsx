import { useState } from 'react';
import { Loading } from '../components/ui';
import { today, tripDays } from '../lib/dates';
import { store, useNow, useTripData, useVisibleInterval } from '../lib/hooks';
import { go } from '../lib/router';
import type { Me } from '../lib/types';
import { ItemEditor } from './ItemEditor';
import { MapScreen } from './MapScreen';
import { Share } from './Share';
import { Timeline } from './Timeline';
import { TripForm } from './TripForm';
import type { TripCtx } from './tripCtx';

export function TripScope({ me, tripId, sub }: { me: Me; tripId: string; sub: string[] }) {
  const { trip, items, activity } = useTripData(tripId);
  const now = useNow(15000);
  const [day, setDayState] = useState<string>(() => sessionStorage.getItem(`day:${tripId}`) ?? '');

  useVisibleInterval(() => void store.heartbeat(tripId), 30000, [tripId]);

  if (trip === undefined) return <Loading />;
  if (trip === null || !trip.memberIds.includes(me.uid)) {
    return (
      <div className="screen center-fill">
        <b>여행을 찾을 수 없어요</b>
        <span className="muted">삭제되었거나 함께 편집 멤버에서 빠졌을 수 있어요.</span>
        <button className="btn btn--soft" onClick={() => go('/', true)}>
          홈으로
        </button>
      </div>
    );
  }

  const days = tripDays(trip.startDate, trip.endDate);
  const t = today();
  const selected = days.includes(day) ? day : days.includes(t) ? t : (days[0] ?? trip.startDate);
  const ctx: TripCtx = {
    me,
    trip,
    items,
    activity,
    days,
    day: selected,
    setDay: (d) => {
      setDayState(d);
      sessionStorage.setItem(`day:${tripId}`, d);
    },
    now,
  };

  switch (sub[0]) {
    case 'map':
      return <MapScreen {...ctx} />;
    case 'item':
      return <ItemEditor key={sub[1] ?? 'new'} {...ctx} itemId={sub[1] === 'new' || !sub[1] ? null : sub[1]} />;
    case 'share':
      return <Share {...ctx} />;
    case 'edit':
      return <TripForm trip={trip} />;
    default:
      return <Timeline {...ctx} />;
  }
}
