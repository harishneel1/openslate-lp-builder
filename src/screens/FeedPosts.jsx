import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { Check, ChevronDown, MoreHorizontal, Search, SmilePlus, Users } from 'lucide-react';
import LinkedText from '../components/LinkedText';
import { useStudentBrand } from '../data/branding';
import { REACTIONS } from '../data/chatRooms';
import {
  POST_MAX,
  audienceOf,
  canWrite,
  createPost,
  onFeedChange,
  pickableContracts,
  postsFor,
  setStudentsPost,
  studentsPost,
  togglePostReaction,
} from '../data/feed';
import { mockAccount } from '../data/myPage';
import { posterOf } from '../data/team';
import { Photo, ago } from './ChatParts';
import './ChatRoomInfo.css';
import './FeedPosts.css';

// ------------------------------------------------------------
// The Feed's posts (data/feed.js), under the next class on the Feed
// (CommunityPage.jsx): a box to write in, then the posts, newest first.
//
//   ┌────────────────────────────────────────────┐
//   │ (HN) Write something                   ⋯   │  ← ⋯: the coach's only
//   └────────────────────────────────────────────┘
//   ┌────────────────────────────────────────────┐
//   │ (HN) Harish Neel  Creator                  │
//   │      2h ago · All contracts                │  ← who sees it: the coach's only
//   │ This week's practice…                      │
//   │ [🙏 2] [👍 1] [☺+]                          │
//   └────────────────────────────────────────────┘
//
// Writing: one click opens the box, with Cancel and Post; Ctrl or ⌘ Enter
// posts too. Escape, or Cancel, closes it while it's empty.
// The coach's box has All contracts ▾ beside Cancel: who sees the post.
// All contracts, or tick one or more of them, by name (ticking one takes
// All contracts off; taking the last off puts it back). Search contracts
// at the top finds one by its name. It's back to All contracts after each
// post. A student picks nothing: their post goes to their contracts, and
// with none they have no box.
// ⋯ (the coach's only): Students can post, a switch. Off, students have
// no box, and only the coach posts.
// A post: who wrote it (the coach with the Creator tag), how long ago and,
// for the coach, who sees it ("All contracts", "Yoga batch +1"), then its text
// with links clickable. A long one shows its first eight lines, with See
// more. Its reactions as in rooms (yours in our orange tint; a click adds
// or takes off yours), and ☺+ opens the quick row of six.
//
// student: the signed-in student, or null for the coach
// ------------------------------------------------------------

export default function FeedPosts({ student }) {
  const me = student
    ? { kind: 'student', id: student.id, name: student.name, photo: student.photo ?? null }
    : { kind: 'creator', id: 'creator', name: mockAccount.name, photo: null };
  const coach = !student;
  const brand = useStudentBrand();
  const load = () => ({ posts: postsFor(student), open: canWrite(me, student) });
  const [feed, setFeed] = useState(load);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(() => onFeedChange(() => setFeed(load())), [student?.id]);

  return (
    <section className="fd" aria-label="Posts">
      {feed.open && <Write me={me} student={student} coach={coach} brand={brand} />}
      {feed.posts.length === 0 ? (
        <p className="fd-none">No posts yet</p>
      ) : (
        <ul className="fd-list">
          {feed.posts.map((post) => (
            <li key={post.id}>
              <Post post={post} me={me} coach={coach} brand={brand} />
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

// A pop-up's open state, closing on a click outside its wrap or Escape
function usePopup() {
  const [open, setOpen] = useState(false);
  const wrap = useRef(null);
  useEffect(() => {
    if (!open) return undefined;
    const outside = (e) => !wrap.current?.contains(e.target) && setOpen(false);
    const esc = (e) => e.key === 'Escape' && setOpen(false);
    document.addEventListener('pointerdown', outside);
    document.addEventListener('keydown', esc);
    return () => {
      document.removeEventListener('pointerdown', outside);
      document.removeEventListener('keydown', esc);
    };
  }, [open]);
  return { open, setOpen, wrap };
}

// ---------- Writing ----------
function Write({ me, student, coach, brand }) {
  const [open, setOpen] = useState(false);
  const [text, setText] = useState('');
  const [to, setTo] = useState([]); // the coach's pick: [] for all contracts
  const box = useRef(null);
  const ready = text.trim().length > 0;

  // Grows with what's typed
  useLayoutEffect(() => {
    const el = box.current;
    if (!el) return;
    el.style.height = 'auto';
    el.style.height = `${el.scrollHeight}px`;
  }, [text, open]);

  useEffect(() => {
    if (open) box.current?.focus();
  }, [open]);

  const close = () => {
    setText('');
    setTo([]);
    setOpen(false);
  };
  const post = () => {
    if (ready && createPost(me, text, { contractIds: to, student })) close();
  };

  if (!open) {
    return (
      <div className="fd-write fd-write--shut">
        <button type="button" className="fd-write__open" onClick={() => setOpen(true)}>
          <Photo by={posterOf(me)} brand={brand} size={36} />
          <span className="fd-write__hint">Write something</span>
        </button>
        {coach && <FeedMenu />}
      </div>
    );
  }

  return (
    <form
      className="fd-write"
      onSubmit={(e) => {
        e.preventDefault();
        post();
      }}
    >
      <div className="fd-write__top">
        <Photo by={posterOf(me)} brand={brand} size={36} />
        <textarea
          ref={box}
          rows={2}
          value={text}
          maxLength={POST_MAX}
          placeholder="Write something"
          aria-label="Write something"
          onChange={(e) => setText(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) {
              e.preventDefault();
              post();
            } else if (e.key === 'Escape' && !ready) {
              close();
            }
          }}
        />
      </div>
      <div className="fd-write__bar">
        {coach && <Audience value={to} onChange={setTo} />}
        <button type="button" className="fd-btn fd-btn--quiet" onClick={close}>
          Cancel
        </button>
        <button type="submit" className="fd-btn" disabled={!ready}>
          Post
        </button>
      </div>
    </form>
  );
}

// All contracts ▾: who sees the post. All contracts, or any of them
function Audience({ value, onChange }) {
  const { open, setOpen, wrap } = usePopup();
  const [query, setQuery] = useState('');
  const contracts = pickableContracts();
  const picked = contracts.filter((c) => value.includes(c.id));
  const label = picked.length === 0 ? 'All contracts' : picked.length === 1 ? picked[0].title : `${picked.length} contracts`;
  const words = query.trim().toLowerCase();
  const shown = words ? contracts.filter((c) => c.title.toLowerCase().includes(words)) : contracts;
  const toggle = (id) => onChange(value.includes(id) ? value.filter((x) => x !== id) : [...value, id]);
  const show = (o) => {
    setQuery('');
    setOpen(o);
  };

  return (
    <span className="fd-aud" ref={wrap}>
      <button
        type="button"
        className={`fd-aud__btn ${picked.length ? 'fd-aud__btn--some' : ''}`}
        aria-haspopup="true"
        aria-expanded={open}
        onClick={() => show(!open)}
      >
        <Users size={15} aria-hidden="true" />
        <span className="fd-aud__label">{label}</span>
        <ChevronDown size={15} aria-hidden="true" />
      </button>
      {open && (
        <div className="fd-pop fd-aud__pop" role="group" aria-label="Who sees this">
          <label className="fd-aud__search">
            <Search size={15} aria-hidden="true" />
            <input
              type="search"
              value={query}
              placeholder="Search contracts"
              aria-label="Search contracts"
              autoFocus
              onChange={(e) => setQuery(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault();
                  if (shown.length === 1) toggle(shown[0].id);
                }
              }}
            />
          </label>
          {!words && (
            <>
              <button type="button" className="fd-aud__row" aria-pressed={value.length === 0} onClick={() => onChange([])}>
                <span className="fd-aud__tick fd-aud__tick--round">{value.length === 0 && <Check size={13} strokeWidth={3} />}</span>
                All contracts
              </button>
              <hr className="fd-pop__line" />
            </>
          )}
          <div className="fd-aud__list">
            {shown.map((c) => {
              const on = value.includes(c.id);
              return (
                <button key={c.id} type="button" className="fd-aud__row" aria-pressed={on} onClick={() => toggle(c.id)}>
                  <span className="fd-aud__tick">{on && <Check size={13} strokeWidth={3} />}</span>
                  <span className="fd-aud__name">{c.title}</span>
                </button>
              );
            })}
            {shown.length === 0 && <p className="fd-aud__none">No contracts match</p>}
          </div>
        </div>
      )}
    </span>
  );
}

// ⋯: Students can post
function FeedMenu() {
  const { open, setOpen, wrap } = usePopup();
  const on = studentsPost();
  return (
    <span className="fd-menu" ref={wrap}>
      <button
        type="button"
        className="fd-menu__btn"
        aria-label="Feed settings"
        aria-haspopup="true"
        aria-expanded={open}
        title="Feed settings"
        onClick={() => setOpen((o) => !o)}
      >
        <MoreHorizontal size={18} aria-hidden="true" />
      </button>
      {open && (
        <div className="fd-pop fd-menu__pop">
          <span className="fd-menu__row">
            <span id="fd-students-post">Students can post</span>
            <button
              type="button"
              role="switch"
              aria-checked={on}
              aria-labelledby="fd-students-post"
              className="cri__switch"
              onClick={() => setStudentsPost(!on)}
            >
              <span className="cri__switch-thumb" aria-hidden="true" />
            </button>
          </span>
        </div>
      )}
    </span>
  );
}

// ---------- A post ----------
const LINES = 8; // shown before See more

function Post({ post, me, coach, brand }) {
  const creator = post.by.kind === 'creator';
  const reactions = Object.entries(post.reactions ?? {}).filter(([, people]) => people.length > 0);

  // See more: only when the text runs past its first lines
  const textRef = useRef(null);
  const [long, setLong] = useState(false);
  const [more, setMore] = useState(false);
  useLayoutEffect(() => {
    const el = textRef.current;
    if (el && !more) setLong(el.scrollHeight > el.clientHeight + 1);
  }, [post.text, more]);

  return (
    <article className="fd-post">
      <header className="fd-post__head">
        <Photo by={post.by} brand={brand} size={40} />
        <span className="fd-post__who">
          <span className="fd-post__name">
            {post.by.name}
            {creator && <span className="cmm-msg__tag">Creator</span>}
          </span>
          <span className="fd-post__meta">
            <time dateTime={new Date(post.at).toISOString()} title={new Date(post.at).toLocaleString('en-IN')}>
              {when(post.at)}
            </time>
            {coach && <> · {audienceOf(post)}</>}
          </span>
        </span>
      </header>

      <p ref={textRef} className={`fd-post__text ${more ? '' : 'fd-post__text--clamp'}`} style={{ '--lines': LINES }}>
        <LinkedText text={post.text} />
      </p>
      {long && !more && (
        <button type="button" className="fd-post__more" onClick={() => setMore(true)}>
          See more
        </button>
      )}

      <div className="fd-post__foot">
        {reactions.map(([emoji, people]) => {
          const on = people.includes(me.id);
          return (
            <button
              key={emoji}
              type="button"
              className={`cmm-react ${on ? 'cmm-react--on' : ''}`}
              aria-pressed={on}
              aria-label={`${emoji} ${people.length}${on ? ', including you' : ''}`}
              onClick={() => togglePostReaction(post.id, emoji, me)}
            >
              <span aria-hidden="true">{emoji}</span>
              <span className="cmm-react__n">{people.length}</span>
            </button>
          );
        })}
        <ReactButton onPick={(emoji) => togglePostReaction(post.id, emoji, me)} />
      </div>
    </article>
  );
}

// ☺+ and its quick row of six, which closes on a click outside or Escape
function ReactButton({ onPick }) {
  const { open, setOpen, wrap } = usePopup();
  return (
    <span className="fd-react" ref={wrap}>
      <button
        type="button"
        className="fd-react__add"
        aria-label="React"
        aria-expanded={open}
        title="React"
        onClick={() => setOpen((o) => !o)}
      >
        <SmilePlus size={16} aria-hidden="true" />
      </button>
      {open && (
        <span className="cmm-pick fd-react__pick" role="group" aria-label="Pick a reaction">
          {REACTIONS.map((emoji) => (
            <button
              key={emoji}
              type="button"
              className="cmm-pick__one"
              onClick={() => {
                onPick(emoji);
                setOpen(false);
              }}
            >
              {emoji}
            </button>
          ))}
        </span>
      )}
    </span>
  );
}

// "just now", "5 min ago", "3h ago", "2d ago"; from a week, "29 Nov"
// ("29 Nov 2025" in another year)
function when(at, now = Date.now()) {
  if (now - at < 7 * 86_400_000) return ago(at, now);
  const sameYear = new Date(at).getFullYear() === new Date(now).getFullYear();
  return new Date(at).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', ...(sameYear ? {} : { year: 'numeric' }) });
}
