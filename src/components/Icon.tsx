import type { Category } from '../lib/types';

const PATHS: Record<string, string> = {
  back: 'M15 6l-6 6 6 6',
  chevron: 'M9 6l6 6-6 6',
  close: 'M18 6L6 18M6 6l12 12',
  plus: 'M12 5v14M5 12h14',
  check: 'M20 6L9 17l-5-5',
  pin: 'M20 10c0 6-8 12-8 12s-8-6-8-12a8 8 0 0 1 16 0z|C12 10 3',
  link: 'M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71|M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71',
  list: 'M8 6h13M8 12h13M8 18h13M3 6h.01M3 12h.01M3 18h.01',
  map: 'M9 3L3 6v15l6-3 6 3 6-3V3l-6 3-6-3z|M9 3v15M15 6v15',
  nav: 'M3 11l19-9-9 19-2-8-8-2z',
  external: 'M15 3h6v6|M10 14L21 3|M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6',
  clipboard: 'M16 4h2a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h2|R8 2 8 4 1',
  copy: 'R9 9 13 13 2|M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1',
  share: 'M4 12v8a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-8|M16 6l-4-4-4 4|M12 2v13',
  users: 'M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2|C9 7 4|M22 21v-2a4 4 0 0 0-3-3.87|M16 3.13a4 4 0 0 1 0 7.75',
  user: 'C12 8 4|M4 21c0-4 4-6 8-6s8 2 8 6',
  trash: 'M3 6h18|M8 6V4h8v2|M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6',
  edit: 'M17 3a2.85 2.83 0 1 1 4 4L7.5 20.5 2 22l1.5-5.5z',
  search: 'C11 11 7|M21 21l-4.3-4.3',
  locate: 'C12 12 7|C12 12 2|M12 2v3M12 19v3M2 12h3M19 12h3',
  info: 'C12 12 10|M12 16v-4M12 8h.01',
  calendar: 'R3 4 18 18 2|M16 2v4M8 2v4M3 10h18',
  suitcase: 'R3 7 18 13 2|M8 7V5a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2',
  key: 'C7.5 15.5 5.5|M21 2l-9.6 9.6|M15.5 7.5l3 3L22 7l-3-3',
  more: 'M12 5h.01M12 12h.01M12 19h.01',
  plane:
    'M17.8 19.2L16 11l3.5-3.5C21 6 21.5 4 21 3c-1-.5-3 0-4.5 1.5L13 8 4.8 6.2c-.5-.1-.9.1-1.1.5l-.3.5c-.2.5-.1 1 .3 1.3L9 12l-2 3H4l-1 1 3 2 2 3 1-1v-3l3-2 3.5 5.3c.3.4.8.5 1.3.3l.5-.2c.4-.3.6-.7.5-1.2z',
  bed: 'M2 4v16|M2 8h18a2 2 0 0 1 2 2v10|M2 17h20|M6 8v9',
  food: 'M3 2v7c0 1.1.9 2 2 2h2a2 2 0 0 0 2-2V2|M6 2v20|M21 15V2a5 5 0 0 0-5 5v6c0 1.1.9 2 2 2h3zm0 0v7',
  camera: 'M14.5 4h-5L7 7H4a2 2 0 0 0-2 2v9a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2V9a2 2 0 0 0-2-2h-3l-2.5-3z|C12 13 3',
  dot: 'C12 12 1',
};

export const CATEGORY_ICON: Record<Category, string> = {
  spot: 'camera',
  food: 'food',
  stay: 'bed',
  move: 'plane',
  etc: 'pin',
};

interface Props {
  name: string;
  size?: number;
  stroke?: number;
  className?: string;
  label?: string;
}

/** 선 아이콘. 경로 문법: 'M..' path, 'C cx cy r' circle, 'R x y w h rx' rect, '|' 로 구분 */
export function Icon({ name, size = 20, stroke = 2, className, label }: Props) {
  const spec = PATHS[name] ?? PATHS.dot;
  return (
    <svg
      className={className}
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={stroke}
      strokeLinecap="round"
      strokeLinejoin="round"
      role={label ? 'img' : undefined}
      aria-label={label}
      aria-hidden={label ? undefined : true}
    >
      {spec.split('|').map((part, i) => {
        if (part.startsWith('C')) {
          const [cx, cy, r] = part.slice(1).trim().split(/\s+/).map(Number);
          return <circle key={i} cx={cx} cy={cy} r={r} />;
        }
        if (part.startsWith('R')) {
          const [x, y, w, h, rx] = part.slice(1).trim().split(/\s+/).map(Number);
          return <rect key={i} x={x} y={y} width={w} height={h} rx={rx} />;
        }
        return <path key={i} d={part} />;
      })}
    </svg>
  );
}
