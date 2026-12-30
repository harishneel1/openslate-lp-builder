import { useEffect, useRef, useState } from 'react';
import { Check, MoreHorizontal, Send, X } from 'lucide-react';
import LinkedText from '../components/LinkedText';
import { MESSAGE_MAX, WHO_LABELS, chatFor, chatWhoOf, onChatChange, sendChat, setChatWho } from '../data/meetingChat';

// ------------------------------------------------------------
// Zoom's chat panel, beside the meeting, for the coach's room
// (ZoomMeetingPage) and the students' (JoinMeetingPage). Live only.
//
//   Meeting Chat                       ⋯  ✕
//   From Harish Neel to Everyone   8:24 pm
//   Welcome, everyone!
//   From Priya to Host             8:25 pm
//   Can we get the slides?
//   ─────────────────────────────────────
//   To: Everyone
//   [Type message here…            ] (➤)
//
// The host's ⋯: "Participants can chat with: Everyone / Host only / No one".
// With No one, a participant's box says the host has turned chat off.
//
// chatKey: the meeting (meetingPresence.js); me: { id, name, host }
// hostName: who "Host" is, for a participant's To line; onClose()
// ------------------------------------------------------------

// '8:24 pm'
const timeOf = (ms) => new Date(ms).toLocaleTimeString('en-IN', { hour: 'numeric', minute: '2-digit' }).toLowerCase();

export default function MeetingChat({ chatKey, me, hostName, onClose }) {
  const [, setTick] = useState(0);
  useEffect(() => onChatChange(() => setTick((n) => n + 1)), []);
  const [text, setText] = useState('');
  const [menuOpen, setMenuOpen] = useState(false);
  const listRef = useRef(null);

  const who = chatWhoOf(chatKey);
  const messages = chatFor(chatKey, me);
  const blocked = !me.host && who === 'none';
  const to = me.host || who === 'everyone' ? 'Everyone' : `${hostName} (Host)`;

  // Newest in view as they arrive
  useEffect(() => {
    const list = listRef.current;
    if (list) list.scrollTop = list.scrollHeight;
  }, [messages.length]);

  const send = (e) => {
    e.preventDefault();
    if (sendChat(chatKey, me, text)) setText('');
  };

  // 'From Priya to Host', as Zoom heads each message ('Me' for your own)
  const head = (m) => {
    const fromName = m.from.id === me.id ? 'Me' : m.from.name;
    const toName = m.to === 'everyone' ? 'Everyone' : m.from.id === me.id || !me.host ? 'Host' : 'Me';
    return `From ${fromName} to ${toName}`;
  };

  return (
    <aside className="zm__panel zc" aria-labelledby="zc-title">
      <div className="zm__panel-head">
        <h2 className="zm__panel-title" id="zc-title">
          Meeting Chat
        </h2>
        <span className="zc__head-tools">
          {me.host && (
            <span className="zc__menu-wrap">
              <button
                type="button"
                className="zm__icon"
                onClick={() => setMenuOpen((o) => !o)}
                aria-label="Chat settings"
                aria-expanded={menuOpen}
              >
                <MoreHorizontal size={16} aria-hidden="true" />
              </button>
              {menuOpen && (
                <div className="zc__menu" role="menu">
                  <p className="zc__menu-title">Participants can chat with:</p>
                  {Object.entries(WHO_LABELS).map(([value, label]) => (
                    <button
                      key={value}
                      type="button"
                      role="menuitemradio"
                      aria-checked={who === value}
                      className="zc__menu-item"
                      onClick={() => {
                        setChatWho(chatKey, value);
                        setMenuOpen(false);
                      }}
                    >
                      <span className="zc__menu-check">{who === value && <Check size={14} aria-hidden="true" />}</span>
                      {label}
                    </button>
                  ))}
                </div>
              )}
            </span>
          )}
          <button type="button" className="zm__icon" onClick={onClose} aria-label="Close chat">
            <X size={16} aria-hidden="true" />
          </button>
        </span>
      </div>

      <ol className="zc__list" ref={listRef} aria-live="polite">
        {messages.length === 0 && (
          <li className="zc__empty">Messages addressed to "Everyone" are shown here. Chat isn’t saved after the meeting.</li>
        )}
        {messages.map((m) => (
          <li key={m.id} className="zc__msg">
            <p className="zc__msg-head">
              <span className={m.to === 'host' ? 'zc__msg-who zc__msg-who--private' : 'zc__msg-who'}>{head(m)}</span>
              <time className="zc__msg-time">{timeOf(m.at)}</time>
            </p>
            <p className="zc__msg-text">
              <LinkedText text={m.text} bare />
            </p>
          </li>
        ))}
      </ol>

      {blocked ? (
        <p className="zc__off">The host has turned off chat for participants.</p>
      ) : (
        <form className="zc__compose" onSubmit={send}>
          <p className="zc__to">
            To: <span className="zc__to-name">{to}</span>
          </p>
          <div className="zc__box">
            <textarea
              className="zc__input"
              value={text}
              onChange={(e) => setText(e.target.value)}
              onKeyDown={(e) => {
                // Enter sends, Shift+Enter is a new line, as in Zoom. While a
                // Hindi or Tamil keyboard is still forming a word, Enter picks it
                if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) send(e);
              }}
              placeholder="Type message here…"
              rows={2}
              maxLength={MESSAGE_MAX}
              aria-label={`Message to ${to}`}
            />
            <button type="submit" className="zc__send" disabled={!text.trim()} aria-label="Send">
              <Send size={16} aria-hidden="true" />
            </button>
          </div>
          {me.host && (
            <p className="zc__setting">Participants can chat with: {WHO_LABELS[who]}</p>
          )}
        </form>
      )}
    </aside>
  );
}

// How many messages this person hasn't seen: others', newer than lastRead (ms)
export function unreadCount(chatKey, me, lastRead) {
  return chatFor(chatKey, me).filter((m) => m.from.id !== me.id && m.at > lastRead).length;
}

// The red number on the toolbar's Chat button: messages that came in
// while the panel was closed. Opening it marks them read.
export function useChatUnread(chatKey, me, open) {
  const [lastRead, setLastRead] = useState(() => Date.now());
  const [, setTick] = useState(0);
  useEffect(() => onChatChange(() => setTick((n) => n + 1)), []);
  // Counting starts once they're in the meeting
  useEffect(() => {
    if (chatKey) setLastRead(Date.now());
  }, [chatKey]);
  const count = chatKey ? unreadCount(chatKey, me, lastRead) : 0;
  useEffect(() => {
    if (open && count > 0) setLastRead(Date.now());
  }, [open, count]);
  return open ? 0 : count;
}
