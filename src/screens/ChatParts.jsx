import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { ArrowUp, Reply, SmilePlus, Trash2 } from 'lucide-react';
import BrandMark from '../components/BrandMark';
import ConfirmDialog from '../components/ConfirmDialog';
import { StudentPhoto } from '../components/AcademyTop';
import { REACTIONS } from '../data/chatRooms';
import { MentionText, useMentions } from './Mentions';
import { usePerson } from './personContext';
import { posterOf } from '../data/team';

// ------------------------------------------------------------
// The parts a room and its replies share (CommunityMessages.jsx,
// ChatReplies.jsx): a message, the box to write in, and how times read.
//
// A message, as a bubble. Other people's on the left, in white, with their
// picture and name (each person's name in its own colour); yours on the
// right, in our soft orange, with no picture or name:
//
//   (PS) Priya Sharma                                    ← name, once
//        ╭───────────────────────────╮ [😊+]             ← on hover
//        │ Thanks Harish! Excited.   │
//        ╰───────────────────────────╯
//        [👍 3]  (HN) 2 replies  Last reply 3h ago     ← reactions, replies
//        11:40 am                                     ← once, under the group
//                                   ╭──────────────────╮
//                                   │ Welcome, Priya!  │   ← yours
//                                   ╰──────────────────╯
//                                              11:42 am
//
// Someone's messages within 5 minutes of each other join into one group:
// the name and picture on the first, the time under the last, and the
// corners between them tucked in. Hover a bubble for its own time.
//
// One click anywhere on the message opens its replies on the right (when
// it has some, or they may reply: data/chatRooms.js canReply); Enter does
// the same from the keyboard. On hover, a small React button beside the
// bubble opens the quick row of six; picking one adds yours, or takes it off.
// Under the bubble, each reaction with its count; yours in our orange tint,
// and clicking it takes yours off (or adds it). Then, when it has replies:
// the faces of up to three who replied, "2 replies" and when the last came.
// It opens the replies on the right. Under the group's last bubble, its
// time, and "· Reply" beside it while it has none yet (a click opens the
// replies, as the bubble does); every bubble also has ↩ Reply in its
// hover bar, beside React.
// The coach (onRemove given) also has 🗑 on hover: Delete asks first, then
// "Message removed" takes its place (data/chatRooms.js removeMessage).
//
// m: the message; followUp: under the same person's last one (no picture
// or name); last: the last of its group (its time shows under it); me ({ kind, id }); brand (the coach's logo)
// onReact(emoji); onOpen(): opens its replies (null in the replies panel,
// which shows them already); canReply: they may reply, so a click opens
// the replies even before there are any; onRemove(): the coach's 🗑, or
// null
// ------------------------------------------------------------

const FOLLOW_UP_MS = 5 * 60 * 1000;
const PHONE = '(max-width: 720px)';

export function Photo({ by, brand, size = 36 }) {
  return by.kind === 'creator' ? (
    <span className="cmm-msg__logo">
      <BrandMark brand={brand} size={size} />
    </span>
  ) : (
    <StudentPhoto student={by} size={size} />
  );
}

export function Message({ m, followUp = false, last = true, brand, me, onReact, onOpen = null, canReply = false, onRemove = null }) {
  const creator = m.by.kind === 'creator';
  // Yours sit on the right, in our soft orange, with no picture or name
  const mine = m.by.kind === posterOf(me).kind && m.by.id === posterOf(me).id;
  const time = messageTime(m.at);
  const [picking, setPicking] = useState(false);
  const [removing, setRemoving] = useState(false);
  const wrap = useRef(null);
  const reactions = Object.entries(m.reactions ?? {}).filter(([, people]) => people.length > 0);
  const replies = onOpen ? m.replies ?? [] : [];
  // Their photo and name open their card (PersonCard.jsx)
  const person = usePerson(m.by);
  // One click anywhere on it opens its replies, when there are some or
  // they may reply; not from its buttons or links, or while selecting text
  const opens = Boolean(onOpen) && (canReply || replies.length > 0);
  const click = (e) => {
    if (!opens || e.target.closest('a, button, dialog')) return;
    if (window.getSelection()?.toString()) return;
    onOpen();
  };

  // The quick row closes on a click outside, or Escape
  useEffect(() => {
    if (!picking) return undefined;
    const outside = (e) => !wrap.current?.contains(e.target) && setPicking(false);
    const esc = (e) => e.key === 'Escape' && setPicking(false);
    document.addEventListener('pointerdown', outside);
    document.addEventListener('keydown', esc);
    return () => {
      document.removeEventListener('pointerdown', outside);
      document.removeEventListener('keydown', esc);
    };
  }, [picking]);

  const classes = [
    'cmm-msg',
    mine ? 'cmm-msg--mine' : 'cmm-msg--theirs',
    followUp && 'cmm-msg--more',
    !last && 'cmm-msg--joined',
    picking && 'cmm-msg--picking',
    opens && 'cmm-msg--opens',
  ].filter(Boolean);

  return (
    <article
      ref={wrap}
      className={classes.join(' ')}
      onClick={click}
      tabIndex={opens ? 0 : undefined}
      onKeyDown={(e) => opens && e.key === 'Enter' && e.target === e.currentTarget && onOpen()}
    >
      {!mine && (
        <div className="cmm-msg__side">
          {followUp ? null : person ? (
            <span className="cmm-person" {...person} tabIndex={-1}>
              <Photo by={m.by} brand={brand} size={32} />
            </span>
          ) : (
            <Photo by={m.by} brand={brand} size={32} />
          )}
        </div>
      )}
      <div className="cmm-msg__body">
        {!followUp && !mine && (
          <p className="cmm-msg__head">
            <span
              className={`cmm-msg__who ${person ? 'cmm-person' : ''}`}
              style={{ color: nameColour(m.by) }}
              {...(person ?? {})}
              aria-label={undefined}
            >
              {m.by.name}
            </span>
            {creator && <span className="cmm-msg__tag">Creator</span>}
          </p>
        )}

        <div className="cmm-msg__row">
          {m.removed ? (
            <p className="cmm-msg__text cmm-msg__text--removed" title={time}>
              Message removed
            </p>
          ) : (
            <p className="cmm-msg__text" title={time}>
              <MentionText text={m.text} mentions={m.mentions} me={posterOf(me)} />
            </p>
          )}

          {!m.removed && (
            <div className="cmm-msg__bar" role="toolbar" aria-label="Message actions">
              <button
                type="button"
                className="cmm-msg__act"
                aria-label="React"
                aria-expanded={picking}
                title="React"
                onClick={() => setPicking((o) => !o)}
              >
                <SmilePlus size={17} aria-hidden="true" />
              </button>
              {opens && (
                <button type="button" className="cmm-msg__act" aria-label="Reply" title="Reply" onClick={onOpen}>
                  <Reply size={17} aria-hidden="true" />
                </button>
              )}
              {picking && (
                <div className="cmm-pick" role="group" aria-label="Pick a reaction">
                  {REACTIONS.map((emoji) => (
                    <button
                      key={emoji}
                      type="button"
                      className="cmm-pick__one"
                      onClick={() => {
                        onReact(emoji);
                        setPicking(false);
                      }}
                    >
                      {emoji}
                    </button>
                  ))}
                </div>
              )}
              {onRemove && (
                <button type="button" className="cmm-msg__act" aria-label="Delete message" title="Delete" onClick={() => setRemoving(true)}>
                  <Trash2 size={16} aria-hidden="true" />
                </button>
              )}
            </div>
          )}
        </div>

        {reactions.length > 0 && (
          <ul className="cmm-reacts" aria-label="Reactions">
            {reactions.map(([emoji, people]) => {
              const on = people.includes(me.id);
              return (
                <li key={emoji}>
                  <button
                    type="button"
                    className={`cmm-react ${on ? 'cmm-react--on' : ''}`}
                    aria-pressed={on}
                    aria-label={`${emoji} ${people.length}${on ? ', including you' : ''}`}
                    onClick={() => onReact(emoji)}
                  >
                    <span aria-hidden="true">{emoji}</span>
                    <span className="cmm-react__n">{people.length}</span>
                  </button>
                </li>
              );
            })}
          </ul>
        )}

        {replies.length > 0 && (
          <button type="button" className="cmm-replies" onClick={onOpen}>
            <span className="cmm-replies__faces" aria-hidden="true">
              {repliers(replies).map((by) => (
                <span key={`${by.kind}-${by.id}`} className="cmm-replies__face">
                  <Photo by={by} brand={brand} size={22} />
                </span>
              ))}
            </span>
            <span className="cmm-replies__n">
              {replies.length} {replies.length === 1 ? 'reply' : 'replies'}
            </span>
            <span className="cmm-replies__when">Last reply {ago(replies.at(-1).at)}</span>
          </button>
        )}

        {last && (
          <div className="cmm-msg__under">
            <time className="cmm-msg__time" dateTime={new Date(m.at).toISOString()}>
              {time}
            </time>
            {opens && replies.length === 0 && (
              <>
                <span aria-hidden="true">·</span>
                <button type="button" className="cmm-msg__reply" onClick={onOpen}>
                  Reply
                </button>
              </>
            )}
          </div>
        )}
      </div>

      {removing && (
        <ConfirmDialog
          title="Delete this message?"
          confirmLabel="Delete"
          danger
          onCancel={() => setRemoving(false)}
          onConfirm={() => {
            onRemove();
            setRemoving(false);
          }}
        >
          This can’t be undone.
        </ConfirmDialog>
      )}
    </article>
  );
}

// Each person's name in a room keeps one colour, so people are easy to tell
// apart; the coach's in our orange. All dark enough to read on white.
const NAME_COLOURS = ['#a51d52', '#1a5a92', '#1f6b35', '#6d3fb0', '#0f6a6a', '#8a5a00', '#b0306f', '#3f51b5'];
function nameColour(by) {
  if (by.kind === 'creator' || by.kind === 'team') return '#b4520c';
  const key = `${by.kind}-${by.id}`;
  let h = 0;
  for (const ch of key) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  return NAME_COLOURS[h % NAME_COLOURS.length];
}

// Up to three of the people who replied, newest first, one each
function repliers(replies) {
  const seen = new Map();
  for (const x of [...replies].reverse()) {
    const key = `${x.by.kind}-${x.by.id}`;
    if (!seen.has(key)) seen.set(key, x.by);
  }
  return [...seen.values()].slice(0, 3);
}

// "just now", "5 min ago", "3h ago", "2d ago", "3w ago"
export function ago(at, now = Date.now()) {
  const min = Math.floor((now - at) / 60_000);
  if (min < 1) return 'just now';
  if (min < 60) return `${min} min ago`;
  const h = Math.floor(min / 60);
  if (h < 24) return `${h}h ago`;
  const d = Math.floor(h / 24);
  if (d < 7) return `${d}d ago`;
  return `${Math.floor(d / 7)}w ago`;
}

// ---------- Writing ----------
// people, brand: @mentions (Mentions.jsx); onSend(text, mentions) then
export function Composer({ name, onSend, placeholder = null, autoFocus = true, people = null, brand = null }) {
  const [text, setText] = useState('');
  const box = useRef(null);
  const ready = text.trim().length > 0;
  const mention = useMentions({ box, text, setText, people, brand });

  // Grows with what's typed, up to its max-height (about six lines)
  useLayoutEffect(() => {
    const el = box.current;
    el.style.height = 'auto';
    el.style.height = `${el.scrollHeight}px`;
  }, [text]);

  useEffect(() => {
    if (autoFocus && !window.matchMedia(PHONE).matches) box.current?.focus();
  }, [autoFocus]);

  const submit = () => {
    if (!ready) return;
    if (onSend(text, mention.picked)) {
      setText('');
      mention.reset();
    }
    box.current?.focus();
  };

  return (
    <form
      className="cmm-write"
      onSubmit={(e) => {
        e.preventDefault();
        submit();
      }}
    >
      <div className="cmm-write__box">
        <textarea
          ref={box}
          rows={1}
          value={text}
          placeholder={placeholder ?? `Message ${name}`}
          aria-label={placeholder ?? `Message ${name}`}
          onChange={mention.change}
          onKeyDown={(e) => {
            if (mention.keyDown(e)) return;
            if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) {
              e.preventDefault();
              submit();
            }
          }}
        />
        <button type="submit" className="cmm-write__send" disabled={!ready} aria-label="Send">
          <ArrowUp size={18} strokeWidth={2.4} />
        </button>
        {mention.pop}
      </div>
    </form>
  );
}

// ---------- Time ----------
const dayStart = (t) => {
  const d = new Date(t);
  d.setHours(0, 0, 0, 0);
  return d.getTime();
};
const daysBetween = (a, b) => Math.round((dayStart(b) - dayStart(a)) / 86_400_000);

// "3:40 pm"
export function messageTime(at) {
  return new Date(at).toLocaleTimeString('en-IN', { hour: 'numeric', minute: '2-digit', hour12: true }).toLowerCase();
}

// In the list: "3:40 pm" today, then "Yesterday", "Monday", "29 Nov", "29 Nov 2025"
export function listTime(at, now) {
  const ago = daysBetween(at, now);
  if (ago <= 0) return messageTime(at);
  if (ago === 1) return 'Yesterday';
  if (ago < 7) return new Date(at).toLocaleDateString('en-GB', { weekday: 'long' });
  const sameYear = new Date(at).getFullYear() === new Date(now).getFullYear();
  return new Date(at).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', ...(sameYear ? {} : { year: 'numeric' }) });
}

// A day's pill: "Today", "Yesterday", "Mon, 7 Dec", "Mon, 7 Dec 2025"
export function dayLabel(at, now) {
  const ago = daysBetween(at, now);
  if (ago <= 0) return 'Today';
  if (ago === 1) return 'Yesterday';
  const sameYear = new Date(at).getFullYear() === new Date(now).getFullYear();
  return new Date(at)
    .toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short', ...(sameYear ? {} : { year: 'numeric' }) })
    .replace(/^(\w+)/, '$1,')
    .replace(',,', ',');
}

export function byDay(messages) {
  const now = Date.now();
  const days = [];
  for (const m of messages) {
    const key = dayStart(m.at);
    if (days.at(-1)?.key !== key) days.push({ key, label: dayLabel(m.at, now), messages: [] });
    days.at(-1).messages.push(m);
  }
  return days;
}

export const isFollowUp = (prev, m) =>
  Boolean(prev) &&
  Boolean(m) &&
  !(prev.replies?.length > 0) &&
  prev.by.kind === m.by.kind &&
  prev.by.id === m.by.id &&
  m.at - prev.at < FOLLOW_UP_MS;
