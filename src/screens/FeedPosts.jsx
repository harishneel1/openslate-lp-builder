import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  ArrowUp,
  Ban,
  Check,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  FileText,
  Film,
  Lock,
  MessageCircle,
  MoreHorizontal,
  Paperclip,
  Pin,
  Search,
  Smile,
  SmilePlus,
  Trash2,
  Users,
  X,
} from 'lucide-react';
import ConfirmDialog from '../components/ConfirmDialog';
import { useStudentBrand } from '../data/branding';
import { REACTIONS } from '../data/chatRooms';
import {
  FILES_MAX,
  PHOTOS_MAX,
  POST_MAX,
  approvePost,
  audienceNames,
  canComment,
  canDelete,
  canDeleteComment,
  canPin,
  canTurnOffComments,
  canWrite,
  closeOutcome,
  createComment,
  createPost,
  declinePost,
  deleteComment,
  deletePost,
  editPost,
  filesOf,
  fileTooBig,
  isLockedOut,
  isStopped,
  isVideo,
  isWriter,
  keepPostFile,
  loadPostFile,
  markFeedSeen,
  mentionable,
  onFeedChange,
  onFeedFocus,
  outcomesFor,
  pickableContracts,
  postsFor,
  readPostPhoto,
  setCommentsOff,
  setPinned,
  setStopped,
  takeFeedFocus,
  togglePostReaction,
} from '../data/feed';
import { mockAccount } from '../data/myPage';
import { posterOf, useMember } from '../data/team';
import { roomPath } from '../data/chatRooms';
import { startDm } from '../data/directChats';
import { customerOf } from '../data/customers';
import { Photo, ago } from './ChatParts';
import { MentionText, useMentions } from './Mentions';
import PersonCard from './PersonCard';
import { say, sayIf } from './communityToast';
import { PersonContext, usePerson } from './personContext';
import './ChatRoomInfo.css';
import './FeedPosts.css';

// ------------------------------------------------------------
// The Feed's posts (data/feed.js), under the next class on the Feed
// (CommunityPage.jsx): a box to write in, then the posts, newest first.
//
//   ┌────────────────────────────────────────────┐
//   │ (HN) Write something                       │
//   └────────────────────────────────────────────┘
//   ┌────────────────────────────────────────────┐
//   │ (HN) Harish Neel  Creator                  │
//   │      2h ago · Yoga for complete… +1        │  ← who sees it: the coach's only
//   │ This week's practice…                      │
//   │ [🙏 2] [👍 1] [☺+]              💬 2 comments │
//   ├────────────────────────────────────────────┤  ← closed: a preview (below)
//   │░(PS) ╭ Priya Sharma ───────────────╮░░░░░░░│
//   │░     │ Starting tomorrow…          │░░░░░░░│
//   │░     ╰─────────────────────────────╯░░░░░░░│
//   │░     2m · Reply                     ░░░░░░░│
//   │░( Write a comment                     (↑) )░│
//   └────────────────────────────────────────────┘
//
// Writing: one click opens the box, with Cancel and Post (only Post
// posts; Enter is a new line). Escape, or Cancel, closes it while it's empty.
// The coach's box has All contracts ▾ beside Cancel: who sees the post.
// All contracts, or tick one or more of them, by name (ticking one takes
// All contracts off; taking the last off puts it back). Search contracts
// at the top finds one by its name. It's back to All contracts after each
// post. A student picks nothing: their post goes to their contracts, and
// with none they have no box. A student the coach blocked sees the box
// greyed and locked: "You can't post right now".
// Who can post is set by the Feed's greeting (WhoCanPost.jsx).
// A post: who wrote it (the coach with the Creator tag), how long ago and,
// for the coach, who sees it: "All contracts", or the first contract's
// first three words and "+1"; pointing at it lists every contract whole.
// Then its text, with links (google.com too) clickable and @names in
// orange. A long one shows its first eight lines, with Show more, then
// Show less. Its reactions as in rooms (yours in our orange tint; a click
// adds or takes off yours), and ☺+ opens the quick row of six. Then
// Comment (or "3 comments"), which opens its comments under it, on a
// light grey band: first the box to write a new one, then the comments,
// newest first, each a grey bubble with the name in bold, then "2m ·
// Reply" and its reactions under it; Reply opens a small box under that
// comment, and replies sit under it, oldest first, one level deep (Its
// comments, below). Whoever sees a post can comment,
// even when students can't post; a blocked student sees the box locked
// ("You can't comment right now"), on their own posts too.
// ⋯ on a post: Pin to top (the coach), Edit (its writer: the same box as
// a new post, with its photos and files), Turn off comments and Delete
// (its writer or the coach; Delete asks first). With comments off, those
// there stay and the box gives way to "Comments are off"; with none,
// Comment is left out.
// Pinned posts come first, marked "Pinned"; a changed one says "Edited".
// A comment can be deleted by its writer, the coach, or whoever wrote the
// post (🗑 beside ☺, on hover).
// Opening the Feed marks every post seen: the Feed tab's dot goes.
// 📎 in the box attaches photos (up to 10), and videos or other files (up
// to 4, each up to 50 MB); pasting works too. Photos show small, numbered
// in order: drag one to move it, click one to see it large, ✕ takes it
// off. On a post photos show as a grid (Photos below), a click opens one
// large; a video plays in place; a file is a row that downloads it.
// @ and a name names someone who can see the post (Mentions.jsx), in the
// box, Edit and comments. A student named gets the Feed tab's dot; the
// coach named gets a line in the bell. A line in the bell opens the Feed
// at that post or comment, tinted for a moment.
// The first 10 posts show; Load more brings the next 10.
// A person's photo or name opens their card (PersonCard.jsx): Message, and
// on the coach's, for a student, their name opens their Customers page
// (inside the app) on View profile, and, for the owner (not team
// members), the card's foot holds "Block from posting & commenting",
// which asks first in a pop-up; blocked, the foot says "Can't post or
// comment" beside Unblock. Blocked, they can't post or comment (their own
// posts too), and still read, react and message the coach.
// All students, after I approve (Who can post?): a student's new post says
// "Waiting for approval" to them, with nothing under it; the coach
// approves or declines it on Pending (PendingPosts.jsx). The student then
// sees, on their own Feed, "Your post is live" or "<coach> didn't share
// your post this time" (Outcome below), until they close it.
//
// student: the signed-in student, or null for the coach
// onOpenCustomer(id): inside the app, open a customer's page, or null
// ------------------------------------------------------------

export default function FeedPosts({ student, preview = false, onOpenChat = null, onOpenCustomer = null, children = null }) {
  const me = useMemo(
    () =>
      student
        ? { kind: 'student', id: student.id, name: student.name, photo: student.photo ?? null }
        : { kind: 'creator', id: 'creator', name: mockAccount.name, photo: null },
    [student],
  );
  const coach = !student;
  const brand = useStudentBrand();
  const load = () => ({
    posts: postsFor(student),
    open: canWrite(me, student),
    locked: isLockedOut(me, student),
    outcomes: outcomesFor(student),
  });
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
  // and for the coach, their Customers page and Block (the owner's)
  const [card, setCard] = useState(null);
  const [shown, setShown] = useState(PAGE); // posts drawn so far
  const people = useMemo(() => ({ me, student, open: (person, anchor) => setCard({ person, anchor }) }), [me, student]);
  const closeCard = useCallback(() => setCard(null), []);
  const member = useMember(); // a team member: no Block
  const managing = card && coach && card.person.kind === 'student';
  const customer = managing && onOpenCustomer ? customerOf(card.person) : null;
  const viewCustomer = customer
    ? () => {
        setCard(null);
        onOpenCustomer(customer.id);
      }
    : null;
  const messagePerson = () => {
    const id = startDm(me, student, card.person);
    setCard(null);
    if (!id) return;
    if (onOpenChat) onOpenChat(id);
    else window.location.href = preview ? `${roomPath(id)}?preview=1` : roomPath(id);
  };

  // From the bell: the post (or comment) to go to, drawn first when it's
  // further down than Load more has reached
  const [focus, setFocus] = useState(null); // { postId, commentId, n }
  useEffect(() => {
    const take = () => {
      const target = takeFeedFocus();
      if (target?.postId) setFocus({ ...target, n: Date.now() });
    };
    take();
    return onFeedFocus(take);
  }, []);
  useEffect(() => {
    if (!focus) return;
    const at = feed.posts.findIndex((p) => p.id === focus.postId);
    if (at >= shown) setShown(Math.ceil((at + 1) / PAGE) * PAGE);
  }, [focus]); // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <PersonContext.Provider value={people}>
      <section className="fd" aria-label="Posts">
        {feed.outcomes.map((o) => (
          <Outcome key={o.id} outcome={o} brand={brand} />
        ))}
        {feed.open ? (
          <Write me={me} student={student} coach={coach} brand={brand} />
        ) : (
          feed.locked && <LockedWrite me={me} brand={brand} />
        )}
        {children /* under the box: the coach's posts waiting (CommunityPage.jsx) */}
        {feed.posts.length === 0 ? (
          <p className="fd-none">No posts yet</p>
        ) : (
          <>
            <ul className="fd-list">
              {feed.posts.slice(0, shown).map((post) => (
                <li key={post.id}>
                  <Post post={post} me={me} coach={coach} brand={brand} focus={focus?.postId === post.id ? focus : null} />
                </li>
              ))}
            </ul>
            {feed.posts.length > shown && (
              <button type="button" className="fd-loadmore" onClick={() => setShown((n) => n + PAGE)}>
                Load more
              </button>
            )}
          </>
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
          onViewCustomer={viewCustomer}
          onClose={closeCard}
          footer={managing && !member ? <BlockRow person={card.person} me={me} /> : null}
        />
      )}
    </PersonContext.Provider>
  );
}

// Posts drawn at a time: the first ones, then each Load more
const PAGE = 10;

// Scrolls a post or comment to the middle of the screen, and tints it
// our orange for a moment (FeedPosts.css, fd-hit)
function highlight(el) {
  if (!el) return;
  const still = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
  el.scrollIntoView({ behavior: still ? 'auto' : 'smooth', block: 'center' });
  el.classList.remove('fd-hit');
  void el.offsetWidth; // starts the tint again when it's already there
  el.classList.add('fd-hit');
  el.addEventListener('animationend', () => el.classList.remove('fd-hit'), { once: true });
}

// The foot of a student's card (the owner's). Not blocked: a quiet
// "Block from posting & commenting", which asks first in a pop-up.
// Blocked: one grey strip, "⊘ Blocked" in bold over "Can't post or
// comment" in grey, with Unblock beside both, which happens at once (nothing is lost, and Block is right there
// again).
function BlockRow({ person, me }) {
  const [asking, setAsking] = useState(false);
  const blocked = isStopped(person.id);
  const first = person.name.split(/\s+/)[0];
  const block = () => {
    setAsking(false);
    sayIf(setStopped(person.id, true, me), `${first} is blocked from posting and commenting`);
  };
  const unblock = () => sayIf(setStopped(person.id, false, me), `${first} is unblocked`);
  return blocked ? (
    <div className="fd-block fd-block--on">
      <span className="fd-block__state">
        <Ban size={16} aria-hidden="true" />
        <span className="fd-block__words">
          <span className="fd-block__title">Blocked</span>
          <span className="fd-block__sub">Can’t post or comment</span>
        </span>
      </span>
      <button type="button" className="fd-block__undo" onClick={unblock}>
        Unblock
      </button>
    </div>
  ) : (
    <>
      <button type="button" className="fd-block fd-block__btn" onClick={() => setAsking(true)}>
        <Ban size={16} aria-hidden="true" />
        Block from posting & commenting
      </button>
      {asking && (
        <ConfirmDialog
          title={`Block ${first} from posting and commenting?`}
          confirmLabel="Block"
          danger
          onCancel={() => setAsking(false)}
          onConfirm={block}
        >
          {first} won’t be able to post or comment, even on their own posts. {first} can still see posts, react and message you.
        </ConfirmDialog>
      )}
    </>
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

// A box grows with what's typed
function useGrow(box, text) {
  useLayoutEffect(() => {
    const el = box.current;
    if (!el) return;
    el.style.height = 'auto';
    el.style.height = `${el.scrollHeight}px`;
  }, [box, text]);
}

// ---------- Writing ----------
// Shut, one line; a click opens the box (PostBox)
function Write({ me, student, coach, brand }) {
  const [open, setOpen] = useState(false);
  if (open) return <PostBox me={me} student={student} coach={coach} brand={brand} onDone={() => setOpen(false)} />;
  return (
    <div className="fd-write fd-write--shut">
      <button type="button" className="fd-write__open" onClick={() => setOpen(true)}>
        <Photo by={posterOf(me)} brand={brand} size={36} />
        <span className="fd-write__hint">Write something</span>
      </button>
    </div>
  );
}

// A blocked student: the box, greyed and locked
function LockedWrite({ me, brand }) {
  return (
    <div className="fd-write fd-write--shut fd-write--locked" aria-disabled="true">
      <span className="fd-write__open">
        <Photo by={posterOf(me)} brand={brand} size={36} />
        <span className="fd-write__hint">
          <Lock size={15} aria-hidden="true" />
          You can’t post right now
        </span>
      </span>
    </div>
  );
}

const sameIds = (a, b) => a.length === b.length && a.every((id) => b.includes(id));

// The box a post is written in, and changed in: a new post (post null),
// or Edit on one, with its text, who sees it, photos and files
function PostBox({ me, student = null, coach, brand, post = null, onDone }) {
  const editing = Boolean(post);
  const was = editing && post.by.kind !== 'student' ? post.contractIds : null; // Edit: who sees it, the coach's own
  const picksTo = editing ? Boolean(was) : coach;
  const [text, setText] = useState(post?.text ?? '');
  const [to, setTo] = useState(was ?? []); // [] for all contracts
  const [photos, setPhotos] = useState(post?.photos ?? []);
  const [files, setFiles] = useState(post ? filesOf(post) : []); // videos and other files: kept ones, or new Files
  const [error, setError] = useState('');
  const [viewing, setViewing] = useState(null); // a photo open large
  const [busy, setBusy] = useState(false);
  const box = useRef(null);
  const file = useRef(null);
  const filled = text.trim().length > 0 || photos.length > 0 || files.length > 0;
  const changed =
    !editing ||
    text !== post.text ||
    (was && !sameIds(to, was)) ||
    photos.length !== post.photos.length ||
    photos.some((src, i) => src !== post.photos[i]) ||
    files.length !== filesOf(post).length ||
    files.some((f, i) => f !== filesOf(post)[i]);
  const ready = filled && changed;
  const full = photos.length >= PHOTOS_MAX && files.length >= FILES_MAX;
  const mention = useMentions({
    box,
    text,
    setText,
    brand,
    tags: true,
    picked: post?.mentions ?? [],
    people: () =>
      editing
        ? mentionable(post.by.kind === 'student' ? post.contractIds : to, me)
        : mentionable(coach ? to : null, me, student),
  });
  useGrow(box, text);

  useEffect(() => {
    const el = box.current;
    el.focus();
    el.setSelectionRange(el.value.length, el.value.length);
  }, []);

  const send = async () => {
    if (!ready || busy) return;
    setBusy(true);
    const kept = await Promise.all(files.map((f) => (f instanceof File ? keepPostFile(f) : f)));
    setBusy(false);
    const fail = editing ? 'That didn’t save. Try fewer or smaller files.' : 'That didn’t post. Try fewer or smaller files.';
    if (kept.includes(null)) {
      setError(fail);
      return;
    }
    const made = editing
      ? editPost(post.id, text, me, was ? to : undefined, mention.picked, { photos, files: kept })
      : createPost(me, text, { contractIds: to, student, photos, files: kept, mentions: mention.picked });
    if (made) {
      say(editing ? 'Post updated' : made.pending ? 'Sent for approval' : 'Posted');
      onDone();
    } else setError(fail);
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

  return (
    <form
      className={`fd-write ${editing ? 'fd-write--edit' : ''}`}
      onSubmit={(e) => {
        e.preventDefault();
        send();
      }}
    >
      <div className="fd-write__top">
        {!editing && <Photo by={posterOf(me)} brand={brand} size={36} />}
        {mention.tags}
        <textarea
          ref={box}
          className="mn-input"
          rows={2}
          value={text}
          maxLength={POST_MAX}
          placeholder={editing ? undefined : 'Write something'}
          aria-label={editing ? 'Post' : 'Write something'}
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
            if (e.key === 'Escape' && (editing || !filled)) {
              onDone();
            }
          }}
        />
        {mention.pop}
      </div>
      {photos.length > 0 && <Thumbs photos={photos} onChange={setPhotos} onOpen={setViewing} />}
      {files.length > 0 && (
        <ul className="fd-files fd-files--write" aria-label="Files">
          {files.map((f, i) => (
            <li key={f.id ?? `${f.name}-${i}`} className="fd-file">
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
        {picksTo && <Audience value={to} onChange={setTo} />}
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
        <button type="button" className="fd-btn fd-btn--quiet fd-write__cancel" onClick={onDone}>
          Cancel
        </button>
        <button type="submit" className="fd-btn" disabled={!ready || busy}>
          {editing ? 'Save' : 'Post'}
        </button>
      </div>
      {viewing !== null && <Viewer photos={photos} start={viewing} onClose={() => setViewing(null)} />}
    </form>
  );
}

// The photos in the box, small and numbered in order. Drag one to move it:
// it lifts and follows the finger, a line shows where it will land, and on
// letting go it glides there while the others slide over to make room.
// A click opens it large; ✕ takes it off
const SLIDE = 'transform 0.24s cubic-bezier(0.2, 0.8, 0.2, 1)';

// A key that stays with each photo as it moves (the same photo twice gets #2)
function photoKeys(photos) {
  const seen = {};
  return photos.map((src) => {
    seen[src] = (seen[src] || 0) + 1;
    return `${src}#${seen[src]}`;
  });
}

function Thumbs({ photos, onChange, onOpen }) {
  const list = useRef(null);
  const drag = useRef(null); // { key, x, y, grabX, grabY, moved, gap } while a pointer is down
  const dragged = useRef(false); // the click that ends a drag doesn't open it
  const before = useRef(null); // where each photo was on screen, just before the order changed
  const [lifted, setLifted] = useState(null); // key of the one being moved
  const [settling, setSettling] = useState(null); // key of the one gliding into place after a drop
  const [line, setLine] = useState(null); // { x, y, h } where it will land, inside the list
  const keys = photoKeys(photos);

  const calm = () => window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
  const items = () => [...(list.current?.querySelectorAll(':scope > [data-key]') || [])];
  const itemOf = (key) => items().find((el) => el.dataset.key === key);

  // Where a photo's place is on screen, ignoring any move it's doing
  // (the list is position: relative, so offsets are from the list)
  const slot = (el) => {
    const r = list.current.getBoundingClientRect();
    return { left: r.left + el.offsetLeft, top: r.top + el.offsetTop, w: el.offsetWidth, h: el.offsetHeight };
  };

  // Note where everything is now, so the change can slide instead of jump
  const remember = () => {
    before.current = new Map(items().map((el) => [el.dataset.key, el.getBoundingClientRect()]));
  };

  // After a drop or a ✕: each photo slides from where it was to its new place
  useLayoutEffect(() => {
    const was = before.current;
    before.current = null;
    if (!was) return;
    const r = list.current.getBoundingClientRect();
    items().forEach((el) => {
      const old = was.get(el.dataset.key);
      if (!old) return;
      const dx = old.left - (r.left + el.offsetLeft);
      const dy = old.top - (r.top + el.offsetTop);
      el.style.transition = 'none';
      if (calm() || (!dx && !dy)) {
        el.style.transform = '';
        return;
      }
      el.style.transform = `translate(${dx}px, ${dy}px)`;
      el.getBoundingClientRect(); // start from there
      el.style.transition = SLIDE;
      el.style.transform = '';
    });
  });

  const down = (e, i) => {
    if (e.button !== 0) return;
    const el = e.currentTarget.closest('.fd-thumb');
    const s = slot(el);
    drag.current = {
      key: keys[i],
      x: e.clientX,
      y: e.clientY,
      grabX: e.clientX - s.left,
      grabY: e.clientY - s.top,
      moved: false,
      gap: null,
    };
    const move = (ev) => {
      const d = drag.current;
      if (!d) return;
      if (!d.moved) {
        if (Math.hypot(ev.clientX - d.x, ev.clientY - d.y) < 6) return;
        d.moved = true;
        setLifted(d.key);
        setSettling(null);
      }
      ev.preventDefault();

      // Keep the lifted one under the finger
      const all = items();
      const at = all.findIndex((x) => x.dataset.key === d.key);
      const me = all[at];
      const mine = slot(me);
      me.style.transition = 'none';
      me.style.transform = `translate(${ev.clientX - d.grabX - mine.left}px, ${ev.clientY - d.grabY - mine.top}px)`;

      // The gap nearest the finger: before photo 1, between any two, or after the last
      const lr = list.current.getBoundingClientRect();
      let best = null;
      all.forEach((x, j) => {
        const p = slot(x);
        const spots = [{ gap: j, x: p.left - 4 }];
        if (j === all.length - 1 || all[j + 1].offsetTop !== x.offsetTop) spots.push({ gap: j + 1, x: p.left + p.w + 4 });
        spots.forEach((g) => {
          const dist = Math.hypot(ev.clientX - g.x, ev.clientY - (p.top + p.h / 2));
          if (!best || dist < best.dist) best = { ...g, dist, top: p.top, h: p.h };
        });
      });
      // Right where it already is: no line, nothing changes
      const stays = !best || best.gap === at || best.gap === at + 1;
      d.gap = stays ? null : best.gap;
      setLine(stays ? null : { x: best.x - lr.left, y: best.top - lr.top, h: best.h });
    };
    const up = () => {
      window.removeEventListener('pointermove', move);
      window.removeEventListener('pointerup', up);
      window.removeEventListener('pointercancel', up);
      const d = drag.current;
      drag.current = null;
      if (!d?.moved) return;
      dragged.current = true;
      setTimeout(() => (dragged.current = false), 0);

      // Glide into the gap (or back to its own place); the others slide over
      remember();
      setLine(null);
      setLifted(null);
      setSettling(d.key);
      setTimeout(() => setSettling((k) => (k === d.key ? null : k)), 300);
      const at = keys.indexOf(d.key);
      if (d.gap !== null && at !== -1) {
        const next = [...photos];
        const [one] = next.splice(at, 1);
        next.splice(d.gap > at ? d.gap - 1 : d.gap, 0, one);
        onChange(next);
      }
    };
    window.addEventListener('pointermove', move, { passive: false });
    window.addEventListener('pointerup', up);
    window.addEventListener('pointercancel', up);
  };

  const remove = (i) => {
    remember();
    onChange(photos.filter((_, j) => j !== i));
  };

  return (
    <ul ref={list} className={`fd-thumbs ${lifted !== null ? 'fd-thumbs--sorting' : ''}`} aria-label="Photos">
      {photos.map((src, i) => (
        <li
          key={keys[i]}
          data-key={keys[i]}
          className={`fd-thumb ${lifted === keys[i] ? 'fd-thumb--lifted' : ''} ${
            settling === keys[i] ? 'fd-thumb--settling' : ''
          }`}
        >
          <button
            type="button"
            className="fd-thumb__open"
            aria-label={`Photo ${i + 1} of ${photos.length}`}
            onPointerDown={(e) => down(e, i)}
            onClick={() => !dragged.current && onOpen(i)}
          >
            <img src={src} alt="" draggable={false} />
            {photos.length > 1 && (
              <span className="fd-thumb__n" aria-hidden="true">
                {i + 1}
              </span>
            )}
          </button>
          <button type="button" className="fd-thumb__x" aria-label="Remove photo" onClick={() => remove(i)}>
            <X size={14} strokeWidth={2.6} aria-hidden="true" />
          </button>
        </li>
      ))}
      {line && (
        <li
          className="fd-thumbs__line"
          aria-hidden="true"
          style={{ transform: `translate(${line.x}px, ${line.y}px)`, height: line.h }}
        />
      )}
    </ul>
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

// ---------- A post ----------
const LINES = 8; // shown before Show more

function Post({ post, me, coach, brand, focus }) {
  const creator = post.by.kind === 'creator';
  const [talk, setTalk] = useState(false); // its comments, open under it
  const [editing, setEditing] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [declining, setDeclining] = useState(false);
  const count = post.comments.length;
  const person = usePerson(post.by);
  const self = useRef(null);

  // Show more: only when the text runs past its first lines. Show less
  // keeps the post in view
  const textRef = useRef(null);
  const [long, setLong] = useState(false);
  const [more, setMore] = useState(false);
  const shrunk = useRef(false);
  useLayoutEffect(() => {
    const el = textRef.current;
    if (el && !more) setLong(el.scrollHeight > el.clientHeight + 1);
  }, [post.text, more, editing]);
  useLayoutEffect(() => {
    if (!shrunk.current) return;
    shrunk.current = false;
    if (self.current?.getBoundingClientRect().top < 0) self.current.scrollIntoView({ block: 'start' });
  }, [more]);

  // From the bell: to this post, or one of its comments (opened first)
  const went = useRef(null);
  useEffect(() => {
    if (!focus || went.current === focus.n) return undefined;
    if (focus.commentId && !talk && post.comments.some((c) => c.id === focus.commentId)) {
      setTalk(true);
      return undefined;
    }
    went.current = focus.n;
    const frame = requestAnimationFrame(() =>
      highlight((focus.commentId && document.getElementById(`cmt-${focus.commentId}`)) || self.current),
    );
    return () => cancelAnimationFrame(frame);
  }, [focus, talk]); // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <article
      ref={self}
      id={`post-${post.id}`}
      className={`fd-post ${post.pinnedAt ? 'fd-post--pinned' : ''} ${post.pending ? 'fd-post--waiting' : ''}`}
    >
      <header className="fd-post__head">
        {person ? (
          <span className="cmm-person fd-post__face" {...person} tabIndex={-1}>
            <Photo by={post.by} brand={brand} size={40} />
          </span>
        ) : (
          <Photo by={post.by} brand={brand} size={40} />
        )}
        <span className="fd-post__who" data-card-below>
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
            {coach && (
              <>
                {' · '}
                <AudienceLabel post={post} />
              </>
            )}
          </span>
        </span>
        {!(post.pending && coach) && !editing && (
          <PostMenu post={post} me={me} onEdit={() => setEditing(true)} onDelete={() => setDeleting(true)} />
        )}
      </header>

      {editing ? (
        <PostBox me={me} coach={coach} brand={brand} post={post} onDone={() => setEditing(false)} />
      ) : (
        <>
          {post.text && (
            <p ref={textRef} className={`fd-post__text ${more ? '' : 'fd-post__text--clamp'}`} style={{ '--lines': LINES }}>
              <MentionText text={post.text} mentions={post.mentions} bare />
            </p>
          )}
          {long && (
            <button
              type="button"
              className="fd-post__more"
              aria-expanded={more}
              onClick={() => {
                shrunk.current = more;
                setMore(!more);
              }}
            >
              {more ? 'Show less' : 'Show more'}
            </button>
          )}
          {post.photos.length > 0 && <Photos photos={post.photos} />}
          {filesOf(post).length > 0 && <Files files={filesOf(post)} />}
        </>
      )}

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

      {!post.pending &&
        (talk ? (
          <Comments post={post} me={me} brand={brand} focusId={focus?.commentId ?? null} />
        ) : (
          count > 0 && <Comments post={post} me={me} brand={brand} preview onAll={() => setTalk(true)} />
        ))}

      {declining && <Decline post={post} me={me} onCancel={() => setDeclining(false)} />}

      {deleting && (
        <ConfirmDialog
          title="Delete this post?"
          confirmLabel="Delete"
          danger
          onCancel={() => setDeleting(false)}
          onConfirm={() => sayIf(deletePost(post.id, me), 'Post deleted')}
        >
          {count > 0 ? 'Its comments go with it. ' : ''}This can’t be undone.
        </ConfirmDialog>
      )}
    </article>
  );
}

// Who sees a post, for the coach: "All contracts", or the first
// contract's first three words, then "+2". Cut short, pointing at it (or
// focusing it) lists every contract whole
const WORDS = 3;

function AudienceLabel({ post }) {
  const names = audienceNames(post);
  if (names === null) return 'All contracts';
  if (names.length === 0) return 'A deleted contract';
  const words = names[0].trim().split(/\s+/);
  const first = words.length > WORDS ? `${words.slice(0, WORDS).join(' ')}…` : names[0];
  const more = names.length - 1;
  if (first === names[0] && more === 0) return names[0];
  return (
    <span className="fd-post__aud" data-tip={names.join('\n')} data-tip-align="start" tabIndex={0} aria-label={names.join(', ')}>
      {first}
      {more > 0 && ` +${more}`}
    </span>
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
  return (
    <div className={`fd-out ${live ? 'fd-out--live' : ''}`} role="status">
      <p className="fd-out__line">
        {live ? 'Your post is live.' : `${mockAccount.name} didn’t share your post this time.`}{' '}
        {live ? (
          <button type="button" className="fd-post__more" onClick={() => highlight(document.getElementById(`post-${o.postId}`))}>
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
// On a light grey band under the post: first the box to write one
// (Enter sends, Shift Enter makes a new line), so a new comment lands
// right under where it was written. Then the comments, newest first, each
// a grey bubble (their name in bold, then the text; its reactions a pill
// on the bubble's corner, ⋯ beside it on hover for Delete), and under it
// "2m · React · Reply". With
// comments off, a quiet line in the box's place; a blocked student's box is
// greyed and locked ("You can't comment right now").
//
// Replies go one level deep, under the comment they answer, a little in
// and with a smaller photo, oldest first (a back-and-forth reads in order):
//
//   (PS) ╭ Priya Sharma ─────────╮
//        │ What time tomorrow?   │
//        ╰───────────────────────╯
//        2h · React · Reply
//          View 2 more replies
//          (HN) ╭ Harish Neel  Creator ╮
//               │ @Priya 6 am          │
//               ╰──────────────────────╯
//               1h · React · Reply
//          Replying to Priya Sharma  ✕
//          ( @Priya Sharma |            (↑) )
//
// With two or more, only the latest shows, and "View 2 more replies"
// above it shows the rest. Reply (on a comment or on one of its replies)
// opens a small box under that comment, "Replying to <name>" over it, with
// their @name in it (not your own); ✕, or Escape while it's empty, closes
// it, and so does sending. The box at the top is for a new comment.
// ☺ in any comment or reply box (beside Send) opens a small grid of
// emoji; a click puts one where the cursor is, and the grid stays open
// for another. A click outside, or Escape, closes it.
//
// Closed, a post with comments shows a preview on the same band: first
// the quick box to write one (not focused on its own), then top comments
// only, each with its latest reply: the one the coach last answered (or
// wrote), showing the coach's reply under it, and the latest other one,
// so at most two, the newer on top. With more, "View all 8 comments"
// under them opens the whole list (the count takes in replies). With
// comments off, or for a blocked student, the preview has no
// box; opening all shows why.
const PREVIEW = 2;

// Top comments with their replies: the top ones newest first, each one's
// replies oldest first
function threadsOf(comments) {
  const tops = comments.filter((c) => !c.replyTo || !comments.some((p) => p.id === c.replyTo));
  return tops
    .map((top) => ({ top, replies: comments.filter((c) => c.replyTo === top.id) }))
    .sort((a, b) => b.top.at - a.top.at);
}

const lastAt = (t) => Math.max(t.top.at, ...t.replies.map((r) => r.at));

// At most two threads: the one the coach last wrote in, and the latest
// other one, the newer on top. In the coach's, the reply shown is the
// coach's
function previewOf(comments) {
  return pickPreview(comments).sort((a, b) => lastAt(b) - lastAt(a));
}

function pickPreview(comments) {
  const threads = threadsOf(comments);
  const coachLast = comments.findLast((c) => c.by.kind === 'creator');
  const coachThread = coachLast && threads.find((t) => t.top.id === (coachLast.replyTo ?? coachLast.id));
  const byLatest = (list) => [...list].sort((a, b) => lastAt(a) - lastAt(b));
  if (!coachThread) return byLatest(threads).slice(-PREVIEW).map((t) => ({ ...t, show: t.replies.at(-1) ?? null }));
  const coachReply = coachLast.replyTo ? coachLast : coachThread.replies.at(-1) ?? null;
  const rest = byLatest(threads.filter((t) => t !== coachThread))
    .slice(-(PREVIEW - 1))
    .map((t) => ({ ...t, show: t.replies.at(-1) ?? null }));
  return [{ ...coachThread, show: coachReply }, ...rest];
}

function Comments({ post, me, brand, preview = false, onAll = null, focusId = null }) {
  const [deleting, setDeleting] = useState(null); // the comment's id
  const [replying, setReplying] = useState(null); // { topId, person, n }: the small box under a comment
  // Top comments showing all their replies (from the bell, a reply's)
  const [shown, setShown] = useState(() => {
    const c = focusId && post.comments.find((x) => x.id === focusId);
    return new Set(c?.replyTo ? [c.replyTo] : []);
  });
  const open = canComment(post);
  const locked = me.kind === 'student' && isStopped(me.id);
  const can = open && !locked;
  const threads = preview ? previewOf(post.comments) : threadsOf(post.comments).map((t) => ({ ...t, show: null }));
  // The replies showing under a top comment: all, once asked; else the
  // latest (in the preview, the one picked for it)
  const repliesShowing = (t) => (shown.has(t.top.id) ? t.replies : preview ? (t.show ? [t.show] : []) : t.replies.slice(-1));
  const hidden = post.comments.length - threads.reduce((n, t) => n + 1 + repliesShowing(t).length, 0);
  const showAll = (id) => setShown((s) => new Set(s).add(id));

  // From the bell, to a reply: show its comment's replies
  useEffect(() => {
    const c = focusId && post.comments.find((x) => x.id === focusId);
    if (c?.replyTo) showAll(c.replyTo);
  }, [focusId]); // eslint-disable-line react-hooks/exhaustive-deps

  const replyTo = (topId, person) => setReplying({ topId, person, n: Date.now() });
  const deletingHas = deleting && post.comments.some((c) => c.replyTo === deleting);

  return (
    <section className={`fd-cmts ${preview ? 'fd-cmts--preview' : ''}`} aria-label="Comments">
      {preview ? (
        can && (
          <div className="fd-cmts__top">
            <CommentBox post={post} me={me} brand={brand} autoFocus={false} />
          </div>
        )
      ) : (
        <div className="fd-cmts__top">
          {!open ? (
            <p className="fd-cmts__off">Comments are off</p>
          ) : locked ? (
            <p className="fd-cmts__locked" aria-disabled="true">
              <Lock size={15} aria-hidden="true" />
              You can’t comment right now
            </p>
          ) : (
            <CommentBox post={post} me={me} brand={brand} />
          )}
        </div>
      )}
      {threads.length > 0 && (
        <ul className="fd-cmts__list">
          {threads.map((t) => {
            const { top, replies } = t;
            const list = repliesShowing(t);
            const more = replies.length - list.length;
            const boxHere = can && replying?.topId === top.id;
            return (
              <li key={top.id} className="fd-thread">
                <Comment
                  c={top}
                  post={post}
                  me={me}
                  brand={brand}
                  onReply={can ? () => replyTo(top.id, top.by) : null}
                  onDelete={() => setDeleting(top.id)}
                />
                {(list.length > 0 || more > 0 || boxHere) && (
                  <div className="fd-replies">
                    {more > 0 && (
                      <button type="button" className="fd-replies__more" onClick={() => showAll(top.id)}>
                        View {more} more {more === 1 ? 'reply' : 'replies'}
                      </button>
                    )}
                    {list.length > 0 && (
                      <ul className="fd-replies__list">
                        {list.map((r) => (
                          <li key={r.id}>
                            <Comment
                              c={r}
                              post={post}
                              me={me}
                              brand={brand}
                              small
                              onReply={can ? () => replyTo(top.id, r.by) : null}
                              onDelete={() => setDeleting(r.id)}
                            />
                          </li>
                        ))}
                      </ul>
                    )}
                    {boxHere && (
                      <CommentBox
                        key={top.id}
                        post={post}
                        me={me}
                        brand={brand}
                        reply={replying}
                        replyTo={top.id}
                        onSent={() => {
                          setReplying(null);
                          showAll(top.id);
                        }}
                        onClose={() => setReplying(null)}
                      />
                    )}
                  </div>
                )}
              </li>
            );
          })}
        </ul>
      )}
      {preview && hidden > 0 && (
        <button type="button" className="fd-cmts__all" onClick={onAll}>
          View all {post.comments.length} comments
        </button>
      )}
      {deleting && (
        <ConfirmDialog
          title="Delete this comment?"
          confirmLabel="Delete"
          danger
          onCancel={() => setDeleting(null)}
          onConfirm={() => {
            sayIf(deleteComment(post.id, deleting, me), 'Comment deleted');
            if (replying?.topId === deleting) setReplying(null);
            setDeleting(null);
          }}
        >
          {deletingHas ? 'Its replies go with it. ' : ''}This can’t be undone.
        </ConfirmDialog>
      )}
    </section>
  );
}

// A comment: the bubble, its reactions as a small pill on the bubble's
// bottom-right corner, and ⋯ beside the bubble on hover (Delete, for its
// writer, the coach or the post's writer). Under it: "2m · React · Reply".
// small: a reply, with a smaller photo
function Comment({ c, post, me, brand, onReply, onDelete, small = false }) {
  const react = (emoji) => togglePostReaction(post.id, emoji, me, c.id);
  const reacted = Object.values(c.reactions ?? {}).some((people) => people.length > 0);
  return (
    <div id={`cmt-${c.id}`} className={`fd-cmt ${small ? 'fd-cmt--reply' : ''}`}>
      <Photo by={c.by} brand={brand} size={small ? 24 : 32} />
      <div className="fd-cmt__main">
        <div className="fd-cmt__row">
          <div className={`fd-cmt__bubble ${reacted ? 'fd-cmt__bubble--reacted' : ''}`}>
            <p className="fd-cmt__head">
              <CommentName by={c.by} />
              {c.by.kind === 'creator' && <span className="cmm-msg__tag">Creator</span>}
            </p>
            <p className="fd-cmt__text">
              <MentionText text={c.text} mentions={c.mentions} bare />
            </p>
            {reacted && (
              <span className="fd-cmt__pill">
                <Reactions item={c} me={me} small add={false} onReact={react} />
              </span>
            )}
          </div>
          {canDeleteComment(post, c, me) && <CommentMenu onDelete={onDelete} />}
        </div>
        <div className="fd-cmt__under">
          <time className="fd-cmt__time" dateTime={new Date(c.at).toISOString()} title={new Date(c.at).toLocaleString('en-IN')}>
            {short(c.at)}
          </time>
          <span aria-hidden="true">·</span>
          <ReactButton onPick={react} text />
          {onReply && (
            <>
              <span aria-hidden="true">·</span>
              <button type="button" className="fd-cmt__reply" onClick={onReply}>
                Reply
              </button>
            </>
          )}
        </div>
      </div>
    </div>
  );
}

// ⋯ beside a comment's bubble, on hover (always there on touch screens)
function CommentMenu({ onDelete }) {
  const { open, setOpen, wrap } = usePopup();
  return (
    <span className={`fd-menu fd-cmt__menu ${open ? 'fd-cmt__menu--open' : ''}`} ref={wrap}>
      <button
        type="button"
        className="fd-menu__btn"
        aria-label="Comment options"
        aria-haspopup="true"
        aria-expanded={open}
        title="Comment options"
        onClick={() => setOpen((o) => !o)}
      >
        <MoreHorizontal size={16} aria-hidden="true" />
      </button>
      {open && (
        <div className="fd-pop fd-menu__pop" role="menu">
          <button
            type="button"
            role="menuitem"
            className="fd-aud__row fd-aud__row--danger"
            onClick={() => {
              setOpen(false);
              onDelete();
            }}
          >
            <Trash2 size={14} aria-hidden="true" /> Delete
          </button>
        </div>
      )}
    </span>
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

// The box to write a comment: the rooms' box (cmm-write), with @mentions.
// Reply puts the comment's writer's @name at the start, and the caret
// after what's there. replyTo: the small box under a comment, with
// "Replying to <name> ✕" over it; onSent and onClose close it
const PHONE = '(max-width: 720px)';

function CommentBox({ post, me, brand, reply = null, autoFocus = true, replyTo = null, onSent = null, onClose = null }) {
  const [text, setText] = useState('');
  const box = useRef(null);
  const ready = text.trim().length > 0;
  const mention = useMentions({ box, text, setText, brand, tags: true, people: () => mentionable(post.contractIds, me) });
  useGrow(box, text);

  useEffect(() => {
    if (autoFocus && !window.matchMedia(PHONE).matches) box.current?.focus({ preventScroll: true });
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (!reply) return;
    const them = reply.person;
    if (!isWriter({ by: them }, me)) {
      const tag = `@${them.name}`;
      setText((t) => (t.includes(tag) ? t : `${tag} ${t}`));
      mention.add(them);
    }
    requestAnimationFrame(() => {
      const el = box.current;
      if (!el) return;
      el.focus();
      el.setSelectionRange(el.value.length, el.value.length);
    });
  }, [reply, me]); // eslint-disable-line react-hooks/exhaustive-deps

  const send = () => {
    if (!ready) return;
    if (createComment(post.id, me, text, mention.picked, replyTo)) {
      setText('');
      mention.reset();
      if (onSent) return onSent();
    }
    box.current?.focus();
  };
  // An emoji from ☺, where the cursor is (or at the end), the cursor after it
  const addEmoji = (emoji) => {
    const el = box.current;
    const from = el ? el.selectionStart : text.length;
    const to = el ? el.selectionEnd : text.length;
    if (text.length + emoji.length > POST_MAX) return;
    setText(text.slice(0, from) + emoji + text.slice(to));
    requestAnimationFrame(() => {
      if (!el) return;
      el.focus();
      el.setSelectionRange(from + emoji.length, from + emoji.length);
    });
  };
  const toYou = reply && isWriter({ by: reply.person }, me);
  const prefill = reply && !toYou ? `@${reply.person.name}` : ''; // Escape closes it while only this is in it

  return (
    <form
      className={`cmm-write ${replyTo ? 'fd-replybox' : ''}`}
      onSubmit={(e) => {
        e.preventDefault();
        send();
      }}
    >
      {replyTo && reply && (
        <p className="fd-replybox__to">
          <span>
            {toYou ? (
              'Replying to your comment'
            ) : (
              <>
                Replying to <b>{reply.person.name}</b>
              </>
            )}
          </span>
          <button type="button" className="fd-replybox__x" aria-label="Cancel reply" title="Cancel" onClick={onClose}>
            <X size={14} aria-hidden="true" />
          </button>
        </p>
      )}
      <div className="cmm-write__box">
        {mention.tags}
        <textarea
          ref={box}
          className="mn-input"
          rows={1}
          value={text}
          maxLength={POST_MAX}
          placeholder={replyTo ? 'Write a reply' : 'Write a comment'}
          aria-label={replyTo ? 'Write a reply' : 'Write a comment'}
          onChange={mention.change}
          onKeyDown={(e) => {
            if (mention.keyDown(e)) return;
            if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) {
              e.preventDefault();
              send();
            } else if (e.key === 'Escape' && onClose && ['', prefill].includes(text.trim())) {
              onClose();
            }
          }}
        />
        <EmojiButton onPick={addEmoji} />
        <button type="submit" className="cmm-write__send" disabled={!ready} aria-label="Send">
          <ArrowUp size={18} strokeWidth={2.4} />
        </button>
        {mention.pop}
      </div>
    </form>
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
// A grid. One: the full width. Two: side by side. Three: one tall on the
// left, two on the right. Four: two by two. Five or more: the first four,
// the last of them with "+3" over it. A click opens one large.
const GRID = 4;

function Photos({ photos }) {
  const [shown, setShown] = useState(null); // which one is open large
  const tiles = photos.slice(0, GRID);
  const rest = photos.length - GRID;
  return (
    <>
      <div className={`fd-photos fd-photos--${tiles.length}`}>
        {tiles.map((src, i) => {
          const last = rest > 0 && i === GRID - 1;
          return (
            <button
              key={i}
              type="button"
              className="fd-photos__one"
              aria-label={last ? `${rest} more photos` : `Photo ${i + 1} of ${photos.length}`}
              onClick={() => setShown(i)}
            >
              <img src={src} alt="" />
              {last && (
                <span className="fd-photos__rest" aria-hidden="true">
                  +{rest}
                </span>
              )}
            </button>
          );
        })}
      </div>
      {shown !== null && <Viewer photos={photos} start={shown} onClose={() => setShown(null)} />}
    </>
  );
}

// A photo, large and centred on a dark screen, over everything. ‹ › (and
// the arrow keys) go to the one before or after, when there is one;
// Escape, ✕ or a click outside it closes it
function Viewer({ photos, start, onClose }) {
  const [i, setI] = useState(start);
  const last = photos.length - 1;
  const close = useRef(onClose);
  close.current = onClose;
  useEffect(() => {
    const keys = (e) => {
      if (e.key === 'Escape') {
        e.stopPropagation();
        close.current();
      } else if (e.key === 'ArrowLeft') setI((x) => Math.max(0, x - 1));
      else if (e.key === 'ArrowRight') setI((x) => Math.min(last, x + 1));
    };
    const was = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    document.addEventListener('keydown', keys);
    return () => {
      document.body.style.overflow = was;
      document.removeEventListener('keydown', keys);
    };
  }, [last]);
  return createPortal(
    <div className="fd-view" role="dialog" aria-modal="true" aria-label="Photo" onClick={(e) => e.target === e.currentTarget && onClose()}>
      <img className="fd-view__img" src={photos[i]} alt="" />
      <button type="button" className="fd-view__btn fd-view__x" aria-label="Close" onClick={onClose}>
        <X size={20} aria-hidden="true" />
      </button>
      {i > 0 && (
        <button type="button" className="fd-view__btn fd-view__prev" aria-label="Previous photo" onClick={() => setI(i - 1)}>
          <ChevronLeft size={22} aria-hidden="true" />
        </button>
      )}
      {i < last && (
        <button type="button" className="fd-view__btn fd-view__next" aria-label="Next photo" onClick={() => setI(i + 1)}>
          <ChevronRight size={22} aria-hidden="true" />
        </button>
      )}
      {last > 0 && (
        <span className="fd-view__n">
          {i + 1} / {photos.length}
        </span>
      )}
    </div>,
    document.body,
  );
}

// ⋯ on a post: what they may do with it. Pin to top (the coach), Edit (its
// writer), Turn off comments (either), Delete (either, in red, after
// asking). Left out when there's nothing for them.
function PostMenu({ post, me, onEdit, onDelete }) {
  const { open, setOpen, wrap } = usePopup();
  const items = [
    canPin(me) && {
      label: post.pinnedAt ? 'Unpin' : 'Pin to top',
      run: () => sayIf(setPinned(post.id, !post.pinnedAt, me), post.pinnedAt ? 'Unpinned' : 'Pinned to top'),
    },
    isWriter(post, me) && { label: 'Edit', run: onEdit },
    canTurnOffComments(post, me) && {
      label: post.commentsOff ? 'Turn on comments' : 'Turn off comments',
      run: () => sayIf(setCommentsOff(post.id, !post.commentsOff, me), post.commentsOff ? 'Comments turned on' : 'Comments turned off'),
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
// text: the word "React", for the line under a comment
function ReactButton({ onPick, text = false }) {
  const { open, setOpen, wrap } = usePopup();
  return (
    <span className="fd-react" ref={wrap}>
      {text ? (
        <button type="button" className="fd-cmt__reply" aria-expanded={open} onClick={() => setOpen((o) => !o)}>
          React
        </button>
      ) : (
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
      )}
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

// The emoji ☺ offers in a comment box: the everyday ones, no search
const EMOJI = [
  '😀', '😂', '🤣', '😊', '😍', '🥰', '😘', '😎',
  '🤔', '😅', '😇', '🙂', '😉', '😢', '😭', '😮',
  '😡', '🥳', '🤩', '🙄', '👍', '👏', '🙌', '🙏',
  '💪', '🤝', '👌', '✌️', '❤️', '🧡', '💯', '🔥',
  '✨', '🎉', '🌸', '🌞', '🎯', '✅', '🪔', '🧘',
];

// ☺ in a comment box: a grid of emoji under it; it stays open for more
function EmojiButton({ onPick }) {
  const { open, setOpen, wrap } = usePopup();
  return (
    <span className="fd-emoji" ref={wrap}>
      <button
        type="button"
        className={`fd-emoji__btn ${open ? 'fd-emoji__btn--on' : ''}`}
        aria-label="Add an emoji"
        aria-expanded={open}
        title="Emoji"
        onClick={() => setOpen((o) => !o)}
      >
        <Smile size={19} aria-hidden="true" />
      </button>
      {open && (
        <span className="fd-emoji__pick" role="group" aria-label="Pick an emoji">
          {EMOJI.map((emoji) => (
            <button
              key={emoji}
              type="button"
              className="fd-emoji__one"
              // Keeps the cursor in the box
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => onPick(emoji)}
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

// Under a comment: "now", "2m", "3h", "2d"; from a week, "29 Nov"
function short(at, now = Date.now()) {
  const min = Math.floor((now - at) / 60_000);
  if (min < 1) return 'now';
  if (min < 60) return `${min}m`;
  const h = Math.floor(min / 60);
  if (h < 24) return `${h}h`;
  const d = Math.floor(h / 24);
  if (d < 7) return `${d}d`;
  return when(at, now);
}
