// ------------------------------------------------------------
// Who's in a meeting right now, for the mock Zoom: the coach's room
// (ZoomMeetingPage, as host) and the students' join page
// (JoinMeetingPage, as attendees) are separate tabs, so they meet here,
// in this browser's storage. In the real product the Zoom Meeting SDK
// does all of this: the host, the waiting room and who's in.
//
// One record per meeting (meetingKey: 'call:<booking id>',
// 'webinar:<session id>' or 'class:<batch id>'):
//   { host:    { lastSeenAt, muted, videoOn, sharing } while the coach is in the room,
//     people:  { [guestId]: { name, state: 'waiting' | 'in', since, lastSeenAt,
//                             muted, videoOn, sharing, mutedAt, mayTalk } },
//     removed: { [guestId]: when } the coach took them out,
//     allow:   { talk, video, chat…: false } what the coach turned off (Host tools),
//     activeAt: when the coach was last in,
//     endedAt: when the coach last chose End Meeting for All (ms), or missing }
//
// muted, videoOn and sharing (their screen) are only said in 1:1 calls and
// group classes; in a webinar they're missing (undefined). mutedAt: when the coach last muted them.
// Someone removed stays out until End Meeting for All, as in Zoom.
//
// Host tools (1:1 calls and classes): what members can do, allowOf below.
// Talk off mutes everyone and keeps them muted; mayTalk lets one of them
// talk meanwhile. Chat's switch is the chat's own setting (meetingChat.js).
// They last for one meeting: the next one starts from the usual.
//
// Each side says it's still there every few seconds (HEARTBEAT_MS); a
// tab closed without leaving drops out after STALE_MS.
//
// Who waits:
//   no host yet          everyone: "Waiting for the host to start this meeting"
//   webinar, host in     the waiting room until the coach admits them
//   call or class        straight in once the host is
// ------------------------------------------------------------

const KEY = 'pagebuilder:meeting-presence';
const CHANGED_EVENT = 'meeting-presence-changed';

export const HEARTBEAT_MS = 4_000;
const STALE_MS = 15_000;

export const meetingKey = (kind, id) => `${kind}:${id}`;

const isObject = (v) => v && typeof v === 'object' && !Array.isArray(v);

function loadAll() {
  try {
    const raw = JSON.parse(localStorage.getItem(KEY) ?? '{}');
    return isObject(raw) ? raw : {};
  } catch {
    return {};
  }
}

function saveAll(all) {
  try {
    localStorage.setItem(KEY, JSON.stringify(all));
    window.dispatchEvent(new Event(CHANGED_EVENT));
  } catch {
    // Blocked storage: the two sides just don't see each other
  }
}

function recordOf(all, key) {
  const r = isObject(all[key]) ? all[key] : {};
  return {
    host: isObject(r.host) ? r.host : null,
    people: isObject(r.people) ? r.people : {},
    ...(isObject(r.removed) ? { removed: r.removed } : {}),
    ...(isObject(r.allow) ? { allow: r.allow } : {}),
    ...(Number.isFinite(r.activeAt) ? { activeAt: r.activeAt } : {}),
    ...(Number.isFinite(r.endedAt) ? { endedAt: r.endedAt } : {}),
  };
}

// What members can do at the start. In a class only the coach shares
const DEFAULT_ALLOW = { talk: true, video: true, share: true };
const allowOf = (key, r) => ({ ...DEFAULT_ALLOW, share: !key.startsWith('class:'), ...r.allow });

// Nobody in for this long: the next time is a new meeting
const NEW_MEETING_MS = 30 * 60_000;

const fresh = (entry, now) => Boolean(entry) && now - entry.lastSeenAt <= STALE_MS;

// ---------- The coach (host) ----------

// In the room (again): the meeting is on, even after an End for All.
// av: { muted, videoOn, sharing } in a 1:1 call or class, for the guests to see.
// Returns true when it's a new meeting, not one they've come back to.
export function hostHere(key, av = {}, now = Date.now()) {
  const all = loadAll();
  const { endedAt, ...r } = recordOf(all, key); // eslint-disable-line no-unused-vars
  const isNew = !(now - r.activeAt <= NEW_MEETING_MS);
  if (isNew) {
    delete r.allow;
    delete r.removed;
  }
  all[key] = { ...r, activeAt: now, host: { ...av, lastSeenAt: now } };
  saveAll(all);
  return isNew;
}

// End Meeting for All: everyone's out, and students who were in see
// "This meeting has been ended by host". Starting it again (hostHere)
// lets people back in.
export function endForAll(key, now = Date.now()) {
  const all = loadAll();
  all[key] = { host: null, people: {}, endedAt: now };
  saveAll(all);
}

export function hostLeft(key) {
  const all = loadAll();
  const r = recordOf(all, key);
  const people = Object.fromEntries(Object.entries(r.people).filter(([, p]) => !p.pretend));
  all[key] = { ...r, people, host: null };
  saveAll(all);
}

// Lets one person in from the waiting room
export function admit(key, guestId, now = Date.now()) {
  const all = loadAll();
  const r = recordOf(all, key);
  const p = r.people[guestId];
  if (!p) return;
  r.people[guestId] = { ...p, state: 'in', since: now };
  all[key] = r;
  saveAll(all);
}

export function admitAll(key, now = Date.now()) {
  const all = loadAll();
  const r = recordOf(all, key);
  Object.keys(r.people).forEach((id) => {
    if (r.people[id].state === 'waiting') r.people[id] = { ...r.people[id], state: 'in', since: now };
  });
  all[key] = r;
  saveAll(all);
}

// Mutes one person. Their own page turns their audio off (mutedAt tells
// it to), and only they can turn it back on, as in Zoom. While Talk is
// off, it also takes back Let them talk.
export function muteGuest(key, guestId, now = Date.now()) {
  const all = loadAll();
  const r = recordOf(all, key);
  const p = r.people[guestId];
  if (!p) return;
  r.people[guestId] = { ...p, muted: true, mutedAt: now, mayTalk: false };
  all[key] = r;
  saveAll(all);
}

// Host tools: turns what members can do ('talk' | 'video' | 'share') on or
// off. Talk off mutes everyone there; back on, they unmute themselves.
export function setAllow(key, what, on, now = Date.now()) {
  const all = loadAll();
  const r = recordOf(all, key);
  Object.entries(r.people).forEach(([id, p]) => {
    if (what === 'talk') r.people[id] = { ...p, mayTalk: false, ...(on ? {} : { muted: true, mutedAt: now }) };
    if (what === 'video' && !on && p.pretend) r.people[id] = { ...p, videoOn: false };
  });
  all[key] = { ...r, allow: { ...r.allow, [what]: on } };
  saveAll(all);
}

// While Talk is off: this person can unmute, and nobody else
export function letTalk(key, guestId) {
  const all = loadAll();
  const r = recordOf(all, key);
  const p = r.people[guestId];
  if (!p) return;
  r.people[guestId] = { ...p, mayTalk: true, ...(p.pretend ? { muted: false } : {}) };
  all[key] = r;
  saveAll(all);
}

// Prototype only: fills the room with this many pretend members, to see it
// busy (&people=11 on the coach's room, ZoomMeetingPage). They're muted,
// removed and let talk like anyone, and go when the coach does.
const PRETEND_NAMES = (
  'Priya Sharma,Tarun Mehta,Ananya Iyer,Rohan Gupta,Kavya Nair,Arjun Reddy,Meera Joshi,Vikram Singh,Sneha Patil,' +
  'Aditya Rao,Divya Menon,Karthik Subramanian,Pooja Desai,Rahul Verma,Lakshmi Krishnan,Nikhil Kulkarni,Isha Kapoor,' +
  'Suresh Pillai,Neha Agarwal,Manoj Bhat,Ritu Malhotra,Ganesh Hegde,Swati Chatterjee,Imran Khan,Farah Sheikh'
).split(',');

export function fillRoom(key, count, now = Date.now()) {
  const all = loadAll();
  const r = recordOf(all, key);
  const allow = allowOf(key, r);
  for (let i = 0; i < count; i += 1) {
    const id = `pretend_${i}`;
    if (r.removed?.[id]) continue;
    const was = fresh(r.people[id], now) ? r.people[id] : null;
    r.people[id] = {
      ...(was ?? {
        name: PRETEND_NAMES[i % PRETEND_NAMES.length],
        state: 'in',
        since: now + i,
        pretend: true,
        muted: !allow.talk || i % 4 !== 1,
        videoOn: allow.video && i % 3 === 0,
        sharing: false,
      }),
      lastSeenAt: now,
    };
  }
  all[key] = r;
  saveAll(all);
}

// Takes one person out, and keeps them out until End Meeting for All
export function removeGuest(key, guestId, now = Date.now()) {
  const all = loadAll();
  const r = recordOf(all, key);
  delete r.people[guestId];
  all[key] = { ...r, removed: { ...r.removed, [guestId]: now } };
  saveAll(all);
}

// ---------- A student (attendee) ----------

// They pressed Join, or they're still there. waitingRoom: a webinar's
// people wait to be admitted; anyone already admitted stays in.
// muted, videoOn, sharing: theirs, in a 1:1 call or class. Someone removed isn't let back in.
export function guestHere(key, guestId, name, { waitingRoom = false, muted, videoOn, sharing } = {}, now = Date.now()) {
  const all = loadAll();
  const r = recordOf(all, key);
  if (r.removed?.[guestId]) return;
  const was = fresh(r.people[guestId], now) ? r.people[guestId] : null;
  r.people[guestId] = {
    name,
    state: was?.state ?? (waitingRoom ? 'waiting' : 'in'),
    since: was?.since ?? now,
    lastSeenAt: now,
    muted,
    videoOn,
    sharing,
    mutedAt: was?.mutedAt,
    mayTalk: was?.mayTalk,
  };
  all[key] = r;
  saveAll(all);
}

export function guestLeft(key, guestId) {
  const all = loadAll();
  const r = recordOf(all, key);
  delete r.people[guestId];
  all[key] = r;
  saveAll(all);
}

// ---------- Reading it ----------
// { hostIn, host: { muted, videoOn, sharing }, removed: [ids],
//   allow: { talk, video, share } (what members can do),
//   waiting and inRoom: [{ id, name, since, muted, videoOn, sharing, mutedAt, mayTalk }],
//   endedAt: when the host last ended it for all (ms), or null }
export function presenceOf(key, now = Date.now()) {
  const r = recordOf(loadAll(), key);
  const people = Object.entries(r.people)
    .filter(([, p]) => fresh(p, now))
    .map(([id, p]) => ({
      id,
      name: p.name,
      state: p.state,
      since: p.since,
      muted: p.muted,
      videoOn: p.videoOn,
      sharing: p.sharing,
      mutedAt: p.mutedAt,
      mayTalk: p.mayTalk,
    }))
    .sort((a, b) => a.since - b.since);
  return {
    hostIn: fresh(r.host, now),
    host: { muted: r.host?.muted, videoOn: r.host?.videoOn, sharing: r.host?.sharing },
    allow: allowOf(key, r),
    removed: Object.keys(r.removed ?? {}),
    waiting: people.filter((p) => p.state === 'waiting'),
    inRoom: people.filter((p) => p.state === 'in'),
    endedAt: r.endedAt ?? null,
  };
}

// Calls back when anyone joins, waits, is admitted or leaves, here or in another tab
export function onPresenceChange(callback) {
  const fromOtherTab = (e) => {
    if (e.key === KEY || e.key === null) callback();
  };
  window.addEventListener(CHANGED_EVENT, callback);
  window.addEventListener('storage', fromOtherTab);
  return () => {
    window.removeEventListener(CHANGED_EVENT, callback);
    window.removeEventListener('storage', fromOtherTab);
  };
}
