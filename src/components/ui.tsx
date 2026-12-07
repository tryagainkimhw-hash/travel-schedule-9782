import { useEffect, useState, type ReactNode } from 'react';
import { back } from '../lib/router';
import { onToast } from '../lib/toast';
import { Icon } from './Icon';

export function Avatar({ name, color, size = 32, online, className }: { name: string; color: string; size?: number; online?: boolean; className?: string }) {
  return (
    <span className={`avatar ${className ?? ''}`} style={{ background: color, width: size, height: size, fontSize: Math.round(size * 0.42) }}>
      {(name || '?').trim().slice(0, 1)}
      {online && <span className="avatar__online" aria-label="접속 중" />}
    </span>
  );
}

export function TopBar({
  title,
  subtitle,
  onBack,
  backIcon = 'back',
  right,
}: {
  title: ReactNode;
  subtitle?: ReactNode;
  onBack?: () => void;
  backIcon?: 'back' | 'close';
  right?: ReactNode;
}) {
  return (
    <header className="topbar">
      <button className="icon-btn" aria-label={backIcon === 'close' ? '닫기' : '뒤로'} onClick={onBack ?? (() => back())}>
        <Icon name={backIcon} size={24} />
      </button>
      <div className="topbar__title">
        <h1>{title}</h1>
        {subtitle && <div className="topbar__sub">{subtitle}</div>}
      </div>
      <div className="topbar__right">{right}</div>
    </header>
  );
}

export function Toaster() {
  const [msg, setMsg] = useState<string | null>(null);
  useEffect(() => {
    let timer = 0;
    const off = onToast((m) => {
      setMsg(m);
      window.clearTimeout(timer);
      timer = window.setTimeout(() => setMsg(null), 2800);
    });
    return () => {
      off();
      window.clearTimeout(timer);
    };
  }, []);
  if (!msg) return null;
  return (
    <div className="toast" role="status">
      {msg}
    </div>
  );
}

export function Loading({ label = '불러오는 중…' }: { label?: string }) {
  return (
    <div className="center-fill">
      <div className="spinner" aria-hidden="true" />
      <span className="muted">{label}</span>
    </div>
  );
}
