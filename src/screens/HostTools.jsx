import { X } from 'lucide-react';
import './HostTools.css';

// ------------------------------------------------------------
// Host tools, beside a 1:1 call or a group class: the one place the coach
// decides what everyone else can do.
//
//   ┌ Host tools ──────────────── ✕ ┐
//   │ Members can:                  │
//   │ Talk                   ( ●)   │
//   │ Start their video      ( ●)   │
//   │ Chat                   ( ●)   │
//   │ Share their screen     (● )   │
//   └───────────────────────────────┘
//
// Talk off is complete silence: it mutes everyone, and nobody can unmute
// until it's back on, except someone the coach lets talk (Participants).
// In Zoom those are two things (Mute all, and "Unmute themselves" off);
// the real product's switch does both.
//
// who:   'Members' or 'Guests'
// allow: { talk, video, chat, share }
// onSet(what, on)
// ------------------------------------------------------------

const TOOLS = [
  { id: 'talk', label: 'Talk', off: 'Everyone is muted. To let one person talk, open Participants.' },
  { id: 'video', label: 'Start their video', off: 'Everyone’s camera is off.' },
  { id: 'chat', label: 'Chat', off: 'Only you can send messages.' },
  { id: 'share', label: 'Share their screen', off: 'Only you can share.' },
];

export default function HostTools({ who, allow, onSet, onClose }) {
  return (
    <aside className="zm__panel ht" aria-labelledby="ht-title">
      <div className="zm__panel-head">
        <h2 className="zm__panel-title" id="ht-title">
          Host tools
        </h2>
        <button type="button" className="zm__icon" onClick={onClose} aria-label="Close host tools">
          <X size={16} aria-hidden="true" />
        </button>
      </div>
      <p className="ht__who">{who} can:</p>
      <ul className="ht__list">
        {TOOLS.map(({ id, label, off }) => (
          <li key={id}>
            <button
              type="button"
              role="switch"
              aria-checked={allow[id]}
              aria-describedby={allow[id] ? undefined : `ht-${id}-off`}
              className="ht__tool"
              onClick={() => onSet(id, !allow[id])}
            >
              {label}
              <span className="ht__switch" aria-hidden="true" />
            </button>
            {!allow[id] && (
              <p className="ht__off" id={`ht-${id}-off`}>
                {off}
              </p>
            )}
          </li>
        ))}
      </ul>
    </aside>
  );
}
