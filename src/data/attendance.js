// ------------------------------------------------------------
// Who came to a webinar, and for how long each person watched. The
// viewers' page (JoinMeetingPage) counts it while they're in; the
// session's Manage people tab (WebinarDetails) shows it afterwards. Kept
// in this browser for now; in the real product the numbers come from
// Zoom's own attendee report once the webinar is over.
//
// Per webinar session:
//   { heldAt:     when the coach was first in, at or after its start
//     voidBefore: a try-out before the start ended here (ms): watching
//                 that began earlier doesn't count
//     people: { [guestId]: { name, firstAt, lastAt, ms } } }
//   guestId: 'p_<sign-up id>' from their own link (webinarSignups.js), or
//            that tab's own id when the link wasn't a person's
//   ms: time watched. Waiting for the coach isn't counted.
// ------------------------------------------------------------

const KEY = 'pagebuilder:webinar-attendance';
const CHANGED_EVENT = 'webinar-attendance-changed';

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
    // Blocked storage: this session just has no attendance
  }
}

function recordOf(all, webinarId) {
  const r = isObject(all[webinarId]) ? all[webinarId] : {};
  return { ...r, people: isObject(r.people) ? r.people : {} };
}

// ---------- Counting it ----------

// The coach is in, and it has started: it took place, even if nobody comes
export function markHeld(webinarId, now = Date.now()) {
  const all = loadAll();
  const r = recordOf(all, webinarId);
  if (r.heldAt) return;
  saveAll({ ...all, [webinarId]: { ...r, heldAt: now } });
}

// The coach ended a try-out before the start: it doesn't count
export function voidAttendance(webinarId, now = Date.now()) {
  saveAll({ ...loadAll(), [webinarId]: { voidBefore: now, people: {} } });
}

// A viewer starts watching. Returns save(): call it every few seconds and
// when they stop, and the time since is added to what they had before.
// Counted from the start each time, so a tab the browser slows down in
// the background still comes out right.
export function startWatching(webinarId, guestId, name, start = Date.now()) {
  const before = recordOf(loadAll(), webinarId).people[guestId] ?? null;
  return (now = Date.now()) => {
    const all = loadAll();
    const r = recordOf(all, webinarId);
    if (start <= r.voidBefore) return;
    const person = { name, firstAt: before?.firstAt ?? start, lastAt: now, ms: (before?.ms ?? 0) + (now - start) };
    saveAll({ ...all, [webinarId]: { ...r, people: { ...r.people, [guestId]: person } } });
  };
}

// ---------- Reading it ----------

// { came: { [sign-up id]: { ms } }, others: [{ id, name, ms }] }, or null
// when it never took place (or was before attendance was kept).
// others: people who got in without a link of their own
export function attendanceOf(webinarId) {
  const r = recordOf(loadAll(), webinarId);
  const entries = Object.entries(r.people);
  if (!r.heldAt && entries.length === 0) return null;
  return {
    came: Object.fromEntries(entries.filter(([id]) => id.startsWith('p_')).map(([id, p]) => [id.slice(2), p])),
    others: entries.filter(([id]) => !id.startsWith('p_')).map(([id, p]) => ({ id, name: p.name, ms: p.ms })),
  };
}

// 'watched 52 min'
export function watchedLabel(ms) {
  const mins = Math.round(ms / 60_000);
  if (mins < 1) return 'watched less than a minute';
  if (mins < 60) return `watched ${mins} min`;
  const rest = mins % 60;
  return `watched ${Math.floor(mins / 60)} hr${rest ? ` ${rest} min` : ''}`;
}

export function onAttendanceChange(callback) {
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
