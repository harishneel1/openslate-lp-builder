// ------------------------------------------------------------
// A live webinar's emoji reactions and its offer, for the mock: the
// coach's room (ZoomMeetingPage) and the viewers' page (JoinMeetingPage)
// are separate tabs, so they meet here, in this browser's storage. In the
// real product they're messages sent through the live session.
//
// One record per meeting (meetingKey from meetingPresence.js):
//   { reactions: [{ id, from, emoji, at }]   the last few seconds' only
//     offer:     { title, link, button },    what the coach typed, kept
//     shownAt:   when they pressed Show to viewers (ms), missing while hidden }
// ------------------------------------------------------------

import { presenceOf } from './meetingPresence';

const KEY = 'pagebuilder:webinar-extras';
const CHANGED_EVENT = 'webinar-extras-changed';

export const EMOJIS = [
  { emoji: '👍', name: 'Thumbs up' },
  { emoji: '❤️', name: 'Heart' },
  { emoji: '👏', name: 'Clap' },
  { emoji: '😂', name: 'Laugh' },
  { emoji: '🎉', name: 'Party' },
];

export const COUNT_MS = 10_000; // how long a reaction stays in the coach's count

export const TITLE_MAX = 80;
export const BUTTON_MAX = 25;
const NO_OFFER = { title: '', link: '', button: 'Learn more' };

const isObject = (v) => v && typeof v === 'object' && !Array.isArray(v);

function loadAll() {
  try {
    const raw = JSON.parse(localStorage.getItem(KEY) ?? '{}');
    return isObject(raw) ? raw : {};
  } catch {
    return {};
  }
}

function recordOf(key) {
  const all = loadAll();
  const r = isObject(all[key]) ? all[key] : {};
  return {
    reactions: Array.isArray(r.reactions) ? r.reactions : [],
    offer: { ...NO_OFFER, ...r.offer },
    shownAt: Number.isFinite(r.shownAt) ? r.shownAt : null,
  };
}

function save(key, change) {
  try {
    localStorage.setItem(KEY, JSON.stringify({ ...loadAll(), [key]: { ...recordOf(key), ...change } }));
    window.dispatchEvent(new Event(CHANGED_EVENT));
  } catch {
    // Blocked storage: the other side just doesn't see it
  }
}

// ---------- Reactions ----------

const reactionId = () => Math.random().toString(36).slice(2, 10);

// The last COUNT_MS of them, oldest first
export const recentReactions = (key, now = Date.now()) =>
  recordOf(key).reactions.filter((r) => r.at <= now && now - r.at < COUNT_MS);

export function sendReaction(key, from, emoji, now = Date.now()) {
  // Prototype only: about half of the pretend viewers (&people=140) join in
  const crowd = presenceOf(key, now)
    .inRoom.filter((p) => p.id.startsWith('pretend_') && Math.random() < 0.5)
    .map((p) => ({ id: reactionId(), from: p.id, emoji, at: now + Math.round(Math.random() * 3000) }));
  const kept = recordOf(key).reactions.filter((r) => now - r.at < COUNT_MS);
  save(key, { reactions: [...kept, { id: reactionId(), from, emoji, at: now }, ...crowd] });
}

// ---------- The offer ----------

// { title, link, button, shownAt }
export function offerOf(key) {
  const { offer, shownAt } = recordOf(key);
  return { ...offer, shownAt };
}

export const saveOffer = (key, offer) => save(key, { offer });
export const showOffer = (key, offer, now = Date.now()) => save(key, { offer, shownAt: now });

export function hideOffer(key) {
  if (recordOf(key).shownAt !== null) save(key, { shownAt: null });
}

// 'mysite.com/course' → 'https://mysite.com/course'; null when it isn't a web link
export function webLink(text) {
  const typed = text.trim();
  if (!typed || /\s/.test(typed)) return null;
  try {
    const url = new URL(/^[a-z][a-z\d+.-]*:\/\//i.test(typed) ? typed : `https://${typed}`);
    return /^https?:$/.test(url.protocol) && url.hostname.includes('.') ? url.href : null;
  } catch {
    return null;
  }
}

// Calls back when either changes, here or in another tab
export function onExtrasChange(callback) {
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
