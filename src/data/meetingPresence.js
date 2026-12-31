// ------------------------------------------------------------
// Who's in a meeting right now, for the mock Zoom: the coach's room
// (ZoomMeetingPage, as host) and the students' join page
// (JoinMeetingPage, as attendees) are separate tabs, so they meet here,
// in this browser's storage. In the real product the Zoom Meeting SDK
// does all of this: the host and who's in.
//
// One record per meeting (meetingKey: 'call:<booking id>',
// 'webinar:<session id>' or 'class:<batch id>'):
//   { host:    { lastSeenAt, muted, videoOn, sharing } while the coach is in the room,
//     people:  { [guestId]: { name, since, lastSeenAt,
//                             muted, videoOn, sharing, mutedAt, mayTalk, handAt } },
//     removed: { [guestId]: when } the coach took them out,
//     allow:   { talk, video, chat…: false } what the coach turned off (Host tools),
//     activeAt: when the coach was last in,
//     liveAt:  a webinar's: when the coach pressed Go live (ms), missing in practice,
//     endedAt: when the coach last chose End Meeting for All (ms), or missing }
//
// muted, videoOn and sharing (their screen): a webinar's viewers only watch,
// so theirs only say muted. The coach can let one talk (mayTalk); handAt is
// when they raised their hand to ask, missing while it's down. mutedAt: when the coach last muted them.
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
// Everyone waits until the host is in, then goes straight in. A webinar
// opens in practice, so its viewers wait until the coach goes live. It stays
// live if the coach drops out and comes back, until End Meeting for All.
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
    ...(Number.isFinite(r.liveAt) ? { liveAt: r.liveAt } : {}),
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

// In the room (again): the meeting is on, even after an End for All (a
// webinar that ended stays ended until they go live again).
// av: { muted, videoOn, sharing }, for the others to see.
// Returns true when it's a new meeting, not one they've come back to.
export function hostHere(key, av = {}, now = Date.now()) {
  const all = loadAll();
  const r = recordOf(all, key);
  if (!key.startsWith('webinar:')) delete r.endedAt;
  const isNew = !(now - r.activeAt <= NEW_MEETING_MS);
  if (isNew) {
    delete r.allow;
    delete r.removed;
    delete r.liveAt;
  }
  all[key] = { ...r, activeAt: now, host: { ...av, lastSeenAt: now } };
  saveAll(all);
  return isNew;
}

// A webinar's coach pressed Go live: viewers come in
export function goLive(key, now = Date.now()) {
  const all = loadAll();
  const r = recordOf(all, key);
  delete r.endedAt;
  all[key] = { ...r, liveAt: now };
  saveAll(all);
}

// When it went live (ms), or null: it's in practice, or it's a new meeting
export function liveSince(key, now = Date.now()) {
  const r = recordOf(loadAll(), key);
  return now - r.activeAt <= NEW_MEETING_MS ? (r.liveAt ?? null) : null;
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

// While Talk is off, or in a webinar: this person can unmute. Their hand goes down
export function letTalk(key, guestId) {
  const all = loadAll();
  const r = recordOf(all, key);
  const p = r.people[guestId];
  if (!p) return;
  r.people[guestId] = { ...p, mayTalk: true, handAt: undefined, ...(p.pretend ? { muted: false } : {}) };
  all[key] = r;
  saveAll(all);
}

// A webinar's viewer raises their hand, or lowers it
export function raiseHand(key, guestId, up, now = Date.now()) {
  const all = loadAll();
  const r = recordOf(all, key);
  const p = r.people[guestId];
  if (!p) return;
  r.people[guestId] = { ...p, handAt: up ? now : undefined };
  all[key] = r;
  saveAll(all);
}

// Prototype only: fills the room with this many pretend members, to see it
// busy (&people=11 on the coach's room, ZoomMeetingPage). They're muted,
// removed and let talk like anyone, and go when the coach does. In a
// webinar a few of them raise their hands.
const PRETEND_NAMES = (
  'Priya Sharma,Tarun Mehta,Ananya Iyer,Rohan Gupta,Kavya Nair,Arjun Reddy,Meera Joshi,Vikram Singh,Sneha Patil,' +
  'Aditya Rao,Divya Menon,Karthik Subramanian,Pooja Desai,Rahul Verma,Lakshmi Krishnan,Nikhil Kulkarni,Isha Kapoor,' +
  'Suresh Pillai,Neha Agarwal,Manoj Bhat,Ritu Malhotra,Ganesh Hegde,Swati Chatterjee,Imran Khan,Farah Sheikh'
).split(',');

export function fillRoom(key, count, now = Date.now()) {
  const all = loadAll();
  const r = recordOf(all, key);
  const allow = allowOf(key, r);
  const watching = key.startsWith('webinar:');
  for (let i = 0; i < count; i += 1) {
    const id = `pretend_${i}`;
    if (r.removed?.[id]) continue;
    const was = fresh(r.people[id], now) ? r.people[id] : null;
    r.people[id] = {
      ...(was ?? {
        name: PRETEND_NAMES[i % PRETEND_NAMES.length],
        since: now + i,
        pretend: true,
        muted: watching || !allow.talk || i % 4 !== 1,
        videoOn: !watching && allow.video && i % 3 === 0,
        ...(watching && i % 45 === 2 ? { handAt: now + i } : {}),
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

// They pressed Join, or they're still there.
// muted, videoOn, sharing: theirs, in a 1:1 call or class. Someone removed isn't let back in.
export function guestHere(key, guestId, name, { muted, videoOn, sharing } = {}, now = Date.now()) {
  const all = loadAll();
  const r = recordOf(all, key);
  if (r.removed?.[guestId]) return;
  const was = fresh(r.people[guestId], now) ? r.people[guestId] : null;
  r.people[guestId] = {
    name,
    since: was?.since ?? now,
    lastSeenAt: now,
    muted,
    videoOn,
    sharing,
    mutedAt: was?.mutedAt,
    mayTalk: was?.mayTalk,
    handAt: was?.handAt,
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
// { hostIn, live: a webinar's coach has gone live, away: the host was in a moment ago and may be back (not after End for All),
//   host: { muted, videoOn, sharing }, removed: [ids],
//   allow: { talk, video, share } (what members can do),
//   inRoom: [{ id, name, since, muted, videoOn, sharing, mutedAt, mayTalk, handAt }],
//   endedAt: when the host last ended it for all (ms), or null }
export function presenceOf(key, now = Date.now()) {
  const r = recordOf(loadAll(), key);
  const people = Object.entries(r.people)
    .filter(([, p]) => fresh(p, now))
    .map(([id, p]) => ({
      id,
      name: p.name,
      since: p.since,
      muted: p.muted,
      videoOn: p.videoOn,
      sharing: p.sharing,
      mutedAt: p.mutedAt,
      mayTalk: p.mayTalk,
      handAt: p.handAt,
    }))
    .sort((a, b) => a.since - b.since);
  return {
    hostIn: fresh(r.host, now),
    live: r.liveAt !== undefined,
    away: !fresh(r.host, now) && now - r.activeAt <= NEW_MEETING_MS,
    host: { muted: r.host?.muted, videoOn: r.host?.videoOn, sharing: r.host?.sharing },
    allow: allowOf(key, r),
    removed: Object.keys(r.removed ?? {}),
    inRoom: people,
    endedAt: r.endedAt ?? null,
  };
}

// Calls back when anyone joins or leaves, here or in another tab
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
