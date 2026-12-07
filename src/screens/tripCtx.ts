import { editingByOther, isOnline } from '../lib/store';
import type { Activity, Item, Me, Member, Trip } from '../lib/types';

export interface TripCtx {
  me: Me;
  trip: Trip;
  items: Item[];
  activity: Activity[];
  days: string[];
  day: string;
  setDay: (day: string) => void;
  now: number;
}

export interface Entry {
  key: string;
  item: Item;
  kind: 'item' | 'checkout';
  time: string;
}

/** 하루의 일정 목록 (숙소 체크아웃은 체크아웃 날에 따로 표시) */
export function dayEntries(items: Item[], day: string): Entry[] {
  const list: Entry[] = items.filter((i) => i.day === day).map((i) => ({ key: i.id, item: i, kind: 'item', time: i.time }));
  items
    .filter((i) => i.category === 'stay' && i.checkoutDate === day && i.day !== day)
    .forEach((i) => list.push({ key: `${i.id}:out`, item: i, kind: 'checkout', time: i.checkoutTime }));
  return list.sort((a, b) => (a.time || '99:99').localeCompare(b.time || '99:99'));
}

export interface PartnerState {
  id: string;
  member: Member;
  online: boolean;
  editingItem: Item | null;
}

export function partnerState(ctx: Pick<TripCtx, 'trip' | 'items' | 'me' | 'now'>): PartnerState | null {
  const id = ctx.trip.memberIds.find((x) => x !== ctx.me.uid);
  if (!id) return null;
  const member = ctx.trip.members[id] ?? { name: '동행자', color: '#C8285E' };
  return {
    id,
    member,
    online: isOnline(ctx.trip.presence[id], ctx.now),
    editingItem: ctx.items.find((i) => editingByOther(i, ctx.me.uid, ctx.now) === id) ?? null,
  };
}

export function memberName(trip: Trip, uid: string): string {
  return trip.members[uid]?.name ?? '동행자';
}
