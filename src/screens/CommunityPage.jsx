import { useCallback, useEffect, useMemo, useState } from 'react';
import { ChevronLeft, Users, Video } from 'lucide-react';
import { useStudentBrand } from '../data/branding';
import AcademyTop from '../components/AcademyTop';
import { academyHome } from '../data/courses';
import { mockAccount } from '../data/myPage';
import { previewOf } from '../data/imagePreviews';
import { classTimeRange, onBatchesChange } from '../data/batches';
import { onStudentsChange } from '../data/classStudents';
import { zoneShort } from '../components/BatchFields';
import { JOIN_FROM_MS, communityPath, joinState, studentJoinHref, upcomingFor } from '../data/studentClasses';
import { appNow, onTestDateChange } from '../utils/testClock';
import { messagesPath, onRoomsChange, roomPath, roomsFor, textOf, unreadOf } from '../data/chatRooms';
import { dmUnreadOf, dmsFor, otherOf } from '../data/directChats';
import RoomPhoto from '../components/RoomPhoto';
import CommunityMessages from './CommunityMessages';
import { Photo, listTime } from './ChatParts';
import FeedPosts from './FeedPosts';
import PendingPosts, { PendingNote, onPendingOpen, takePending, usePending } from './PendingPosts';
import WhoCanPost from './WhoCanPost';
import CommunityToast from './communityToast';
import './AcademyCoursesPage.css';
import './CommunityPage.css';

// ------------------------------------------------------------
// The academy's Feed (/web/community), what students see: a greeting,
// their next live class, then the posts (FeedPosts.jsx); beside them their
// unread chats and their classes. Its Messages (/web/community/messages)
// are CommunityMessages.jsx.
//
//   Good evening, Priya
//   ┌────────────────────────────────────────────┐  ┌──────────────────┐
//   │ [ picture ]  YOUR NEXT CLASS               │  │ Messages  See all│
//   │              Bharatanatyam for Beginners   │  │ [GD] General… 2  │
//   │              Tue, 8 Dec · 6:00–7:15 pm IST │  └──────────────────┘
//   │              ( Starts in 25h 16m ) [Join]  │  ┌──────────────────┐
//   └────────────────────────────────────────────┘  │ Your classes  See│
//   ┌────────────────────────────────────────────┐  │ [pic] Yoga at Su…│
//   │ (PS) Write something                       │  │   Mon, 14 Dec · …│
//   └────────────────────────────────────────────┘  └──────────────────┘
//   ┌────────────────────────────────────────────┐
//   │ (HN) Harish Neel  Creator                  │
//   │ …                                          │
//
// The side column stays in view while the posts scroll. On narrow screens
// it moves between the next class and the posts. Without it, the posts
// take one column.
//
// Which class: the soonest one coming up in any class they're in
// (studentClasses.js); a class on now stays until it ends. Cancelled
// ones don't show.
// Join opens the class's Zoom room in a new tab. It works from 15 minutes
// before until the class ends; before that it's greyed, saying when it
// opens. The countdown under the time: "Starts in 3 days", "Starts in
// 15h 43m", "Starts in 12 min", then "Live now" (green from 15 minutes
// before).
// Messages (the side column): up to 5 rooms and private chats, unread ones
// first with their counts, then the newest read ones, shown as read; each
// opens it.
// Your classes (under it): each class they're in once, however many dates
// it has, with its next date after the big card's (up to 3); See all has
// every date. Left out when there's nothing after the big card.
//
// Nothing coming up: the posts start at the top.
//
// See all (/web/community/classes): every class coming up, grouped by
// date, as TagMango's Workshops page (Upcoming only). ← Feed goes back.
//
//   ← Feed
//   Upcoming classes
//   Tue 24 Nov 2026
//   ┌──────────────────────────────────────────────────────────────┐
//   │ [pic] Bharatanatyam for Beginners                   [▶ Join] │
//   │       6:00–7:00 pm IST  (Starts in 12 min)     Opens at 5:45 pm │
//   └──────────────────────────────────────────────────────────────┘
//   Wed 25 Nov 2026
//   …
//
// What an action did shows in the app's toast at the bottom
// (communityToast.jsx).
//
// Feed and Messages are tabs of their own in the top bar (AcademyTop.jsx,
// and the coach's AppLayout.jsx), so this page never says "Community":
// the Feed opens on a greeting instead. Beside it, the coach's Who can
// post? (WhoCanPost.jsx). Under the coach's box to write in, while
// students' posts wait for approval: "3 posts waiting for approval ·
// Review", which swaps the posts for them (PendingPosts.jsx) until Back
// to feed. The bell's "wants to post" opens the Feed on them.
//
// student: the signed-in student, or null for the coach's preview
//   (?preview=1), which shows every class's
// page: 'classes' for See all, 'messages' for Messages, else the Feed
// inApp: inside the coach's own app (its top bar's Feed and Messages,
//   AppLayout.jsx): no academy top bar, the page filling the app's main
//   area (the address stays the app's)
// chatId: inside the app, the chat Messages opens on
// onOpenCustomer(id): inside the app, View profile on a person's card,
// in Messages and the Feed (CustomersPage.jsx opens on them)
// onOpenChat(id or null): inside the app, a chat on the Feed was clicked
// ------------------------------------------------------------

const TICK_MS = 30_000;
const CLASSES_MAX = 3; // classes under the next one; See all has every date
const CHATS_MAX = 5; // chats in the side column
const allPath = `${communityPath}/classes`; // See all
const MIN = 60_000;
const HOUR = 60 * MIN;
const DAY = 24 * HOUR;

export default function CommunityPage({ student, preview, page = null, inApp = false, chatId = null, onOpenChat = null, onOpenCustomer = null }) {
  const showing = page;
  // The coach reviewing the posts waiting for approval, in place of the posts
  const waiting = usePending();
  const [reviewing, setReviewing] = useState(false);
  const stopReviewing = useCallback(() => setReviewing(false), []);
  useEffect(() => {
    const ask = () => !student && takePending() && setReviewing(true);
    ask(); // the bell asked before the Feed opened
    return onPendingOpen(ask);
  }, [student]);
  const [now, setNow] = useState(appNow);
  const [version, setVersion] = useState(0);
  useEffect(() => {
    const id = setInterval(() => setNow(appNow()), TICK_MS);
    const stops = [
      onTestDateChange(() => setNow(appNow())),
      onBatchesChange(() => setVersion((v) => v + 1)),
      onStudentsChange(() => setVersion((v) => v + 1)),
    ];
    return () => {
      clearInterval(id);
      stops.forEach((stop) => stop?.());
    };
  }, []);
  useEffect(() => {
    if (inApp || page === 'messages') return;
    document.title = `${mockAccount.name} - ${page === 'classes' ? 'Upcoming classes' : 'Feed'}`;
  }, [page, inApp]);

  // eslint-disable-next-line react-hooks/exhaustive-deps
  const all = useMemo(() => upcomingFor(student, now), [student, now, version]);
  const next = all[0] ?? null;
  // Each class once, at its next date after the one on the big card
  const later = [];
  for (const item of all.slice(1)) if (!later.some((x) => x.batch.id === item.batch.id)) later.push(item);

  const back = preview ? `${communityPath}?preview=1` : communityPath;
  // The academy's own top bar, except inside the coach's app (it has its own)
  const shell = (body) =>
    inApp ? (
      <div className="acd acd--app">
        {body}
        <CommunityToast />
      </div>
    ) : (
      <div className="acd">
        <AcademyTop student={student} home={academyHome(preview)} on={showing === 'messages' ? 'messages' : 'feed'} preview={preview} />
        {body}
        <CommunityToast />
      </div>
    );

  if (showing === 'classes') {
    return (
      <div className="acd">
        <AcademyTop student={student} home={academyHome(preview)} on="feed" preview={preview} />
        <AllClasses items={all} now={now} back={back} preview={preview} />
      </div>
    );
  }

  if (showing === 'messages') {
    return shell(<CommunityMessages student={student} preview={preview} roomId={inApp ? chatId : roomIdOf()} inApp={inApp} onOpenCustomer={inApp ? onOpenCustomer : null} />);
  }

  return shell(
    <main className="acd__main cm cm--feed">
      <div className="cm-hello-row">
        <h1 className="acd__title cm-hello">{greeting(now, student)}</h1>
        {!student && <WhoCanPost />}
      </div>

      <div className={`cm-grid ${next ? '' : 'cm-grid--free'}`}>
        {next && (
          <div className="cm-top">
            <NextClass c={next.c} batch={next.batch} now={now} />
          </div>
        )}
        <div className="cm-aside">
          <RecentChats student={student} preview={preview} onOpenChat={inApp ? onOpenChat : null} />
          {later.length > 0 && (
            <UpcomingList items={later.slice(0, CLASSES_MAX)} seeAll={preview ? `${allPath}?preview=1` : allPath} newTab={inApp} />
          )}
        </div>
        <div className="cm-posts">
          {reviewing ? (
            <PendingPosts onBack={stopReviewing} />
          ) : (
            <FeedPosts student={student} preview={preview} onOpenChat={inApp ? onOpenChat : null} onOpenCustomer={inApp ? onOpenCustomer : null}>
              {!student && waiting > 0 && <PendingNote count={waiting} onReview={() => setReviewing(true)} />}
            </FeedPosts>
          )}
        </div>
      </div>
    </main>,
  );
}

// "Good morning, Priya" (the coach: their own first name); by the hour
function greeting(now, student) {
  const hour = new Date(now).getHours();
  const part = hour < 12 ? 'Good morning' : hour < 17 ? 'Good afternoon' : 'Good evening';
  const name = student ? student.name : mockAccount.name;
  const first = String(name ?? '').trim().split(/\s+/)[0];
  return first ? `${part}, ${first}` : part;
}

// /web/community/messages/<room id> → the room's id
function roomIdOf() {
  const part = window.location.pathname.split('/').filter(Boolean)[3];
  return part ? decodeURIComponent(part) : null;
}

// "TUE, 24 NOV", in the class's own time zone
// plain: "Tue, 24 Nov"
function datePill(c, plain = false) {
  const d = new Date(`${c.date}T12:00:00Z`);
  const text = d
    .toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short', timeZone: 'UTC' })
    .replace(/^(\w+)/, '$1,');
  return plain ? text : text.toUpperCase();
}

// "Starts in 3 days", "Starts in 15h 43m", "Starts in 12 min", "Live now"
function startsIn(c, now) {
  const left = c.start - now;
  if (left <= 0) return 'Live now';
  if (left >= 2 * DAY) return `Starts in ${Math.floor(left / DAY)} days`;
  if (left >= HOUR) {
    const h = Math.floor(left / HOUR);
    const m = Math.floor((left % HOUR) / MIN);
    return `Starts in ${h}h ${String(m).padStart(2, '0')}m`;
  }
  return `Starts in ${Math.max(1, Math.ceil(left / MIN))} min`;
}

function NextClass({ c, batch, now }) {
  const state = joinState(c, now);
  return (
    <section className="cm-next" aria-label="Your next class">
      <ClassPicture batch={batch} className="cm-next__pic" />

      <div className="cm-next__body">
        <span className="cm-next__label">Your next class</span>
        <h2 className="cm-next__title">{batch.title}</h2>
        <p className="cm-next__when">
          {datePill(c, true)} · {classTimeRange(c, batch)} {zoneShort(batch.timeZone)}
        </p>
        <span className={`cm-next__in ${state !== 'later' ? 'cm-next__in--soon' : ''}`}>{startsIn(c, now)}</span>
      </div>

      <div className="cm-next__join">
        <JoinButton c={c} batch={batch} now={now} />
      </div>
    </section>
  );
}

// Join: greyed with when it opens until 15 minutes before, then our
// orange (with a soft ring while it's on), opening the class's Zoom
function JoinButton({ c, batch, now }) {
  const state = joinState(c, now);
  if (state === 'later') {
    const opensAt = new Date(c.start - JOIN_FROM_MS).toLocaleTimeString('en-IN', {
      hour: 'numeric',
      minute: '2-digit',
      timeZone: batch.timeZone,
    });
    return (
      <>
        <span className="cm-join cm-join--off" aria-disabled="true">
          <Video size={17} aria-hidden="true" /> Join
        </span>
        <span className="cm-next__opens">Opens at {opensAt.toLowerCase()}</span>
      </>
    );
  }
  return (
    <a
      className="cm-join"
      href={studentJoinHref(batch.id)}
      target="_blank"
      rel="noopener"
      aria-label={`Join ${batch.title} (opens Zoom in a new tab)`}
    >
      {state === 'live' && <span className="cm-join__pulse" aria-hidden="true" />}
      <Video size={17} aria-hidden="true" /> Join
    </a>
  );
}

// The class's picture, 16:9; without one, our orange tint with a camera
function ClassPicture({ batch, className }) {
  const picture = batch.thumbnail ? previewOf(batch.thumbnail.previewId) : null;
  return (
    <span className={className} aria-hidden="true">
      {picture ? <img src={picture} alt="" /> : <Video size={24} />}
    </span>
  );
}

// ---------- Your classes: each class once ----------
// However many dates a class has, it's one row: its picture, its name, and
// its next date and time. Up to 3; See all opens every date coming up.
// newTab: See all opens in a new tab (inside the coach's app, which it would leave)
function UpcomingList({ items, seeAll, newTab = false }) {
  return (
    <section className="cm-up" aria-labelledby="cm-up-title">
      <div className="cm-up__head">
        <h2 className="cm-up__title" id="cm-up-title">
          Your classes
        </h2>
        <a className="cm-up__all" href={seeAll} {...(newTab ? { target: '_blank', rel: 'noopener' } : {})}>
          See all
        </a>
      </div>
      <ul className="cm-up__list">
        {items.map(({ c, batch }) => (
          <li key={batch.id} className="cm-up__row">
            <ClassPicture batch={batch} className="cm-up__pic" />
            <span className="cm-up__text">
              <span className="cm-up__name">{batch.title}</span>
              <span className="cm-up__when">
                {datePill(c, true)} · {classTimeRange(c, batch)} {zoneShort(batch.timeZone)}
              </span>
            </span>
          </li>
        ))}
      </ul>
    </section>
  );
}

// ---------- The side column: your chats ----------
// Up to 5 rooms and private chats (CommunityMessages.jsx): those with
// unread messages first, newest first, each with its count; then the
// newest read ones, plain, so it never looks empty. One opens it in
// Messages. Left out when they're in none.
// onOpenChat(id): inside the coach's app, where it switches to Messages
// in place of a link
function RecentChats({ student, preview, onOpenChat }) {
  const me = student ? { kind: 'student', id: student.id } : { kind: 'creator', id: 'creator' };
  const load = () => {
    const rooms = roomsFor(student).map((chat) => ({ kind: 'room', chat, name: chat.name, unread: unreadOf(chat, me) }));
    const dms = dmsFor(student)
      .filter((d) => d.messages.length > 0)
      .map((chat) => {
        const other = otherOf(chat, me, student);
        return { kind: 'dm', chat, other, name: other.name, unread: dmUnreadOf(chat, me, student) };
      });
    const at = (x) => x.chat.messages.at(-1)?.at ?? x.chat.createdAt ?? 0;
    const all = [...rooms, ...dms].sort((a, b) => at(b) - at(a));
    const unread = all.filter((x) => x.unread > 0);
    const read = all.filter((x) => x.unread === 0);
    return [...unread, ...read].slice(0, CHATS_MAX);
  };
  const brand = useStudentBrand();
  const [chats, setChats] = useState(load);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(() => onRoomsChange(() => setChats(load())), [student?.id]);
  if (chats.length === 0) return null;
  const keep = (path) => (preview ? `${path}?preview=1` : path);
  const now = Date.now();

  return (
    <aside className="cm-side" aria-labelledby="cm-chats-title">
      <div className="cm-up__head">
        <h2 className="cm-up__title" id="cm-chats-title">
          Messages
        </h2>
        {onOpenChat ? (
          <button type="button" className="cm-up__all" onClick={() => onOpenChat(null)}>
            See all
          </button>
        ) : (
          <a className="cm-up__all" href={keep(messagesPath)}>
            See all
          </a>
        )}
      </div>
      <ul className="cm-chats">
        {chats.map(({ kind, chat, other, name, unread }) => {
          const last = chat.messages.at(-1);
          const inner = (
            <>
              {kind === 'dm' ? <Photo by={other} brand={brand} size={40} /> : <RoomPhoto room={chat} size={40} />}
              <span className="cm-chats__name">{name}</span>
              {last && <span className="cm-chats__when">{listTime(last.at, now)}</span>}
              <span className="cm-chats__last">{last ? textOf(last).replace(/\s+/g, ' ') : 'No messages yet'}</span>
              {unread > 0 && <span className="cm-chats__n">{unread > 99 ? '99+' : unread}</span>}
            </>
          );
          const cls = `cm-chats__row ${unread > 0 ? 'cm-chats__row--new' : ''}`;
          return (
            <li key={chat.id}>
              {onOpenChat ? (
                <button type="button" className={cls} onClick={() => onOpenChat(chat.id)}>
                  {inner}
                </button>
              ) : (
                <a className={cls} href={keep(roomPath(chat.id))}>
                  {inner}
                </a>
              )}
            </li>
          );
        })}
      </ul>
    </aside>
  );
}

// ---------- See all: every class coming up, grouped by date ----------
function AllClasses({ items, now, back, preview }) {
  const days = [];
  items.forEach((item) => {
    const last = days.at(-1);
    if (last && last.date === item.c.date) last.items.push(item);
    else days.push({ date: item.c.date, items: [item] });
  });
  return (
    <main className="acd__main cm cm--all">
      <a className="cm-back" href={back}>
        <ChevronLeft size={18} aria-hidden="true" /> Feed
      </a>
      <h1 className="acd__title">Upcoming classes</h1>


      {days.length === 0 ? (
        <section className="acd__empty">
          <span className="acd__empty-icon" aria-hidden="true">
            <Users size={28} />
          </span>
          <h2 className="acd__empty-title">No classes coming up</h2>
          <p className="acd__empty-text">
            {preview
              ? 'Classes you schedule will show up here.'
              : `Live classes you join from ${mockAccount.name} will show up here.`}
          </p>
        </section>
      ) : (
        days.map((day) => (
          <section key={day.date} className="cm-day" aria-labelledby={`cm-day-${day.date}`}>
            <h2 className="cm-day__title" id={`cm-day-${day.date}`}>
              {fullDay(day.date)}
            </h2>
            <ul className="cm-day__list">
              {day.items.map(({ c, batch }) => (
                <li key={`${batch.id}-${c.id}`} className="cm-row">
                  <ClassPicture batch={batch} className="cm-row__pic" />
                  <span className="cm-row__text">
                    <span className="cm-row__name">{batch.title}</span>
                    <span className="cm-row__when">
                      {classTimeRange(c, batch)} {zoneShort(batch.timeZone)}
                    </span>
                    {joinState(c, now) !== 'later' && (
                      <span className="cm-next__in cm-next__in--soon">{startsIn(c, now)}</span>
                    )}
                  </span>
                  <span className="cm-row__join">
                    <JoinButton c={c} batch={batch} now={now} />
                  </span>
                </li>
              ))}
            </ul>
          </section>
        ))
      )}
    </main>
  );
}

// "Tue 24 Nov 2026"
const fullDay = (date) =>
  new Date(`${date}T12:00:00Z`).toLocaleDateString('en-GB', {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    timeZone: 'UTC',
  });
