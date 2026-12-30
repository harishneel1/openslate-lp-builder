// ------------------------------------------------------------
// Who's in a meeting right now, for the mock Zoom: the coach's room
// (ZoomMeetingPage, as host) and the students' join page
// (JoinMeetingPage, as attendees) are separate tabs, so they meet here,
// in this browser's storage. In the real product the Zoom Meeting SDK
// does all of this: the host, the waiting room and who's in.
//
// One record per meeting (meetingKey: 'call:<booking id>',
// 'webinar:<session id>' or 'class:<batch id>'):
//   { host:    { lastSeenAt, muted, videoOn } while the coach is in the room,
//     people:  { [guestId]: { name, state: 'waiting' | 'in', since, lastSeenAt,
//                             muted, videoOn, mutedAt } },
//     removed: { [guestId]: when } the coach took them out,
//     endedAt: when the coach last chose End Meeting for All (ms), or missing }
//
// muted and videoOn are only said in a 1:1 call; elsewhere they're
// missing (undefined). mutedAt: when the coach last muted them.
// Someone removed stays out until End Meeting for All, as in Zoom.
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
    ...(Number.isFinite(r.endedAt) ? { endedAt: r.endedAt } : {}),
  };
}

const fresh = (entry, now) => Boolean(entry) && now - entry.lastSeenAt <= STALE_MS;

// ---------- The coach (host) ----------

// In the room (again): the meeting is on, even after an End for All.
// av: { muted, videoOn } in a 1:1 call, for the guest to see
export function hostHere(key, av = {}, now = Date.now()) {
  const all = loadAll();
  const { endedAt, ...r } = recordOf(all, key); // eslint-disable-line no-unused-vars
  all[key] = { ...r, host: { ...av, lastSeenAt: now } };
  saveAll(all);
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
  all[key] = { ...r, host: null };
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
// it to), and only they can turn it back on, as in Zoom.
export function muteGuest(key, guestId, now = Date.now()) {
  const all = loadAll();
  const r = recordOf(all, key);
  const p = r.people[guestId];
  if (!p) return;
  r.people[guestId] = { ...p, muted: true, mutedAt: now };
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
// muted, videoOn: theirs, in a 1:1 call. Someone removed isn't let back in.
export function guestHere(key, guestId, name, { waitingRoom = false, muted, videoOn } = {}, now = Date.now()) {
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
    mutedAt: was?.mutedAt,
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
// { hostIn, host: { muted, videoOn }, removed: [ids],
//   waiting and inRoom: [{ id, name, since, muted, videoOn, mutedAt }],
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
      mutedAt: p.mutedAt,
    }))
    .sort((a, b) => a.since - b.since);
  return {
    hostIn: fresh(r.host, now),
    host: { muted: r.host?.muted, videoOn: r.host?.videoOn },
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
