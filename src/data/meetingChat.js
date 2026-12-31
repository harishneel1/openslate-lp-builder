// ------------------------------------------------------------
// Zoom's in-meeting chat, for the mock: the coach's room
// (ZoomMeetingPage) and the students' join page (JoinMeetingPage) are
// separate tabs, so their messages meet here, in this browser's storage.
// In the real product the Zoom Meeting SDK has its own chat; the coach's
// "Participants can chat with" is its meeting chat setting.
//
// Live only: nothing is kept with the recording. End Meeting for All
// clears it (clearChat).
//
// One record per meeting (meetingKey from meetingPresence.js):
//   { who: 'everyone' | 'host' | 'none',   who participants can chat with
//     messages: [{ id, from: { id, name, host }, to: 'everyone' | 'host', text, at }] }
//
// Who sees what:
//   the host     every message
//   a student    messages to everyone, and their own (a message to the
//                host is between them and the host)
//
// Starting setting (DEFAULT_WHO): everyone. In a webinar the coach may
// want Host only while teaching, so a big audience can't message each
// other but can still reach the coach. They can change it any time.
// ------------------------------------------------------------

const KEY = 'pagebuilder:meeting-chat';
const CHANGED_EVENT = 'meeting-chat-changed';

export const MESSAGE_MAX = 1000;

const DEFAULT_WHO = { call: 'everyone', class: 'everyone', webinar: 'everyone' };
const WHO = ['everyone', 'host', 'none'];

// Zoom's words for the setting
export const WHO_LABELS = { everyone: 'Everyone', host: 'Host only', none: 'No one' };

const isObject = (v) => v && typeof v === 'object' && !Array.isArray(v);
const kindOf = (key) => String(key).split(':')[0];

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
    return true;
  } catch {
    return false;
  }
}

function recordOf(all, key) {
  const r = isObject(all[key]) ? all[key] : {};
  return {
    who: WHO.includes(r.who) ? r.who : (DEFAULT_WHO[kindOf(key)] ?? 'everyone'),
    messages: Array.isArray(r.messages) ? r.messages.filter((m) => isObject(m) && typeof m.text === 'string') : [],
  };
}

// Who participants can chat with right now
export const chatWhoOf = (key) => recordOf(loadAll(), key).who;

// The host's setting
export function setChatWho(key, who) {
  if (!WHO.includes(who)) return;
  const all = loadAll();
  all[key] = { ...recordOf(all, key), who };
  saveAll(all);
}

// Sends one message. from: { id, name, host }. A participant's message
// goes to whoever the setting allows; with 'none' it isn't sent.
// Returns true once it's sent.
export function sendChat(key, from, text) {
  const body = String(text ?? '').trim().slice(0, MESSAGE_MAX);
  if (!body) return false;
  const all = loadAll();
  const r = recordOf(all, key);
  if (!from.host && r.who === 'none') return false;
  const to = from.host || r.who === 'everyone' ? 'everyone' : 'host';
  const message = {
    id: `m_${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`,
    from: { id: from.id, name: from.name, host: Boolean(from.host) },
    to,
    text: body,
    at: Date.now(),
  };
  all[key] = { ...r, messages: [...r.messages, message] };
  return saveAll(all);
}

// The messages one person sees, oldest first. viewer: { id, host }
export function chatFor(key, viewer) {
  const { messages } = recordOf(loadAll(), key);
  if (viewer.host) return messages;
  return messages.filter((m) => m.to === 'everyone' || m.from.id === viewer.id);
}

// End Meeting for All: the chat goes with it
export function clearChat(key) {
  const all = loadAll();
  const r = recordOf(all, key);
  all[key] = { who: r.who, messages: [] };
  saveAll(all);
}

// Calls back when a message arrives or the setting changes, here or in another tab
export function onChatChange(callback) {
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
