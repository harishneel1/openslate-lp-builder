import { mockAccount } from './myPage';
import { participantsOf, roomsFor } from './chatRooms';
import { studentById } from './students';
import { posterOf } from './team';

// ------------------------------------------------------------
// Private messages (DMs): one-to-one chats under Messages, beside the rooms
// (CommunityMessages.jsx, DirectChat.jsx).
//
// UI only, as chatRooms.js: the real chats and checks are built by the
// devs on the server. Kept in this browser, one record each:
//   { id: 'dm-…',
//     people: [person, person]   the two in it, each
//                                { kind: 'creator' | 'student', id, name,
//                                  photo, contact (an email or number) }
//     createdAt,
//     readBy: { [person id]: when they last had it open },
//     messages: [{ id, at, text, by: person, reactions: { '👍': [ids] } }] }
//
// Who can message whom:
//   - a student and the coach: always. There is one coach, whose platform
//     it is, and no room or contract is needed either way
//   - two students: while they share a room where "Students can message
//     each other privately" is on (a room's peers). Turned off later, the
//     chat stays, to read, but nothing new can be sent.
// Only the two in a chat see it: the coach can't read students' chats.
//
// A person is matched by their id, or by the email or number they were
// added with (a room's participants are known by those; a signed-in
// student by their own id).
//
// dmsFor(student) → their chats, newest first (the coach's: student null)
// isMe(person, me, student) → whether that person is them
// getDm(id), isDmId(id)
// otherOf(dm, me, student) → the other person in it
// canMessage(me, student, other) → whether they may send to that person
// startDm(me, student, other) → the chat's id (an existing one, or a new
//   one), or null when they can't
// postDm(id, me, student, text) → the message, or null
// toggleDmReaction(id, messageId, emoji, me) → true when it saved
// markDmRead(id, me) → true when it saved; dmUnreadOf(dm, me, student)
// sharedRoomOf(me, student, other) → the name of a room the two share
// ------------------------------------------------------------

const KEY = 'pagebuilder:direct-chats';
const CHANGED = 'chat-rooms-changed'; // the same as rooms, so Messages follows both
const MAX_TEXT = 4000;

const newId = (prefix) => `${prefix}-${Date.now().toString(36)}${Math.random().toString(36).slice(2, 7)}`;
const lower = (v) => String(v ?? '').trim().toLowerCase();
const digits10 = (v) => String(v?.number ?? v ?? '').replace(/\D/g, '').slice(-10);

export const isDmId = (id) => String(id ?? '').startsWith('dm-');

function read() {
  try {
    const raw = localStorage.getItem(KEY);
    if (raw === null) return null;
    const list = JSON.parse(raw);
    return Array.isArray(list) ? list.filter((d) => d && isDmId(d.id)) : [];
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

function readOrSample() {
  let list = read();
  if (list === null) {
    list = sampleDms();
    save(list);
  }
  return list;
}

// Every way to know a signed-in student: their id, emails and numbers
function keysOf(me, student) {
  const keys = new Set([`${me.kind}:${me.id}`]);
  if (student) {
    for (const e of [student.email, ...(student.emails ?? [])]) if (lower(e)) keys.add(`c:${lower(e)}`);
    for (const p of [student.phone, ...(student.phones ?? [])]) if (digits10(p)) keys.add(`c:${digits10(p)}`);
  }
  return keys;
}

// The keys a person in a chat (or a room) is known by
function keysOfPerson(p) {
  const keys = [`${p.kind}:${p.id}`];
  if (p.kind === 'student') {
    if (String(p.id).startsWith('e:')) keys.push(`c:${String(p.id).slice(2)}`);
    if (String(p.id).startsWith('p:')) keys.push(`c:${String(p.id).slice(2)}`);
    const c = p.contact ?? '';
    if (c.includes('@')) keys.push(`c:${lower(c)}`);
    else if (digits10(c)) keys.push(`c:${digits10(c)}`);
  }
  return keys;
}

const isPerson = (p, keys) => keysOfPerson(p).some((k) => keys.has(k));

// Whether a person (on a message, or in a room's participants) is them
export const isMe = (p, me, student) => isPerson(p, keysOf(me, student));
const samePerson = (a, b) => isPerson(a, new Set(keysOfPerson(b)));

const lastAt = (dm) => Math.max(dm.createdAt ?? 0, ...(dm.messages ?? []).map((m) => m.at));
const filled = (d) => ({
  ...d,
  readBy: d.readBy ?? {},
  messages: (d.messages ?? []).map((m) => ({ ...m, reactions: m.reactions ?? {} })),
});

export function dmsFor(student) {
  const me = student ? { kind: 'student', id: student.id } : { kind: 'creator', id: 'creator' };
  const keys = keysOf(me, student);
  return readOrSample()
    .map(filled)
    // theirs; one with nothing in it yet only for the one who started it
    .filter((d) => d.people.some((p) => isPerson(p, keys)))
    .filter((d) => d.messages.length > 0 || isPerson(d.people[0], keys))
    .sort((a, b) => lastAt(b) - lastAt(a));
}

export const getDm = (id) => {
  const d = readOrSample().find((x) => x.id === id);
  return d ? filled(d) : null;
};

export function otherOf(dm, me, student) {
  const keys = keysOf(me, student);
  return dm.people.find((p) => !isPerson(p, keys)) ?? dm.people[1];
}

// The rooms a person is in: the coach in all; a signed-in student by
// their contracts (them, or another known by their account's id, as in a
// room's messages); anyone else by the rooms' participants
function roomsOf(person, me, student) {
  if (person.kind === 'creator') return roomsFor(null);
  if (isPerson(person, keysOf(me, student)) && student) return roomsFor(student);
  const account = person.kind === 'student' ? studentById(person.id) : null;
  if (account) return roomsFor(account);
  return roomsFor(null).filter((r) => participantsOf(r).some((p) => samePerson(p, person)));
}

export function sharedRoomOf(me, student, other) {
  const mine = roomsOf(me, me, student);
  if (other.kind === 'creator' || me.kind === 'creator') return (other.kind === 'creator' ? mine : roomsOf(other, me, student))[0]?.name ?? null;
  const theirs = new Set(roomsOf(other, me, student).map((r) => r.id));
  return mine.find((r) => theirs.has(r.id))?.name ?? null;
}

export function canMessage(me, student, other) {
  if (!other) return false;
  // The coach and a student: always, either way (one coach, their platform)
  if (me.kind === 'creator' || other.kind === 'creator') return me.kind !== other.kind;
  // Two students: a room they share, with private messages on
  const theirs = new Set(roomsOf(other, me, student).map((r) => r.id));
  return roomsOf(me, me, student).some((r) => r.peers === true && theirs.has(r.id));
}

const personOf = (p) => ({ kind: p.kind, id: p.id, name: p.name, photo: p.photo ?? null, contact: p.contact ?? '' });

export function startDm(me, student, other) {
  if (!canMessage(me, student, other)) return null;
  const list = readOrSample();
  const keys = keysOf(me, student);
  const found = list.find((d) => d.people.some((p) => isPerson(p, keys)) && d.people.some((p) => samePerson(p, other)));
  if (found) return found.id;
  const self = student
    ? { ...me, contact: lower(student.email) || String(student.phone?.number ?? student.phone ?? '') }
    : { ...me, name: mockAccount.name };
  const dm = { id: newId('dm'), people: [personOf(self), personOf(other)], createdAt: Date.now(), readBy: {}, messages: [] };
  return save([...list, dm]) ? dm.id : null;
}

export function postDm(id, me, student, text) {
  const clean = String(text ?? '').replace(/\s+$/, '').replace(/^\s*\n/, '').slice(0, MAX_TEXT);
  if (!clean.trim()) return null;
  const list = readOrSample();
  const dm = list.find((d) => d.id === id);
  if (!dm || !canMessage(me, student, otherOf(dm, me, student))) return null;
  const message = { id: newId('dmm'), at: Date.now(), text: clean, by: personOf(posterOf(me)), reactions: {} };
  dm.messages = [...(dm.messages ?? []), message];
  dm.readBy = { ...dm.readBy, [me.id]: message.at };
  return save(list) ? message : null;
}

export function toggleDmReaction(id, messageId, emoji, who) {
  const list = readOrSample();
  const target = list.find((d) => d.id === id)?.messages?.find((m) => m.id === messageId);
  if (!target) return false;
  const people = target.reactions?.[emoji] ?? [];
  const next = people.includes(who.id) ? people.filter((x) => x !== who.id) : [...people, who.id];
  const reactions = { ...target.reactions, [emoji]: next };
  if (next.length === 0) delete reactions[emoji];
  target.reactions = reactions;
  return save(list);
}

const mine = (m, keys) => isPerson(m.by, keys);

export function dmUnreadOf(dm, me, student) {
  const keys = keysOf(me, student);
  const since = dm.readBy?.[me.id] ?? 0;
  return (dm.messages ?? []).filter((m) => m.at > since && !mine(m, keys)).length;
}

export function markDmRead(id, me, student) {
  const list = readOrSample();
  const dm = list.find((d) => d.id === id);
  if (!dm) return false;
  if (dmUnreadOf(filled(dm), me, student) === 0) return true;
  dm.readBy = { ...dm.readBy, [me.id]: Date.now() };
  return save(list);
}

// ---------- A sample ----------
// One chat between the coach and a made-up student from the sample rooms,
// so the coach has something to open
function sampleDms() {
  const now = Date.now();
  const coach = { kind: 'creator', id: 'creator', name: mockAccount.name, photo: null, contact: '' };
  const priya = { kind: 'student', id: 'sample-priya', name: 'Priya Sharma', photo: null, contact: '' };
  const ago = (min) => now - min * 60_000;
  return [
    {
      id: 'dm-sample-priya',
      people: [priya, coach],
      createdAt: ago(60 * 26),
      readBy: { 'sample-priya': ago(40) },
      messages: [
        { id: 'dmm-s1', at: ago(60 * 26), text: 'Hi Harish, can I join Thursday’s batch instead of Wednesday’s this week?', by: priya, reactions: {} },
        { id: 'dmm-s2', at: ago(60 * 25), text: 'Of course. Just use the Thursday link, it’s the same course.', by: coach, reactions: {} },
        { id: 'dmm-s3', at: ago(42), text: 'Thank you! See you then 🙏', by: priya, reactions: {} },
      ],
    },
  ];
}
