import { useEffect, useState } from 'react';
import { REACTIONS } from './chatRooms';
import { holds, matchOf } from './courseAccess';
import { getAllServices } from './mockServices';
import { mockAccount } from './myPage';
import { posterOf } from './team';

// ------------------------------------------------------------
// The Feed's posts (CommunityPage.jsx, FeedPosts.jsx): one stream, newest
// first. Who sees a post is set on the post itself, with the contracts
// the coach already has. There's nothing to set up first.
//
// UI only. The real posts and access checks are built by the devs on the
// server; this keeps just enough in the browser to click through the
// screens. Kept in this browser as one record:
//   { studentsPost: true    students can write posts; false: only the coach
//     posts: [{ id, at, text,
//               contractIds: [...]   who sees it: [] for all contracts
//               by: { kind: 'creator' | 'team' | 'student', id, name, photo },
//               reactions: { '👍': [person ids] },
//               comments: [{ id, at, text, by, reactions }]   oldest first
//               commentsOff: true   no new comments (the ones there stay)
//               pinnedAt            when the coach pinned it, or missing
//               editedAt            when its writer last changed it, or missing }],
//     seenBy: { [person id]: when they last had the Feed open } }
// A person's id: 'creator' for the coach, else the student's id.
//
// Who sees a post:
//   - the coach (and their team) sees every post
//   - a student sees one meant for all contracts when they hold any, one
//     meant for a contract they hold now (courseAccess.js, matched by any
//     email or number they've had), and their own
// Someone in two contracts sees the posts of both, each once. Losing a
// contract (a refund, a cancelled booking) takes its posts away.
//
// Who a post goes to:
//   - the coach picks: all contracts, or one or more of them
//   - a student doesn't pick: it goes to the contracts they hold when they
//     post it. Someone holding none has no box (canWrite)
//
// Comments: one level, no replies to them. Whoever sees a post can
// comment on it, even when students can't post, unless comments are off
// on it. The coach can turn them off on any post; a student on their own.
//
// Pinned posts (the coach pins) come first, the newest pin on top; then
// the rest, newest first. A pinned post still only shows to its contracts.
// Its writer can change a post's text; its writer or the coach can delete
// it (its comments go with it), and the same for a comment.
// New posts: posts by others they can see, since they last had the Feed
// open, put a dot on the Feed tab (AcademyTop.jsx, AppLayout.jsx).
//
// The first time the Feed opens, a few sample posts are made, so there's
// something to look at until the coach writes their own. One of them is
// for the newest contract only.
//
// postsFor(student) → the posts they can see, pinned first, then newest
//   first (every post for the coach, student null)
// audienceOf(post) → 'All contracts', 'Yoga batch' or 'Yoga batch +1'
// pickableContracts() → [{ id, title }]: the contracts a post can go to
// studentsPost() → true when students can write posts
// setStudentsPost(on) → true when it saved
// canWrite(who, student) → true when they can write a post now: the
//   coach always; a student when students can post and they hold a contract
// createPost(by, text, { contractIds, student }) → the post, or null when
//   it's empty, they can't post, or it didn't save. contractIds: the
//   coach's pick ([] for all contracts); student: the signed-in student's
//   record, whose post goes to the contracts they hold
// togglePostReaction(postId, emoji, who, commentId) → true when it saved:
//   adds theirs, or takes it off when it's there; on one of its comments
//   when commentId is given
// canComment(post) → true when comments are on
// canTurnOffComments(post, who) → true for the coach, and for its writer
// setCommentsOff(postId, off, who) → true when it saved
// createComment(postId, by, text) → the comment, or null when it's empty,
//   comments are off, or it didn't save
// isWriter(item, who) → true when they wrote the post or comment
// canPin(who), setPinned(postId, on, who) → true when it saved
// editPost(postId, text, who) → true when it saved (its writer only)
// canDelete(item, who) → its writer or the coach
// deletePost(postId, who), deleteComment(postId, commentId, who) → true
//   when it saved
// markFeedSeen(who) → true when it saved: they've seen every post now
// useFeedNews(student) → true while there's a post they haven't seen;
//   follows new posts
// onFeedChange(fn) → runs fn when a post or the switch changes (here or in
//   another tab); returns the function that stops it
// POST_MAX: the longest a post can be
// ------------------------------------------------------------

const KEY = 'pagebuilder:feed';
const CHANGED = 'feed-changed';
export const POST_MAX = 5000;

const newId = (prefix) => `${prefix}-${Date.now().toString(36)}${Math.random().toString(36).slice(2, 7)}`;

function read() {
  try {
    const raw = localStorage.getItem(KEY);
    if (raw === null) return null;
    const data = JSON.parse(raw);
    return data && Array.isArray(data.posts) ? data : null;
  } catch {
    return null;
  }
}

function save(data) {
  try {
    localStorage.setItem(KEY, JSON.stringify(data));
    window.dispatchEvent(new Event(CHANGED));
    return true;
  } catch {
    return false;
  }
}

// Every field there, for saves from before it was added
const filled = (data) => ({
  sampleVersion: data.sampleVersion,
  studentsPost: data.studentsPost !== false,
  seenBy: data.seenBy ?? {},
  posts: data.posts.map((p) => ({
    ...p,
    contractIds: p.contractIds ?? [],
    reactions: p.reactions ?? {},
    comments: (p.comments ?? []).map((c) => ({ ...c, reactions: c.reactions ?? {} })),
    commentsOff: p.commentsOff === true,
  })),
});

const isSample = (p) => String(p.id).startsWith('sample-');

// The sample posts change as the screens grow (contracts, comments); older
// copies are swapped for the new ones, keeping the switch and any posts
// written since
const SAMPLE_VERSION = 3;

function readOrSample() {
  const data = read();
  if (data && data.sampleVersion === SAMPLE_VERSION) return filled(data);
  const fresh = sampleFeed();
  if (data) {
    fresh.studentsPost = data.studentsPost !== false;
    fresh.seenBy = data.seenBy ?? {};
    fresh.posts = [...data.posts.filter((p) => !isSample(p)), ...fresh.posts];
  }
  save(fresh);
  return filled(fresh);
}

const contractsById = () => new Map(getAllServices().map((c) => [c.id, c]));

// The contracts a student holds now, as ids
function heldBy(student) {
  const match = matchOf(student);
  return getAllServices()
    .filter((c) => holds(c, match))
    .map((c) => c.id);
}

const order = (a, b) => (b.pinnedAt ?? 0) - (a.pinnedAt ?? 0) || b.at - a.at;

export function postsFor(student) {
  const posts = [...readOrSample().posts].sort(order);
  if (!student) return posts;
  const mine = new Set(heldBy(student));
  return posts.filter(
    (p) =>
      (p.by.kind === 'student' && p.by.id === student.id) ||
      (p.contractIds.length === 0 ? mine.size > 0 : p.contractIds.some((id) => mine.has(id))),
  );
}

export function audienceOf(post) {
  if (post.contractIds.length === 0) return 'All contracts';
  const contracts = contractsById();
  const names = post.contractIds.map((id) => contracts.get(id)?.title).filter(Boolean);
  if (names.length === 0) return 'A deleted contract';
  return names.length === 1 ? names[0] : `${names[0]} +${names.length - 1}`;
}

export const pickableContracts = () => getAllServices().map((c) => ({ id: c.id, title: c.title }));

export const studentsPost = () => readOrSample().studentsPost;

export function setStudentsPost(on) {
  return save({ ...readOrSample(), studentsPost: Boolean(on) });
}

export const canWrite = (who, student = null) => who.kind !== 'student' || (studentsPost() && heldBy(student ?? who).length > 0);

export function createPost(by, text, { contractIds = [], student = null } = {}) {
  const clean = String(text ?? '').replace(/\s+$/, '').replace(/^\s*\n/, '').slice(0, POST_MAX);
  if (!clean.trim() || !canWrite(by, student)) return null;
  const data = readOrSample();
  const known = contractsById();
  const audience = by.kind === 'student' ? heldBy(student ?? by) : contractIds.filter((id) => known.has(id));
  const poster = posterOf(by);
  const post = {
    id: newId('post'),
    at: Date.now(),
    text: clean,
    contractIds: [...new Set(audience)],
    by: { kind: poster.kind, id: poster.id, name: poster.name, photo: poster.photo ?? null },
    reactions: {},
  };
  return save({ ...data, posts: [post, ...data.posts] }) ? post : null;
}

export function togglePostReaction(postId, emoji, who, commentId = null) {
  const data = readOrSample();
  const post = data.posts.find((p) => p.id === postId);
  const target = commentId ? post?.comments.find((c) => c.id === commentId) : post;
  if (!target || !REACTIONS.includes(emoji)) return false;
  const people = target.reactions[emoji] ?? [];
  const next = people.includes(who.id) ? people.filter((x) => x !== who.id) : [...people, who.id];
  const reactions = { ...target.reactions, [emoji]: next };
  if (next.length === 0) delete reactions[emoji];
  target.reactions = reactions;
  return save(data);
}

// ---------- Comments ----------
export const canComment = (post) => post.commentsOff !== true;

export const isWriter = (item, who) => {
  const as = posterOf(who);
  return item.by.kind === as.kind && item.by.id === as.id;
};
export const canTurnOffComments = (post, who) => who.kind !== 'student' || isWriter(post, who);

export function setCommentsOff(postId, off, who) {
  const data = readOrSample();
  const post = data.posts.find((p) => p.id === postId);
  if (!post || !canTurnOffComments(post, who)) return false;
  post.commentsOff = Boolean(off);
  return save(data);
}

export function createComment(postId, by, text) {
  const clean = String(text ?? '').replace(/\s+$/, '').replace(/^\s*\n/, '').slice(0, POST_MAX);
  if (!clean.trim()) return null;
  const data = readOrSample();
  const post = data.posts.find((p) => p.id === postId);
  if (!post || !canComment(post)) return null;
  const poster = posterOf(by);
  const comment = {
    id: newId('cmt'),
    at: Date.now(),
    text: clean,
    by: { kind: poster.kind, id: poster.id, name: poster.name, photo: poster.photo ?? null },
    reactions: {},
  };
  post.comments = [...post.comments, comment];
  return save(data) ? comment : null;
}

// ---------- Pin, edit, delete ----------
export const canPin = (who) => who.kind !== 'student';

export function setPinned(postId, on, who) {
  const data = readOrSample();
  const post = data.posts.find((p) => p.id === postId);
  if (!post || !canPin(who)) return false;
  if (on) post.pinnedAt = Date.now();
  else delete post.pinnedAt;
  return save(data);
}

export function editPost(postId, text, who) {
  const clean = String(text ?? '').replace(/\s+$/, '').replace(/^\s*\n/, '').slice(0, POST_MAX);
  const data = readOrSample();
  const post = data.posts.find((p) => p.id === postId);
  if (!post || !clean.trim() || !isWriter(post, who)) return false;
  if (clean === post.text) return true;
  post.text = clean;
  post.editedAt = Date.now();
  return save(data);
}

export const canDelete = (item, who) => who.kind !== 'student' || isWriter(item, who);

export function deletePost(postId, who) {
  const data = readOrSample();
  const post = data.posts.find((p) => p.id === postId);
  if (!post || !canDelete(post, who)) return false;
  return save({ ...data, posts: data.posts.filter((p) => p.id !== postId) });
}

export function deleteComment(postId, commentId, who) {
  const data = readOrSample();
  const post = data.posts.find((p) => p.id === postId);
  const comment = post?.comments.find((c) => c.id === commentId);
  if (!comment || !canDelete(comment, who)) return false;
  post.comments = post.comments.filter((c) => c.id !== commentId);
  return save(data);
}

// ---------- New posts ----------
const newsFor = (student, who) => {
  const since = readOrSample().seenBy[who.id] ?? 0;
  return postsFor(student).some((p) => p.at > since && !isWriter(p, who));
};

export function markFeedSeen(who) {
  const data = readOrSample();
  if (!postsFor(null).some((p) => p.at > (data.seenBy[who.id] ?? 0))) return true;
  return save({ ...data, seenBy: { ...data.seenBy, [who.id]: Date.now() } });
}

export function useFeedNews(student) {
  const who = student ? { kind: 'student', id: student.id } : { kind: 'creator', id: 'creator' };
  const check = () => newsFor(student, who);
  const [news, setNews] = useState(check);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(() => onFeedChange(() => setNews(check())), [student?.id]);
  return news;
}

export function onFeedChange(fn) {
  const fromOtherTab = (e) => (e.key === KEY || e.key === null) && fn();
  window.addEventListener(CHANGED, fn);
  window.addEventListener('storage', fromOtherTab);
  return () => {
    window.removeEventListener(CHANGED, fn);
    window.removeEventListener('storage', fromOtherTab);
  };
}

// ---------- Sample posts ----------
// A few days of posts by the coach and made-up students (the same people
// as the sample chat rooms), with reactions. One is for the newest
// contract only.
function sampleFeed() {
  const now = Date.now();
  const hour = 60 * 60 * 1000;
  const newest = getAllServices()[0]?.id;
  const creator = { kind: 'creator', id: 'creator', name: mockAccount.name, photo: null };
  const person = (id, name) => ({ kind: 'student', id: `sample-${id}`, name, photo: null });
  const priya = person('priya', 'Priya Sharma');
  const rahul = person('rahul', 'Rahul Verma');
  const ananya = person('ananya', 'Ananya Iyer');
  const karthik = person('karthik', 'Karthik R');
  const ids = (...people) => people.map((p) => p.id);
  let n = 0;
  const post = (by, hoursAgo, text, reactions = {}, contractIds = [], comments = []) => ({
    id: `sample-post-${(n += 1)}`,
    at: now - hoursAgo * hour,
    text,
    contractIds,
    by,
    reactions,
    comments: comments.map(([who, ago, words, likes = {}], i) => ({
      id: `sample-cmt-${n}-${i + 1}`,
      at: now - ago * hour,
      text: words,
      by: who,
      reactions: likes,
    })),
  });

  return {
    sampleVersion: SAMPLE_VERSION,
    studentsPost: true,
    posts: [
      post(
        creator,
        2,
        'This week’s practice: 10 minutes every morning, before you check your phone.\n\nPost here when you’ve done day 1. I’ll be reading every one.',
        { '🙏': ids(priya, ananya), '👍': ids(rahul) },
        [],
        [
          [priya, 1.5, 'Starting tomorrow. Putting my phone in the other room tonight 😄', { '😂': ids(rahul) }],
          [creator, 1, 'That’s the trick, Priya.'],
        ],
      ),
      post(
        creator,
        6,
        'Saturday’s class moves to Sunday, same time. The Zoom link stays the same.',
        { '👍': ids(priya) },
        newest ? [newest] : [],
      ),
      post(priya, 20, 'Day 1 done! Harder than it sounds, but I feel so much calmer.', {
        '🎉': ids(creator, ananya, karthik),
        '❤️': ids(rahul),
      }),
      post(karthik, 50, 'What’s one book that changed how you practise? Mine was Light on Yoga.', { '👍': ids(ananya) }, [], [
        [ananya, 46, 'The Heart of Yoga, by Desikachar. Simple and kind.', { '🙏': ids(karthik) }],
        [rahul, 30, 'Adding both to my list, thanks!'],
      ]),
      post(
        creator,
        120,
        'Welcome to the community, everyone 👋\n\nThis is the place to share wins, ask questions and keep each other going between classes.',
        { '❤️': ids(priya, rahul, ananya, karthik), '🎉': ids(priya) },
      ),
    ],
  };
}
