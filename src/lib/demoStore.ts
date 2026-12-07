/**
 * 데모 모드 저장소: Firebase 설정 없이 화면을 써볼 수 있도록 이 기기(localStorage)에만 저장합니다.
 * 상대방(지수)은 예시 데이터이며 실제로 동기화되지 않습니다.
 */
import { addDays, today } from './dates';
import { JoinError, makeInviteCode, sortItems, sortTrips, type Store, type Unsub } from './store';
import { MEMBER_COLORS, type Activity, type AuthState, type Item, type ItemInput, type Trip, type TripInput } from './types';

interface DemoData {
  me: { uid: string; name: string } | null;
  trips: Trip[];
  items: Record<string, Item[]>;
  activity: Record<string, Activity[]>;
}

const KEY = 'travel-schedule-demo-v1';
const PARTNER = 'demo-partner';

function uid(): string {
  return Math.random().toString(36).slice(2, 10) + Date.now().toString(36);
}

function blankItem(partial: Partial<Item> & Pick<Item, 'day' | 'time' | 'title' | 'category'>): Item {
  return {
    id: uid(),
    endTime: '',
    address: '',
    lat: null,
    lng: null,
    mapUrl: '',
    links: [],
    memo: '',
    checkoutDate: '',
    checkoutTime: '',
    updatedBy: PARTNER,
    updatedAt: Date.now(),
    editingBy: null,
    editingAt: 0,
    ...partial,
  };
}

function seed(meUid: string, meName: string): Omit<DemoData, 'me'> {
  const now = Date.now();
  const jejuStart = addDays(today(), 13);
  const tokyoStart = addDays(today(), 66);
  const jeju: Trip = {
    id: 'demo-jeju',
    title: '제주 3박 4일',
    destination: '제주',
    region: 'domestic',
    mapProvider: 'naver',
    startDate: jejuStart,
    endDate: addDays(jejuStart, 3),
    ownerId: meUid,
    memberIds: [meUid, PARTNER],
    members: { [meUid]: { name: meName, color: MEMBER_COLORS[0] }, [PARTNER]: { name: '지수', color: MEMBER_COLORS[1] } },
    inviteCode: 'JEJU24',
    presence: { [meUid]: now, [PARTNER]: now },
    updatedAt: now,
  };
  const tokyo: Trip = {
    ...jeju,
    id: 'demo-tokyo',
    title: '도쿄 3박 4일',
    destination: '도쿄, 일본',
    region: 'overseas',
    mapProvider: 'google',
    startDate: tokyoStart,
    endDate: addDays(tokyoStart, 3),
    inviteCode: 'TOKYO7',
  };
  const d1 = jeju.startDate;
  const t1 = tokyo.startDate;
  return {
    trips: [jeju, tokyo],
    items: {
      [jeju.id]: [
        blankItem({ day: d1, time: '09:10', title: '김포공항 → 제주공항', category: 'move', memo: '10:20 도착', lat: 33.5104, lng: 126.4914 }),
        blankItem({ day: d1, time: '12:30', title: '점심 – 고기국수', category: 'food', address: '제주 제주시 연동', lat: 33.4887, lng: 126.4893, mapUrl: 'https://naver.me/demo1' }),
        blankItem({ day: d1, time: '14:00', title: '협재해수욕장', category: 'spot', address: '제주 제주시 한림읍 협재리', lat: 33.3940, lng: 126.2397, mapUrl: 'https://naver.me/demo2' }),
        blankItem({ day: d1, time: '16:30', title: '애월 카페거리', category: 'spot', address: '제주 제주시 애월읍', lat: 33.4636, lng: 126.3106, mapUrl: 'https://naver.me/demo3', editingBy: PARTNER, editingAt: now + 3_600_000 }),
        blankItem({ day: d1, time: '18:30', title: '저녁 – 흑돼지구이', category: 'food', address: '제주 제주시 애월읍', lat: 33.4580, lng: 126.3300, mapUrl: 'https://naver.me/demo4', links: [{ label: '예약 링크', url: 'https://example.com' }], memo: '예약 완료' }),
        blankItem({ day: d1, time: '20:00', title: '애월 오션뷰 스테이', category: 'stay', address: '제주 제주시 애월읍', lat: 33.4700, lng: 126.3200, mapUrl: 'https://naver.me/demo5', checkoutDate: addDays(d1, 1), checkoutTime: '11:00', links: [{ label: '예약 확인', url: 'https://example.com' }] }),
      ],
      [tokyo.id]: [
        blankItem({ day: t1, time: '08:30', title: '김포공항 → 하네다공항', category: 'move', memo: '10:50 도착', lat: 35.5494, lng: 139.7798 }),
        blankItem({ day: t1, time: '12:30', title: '점심 – 라멘', category: 'food', address: '신주쿠', lat: 35.6938, lng: 139.7034, mapUrl: 'https://maps.app.goo.gl/demo1' }),
        blankItem({ day: t1, time: '14:00', title: '메이지 신궁', category: 'spot', address: '시부야구', lat: 35.6764, lng: 139.6993, mapUrl: 'https://maps.app.goo.gl/demo2' }),
        blankItem({ day: t1, time: '16:30', title: '시부야 스크램블 교차로', category: 'spot', address: '시부야', lat: 35.6595, lng: 139.7005 }),
        blankItem({ day: t1, time: '20:00', title: '신주쿠 호텔', category: 'stay', address: '일본 도쿄도 신주쿠구', lat: 35.6900, lng: 139.7000, checkoutDate: addDays(t1, 3), checkoutTime: '11:00' }),
      ],
    },
    activity: {
      [jeju.id]: [
        { id: uid(), uid: PARTNER, name: '지수', text: '‘애월 카페거리’ 메모 수정', at: now - 30_000 },
        { id: uid(), uid: PARTNER, name: '지수', text: '‘저녁 – 흑돼지구이’ 추가', at: now - 300_000 },
        { id: uid(), uid: meUid, name: meName, text: '‘애월 오션뷰 스테이’ 수정', at: now - 720_000 },
      ],
      [tokyo.id]: [],
    },
  };
}

export function createDemoStore(): Store {
  let data: DemoData = load();
  const subs = new Set<() => void>();
  const authSubs = new Set<(s: AuthState) => void>();

  function load(): DemoData {
    try {
      const raw = localStorage.getItem(KEY);
      if (raw) return JSON.parse(raw) as DemoData;
    } catch {
      /* ignore */
    }
    return { me: null, trips: [], items: {}, activity: {} };
  }

  function commit() {
    try {
      localStorage.setItem(KEY, JSON.stringify(data));
    } catch {
      /* ignore */
    }
    subs.forEach((s) => s());
  }

  function watch(fn: () => void): Unsub {
    const run = () => fn();
    subs.add(run);
    queueMicrotask(run);
    return () => subs.delete(run);
  }

  function auth(): AuthState {
    return data.me ? { status: 'ready', uid: data.me.uid, name: data.me.name } : { status: 'signedOut' };
  }

  function me() {
    if (!data.me) throw new Error('signed out');
    return data.me;
  }

  function log(tripId: string, text: string) {
    const m = me();
    const list = data.activity[tripId] ?? [];
    data.activity[tripId] = [{ id: uid(), uid: m.uid, name: m.name, text, at: Date.now() }, ...list].slice(0, 20);
  }

  // 데모 상대방이 늘 접속 중으로 보이도록
  setInterval(() => {
    let changed = false;
    for (const t of data.trips) {
      if (t.memberIds.includes(PARTNER)) {
        t.presence[PARTNER] = Date.now();
        changed = true;
      }
    }
    if (changed) commit();
  }, 30_000);

  return {
    kind: 'demo',

    onAuth(cb) {
      authSubs.add(cb);
      cb(auth());
      return () => authSubs.delete(cb);
    },

    async signIn(name) {
      const meUid = 'demo-me';
      data = { me: { uid: meUid, name }, ...seed(meUid, name) };
      commit();
      authSubs.forEach((cb) => cb(auth()));
    },

    async rename(name) {
      const m = me();
      m.name = name;
      data.trips.forEach((t) => {
        if (t.members[m.uid]) t.members[m.uid].name = name;
      });
      commit();
      authSubs.forEach((cb) => cb(auth()));
    },

    watchTrips(userId, cb) {
      return watch(() => cb(sortTrips(data.trips.filter((t) => t.memberIds.includes(userId)).map((t) => ({ ...t })))));
    },

    watchTrip(tripId, cb) {
      return watch(() => {
        const t = data.trips.find((x) => x.id === tripId);
        cb(t ? { ...t, presence: { ...t.presence } } : null);
      });
    },

    watchItems(tripId, cb) {
      return watch(() => cb(sortItems((data.items[tripId] ?? []).map((i) => ({ ...i })))));
    },

    watchActivity(tripId, cb) {
      return watch(() => cb([...(data.activity[tripId] ?? [])]));
    },

    async createTrip(input: TripInput) {
      const m = me();
      const trip: Trip = {
        ...input,
        id: uid(),
        ownerId: m.uid,
        memberIds: [m.uid],
        members: { [m.uid]: { name: m.name, color: MEMBER_COLORS[0] } },
        inviteCode: makeInviteCode(),
        presence: { [m.uid]: Date.now() },
        updatedAt: Date.now(),
      };
      data.trips.push(trip);
      data.items[trip.id] = [];
      data.activity[trip.id] = [];
      commit();
      return trip.id;
    },

    async updateTrip(tripId, patch) {
      const t = data.trips.find((x) => x.id === tripId);
      if (!t) return;
      Object.assign(t, patch, { updatedAt: Date.now() });
      commit();
    },

    async joinTrip() {
      throw new JoinError('demo');
    },

    async removeMember(trip, memberId) {
      const t = data.trips.find((x) => x.id === trip.id);
      if (!t) return;
      t.memberIds = t.memberIds.filter((x) => x !== memberId);
      delete t.members[memberId];
      delete t.presence[memberId];
      commit();
    },

    async leaveTrip(trip) {
      const m = me();
      data.trips = data.trips.filter((x) => x.id !== trip.id || x.ownerId === m.uid);
      commit();
    },

    async deleteTrip(trip) {
      data.trips = data.trips.filter((x) => x.id !== trip.id);
      delete data.items[trip.id];
      delete data.activity[trip.id];
      commit();
    },

    async saveItem(tripId, itemId, input: ItemInput) {
      const m = me();
      const list = data.items[tripId] ?? (data.items[tripId] = []);
      if (itemId) {
        const idx = list.findIndex((i) => i.id === itemId);
        if (idx >= 0) list[idx] = { ...list[idx], ...input, updatedBy: m.uid, updatedAt: Date.now(), editingBy: null };
        commit();
        return itemId;
      }
      const item: Item = { ...input, id: uid(), updatedBy: m.uid, updatedAt: Date.now(), editingBy: null, editingAt: 0 };
      list.push(item);
      commit();
      return item.id;
    },

    async deleteItem(tripId, itemId) {
      data.items[tripId] = (data.items[tripId] ?? []).filter((i) => i.id !== itemId);
      commit();
    },

    async setEditing(tripId, itemId, editing) {
      const m = data.me;
      const it = (data.items[tripId] ?? []).find((i) => i.id === itemId);
      if (!it || !m) return;
      if (it.editingBy && it.editingBy !== m.uid) return; // 데모 상대방 표시 유지
      it.editingBy = editing ? m.uid : null;
      it.editingAt = Date.now();
      commit();
    },

    async heartbeat(tripId) {
      const m = data.me;
      const t = data.trips.find((x) => x.id === tripId);
      if (!t || !m) return;
      t.presence[m.uid] = Date.now();
      commit();
    },

    async logActivity(tripId, text) {
      log(tripId, text);
      commit();
    },
  };
}
