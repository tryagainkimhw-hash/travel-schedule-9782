const WEEKDAYS = ['일', '월', '화', '수', '목', '금', '토'];

function parts(date: string): [number, number, number] {
  const [y, m, d] = date.split('-').map(Number);
  return [y, m, d];
}

function toUtc(date: string): number {
  const [y, m, d] = parts(date);
  return Date.UTC(y, m - 1, d);
}

function fromUtc(ms: number): string {
  const d = new Date(ms);
  return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, '0')}-${String(d.getUTCDate()).padStart(2, '0')}`;
}

export function isValidDate(date: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) return false;
  return fromUtc(toUtc(date)) === date;
}

/** 오늘 날짜 (기기 시간대 기준) */
export function today(now: Date = new Date()): string {
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
}

export function addDays(date: string, n: number): string {
  return fromUtc(toUtc(date) + n * 86400000);
}

export function diffDays(from: string, to: string): number {
  return Math.round((toUtc(to) - toUtc(from)) / 86400000);
}

/** 시작~끝 날짜 목록 (끝 포함) */
export function tripDays(start: string, end: string): string[] {
  if (!isValidDate(start) || !isValidDate(end)) return [];
  const n = diffDays(start, end);
  if (n < 0) return [];
  return Array.from({ length: Math.min(n, 59) + 1 }, (_, i) => addDays(start, i));
}

export function weekday(date: string): string {
  return WEEKDAYS[new Date(toUtc(date)).getUTCDay()];
}

/** 12.20 */
export function shortDate(date: string): string {
  const [, m, d] = parts(date);
  return `${String(m).padStart(2, '0')}.${String(d).padStart(2, '0')}`;
}

/** 12.20 토 */
export function dayTabLabel(date: string): string {
  return `${shortDate(date)} ${weekday(date)}`;
}

/** 12월 20일 토요일 */
export function longDate(date: string): string {
  const [, m, d] = parts(date);
  return `${m}월 ${d}일 ${weekday(date)}요일`;
}

/** 2026.12.20 (토) – 12.23 (화) */
export function rangeLabel(start: string, end: string): string {
  const [y1] = parts(start);
  const [y2] = parts(end);
  const left = `${y1}.${shortDate(start)} (${weekday(start)})`;
  const right = y1 === y2 ? `${shortDate(end)} (${weekday(end)})` : `${y2}.${shortDate(end)} (${weekday(end)})`;
  return start === end ? left : `${left} – ${right}`;
}

/** 12.20 – 12.23 */
export function shortRange(start: string, end: string): string {
  return start === end ? shortDate(start) : `${shortDate(start)} – ${shortDate(end)}`;
}

/** 3박 4일 / 당일 */
export function nightsLabel(start: string, end: string): string {
  const n = diffDays(start, end);
  if (n <= 0) return '당일';
  return `${n}박 ${n + 1}일`;
}

/** D-13 / D-DAY / 여행 중 / 지난 여행 */
export function dDayLabel(start: string, end: string, now: string = today()): string {
  const toStart = diffDays(now, start);
  if (toStart > 0) return `D-${toStart}`;
  if (toStart === 0) return 'D-DAY';
  if (diffDays(now, end) >= 0) return '여행 중';
  return '지난 여행';
}

/** 마지막 활동 시각을 "방금 / 5분 전 / 3시간 전 / 12.20" 로 */
export function timeAgo(ms: number, now: number = Date.now()): string {
  const s = Math.max(0, Math.round((now - ms) / 1000));
  if (s < 60) return '방금';
  const m = Math.round(s / 60);
  if (m < 60) return `${m}분 전`;
  const h = Math.round(m / 60);
  if (h < 24) return `${h}시간 전`;
  const d = new Date(ms);
  return `${String(d.getMonth() + 1).padStart(2, '0')}.${String(d.getDate()).padStart(2, '0')}`;
}
