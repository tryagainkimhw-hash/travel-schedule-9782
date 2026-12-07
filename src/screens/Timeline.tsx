import type { MouseEvent } from 'react';
import { CATEGORY_ICON, Icon } from '../components/Icon';
import { Avatar } from '../components/ui';
import { CATEGORIES } from '../lib/categories';
import { dayTabLabel, longDate, shortDate, shortRange } from '../lib/dates';
import { detectProvider } from '../lib/linkParse';
import { linkLabel, openUrl, placeUrl } from '../lib/maps';
import { go } from '../lib/router';
import { editingByOther } from '../lib/store';
import type { Item } from '../lib/types';
import { dayEntries, memberName, partnerState, type Entry, type TripCtx } from './tripCtx';

function stop(fn: () => void) {
  return (e: MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    fn();
  };
}

function subText(item: Item, kind: Entry['kind']): string {
  const cat = CATEGORIES[item.category].label;
  if (kind === 'checkout') return '숙소 · 체크아웃';
  if (item.category === 'stay' && item.checkoutDate) {
    return `${cat} · 체크아웃 ${shortDate(item.checkoutDate)}${item.checkoutTime ? ' ' + item.checkoutTime : ''}`;
  }
  const extra = item.address || item.memo;
  const end = item.endTime ? ` ~ ${item.endTime}` : '';
  return [cat + end, extra].filter(Boolean).join(' · ');
}

export function Timeline(ctx: TripCtx) {
  const { trip, items, me, days, day, setDay, now } = ctx;
  const partner = partnerState(ctx);
  const entries = dayEntries(items, day);
  const outOfRange = items.filter((i) => !days.includes(i.day));
  const myColor = trip.members[me.uid]?.color ?? '#2350E6';

  const presence = partner?.editingItem ? (
    <span className="presence presence--editing">
      <i style={{ background: partner.member.color }} />
      {partner.member.name} 편집 중
    </span>
  ) : partner?.online ? (
    <span className="presence">
      <i style={{ background: '#12B76A' }} />
      {partner.member.name} 접속 중
    </span>
  ) : null;

  return (
    <div className="screen timeline">
      <header className="topbar topbar--white">
        <button className="icon-btn" aria-label="홈으로" onClick={() => go('/')}>
          <Icon name="back" size={24} />
        </button>
        <div className="topbar__title">
          <h1>{trip.title}</h1>
          <div className="topbar__sub">
            {shortRange(trip.startDate, trip.endDate)}
            {presence && <span className="sep-dot" />}
            {presence}
          </div>
        </div>
        <a className="people-btn" href={`#/trip/${trip.id}/share`} aria-label="함께 편집 설정">
          <Avatar name={me.name} color={myColor} size={32} className="avatar--ring-white" />
          {partner ? (
            <Avatar name={partner.member.name} color={partner.member.color} size={32} className="avatar--ring-white avatar--overlap" />
          ) : (
            <span className="avatar avatar--add avatar--overlap" aria-hidden="true">
              <Icon name="plus" size={16} stroke={2.4} />
            </span>
          )}
        </a>
      </header>

      <div className="day-tabs" role="tablist" aria-label="여행 날짜">
        {days.map((d, i) => (
          <button key={d} role="tab" aria-selected={d === day} className={`day-tab ${d === day ? 'is-on' : ''}`} onClick={() => setDay(d)}>
            <b>Day {i + 1}</b>
            <span>{dayTabLabel(d)}</span>
          </button>
        ))}
      </div>

      <div className="date-row">
        <div>
          <span className="date-row__date">{longDate(day)}</span>
          <span className="date-row__count">일정 {entries.filter((e) => e.kind === 'item').length}</span>
        </div>
        <div className="seg seg--small">
          <span className="seg__item is-on">
            <Icon name="list" size={16} />
            일정
          </span>
          <a className="seg__item" href={`#/trip/${trip.id}/map`}>
            <Icon name="map" size={16} />
            지도
          </a>
        </div>
      </div>

      <ol className="entries">
        {entries.length === 0 && (
          <li className="empty-day">
            <b>이 날은 아직 일정이 없어요</b>
            <span>아래 ‘일정 추가’에서 네이버·구글 지도 링크를 붙여넣어 보세요.</span>
          </li>
        )}
        {entries.map((entry) => {
          const { item, kind } = entry;
          const cat = CATEGORIES[item.category];
          const editor = kind === 'item' ? editingByOther(item, me.uid, now) : null;
          const hasPlace = !!item.mapUrl || (item.lat !== null && item.lng !== null);
          const open = () => go(`/trip/${trip.id}/item/${item.id}`);
          return (
            <li key={entry.key} className="entry">
              <div className="entry__time">{entry.time || '–'}</div>
              <div className={`entry__card ${editor ? 'is-editing' : ''} ${kind === 'checkout' ? 'is-checkout' : ''}`}>
                {editor && <span className="editing-tag">{memberName(trip, editor)} 편집 중</span>}
                <button className="entry__main" onClick={open}>
                  <span className="cat-icon" style={{ background: cat.bg, color: cat.color }}>
                    <Icon name={CATEGORY_ICON[item.category]} size={18} />
                  </span>
                  <span className="entry__text">
                    <span className="entry__title">
                      {item.title}
                      {kind === 'checkout' ? ' 체크아웃' : ''}
                    </span>
                    <span className="entry__sub">{subText(item, kind)}</span>
                  </span>
                </button>
                {kind === 'item' && (hasPlace || item.links.length > 0) && (
                  <div className="chips">
                    {hasPlace && (
                      <a
                        href={placeUrl(trip.mapProvider, item)}
                        className={`chip chip--${item.mapUrl ? detectProvider(item.mapUrl) : trip.mapProvider}`}
                        onClick={stop(() => openUrl(placeUrl(trip.mapProvider, item)))}
                      >
                        <Icon name="pin" size={13} stroke={2.4} />
                        {linkLabel(item.mapUrl, trip.mapProvider)}
                      </a>
                    )}
                    {item.links.map((l, i) => (
                      <a key={i} href={l.url} className="chip" onClick={stop(() => openUrl(l.url))}>
                        <Icon name="link" size={13} stroke={2.4} />
                        {l.label || '링크'}
                      </a>
                    ))}
                  </div>
                )}
              </div>
            </li>
          );
        })}
        {outOfRange.length > 0 && (
          <li className="out-of-range">
            <b>여행 기간 밖 일정 {outOfRange.length}개</b>
            {outOfRange.map((i) => (
              <a key={i.id} href={`#/trip/${trip.id}/item/${i.id}`}>
                {shortDate(i.day)} {i.time} · {i.title}
              </a>
            ))}
          </li>
        )}
      </ol>

      <button className="fab" onClick={() => go(`/trip/${trip.id}/item/new?day=${day}`)}>
        <Icon name="plus" size={20} stroke={2.4} />
        일정 추가
      </button>
    </div>
  );
}
