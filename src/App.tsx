import { useEffect } from 'react';
import { Loading, Toaster } from './components/ui';
import { store, useAuth } from './lib/hooks';
import { useRoute } from './lib/router';
import { Home } from './screens/Home';
import { Join } from './screens/Join';
import { Onboarding } from './screens/Onboarding';
import { TripForm } from './screens/TripForm';
import { TripScope } from './screens/TripScope';

function DemoBanner() {
  return (
    <div className="demo-banner" role="note">
      데모 모드 · Firebase 키를 넣기 전이라 이 기기에만 저장돼요
    </div>
  );
}

export function App() {
  const auth = useAuth();
  const route = useRoute();
  const path = route.join('/');

  // 화면이 바뀌면 맨 위로
  useEffect(() => {
    window.scrollTo(0, 0);
  }, [path]);

  let screen;
  if (auth.status === 'loading') {
    screen = <Loading label="여행 스케줄 준비 중…" />;
  } else if (auth.status === 'signedOut') {
    screen = <Onboarding />;
  } else {
    const me = { uid: auth.uid, name: auth.name };
    const [head, id, ...rest] = route;
    if (head === 'new') screen = <TripForm />;
    else if (head === 'join') screen = <Join initialCode={id} />;
    else if (head === 'trip' && id) screen = <TripScope key={id} me={me} tripId={id} sub={rest} />;
    else screen = <Home me={me} />;
  }

  return (
    <div className="app">
      {store.kind === 'demo' && <DemoBanner />}
      {screen}
      <Toaster />
    </div>
  );
}
