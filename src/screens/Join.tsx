import { useState, type FormEvent } from 'react';
import { TopBar } from '../components/ui';
import { store } from '../lib/hooks';
import { go } from '../lib/router';
import { JoinError, normalizeCode } from '../lib/store';
import { toast } from '../lib/toast';

const MESSAGES: Record<JoinError['reason'], string> = {
  notfound: '코드를 찾을 수 없어요. 6자리를 다시 확인해 주세요.',
  full: '이미 2명이 함께 편집 중인 여행이에요.',
  offline: '인터넷 연결을 확인해 주세요.',
  demo: '데모 모드에서는 참여할 수 없어요. Firebase를 설정하면 쓸 수 있어요.',
};

export function Join({ initialCode }: { initialCode?: string }) {
  const [code, setCode] = useState(normalizeCode(initialCode ?? ''));
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  async function submit(e: FormEvent) {
    e.preventDefault();
    if (code.length !== 6) return;
    setBusy(true);
    setError('');
    try {
      const tripId = await store.joinTrip(code);
      toast('여행에 참여했어요');
      go(`/trip/${tripId}`, true);
    } catch (err) {
      setError(err instanceof JoinError ? MESSAGES[err.reason] : '참여하지 못했어요.');
      setBusy(false);
    }
  }

  return (
    <div className="screen screen--white">
      <TopBar title="초대 코드로 참여" onBack={() => go('/', true)} />
      <form className="form" onSubmit={submit}>
        <p className="lead">동행자에게 받은 6자리 초대 코드를 입력하세요. 한 여행은 최대 2명이 함께 편집해요.</p>
        <label className="field-label" htmlFor="code">
          초대 코드
        </label>
        <input
          id="code"
          className="input input--code"
          value={code}
          inputMode="text"
          autoCapitalize="characters"
          autoComplete="one-time-code"
          placeholder="ABC123"
          onChange={(e) => setCode(normalizeCode(e.target.value))}
        />
        {error && <p className="error-text">{error}</p>}
        <div className="bottom-bar">
          <button className="btn btn--primary btn--block" disabled={busy || code.length !== 6}>
            {busy ? '확인하는 중…' : '참여하기'}
          </button>
        </div>
      </form>
    </div>
  );
}
