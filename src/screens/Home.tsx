import { Avatar } from '../components/ui';
import { Icon } from '../components/Icon';
import { dDayLabel, diffDays, nightsLabel, rangeLabel, today } from '../lib/dates';
import { store, useTrips } from '../lib/hooks';
import { PROVIDER_LABEL } from '../lib/maps';
import { go } from '../lib/router';
import { toast } from '../lib/toast';
import { MEMBER_COLORS, type Me, type Trip } from '../lib/types';
import { InstallGuide } from './Onboarding';

function partnerOf(trip: Trip, me: Me) {
  const id = trip.memberIds.find((x) => x !== me.uid);
  return id ? { id, ...(trip.members[id] ?? { name: '동행자', color: MEMBER_COLORS[1] }) } : null;
}

function HeroCard({ trip, me }: { trip: Trip; me: Me }) {
  const partner = partnerOf(trip, me);
  return (
    <a className="hero" href={`#/trip/${trip.id}`}>
      <svg className="hero__deco" aria-hidden="true" width="180" height="120" viewBox="0 0 180 120" fill="none">
        <path d="M12 104 C 52 94, 62 44, 104 54 S 156 22, 172 10" stroke="#fff" strokeOpacity="0.3" strokeWidth="2" strokeDasharray="4 6" />
        <circle cx="12" cy="104" r="5" fill="#fff" fillOpacity="0.35" />
        <circle cx="104" cy="54" r="5" fill="#fff" fillOpacity="0.35" />
        <circle cx="172" cy="10" r="5" fill="#fff" fillOpacity="0.35" />
      </svg>
      <div className="hero__top">
        <span className="hero__dday">{dDayLabel(trip.startDate, trip.endDate)}</span>
        <span className="hero__kicker">{diffDays(today(), trip.startDate) <= 0 ? '지금 여행 중' : '다가오는 여행'}</span>
      </div>
      <div className="hero__title">{trip.title}</div>
      <div className="hero__dates">
        {rangeLabel(trip.startDate, trip.endDate)} · {nightsLabel(trip.startDate, trip.endDate)}
      </div>
      <div className="hero__stats">
        <div>
          <span>여행지</span>
          <b>{trip.destination || '-'}</b>
        </div>
        <div>
          <span>지도</span>
          <b>{PROVIDER_LABEL[trip.mapProvider]}</b>
        </div>
      </div>
      <div className="hero__foot">
        <div className="hero__people">
          <Avatar name={me.name} color="#fff" size={28} className="avatar--on-blue" />
          {partner && <Avatar name={partner.name} color={partner.color} size={28} className="avatar--overlap" />}
          <span>{partner ? `${partner.name}와 함께 편집` : '혼자 · 동행자 초대하기'}</span>
        </div>
        <Icon name="chevron" size={20} />
      </div>
    </a>
  );
}

function TripRow({ trip, me }: { trip: Trip; me: Me }) {
  const partner = partnerOf(trip, me);
  const overseas = trip.region === 'overseas';
  return (
    <a className="trip-row" href={`#/trip/${trip.id}`}>
      <span className="trip-row__icon" style={{ background: overseas ? '#FFF0E6' : '#E3F5F2', color: overseas ? '#C2410C' : '#0F766E' }}>
        <Icon name={overseas ? 'plane' : 'pin'} size={22} />
      </span>
      <span className="trip-row__body">
        <span className="trip-row__title">{trip.title}</span>
        <span className="trip-row__sub">
          {rangeLabel(trip.startDate, trip.endDate)} · {partner ? '2명' : '혼자'}
        </span>
      </span>
      <Icon name="chevron" size={18} className="muted" />
    </a>
  );
}

export function Home({ me }: { me: Me }) {
  const trips = useTrips(me.uid);
  const now = today();
  const upcoming = (trips ?? []).filter((t) => t.endDate >= now);
  const past = (trips ?? []).filter((t) => t.endDate < now).reverse();
  const [hero, ...restUpcoming] = upcoming;

  async function rename() {
    const name = window.prompt('바꿀 이름을 입력하세요', me.name)?.trim();
    if (!name) return;
    await store.rename(name.slice(0, 12));
    toast('이름을 바꿨어요. 새로 만드는 여행부터 적용돼요.');
  }

  return (
    <div className="screen home">
      <header className="home__header">
        <h1>내 여행</h1>
        <button className="avatar-btn" aria-label={`내 이름: ${me.name} (바꾸기)`} onClick={rename}>
          <Avatar name={me.name} color={MEMBER_COLORS[0]} size={44} />
        </button>
      </header>

      <div className="home__body">
        <InstallGuide />
        {trips === undefined ? (
          <div className="skeleton" style={{ height: 240 }} />
        ) : hero ? (
          <HeroCard trip={hero} me={me} />
        ) : (
          <div className="empty-card">
            <Icon name="suitcase" size={28} />
            <b>아직 여행이 없어요</b>
            <span>새 여행을 만들거나, 동행자에게 받은 초대 코드로 참여하세요.</span>
          </div>
        )}

        {restUpcoming.length > 0 && (
          <section>
            <h2 className="section-title">다가오는 여행</h2>
            <div className="stack-8">
              {restUpcoming.map((t) => (
                <TripRow key={t.id} trip={t} me={me} />
              ))}
            </div>
          </section>
        )}

        <div className="home__actions">
          <button className="new-trip" onClick={() => go('/new')}>
            <span className="new-trip__plus">
              <Icon name="plus" size={20} stroke={2.4} />
            </span>
            <span className="new-trip__text">
              <b>새 여행 만들기</b>
              <span>여행지와 날짜만 정하면 바로 시작해요</span>
            </span>
          </button>
          <button className="join-btn" onClick={() => go('/join')}>
            <Icon name="key" size={18} />
            초대 코드로 참여하기
          </button>
        </div>

        {past.length > 0 && (
          <section>
            <h2 className="section-title">지난 여행</h2>
            <div className="stack-8">
              {past.map((t) => (
                <TripRow key={t.id} trip={t} me={me} />
              ))}
            </div>
          </section>
        )}
      </div>
    </div>
  );
}
