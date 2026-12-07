import { useEffect, useRef, useState, type ClipboardEvent, type FormEvent } from 'react';
import { CATEGORY_ICON, Icon } from '../components/Icon';
import { MapPicker } from '../components/MapPicker';
import { TopBar } from '../components/ui';
import { analyzeLink, type LinkAnalysis } from '../lib/analyzeLink';
import { CATEGORIES, CATEGORY_ORDER } from '../lib/categories';
import { addDays, dayTabLabel, shortDate } from '../lib/dates';
import { store, useVisibleInterval } from '../lib/hooks';
import { extractUrl, type LatLng } from '../lib/linkParse';
import { PROVIDER_LABEL } from '../lib/maps';
import { back, go, routeQuery } from '../lib/router';
import { editingByOther } from '../lib/store';
import { toast } from '../lib/toast';
import type { Category, Item, ItemInput, ItemLink } from '../lib/types';
import { memberName, type TripCtx } from './tripCtx';

type Status = { kind: 'idle' } | { kind: 'loading' } | { kind: 'done'; result: LinkAnalysis } | { kind: 'nolink' };

function emptyForm(day: string): ItemInput {
  return {
    day,
    time: '',
    endTime: '',
    category: 'spot',
    title: '',
    address: '',
    lat: null,
    lng: null,
    mapUrl: '',
    links: [],
    memo: '',
    checkoutDate: '',
    checkoutTime: '',
  };
}

function fromItem(item: Item): ItemInput {
  return {
    day: item.day,
    time: item.time,
    endTime: item.endTime,
    category: item.category,
    title: item.title,
    address: item.address,
    lat: item.lat,
    lng: item.lng,
    mapUrl: item.mapUrl,
    links: item.links.map((l) => ({ ...l })),
    memo: item.memo,
    checkoutDate: item.checkoutDate,
    checkoutTime: item.checkoutTime,
  };
}

function providerName(p: LinkAnalysis['provider']): string {
  return p === 'naver' ? '네이버 지도' : p === 'google' ? '구글 지도' : '링크';
}

export function ItemEditor(ctx: TripCtx & { itemId: string | null }) {
  const { trip, items, me, days, itemId, now } = ctx;
  const item = itemId ? (items.find((i) => i.id === itemId) ?? null) : null;
  const queryDay = routeQuery().get('day');
  const initialDay = queryDay && days.includes(queryDay) ? queryDay : ctx.day;

  const [form, setForm] = useState<ItemInput>(() => (item ? fromItem(item) : emptyForm(initialDay)));
  const [loadedFrom, setLoadedFrom] = useState<number>(item?.updatedAt ?? 0);
  const [categoryTouched, setCategoryTouched] = useState(!!item);
  const [linkText, setLinkText] = useState('');
  const [status, setStatus] = useState<Status>({ kind: 'idle' });
  const [picking, setPicking] = useState(false);
  const [saving, setSaving] = useState(false);
  const analyzeSeq = useRef(0);
  const debounce = useRef(0);

  // 다른 기기에서 늦게 도착한 경우(새로고침 직후) 폼 채우기
  useEffect(() => {
    if (item && !loadedFrom) {
      setForm(fromItem(item));
      setLoadedFrom(item.updatedAt || 1);
      setCategoryTouched(true);
    }
  }, [item, loadedFrom]);

  // 내가 편집 중임을 상대에게 알리기
  useVisibleInterval(
    () => {
      if (itemId) void store.setEditing(trip.id, itemId, true);
    },
    20000,
    [itemId, trip.id],
  );
  useEffect(() => {
    return () => {
      if (itemId) void store.setEditing(trip.id, itemId, false);
    };
  }, [itemId, trip.id]);

  if (itemId && !item && items.length > 0) {
    return (
      <div className="screen center-fill">
        <b>삭제된 일정이에요</b>
        <button className="btn btn--soft" onClick={() => go(`/trip/${trip.id}`, true)}>
          일정으로 돌아가기
        </button>
      </div>
    );
  }

  const otherEditor = item ? editingByOther(item, me.uid, now) : null;
  const changedByOther = !!item && loadedFrom > 0 && item.updatedAt > loadedFrom + 1000 && item.updatedBy !== me.uid;

  function set<K extends keyof ItemInput>(key: K, value: ItemInput[K]) {
    setForm((f) => ({ ...f, [key]: value }));
  }

  async function runAnalyze(text: string) {
    if (!extractUrl(text)) {
      setStatus(text.trim() ? { kind: 'nolink' } : { kind: 'idle' });
      return;
    }
    const seq = ++analyzeSeq.current;
    setStatus({ kind: 'loading' });
    const result = await analyzeLink(text, trip.mapProvider);
    if (seq !== analyzeSeq.current) return;
    setStatus({ kind: 'done', result });
    setForm((f) => ({
      ...f,
      title: f.title || result.name,
      address: f.address || result.address,
      lat: f.lat ?? result.lat,
      lng: f.lng ?? result.lng,
      mapUrl: result.url ?? f.mapUrl,
      category: categoryTouched ? f.category : result.category,
    }));
  }

  function onLinkChange(text: string) {
    setLinkText(text);
    window.clearTimeout(debounce.current);
    debounce.current = window.setTimeout(() => void runAnalyze(text), 500);
  }

  function onPaste(e: ClipboardEvent<HTMLTextAreaElement>) {
    const text = e.clipboardData.getData('text');
    if (text) {
      e.preventDefault();
      setLinkText(text);
      void runAnalyze(text);
    }
  }

  async function pasteFromClipboard() {
    try {
      const text = await navigator.clipboard.readText();
      if (!text) return toast('클립보드가 비어 있어요');
      setLinkText(text);
      void runAnalyze(text);
    } catch {
      toast('붙여넣기 권한이 없어요. 입력칸을 길게 눌러 붙여넣어 주세요.');
    }
  }

  function setCategory(c: Category) {
    setCategoryTouched(true);
    setForm((f) => ({
      ...f,
      category: c,
      checkoutDate: c === 'stay' && !f.checkoutDate ? addDays(f.day, 1) : f.checkoutDate,
      checkoutTime: c === 'stay' && !f.checkoutTime ? '11:00' : f.checkoutTime,
    }));
  }

  function updateLink(i: number, patch: Partial<ItemLink>) {
    setForm((f) => ({ ...f, links: f.links.map((l, j) => (j === i ? { ...l, ...patch } : l)) }));
  }

  async function save(e?: FormEvent) {
    e?.preventDefault();
    const title = form.title.trim();
    if (!title) {
      toast('일정 이름을 입력해 주세요');
      return;
    }
    setSaving(true);
    const input: ItemInput = {
      ...form,
      title: title.slice(0, 60),
      address: form.address.trim().slice(0, 120),
      memo: form.memo.trim().slice(0, 500),
      links: form.links
        .map((l) => ({ label: l.label.trim() || '링크', url: l.url.trim() }))
        .filter((l) => /^https?:\/\//i.test(l.url))
        .slice(0, 5),
      checkoutDate: form.category === 'stay' ? form.checkoutDate : '',
      checkoutTime: form.category === 'stay' ? form.checkoutTime : '',
      endTime: form.category === 'stay' ? '' : form.endTime,
    };
    try {
      await store.saveItem(trip.id, itemId, input);
      void store.logActivity(trip.id, `‘${input.title}’ ${itemId ? '수정' : '추가'}`);
      ctx.setDay(input.day);
      back(`/trip/${trip.id}`);
    } catch (err) {
      console.error(err);
      toast('저장하지 못했어요');
      setSaving(false);
    }
  }

  async function remove() {
    if (!itemId || !window.confirm(`‘${form.title}’ 일정을 삭제할까요?`)) return;
    await store.deleteItem(trip.id, itemId);
    void store.logActivity(trip.id, `‘${form.title}’ 삭제`);
    go(`/trip/${trip.id}`, true);
  }

  const located = form.lat !== null && form.lng !== null;
  const isStay = form.category === 'stay';
  const result = status.kind === 'done' ? status.result : null;

  if (picking) {
    return (
      <MapPicker
        provider={trip.mapProvider}
        initial={located ? { lat: form.lat as number, lng: form.lng as number } : null}
        initialQuery={form.address || (trip.mapProvider === 'google' ? form.title : '')}
        centerQuery={trip.destination}
        onCancel={() => setPicking(false)}
        onDone={(ll: LatLng) => {
          setForm((f) => ({ ...f, lat: ll.lat, lng: ll.lng }));
          setPicking(false);
        }}
      />
    );
  }

  return (
    <div className="screen screen--white editor">
      <TopBar
        title={itemId ? '일정 수정' : '일정 추가'}
        backIcon="close"
        onBack={() => back(`/trip/${trip.id}`)}
        right={
          <button className="text-btn" onClick={() => save()} disabled={saving}>
            저장
          </button>
        }
      />

      <form className="form" onSubmit={save}>
        {otherEditor && (
          <div className="notice notice--pink">
            <Icon name="edit" size={16} />
            {memberName(trip, otherEditor)}님도 지금 이 일정을 편집 중이에요. 나중에 저장한 내용이 남아요.
          </div>
        )}
        {changedByOther && item && (
          <div className="notice">
            <Icon name="info" size={16} />
            <span>{memberName(trip, item.updatedBy)}님이 방금 이 일정을 수정했어요.</span>
            <button
              type="button"
              className="text-btn"
              onClick={() => {
                setForm(fromItem(item));
                setLoadedFrom(item.updatedAt);
              }}
            >
              새 내용 불러오기
            </button>
          </div>
        )}

        <div className="field">
          <label className="field-label" htmlFor="place-link">
            링크로 불러오기
          </label>
          <div className="link-row">
            <textarea
              id="place-link"
              className={`input input--link ${status.kind === 'loading' || result ? 'is-active' : ''}`}
              rows={linkText.includes('\n') ? 3 : 1}
              value={linkText}
              placeholder={trip.mapProvider === 'naver' ? 'https://naver.me/…' : 'https://maps.app.goo.gl/…'}
              onChange={(e) => onLinkChange(e.target.value)}
              onPaste={onPaste}
            />
            <button type="button" className="btn btn--outline" onClick={pasteFromClipboard}>
              <Icon name="clipboard" size={16} />
              붙여넣기
            </button>
          </div>
          <p className="hint">
            {PROVIDER_LABEL[trip.mapProvider]}에서 장소 → 공유 → 복사한 내용(또는 예약 사이트 링크)을 붙여넣으세요.
          </p>
        </div>

        {status.kind === 'loading' && (
          <div className="parse-card">
            <div className="spinner spinner--sm" aria-hidden="true" />
            장소 정보를 불러오는 중…
          </div>
        )}
        {status.kind === 'nolink' && <div className="parse-card parse-card--warn">링크를 찾지 못했어요. https:// 로 시작하는 주소를 넣어 주세요.</div>}
        {result && (
          <div className="parse-card">
            <div className={`parse-card__status ${result.lat !== null ? 'is-ok' : 'is-warn'}`}>
              <Icon name={result.lat !== null ? 'check' : 'info'} size={14} stroke={3} />
              {result.lat !== null
                ? `${providerName(result.provider)}에서 장소 정보를 불러왔어요`
                : `링크를 저장했어요. 위치는 아래 ‘지도에서 지정’으로 정해 주세요`}
            </div>
            {result.provider !== 'other' && result.provider !== trip.mapProvider && (
              <div className="parse-card__note">
                {trip.region === 'overseas' ? '해외' : '국내'} 여행이라 지도 표시·길찾기는 {PROVIDER_LABEL[trip.mapProvider]}로 해요. 붙여넣은 링크는 그대로 저장돼요.
              </div>
            )}
            {(result.name || result.address) && (
              <div className="parse-card__body">
                <b>{result.name || '(이름 없음)'}</b>
                {result.address && <span>{result.address}</span>}
              </div>
            )}
          </div>
        )}

        <div className="field">
          <label className="field-label" htmlFor="title">
            일정 이름
          </label>
          <input id="title" className="input" value={form.title} maxLength={60} placeholder="예: 협재해수욕장, 점심 – 고기국수" onChange={(e) => set('title', e.target.value)} />
        </div>

        <fieldset className="field">
          <legend className="field-label">
            종류 {!categoryTouched && result && <span className="badge badge--blue">자동</span>}
          </legend>
          <div className="chip-select">
            {CATEGORY_ORDER.map((c) => {
              const meta = CATEGORIES[c];
              const on = form.category === c;
              return (
                <button
                  type="button"
                  key={c}
                  aria-pressed={on}
                  className={`cat-chip ${on ? 'is-on' : ''}`}
                  style={on ? { borderColor: meta.color, background: meta.bg, color: meta.color } : undefined}
                  onClick={() => setCategory(c)}
                >
                  <Icon name={CATEGORY_ICON[c]} size={14} />
                  {meta.label}
                </button>
              );
            })}
          </div>
        </fieldset>

        <div className="field">
          <div className="field-label">날짜·시간</div>
          <label className="date-box date-box--row">
            <span>날짜</span>
            <select value={form.day} onChange={(e) => set('day', e.target.value)}>
              {!days.includes(form.day) && <option value={form.day}>{shortDate(form.day)} (기간 밖)</option>}
              {days.map((d, i) => (
                <option key={d} value={d}>
                  Day {i + 1} · {dayTabLabel(d)}
                </option>
              ))}
            </select>
          </label>
          <div className="grid-2">
            <label className="date-box">
              <span>{isStay ? '체크인' : '시작'}</span>
              <input type="time" value={form.time} onChange={(e) => set('time', e.target.value)} />
            </label>
            {isStay ? (
              <label className="date-box">
                <span>체크아웃 시간</span>
                <input type="time" value={form.checkoutTime} onChange={(e) => set('checkoutTime', e.target.value)} />
              </label>
            ) : (
              <label className="date-box">
                <span>끝 (선택)</span>
                <input type="time" value={form.endTime} onChange={(e) => set('endTime', e.target.value)} />
              </label>
            )}
          </div>
          {isStay && (
            <label className="date-box date-box--row">
              <span>체크아웃 날짜</span>
              <select value={form.checkoutDate} onChange={(e) => set('checkoutDate', e.target.value)}>
                {[...days, addDays(days[days.length - 1] ?? form.day, 1)]
                  .filter((d) => d > form.day)
                  .map((d) => (
                    <option key={d} value={d}>
                      {dayTabLabel(d)}
                    </option>
                  ))}
              </select>
            </label>
          )}
        </div>

        <div className="field">
          <div className="field-label">위치</div>
          <div className={`loc-row ${located ? 'is-set' : ''}`}>
            <Icon name="pin" size={18} />
            <span className="loc-row__text">{located ? '지도에 표시돼요' : '위치 없음 · 지도에 안 보여요'}</span>
            <button type="button" className="text-btn" onClick={() => setPicking(true)}>
              {located ? '바꾸기' : '지도에서 지정'}
            </button>
            {located && (
              <button type="button" className="text-btn text-btn--muted" onClick={() => setForm((f) => ({ ...f, lat: null, lng: null }))}>
                지우기
              </button>
            )}
          </div>
          <input className="input input--sm" value={form.address} placeholder="주소 (선택)" maxLength={120} onChange={(e) => set('address', e.target.value)} />
          {form.mapUrl && (
            <div className="saved-link">
              <Icon name="link" size={14} />
              <span>{form.mapUrl}</span>
              <button type="button" aria-label="지도 링크 지우기" className="icon-btn icon-btn--sm" onClick={() => set('mapUrl', '')}>
                <Icon name="close" size={14} />
              </button>
            </div>
          )}
        </div>

        <div className="field">
          <div className="field-label row-between">
            <span>추가 링크</span>
            <button
              type="button"
              className="text-btn"
              disabled={form.links.length >= 5}
              onClick={() => setForm((f) => ({ ...f, links: [...f.links, { label: isStay ? '예약 확인' : '예약 링크', url: '' }] }))}
            >
              <Icon name="plus" size={14} stroke={2.6} />
              링크 추가
            </button>
          </div>
          {form.links.length === 0 && <p className="hint" style={{ marginTop: 0 }}>예약 확인, 메뉴판 같은 링크를 더 붙일 수 있어요.</p>}
          {form.links.map((l, i) => (
            <div key={i} className="extra-link">
              <input className="input input--sm extra-link__label" value={l.label} placeholder="이름" maxLength={12} onChange={(e) => updateLink(i, { label: e.target.value })} />
              <input
                className="input input--sm extra-link__url"
                value={l.url}
                placeholder="https://"
                inputMode="url"
                onChange={(e) => updateLink(i, { url: e.target.value })}
              />
              <button type="button" className="icon-btn icon-btn--sm" aria-label="링크 삭제" onClick={() => setForm((f) => ({ ...f, links: f.links.filter((_, j) => j !== i) }))}>
                <Icon name="close" size={16} />
              </button>
            </div>
          ))}
        </div>

        <div className="field">
          <label className="field-label" htmlFor="memo">
            메모
          </label>
          <textarea id="memo" className="input input--memo" rows={3} value={form.memo} maxLength={500} onChange={(e) => set('memo', e.target.value)} />
        </div>

        {itemId && (
          <button type="button" className="danger-link" onClick={remove}>
            <Icon name="trash" size={16} />
            이 일정 삭제
          </button>
        )}

        <div className="bottom-bar">
          <button className="btn btn--primary btn--block" disabled={saving}>
            {itemId ? '저장' : `Day ${Math.max(1, days.indexOf(form.day) + 1)} 일정에 추가`}
          </button>
        </div>
      </form>
    </div>
  );
}
