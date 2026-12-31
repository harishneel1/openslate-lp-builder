import { useEffect, useRef, useState } from 'react';
import { Check, Link, Mic, MicOff, Search, Video, VideoOff, X } from 'lucide-react';
import { initials } from '../utils/initials';
import { roleOf } from '../utils/roomPeople';
import './CallPeople.css';

// ------------------------------------------------------------
// Participants in a 1:1 call or a group class: whether each one's audio
// and video are on, and what the coach can do about a guest.
//
//   ┌ Participants (2) ───────────── ✕ ┐
//   │ HN  Harish Neel (Host, me)  🎤 📷 │
//   │ PS  Priya Sharma            🎤 📷 │
//   │     [Mute] [Remove]               │
//   │ ───────────────────────────────── │
//   │ [       Copy invite link        ] │
//   └──────────────────────────────────┘
//
// Mute turns the guest's audio off; only they can turn it back on, as in
// Zoom. With Talk off (HostTools), Let them talk stands in its place.
// Remove asks first, since they can't come back to this meeting.
// Copy invite link is for a guest who can't find theirs: the same link
// they got when they booked.
// ------------------------------------------------------------

// muted, videoOn: leave one out and its icon isn't shown
export function AvStatus({ muted, videoOn }) {
  return (
    <span className="cpl__status">
      {muted !== undefined &&
        (muted ? <MicOff className="cpl__off" size={15} aria-label="Muted" /> : <Mic size={15} aria-label="Unmuted" />)}
      {videoOn !== undefined &&
        (videoOn ? <Video size={15} aria-label="Video on" /> : <VideoOff className="cpl__off" size={15} aria-label="Video off" />)}
    </span>
  );
}

// canTalk: they can unmute (Talk is on, or they were let talk while it's off)
// talkOn: the Talk switch (HostTools)
export function GuestActions({ name, noun = 'call', muted, canTalk = true, talkOn = true, onMute, onLetTalk, onRemove }) {
  const dialog = useRef(null);
  return (
    <div className="cpl__actions">
      {canTalk ? (
        // Stays in place once pressed, so Remove never slides under the pointer.
        // Let talk but still muted: Mute takes that back
        <button
          type="button"
          className="cpl__action"
          disabled={muted && talkOn}
          onClick={onMute}
          aria-label={muted && talkOn ? `${name} is muted` : `Mute ${name}`}
        >
          {muted && talkOn ? 'Muted' : 'Mute'}
        </button>
      ) : (
        <button type="button" className="cpl__action" onClick={onLetTalk} aria-label={`Let ${name} talk`}>
          Let them talk
        </button>
      )}
      <button
        type="button"
        className="cpl__action cpl__action--remove"
        onClick={() => dialog.current.showModal()}
        aria-label={`Remove ${name}`}
      >
        Remove
      </button>
      <RemoveDialog ref={dialog} name={name} noun={noun} onRemove={onRemove} />
    </div>
  );
}

// "Remove Priya from this call?" ref.current.showModal() opens it
export function RemoveDialog({ ref, name, noun, onRemove }) {
  return (
    <dialog className="cpl__dialog" ref={ref} aria-label={`Remove ${name}?`}>
      <h2 className="cpl__dialog-title">
        Remove {name} from this {noun}?
      </h2>
      <p className="cpl__dialog-text">They can’t rejoin unless you end the {noun} for everyone and start it again.</p>
      <div className="cpl__dialog-actions">
        <button type="button" className="zm__secondary" autoFocus onClick={() => ref.current.close()}>
          Cancel
        </button>
        <button type="button" className="zm__primary cpl__dialog-remove" onClick={onRemove}>
          Remove
        </button>
      </div>
    </dialog>
  );
}

// The Participants panel, the coach's and the guests' alike. The list
// scrolls; search shows once there are more than SEARCH_FROM people.
// people:     [{ id, name, host, me, muted, videoOn }], in the order shown
// actions(p): what goes under a person (the coach's GuestActions), or nothing
// noun:       what they're called: 'participant', or a webinar's 'viewer'
// note:       said under the list
// children:   the foot of the panel (CopyInvite)
const SEARCH_FROM = 10;

export function PeoplePanel({ people, actions, noun = 'participant', note, onClose, children }) {
  const title = `${noun[0].toUpperCase()}${noun.slice(1)}s`;
  const [text, setText] = useState('');
  const searchable = people.length > SEARCH_FROM;
  const query = searchable ? text.trim().toLowerCase() : '';
  const shown = query ? people.filter((p) => p.name.toLowerCase().includes(query)) : people;
  return (
    <aside className={`zm__panel cpl cpl--${noun}`} aria-labelledby="cpl-title">
      <div className="zm__panel-head">
        <h2 className="zm__panel-title" id="cpl-title">
          {title} ({people.length})
        </h2>
        <button type="button" className="zm__icon" onClick={onClose} aria-label={`Close ${noun}s`}>
          <X size={16} aria-hidden="true" />
        </button>
      </div>
      {searchable && (
        <label className="cpl__search">
          <Search size={15} aria-hidden="true" />
          <input
            type="search"
            value={text}
            onChange={(e) => setText(e.target.value)}
            placeholder={`Find a ${noun}`}
            aria-label={`Find a ${noun}`}
          />
        </label>
      )}
      <div className="cpl__scroll">
        <ul className="zm__people">
          {shown.map((p) => {
            const under = actions?.(p);
            return (
              <li key={p.id} className={under ? 'zm__person cpl__person' : 'zm__person'}>
                <span className={p.host ? 'zm__person-avatar' : 'zm__person-avatar zm__person-avatar--guest'} aria-hidden="true">
                  {initials(p.name)}
                </span>
                <span className="zm__person-name" title={p.name}>
                  {p.name} {roleOf(p) && <span className="zm__person-role">{roleOf(p)}</span>}
                </span>
                <AvStatus muted={p.muted} videoOn={p.videoOn} />
                {under}
              </li>
            );
          })}
        </ul>
        {query && shown.length === 0 && <p className="zm__panel-note">No one called “{text.trim()}” is here.</p>}
        {!query && note && <p className="zm__panel-note">{note}</p>}
      </div>
      {children}
    </aside>
  );
}

// Copies the guest's link. If the browser won't copy, shows it to copy by hand
export function CopyInvite({ link }) {
  const [state, setState] = useState('ready'); // 'ready' | 'copied' | 'blocked'
  const timer = useRef(null);
  useEffect(() => () => clearTimeout(timer.current), []);

  const copy = async () => {
    clearTimeout(timer.current);
    try {
      await navigator.clipboard.writeText(link);
      setState('copied');
      timer.current = setTimeout(() => setState('ready'), 2000);
    } catch {
      setState('blocked');
    }
  };

  return (
    <div className="cpl__invite">
      <button type="button" className="cpl__action cpl__copy" onClick={copy}>
        {state === 'copied' ? <Check size={16} aria-hidden="true" /> : <Link size={16} aria-hidden="true" />}
        <span role="status">{state === 'copied' ? 'Link copied' : 'Copy invite link'}</span>
      </button>
      {state === 'blocked' && (
        <label className="cpl__by-hand">
          Your browser didn’t allow copying. Copy the link from here:
          <input className="cpl__link" readOnly value={link} onFocus={(e) => e.target.select()} />
        </label>
      )}
    </div>
  );
}
