// ------------------------------------------------------------
// A webinar's Q&A, for the mock: questions viewers send (JoinMeetingPage)
// and the coach's answers (ZoomMeetingPage). They're separate tabs, so
// they meet here, in this browser's storage, as the chat does
// (meetingChat.js). In the real product it's Zoom's own webinar Q&A.
//
// Live only: it starts empty with each new webinar, and End Meeting for
// All clears it (clearQuestions).
//
// Per meeting (its presenceKey, meetings.js), a list, oldest first:
//   { id, from: { id, name }, text, at,
//     state: 'open'       waiting for the coach
//            'live'       the coach is answering it out loud; one at a time
//            'answered'
//            'dismissed'  off the coach's list, unanswered,
//     answer: what the coach typed, or null (answered out loud),
//     answeredAt }
//
// Who sees what:
//   the coach    everything but what they dismissed
//   a viewer     their own, in any state, and everyone's once they're
//                being answered or are answered. Nobody else sees a question
//                before that, so a rude one never reaches the audience. The
//                viewer isn't told theirs was dismissed: it stays waiting.
// ------------------------------------------------------------

const KEY = 'pagebuilder:meeting-questions';
const CHANGED_EVENT = 'meeting-questions-changed';

export const QUESTION_MAX = 500;
export const ANSWER_MAX = 1000;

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
    return true;
  } catch {
    return false;
  }
}

const listOf = (all, key) =>
  Array.isArray(all[key]) ? all[key].filter((q) => isObject(q) && typeof q.text === 'string' && isObject(q.from)) : [];

// Changes some of a meeting's questions: change(q) returns the new one, or q
function change(key, fn) {
  const all = loadAll();
  return saveAll({ ...all, [key]: listOf(all, key).map(fn) });
}

// ---------- A viewer ----------

// Sends one question. from: { id, name }. Returns true once it's sent.
export function askQuestion(key, from, text, now = Date.now()) {
  const body = String(text ?? '')
    .trim()
    .slice(0, QUESTION_MAX);
  if (!body) return false;
  const all = loadAll();
  const question = {
    id: `q_${now.toString(36)}${Math.random().toString(36).slice(2, 6)}`,
    from: { id: from.id, name: from.name },
    text: body,
    at: now,
    state: 'open',
    answer: null,
    answeredAt: null,
  };
  return saveAll({ ...all, [key]: [...listOf(all, key), question] });
}

// ---------- The coach ----------

// Answering this one out loud. If they were still on another, that one's done
export const startLive = (key, id, now = Date.now()) =>
  change(key, (q) => {
    if (q.id === id) return { ...q, state: 'live' };
    return q.state === 'live' ? { ...q, state: 'answered', answeredAt: now } : q;
  });

// Pressed Answer live by mistake: back to waiting
export const cancelLive = (key, id) => change(key, (q) => (q.id === id && q.state === 'live' ? { ...q, state: 'open' } : q));

export const finishLive = (key, id, now = Date.now()) =>
  change(key, (q) => (q.id === id ? { ...q, state: 'answered', answeredAt: now } : q));

// Returns true once it's sent
export function typeAnswer(key, id, text, now = Date.now()) {
  const answer = String(text ?? '')
    .trim()
    .slice(0, ANSWER_MAX);
  if (!answer) return false;
  return change(key, (q) => (q.id === id ? { ...q, state: 'answered', answer, answeredAt: now } : q));
}

export const dismissQuestion = (key, id) => change(key, (q) => (q.id === id ? { ...q, state: 'dismissed' } : q));

export function clearQuestions(key) {
  const all = loadAll();
  delete all[key];
  saveAll(all);
}

// ---------- Reading it ----------

const latestFirst = (a, b) => b.answeredAt - a.answeredAt;

// For the coach: { open, answered }. open has the one being answered live
// first, then the longest waiting; answered has the latest first
export function questionsForHost(key) {
  const list = listOf(loadAll(), key);
  return {
    open: [...list.filter((q) => q.state === 'live'), ...list.filter((q) => q.state === 'open')],
    answered: list.filter((q) => q.state === 'answered').sort(latestFirst),
  };
}

// For a viewer: being answered live, then their own still waiting, then
// answered, latest first
export function questionsForViewer(key, viewerId) {
  const list = listOf(loadAll(), key);
  return [
    ...list.filter((q) => q.state === 'live'),
    ...list
      .filter((q) => (q.state === 'open' || q.state === 'dismissed') && q.from.id === viewerId)
      .map((q) => ({ ...q, state: 'open' })),
    ...list.filter((q) => q.state === 'answered').sort(latestFirst),
  ];
}

// Calls back when a question or an answer comes in, here or in another tab
export function onQuestionsChange(callback) {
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
