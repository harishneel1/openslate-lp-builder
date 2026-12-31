import { useEffect, useRef, useState } from 'react';
import { SmilePlus } from 'lucide-react';
import { EMOJIS, onExtrasChange, recentReactions, sendReaction } from '../data/webinarExtras';
import './Reactions.css'; // after ZoomMeetingPage.css, whose colours (.zm) it uses

// ------------------------------------------------------------
// Emoji reactions in a webinar. A viewer picks one from React in their
// toolbar (ReactButton), and it floats up over everyone's video for a few
// seconds (ReactionsLayer). The coach also sees how many people sent each:
//
//   👍 84   ❤️ 3
//
// Someone who taps 👍 five times still counts once.
// ------------------------------------------------------------

const FLOAT_MS = 4_000; // as long as rx-float in Reactions.css
const MOST = 30; // floating at once, however many arrive

export function ReactButton({ meetingKey, from }) {
  const [open, setOpen] = useState(false);
  const wrap = useRef(null);

  useEffect(() => {
    if (!open) return undefined;
    const onDown = (e) => {
      if (!wrap.current?.contains(e.target)) setOpen(false);
    };
    const onKey = (e) => {
      if (e.key !== 'Escape') return;
      setOpen(false);
      wrap.current?.querySelector('.zm__tool')?.focus();
    };
    document.addEventListener('pointerdown', onDown);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('pointerdown', onDown);
      document.removeEventListener('keydown', onKey);
    };
  }, [open]);

  return (
    <div className="rx-wrap" ref={wrap}>
      {open && (
        <div className="rx-pick" role="group" aria-label="Reactions">
          {EMOJIS.map(({ emoji, name }) => (
            <button
              key={emoji}
              type="button"
              className="rx-pick__one"
              aria-label={name}
              onClick={() => {
                sendReaction(meetingKey, from, emoji);
                setOpen(false);
              }}
            >
              {emoji}
            </button>
          ))}
        </div>
      )}
      <button type="button" className="zm__tool" aria-expanded={open} onClick={() => setOpen((o) => !o)}>
        <span className="zm__tool-icon">
          <SmilePlus size={20} aria-hidden="true" />
        </span>
        <span className="zm__tool-label">React</span>
      </button>
    </div>
  );
}

// Where one floats: its own place across, the same on every redraw
const across = (id) => parseInt(id.slice(0, 4), 36) % 100;

// counts: the coach's, with how many people sent each
export function ReactionsLayer({ meetingKey, counts = false }) {
  const [now, setNow] = useState(() => Date.now());
  const recent = recentReactions(meetingKey, now);
  const busy = recent.length > 0;

  useEffect(() => onExtrasChange(() => setNow(Date.now())), []);
  // Only while there are some: they come and go with time
  useEffect(() => {
    if (!busy) return undefined;
    const timer = setInterval(() => setNow(Date.now()), 250);
    return () => clearInterval(timer);
  }, [busy]);

  const floating = recent.filter((r) => now - r.at < FLOAT_MS).slice(-MOST);
  const totals = EMOJIS.map(({ emoji, name }) => ({
    emoji,
    name,
    people: new Set(recent.filter((r) => r.emoji === emoji).map((r) => r.from)).size,
  })).filter((t) => t.people > 0);

  return (
    <>
      <div className="rx" aria-hidden="true">
        {floating.map((r) => (
          <span key={r.id} className="rx__one" style={{ left: `${across(r.id)}%` }}>
            {r.emoji}
          </span>
        ))}
      </div>
      {counts && totals.length > 0 && (
        <ul className="rx-counts" aria-label="Reactions in the last 10 seconds">
          {totals.map((t) => (
            <li key={t.emoji} className="rx-counts__one">
              <span role="img" aria-label={t.name}>
                {t.emoji}
              </span>{' '}
              {t.people}
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
