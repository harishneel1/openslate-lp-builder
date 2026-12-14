import { useEffect, useState } from 'react';
import { REACTIONS, keepMentions, participantsOf } from './chatRooms';
import { holds, matchOf } from './courseAccess';
import { getAllServices } from './mockServices';
import { mockAccount } from './myPage';
import { currentMember, posterOf } from './team';
import { studentById } from './students';
import { readPhoto } from '../utils/readPhoto';
import { deleteBlob, loadBlob, saveBlob } from './fileBlobs';
import { contractLabel } from './uniqueNames';

// ------------------------------------------------------------
// The Feed's posts (CommunityPage.jsx, FeedPosts.jsx): one stream, newest
// first. Who sees a post is set on the post itself, with the contracts
// the coach already has. There's nothing to set up first.
//
// UI only. The real posts and access checks are built by the devs on the
// server; this keeps just enough in the browser to click through the
// screens. Kept in this browser as one record:
//   { studentsPost: true    students can write posts; false: only the coach
//     approveFirst: true    a student's post waits for the coach's Approve
//     blocked: [customer keys]  people the coach blocked from posting and
//                               commenting: 'e:<email>' and 'p:<last 10
//                               digits>', every one we know for them, so
//                               the block holds whichever they sign in with
//                               (older saves had stopped: [student ids];
//                               they're moved over when read)
//     outcomes: [{ id, at, studentId, kind: 'approved' | 'declined',
//                  postId (approved), text, photos (declined: what they
//                  wrote), note (the coach's, optional), closed }]
//     posts: [{ id, at, text,
//               photos: [data URLs]   up to PHOTOS_MAX, in order
//               mentions: [{ kind, id, name }]   the people named with @
//                 (comments have them too)
//               files: [{ id, name, size, type }]   videos and other files,
//                 up to FILES_MAX, each up to FILE_MB; the files themselves
//                 are in IndexedDB by id (missing on old posts)
//               pending: true         waiting for the coach's Approve
//               contractIds: [...]   who sees it: [] for all contracts
//               by: { kind: 'creator' | 'team' | 'student', id, name, photo },
//               reactions: { '👍': [person ids] },
//               comments: [{ id, at, text, by, reactions, replyTo }]   oldest first;
//                 replyTo: the id of the comment it answers (always a
//                 top-level one: replies go one level deep), or missing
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
// Its writer can change a post's text and attachments; its writer or the
// coach can delete it (its comments go with it). A comment: its writer,
// the coach, or the post's writer can delete it (its replies go with it).
// Photos: up to 10 on a post, in the order picked (a post can be photos
// alone). Shrunk in the browser here; the real app uploads them.
// Blocked people (the owner only: from their card in the Feed, or their
// Customers page): no box, and no commenting anywhere, their own posts
// too; they still read and react. Their posts and comments stay; one
// waiting for approval stays on Pending as usual. Kept by customer
// (email or phone), not by student account, so anyone on Customers can be
// blocked, and it holds whenever they open the Feed. No email: their
// boxes show locked.
// Approve first (Who can post?, by the Feed's greeting): a student's new
// post shows only to them, in their Feed, and to the coach, on Pending.
// Approve puts it in the Feed as new (its time is then); Decline deletes
// it. Either way the student hears, privately, on their own Feed
// (outcomesFor): "Your post is live", or "<coach> didn't share your post
// this time", with the coach's note when there is one.
// New posts: posts by others they can see, since they last had the Feed
// open, put a dot on the Feed tab (AcademyTop.jsx, AppLayout.jsx).
//
// The first time the Feed opens, a few sample posts are made, so there's
// something to look at until the coach writes their own. One of them is
// for the newest contract only.
//
// postsFor(student) → the posts they can see: waiting ones first, then
//   pinned, then newest first (for the coach, student null, every post
//   but the waiting ones, which are on Pending: PendingPosts.jsx)
// audienceOf(post) → 'All contracts', 'Yoga batch' or 'Yoga batch +1';
//   audienceNames(post) → every contract's whole name, or null for all
// isLockedOut(who, student) → true for a stopped student who'd otherwise
//   have the box (they see it greyed)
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
// createComment(postId, by, text, mentions, replyTo) → the comment, or null
//   when it's empty, comments are off, or it didn't save. replyTo: the
//   comment it answers; a reply to a reply goes under the same top comment
// repliesOf(post, commentId) → the replies under a comment, oldest first
// isWriter(item, who) → true when they wrote the post or comment
// canPin(who), setPinned(postId, on, who) → true when it saved
// editPost(postId, text, who, contractIds, mentions, { photos, files }) →
//   true when it saved (its writer only)
// canDelete(item, who) → its writer or the coach
// canDeleteComment(post, comment, who) → its writer, the coach, or the
//   post's writer
// deletePost(postId, who), deleteComment(postId, commentId, who) → true
//   when it saved
// PHOTOS_MAX; readPostPhoto(file) → a data URL (throws an Error that's
//   safe to show)
// FILES_MAX, FILE_MB; fileTooBig(file) → '' or a line to show;
//   keepPostFile(file) → a promise of { id, name, size, type } or null;
//   loadPostFile(f) → a promise of the Blob or null; filesOf(post); isVideo(f)
// isStopped(student id) → true when they're blocked;
//   setStopped(student id, on, who) → true when it saved (the owner only)
// isBlocked(customer), setBlocked(customer, on, who) → the same, from a
//   customer (customers.js: { id, email, phone }), for Customers
// blockedKeys() → every key blocked, to test customers against
// approveFirst(), setApproveFirst(on) → true when it saved
// approvePost(postId, who), declinePost(postId, who, note) → true when it
//   saved
// outcomesFor(student) → what they haven't closed yet, newest first
// closeOutcome(id) → true when it saved
// waitingPosts() → the posts waiting for the coach, newest first (Pending
//   and the bell)
// markFeedSeen(who) → true when it saved: they've seen every post now
// useFeedNews(student) → true while there's a post they haven't seen, or a
//   comment naming them; follows new posts
// mentionable(contractIds, who, student) → [{ kind, id, name, photo }] who
//   can be named with @ (contractIds null: a student writer's own); names(post or comment, who, student) → true when it
//   names them; mentionsOfCoach() → [{ post, item }] naming the coach
// focusFeed(postId, commentId) before opening the Feed; takeFeedFocus() →
//   { postId, commentId } once, or null; onFeedFocus(fn)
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
  approveFirst: data.approveFirst === true,
  blocked: blockedOf(data),
  outcomes: data.outcomes ?? [],
  posts: data.posts.map((p) => ({
    ...p,
    contractIds: p.contractIds ?? [],
    photos: p.photos ?? [],
    reactions: p.reactions ?? {},
    comments: (p.comments ?? []).map((c) => ({ ...c, reactions: c.reactions ?? {} })),
    commentsOff: p.commentsOff === true,
  })),
});

const isSample = (p) => String(p.id).startsWith('sample-');

// The sample posts change as the screens grow (contracts, comments); older
// copies are swapped for the new ones, keeping the switch and any posts
// written since
const SAMPLE_VERSION = 4;

function readOrSample() {
  const data = read();
  if (data && data.sampleVersion === SAMPLE_VERSION) return filled(data);
  const fresh = sampleFeed();
  if (data) {
    fresh.studentsPost = data.studentsPost !== false;
    fresh.seenBy = data.seenBy ?? {};
    fresh.approveFirst = data.approveFirst === true;
    fresh.blocked = blockedOf(data);
    fresh.outcomes = data.outcomes ?? [];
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

const order = (a, b) => Number(Boolean(b.pending)) - Number(Boolean(a.pending)) || (b.pinnedAt ?? 0) - (a.pinnedAt ?? 0) || b.at - a.at;

export function postsFor(student) {
  const posts = [...readOrSample().posts].sort(order);
  if (!student) return posts.filter((p) => !p.pending);
  const mine = new Set(heldBy(student));
  return posts.filter(
    (p) =>
      (p.by.kind === 'student' && p.by.id === student.id) ||
      (!p.pending && (p.contractIds.length === 0 ? mine.size > 0 : p.contractIds.some((id) => mine.has(id)))),
  );
}

export function audienceOf(post) {
  const names = audienceNames(post);
  if (names === null) return 'All contracts';
  if (names.length === 0) return 'A deleted contract';
  return names.length === 1 ? names[0] : `${names[0]} +${names.length - 1}`;
}

// Every contract a post goes to, by its whole name; null for all contracts
export function audienceNames(post) {
  if (post.contractIds.length === 0) return null;
  const contracts = contractsById();
  return post.contractIds.map((id) => contracts.get(id)).filter(Boolean).map(contractLabel);
}

export const pickableContracts = () => getAllServices().map((c) => ({ id: c.id, title: contractLabel(c) }));

export const studentsPost = () => readOrSample().studentsPost;

export function setStudentsPost(on) {
  return save({ ...readOrSample(), studentsPost: Boolean(on) });
}

export const canWrite = (who, student = null) =>
  who.kind !== 'student' || (studentsPost() && !isStopped(who.id) && heldBy(student ?? who).length > 0);

// A student the coach stopped, who'd otherwise have the box: they see it
// greyed, locked
export const isLockedOut = (who, student = null) =>
  who.kind === 'student' && isStopped(who.id) && studentsPost() && heldBy(student ?? who).length > 0;

export function createPost(by, text, { contractIds = [], student = null, photos = [], files = [], mentions = [] } = {}) {
  const clean = String(text ?? '').replace(/\s+$/, '').replace(/^\s*\n/, '').slice(0, POST_MAX);
  const pics = photos.slice(0, PHOTOS_MAX);
  const attached = files.slice(0, FILES_MAX);
  if ((!clean.trim() && pics.length === 0 && attached.length === 0) || !canWrite(by, student)) return null;
  const data = readOrSample();
  const known = contractsById();
  const audience = by.kind === 'student' ? heldBy(student ?? by) : contractIds.filter((id) => known.has(id));
  const poster = posterOf(by);
  const post = {
    id: newId('post'),
    at: Date.now(),
    text: clean,
    contractIds: [...new Set(audience)],
    photos: pics,
    files: attached,
    mentions: mentionsIn(clean, mentions),
    by: { kind: poster.kind, id: poster.id, name: poster.name, photo: poster.photo ?? null },
    reactions: {},
  };
  if (by.kind === 'student' && data.approveFirst) post.pending = true;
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

export const repliesOf = (post, commentId) => post.comments.filter((c) => c.replyTo === commentId);

export function createComment(postId, by, text, mentions = [], replyTo = null) {
  const clean = String(text ?? '').replace(/\s+$/, '').replace(/^\s*\n/, '').slice(0, POST_MAX);
  if (!clean.trim()) return null;
  const data = readOrSample();
  const post = data.posts.find((p) => p.id === postId);
  if (!post || !canComment(post) || post.pending || (by.kind === 'student' && isStopped(by.id))) return null;
  // One level deep: a reply to a reply goes under its top comment
  let parent = null;
  if (replyTo) {
    parent = post.comments.find((c) => c.id === replyTo);
    if (parent?.replyTo) parent = post.comments.find((c) => c.id === parent.replyTo);
    if (!parent) return null;
  }
  const poster = posterOf(by);
  const comment = {
    id: newId('cmt'),
    at: Date.now(),
    text: clean,
    mentions: mentionsIn(clean, mentions),
    by: { kind: poster.kind, id: poster.id, name: poster.name, photo: poster.photo ?? null },
    reactions: {},
    ...(parent ? { replyTo: parent.id } : {}),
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

// photos, files: what's on it now, when they changed (the same composer
// as a new post); left out, they stay as they are
export function editPost(postId, text, who, contractIds, mentions = [], { photos, files } = {}) {
  const clean = String(text ?? '').replace(/\s+$/, '').replace(/^\s*\n/, '').slice(0, POST_MAX);
  const data = readOrSample();
  const post = data.posts.find((p) => p.id === postId);
  if (!post || !isWriter(post, who)) return false;
  const pics = (photos ?? post.photos).slice(0, PHOTOS_MAX);
  const attached = (files ?? filesOf(post)).slice(0, FILES_MAX);
  if (!clean.trim() && pics.length === 0 && attached.length === 0) return false;
  // Who sees it: only the coach's own posts; a student's follows their contracts
  if (contractIds && post.by.kind !== 'student') post.contractIds = [...contractIds];
  const kept = new Set(attached.map((f) => f.id));
  const gone = filesOf(post).filter((f) => !kept.has(f.id));
  const changed =
    clean !== post.text ||
    pics.length !== post.photos.length ||
    pics.some((src, i) => src !== post.photos[i]) ||
    attached.length !== filesOf(post).length ||
    attached.some((f, i) => f.id !== filesOf(post)[i]?.id);
  if (changed) {
    post.text = clean;
    post.photos = pics;
    post.files = attached;
    post.mentions = mentionsIn(clean, [...(post.mentions ?? []), ...mentions]);
    post.editedAt = Date.now();
  }
  const ok = save(data);
  if (ok) gone.forEach((f) => deleteBlob(f.id));
  return ok;
}

export const canDelete = (item, who) => who.kind !== 'student' || isWriter(item, who);

export function deletePost(postId, who) {
  const data = readOrSample();
  const post = data.posts.find((p) => p.id === postId);
  if (!post || !canDelete(post, who)) return false;
  const ok = save({ ...data, posts: data.posts.filter((p) => p.id !== postId) });
  if (ok) dropFiles(post);
  return ok;
}

// A comment: its writer, the coach, or whoever wrote the post it's under
export const canDeleteComment = (post, comment, who) => canDelete(comment, who) || isWriter(post, who);

export function deleteComment(postId, commentId, who) {
  const data = readOrSample();
  const post = data.posts.find((p) => p.id === postId);
  const comment = post?.comments.find((c) => c.id === commentId);
  if (!comment || !canDeleteComment(post, comment, who)) return false;
  post.comments = post.comments.filter((c) => c.id !== commentId && c.replyTo !== commentId);
  return save(data);
}

// ---------- Photos ----------
export const PHOTOS_MAX = 10;
export const readPostPhoto = (file) => readPhoto(file, { maxSide: 1200 });

// Videos and other files: their name, size and type here, the file itself
// in the browser's IndexedDB (fileBlobs.js) by its id
export const FILES_MAX = 4;
export const FILE_MB = 50;
export const filesOf = (post) => post.files ?? [];
export const isVideo = (f) => String(f.type).startsWith('video/');
export const fileTooBig = (file) => (file.size > FILE_MB * 1024 * 1024 ? `${file.name} is over ${FILE_MB} MB.` : '');
// → a promise of { id, name, size, type }, or null if it couldn't be kept
export async function keepPostFile(file) {
  const id = newId('file');
  const ok = await saveBlob(id, file);
  return ok ? { id, name: file.name, size: file.size, type: file.type || 'application/octet-stream' } : null;
}
export const loadPostFile = (f) => loadBlob(f.id);
const dropFiles = (post) => filesOf(post).forEach((f) => deleteBlob(f.id));

// ---------- Blocking someone, approving posts ----------
const lowerOf = (v) => String(v ?? '').trim().toLowerCase();
const last10 = (v) => String(v ?? '').replace(/\D/g, '').slice(-10);

// Every key a person is known by: 'e:<email>' and 'p:<last 10 digits>'
function keysOf({ id = null, email, phone, emails, phones } = {}) {
  const keys = new Set();
  if (/^[ep]:/.test(String(id ?? ''))) keys.add(String(id));
  (emails ?? [email]).map(lowerOf).filter(Boolean).forEach((e) => keys.add(`e:${e}`));
  (phones ?? [phone]).map(last10).filter((p) => p.length === 10).forEach((p) => keys.add(`p:${p}`));
  return [...keys];
}

// A Feed person's keys, from their student id
function studentKeys(studentId) {
  const id = String(studentId ?? '');
  if (/^[ep]:/.test(id)) return [id];
  // Prototype only: the sample people ('sample-priya') are the sample
  // customers of the same first name (priya@example.com), as in customers.js
  if (id.startsWith('sample-')) return [`e:${id.slice(7)}@example.com`];
  const s = studentById(id);
  return s ? keysOf(s) : [];
}

// The saved list, moving older saves' stopped student ids over
function blockedOf(data) {
  if (Array.isArray(data.blocked)) return data.blocked;
  return [...new Set((data.stopped ?? []).flatMap(studentKeys))];
}

// The owner alone blocks and unblocks: not a student, not a team member
const canBlock = (who) => who.kind !== 'student' && !currentMember();

export const blockedKeys = () => readOrSample().blocked;

const anyBlocked = (keys) => {
  const list = blockedKeys();
  return keys.some((k) => list.includes(k));
};

function saveBlock(keys, on, who) {
  if (!canBlock(who) || keys.length === 0) return false;
  const data = readOrSample();
  const rest = data.blocked.filter((k) => !keys.includes(k));
  return save({ ...data, blocked: on ? [...rest, ...keys] : rest });
}

export const isStopped = (studentId) => anyBlocked(studentKeys(studentId));
export const setStopped = (studentId, on, who) => saveBlock(studentKeys(studentId), on, who);
export const isBlocked = (customer) => anyBlocked(keysOf(customer));
export const setBlocked = (customer, on, who) => saveBlock(keysOf(customer), on, who);

export const approveFirst = () => readOrSample().approveFirst;

export function setApproveFirst(on) {
  return save({ ...readOrSample(), approveFirst: Boolean(on) });
}

export function approvePost(postId, who) {
  const data = readOrSample();
  const post = data.posts.find((p) => p.id === postId);
  if (!post?.pending || who.kind === 'student') return false;
  delete post.pending;
  post.at = Date.now();
  data.outcomes = [...data.outcomes, outcome(post, 'approved')];
  return save(data);
}

export function declinePost(postId, who, note = '') {
  const data = readOrSample();
  const post = data.posts.find((p) => p.id === postId && p.pending);
  if (who.kind === 'student' || !post) return false;
  const ok = save({
    ...data,
    posts: data.posts.filter((p) => p.id !== postId),
    outcomes: [...data.outcomes, outcome(post, 'declined', String(note ?? '').trim().slice(0, 300))],
  });
  if (ok) dropFiles(post);
  return ok;
}

const outcome = (post, kind, note = '') => ({
  id: newId('out'),
  at: Date.now(),
  studentId: post.by.id,
  kind,
  ...(kind === 'approved' ? { postId: post.id } : { text: post.text, photos: post.photos }),
  note,
  closed: false,
});

export const outcomesFor = (student) =>
  student ? readOrSample().outcomes.filter((o) => o.studentId === student.id && !o.closed).sort((a, b) => b.at - a.at) : [];

export function closeOutcome(id) {
  const data = readOrSample();
  const o = data.outcomes.find((x) => x.id === id);
  if (!o) return false;
  o.closed = true;
  return save(data);
}

export const waitingPosts = () => readOrSample().posts.filter((p) => p.pending).sort((a, b) => b.at - a.at);

// ---------- @mentions ----------
// Who can be named in a post or its comments: the people who can see it.
// The coach, everyone holding its contracts (all of them for "All
// contracts"), and anyone who's written in the Feed; not the writer.
export function mentionable(contractIds, who, student = null) {
  const to = contractIds ?? (who.kind === 'student' ? heldBy(student ?? who) : []);
  const ids = to.length ? to : getAllServices().map((c) => c.id);
  const people = participantsOf({ contractIds: ids }).map(({ kind, id, name, photo }) => ({ kind, id, name, photo: photo ?? null }));
  const names = new Set(people.map((p) => p.name.toLowerCase()));
  for (const post of readOrSample().posts) {
    for (const by of [post.by, ...post.comments.map((c) => c.by)]) {
      if (by.kind !== 'student' || names.has(by.name.toLowerCase())) continue;
      names.add(by.name.toLowerCase());
      people.push({ kind: by.kind, id: by.id, name: by.name, photo: by.photo ?? null });
    }
  }
  const me = posterOf(who);
  return people.filter((p) => p.name && !(p.kind === me.kind && p.id === me.id) && p.name !== me.name);
}

const mentionsIn = keepMentions; // chatRooms.js

// Is this person named? A student by their id, or by any email or number
// they've had (the people holding a contract are known by those)
export function names(item, who, student = null) {
  return (item.mentions ?? []).some((m) => {
    if (who.kind !== 'student') return m.kind === 'creator';
    if (m.kind !== 'student') return false;
    if (m.id === who.id) return true;
    const match = matchOf(student ?? who);
    return (m.id.startsWith('e:') && match.emails.has(m.id.slice(2))) || (m.id.startsWith('p:') && match.phones.has(m.id.slice(2)));
  });
}

// Comments that name the coach, newest first, for the bell
export function mentionsOfCoach() {
  const out = [];
  for (const post of readOrSample().posts) {
    if (post.by.kind === 'student' && !post.pending && names(post, { kind: 'creator' })) out.push({ post, item: post });
    for (const c of post.comments) if (c.by.kind === 'student' && names(c, { kind: 'creator' })) out.push({ post, item: c });
  }
  return out.sort((a, b) => b.item.at - a.item.at);
}

// ---------- New posts ----------
// New: a post they haven't seen, or a comment naming them
const newsFor = (student, who) => {
  const since = readOrSample().seenBy[who.id] ?? 0;
  return postsFor(student).some(
    (p) => (p.at > since && !isWriter(p, who)) || p.comments.some((c) => c.at > since && !isWriter(c, who) && names(c, who, student)),
  );
};

export function markFeedSeen(who) {
  const data = readOrSample();
  const since = data.seenBy[who.id] ?? 0;
  if (!postsFor(null).some((p) => p.at > since || p.comments.some((c) => c.at > since))) return true;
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

// ---------- Opening the Feed at a post ----------
// The bell sets where to go (a post, or a comment under it) before it
// opens the Feed; the Feed takes it once, scrolls there and tints it
const FOCUS = 'pagebuilder:feed-focus';
const FOCUSED = 'feed-focus';

export function focusFeed(postId, commentId = null) {
  try {
    sessionStorage.setItem(FOCUS, JSON.stringify({ postId, commentId }));
  } catch {
    // nothing to keep it in: the Feed opens at the top
  }
  window.dispatchEvent(new Event(FOCUSED));
}

export function takeFeedFocus() {
  try {
    const raw = sessionStorage.getItem(FOCUS);
    sessionStorage.removeItem(FOCUS);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

export function onFeedFocus(fn) {
  window.addEventListener(FOCUSED, fn);
  return () => window.removeEventListener(FOCUSED, fn);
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
    // [who, hours ago, text, reactions, the number of the comment it replies to]
    comments: comments.map(([who, ago, words, likes = {}, replyTo = 0], i) => ({
      id: `sample-cmt-${n}-${i + 1}`,
      at: now - ago * hour,
      text: words,
      by: who,
      reactions: likes,
      ...(replyTo ? { replyTo: `sample-cmt-${n}-${replyTo}` } : {}),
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
          [creator, 1, 'That’s the trick, Priya.', {}, 1],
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
