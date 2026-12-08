import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { Ban, Check, ChevronDown, ChevronLeft, ChevronRight, FileText, Film, MessageCircle, MoreHorizontal, Paperclip, Pin, Search, SmilePlus, Trash2, Users, X } from 'lucide-react';
import ConfirmDialog from '../components/ConfirmDialog';
import { useStudentBrand } from '../data/branding';
import { REACTIONS } from '../data/chatRooms';
import {
  FILES_MAX,
  PHOTOS_MAX,
  POST_MAX,
  approveFirst,
  approvePost,
  closeOutcome,
  audienceOf,
  canComment,
  canDelete,
  canPin,
  canTurnOffComments,
  canWrite,
  createComment,
  createPost,
  declinePost,
  deleteComment,
  deletePost,
  editPost,
  filesOf,
  fileTooBig,
  isStopped,
  isVideo,
  isWriter,
  keepPostFile,
  loadPostFile,
  markFeedSeen,
  mentionable,
  onFeedChange,
  outcomesFor,
  pickableContracts,
  postsFor,
  readPostPhoto,
  setApproveFirst,
  setCommentsOff,
  setPinned,
  setStopped,
  setStudentsPost,
  studentsPost,
  togglePostReaction,
} from '../data/feed';
import { mockAccount } from '../data/myPage';
import { posterOf } from '../data/team';
import { roomPath } from '../data/chatRooms';
import { startDm } from '../data/directChats';
import { Composer, Photo, ago } from './ChatParts';
import { MentionText, useMentions } from './Mentions';
import PersonCard from './PersonCard';
import { PersonContext, usePerson } from './personContext';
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
// ⋯ (the coach's only): Who can post? All students; All students, after
// I approve; or Only me (students have no box). Labels as Room info's.
// A post: who wrote it (the coach with the Creator tag), how long ago and,
// for the coach, who sees it ("All contracts", "Yoga batch +1"), then its text
// with links clickable and @names in orange. A long one shows its first eight lines, with See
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
// 📎 in the box attaches photos (up to 4), and videos or other files (up to
// 4, each up to 50 MB); pasting works too. Each shows small with ✕ to take
// it off. On a post photos show as a grid (Photos below), a click opens one
// large; a video plays in place; a file is a row that downloads it.
// @ and a name names someone who can see the post (Mentions.jsx), in the
// box, Edit and comments. A student named gets the Feed tab's dot; the
// coach named gets a line in the bell.
// Edit on the coach's own post changes who sees it too (All contracts ▾).
// The first 10 posts show; the next 10 come as the end of the list nears.
// A person's photo or name opens their card (PersonCard.jsx): Message, and
// on the coach's, for a student, Stop posting (or Allow posting). Stopped,
// they lose the box and can't comment; they still read and react.
// All students, after I approve (Who can post?, in the coach's ⋯):
// a student's new post says "Waiting for approval" to them, with nothing
// under it, and comes first in the coach's Feed with Decline and Approve.
// Decline asks first (Add a note, if they want one). The student then sees, on
// their own Feed, "Your post is live" or "<coach> didn't share your post
// this time" (Outcome below), until they close it. The coach's bell lists
// each post waiting (data/feedUpdates.js).
//
// student: the signed-in student, or null for the coach
// ------------------------------------------------------------

export default function FeedPosts({ student, preview = false, onOpenChat = null }) {
  const me = useMemo(
    () =>
      student
        ? { kind: 'student', id: student.id, name: student.name, photo: student.photo ?? null }
        : { kind: 'creator', id: 'creator', name: mockAccount.name, photo: null },
    [student],
  );
  const coach = !student;
  const brand = useStudentBrand();
  const load = () => ({ posts: postsFor(student), open: canWrite(me, student), outcomes: outcomesFor(student) });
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

  // A person's card (PersonCard.jsx), from their photo or name: Message,
  // and for the coach, Stop posting
  const [card, setCard] = useState(null);
  const [shown, setShown] = useState(PAGE); // posts drawn so far
  const people = useMemo(() => ({ me, student, open: (person, anchor) => setCard({ person, anchor }) }), [me, student]);
  const closeCard = useCallback(() => setCard(null), []);
  const messagePerson = () => {
    const id = startDm(me, student, card.person);
    setCard(null);
    if (!id) return;
    if (onOpenChat) onOpenChat(id);
    else window.location.href = preview ? `${roomPath(id)}?preview=1` : roomPath(id);
  };

  return (
    <PersonContext.Provider value={people}>
      <section className="fd" aria-label="Posts">
        {feed.outcomes.map((o) => (
          <Outcome key={o.id} outcome={o} brand={brand} />
        ))}
        {feed.open && <Write me={me} student={student} coach={coach} brand={brand} />}
        {feed.posts.length === 0 ? (
          <p className="fd-none">No posts yet</p>
        ) : (
          <ul className="fd-list">
            {feed.posts.slice(0, shown).map((post) => (
              <li key={post.id}>
                <Post post={post} me={me} coach={coach} brand={brand} />
              </li>
            ))}
            {feed.posts.length > shown && <More onShow={() => setShown((n) => n + PAGE)} />}
          </ul>
        )}
      </section>
      {card && (
        <PersonCard
          key={`${card.person.kind}-${card.person.id}`}
          person={card.person}
          anchor={card.anchor}
          me={me}
          student={student}
          brand={brand}
          onMessage={messagePerson}
          onClose={closeCard}
        >
          {coach && card.person.kind === 'student' && <StopButton person={card.person} me={me} />}
        </PersonCard>
      )}
    </PersonContext.Provider>
  );
}

// The next PAGE posts, as the end of the list comes near. Nothing to click
const PAGE = 10;

function More({ onShow }) {
  const end = useRef(null);
  useEffect(() => {
    const el = end.current;
    if (!el || typeof IntersectionObserver === 'undefined') return undefined;
    const seen = new IntersectionObserver((entries) => entries.some((e) => e.isIntersecting) && onShow(), { rootMargin: '600px 0px' });
    seen.observe(el);
    return () => seen.disconnect();
  }, [onShow]);
  return <li ref={end} className="fd-more" aria-hidden="true" />;
}

// Stop posting, or Allow posting, on a student's card (the coach's)
function StopButton({ person, me }) {
  const stopped = isStopped(person.id);
  return (
    <button
      type="button"
      className={`pcard__customer fd-stop ${stopped ? '' : 'fd-stop--off'}`}
      onClick={() => setStopped(person.id, !stopped, me)}
    >
      {stopped ? <Check size={17} aria-hidden="true" /> : <Ban size={17} aria-hidden="true" />}
      {stopped ? 'Allow posting' : 'Stop posting'}
    </button>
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
  const [photos, setPhotos] = useState([]);
  const [files, setFiles] = useState([]); // videos and other files
  const [error, setError] = useState('');
  const box = useRef(null);
  const file = useRef(null);
  const ready = text.trim().length > 0 || photos.length > 0 || files.length > 0;
  const full = photos.length >= PHOTOS_MAX && files.length >= FILES_MAX;
  const mention = useMentions({ box, text, setText, brand, people: () => mentionable(coach ? to : null, me, student) });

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
    setPhotos([]);
    setFiles([]);
    setError('');
    mention.reset();
    setOpen(false);
  };
  const [posting, setPosting] = useState(false);
  const post = async () => {
    if (!ready || posting) return;
    setPosting(true);
    const kept = await Promise.all(files.map(keepPostFile));
    setPosting(false);
    if (kept.includes(null)) {
      setError('That didn’t post. Try fewer or smaller files.');
      return;
    }
    if (createPost(me, text, { contractIds: to, student, photos, files: kept, mentions: mention.picked })) close();
    else setError('That didn’t post. Try fewer or smaller files.');
  };
  // Photos go in the grid; videos and anything else go below them
  const attach = async (list) => {
    setError('');
    const all = [...list];
    const pics = all.filter((f) => f.type.startsWith('image/'));
    const rest = all.filter((f) => !f.type.startsWith('image/'));
    const picRoom = PHOTOS_MAX - photos.length;
    const fileRoom = FILES_MAX - files.length;
    const big = rest.map(fileTooBig).find(Boolean);
    const fit = rest.filter((f) => !fileTooBig(f)).slice(0, fileRoom);
    const tooMany =
      pics.length > picRoom
        ? `Up to ${PHOTOS_MAX} photos on a post.`
        : rest.length - (big ? 1 : 0) > fileRoom
          ? `Up to ${FILES_MAX} files on a post.`
          : '';
    setFiles((now) => [...now, ...fit].slice(0, FILES_MAX));
    const results = await Promise.allSettled(pics.slice(0, picRoom).map(readPostPhoto));
    setPhotos((now) => [...now, ...results.filter((r) => r.status === 'fulfilled').map((r) => r.value)].slice(0, PHOTOS_MAX));
    const failed = results.find((r) => r.status === 'rejected');
    setError(big || (failed ? failed.reason.message : tooMany));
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
          onChange={mention.change}
          onPaste={(e) => {
            const pasted = [...e.clipboardData.files];
            if (pasted.length) {
              e.preventDefault();
              attach(pasted);
            }
          }}
          onKeyDown={(e) => {
            if (mention.keyDown(e)) return;
            if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) {
              e.preventDefault();
              post();
            } else if (e.key === 'Escape' && !ready) {
              close();
            }
          }}
        />
        {mention.pop}
      </div>
      {photos.length > 0 && (
        <ul className="fd-thumbs" aria-label="Photos">
          {photos.map((src, i) => (
            <li key={i} className="fd-thumb">
              <img src={src} alt="" />
              <button
                type="button"
                className="fd-thumb__x"
                aria-label="Remove photo"
                onClick={() => setPhotos((list) => list.filter((_, j) => j !== i))}
              >
                <X size={14} strokeWidth={2.6} aria-hidden="true" />
              </button>
            </li>
          ))}
        </ul>
      )}
      {files.length > 0 && (
        <ul className="fd-files fd-files--write" aria-label="Files">
          {files.map((f, i) => (
            <li key={i} className="fd-file">
              <FileIcon file={f} />
              <span className="fd-file__name">{f.name}</span>
              <span className="fd-file__size">{sizeOf(f.size)}</span>
              <button
                type="button"
                className="fd-file__x"
                aria-label={`Remove ${f.name}`}
                onClick={() => setFiles((list) => list.filter((_, j) => j !== i))}
              >
                <X size={15} strokeWidth={2.4} aria-hidden="true" />
              </button>
            </li>
          ))}
        </ul>
      )}
      {error && <p className="fd-write__error">{error}</p>}
      <div className="fd-write__bar">
        {coach && <Audience value={to} onChange={setTo} />}
        <button
          type="button"
          className="fd-menu__btn fd-write__photo"
          aria-label="Attach"
          title="Attach"
          disabled={full}
          onClick={() => file.current?.click()}
        >
          <Paperclip size={18} aria-hidden="true" />
        </button>
        <input
          ref={file}
          type="file"
          multiple
          hidden
          onChange={(e) => {
            attach(e.target.files);
            e.target.value = '';
          }}
        />
        <button type="button" className="fd-btn fd-btn--quiet fd-write__cancel" onClick={close}>
          Cancel
        </button>
        <button type="submit" className="fd-btn" disabled={!ready || posting}>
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

// ⋯: Who can post, one of three (the same radios as Room info's "Who
// can send messages?")
const WHO_POSTS = [
  { id: 'all', label: 'All students', students: true, approve: false },
  { id: 'approve', label: 'All students, after I approve', students: true, approve: true },
  { id: 'me', label: 'Only me', students: false, approve: false },
];

function FeedMenu() {
  const { open, setOpen, wrap } = usePopup();
  const on = studentsPost();
  const picked = !on ? 'me' : approveFirst() ? 'approve' : 'all';
  const pick = (o) => {
    setStudentsPost(o.students);
    setApproveFirst(o.approve);
  };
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
        <div className="fd-pop fd-menu__pop fd-who">
          <fieldset className="cri__choice">
            <legend className="cri__ask">Who can post?</legend>
            {WHO_POSTS.map((o) => (
              <label key={o.id} className="cri__option">
                <input type="radio" name="fd-who-posts" checked={picked === o.id} onChange={() => pick(o)} />
                <span className="cri__radio" aria-hidden="true" />
                {o.label}
              </label>
            ))}
          </fieldset>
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
  const [declining, setDeclining] = useState(false);
  const count = post.comments.length;
  const person = usePerson(post.by);

  // See more: only when the text runs past its first lines
  const textRef = useRef(null);
  const [long, setLong] = useState(false);
  const [more, setMore] = useState(false);
  useLayoutEffect(() => {
    const el = textRef.current;
    if (el && !more) setLong(el.scrollHeight > el.clientHeight + 1);
  }, [post.text, more, editing]);

  return (
    <article id={`post-${post.id}`} className={`fd-post ${post.pinnedAt ? 'fd-post--pinned' : ''} ${post.pending ? 'fd-post--waiting' : ''}`}>
      <header className="fd-post__head">
        {person ? (
          <span className="cmm-person fd-post__face" {...person} tabIndex={-1}>
            <Photo by={post.by} brand={brand} size={40} />
          </span>
        ) : (
          <Photo by={post.by} brand={brand} size={40} />
        )}
        <span className="fd-post__who">
          <span className="fd-post__name">
            <span className={person ? 'cmm-person fd-post__by' : undefined} {...(person ?? {})} aria-label={undefined}>
              {post.by.name}
            </span>
            {creator && <span className="cmm-msg__tag">Creator</span>}
          </span>
          <span className="fd-post__meta">
            {post.pending && <span className="fd-post__wait">Waiting for approval · </span>}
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
        {!(post.pending && coach) && <PostMenu post={post} me={me} onEdit={() => setEditing(true)} onDelete={() => setDeleting(true)} />}
      </header>

      {editing ? (
        <EditText
          text={post.text}
          to={post.by.kind === 'student' ? null : post.contractIds}
          photos={post.photos.length + filesOf(post).length > 0}
          brand={brand}
          people={(to) => mentionable(post.by.kind === 'student' ? post.contractIds : to, me)}
          onCancel={() => setEditing(false)}
          onSave={(text, to, mentions) => editPost(post.id, text, me, to, mentions) && setEditing(false)}
        />
      ) : (
        <>
          {post.text && (
            <p ref={textRef} className={`fd-post__text ${more ? '' : 'fd-post__text--clamp'}`} style={{ '--lines': LINES }}>
              <MentionText text={post.text} mentions={post.mentions} />
            </p>
          )}
          {long && !more && (
            <button type="button" className="fd-post__more" onClick={() => setMore(true)}>
              See more
            </button>
          )}
        </>
      )}

      {post.photos.length > 0 && <Photos photos={post.photos} />}
      {filesOf(post).length > 0 && <Files files={filesOf(post)} />}

      {post.pending ? (
        coach && (
          <div className="fd-post__foot fd-post__review">
            <button type="button" className="fd-btn fd-btn--quiet" onClick={() => setDeclining(true)}>
              Decline
            </button>
            <button type="button" className="fd-btn" onClick={() => approvePost(post.id, me)}>
              Approve
            </button>
          </div>
        )
      ) : (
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
      )}

      {talk && !post.pending && <Comments post={post} me={me} brand={brand} />}

      {declining && <Decline post={post} me={me} onCancel={() => setDeclining(false)} />}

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

// Decline: asks first. A note is there only when they want one: "Add a
// note" opens a small box for it. They hear, on their own Feed, that it
// wasn't shared this time (Outcome)
function Decline({ post, me, onCancel }) {
  const [writing, setWriting] = useState(false);
  const [note, setNote] = useState('');
  const first = post.by.name.split(/\s+/)[0];
  return (
    <ConfirmDialog
      title="Decline this post?"
      confirmLabel="Decline"
      danger
      form={writing}
      onCancel={onCancel}
      onConfirm={() => declinePost(post.id, me, writing ? note : '')}
    >
      {first} sees that you didn’t share it this time.
      {writing ? (
        <textarea
          className="fd-decline__note"
          rows={2}
          maxLength={300}
          value={note}
          placeholder={`A note for ${first}`}
          aria-label={`A note for ${first}`}
          autoFocus
          onChange={(e) => setNote(e.target.value)}
        />
      ) : (
        <button type="button" className="fd-post__more fd-decline__add" onClick={() => setWriting(true)}>
          Add a note
        </button>
      )}
    </ConfirmDialog>
  );
}

// What happened to a post that waited, for the student who wrote it, at
// the top of their Feed until they close it:
//   Your post is live.  View post                                    ✕
//   Harish Neel didn't share your post this time.  See your post    ✕
//   "Let's take this to a 1:1 call."                ← the coach's note
// View post scrolls to it; See your post shows what they wrote, so
// nothing they typed is lost.
function Outcome({ outcome: o, brand }) {
  const [showing, setShowing] = useState(false);
  const live = o.kind === 'approved';
  const view = () => {
    const el = document.getElementById(`post-${o.postId}`);
    el?.scrollIntoView({ behavior: 'smooth', block: 'center' });
    el?.classList.add('fd-post--flash');
    setTimeout(() => el?.classList.remove('fd-post--flash'), 1600);
  };
  return (
    <div className={`fd-out ${live ? 'fd-out--live' : ''}`} role="status">
      <p className="fd-out__line">
        {live ? 'Your post is live.' : `${mockAccount.name} didn’t share your post this time.`}{' '}
        {live ? (
          <button type="button" className="fd-post__more" onClick={view}>
            View post
          </button>
        ) : (
          <button type="button" className="fd-post__more" aria-expanded={showing} onClick={() => setShowing((x) => !x)}>
            {showing ? 'Hide your post' : 'See your post'}
          </button>
        )}
      </p>
      {o.note && (
        <p className="fd-out__note">
          <Photo by={{ kind: 'creator', id: 'creator', name: mockAccount.name }} brand={brand} size={20} />“{o.note}”
        </p>
      )}
      {showing && (
        <div className="fd-out__post">
          {o.text && <p className="fd-post__text">{o.text}</p>}
          {o.photos?.length > 0 && <Photos photos={o.photos} />}
        </div>
      )}
      <button type="button" className="fd-out__x" aria-label="Close" onClick={() => closeOutcome(o.id)}>
        <X size={16} aria-hidden="true" />
      </button>
    </div>
  );
}

// Changing a post in its place (and, on the coach's own, who sees it):
// Save (or Ctrl or ⌘ Enter) keeps
// it, Cancel (or Escape) leaves it as it was
function EditText({ text, to: was, photos, people, brand, onCancel, onSave }) {
  const [value, setValue] = useState(text);
  const [to, setTo] = useState(was ?? []);
  const box = useRef(null);
  const mention = useMentions({ box, text: value, setText: setValue, brand, people: () => people(to) });
  const sameTo = !was || (to.length === was.length && to.every((id) => was.includes(id)));
  const ready = (value.trim().length > 0 || photos) && (value !== text || !sameTo);
  const save = () => ready && onSave(value, was ? to : undefined, mention.picked);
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
        save();
      }}
    >
      <div className="fd-edit__box">
        <textarea
          ref={box}
          value={value}
          maxLength={POST_MAX}
          aria-label="Post"
          onChange={mention.change}
          onKeyDown={(e) => {
            if (mention.keyDown(e)) return;
            if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) {
              e.preventDefault();
              save();
            } else if (e.key === 'Escape') {
              onCancel();
            }
          }}
        />
        {mention.pop}
      </div>
      <div className="fd-edit__bar">
        {was && <Audience value={to} onChange={setTo} />}
        <button type="button" className="fd-btn fd-btn--quiet fd-write__cancel" onClick={onCancel}>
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
                  <CommentName by={c.by} />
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
                  <MentionText text={c.text} mentions={c.mentions} />
                </p>
                <Reactions item={c} me={me} small add={false} onReact={(emoji) => togglePostReaction(post.id, emoji, me, c.id)} />
              </div>
            </li>
          ))}
        </ul>
      )}
      {isStopped(me.id) && me.kind === 'student' ? null : canComment(post) ? (
        <Composer
          name={post.by.name}
          placeholder="Write a comment"
          brand={brand}
          people={() => mentionable(post.contractIds, me)}
          onSend={(text, mentions) => Boolean(createComment(post.id, me, text, mentions))}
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

// A comment's writer's name: opens their card, as on a post
function CommentName({ by }) {
  const person = usePerson(by);
  return (
    <span className={`fd-cmt__name ${person ? 'cmm-person fd-post__by' : ''}`} {...(person ?? {})} aria-label={undefined}>
      {by.name}
    </span>
  );
}

// ---------- Videos and files ----------
// A video plays in place; any other file is a row that downloads it
function Files({ files }) {
  const videos = files.filter(isVideo);
  const rest = files.filter((f) => !isVideo(f));
  return (
    <>
      {videos.map((f) => (
        <Video key={f.id} file={f} />
      ))}
      {rest.length > 0 && (
        <ul className="fd-files">
          {rest.map((f) => (
            <li key={f.id}>
              <FileRow file={f} />
            </li>
          ))}
        </ul>
      )}
    </>
  );
}

// The kept file, as a link the page can use while it's open
function useFileUrl(file) {
  const [url, setUrl] = useState(null);
  useEffect(() => {
    let made = null;
    let live = true;
    loadPostFile(file).then((blob) => {
      if (!live || !blob) return;
      made = URL.createObjectURL(blob);
      setUrl(made);
    });
    return () => {
      live = false;
      if (made) URL.revokeObjectURL(made);
    };
  }, [file.id]); // eslint-disable-line react-hooks/exhaustive-deps
  return url;
}

function Video({ file }) {
  const url = useFileUrl(file);
  return url ? (
    <video className="fd-video" src={url} controls preload="metadata" aria-label={file.name} />
  ) : (
    <div className="fd-files">
      <FileRow file={file} />
    </div>
  );
}

function FileRow({ file }) {
  const url = useFileUrl(file);
  const inside = (
    <>
      <FileIcon file={file} />
      <span className="fd-file__name">{file.name}</span>
      <span className="fd-file__size">{sizeOf(file.size)}</span>
    </>
  );
  return url ? (
    <a className="fd-file fd-file--link" href={url} download={file.name}>
      {inside}
    </a>
  ) : (
    <span className="fd-file">{inside}</span>
  );
}

function FileIcon({ file }) {
  const Icon = isVideo(file) ? Film : FileText;
  return (
    <span className="fd-file__icon" aria-hidden="true">
      <Icon size={17} />
    </span>
  );
}

const sizeOf = (bytes) => (bytes < 1024 * 1024 ? `${Math.max(1, Math.round(bytes / 1024))} KB` : `${(bytes / 1024 / 1024).toFixed(1)} MB`);

// ---------- Photos ----------
// One: the full width. Two: side by side. Three: one tall on the left,
// two on the right. Four: two by two. A click opens it large.
function Photos({ photos }) {
  const [shown, setShown] = useState(null); // which one is open large
  return (
    <>
      <div className={`fd-photos fd-photos--${photos.length}`}>
        {photos.map((src, i) => (
          <button key={i} type="button" className="fd-photos__one" aria-label={`Photo ${i + 1} of ${photos.length}`} onClick={() => setShown(i)}>
            <img src={src} alt="" />
          </button>
        ))}
      </div>
      {shown !== null && <Viewer photos={photos} start={shown} onClose={() => setShown(null)} />}
    </>
  );
}

// A photo, large, on a dark screen: ‹ › (and the arrow keys) between
// them; Escape, ✕ or a click outside closes it
function Viewer({ photos, start, onClose }) {
  const [i, setI] = useState(start);
  const many = photos.length > 1;
  const move = useCallback((d) => setI((x) => (x + d + photos.length) % photos.length), [photos.length]);
  useEffect(() => {
    const keys = (e) => {
      if (e.key === 'Escape') onClose();
      else if (e.key === 'ArrowLeft' && many) move(-1);
      else if (e.key === 'ArrowRight' && many) move(1);
    };
    document.addEventListener('keydown', keys);
    return () => document.removeEventListener('keydown', keys);
  }, [many, move, onClose]);
  return (
    <div className="fd-view" role="dialog" aria-label="Photo" onClick={(e) => e.target === e.currentTarget && onClose()}>
      <img src={photos[i]} alt="" />
      <button type="button" className="fd-view__btn fd-view__x" aria-label="Close" onClick={onClose}>
        <X size={20} aria-hidden="true" />
      </button>
      {many && (
        <>
          <button type="button" className="fd-view__btn fd-view__prev" aria-label="Previous photo" onClick={() => move(-1)}>
            <ChevronLeft size={22} aria-hidden="true" />
          </button>
          <button type="button" className="fd-view__btn fd-view__next" aria-label="Next photo" onClick={() => move(1)}>
            <ChevronRight size={22} aria-hidden="true" />
          </button>
          <span className="fd-view__n">
            {i + 1} / {photos.length}
          </span>
        </>
      )}
    </div>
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
