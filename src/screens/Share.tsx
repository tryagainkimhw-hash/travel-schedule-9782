import { Icon } from '../components/Icon';
import { Avatar, TopBar } from '../components/ui';
import { nightsLabel, rangeLabel, timeAgo } from '../lib/dates';
import { store } from '../lib/hooks';
import { PROVIDER_LABEL } from '../lib/maps';
import { go } from '../lib/router';
import { isOnline } from '../lib/store';
import { toast } from '../lib/toast';
import { MAX_MEMBERS, MEMBER_COLORS } from '../lib/types';
import { partnerState, type TripCtx } from './tripCtx';

export function Share(ctx: TripCtx) {
  const { trip, items, activity, me, now } = ctx;
  const partner = partnerState(ctx);
  const count = trip.memberIds.length;
  const full = count >= MAX_MEMBERS;
  const isOwner = trip.ownerId === me.uid;
  const inviteLink = `${window.location.origin}/#/join/${trip.inviteCode}`;
  const inviteText = `‘${trip.title}’ 여행 일정을 같이 편집해요.\n여행 스케줄 앱 → ‘초대 코드로 참여’에서 코드 ${trip.inviteCode} 를 입력하세요.\n${inviteLink}`;

  async function copy(text: string, done: string) {
    try {
      await navigator.clipboard.writeText(text);
      toast(done);
    } catch {
      window.prompt('아래 내용을 복사하세요', text);
    }
  }

  async function shareInvite() {
    if (navigator.share) {
      try {
        await navigator.share({ title: '여행 스케줄 초대', text: inviteText });
        return;
      } catch {
        /* 취소 */
      }
    }
    void copy(inviteText, '초대 메시지를 복사했어요');
  }

  async function removePartner() {
    if (!partner) return;
    if (!window.confirm(`${partner.member.name}님을 이 여행에서 내보낼까요? 일정은 그대로 남아요.`)) return;
    await store.removeMember(trip, partner.id);
    void store.logActivity(trip.id, `${partner.member.name}님을 내보냈어요`);
    toast('내보냈어요. 이제 새 동행자를 초대할 수 있어요.');
  }

  async function leave() {
    if (!window.confirm('이 여행에서 나갈까요? 다시 들어오려면 초대 코드가 필요해요.')) return;
    void store.logActivity(trip.id, '여행에서 나갔어요');
    await store.leaveTrip(trip);
    go('/', true);
  }

  async function removeTrip() {
    if (!window.confirm(`‘${trip.title}’ 여행과 모든 일정을 삭제할까요? 되돌릴 수 없어요.`)) return;
    try {
      await store.deleteTrip(trip, items);
      go('/', true);
    } catch (err) {
      console.error(err);
      toast('삭제하지 못했어요. 인터넷 연결을 확인해 주세요.');
    }
  }

  const people = trip.memberIds.map((uid) => ({
    uid,
    member: trip.members[uid] ?? { name: '동행자', color: MEMBER_COLORS[1] },
    online: uid === me.uid || isOnline(trip.presence[uid], now),
  }));

  return (
    <div className="screen share">
      <TopBar
        title="함께 편집"
        onBack={() => go(`/trip/${trip.id}`)}
        right={
          <span className="saved-pill">
            <Icon name="check" size={13} stroke={2.6} />
            {store.kind === 'demo' ? '이 기기에 저장' : '실시간 저장'}
          </span>
        }
      />

      <div className="share__body">
        <div className="card">
          <div className="row-between" style={{ alignItems: 'flex-end' }}>
            <div>
              <div className="muted small">편집 인원</div>
              <div className="capacity">
                {count} <span>/ {MAX_MEMBERS}명</span>
              </div>
            </div>
            {full && <span className="badge badge--red">정원 마감</span>}
          </div>
          <div className="capacity-bar">
            {Array.from({ length: MAX_MEMBERS }, (_, i) => (
              <i key={i} style={{ background: people[i]?.member.color ?? '#E4E7EC' }} />
            ))}
          </div>
          <p className="muted small" style={{ margin: '10px 0 0' }}>
            이 여행은 최대 {MAX_MEMBERS}명까지 동시에 편집할 수 있어요.
          </p>
        </div>

        <section>
          <h2 className="section-title">멤버</h2>
          <div className="card card--list">
            {people.map((p) => {
              const editingItem = p.uid === partner?.id ? partner.editingItem : null;
              return (
                <div key={p.uid} className="member-row">
                  <Avatar name={p.member.name} color={p.member.color} size={40} online={p.online} />
                  <div className="member-row__body">
                    <div className="member-row__name">
                      {p.member.name}
                      {p.uid === me.uid && ' (나)'}
                      <span className={`badge ${p.uid === trip.ownerId ? 'badge--blue' : 'badge--gray'}`}>{p.uid === trip.ownerId ? '소유자' : '편집자'}</span>
                    </div>
                    <div className="member-row__status" style={editingItem ? { color: p.member.color, fontWeight: 500 } : undefined}>
                      {editingItem ? `접속 중 · ‘${editingItem.title}’ 편집 중` : p.online ? '접속 중' : '오프라인'}
                    </div>
                  </div>
                  {isOwner && p.uid !== me.uid && (
                    <button className="text-btn text-btn--muted" onClick={removePartner}>
                      내보내기
                    </button>
                  )}
                </div>
              );
            })}
          </div>
        </section>

        <section>
          <h2 className="section-title">동행자 초대</h2>
          <div className="card">
            {full ? (
              <>
                <div className="code-box is-disabled">초대 링크 비활성화됨</div>
                <p className="info-line">
                  <Icon name="info" size={16} />
                  편집 인원이 가득 찼어요. {isOwner ? '멤버를 내보내면 다시 초대할 수 있어요.' : ''}
                </p>
              </>
            ) : store.kind === 'demo' ? (
              <p className="info-line">
                <Icon name="info" size={16} />
                데모 모드에서는 초대가 동작하지 않아요. Firebase를 설정하면 초대 코드로 함께 편집할 수 있어요.
              </p>
            ) : (
              <>
                <div className="code-box">
                  <span className="code-box__code">{trip.inviteCode}</span>
                  <button className="btn-chip" onClick={() => copy(trip.inviteCode, '초대 코드를 복사했어요')}>
                    <Icon name="copy" size={15} />
                    복사
                  </button>
                </div>
                <button className="btn btn--primary btn--block" style={{ marginTop: 10 }} onClick={shareInvite}>
                  <Icon name="share" size={16} />
                  카카오톡·문자로 초대 보내기
                </button>
                <p className="info-line">
                  <Icon name="info" size={16} />
                  동행자는 앱을 홈 화면에 설치한 뒤 ‘초대 코드로 참여’에 이 코드를 넣으면 돼요.
                </p>
              </>
            )}
          </div>
        </section>

        <section>
          <h2 className="section-title">최근 변경</h2>
          {activity.length === 0 ? (
            <p className="muted small">아직 변경 내역이 없어요.</p>
          ) : (
            <ol className="card card--list activity">
              {activity.map((a) => (
                <li key={a.id}>
                  <Avatar name={a.name} color={trip.members[a.uid]?.color ?? '#9AA1AD'} size={26} />
                  <span className="activity__text">{a.text}</span>
                  <span className="activity__time">{timeAgo(a.at, now)}</span>
                </li>
              ))}
            </ol>
          )}
        </section>

        <section>
          <h2 className="section-title">여행 정보</h2>
          <div className="card card--list">
            <div className="info-row">
              <span>여행지</span>
              <b>{trip.destination}</b>
            </div>
            <div className="info-row">
              <span>기간</span>
              <b>
                {rangeLabel(trip.startDate, trip.endDate)} · {nightsLabel(trip.startDate, trip.endDate)}
              </b>
            </div>
            <div className="info-row">
              <span>지도</span>
              <b>
                {PROVIDER_LABEL[trip.mapProvider]} ({trip.region === 'overseas' ? '해외' : '국내'})
              </b>
            </div>
          </div>
          <div className="share__actions">
            <button className="btn btn--outline btn--block" onClick={() => go(`/trip/${trip.id}/edit`)}>
              <Icon name="edit" size={16} />
              여행 정보 수정
            </button>
            {isOwner ? (
              <button className="danger-link" onClick={removeTrip}>
                <Icon name="trash" size={16} />
                여행 삭제
              </button>
            ) : (
              <button className="danger-link" onClick={leave}>
                여행에서 나가기
              </button>
            )}
          </div>
        </section>
      </div>
    </div>
  );
}
