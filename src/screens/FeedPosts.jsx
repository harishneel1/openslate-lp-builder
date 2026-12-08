import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { Check, ChevronDown, MessageCircle, MoreHorizontal, Pin, Search, SmilePlus, Trash2, Users } from 'lucide-react';
import ConfirmDialog from '../components/ConfirmDialog';
import LinkedText from '../components/LinkedText';
import { useStudentBrand } from '../data/branding';
import { REACTIONS } from '../data/chatRooms';
import {
  POST_MAX,
  audienceOf,
  canComment,
  canDelete,
  canPin,
  canTurnOffComments,
  canWrite,
  createComment,
  createPost,
  deleteComment,
  deletePost,
  editPost,
  isWriter,
  markFeedSeen,
  onFeedChange,
  pickableContracts,
  postsFor,
  setCommentsOff,
  setPinned,
  setStudentsPost,
  studentsPost,
  togglePostReaction,
} from '../data/feed';
import { mockAccount } from '../data/myPage';
import { posterOf } from '../data/team';
import { Composer, Photo, ago } from './ChatParts';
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
//   │ [🙏 2] [👍 1] [☺+]              💬 2 comments │
//   ├────────────────────────────────────────────┤  ← a click opens them
//   │ (PS) Priya Sharma  1h ago                  │
//   │      Starting tomorrow…                    │
//   │ ( Write a comment                     (↑) )│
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
// or takes off yours), and ☺+ opens the quick row of six. Then Comment
// (or "3 comments"), which opens its comments under it: oldest first, each
// with its own reactions, then the rooms' box to write one. Whoever sees a
// post can comment, even when students can't post.
// ⋯ on a post: Pin to top (the coach), Edit (its writer, in place),
// Turn off comments and Delete (its writer or the coach; Delete asks
// first). With comments off, those there stay and the box gives way to
// "Comments are off"; with none, Comment is left out.
// Pinned posts come first, marked "Pinned"; a changed one says "Edited".
// A comment's writer or the coach can delete it (🗑 beside ☺, on hover).
// Opening the Feed marks every post seen: the Feed tab's dot goes.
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
  useEffect(() => {
    // Open, they've seen every post, and each new one as it comes
    markFeedSeen(me);
    return onFeedChange(() => {
      markFeedSeen(me);
      setFeed(load());
    });
  }, [student?.id]);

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
  const [talk, setTalk] = useState(false); // its comments, open under it
  const [editing, setEditing] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const count = post.comments.length;

  // See more: only when the text runs past its first lines
  const textRef = useRef(null);
  const [long, setLong] = useState(false);
  const [more, setMore] = useState(false);
  useLayoutEffect(() => {
    const el = textRef.current;
    if (el && !more) setLong(el.scrollHeight > el.clientHeight + 1);
  }, [post.text, more, editing]);

  return (
    <article className={`fd-post ${post.pinnedAt ? 'fd-post--pinned' : ''}`}>
      <header className="fd-post__head">
        <Photo by={post.by} brand={brand} size={40} />
        <span className="fd-post__who">
          <span className="fd-post__name">
            {post.by.name}
            {creator && <span className="cmm-msg__tag">Creator</span>}
          </span>
          <span className="fd-post__meta">
            {post.pinnedAt && (
              <span className="fd-post__pinned">
                <Pin size={12} strokeWidth={2.4} aria-hidden="true" /> Pinned ·{' '}
              </span>
            )}
            <time dateTime={new Date(post.at).toISOString()} title={new Date(post.at).toLocaleString('en-IN')}>
              {when(post.at)}
            </time>
            {post.editedAt && <> · Edited</>}
            {coach && <> · {audienceOf(post)}</>}
          </span>
        </span>
        <PostMenu post={post} me={me} onEdit={() => setEditing(true)} onDelete={() => setDeleting(true)} />
      </header>

      {editing ? (
        <EditText text={post.text} onCancel={() => setEditing(false)} onSave={(text) => editPost(post.id, text, me) && setEditing(false)} />
      ) : (
        <>
          <p ref={textRef} className={`fd-post__text ${more ? '' : 'fd-post__text--clamp'}`} style={{ '--lines': LINES }}>
            <LinkedText text={post.text} />
          </p>
          {long && !more && (
            <button type="button" className="fd-post__more" onClick={() => setMore(true)}>
              See more
            </button>
          )}
        </>
      )}

      <div className="fd-post__foot">
        <Reactions item={post} me={me} onReact={(emoji) => togglePostReaction(post.id, emoji, me)} />
        {(count > 0 || canComment(post)) && (
          <button
            type="button"
            className={`fd-post__talk ${talk ? 'fd-post__talk--on' : ''}`}
            aria-expanded={talk}
            onClick={() => setTalk((o) => !o)}
          >
            <MessageCircle size={16} aria-hidden="true" />
            {count === 0 ? 'Comment' : `${count} ${count === 1 ? 'comment' : 'comments'}`}
          </button>
        )}
      </div>

      {talk && <Comments post={post} me={me} brand={brand} />}

      {deleting && (
        <ConfirmDialog
          title="Delete this post?"
          confirmLabel="Delete"
          danger
          onCancel={() => setDeleting(false)}
          onConfirm={() => deletePost(post.id, me)}
        >
          {count > 0 ? 'Its comments go with it. ' : ''}This can’t be undone.
        </ConfirmDialog>
      )}
    </article>
  );
}

// Changing a post's text, in its place: Save (or Ctrl or ⌘ Enter) keeps
// it, Cancel (or Escape) leaves it as it was
function EditText({ text, onCancel, onSave }) {
  const [value, setValue] = useState(text);
  const box = useRef(null);
  const ready = value.trim().length > 0 && value !== text;
  useLayoutEffect(() => {
    const el = box.current;
    el.style.height = 'auto';
    el.style.height = `${el.scrollHeight}px`;
  }, [value]);
  useEffect(() => {
    const el = box.current;
    el.focus();
    el.setSelectionRange(el.value.length, el.value.length);
  }, []);
  return (
    <form
      className="fd-edit"
      onSubmit={(e) => {
        e.preventDefault();
        if (ready) onSave(value);
      }}
    >
      <textarea
        ref={box}
        value={value}
        maxLength={POST_MAX}
        aria-label="Post"
        onChange={(e) => setValue(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) {
            e.preventDefault();
            if (ready) onSave(value);
          } else if (e.key === 'Escape') {
            onCancel();
          }
        }}
      />
      <div className="fd-edit__bar">
        <button type="button" className="fd-btn fd-btn--quiet" onClick={onCancel}>
          Cancel
        </button>
        <button type="submit" className="fd-btn" disabled={!ready}>
          Save
        </button>
      </div>
    </form>
  );
}

// A post's or a comment's reactions, then ☺+
function Reactions({ item, me, onReact, small = false, add = true }) {
  const reactions = Object.entries(item.reactions ?? {}).filter(([, people]) => people.length > 0);
  if (!add && reactions.length === 0) return null;
  return (
    <span className={`fd-reacts ${small ? 'fd-reacts--small' : ''}`}>
      {reactions.map(([emoji, people]) => {
        const on = people.includes(me.id);
        return (
          <button
            key={emoji}
            type="button"
            className={`cmm-react ${on ? 'cmm-react--on' : ''}`}
            aria-pressed={on}
            aria-label={`${emoji} ${people.length}${on ? ', including you' : ''}`}
            onClick={() => onReact(emoji)}
          >
            <span aria-hidden="true">{emoji}</span>
            <span className="cmm-react__n">{people.length}</span>
          </button>
        );
      })}
      {add && <ReactButton onPick={onReact} />}
    </span>
  );
}

// ---------- Its comments ----------
// Oldest first, each with its writer, when, its text and reactions (☺+
// beside its time, on hover; always there on touch screens); then
// the box to write one (Enter sends, Shift Enter makes a new line). With
// comments off, a quiet line in its place.
function Comments({ post, me, brand }) {
  const [deleting, setDeleting] = useState(null); // the comment's id
  return (
    <section className="fd-cmts" aria-label="Comments">
      {post.comments.length > 0 && (
        <ul className="fd-cmts__list">
          {post.comments.map((c) => (
            <li key={c.id} className="fd-cmt">
              <Photo by={c.by} brand={brand} size={30} />
              <div className="fd-cmt__body">
                <p className="fd-cmt__head">
                  <span className="fd-cmt__name">{c.by.name}</span>
                  {c.by.kind === 'creator' && <span className="cmm-msg__tag">Creator</span>}
                  <time className="fd-cmt__time" dateTime={new Date(c.at).toISOString()} title={new Date(c.at).toLocaleString('en-IN')}>
                    {when(c.at)}
                  </time>
                  <span className="fd-cmt__react">
                    <ReactButton onPick={(emoji) => togglePostReaction(post.id, emoji, me, c.id)} />
                    {canDelete(c, me) && (
                      <button type="button" className="fd-react__add fd-cmt__delete" aria-label="Delete comment" title="Delete" onClick={() => setDeleting(c.id)}>
                        <Trash2 size={14} aria-hidden="true" />
                      </button>
                    )}
                  </span>
                </p>
                <p className="fd-cmt__text">
                  <LinkedText text={c.text} />
                </p>
                <Reactions item={c} me={me} small add={false} onReact={(emoji) => togglePostReaction(post.id, emoji, me, c.id)} />
              </div>
            </li>
          ))}
        </ul>
      )}
      {canComment(post) ? (
        <Composer
          name={post.by.name}
          placeholder="Write a comment"
          onSend={(text) => Boolean(createComment(post.id, me, text))}
        />
      ) : (
        <p className="fd-cmts__off">Comments are off</p>
      )}
      {deleting && (
        <ConfirmDialog
          title="Delete this comment?"
          confirmLabel="Delete"
          danger
          onCancel={() => setDeleting(null)}
          onConfirm={() => {
            deleteComment(post.id, deleting, me);
            setDeleting(null);
          }}
        >
          This can’t be undone.
        </ConfirmDialog>
      )}
    </section>
  );
}

// ⋯ on a post: what they may do with it. Pin to top (the coach), Edit (its
// writer), Turn off comments (either), Delete (either, in red, after
// asking). Left out when there's nothing for them.
function PostMenu({ post, me, onEdit, onDelete }) {
  const { open, setOpen, wrap } = usePopup();
  const items = [
    canPin(me) && { label: post.pinnedAt ? 'Unpin' : 'Pin to top', run: () => setPinned(post.id, !post.pinnedAt, me) },
    isWriter(post, me) && { label: 'Edit', run: onEdit },
    canTurnOffComments(post, me) && {
      label: post.commentsOff ? 'Turn on comments' : 'Turn off comments',
      run: () => setCommentsOff(post.id, !post.commentsOff, me),
    },
    canDelete(post, me) && { label: 'Delete', run: onDelete, danger: true },
  ].filter(Boolean);
  if (items.length === 0) return null;
  return (
    <span className="fd-menu fd-post__menu" ref={wrap}>
      <button
        type="button"
        className="fd-menu__btn"
        aria-label="Post options"
        aria-haspopup="true"
        aria-expanded={open}
        title="Post options"
        onClick={() => setOpen((o) => !o)}
      >
        <MoreHorizontal size={18} aria-hidden="true" />
      </button>
      {open && (
        <div className="fd-pop fd-menu__pop" role="menu">
          {items.map(({ label, run, danger }) => (
            <button
              key={label}
              type="button"
              role="menuitem"
              className={`fd-aud__row ${danger ? 'fd-aud__row--danger' : ''}`}
              onClick={() => {
                setOpen(false);
                run();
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
