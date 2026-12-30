import { useEffect, useRef, useState } from 'react';
import { Check, Link, Mic, MicOff, Video, VideoOff } from 'lucide-react';
import './CallPeople.css';

// ------------------------------------------------------------
// People in a 1:1 call's Participants list: whether each one's audio and
// video are on, and what the coach can do about the guest.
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
// Zoom. Remove asks first, since they can't come back to this call.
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

export function GuestActions({ name, muted, onMute, onRemove }) {
  const dialog = useRef(null);
  return (
    <div className="cpl__actions">
      {/* Stays in place once pressed, so Remove never slides under the pointer */}
      <button type="button" className="cpl__action" disabled={muted} onClick={onMute} aria-label={muted ? `${name} is muted` : `Mute ${name}`}>
        {muted ? 'Muted' : 'Mute'}
      </button>
      <button
        type="button"
        className="cpl__action cpl__action--remove"
        onClick={() => dialog.current.showModal()}
        aria-label={`Remove ${name}`}
      >
        Remove
      </button>
      <dialog className="cpl__dialog" ref={dialog} aria-label={`Remove ${name}?`}>
        <h2 className="cpl__dialog-title">Remove {name} from this call?</h2>
        <p className="cpl__dialog-text">They can’t rejoin unless you end the call for everyone and start it again.</p>
        <div className="cpl__dialog-actions">
          <button type="button" className="zm__secondary" autoFocus onClick={() => dialog.current.close()}>
            Cancel
          </button>
          <button type="button" className="zm__primary cpl__dialog-remove" onClick={onRemove}>
            Remove
          </button>
        </div>
      </dialog>
    </div>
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
