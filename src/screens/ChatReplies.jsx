import { useLayoutEffect, useRef } from 'react';
import { X } from 'lucide-react';
import { mockAccount } from '../data/myPage';
import { canRemove, canReply, mentionableIn, postReply, removeMessage, toggleReaction } from '../data/chatRooms';
import { Composer, Message, isFollowUp } from './ChatParts';
import { sayIf } from './communityToast';

// ------------------------------------------------------------
// Replies: one message's thread, in the panel on the right of a room
// (Community → Messages), where Room info opens too. As TagMango's.
//
//   Replies                                        ✕
//   ┌──────────────────────────────────────────────┐
//   │ (RV) Rahul Verma  7:05 pm                     │  the message, shaded
//   │      Is the recording from Saturday’s class…  │
//   └──────────────────────────────────────────────┘
//   2 replies ─────────────────────────────────────
//   (HN) Harish Neel  CREATOR  7:21 pm
//        Yes, it’s in the course now, under Week 2.
//   (PS) Priya Sharma  8:02 pm
//        Found it, thanks!
//   ( Reply                                    (↑) )
//
// Reactions work here as in the room. Replying: as writing in the room
// (Enter sends). When they can't reply (data/chatRooms.js canReply: the
// coach has turned off messaging, or peer to peer is off and it isn't the
// coach's message), a quiet line takes the box's place. The coach can
// delete the message or any reply (🗑 on hover): "Message removed".
//
// room, message (its id), me, brand; onClose()
// ------------------------------------------------------------
export default function ChatReplies({ room, messageId, me, brand, onClose }) {
  const message = room.messages.find((m) => m.id === messageId);
  const scroller = useRef(null);
  const count = message?.replies.length ?? 0;

  // At the newest reply, and again after each one
  useLayoutEffect(() => {
    const el = scroller.current;
    if (el) el.scrollTop = el.scrollHeight;
  }, [count]);

  if (!message) return null;
  const react = (replyId) => (emoji) => toggleReaction(room.id, message.id, replyId, emoji, me);
  // The coach's 🗑 on the message and each reply
  const remove = (replyId) =>
    canRemove(me) ? () => sayIf(removeMessage(room.id, message.id, replyId, me), replyId ? 'Reply deleted' : 'Message deleted') : null;
  const can = canReply(room, me);

  return (
    <aside className="crp cmm-side" aria-labelledby="crp-title">
      <header className="cri__head">
        <h2 className="cri__title" id="crp-title">
          Replies
        </h2>
        <button type="button" className="cri__close" onClick={onClose} aria-label="Close replies">
          <X size={18} aria-hidden="true" />
        </button>
      </header>

      <div className="crp__talk" ref={scroller}>
        <div className="crp__first">
          <Message m={message} brand={brand} me={me} onReact={react(null)} onRemove={remove(null)} />
        </div>
        {count > 0 && (
          <p className="crp__count">
            <span>
              {count} {count === 1 ? 'reply' : 'replies'}
            </span>
          </p>
        )}
        {message.replies.map((x, i) => (
          <Message
            key={x.id}
            m={x}
            followUp={isFollowUp(message.replies[i - 1], x)}
            last={!isFollowUp(x, message.replies[i + 1])}
            brand={brand}
            me={me}
            onReact={react(x.id)}
            onRemove={remove(x.id)}
          />
        ))}
      </div>

      {can ? (
        <Composer
          key={message.id}
          name={room.name}
          placeholder="Reply"
          brand={brand}
          people={() => mentionableIn(room, me)}
          onSend={(text, mentions) => postReply(room.id, message.id, me, text, mentions) !== null}
        />
      ) : (
        <p className="cmm-only cmm-only--student">Only {mockAccount.name} can reply here</p>
      )}
    </aside>
  );
}
