import { useEffect, useRef, useState } from 'react';
import { Ellipsis, Hand, Mic, MicOff } from 'lucide-react';
import { RemoveDialog } from './CallPeople';
import './ViewerTools.css'; // after ZoomMeetingPage.css, whose colours (.zm) it uses

// ------------------------------------------------------------
// What the coach does about a webinar's viewers (ZoomMeetingPage), and
// who's talking, which the viewers see too (JoinMeetingPage).
//
//   ✋ Priya Sharma and 2 more raised their hands.  [Allow to talk] [See all]
//   🎤 Priya Sharma can talk                                     [Mute]
//
// Allow to talk gives one viewer a microphone, off until they turn it on.
// Mute turns it off and takes it back: to talk again they raise their
// hand, or the coach allows them again.
// ------------------------------------------------------------

// As Zoom orders them: whoever can talk, then raised hands (the longest up
// first), then everyone else as they joined
export function sortViewers(viewers) {
  const rank = (p) => (p.mayTalk ? 0 : p.handAt ? 1 : 2);
  return [...viewers].sort((a, b) => rank(a) - rank(b) || (a.handAt && b.handAt ? a.handAt - b.handAt : 0));
}

// Over the coach's room while Participants is closed. hands: longest up first
export function HandsBar({ hands, onAllow, onSeeAll }) {
  const [first] = hands;
  if (!first) return null;
  const more = hands.length - 1;
  return (
    <div className="zm__alert" role="status">
      <span className="vt__line">
        <Hand size={16} className="vt__hand" aria-hidden="true" />
        <span>
          <strong>{first.name}</strong>
          {more > 0 ? ` and ${more} more raised their hands.` : ' raised their hand.'}
        </span>
      </span>
      <button type="button" className="zm__admit" onClick={() => onAllow(first.id)} aria-label={`Allow ${first.name} to talk`}>
        Allow to talk
      </button>
      <button type="button" className="zm__secondary zm__alert-more" onClick={onSeeAll}>
        See all
      </button>
    </div>
  );
}

// Viewers who can talk right now. onMute(id): the coach's; without it, a
// viewer's own page, which only names people whose mic is on
export function TalkingBar({ people, onMute = null }) {
  const shown = onMute ? people : people.filter((p) => !p.muted);
  if (shown.length === 0) return null;
  return (
    <ul className="vt__talking" aria-label="Viewers who can talk">
      {shown.map((p) => (
        <li key={p.id} className={p.muted ? 'vt__talker' : 'vt__talker vt__talker--on'}>
          {p.muted ? <MicOff size={14} aria-hidden="true" /> : <Mic size={14} aria-hidden="true" />}
          <span>
            {p.name}
            {p.muted ? ' can talk (mic off)' : '’s mic is on'}
          </span>
          {onMute && (
            <button type="button" className="vt__mute" onClick={() => onMute(p.id)} aria-label={`Mute ${p.name}`}>
              Mute
            </button>
          )}
        </li>
      ))}
    </ul>
  );
}

// A viewer's own controls, at the end of their line in the list, as in
// Zoom's: one small button when it's needed (Allow to talk for a raised
// hand, Mute for someone who can talk), and everything else in ⋯.
//
//   Priya Sharma      🎤  [Mute]  ⋯
//   Rahul Verma  ✋ [Allow to talk] ⋯   → Lower hand · Remove
//   Meena Iyer                    ⋯   → Allow to talk · Remove
export function ViewerActions({ viewer, onAllow, onMute, onLower, onRemove }) {
  const dialog = useRef(null);
  const askRemove = () => dialog.current.showModal();
  const { name, handAt, mayTalk } = viewer;
  return (
    <>
      {handAt && <Hand size={16} className="vt__hand" aria-label="Hand raised" />}
      {mayTalk ? (
        <button type="button" className="vt__act" onClick={onMute} aria-label={`Mute ${name}`}>
          Mute
        </button>
      ) : (
        handAt && (
          <button type="button" className="vt__act vt__act--main" onClick={onAllow} aria-label={`Allow ${name} to talk`}>
            Allow to talk
          </button>
        )
      )}
      <MoreMenu
        name={name}
        onAllow={!mayTalk && !handAt ? onAllow : null}
        onLower={handAt ? onLower : null}
        onRemove={askRemove}
      />
      <RemoveDialog ref={dialog} name={name} noun="webinar" onRemove={onRemove} />
    </>
  );
}

// ⋯ and its menu. The list scrolls, which would cut the menu off, so it's
// placed on the window beside the button, above it near the bottom.
// Scrolling, Esc or a click anywhere else closes it. onAllow, onLower:
// null leaves that one out.
const ITEM_HIGH = 34;

function MoreMenu({ name, onAllow, onLower, onRemove }) {
  const items = [
    onAllow && { label: 'Allow to talk', onSelect: onAllow },
    onLower && { label: 'Lower hand', onSelect: onLower },
    { label: 'Remove', danger: true, onSelect: onRemove },
  ].filter(Boolean);
  const [at, setAt] = useState(null); // where it's open, or null
  const wrap = useRef(null);
  const button = useRef(null);

  useEffect(() => {
    if (!at) return undefined;
    const close = () => setAt(null);
    const onDown = (e) => {
      if (!wrap.current?.contains(e.target)) close();
    };
    const onKey = (e) => {
      if (e.key !== 'Escape') return;
      close();
      button.current?.focus();
    };
    document.addEventListener('pointerdown', onDown);
    document.addEventListener('keydown', onKey);
    document.addEventListener('scroll', close, true);
    window.addEventListener('resize', close);
    return () => {
      document.removeEventListener('pointerdown', onDown);
      document.removeEventListener('keydown', onKey);
      document.removeEventListener('scroll', close, true);
      window.removeEventListener('resize', close);
    };
  }, [at]);

  const toggle = () => {
    if (at) return setAt(null);
    const box = button.current.getBoundingClientRect();
    const high = items.length * ITEM_HIGH + 14;
    const below = box.bottom + 4 + high <= window.innerHeight;
    return setAt({ top: below ? box.bottom + 4 : box.top - 4 - high, right: document.documentElement.clientWidth - box.right });
  };

  return (
    <span className="vt__more" ref={wrap}>
      <button
        type="button"
        className="zm__icon"
        ref={button}
        aria-haspopup="menu"
        aria-expanded={Boolean(at)}
        aria-label={`More for ${name}`}
        onClick={toggle}
      >
        <Ellipsis size={16} aria-hidden="true" />
      </button>
      {at && (
        <div className="vt__menu" role="menu" aria-label={name} style={at}>
          {items.map(({ label, danger, onSelect }) => (
            <button
              key={label}
              type="button"
              role="menuitem"
              className={danger ? 'vt__menu-item vt__menu-item--danger' : 'vt__menu-item'}
              style={{ height: ITEM_HIGH }}
              onClick={() => {
                setAt(null);
                onSelect();
              }}
            >
              {label}
            </button>
          ))}
        </div>
      )}
    </span>
  );
}
