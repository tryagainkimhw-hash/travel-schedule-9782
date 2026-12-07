import type { Activity, AuthState, Item, ItemInput, Trip, TripInput } from './types';

export type Unsub = () => void;

export class JoinError extends Error {
  constructor(public reason: 'notfound' | 'full' | 'offline' | 'demo') {
    super(reason);
  }
}

/** 데이터 저장소. Firebase(실사용)와 데모(이 기기에만 저장) 두 가지 구현이 있습니다. */
export interface Store {
  readonly kind: 'firebase' | 'demo';
  onAuth(cb: (state: AuthState) => void): Unsub;
  signIn(name: string): Promise<void>;
  rename(name: string): Promise<void>;

  watchTrips(uid: string, cb: (trips: Trip[]) => void): Unsub;
  watchTrip(tripId: string, cb: (trip: Trip | null) => void): Unsub;
  watchItems(tripId: string, cb: (items: Item[]) => void): Unsub;
  watchActivity(tripId: string, cb: (list: Activity[]) => void): Unsub;

  createTrip(input: TripInput): Promise<string>;
  updateTrip(tripId: string, patch: Partial<TripInput>): Promise<void>;
  joinTrip(code: string): Promise<string>;
  removeMember(trip: Trip, uid: string): Promise<void>;
  leaveTrip(trip: Trip): Promise<void>;
  deleteTrip(trip: Trip, items: Item[]): Promise<void>;

  saveItem(tripId: string, itemId: string | null, input: ItemInput): Promise<string>;
  deleteItem(tripId: string, itemId: string): Promise<void>;
  setEditing(tripId: string, itemId: string, editing: boolean): Promise<void>;

  heartbeat(tripId: string): Promise<void>;
  logActivity(tripId: string, text: string): Promise<void>;
}

const CODE_CHARS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

export function makeInviteCode(): string {
  const bytes = new Uint8Array(6);
  crypto.getRandomValues(bytes);
  return Array.from(bytes, (b) => CODE_CHARS[b % CODE_CHARS.length]).join('');
}

export function normalizeCode(code: string): string {
  return code.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 6);
}

/** 지금 접속 중으로 볼지 (마지막 신호 70초 이내) */
export function isOnline(lastSeen: number | undefined, now = Date.now()): boolean {
  return !!lastSeen && now - lastSeen < 70_000;
}

/** 다른 사람이 지금 편집 중인지 (신호 60초 이내) */
export function editingByOther(item: Item, myUid: string, now = Date.now()): string | null {
  if (!item.editingBy || item.editingBy === myUid) return null;
  return now - item.editingAt < 60_000 ? item.editingBy : null;
}

export function sortItems(items: Item[]): Item[] {
  return [...items].sort((a, b) => (a.day + (a.time || '99:99')).localeCompare(b.day + (b.time || '99:99')));
}

export function sortTrips(trips: Trip[]): Trip[] {
  return [...trips].sort((a, b) => a.startDate.localeCompare(b.startDate));
}
