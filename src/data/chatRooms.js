import { getAllServices } from './mockServices';
import { holds, matchOf } from './courseAccess';
import { mockAccount } from './myPage';
import { loadBookings } from './bookingsStore';
import { isRemoved, peopleOf } from './webinarSignups';
import { contractSignupsOf, isRefunded } from './contractSignupsStore';
import { posterOf } from './team';

// ------------------------------------------------------------
// Chat rooms: the rooms under Community → Messages (CommunityMessages.jsx).
//
// UI only. The real rooms, messages and access checks are built by the
// devs on the server; this keeps just enough in the browser to click
// through the screens. Rooms are kept in this browser, one record each:
//   { id: 'room-…', name, photo (a small data URL, or null),
//     contractIds: [...]   whose holders are in the room,
//     everyone: true       students can send messages in it (Room info →
//                          Who can send messages: All students); false:
//                          Only me, the creator
//     peers: false         students in it can message each other privately
//                          (directChats.js); starts off
//     sample: true         on the made-up rooms below,
//     createdAt,
//     readBy: { [person id]: when they last had it open },
//     messages: [{ id, at, text,
//                  by: { kind: 'creator' | 'team' | 'student', id, name, photo },
//                  ('team': an admin, posting as themselves; data/team.js)
//                  reactions: { '👍': [person ids] },
//                  replies: [{ id, at, text, by, reactions }],
//                  removed: true   the coach removed it (removeMessage) }] }
// Messages and replies are oldest first. A person's id: 'creator' for the
// coach, else the student's id.
//
// Access: the creator is in every room. A student is in a room when they
// hold any of its contracts (courseAccess.js), matched by any email or
// number they've had.
//
// The first time Messages opens, two sample rooms are made, so there's
// something to look at until the coach makes their own.
//
// loadRooms() → every room, the one with the newest message first
// roomsFor(student) → the rooms they're in (every room for the creator,
//   student null)
// newRoomId() → an id for a room about to be made (its picture's tint)
// createRoom({ id, name, photo, contractIds }) → the new room, or null when it
//   didn't save. Everyone can message; peer to peer starts off.
// updateRoom(id, changes) → true when it saved: any of name, photo,
//   contractIds, everyone, peers
// deleteRoom(id) → true when it saved; its messages go with it
// canPost(room, who), peersAllowed(room)
// participantsOf(room) → [{ kind, id, name, photo, contact }]: the creator
//   first, then everyone holding one of its contracts, A to Z. The sample
//   rooms' made-up people are the ones who've written in them.
// postMessage(roomId, by, text, mentions) → the message, or null when it's
//   empty, they can't message here, or it didn't save
// mentionableIn(room, who) → who they can name with @: everyone in it but them
// keepMentions(text, people) → [{ kind, id, name }]: those still named in
//   the text with @, once each (saved on a message, reply, post or comment)
// lastMessage(room) → its newest message, or null
// canReply(room, who): whoever can send messages in it can reply to any
// postReply(roomId, messageId, by, text, mentions) → the reply, or null
// canRemove(who): the coach (and their team) can remove any message or
//   reply in a room
// removeMessage(roomId, messageId, replyId or null, who) → true when it
//   saved. Its text, @names and reactions go; it stays in its place,
//   removed: true, showing "Message removed" (a message keeps its replies)
// textOf(message) → its text, or "Message removed"
// toggleReaction(roomId, messageId, replyId or null, emoji, who) → true when
//   it saved: adds theirs, or takes it off when it's there
// REACTIONS: the quick row
// markRead(roomId, who) → true when it saved
// unreadOf(room, who) → how many messages and replies others have written
//   since they last had it open
// onRoomsChange(fn) → runs fn when a room or a private chat changes (here
//   or in another tab); returns the function that stops it
// messagesPath, roomPath(id) → Messages, and one room in it
// ------------------------------------------------------------

const KEY = 'pagebuilder:chat-rooms';
const CHANGED = 'chat-rooms-changed';
const MAX_TEXT = 4000;

export const messagesPath = '/web/community/messages';
export const roomPath = (id) => `${messagesPath}/${encodeURIComponent(id)}`;

const newId = (prefix) => `${prefix}-${Date.now().toString(36)}${Math.random().toString(36).slice(2, 7)}`;

function read() {
  try {
    const raw = localStorage.getItem(KEY);
    if (raw === null) return null;
    const list = JSON.parse(raw);
    return Array.isArray(list) ? list.filter((r) => r && typeof r.id === 'string') : [];
  } catch {
    return [];
  }
}

function save(list) {
  try {
    localStorage.setItem(KEY, JSON.stringify(list));
    window.dispatchEvent(new Event(CHANGED));
    return true;
  } catch {
    return false;
  }
}

// Newest activity first: a room's newest message, else when it was made
const lastAt = (room) =>
  Math.max(room.createdAt ?? 0, ...(room.messages ?? []).flatMap((m) => [m.at, ...(m.replies ?? []).map((x) => x.at)]));

// Every field there, for rooms saved before it was added
const filledMessage = (m) => ({ ...m, reactions: m.reactions ?? {}, replies: (m.replies ?? []).map((x) => ({ ...x, reactions: x.reactions ?? {} })) });
const filled = (r) => ({
  ...r,
  contractIds: r.contractIds ?? [],
  everyone: r.everyone ?? true,
  peers: r.peers ?? false,
  readBy: r.readBy ?? {},
  messages: (r.messages ?? []).map(filledMessage),
});

// The sample rooms change as the screens grow (replies, reactions);
// older copies are swapped for the new ones, keeping their contracts
const SAMPLE_VERSION = 2;

function readOrSample() {
  let list = read();
  if (list === null) {
    list = sampleRooms();
    save(list);
  } else if (list.some((r) => r.sample && r.sampleVersion !== SAMPLE_VERSION)) {
    const fresh = new Map(sampleRooms().map((r) => [r.id, r]));
    list = list.map((r) => (r.sample && fresh.has(r.id) ? { ...fresh.get(r.id), contractIds: r.contractIds } : r));
    save(list);
  }
  return list;
}

export function loadRooms() {
  return readOrSample().map(filled).sort((a, b) => lastAt(b) - lastAt(a));
}

export const getRoom = (id) => loadRooms().find((r) => r.id === id) ?? null;

const NAME_MAX = 60;
export const ROOM_NAME_MAX = NAME_MAX;

export const newRoomId = () => newId('room');

export function createRoom({ id = newRoomId(), name, photo = null, contractIds = [] }) {
  const clean = String(name ?? '').trim().slice(0, NAME_MAX);
  if (!clean || contractIds.length === 0) return null;
  const room = filled({
    id,
    name: clean,
    photo,
    contractIds: [...contractIds],
    everyone: true,
    peers: false,
    createdAt: Date.now(),
  });
  return save([...readOrSample(), room]) ? room : null;
}

export function updateRoom(id, changes) {
  const list = readOrSample();
  const room = list.find((r) => r.id === id);
  if (!room) return false;
  const next = { ...changes };
  if ('name' in next) {
    next.name = String(next.name ?? '').trim().slice(0, NAME_MAX);
    if (!next.name) return false;
  }
  if ('contractIds' in next && next.contractIds.length === 0) return false;
  Object.assign(room, next);
  return save(list);
}

export const deleteRoom = (id) => save(readOrSample().filter((r) => r.id !== id));

export const REACTIONS = ['👍', '❤️', '😂', '😮', '🙏', '🎉'];

export const canReply = (room, who) => canPost(room, who);

const personOf = (p) => ({ kind: p.kind, id: p.id, name: p.name, photo: p.photo ?? null });

const mine = (m, who) => m.by.kind === who.kind && m.by.id === who.id;

export function postReply(roomId, messageId, by, text, mentions = []) {
  const clean = String(text ?? '').replace(/\s+$/, '').replace(/^\s*\n/, '').slice(0, MAX_TEXT);
  if (!clean.trim()) return null;
  const list = read() ?? [];
  const room = list.find((r) => r.id === roomId);
  const message = room?.messages?.find((m) => m.id === messageId);
  if (!message || !canReply(filled(room), by)) return null;
  const reply = {
    id: newId('rep'),
    at: Date.now(),
    text: clean,
    mentions: keepMentions(clean, mentions),
    by: personOf(posterOf(by)),
    reactions: {},
  };
  message.replies = [...(message.replies ?? []), reply];
  room.readBy = { ...room.readBy, [by.id]: reply.at };
  return save(list) ? reply : null;
}

export const canRemove = (who) => who.kind !== 'student';

export const textOf = (m) => (m.removed ? 'Message removed' : m.text);

export function removeMessage(roomId, messageId, replyId, who) {
  if (!canRemove(who)) return false;
  const list = read() ?? [];
  const room = list.find((r) => r.id === roomId);
  const message = room?.messages?.find((m) => m.id === messageId);
  const target = replyId ? message?.replies?.find((x) => x.id === replyId) : message;
  if (!target) return false;
  Object.assign(target, { removed: true, text: '', mentions: [], reactions: {} });
  return save(list);
}

export function toggleReaction(roomId, messageId, replyId, emoji, who) {
  const list = read() ?? [];
  const room = list.find((r) => r.id === roomId);
  const message = room?.messages?.find((m) => m.id === messageId);
  const target = replyId ? message?.replies?.find((x) => x.id === replyId) : message;
  if (!target || !REACTIONS.includes(emoji)) return false;
  const people = target.reactions?.[emoji] ?? [];
  const next = people.includes(who.id) ? people.filter((x) => x !== who.id) : [...people, who.id];
  const reactions = { ...target.reactions, [emoji]: next };
  if (next.length === 0) delete reactions[emoji];
  target.reactions = reactions;
  return save(list);
}

export function markRead(roomId, who) {
  const list = read() ?? [];
  const room = list.find((r) => r.id === roomId);
  if (!room) return false;
  if (unreadOf(filled(room), who) === 0) return true;
  room.readBy = { ...room.readBy, [who.id]: Date.now() };
  return save(list);
}

export function unreadOf(room, who) {
  const since = room.readBy?.[who.id] ?? 0;
  let n = 0;
  for (const m of room.messages ?? []) {
    if (m.at > since && !mine(m, who)) n += 1;
    for (const x of m.replies ?? []) if (x.at > since && !mine(x, who)) n += 1;
  }
  return n;
}

export function canPost(room, who) {
  return who.kind === 'creator' || room.everyone !== false;
}
export const peersAllowed = (room) => room.peers === true;

// ---------- Who's in a room ----------
const lower = (v) => String(v ?? '').trim().toLowerCase();
const last10 = (v) => String(v?.number ?? v ?? '').replace(/\D/g, '').slice(-10);

// Everyone holding a contract now, with their name (courseAccess.js's
// holdersOf, which leaves names out)
function holdersWithNames(contract) {
  if (contract.callId) {
    return loadBookings()
      .filter((b) => b.serviceId === contract.callId && b.status !== 'cancelled')
      .map((b) => ({ name: b.guest?.name, email: b.guest?.email, phone: b.guest?.phone }));
  }
  if (contract.webinarId) {
    return peopleOf(contract.webinarId)
      .filter((p) => !isRemoved(p))
      .map((p) => ({ name: p.name, email: p.email, phone: p.phone }));
  }
  return contractSignupsOf(contract.id)
    .filter((r) => !isRefunded(r))
    .map((r) => ({ name: r.name, email: r.email, phone: r.phone }));
}

export function participantsOf(room) {
  const creator = { kind: 'creator', id: 'creator', name: mockAccount.name, photo: null, contact: '' };
  const people = new Map();
  if (room.sample) {
    for (const m of room.messages ?? []) {
      if (m.by.kind === 'student') people.set(m.by.id, { ...m.by, contact: '' });
    }
  }
  const contracts = new Map(getAllServices().map((c) => [c.id, c]));
  for (const id of room.contractIds ?? []) {
    const contract = contracts.get(id);
    if (!contract) continue;
    for (const h of holdersWithNames(contract)) {
      const key = lower(h.email) ? `e:${lower(h.email)}` : last10(h.phone) ? `p:${last10(h.phone)}` : null;
      if (!key) continue;
      const known = people.get(key);
      const name = String(h.name ?? '').trim();
      if (known && known.name) continue;
      const contact = lower(h.email) || String(h.phone?.number ?? h.phone ?? '');
      people.set(key, { kind: 'student', id: key, name: name || contact, photo: null, contact });
    }
  }
  const sorted = [...people.values()].sort((a, b) => a.name.localeCompare(b.name));
  return [creator, ...sorted];
}

export function mentionableIn(room, who) {
  const me = posterOf(who);
  return participantsOf(room)
    .filter((p) => p.name && !(p.kind === me.kind && p.id === me.id) && p.name !== me.name)
    .map(({ kind, id, name, photo }) => ({ kind, id, name, photo: photo ?? null }));
}

export function keepMentions(text, people) {
  const kept = new Map();
  for (const p of people ?? []) {
    if (p?.name && text.includes(`@${p.name}`)) kept.set(`${p.kind}:${p.id}`, { kind: p.kind, id: p.id, name: p.name });
  }
  return [...kept.values()];
}

export function roomsFor(student) {
  const rooms = loadRooms();
  if (!student) return rooms;
  const match = matchOf(student);
  const contracts = new Map(getAllServices().map((c) => [c.id, c]));
  return rooms.filter((room) => (room.contractIds ?? []).some((id) => contracts.has(id) && holds(contracts.get(id), match)));
}

export const lastMessage = (room) => room?.messages?.at(-1) ?? null;

export function postMessage(roomId, by, text, mentions = []) {
  const clean = String(text ?? '').replace(/\s+$/, '').replace(/^\s*\n/, '').slice(0, MAX_TEXT);
  if (!clean.trim()) return null;
  const list = read() ?? [];
  const room = list.find((r) => r.id === roomId);
  if (!room || !canPost(filled(room), by)) return null;
  const message = {
    id: newId('msg'),
    at: Date.now(),
    text: clean,
    mentions: keepMentions(clean, mentions),
    by: personOf(posterOf(by)),
  };
  room.messages = [...(room.messages ?? []), message];
  room.readBy = { ...room.readBy, [by.id]: message.at };
  return save(list) ? message : null;
}

export function onRoomsChange(fn) {
  const fromOtherTab = (e) => {
    if (e.key === KEY || e.key === 'pagebuilder:direct-chats' || e.key === null) fn();
  };
  window.addEventListener(CHANGED, fn);
  window.addEventListener('storage', fromOtherTab);
  return () => {
    window.removeEventListener(CHANGED, fn);
    window.removeEventListener('storage', fromOtherTab);
  };
}

// ---------- Sample rooms ----------
// Two rooms with a few days of talk in them, on the newest contracts, with
// replies and reactions, and the last few messages not yet read by the coach.
// The people in them are made up.
function sampleRooms() {
  const now = Date.now();
  const day = 24 * 60 * 60 * 1000;
  const at = (daysAgo, hour, minute) => {
    const d = new Date(now - daysAgo * day);
    d.setHours(hour, minute, 0, 0);
    return Math.min(d.getTime(), now - 60_000 * (1 + daysAgo));
  };
  const contracts = getAllServices().filter((c) => !c.deleted);
  const creator = { kind: 'creator', id: 'creator', name: mockAccount.name, photo: null };
  const person = (id, name) => ({ kind: 'student', id: `sample-${id}`, name, photo: null });
  const priya = person('priya', 'Priya Sharma');
  const rahul = person('rahul', 'Rahul Verma');
  const ananya = person('ananya', 'Ananya Iyer');
  const karthik = person('karthik', 'Karthik R');
  let n = 0;
  const msg = (by, when, text, { replies = [], reactions = {} } = {}) => ({
    id: `sample-msg-${(n += 1)}`,
    at: when,
    text,
    by,
    reactions,
    replies,
  });
  const ids = (...people) => people.map((p) => p.id);

  return [
    {
      id: 'room-sample-general',
      name: 'General Discussion',
      photo: null,
      contractIds: contracts.slice(0, 2).map((c) => c.id),
      everyone: true,
      peers: true,
      sample: true,
      sampleVersion: SAMPLE_VERSION,
      createdAt: at(6, 10, 0),
      readBy: { creator: at(1, 8, 0) },
      messages: [
        msg(creator, at(6, 10, 2), 'Hey everyone,\nWelcome to the room. Let’s get the conversations flowing!', {
          reactions: { '👍': ids(priya, rahul, ananya), '🎉': ids(karthik) },
        }),
        msg(priya, at(6, 11, 40), 'Thanks Harish! Excited to be here.'),
        msg(rahul, at(3, 19, 5), 'Is the recording from Saturday’s class up yet?', {
          replies: [
            msg(creator, at(3, 19, 21), 'Yes, it’s in the course now, under Week 2.'),
            msg(priya, at(3, 20, 2), 'Found it, thanks! The second half is really good.'),
          ],
        }),
        msg(ananya, at(1, 8, 15), 'Sharing my notes from the last session in case they help anyone: www.notion.so/ananya-week-2', {
          reactions: { '🙏': ids(karthik, priya), '❤️': ids(rahul) },
          replies: [msg(rahul, at(0, 9, 10), 'These are so clear. Thank you!')],
        }),
        msg(karthik, at(0, 9, 30), 'Is anyone practising together this weekend? Happy to join a call.'),
      ],
    },
    {
      id: 'room-sample-wins',
      name: 'Wins & Questions',
      photo: null,
      contractIds: contracts.slice(0, 1).map((c) => c.id),
      everyone: true,
      peers: false,
      sample: true,
      sampleVersion: SAMPLE_VERSION,
      createdAt: at(9, 9, 0),
      readBy: { creator: at(8, 21, 0) },
      messages: [
        msg(creator, at(9, 9, 1), 'Post your wins here, big or small. Questions are welcome too.'),
        msg(rahul, at(8, 21, 10), 'Got my first client this week!', {
          reactions: { '🎉': ids(creator, priya), '👍': ids(ananya) },
          replies: [msg(creator, at(8, 21, 30), 'That’s brilliant, Rahul. Well done 👏')],
        }),
      ],
    },
  ];
}
