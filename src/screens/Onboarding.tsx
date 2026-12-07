import { useEffect, useState, type FormEvent } from 'react';
import { Icon } from '../components/Icon';
import { isIOS, isStandalone, store } from '../lib/hooks';
import { canPromptInstall, onInstallAvailability, promptInstall } from '../lib/install';

function authErrorMessage(err: unknown): string {
  const code = (err as { code?: string })?.code ?? '';
  if (code.includes('operation-not-allowed') || code.includes('admin-restricted')) {
    return 'Firebase 콘솔에서 ‘익명’ 로그인을 사용 설정해 주세요. (설치 가이드 2단계)';
  }
  if (code.includes('network')) return '인터넷 연결을 확인해 주세요.';
  return '시작하지 못했어요. 잠시 후 다시 시도해 주세요.';
}

export function InstallGuide() {
  const [canInstall, setCanInstall] = useState(canPromptInstall());
  useEffect(() => onInstallAvailability(() => setCanInstall(canPromptInstall())), []);
  if (isStandalone()) return null;
  return (
    <div className="install-card">
      <div className="install-card__title">
        <Icon name="info" size={18} />
        먼저 홈 화면에 설치해 주세요
      </div>
      {isIOS() ? (
        <p>
          Safari 아래쪽 <b>공유 버튼</b> → <b>홈 화면에 추가</b>를 누른 뒤, 홈 화면의 ‘여행 스케줄’ 아이콘으로 열어 시작하세요. (Safari에서 시작하면 홈 화면 앱과
          데이터가 따로 저장돼요)
        </p>
      ) : (
        <p>
          크롬 오른쪽 위 <b>⋮ 메뉴</b> → <b>홈 화면에 추가</b>(또는 <b>앱 설치</b>)를 누른 뒤, 홈 화면 아이콘으로 열어 시작하세요.
        </p>
      )}
      {canInstall && (
        <button className="btn btn--soft" onClick={() => promptInstall()}>
          앱 설치하기
        </button>
      )}
    </div>
  );
}

export function Onboarding() {
  const [name, setName] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  async function submit(e: FormEvent) {
    e.preventDefault();
    const n = name.trim();
    if (!n) return;
    setBusy(true);
    setError('');
    try {
      await store.signIn(n.slice(0, 12));
    } catch (err) {
      console.error(err);
      setError(authErrorMessage(err));
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="screen screen--white onboarding">
      <div className="onboarding__hero">
        <div className="onboarding__logo" aria-hidden="true">
          <Icon name="map" size={34} />
        </div>
        <h1>여행 스케줄</h1>
        <p>둘이 함께 짜는 여행 일정 · 국내는 네이버 지도, 해외는 구글 지도</p>
      </div>
      <InstallGuide />
      <form className="onboarding__form" onSubmit={submit}>
        <label htmlFor="nickname" className="field-label">
          이름(닉네임)
        </label>
        <input id="nickname" className="input" value={name} maxLength={12} placeholder="예: 민준" onChange={(e) => setName(e.target.value)} autoComplete="nickname" />
        <p className="hint">동행자에게 이 이름으로 보여요.</p>
        {error && <p className="error-text">{error}</p>}
        <button className="btn btn--primary btn--block" disabled={busy || !name.trim()}>
          {busy ? '시작하는 중…' : '시작하기'}
        </button>
      </form>
    </div>
  );
}
