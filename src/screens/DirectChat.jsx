import { useEffect, useLayoutEffect, useMemo, useRef } from 'react';
import { ChevronLeft } from 'lucide-react';
import { canMessage, dmUnreadOf, markDmRead, otherOf, postDm, sharedRoomOf, toggleDmReaction } from '../data/directChats';
import { Composer, Message, Photo, byDay, isFollowUp } from './ChatParts';

// ------------------------------------------------------------
// A private chat (Messages → a person): two people, as a room looks, with
// no Room info and no replies (data/directChats.js).
//
//   (PS) Priya Sharma                    ← their photo and name
//        General Discussion              ← a room you both are in
//   ─────────────────────────────────────
//                ( Today )
//   (PS) Priya Sharma  9:30 am
//        Hi Harish, can I join Thursday’s batch…
//   ( Message Priya Sharma                                  (↑) )
//
// When they can't send any more (a student, once the coach turns off
// private messages in every room they share), the chat stays to read, and
// a quiet line takes the box's place: "Private messages are turned off".
//
// dm: the chat; me ({ kind, id, name, photo }); student: the signed-in
// student, or null for the coach; brand (the coach's logo)
// onBack(): on phones, back to the list (null elsewhere)
// ------------------------------------------------------------
export default function DirectChat({ dm, me, student, brand, onBack }) {
  const scroller = useRef(null);
  const stuck = useRef(true);
  const other = otherOf(dm, me, student);
  const days = useMemo(() => byDay(dm.messages), [dm.messages]);
  const count = dm.messages.length;
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const shared = useMemo(() => sharedRoomOf(me, student, other), [dm.id]);
  const can = canMessage(me, student, other);

  // Opens at the newest message; stays there as new ones come, unless
  // they've scrolled up to read
  const onScroll = () => {
    const el = scroller.current;
    stuck.current = el.scrollHeight - el.scrollTop - el.clientHeight < 80;
  };
  useLayoutEffect(() => {
    const el = scroller.current;
    if (el && stuck.current) el.scrollTop = el.scrollHeight;
  }, [count]);

  // Read while it's open
  const unread = dmUnreadOf(dm, me, student);
  useEffect(() => {
    if (unread > 0) markDmRead(dm.id, me, student);
  }, [dm.id, unread, me, student]);

  const send = (text) => {
    stuck.current = true;
    return postDm(dm.id, me, student, text) !== null;
  };

  return (
    <div className="cmm-room">
      <header className="cmm-room__head">
        {onBack && (
          <button type="button" className="cmm-room__back" onClick={onBack} aria-label="All chats">
            <ChevronLeft size={22} />
          </button>
        )}
        <div className="cmm-room__who cmm-room__who--still">
          <Photo by={other} brand={brand} size={40} />
          <span className="cmm-room__title">
            <h2 className="cmm-room__name">{other.name}</h2>
            {shared && <span className="cmm-room__people">{shared}</span>}
          </span>
        </div>
      </header>

      <div className="cmm-room__talk" ref={scroller} onScroll={onScroll}>
        {count === 0 ? (
          <div className="cmm-quiet">
            <Photo by={other} brand={brand} size={72} />
            <p className="cmm-quiet__name">{other.name}</p>
            <p className="cmm-quiet__text">Only you two can see this chat</p>
          </div>
        ) : (
          days.map((day) => (
            <section key={day.key} className="cmm-day" aria-label={day.label}>
              <div className="cmm-day__pill">
                <span>{day.label}</span>
              </div>
              {day.messages.map((m, i) => (
                <Message
                  key={m.id}
                  m={m}
                  followUp={isFollowUp(day.messages[i - 1], m)}
                  last={!isFollowUp(m, day.messages[i + 1])}
                  brand={brand}
                  me={me}
                  onReact={(emoji) => toggleDmReaction(dm.id, m.id, emoji, me)}
                />
              ))}
            </section>
          ))
        )}
      </div>

      {can ? (
        <Composer key={dm.id} name={other.name} onSend={send} />
      ) : (
        <p className="cmm-only cmm-only--student">Private messages are turned off</p>
      )}
    </div>
  );
}
