import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { MessageCircle } from 'lucide-react';
import { canMessage } from '../data/directChats';
import { Photo } from './ChatParts';
import './PersonCard.css';

// ------------------------------------------------------------
// A person's card (Messages): clicking someone's photo or name, on a
// message, a reply or in Room info's participants, opens it beside them.
//
//   ┌──────────────────────────┐
//   │  (PS)  Priya Sharma      │
//   │  [ 💬 Message ]          │
//   └──────────────────────────┘
//
// Message opens your private chat with them (data/directChats.js),
// starting it the first time. When you can't message them (two students,
// with private messages off in every room they share), a quiet line says
// so instead. Your own photo and name open nothing.
// Closes on Escape or a click outside.
//
// What opens it: usePerson (personContext.js) on a photo or a name.
// person: who; anchor: the element clicked; me, student, brand
// onMessage(): open the chat with them; onClose()
// ------------------------------------------------------------
const WIDTH = 260;

export default function PersonCard({ person, anchor, me, student, brand, onMessage, onClose }) {
  const ref = useRef(null);
  const [at, setAt] = useState(null);
  const can = canMessage(me, student, person);

  // Under (or, near the bottom, over) what was clicked, kept on screen
  useLayoutEffect(() => {
    const r = anchor.getBoundingClientRect();
    const h = ref.current?.offsetHeight ?? 120;
    const left = Math.min(Math.max(12, r.left), window.innerWidth - WIDTH - 12);
    const below = r.bottom + 8;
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
        <Photo by={person} brand={brand} size={48} />
        <span className="pcard__name">
          {person.name}
          {person.kind === 'creator' && <span className="cmm-msg__tag">Creator</span>}
        </span>
      </div>
      {can ? (
        <button type="button" className="pcard__message" onClick={onMessage}>
          <MessageCircle size={17} aria-hidden="true" />
          Message
        </button>
      ) : (
        <p className="pcard__off">Private messages are turned off</p>
      )}
    </div>
  );
}
