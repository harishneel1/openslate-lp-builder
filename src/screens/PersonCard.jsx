import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { MessageCircle } from 'lucide-react';
import { canMessage } from '../data/directChats';
import { Photo } from './ChatParts';
import './PersonCard.css';

// ------------------------------------------------------------
// A person's card (Messages and the Feed): clicking someone's photo or
// name, on a post, a message, a reply or in Room info's participants,
// opens it beside them.
//
//   ┌─────────────────────────────────────┐
//   │ (T)  Tarun                          │
//   │      Yoga for Everyday              │  ← sub: the coach's only
//   │                                     │
//   │ [ 💬 Message ]  [ View profile ]    │  ← View profile: the coach's,
//   │ ─────────────────────────────────── │     for a customer
//   │ ⊘ Block from Feed                   │  ← footer: the Feed's, coach's
//   └─────────────────────────────────────┘
//
// Message opens your private chat with them (data/directChats.js),
// starting it the first time. The coach can always message a student.
// When two students can't message each other (private messages off in
// every room they share), the button just isn't there: nothing calls it
// out. Your own photo and name open nothing.
// View profile opens their page in Customers. Students never see it, or
// anything about anyone but their name and photo.
// Opens under what was clicked, or under the nearest [data-card-below]
// around it (a post's name and time), so it covers neither; closes on
// Escape or a click outside.
//
// What opens it: usePerson (personContext.js) on a photo or a name.
// person: who; anchor: the element clicked; me, student, brand
// onMessage(): open the chat with them; onViewCustomer(): open their
// Customers page, or null for no button; onClose()
// sub: a grey line under the name (the programs they're in), or null
// footer: a row at the bottom, under a line (the Feed's Block), or null
// ------------------------------------------------------------
const WIDTH = 320;

export default function PersonCard({ person, anchor, me, student, brand, onMessage, onViewCustomer = null, onClose, sub = null, footer = null }) {
  const ref = useRef(null);
  const [at, setAt] = useState(null);
  const can = canMessage(me, student, person);

  // Under (or, near the bottom, over) what was clicked, kept on screen
  useLayoutEffect(() => {
    const r = anchor.getBoundingClientRect();
    const box = (anchor.closest('[data-card-below]') ?? anchor).getBoundingClientRect();
    const h = ref.current?.offsetHeight ?? 160;
    const left = Math.min(Math.max(12, r.left), window.innerWidth - WIDTH - 12);
    const below = box.bottom + 8;
    const top = below + h > window.innerHeight - 12 ? Math.max(12, r.top - h - 8) : below;
    setAt({ left, top });
  }, [anchor]);

  useEffect(() => {
    const outside = (e) => !ref.current?.contains(e.target) && !anchor.contains(e.target) && onClose();
    const esc = (e) => {
      if (e.key !== 'Escape') return;
      onClose();
      anchor.focus?.();
    };
    document.addEventListener('pointerdown', outside);
    document.addEventListener('keydown', esc);
    ref.current?.querySelector('button')?.focus();
    return () => {
      document.removeEventListener('pointerdown', outside);
      document.removeEventListener('keydown', esc);
    };
  }, [anchor, onClose]);

  return (
    <div
      ref={ref}
      className="pcard"
      role="dialog"
      aria-label={person.name}
      style={{ width: WIDTH, left: at?.left ?? -9999, top: at?.top ?? 0 }}
    >
      <div className="pcard__who">
        <Photo by={person} brand={brand} size={56} />
        <span className="pcard__text">
          <span className="pcard__name">
            {person.name}
            {person.kind === 'creator' && <span className="cmm-msg__tag">Creator</span>}
          </span>
          {sub && <span className="pcard__sub">{sub}</span>}
        </span>
      </div>
      {(can || onViewCustomer) && (
        <div className="pcard__actions">
          {can && (
            <button type="button" className="pcard__message" onClick={onMessage}>
              <MessageCircle size={17} aria-hidden="true" />
              Message
            </button>
          )}
          {onViewCustomer && (
            <button type="button" className="pcard__profile" onClick={onViewCustomer}>
              View profile
            </button>
          )}
        </div>
      )}
      {footer && <div className="pcard__foot">{footer}</div>}
    </div>
  );
}
