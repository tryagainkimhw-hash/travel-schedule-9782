import { initializeApp } from 'firebase/app';
import { getAuth, onAuthStateChanged, signInAnonymously, updateProfile, type User } from 'firebase/auth';
import {
  addDoc,
  arrayUnion,
  collection,
  deleteField,
  doc,
  getDoc,
  initializeFirestore,
  limit,
  onSnapshot,
  orderBy,
  persistentLocalCache,
  persistentMultipleTabManager,
  query,
  serverTimestamp,
  Timestamp,
  updateDoc,
  where,
  writeBatch,
  type DocumentData,
  type DocumentSnapshot,
  type FirestoreError,
  type QueryDocumentSnapshot,
} from 'firebase/firestore';
import { JoinError, makeInviteCode, normalizeCode, sortItems, sortTrips, type Store } from './store';
import { MEMBER_COLORS, type Activity, type AuthState, type Item, type Trip } from './types';
import { toast } from './toast';

export function firebaseConfigured(): boolean {
  const env = import.meta.env;
  return !!(env.VITE_FIREBASE_API_KEY && env.VITE_FIREBASE_PROJECT_ID && env.VITE_FIREBASE_APP_ID);
}

function ms(v: unknown): number {
  if (v instanceof Timestamp) return v.toMillis();
  if (typeof v === 'number') return v;
  return 0;
}

function str(v: unknown): string {
  return typeof v === 'string' ? v : '';
}

function num(v: unknown): number | null {
  return typeof v === 'number' && Number.isFinite(v) ? v : null;
}

function toTrip(snap: DocumentSnapshot<DocumentData> | QueryDocumentSnapshot<DocumentData>): Trip | null {
  const d = snap.data({ serverTimestamps: 'estimate' });
  if (!d) return null;
  const presenceRaw = (d.presence ?? {}) as Record<string, unknown>;
  const presence: Record<string, number> = {};
  for (const [k, v] of Object.entries(presenceRaw)) presence[k] = ms(v);
  return {
    id: snap.id,
    title: str(d.title),
    destination: str(d.destination),
    region: d.region === 'overseas' ? 'overseas' : 'domestic',
    mapProvider: d.mapProvider === 'google' ? 'google' : 'naver',
    startDate: str(d.startDate),
    endDate: str(d.endDate),
    ownerId: str(d.ownerId),
    memberIds: Array.isArray(d.memberIds) ? d.memberIds.filter((x: unknown) => typeof x === 'string') : [],
    members: (d.members ?? {}) as Trip['members'],
    inviteCode: str(d.inviteCode),
    presence,
    updatedAt: ms(d.updatedAt),
  };
}

function toItem(snap: QueryDocumentSnapshot<DocumentData>): Item {
  const d = snap.data({ serverTimestamps: 'estimate' });
  return {
    id: snap.id,
    day: str(d.day),
    time: str(d.time),
    endTime: str(d.endTime),
    category: (['spot', 'food', 'stay', 'move', 'etc'].includes(d.category) ? d.category : 'etc') as Item['category'],
    title: str(d.title),
    address: str(d.address),
    lat: num(d.lat),
    lng: num(d.lng),
    mapUrl: str(d.mapUrl),
    links: Array.isArray(d.links)
      ? d.links.filter((l: unknown) => !!l && typeof l === 'object').map((l: { label?: unknown; url?: unknown }) => ({ label: str(l.label), url: str(l.url) }))
      : [],
    memo: str(d.memo),
    checkoutDate: str(d.checkoutDate),
    checkoutTime: str(d.checkoutTime),
    updatedBy: str(d.updatedBy),
    updatedAt: ms(d.updatedAt),
    editingBy: typeof d.editingBy === 'string' ? d.editingBy : null,
    editingAt: ms(d.editingAt),
  };
}

function reportError(err: unknown) {
  const code = (err as FirestoreError)?.code;
  if (code === 'permission-denied') toast('권한이 없어 저장하지 못했어요. 보안 규칙 설정을 확인해 주세요.');
  else if (code === 'unavailable') toast('인터넷 연결이 없어요. 연결되면 자동으로 저장돼요.');
  else toast('저장 중 문제가 생겼어요.');
  console.error(err);
}

/** 서버 응답을 기다리지 않고(오프라인에서도) 화면을 바로 진행시키는 쓰기 */
function fire(p: Promise<unknown>) {
  p.catch(reportError);
}

export function createFirebaseStore(): Store {
  const env = import.meta.env;
  const app = initializeApp({
    apiKey: env.VITE_FIREBASE_API_KEY,
    authDomain: env.VITE_FIREBASE_AUTH_DOMAIN,
    projectId: env.VITE_FIREBASE_PROJECT_ID,
    storageBucket: env.VITE_FIREBASE_STORAGE_BUCKET,
    messagingSenderId: env.VITE_FIREBASE_MESSAGING_SENDER_ID,
    appId: env.VITE_FIREBASE_APP_ID,
  });
  const auth = getAuth(app);
  const db = initializeFirestore(app, {
    localCache: persistentLocalCache({ tabManager: persistentMultipleTabManager() }),
  });

  let me: { uid: string; name: string } | null = null;
  const authListeners = new Set<(s: AuthState) => void>();
  let current: AuthState = { status: 'loading' };

  function emit(state: AuthState) {
    current = state;
    me = state.status === 'ready' ? { uid: state.uid, name: state.name } : null;
    authListeners.forEach((cb) => cb(state));
  }

  function fromUser(user: User | null): AuthState {
    if (!user) return { status: 'signedOut' };
    if (!user.displayName) return { status: 'signedOut' };
    return { status: 'ready', uid: user.uid, name: user.displayName };
  }

  onAuthStateChanged(auth, (user) => emit(fromUser(user)));

  function requireMe() {
    if (!me) throw new Error('로그인이 필요해요');
    return me;
  }

  const store: Store = {
    kind: 'firebase',

    onAuth(cb) {
      authListeners.add(cb);
      cb(current);
      return () => authListeners.delete(cb);
    },

    async signIn(name) {
      const cred = auth.currentUser ? { user: auth.currentUser } : await signInAnonymously(auth);
      await updateProfile(cred.user, { displayName: name });
      emit(fromUser(auth.currentUser));
    },

    async rename(name) {
      if (!auth.currentUser) return;
      await updateProfile(auth.currentUser, { displayName: name });
      emit(fromUser(auth.currentUser));
    },

    watchTrips(uid, cb) {
      const q = query(collection(db, 'trips'), where('memberIds', 'array-contains', uid));
      return onSnapshot(
        q,
        (snap) => cb(sortTrips(snap.docs.map(toTrip).filter((t): t is Trip => !!t))),
        (err) => {
          console.error(err);
          cb([]);
        },
      );
    },

    watchTrip(tripId, cb) {
      return onSnapshot(
        doc(db, 'trips', tripId),
        (snap) => cb(snap.exists() ? toTrip(snap) : null),
        () => cb(null),
      );
    },

    watchItems(tripId, cb) {
      return onSnapshot(
        collection(db, 'trips', tripId, 'items'),
        (snap) => cb(sortItems(snap.docs.map(toItem))),
        (err) => console.error(err),
      );
    },

    watchActivity(tripId, cb) {
      const q = query(collection(db, 'trips', tripId, 'activity'), orderBy('at', 'desc'), limit(20));
      return onSnapshot(
        q,
        (snap) =>
          cb(
            snap.docs.map((s) => {
              const d = s.data({ serverTimestamps: 'estimate' });
              return { id: s.id, uid: str(d.uid), name: str(d.name), text: str(d.text), at: ms(d.at) } satisfies Activity;
            }),
          ),
        (err) => console.error(err),
      );
    },

    async createTrip(input) {
      const user = requireMe();
      const tripRef = doc(collection(db, 'trips'));
      const code = makeInviteCode();
      const batch = writeBatch(db);
      batch.set(tripRef, {
        ...input,
        ownerId: user.uid,
        memberIds: [user.uid],
        members: { [user.uid]: { name: user.name, color: MEMBER_COLORS[0] } },
        inviteCode: code,
        presence: { [user.uid]: serverTimestamp() },
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      batch.set(doc(db, 'invites', code), { tripId: tripRef.id, createdBy: user.uid, createdAt: serverTimestamp() });
      fire(batch.commit());
      return tripRef.id;
    },

    async updateTrip(tripId, patch) {
      fire(updateDoc(doc(db, 'trips', tripId), { ...patch, updatedAt: serverTimestamp() }));
    },

    async joinTrip(rawCode) {
      const user = requireMe();
      const code = normalizeCode(rawCode);
      let tripId: string;
      try {
        const invite = await getDoc(doc(db, 'invites', code));
        if (!invite.exists()) throw new JoinError('notfound');
        tripId = str(invite.data().tripId);
        if (!tripId) throw new JoinError('notfound');
      } catch (err) {
        if (err instanceof JoinError) throw err;
        if ((err as FirestoreError)?.code === 'unavailable') throw new JoinError('offline');
        throw new JoinError('notfound');
      }
      // 이미 멤버라면 그대로 들어갑니다.
      try {
        const existing = await getDoc(doc(db, 'trips', tripId));
        const t = existing.exists() ? toTrip(existing) : null;
        if (t?.memberIds.includes(user.uid)) return tripId;
      } catch {
        /* 아직 멤버가 아니면 읽기 권한이 없어 여기로 옵니다. */
      }
      try {
        await updateDoc(doc(db, 'trips', tripId), {
          memberIds: arrayUnion(user.uid),
          [`members.${user.uid}`]: { name: user.name, color: MEMBER_COLORS[1] },
          joinCode: code,
          updatedAt: serverTimestamp(),
        });
      } catch (err) {
        if ((err as FirestoreError)?.code === 'unavailable') throw new JoinError('offline');
        // 보안 규칙이 2명 초과를 막습니다.
        throw new JoinError('full');
      }
      await addDoc(collection(db, 'trips', tripId, 'activity'), {
        uid: user.uid,
        name: user.name,
        text: '여행에 참여했어요',
        at: serverTimestamp(),
      }).catch(() => undefined);
      return tripId;
    },

    async removeMember(trip, uid) {
      const remaining = trip.memberIds.filter((id) => id !== uid);
      fire(
        updateDoc(doc(db, 'trips', trip.id), {
          memberIds: remaining,
          [`members.${uid}`]: deleteField(),
          [`presence.${uid}`]: deleteField(),
          updatedAt: serverTimestamp(),
        }),
      );
    },

    async leaveTrip(trip) {
      const user = requireMe();
      await updateDoc(doc(db, 'trips', trip.id), {
        memberIds: trip.memberIds.filter((id) => id !== user.uid),
        [`members.${user.uid}`]: deleteField(),
        [`presence.${user.uid}`]: deleteField(),
        updatedAt: serverTimestamp(),
      });
    },

    async deleteTrip(trip, items) {
      const batch = writeBatch(db);
      items.slice(0, 450).forEach((it) => batch.delete(doc(db, 'trips', trip.id, 'items', it.id)));
      if (trip.inviteCode) batch.delete(doc(db, 'invites', trip.inviteCode));
      batch.delete(doc(db, 'trips', trip.id));
      await batch.commit();
    },

    async saveItem(tripId, itemId, input) {
      const user = requireMe();
      const data = { ...input, updatedBy: user.uid, updatedAt: serverTimestamp(), editingBy: null, editingAt: serverTimestamp() };
      if (itemId) {
        fire(updateDoc(doc(db, 'trips', tripId, 'items', itemId), data));
        return itemId;
      }
      const ref = doc(collection(db, 'trips', tripId, 'items'));
      const batch = writeBatch(db);
      batch.set(ref, { ...data, createdBy: user.uid, createdAt: serverTimestamp() });
      fire(batch.commit());
      return ref.id;
    },

    async deleteItem(tripId, itemId) {
      const batch = writeBatch(db);
      batch.delete(doc(db, 'trips', tripId, 'items', itemId));
      fire(batch.commit());
    },

    async setEditing(tripId, itemId, editing) {
      const user = me;
      if (!user) return;
      updateDoc(doc(db, 'trips', tripId, 'items', itemId), {
        editingBy: editing ? user.uid : null,
        editingAt: serverTimestamp(),
      }).catch(() => undefined);
    },

    async heartbeat(tripId) {
      const user = me;
      if (!user) return;
      updateDoc(doc(db, 'trips', tripId), { [`presence.${user.uid}`]: serverTimestamp() }).catch(() => undefined);
    },

    async logActivity(tripId, text) {
      const user = me;
      if (!user) return;
      addDoc(collection(db, 'trips', tripId, 'activity'), { uid: user.uid, name: user.name, text, at: serverTimestamp() }).catch(
        () => undefined,
      );
    },
  };

  return store;
}
