import { useEffect, useState } from 'react';
import { createDemoStore } from './demoStore';
import { createFirebaseStore, firebaseConfigured } from './firebaseStore';
import type { Store } from './store';
import type { Activity, AuthState, Item, Trip } from './types';

/** 앱 전체에서 하나만 쓰는 저장소 */
export const store: Store = firebaseConfigured() ? createFirebaseStore() : createDemoStore();

export function useAuth(): AuthState {
  const [state, setState] = useState<AuthState>({ status: 'loading' });
  useEffect(() => store.onAuth(setState), []);
  return state;
}

export function useTrips(uid: string): Trip[] | undefined {
  const [trips, setTrips] = useState<Trip[] | undefined>(undefined);
  useEffect(() => store.watchTrips(uid, setTrips), [uid]);
  return trips;
}

export interface TripData {
  /** undefined = 불러오는 중, null = 없음/권한 없음 */
  trip: Trip | null | undefined;
  items: Item[];
  activity: Activity[];
}

export function useTripData(tripId: string): TripData {
  const [trip, setTrip] = useState<Trip | null | undefined>(undefined);
  const [items, setItems] = useState<Item[]>([]);
  const [activity, setActivity] = useState<Activity[]>([]);
  useEffect(() => {
    setTrip(undefined);
    setItems([]);
    setActivity([]);
    const a = store.watchTrip(tripId, setTrip);
    const b = store.watchItems(tripId, setItems);
    const c = store.watchActivity(tripId, setActivity);
    return () => {
      a();
      b();
      c();
    };
  }, [tripId]);
  return { trip, items, activity };
}

/** 접속·편집 상태 표시를 위해 주기적으로 다시 그리기 */
export function useNow(intervalMs = 15000): number {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const id = window.setInterval(() => setNow(Date.now()), intervalMs);
    return () => window.clearInterval(id);
  }, [intervalMs]);
  return now;
}

/** 화면이 보이는 동안 주기적으로 실행 (접속 신호 등) */
export function useVisibleInterval(fn: () => void, intervalMs: number, deps: unknown[]) {
  useEffect(() => {
    fn();
    const id = window.setInterval(() => {
      if (document.visibilityState === 'visible') fn();
    }, intervalMs);
    const onVis = () => {
      if (document.visibilityState === 'visible') fn();
    };
    document.addEventListener('visibilitychange', onVis);
    return () => {
      window.clearInterval(id);
      document.removeEventListener('visibilitychange', onVis);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, deps);
}

export function isStandalone(): boolean {
  return (
    window.matchMedia?.('(display-mode: standalone)').matches ||
    (navigator as Navigator & { standalone?: boolean }).standalone === true
  );
}

export function isIOS(): boolean {
  return /iPhone|iPad|iPod/i.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
}
