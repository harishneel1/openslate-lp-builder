import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { ChevronLeft, Info, MessageCircle, Plus, Search } from 'lucide-react';
import RoomPhoto from '../components/RoomPhoto';
import { useStudentBrand } from '../data/branding';
import { mockAccount } from '../data/myPage';
import {
  canPost,
  canRemove,
  canReply,
  markRead,
  mentionableIn,
  messagesPath,
  onRoomsChange,
  participantsOf,
  postMessage,
  removeMessage,
  roomPath,
  roomsFor,
  textOf,
  toggleReaction,
  unreadOf,
} from '../data/chatRooms';
import { dmUnreadOf, dmsFor, otherOf, startDm } from '../data/directChats';
import { Composer, Message, Photo, byDay, isFollowUp, listTime } from './ChatParts';
import DirectChat from './DirectChat';
import PersonCard from './PersonCard';
import { customerOf } from '../data/customers';
import { posterOf } from '../data/team';
import { PersonContext } from './personContext';
import ChatRoomForm from './ChatRoomForm';
import ChatRoomInfo from './ChatRoomInfo';
import ChatReplies from './ChatReplies';
import { sayIf } from './communityToast';
import './CommunityMessages.css';

// ------------------------------------------------------------
// Community → Messages (/web/community/messages): the chat rooms the coach
// makes for the people on their contracts (data/chatRooms.js), and private
// chats between two people (data/directChats.js, DirectChat.jsx). The
// chats on the left, the open one on the right, as TagMango's, in our look.
//
//   Rooms                            │ [GD] General Discussion
//                                    │─────────────────────────────────────
//   [GD] General Discussion  9:30 am │            ( Yesterday )
//        Karthik: These are great…   │ (AI) Ananya Iyer  8:15 am
//   [WQ] Wins & Questions     29 Nov │      Sharing my notes from…
//        You: That’s brilliant…      │              ( Today )
//                                    │ (KR) Karthik R  9:30 am
//                                    │      These are great, thank you
//                                    │ ( Message General Discussion   (↑) )
//
// The list: each room's picture (else its initials on a soft tint, a
// rounded square so rooms never look like people), its name, when its
// newest message came (a time today, then Yesterday, a weekday, a date),
// and that message, "You:" for your own. Newest first; the open one shaded.
//
// The room: its picture and name on top; under it the talk, oldest first,
// split by day with a pill (Today, Yesterday, Mon, 7 Dec) that stays at the
// top while you scroll that day. Each message: the person's picture, name
// and time, then what they said, links clickable. The coach's has their
// logo and a Creator tag. Someone's next messages within 5 minutes sit
// under their first, without the picture and name again; hovering one shows
// its time in the gap.
//
// Writing: Enter sends, Shift+Enter starts a new line. The box grows with
// what's typed, up to about six lines. The send button is our orange once
// there's something to send.
//
// The coach's: New room (by the list's title, or the button when there are
// none) opens ChatRoomForm.jsx; the room's name or its ⓘ opens Room info
// (ChatRoomInfo.jsx) on the right, which stays open from room to room.
// When students can't message (Room info → Who can send messages: Only me),
// the coach sees "Only you can send messages. Change" over their box, and
// students see "Only Harish Neel can send messages" in place of it.
//
// Above the rooms: Search (by name), and All / Unread. A room with
// something new: its name in bold and its unread count;
// it's read once it's open. Messages in the top bar gets a dot.
// Each message can be reacted to and replied to (ChatParts.jsx); its
// replies open on the right (ChatReplies.jsx), where Room info opens too.
//
// Opens on the newest room. On phones, the list and the room take turns:
// a room opens over the list, with ‹ back.
//
// student: the signed-in student, or null for the coach (?preview=1, or
//   the Community tab in their own app)
// roomId: the room in the address (/web/community/messages/<id>), if any
// preview: the coach's view; kept on every link
// inApp: inside the coach's app (AppLayout's Community): the address
//   doesn't change as rooms open
// ------------------------------------------------------------

const FOLLOW_UP_MS = 5 * 60 * 1000;
const PHONE = '(max-width: 720px)';

// When a chat last had something in it: its newest message or reply, else
// when it was made
const activity = (chat) =>
  Math.max(chat.createdAt ?? 0, ...(chat.messages ?? []).flatMap((m) => [m.at, ...(m.replies ?? []).map((x) => x.at)]));

const keepPreview = (path, preview) => (preview ? `${path}?preview=1` : path);
const roomIdFromPath = () => {
  const parts = window.location.pathname.split('/').filter(Boolean);
  return parts[2] === 'messages' && parts[3] ? decodeURIComponent(parts[3]) : null;
};

export default function CommunityMessages({ student, preview, roomId: startId = null, inApp = false, onOpenCustomer = null }) {
  // Inside the coach's app the address stays as it is; rooms change in place
  const address = (path, how = 'pushState') => !inApp && window.history[how](null, '', keepPreview(path, preview));
  const brand = useStudentBrand();
  const me = useMemo(
    () =>
      student
        ? { kind: 'student', id: student.id, name: student.name || student.email || student.phone, photo: student.photo ?? null }
        : { kind: 'creator', id: 'creator', name: mockAccount.name, photo: null },
    [student],
  );

  // Rooms and private chats, together, newest first
  const [rooms, setRooms] = useState(() => roomsFor(student));
  const [dms, setDms] = useState(() => dmsFor(student));
  useEffect(
    () =>
      onRoomsChange(() => {
        setRooms(roomsFor(student));
        setDms(dmsFor(student));
      }),
    [student],
  );
  const items = useMemo(
    () =>
      [...rooms.map((chat) => ({ kind: 'room', chat })), ...dms.map((chat) => ({ kind: 'dm', chat }))].sort(
        (a, b) => activity(b.chat) - activity(a.chat),
      ),
    [rooms, dms],
  );

  const [phone, setPhone] = useState(() => window.matchMedia(PHONE).matches);
  useEffect(() => {
    const query = window.matchMedia(PHONE);
    const change = () => setPhone(query.matches);
    query.addEventListener('change', change);
    return () => query.removeEventListener('change', change);
  }, []);

  // The open room: the one in the address, else (not on phones) the newest
  const [openId, setOpenId] = useState(startId);
  useEffect(() => {
    if (inApp) return undefined;
    const back = () => setOpenId(roomIdFromPath());
    window.addEventListener('popstate', back);
    return () => window.removeEventListener('popstate', back);
  }, [inApp]);
  const found = items.find((x) => x.chat.id === openId) ?? null;
  const current = found ?? (phone ? null : items[0] ?? null);
  const room = current?.kind === 'room' ? current.chat : null;
  const dm = current?.kind === 'dm' ? current.chat : null;
  useEffect(() => {
    if (!inApp && current && current.chat.id !== roomIdFromPath()) {
      window.history.replaceState(null, '', keepPreview(roomPath(current.chat.id), preview));
    }
  }, [current, preview, inApp]);

  const open = useCallback(
    (id) => {
      if (id === openId) return;
      address(roomPath(id));
      setOpenId(id);
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [openId, preview, inApp],
  );
  const close = () => {
    address(messagesPath);
    setOpenId(null);
  };

  // New chat room / Edit (the coach's): null, 'new', or the room to change
  const [form, setForm] = useState(null);
  const coach = me.kind === 'creator';
  const newRoom = coach ? () => setForm('new') : null;
  // The panel on the right: Room info (stays open as you move between
  // rooms), or one message's replies (in that room only)
  const [info, setInfo] = useState(false);
  const [thread, setThread] = useState(null); // { roomId, messageId }

  // A person's card (PersonCard.jsx): { person, anchor }, from their photo
  // or name; its Message opens your private chat with them
  const [card, setCard] = useState(null);
  const people = useMemo(
    () => ({ me, student, open: (person, anchor) => setCard({ person, anchor }) }),
    [me, student],
  );
  const closeCard = useCallback(() => setCard(null), []);
  const messagePerson = () => {
    const id = startDm(me, student, card.person);
    setCard(null);
    if (id) open(id);
  };
  // The coach, inside the app: a customer's card opens their Customers page
  const customer = card && coach && onOpenCustomer ? customerOf(card.person) : null;
  const viewCustomer = customer
    ? () => {
        setCard(null);
        onOpenCustomer(customer.id);
      }
    : null;

  useEffect(() => {
    const title = room ? room.name : dm ? otherOf(dm, me, student).name : 'Messages';
    if (!inApp) document.title = `${mockAccount.name} - ${title}`;
  }, [room, dm, me, student, inApp]);

  if (items.length === 0) {
    return (
      <section className="cmm cmm--none">
        <div className="cmm-none">
          <span className="cmm-none__icon" aria-hidden="true">
            <MessageCircle size={28} />
          </span>
          <h1 className="cmm-none__title">No chat rooms yet</h1>
          {newRoom && (
            <button type="button" className="cmm-none__new" onClick={newRoom}>
              <Plus size={18} aria-hidden="true" />
              New room
            </button>
          )}
        </div>
        {form && <ChatRoomForm onCancel={() => setForm(null)} onDone={(id) => (setForm(null), open(id))} />}
      </section>
    );
  }

  const showThread = room && thread?.roomId === room.id ? thread.messageId : null;
  const showInfo = info && room && !showThread;
  const openThread = (messageId) => {
    setInfo(false);
    setThread({ roomId: room.id, messageId });
  };
  const showInfoPanel = (on) => {
    setThread(null);
    setInfo(on);
  };
  return (
    <PersonContext.Provider value={people}>
      <section className={`cmm ${current ? 'cmm--room' : ''} ${showInfo || showThread ? 'cmm--info' : ''}`}>
        <RoomList
          items={items}
          openId={current?.chat.id}
          me={me}
          student={student}
          brand={brand}
          onOpen={open}
          onNew={newRoom}
          preview={preview}
        />
        {dm && <DirectChat key={dm.id} dm={dm} me={me} student={student} brand={brand} onBack={phone ? close : null} />}
        {room && (
          <Room
            key={room.id}
            room={room}
            me={me}
            brand={brand}
            onBack={phone ? close : null}
            infoOpen={Boolean(showInfo)}
            onInfo={showInfoPanel}
            onThread={openThread}
          />
        )}
        {showThread && (
          <ChatReplies
            key={`replies-${showThread}`}
            room={room}
            messageId={showThread}
            me={me}
            brand={brand}
            onClose={() => setThread(null)}
          />
        )}
        {showInfo && (
          <ChatRoomInfo
            key={`info-${room.id}`}
            room={room}
            me={me}
            brand={brand}
            onEdit={() => setForm(room)}
            onClose={() => setInfo(false)}
            onDeleted={() => {
              setInfo(false);
              address(messagesPath, 'replaceState');
              setOpenId(null);
            }}
          />
        )}
        {form && (
          <ChatRoomForm
            room={form === 'new' ? null : form}
            onCancel={() => setForm(null)}
            onDone={(id) => {
              setForm(null);
              open(id);
            }}
          />
        )}
      </section>
      {card && (
        <PersonCard
          key={`${card.person.kind}-${card.person.id}`}
          person={card.person}
          anchor={card.anchor}
          me={me}
          student={student}
          brand={brand}
          onMessage={messagePerson}
          onViewCustomer={viewCustomer}
          onClose={closeCard}
        />
      )}
    </PersonContext.Provider>
  );
}

// ---------- The list ----------
// Search (by a room's or person's name), then All, Unread, Rooms and
// People. Rooms and private chats together, newest first, as WhatsApp's:
// a room's picture a rounded square, a person's round. Each with its
// unread count in our orange, its name in bold while there's something new.
const FILTERS = [
  { id: 'all', label: 'All' },
  { id: 'unread', label: 'Unread' },
  { id: 'rooms', label: 'Rooms' },
  { id: 'people', label: 'People' },
];

function RoomList({ items, openId, me, student, brand, onOpen, onNew, preview }) {
  const now = Date.now();
  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState('all');
  const words = query.trim().toLowerCase();
  const rows = items.map((item) => {
    const dm = item.kind === 'dm';
    const other = dm ? otherOf(item.chat, me, student) : null;
    const name = dm ? other.name : item.chat.name;
    const unread = item.chat.id === openId ? 0 : dm ? dmUnreadOf(item.chat, me, student) : unreadOf(item.chat, me);
    return { ...item, other, name, unread };
  });
  const unreadCount = rows.filter((x) => x.unread > 0).length;
  const shown = rows.filter(
    (x) =>
      (!words || x.name.toLowerCase().includes(words)) &&
      (filter !== 'unread' || x.unread > 0) &&
      (filter !== 'rooms' || x.kind === 'room') &&
      (filter !== 'people' || x.kind === 'dm'),
  );
  const none =
    filter === 'unread' && !words
      ? 'You’re all caught up'
      : filter === 'people' && !words
        ? 'No private messages yet'
        : 'Nothing matches';

  return (
    <aside className="cmm-list" aria-label="Chats">
      <div className="cmm-list__head">
        <h1 className="cmm-list__title">Chats</h1>
        {onNew && (
          <button type="button" className="cmm-list__new" onClick={onNew}>
            <Plus size={16} strokeWidth={2.4} aria-hidden="true" />
            New room
          </button>
        )}
      </div>

      <div className="cmm-find">
        <label className="cmm-find__search">
          <Search size={16} aria-hidden="true" />
          <span className="sr-only">Search chats</span>
          <input
            type="search"
            value={query}
            placeholder="Search"
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={(e) => e.key === 'Escape' && setQuery('')}
          />
        </label>
        <div className="cmm-find__chips" role="group" aria-label="Show">
          {FILTERS.map((f) => (
            <button
              key={f.id}
              type="button"
              className="cmm-chip"
              aria-pressed={filter === f.id}
              onClick={() => setFilter(f.id)}
            >
              {f.label}
              {f.id === 'unread' && unreadCount > 0 && <span className="cmm-chip__n">{unreadCount}</span>}
            </button>
          ))}
        </div>
      </div>

      {shown.length === 0 ? (
        <p className="cmm-list__none">
          {none}
          {filter === 'people' && !words && (
            <span className="cmm-list__none-hint">To message someone, tap their name in a room.</span>
          )}
        </p>
      ) : (
        <ul className="cmm-list__rooms">
          {shown.map(({ kind, chat, other, name, unread }) => {
            const last = chat.messages.at(-1) ?? null;
            const on = chat.id === openId;
            return (
              <li key={chat.id}>
                <a
                  className={`cmm-row ${on ? 'cmm-row--on' : ''} ${unread > 0 ? 'cmm-row--new' : ''}`}
                  href={keepPreview(roomPath(chat.id), preview)}
                  aria-current={on ? 'page' : undefined}
                  onClick={(e) => {
                    if (e.metaKey || e.ctrlKey || e.shiftKey || e.button !== 0) return;
                    e.preventDefault();
                    onOpen(chat.id);
                  }}
                >
                  {kind === 'dm' ? <Photo by={other} brand={brand} size={44} /> : <RoomPhoto room={chat} size={44} />}
                  <span className="cmm-row__name">{name}</span>
                  {last && <span className="cmm-row__when">{listTime(last.at, now)}</span>}
                  <span className="cmm-row__last">
                    {last ? (kind === 'dm' ? dmPreview(last, me, other) : preview_(last, me)) : 'No messages yet'}
                  </span>
                  {unread > 0 && (
                    <span className="cmm-row__unread" aria-label={`${unread} unread`}>
                      {unread > 99 ? '99+' : unread}
                    </span>
                  )}
                </a>
              </li>
            );
          })}
        </ul>
      )}
    </aside>
  );
}

// A private chat's newest message: just theirs, "You: …" for yours, or an
// admin's with their first name
function dmPreview(message, me, other) {
  const text = message.text.replace(/\s+/g, ' ');
  if (samePoster(message.by, other)) return text;
  return `${samePoster(message.by, posterOf(me)) ? 'You' : firstName(message.by.name)}: ${text}`;
}

const samePoster = (a, b) => a.kind === b.kind && a.id === b.id;

// "1 member", "128 members": everyone in it, the coach included
// Who's in it, by first name: "Ananya, Karthik, Priya and 12 others",
// with "You" last when it's short
function members(room, me) {
  const mine = posterOf(me);
  const people = participantsOf(room);
  const others = people.filter((p) => !(p.kind === me.kind && p.id === me.id) && !(p.kind === mine.kind && p.id === mine.id));
  const n = people.length;
  if (others.length === 0) return `${n} ${n === 1 ? 'member' : 'members'}`;
  const names = others.slice(0, 3).map((p) => firstName(p.name));
  const rest = others.length - names.length;
  if (rest > 0) return `${names.join(', ')} and ${rest} ${rest === 1 ? 'other' : 'others'}`;
  return `${names.join(', ')} and You`;
}

// "You: Thanks!", "Priya: Thanks!" (first names, to fit)
function preview_(message, me) {
  const who = samePoster(message.by, posterOf(me)) ? 'You' : firstName(message.by.name);
  return `${who}: ${textOf(message).replace(/\s+/g, ' ')}`;
}

const firstName = (name) => String(name ?? '').trim().split(/\s+/)[0] || 'Someone';

// ---------- The room ----------
function Room({ room, me, brand, onBack, infoOpen, onInfo, onThread }) {
  const scroller = useRef(null);
  const stuck = useRef(true); // were we at the bottom before this render
  const days = useMemo(() => byDay(room.messages), [room.messages]);
  const count = room.messages.length;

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

  const send = (text, mentions) => {
    stuck.current = true;
    return postMessage(room.id, me, text, mentions) !== null;
  };

  // Read while it's open, new messages and replies included
  const unread = unreadOf(room, me);
  useEffect(() => {
    if (unread > 0) markRead(room.id, me);
  }, [room.id, unread, me]);
  const react = (messageId) => (emoji) => toggleReaction(room.id, messageId, null, emoji, me);

  return (
    <div className="cmm-room">
      <header className="cmm-room__head">
        {onBack && (
          <button type="button" className="cmm-room__back" onClick={onBack} aria-label="All rooms">
            <ChevronLeft size={22} />
          </button>
        )}
        <button type="button" className="cmm-room__who" onClick={() => onInfo(true)}>
          <RoomPhoto room={room} size={40} />
          <span className="cmm-room__title">
            <h2 className="cmm-room__name">{room.name}</h2>
            <span className="cmm-room__people">{members(room, me)}</span>
          </span>
        </button>
        <button
          type="button"
          className={`cmm-room__info ${infoOpen ? 'cmm-room__info--on' : ''}`}
          onClick={() => onInfo(!infoOpen)}
          aria-label="Room info"
          aria-expanded={infoOpen}
          title="Room info"
        >
          <Info size={20} aria-hidden="true" />
        </button>
      </header>

      <div className="cmm-room__talk" ref={scroller} onScroll={onScroll}>
        {count === 0 ? (
          <div className="cmm-quiet">
            <RoomPhoto room={room} size={72} />
            <p className="cmm-quiet__name">{room.name}</p>
            <p className="cmm-quiet__text">No messages yet</p>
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
                  onReact={react(m.id)}
                  onOpen={() => onThread(m.id)}
                  canReply={canReply(room, me)}
                  onRemove={canRemove(me) ? () => sayIf(removeMessage(room.id, m.id, null, me), 'Message deleted') : null}
                />
              ))}
            </section>
          ))
        )}
      </div>

      {canPost(room, me) ? (
        <>
          {me.kind === 'creator' && !room.everyone && (
            <p className="cmm-only">
              Only you can send messages.{' '}
              <button type="button" onClick={() => onInfo(true)}>
                Change
              </button>
            </p>
          )}
          <Composer key={room.id} name={room.name} onSend={send} brand={brand} people={() => mentionableIn(room, me)} />
        </>
      ) : (
        <p className="cmm-only cmm-only--student">Only {mockAccount.name} can send messages</p>
      )}
    </div>
  );
}
