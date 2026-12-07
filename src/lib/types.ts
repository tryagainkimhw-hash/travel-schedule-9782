export type Region = 'domestic' | 'overseas';
export type MapProvider = 'naver' | 'google';
export type Category = 'spot' | 'food' | 'stay' | 'move' | 'etc';

export interface Member {
  name: string;
  color: string;
}

export interface Trip {
  id: string;
  title: string;
  destination: string;
  region: Region;
  mapProvider: MapProvider;
  /** YYYY-MM-DD */
  startDate: string;
  /** YYYY-MM-DD */
  endDate: string;
  ownerId: string;
  /** 최대 2명 */
  memberIds: string[];
  members: Record<string, Member>;
  inviteCode: string;
  /** uid → 마지막 접속 시각(ms) */
  presence: Record<string, number>;
  updatedAt: number;
}

export interface ItemLink {
  label: string;
  url: string;
}

export interface Item {
  id: string;
  /** YYYY-MM-DD (현지 날짜) */
  day: string;
  /** HH:mm (현지 시간) */
  time: string;
  endTime: string;
  category: Category;
  title: string;
  address: string;
  lat: number | null;
  lng: number | null;
  /** 붙여넣은 지도 링크(네이버/구글) */
  mapUrl: string;
  links: ItemLink[];
  memo: string;
  /** 숙소 체크아웃 날짜/시간 */
  checkoutDate: string;
  checkoutTime: string;
  updatedBy: string;
  updatedAt: number;
  /** 지금 이 일정을 고치고 있는 사람 */
  editingBy: string | null;
  editingAt: number;
}

export interface Activity {
  id: string;
  uid: string;
  name: string;
  text: string;
  at: number;
}

export type TripInput = Pick<Trip, 'title' | 'destination' | 'region' | 'mapProvider' | 'startDate' | 'endDate'>;

export type ItemInput = Omit<Item, 'id' | 'updatedBy' | 'updatedAt' | 'editingBy' | 'editingAt'>;

export type AuthState =
  | { status: 'loading' }
  | { status: 'signedOut' }
  | { status: 'ready'; uid: string; name: string };

export const MAX_MEMBERS = 2;
export const MEMBER_COLORS = ['#2350E6', '#C8285E'];

export interface Me {
  uid: string;
  name: string;
}
