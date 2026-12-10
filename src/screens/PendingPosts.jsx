import { useEffect, useState } from 'react';
import { Check, ChevronLeft, ChevronRight, FileText, Hourglass } from 'lucide-react';
import ConfirmDialog from '../components/ConfirmDialog';
import { useStudentBrand } from '../data/branding';
import { approvePost, audienceOf, declinePost, filesOf, onFeedChange, waitingPosts } from '../data/feed';
import { mockAccount } from '../data/myPage';
import { Photo, ago } from './ChatParts';
import { MentionText } from './Mentions';
import { sayIf } from './communityToast';
import './FeedPosts.css';
import './PendingPosts.css';

// ------------------------------------------------------------
// Posts waiting for approval, inside the coach's Feed (CommunityPage.jsx),
// when Who can post? is "All students, after I approve" (WhoCanPost.jsx).
// They don't show among the Feed's posts while they wait.
//
// Under the box to write in, only while some wait (PendingNote):
//   ┌────────────────────────────────────────────────────────────┐
//   │ ⧗ 3 posts waiting for approval                    Review › │
//   └────────────────────────────────────────────────────────────┘
//
// Review swaps the Feed's posts for them (PendingPosts):
//   ‹ Back to feed
//   ┌────────────────────────────────────────────────────────────────┐
//   │ [ ] 3 waiting for approval                                     │  ← its head
//   ├────────────────────────────────────────────────────────────────┤
//   │ [ ] (MJ) Meera Joshi                       Decline   [Approve] │  ← on hover
//   │          12 min ago · Yoga batch                               │
//   │          My mat corner at home!                                │
//   │          [photo] [photo]                                       │
//   ├────────────────────────────────────────────────────────────────┤
//   │ [ ] (RV) Rahul Verma …                                         │
//   └────────────────────────────────────────────────────────────────┘
//
// One card, as Cloud Storage's list: its head's checkbox ticks them all.
// With some ticked, the head says "2 selected", with Decline and Approve
// for them, and the posts' own buttons step aside. Otherwise each post's
// Approve and Decline show on hover (always, on touch screens). Decline asks first,
// with Add a note, as before (data/feed.js declinePost); one note goes to
// each of them. Each says what it did in the toast ("2 posts approved").
// Once none wait, it's back to the Feed.
//
// usePending() → how many wait, following changes
// openPending() before opening the Feed (the bell's "wants to post"):
//   it opens on them. takePending() → true once after that;
//   onPendingOpen(fn) runs fn when it's asked while the Feed is open
// ------------------------------------------------------------

const ASKED = 'pagebuilder:feed-review';
const OPENED = 'feed-review-opened';

export function openPending() {
  try {
    sessionStorage.setItem(ASKED, '1');
  } catch {
    // nothing to keep it in: the Feed opens on its posts
  }
  window.dispatchEvent(new Event(OPENED));
}

export function takePending() {
  try {
    const asked = sessionStorage.getItem(ASKED) === '1';
    sessionStorage.removeItem(ASKED);
    return asked;
  } catch {
    return false;
  }
}

export function onPendingOpen(fn) {
  window.addEventListener(OPENED, fn);
  return () => window.removeEventListener(OPENED, fn);
}

const coach = { kind: 'creator', id: 'creator', name: mockAccount.name, photo: null };

export function usePending() {
  const [count, setCount] = useState(() => waitingPosts().length);
  useEffect(() => onFeedChange(() => setCount(waitingPosts().length)), []);
  return count;
}

// "3 posts waiting for approval   Review ›"; onReview()
export function PendingNote({ count, onReview }) {
  return (
    <button type="button" className="pd-note" onClick={onReview}>
      <Hourglass size={16} aria-hidden="true" />
      <span className="pd-note__text">
        {count} {count === 1 ? 'post' : 'posts'} waiting for approval
      </span>
      <span className="pd-note__go">
        Review <ChevronRight size={16} aria-hidden="true" />
      </span>
    </button>
  );
}

// onBack(): back to the Feed's posts
export default function PendingPosts({ onBack }) {
  const brand = useStudentBrand();
  const [posts, setPosts] = useState(waitingPosts);
  const [ticked, setTicked] = useState([]);
  const [declining, setDeclining] = useState(null); // [post ids]
  useEffect(() => onFeedChange(() => setPosts(waitingPosts())), []);
  // None left: back to the Feed
  useEffect(() => {
    if (posts.length === 0) onBack();
  }, [posts.length, onBack]);

  // Only posts still waiting stay ticked
  const picked = ticked.filter((id) => posts.some((p) => p.id === id));
  const all = posts.length > 0 && picked.length === posts.length;
  const tick = (id) => setTicked(picked.includes(id) ? picked.filter((x) => x !== id) : [...picked, id]);
  const approve = (ids) => {
    const ok = ids.map((id) => approvePost(id, coach)).every(Boolean);
    sayIf(ok, ids.length === 1 ? 'Post approved' : `${ids.length} posts approved`);
    setTicked(picked.filter((id) => !ids.includes(id)));
  };

  return (
    <section className="pd" aria-label="Posts waiting for approval">
      <button type="button" className="pd-back" onClick={onBack}>
        <ChevronLeft size={18} aria-hidden="true" /> Back to feed
      </button>

      {posts.length > 0 && (
        <div className={`pd-card ${picked.length > 0 ? 'pd-card--picking' : ''}`}>
          <div className="pd-head">
            <Tick
              checked={all}
              mixed={picked.length > 0 && !all}
              onChange={() => setTicked(all ? [] : posts.map((p) => p.id))}
              label={all ? 'Clear selection' : 'Select all'}
            />
            <p className="pd-head__text" aria-live="polite">
              {picked.length > 0 ? (
                <strong>{picked.length} selected</strong>
              ) : (
                <>
                  <strong>{posts.length}</strong> waiting for approval
                </>
              )}
            </p>
            {picked.length > 0 && (
              <div className="pd-head__acts">
                <button type="button" className="fd-btn fd-btn--quiet pd-btn" onClick={() => setDeclining(picked)}>
                  Decline
                </button>
                <button type="button" className="fd-btn pd-btn" onClick={() => approve(picked)}>
                  Approve
                </button>
              </div>
            )}
          </div>

          <ul className="pd-list">
            {posts.map((post) => (
              <Waiting
                key={post.id}
                post={post}
                brand={brand}
                on={picked.includes(post.id)}
                onTick={() => tick(post.id)}
                onApprove={() => approve([post.id])}
                onDecline={() => setDeclining([post.id])}
              />
            ))}
          </ul>
        </div>
      )}

      {declining && (
        <Decline
          posts={posts.filter((p) => declining.includes(p.id))}
          onCancel={() => setDeclining(null)}
          onDone={() => {
            setTicked(picked.filter((id) => !declining.includes(id)));
            setDeclining(null);
          }}
        />
      )}
    </section>
  );
}

function Waiting({ post, brand, on, onTick, onApprove, onDecline }) {
  const files = filesOf(post);
  return (
    <li className={`pd-post ${on ? 'pd-post--on' : ''}`}>
      <Tick checked={on} onChange={onTick} label={`Select ${post.by.name}’s post`} />
      <Photo by={post.by} brand={brand} size={40} />
      <div className="pd-post__body">
        <p className="fd-post__name">{post.by.name}</p>
        <p className="fd-post__meta">
          <time dateTime={new Date(post.at).toISOString()} title={new Date(post.at).toLocaleString('en-IN')}>
            {ago(post.at)}
          </time>{' '}
          · {audienceOf(post)}
        </p>
        {post.text && (
          <p className="fd-post__text pd-post__text">
            <MentionText text={post.text} mentions={post.mentions} />
          </p>
        )}
        {post.photos.length > 0 && (
          <ul className="pd-photos">
            {post.photos.map((src, i) => (
              <li key={i}>
                <img src={src} alt="" />
              </li>
            ))}
          </ul>
        )}
        {files.length > 0 && (
          <ul className="pd-files">
            {files.map((f) => (
              <li key={f.id}>
                <FileText size={15} aria-hidden="true" />
                {f.name}
              </li>
            ))}
          </ul>
        )}
      </div>
      <div className="pd-post__acts">
        <button type="button" className="fd-btn fd-btn--quiet pd-btn" onClick={onDecline}>
          Decline
        </button>
        <button type="button" className="fd-btn pd-btn" onClick={onApprove}>
          Approve
        </button>
      </div>
    </li>
  );
}

// A checkbox drawn as Cloud Storage's, over a real one; mixed: some ticked
function Tick({ checked, mixed = false, onChange, label }) {
  return (
    <label className="pd-tick">
      <input
        type="checkbox"
        checked={checked}
        ref={(el) => {
          if (el) el.indeterminate = mixed;
        }}
        onChange={onChange}
        aria-label={label}
      />
      <span className={`pd-tick__box ${checked || mixed ? 'pd-tick__box--on' : ''}`} aria-hidden="true">
        {mixed ? <span className="pd-tick__dash" /> : checked && <Check size={12} strokeWidth={3.5} />}
      </span>
    </label>
  );
}

// Decline: asks first, for one post or several. Add a note opens a box;
// the same note goes to each student
function Decline({ posts, onCancel, onDone }) {
  const [writing, setWriting] = useState(false);
  const [note, setNote] = useState('');
  if (posts.length === 0) return null;
  const one = posts.length === 1;
  const first = posts[0].by.name.split(/\s+/)[0];
  const confirm = () => {
    const ok = posts.map((p) => declinePost(p.id, coach, writing ? note : '')).every(Boolean);
    sayIf(ok, one ? 'Post declined' : `${posts.length} posts declined`);
    onDone();
  };
  return (
    <ConfirmDialog
      title={one ? 'Decline this post?' : `Decline ${posts.length} posts?`}
      confirmLabel="Decline"
      danger
      form={writing}
      onCancel={onCancel}
      onConfirm={confirm}
    >
      {one ? `${first} sees that you didn’t share it this time.` : 'Each student sees that you didn’t share it this time.'}
      {writing ? (
        <textarea
          className="fd-decline__note"
          rows={2}
          maxLength={300}
          value={note}
          placeholder={one ? `A note for ${first}` : 'A note for each of them'}
          aria-label={one ? `A note for ${first}` : 'A note for each of them'}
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
