import { useEffect, useState } from 'react';
import { CheckCheck, Mic, Send, X } from 'lucide-react';
import LinkedText from '../components/LinkedText';
import {
  ANSWER_MAX,
  QUESTION_MAX,
  askQuestion,
  cancelLive,
  dismissQuestion,
  finishLive,
  onQuestionsChange,
  questionsForHost,
  questionsForViewer,
  startLive,
  typeAnswer,
} from '../data/meetingQuestions';
import './MeetingQuestions.css'; // after ZoomMeetingPage.css, whose panel and chat box it uses

// ------------------------------------------------------------
// A webinar's Q&A panel, beside the room: questions that stay in a list
// until they're dealt with, so they don't get lost in the chat.
//
//   The coach (HostQuestions)              A viewer (ViewerQuestions)
//   ┌ Q&A ──────────────────────── ✕ ┐     ┌ Q&A ──────────────────────── ✕ ┐
//   │ [ Open (2) ]    Answered (5)   │     │ Priya (you)           8:24 pm  │
//   │ Priya                  8:24 pm │     │ Does this work for beginners?  │
//   │ Does this work for beginners?  │     │ Waiting for an answer          │
//   │ [Answer live] [Type answer]  ✕ │     │ ────────────────────────────── │
//   └────────────────────────────────┘     │ [Type your question…     ] (➤) │
//                                          └────────────────────────────────┘
//
// Answer live: the viewers see it's being answered; Done moves it to
// Answered. Type answer: the reply shows under the question, for every
// viewer. ✕ dismisses it. Who sees what: data/meetingQuestions.js.
//
// qaKey: the meeting's presenceKey (meetings.js)
// ------------------------------------------------------------

// '8:24 pm'
const timeOf = (ms) => new Date(ms).toLocaleTimeString('en-IN', { hour: 'numeric', minute: '2-digit' }).toLowerCase();

function useQuestionsTick() {
  const [, setTick] = useState(0);
  useEffect(() => onQuestionsChange(() => setTick((n) => n + 1)), []);
}

// The red number on the coach's Q&A button: questions still waiting
export function useOpenCount(qaKey) {
  useQuestionsTick();
  return qaKey ? questionsForHost(qaKey).open.filter((q) => q.state === 'open').length : 0;
}

// The red number on a viewer's: answers to their own questions since they last looked
export function useNewAnswers(qaKey, viewerId, open) {
  useQuestionsTick();
  const [lastRead, setLastRead] = useState(() => Date.now());
  const count = qaKey
    ? questionsForViewer(qaKey, viewerId).filter((q) => q.from.id === viewerId && q.answeredAt > lastRead).length
    : 0;
  useEffect(() => {
    if (open && count > 0) setLastRead(Date.now()); // eslint-disable-line react-hooks/set-state-in-effect
  }, [open, count]);
  return open ? 0 : count;
}

function Panel({ onClose, children }) {
  return (
    <aside className="zm__panel zc qa" aria-labelledby="qa-title">
      <div className="zm__panel-head">
        <h2 className="zm__panel-title" id="qa-title">
          Q&amp;A
        </h2>
        <button type="button" className="zm__icon" onClick={onClose} aria-label="Close Q&A">
          <X size={16} aria-hidden="true" />
        </button>
      </div>
      {children}
    </aside>
  );
}

// One question, with its typed answer. children: what's under it
function Question({ q, mine = false, hostName, children }) {
  return (
    <li className={q.state === 'live' ? 'qa__item qa__item--live' : 'qa__item'}>
      <p className="zc__msg-head">
        <span className="qa__who">
          {q.from.name}
          {mine && ' (you)'}
        </span>
        <time className="zc__msg-time">{timeOf(q.at)}</time>
      </p>
      <p className="zc__msg-text">
        <LinkedText text={q.text} bare />
      </p>
      {q.answer && (
        <div className="qa__answer">
          <p className="qa__who">{hostName}</p>
          <p className="zc__msg-text">
            <LinkedText text={q.answer} bare />
          </p>
        </div>
      )}
      {q.state === 'answered' && !q.answer && (
        <p className="qa__state">
          <CheckCheck size={14} aria-hidden="true" /> Answered live
        </p>
      )}
      {children}
    </li>
  );
}

// A box to type in. Enter sends, Shift+Enter is a new line, as in Chat.
// onSend(text) returns true once it's sent
function Compose({ label, placeholder, max, autoFocus = false, onSend }) {
  const [text, setText] = useState('');
  const send = (e) => {
    e.preventDefault();
    if (onSend(text)) setText('');
  };
  return (
    <form className="zc__box" onSubmit={send}>
      <textarea
        className="zc__input"
        value={text}
        onChange={(e) => setText(e.target.value)}
        onKeyDown={(e) => {
          // While a Hindi or Tamil keyboard is still forming a word, Enter picks it
          if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) send(e);
        }}
        placeholder={placeholder}
        rows={2}
        maxLength={max}
        aria-label={label}
        autoFocus={autoFocus}
      />
      <button type="submit" className="zc__send" disabled={!text.trim()} aria-label="Send">
        <Send size={16} aria-hidden="true" />
      </button>
    </form>
  );
}

export function HostQuestions({ qaKey, hostName, onClose }) {
  useQuestionsTick();
  const [tab, setTab] = useState('open'); // 'open' | 'answered'
  const [typing, setTyping] = useState(null); // the question they're typing an answer to
  const { open, answered } = questionsForHost(qaKey);
  const shown = tab === 'open' ? open : answered;

  return (
    <Panel onClose={onClose}>
      <div className="qa__tabs">
        {[
          ['open', 'Open', open.length],
          ['answered', 'Answered', answered.length],
        ].map(([id, label, count]) => (
          <button key={id} type="button" className="qa__tab" aria-pressed={tab === id} onClick={() => setTab(id)}>
            {label} ({count})
          </button>
        ))}
      </div>
      <ol className="zc__list">
        {shown.length === 0 && (
          <li className="zc__empty">
            {tab === 'answered'
              ? 'Questions you’ve answered show here.'
              : answered.length > 0
                ? 'No questions waiting.'
                : 'Questions from your viewers show here.'}
          </li>
        )}
        {shown.map((q) => (
          <Question key={q.id} q={q} hostName={hostName}>
            {q.state === 'live' && (
              <>
                <p className="qa__state qa__state--live">
                  <Mic size={14} aria-hidden="true" /> You’re answering this live
                </p>
                <div className="qa__actions">
                  <button type="button" className="qa__action qa__action--main" onClick={() => finishLive(qaKey, q.id)}>
                    Done
                  </button>
                  <button type="button" className="qa__action" onClick={() => cancelLive(qaKey, q.id)}>
                    Cancel
                  </button>
                </div>
              </>
            )}
            {q.state === 'open' && typing !== q.id && (
              <div className="qa__actions">
                <button type="button" className="qa__action" onClick={() => startLive(qaKey, q.id)}>
                  Answer live
                </button>
                <button type="button" className="qa__action" onClick={() => setTyping(q.id)}>
                  Type answer
                </button>
                <button
                  type="button"
                  className="zm__icon qa__dismiss"
                  onClick={() => dismissQuestion(qaKey, q.id)}
                  aria-label={`Dismiss ${q.from.name}’s question`}
                  title="Dismiss"
                >
                  <X size={15} aria-hidden="true" />
                </button>
              </div>
            )}
            {q.state === 'open' && typing === q.id && (
              <div className="qa__typing">
                <Compose
                  label={`Answer to ${q.from.name}`}
                  placeholder="Type your answer…"
                  max={ANSWER_MAX}
                  autoFocus
                  onSend={(text) => typeAnswer(qaKey, q.id, text)}
                />
                <p className="qa__hint">
                  Every viewer will see your answer.
                  <button type="button" className="qa__cancel" onClick={() => setTyping(null)}>
                    Cancel
                  </button>
                </p>
              </div>
            )}
          </Question>
        ))}
      </ol>
    </Panel>
  );
}

// me: { id, name }
export function ViewerQuestions({ qaKey, me, hostName, onClose }) {
  useQuestionsTick();
  const list = questionsForViewer(qaKey, me.id);
  return (
    <Panel onClose={onClose}>
      <ol className="zc__list" aria-live="polite">
        {list.length === 0 && <li className="zc__empty">Ask {hostName} a question. Other viewers see it once it’s answered.</li>}
        {list.map((q) => (
          <Question key={q.id} q={q} mine={q.from.id === me.id} hostName={hostName}>
            {q.state === 'open' && <p className="qa__state">Waiting for an answer</p>}
            {q.state === 'live' && (
              <p className="qa__state qa__state--live">
                <Mic size={14} aria-hidden="true" /> {hostName} is answering this live
              </p>
            )}
          </Question>
        ))}
      </ol>
      <div className="zc__compose">
        <Compose
          label="Your question"
          placeholder="Type your question…"
          max={QUESTION_MAX}
          onSend={(text) => askQuestion(qaKey, me, text)}
        />
      </div>
    </Panel>
  );
}
