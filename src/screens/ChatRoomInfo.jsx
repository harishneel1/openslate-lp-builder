import { useMemo, useState } from 'react';
import { Briefcase, Pencil, Trash2, X } from 'lucide-react';
import BrandMark from '../components/BrandMark';
import ConfirmDialog from '../components/ConfirmDialog';
import RoomPhoto from '../components/RoomPhoto';
import { StudentPhoto } from '../components/AcademyTop';
import { getAllServices } from '../data/mockServices';
import { contractLabel } from '../data/uniqueNames';
import { deleteRoom, participantsOf, updateRoom } from '../data/chatRooms';
import { say, sayIf } from './communityToast';
import { usePerson } from './personContext';
import './ChatRoomInfo.css';

// ------------------------------------------------------------
// Room info: the panel on the right of a room (Community → Messages),
// opened from the room's name or its ⓘ. As TagMango's Chat info, in our
// look.
//
//   Room info                                   ✕
//
//                   [GD]
//            General Discussion
//             14 participants
//                 [ ✎ Edit ]
//   ───────────────────────────────────────────
//   Who can send messages?
//   ◉ All students
//   ○ Only me
//   Students can message each other privately   ( )
//   Members of this room can send each other private messages.
//   ───────────────────────────────────────────
//   Participants
//   (HN) Harish Neel  CREATOR
//   (AI) Ananya Iyer
//   …                         See all 14
//   ───────────────────────────────────────────
//   Contracts
//   [💼] AI Engineering Accelerator
//   ───────────────────────────────────────────
//   🗑 Delete room
//
// The coach sees all of it. A student sees the picture, name and count,
// and Participants.
//
// The settings, in plain words, as WhatsApp's group settings ("Send
// messages: All participants / Only admins"), which coaches already know:
// Who can send messages?: All students, or Only me (the room's everyone).
// Students can message each other privately (its peers): on, students in
// this room can start private chats with each other (directChats.js).
// Off to begin with. Students can always message the coach privately; that
// needs no setting.
// Participants: the coach first, then A to Z; the first 6, then See all.
// Clicking one opens their card, with Message (PersonCard.jsx).
// Edit opens the same pop-up as New chat room (ChatRoomForm.jsx).
// Delete room asks first; the room and everything in it go.
//
// room, me ({ kind, id }), brand (the coach's logo, for their picture)
// onEdit(), onClose(), onDeleted()
// ------------------------------------------------------------
const FIRST = 6;

export default function ChatRoomInfo({ room, me, brand, onEdit, onClose, onDeleted }) {
  const coach = me.kind === 'creator';
  const people = useMemo(() => participantsOf(room), [room]);
  const [all, setAll] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const contracts = useMemo(() => {
    const byId = new Map(getAllServices().map((c) => [c.id, c]));
    return room.contractIds.map((id) => byId.get(id)).filter(Boolean);
  }, [room.contractIds]);
  const shown = all ? people : people.slice(0, FIRST);
  const count = `${people.length.toLocaleString('en-IN')} participant${people.length === 1 ? '' : 's'}`;

  return (
    <aside className="cri cmm-side" aria-labelledby="cri-title">
      <header className="cri__head">
        <h2 className="cri__title" id="cri-title">
          Room info
        </h2>
        <button type="button" className="cri__close" onClick={onClose} aria-label="Close room info">
          <X size={18} aria-hidden="true" />
        </button>
      </header>

      <div className="cri__body">
        <section className="cri__who">
          <RoomPhoto room={room} size={88} />
          <p className="cri__name">{room.name}</p>
          <p className="cri__count">{count}</p>
          {coach && (
            <button type="button" className="cri__edit" onClick={onEdit}>
              <Pencil size={14} aria-hidden="true" />
              Edit
            </button>
          )}
        </section>

        {coach && (
          <section className="cri__part" aria-label="Settings">
            <fieldset className="cri__choice">
              <legend className="cri__ask">Who can send messages?</legend>
              {[
                { everyone: true, label: 'All students', saved: 'All students can send messages' },
                { everyone: false, label: 'Only me', saved: 'Only you can send messages now' },
              ].map((o) => (
                <label key={o.label} className="cri__option">
                  <input
                    type="radio"
                    name={`cri-who-${room.id}`}
                    checked={room.everyone === o.everyone}
                    onChange={() => sayIf(updateRoom(room.id, { everyone: o.everyone }), o.saved)}
                  />
                  <span className="cri__radio" aria-hidden="true" />
                  {o.label}
                </label>
              ))}
            </fieldset>

            <div className="cri__setting">
              <span className="cri__setting-text">
                <span id={`cri-peers-${room.id}`}>Students can message each other privately</span>
                <span className="cri__setting-note">Members of this room can send each other private messages.</span>
              </span>
              <button
                type="button"
                role="switch"
                aria-checked={room.peers}
                aria-labelledby={`cri-peers-${room.id}`}
                className="cri__switch"
                onClick={() =>
                  sayIf(
                    updateRoom(room.id, { peers: !room.peers }),
                    room.peers ? 'Direct messages between students are off' : 'Students can message each other privately',
                  )
                }
              >
                <span className="cri__switch-thumb" aria-hidden="true" />
              </button>
            </div>
          </section>
        )}

        <section className="cri__part" aria-labelledby="cri-people">
          <h3 className="cri__part-title" id="cri-people">
            Participants
          </h3>
          <ul className="cri__people">
            {shown.map((p) => (
              <Participant key={p.id} p={p} brand={brand} />
            ))}
          </ul>
          {people.length > FIRST && (
            <button type="button" className="cri__more" onClick={() => setAll((a) => !a)}>
              {all ? 'Show fewer' : `See all ${people.length.toLocaleString('en-IN')}`}
            </button>
          )}
        </section>

        {coach && contracts.length > 0 && (
          <section className="cri__part" aria-labelledby="cri-contracts">
            <h3 className="cri__part-title" id="cri-contracts">
              Contracts
            </h3>
            <ul className="cri__contracts">
              {contracts.map((c) => (
                <li key={c.id} className="cri__contract" title={contractLabel(c)}>
                  <span className="cri__contract-tile" aria-hidden="true">
                    <Briefcase size={15} />
                  </span>
                  <span className="cri__contract-name">{contractLabel(c)}</span>
                </li>
              ))}
            </ul>
          </section>
        )}
      </div>

      {coach && (
        <footer className="cri__foot">
          <button type="button" className="cri__delete" onClick={() => setConfirming(true)}>
            <Trash2 size={16} aria-hidden="true" />
            Delete room
          </button>
        </footer>
      )}

      {confirming && (
        <ConfirmDialog
          title={`Delete ${room.name}?`}
          confirmLabel="Delete room"
          danger
          onCancel={() => setConfirming(false)}
          onConfirm={() => {
            setConfirming(false);
            if (deleteRoom(room.id)) {
              say(`${room.name} deleted`);
              onDeleted();
            } else say('That didn’t delete. Try again.', 'error');
          }}
        >
          The room and all its messages go for everyone in it. This can’t be undone.
        </ConfirmDialog>
      )}
    </aside>
  );
}

// A participant: their photo and name; clicking opens their card
// (PersonCard.jsx), except their own row
function Participant({ p, brand }) {
  const person = usePerson(p);
  return (
    <li className={`cri__person ${person ? 'cmm-person' : ''}`} {...(person ?? {})} aria-label={undefined}>
      {p.kind === 'creator' ? (
        <span className="cri__logo">
          <BrandMark brand={brand} size={32} />
        </span>
      ) : (
        <StudentPhoto student={p} size={32} />
      )}
      <span className="cri__person-name">{p.name}</span>
      {p.kind === 'creator' && <span className="cmm-msg__tag">Creator</span>}
    </li>
  );
}
