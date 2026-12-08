import { useEffect, useRef, useState } from 'react';
import { BookOpen, ChevronRight, Compass, LogOut, MessageCircle, User } from 'lucide-react';
import { academyCoursesPath } from '../data/courses';
import { communityPath } from '../data/studentClasses';
import { messagesPath, onRoomsChange, roomsFor, unreadOf } from '../data/chatRooms';
import { useFeedNews } from '../data/feed';
import { dmUnreadOf, dmsFor } from '../data/directChats';
import { tintClass } from '../utils/tint';
import '../styles/foundations.css';
import { accountPath, showPhone, signOut } from '../data/students';
import { initials } from '../utils/initials';
import { LogoFill, boxStyle } from './BrandMark';
import { useStudentBrand } from '../data/branding';

// ------------------------------------------------------------
// The academy's own top bar, on every page students see: a slim 56px bar,
// quiet so the page's own orange buttons (Join, Continue) stand out.
//
//   (HN)            ◎ Feed   💬 Messages •   📖 Courses             (AR)
//
// The coach's logo on the left (Settings → Branding; their initials until
// it's saved); the academy's three places in the middle as compact pills,
// the one you're on in our orange tint; the student's picture on the
// right. Feed and Messages are the community (CommunityPage.jsx), so the
// word "Community" never has to show. Messages gets a small orange dot
// while one of their rooms has something unread, and Feed while there's a
// post they haven't seen (data/feed.js).
//
// The picture opens their menu, in Cloud Storage's look: a white panel,
// rows split by hairlines, each with a tinted tile.
//   ┌──────────────────────────────┐
//   │ (PS) Priya Sharma          › │  → My account (photo, number, email)
//   │      priya@example.com       │
//   ├──────────────────────────────┤
//   │ [⏻] Logout                   │  red
//   └──────────────────────────────┘
// Their name, else their number or email when we don't know it; under it,
// their email, else their number. Closes on Escape or a click outside.
//
// student: the signed-in student (students.js), or null for the coach's
//   preview, which has no picture
// home: where the logo and Courses go (academyHome in courses.js)
// onCourses: false on pages that aren't Courses (My account), so the tab
//   isn't filled
// on: the tab that's filled: 'feed', 'messages' or 'courses' (else from
//   onCourses). 'community' is the Feed.
// preview: the coach's preview (?preview=1), kept on Feed's and Messages'
//   links
// Its look is in AcademyCoursesPage.css (.acd__top, .acd-me, .acd-photo)
// and styles/foundations.css (the dot).
// ------------------------------------------------------------
export default function AcademyTop({ student = null, home = academyCoursesPath, onCourses = true, on = null, preview = false }) {
  const active = on === 'community' ? 'feed' : on ?? (onCourses ? 'courses' : null);
  const keep = (path) => (preview ? `${path}?preview=1` : path);
  const brand = useStudentBrand();
  const news = useMessagesNews(student);
  const feedNews = useFeedNews(student);
  const tabs = [
    { id: 'feed', label: 'Feed', href: keep(communityPath), Icon: Compass, dot: feedNews && active !== 'feed', news: 'New posts' },
    { id: 'messages', label: 'Messages', href: keep(messagesPath), Icon: MessageCircle, dot: news && active !== 'messages', news: 'New messages' },
    { id: 'courses', label: 'Courses', href: home, Icon: BookOpen },
  ];
  return (
    <header className="acd__top">
      <a className="acd__brand" href={home} aria-label={`${brand.name}, Courses`}>
        <span className="acd__logo" style={boxStyle(brand)} aria-hidden="true">
          <LogoFill brand={brand} />
        </span>
      </a>
      <nav className="acd__nav" aria-label="Academy">
        {tabs.map(({ id, label, href, Icon, dot, news: what }) => (
          <a
            key={id}
            className={`acd__tab ${active === id ? 'acd__tab--on' : ''}`}
            href={href}
            aria-current={active === id ? 'page' : undefined}
          >
            <span className="nav-icon">
              <Icon size={19} aria-hidden="true" />
              {dot && <span className="nav-dot" aria-label={what} />}
            </span>
            {label}
          </a>
        ))}
      </nav>
      <div className="acd__right">{student && <StudentMenu student={student} />}</div>
    </header>
  );
}

// Whether any of their rooms or private chats has something unread;
// follows new messages.
// student: the signed-in student, or null for the coach (who's in every room)
export function useMessagesNews(student) {
  const who = student ? { kind: 'student', id: student.id } : { kind: 'creator', id: 'creator' };
  const check = () =>
    roomsFor(student).some((r) => unreadOf(r, who) > 0) || dmsFor(student).some((d) => dmUnreadOf(d, who, student) > 0);
  const [news, setNews] = useState(check);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(() => onRoomsChange(() => setNews(check())), [student?.id]);
  return news;
}

// Their picture; until they add one, their initials on a soft tint of
// their own, the same one everywhere (utils/tint.js), or a person, when
// we don't know their name
export function StudentPhoto({ student, size = 40 }) {
  return (
    <span
      className={`acd-photo ${student.photo ? '' : tintClass(student.id ?? student.name)}`}
      style={{ width: size, height: size, fontSize: Math.round(size * 0.36) }}
      aria-hidden="true"
    >
      {student.photo ? (
        <img src={student.photo} alt="" />
      ) : student.name ? (
        initials(student.name)
      ) : (
        <User size={Math.round(size * 0.48)} strokeWidth={2} />
      )}
    </span>
  );
}

// What to call them, and the line under it
export function whoIs(student) {
  const phone = showPhone(student.phone);
  const name = student.name || phone || student.email;
  const contact = student.name ? student.email || phone : phone ? student.email : '';
  return { name, contact };
}

function StudentMenu({ student }) {
  const [open, setOpen] = useState(false);
  const wrap = useRef(null);
  const button = useRef(null);
  const { name, contact } = whoIs(student);

  useEffect(() => {
    if (!open) return undefined;
    const outside = (e) => {
      if (!wrap.current?.contains(e.target)) setOpen(false);
    };
    const esc = (e) => {
      if (e.key === 'Escape') {
        setOpen(false);
        button.current?.focus();
      }
    };
    document.addEventListener('pointerdown', outside);
    document.addEventListener('keydown', esc);
    // The menu itself takes focus; Down reaches the first item
    wrap.current?.querySelector('[role="menu"]')?.focus();
    return () => {
      document.removeEventListener('pointerdown', outside);
      document.removeEventListener('keydown', esc);
    };
  }, [open]);

  // Up and Down move between the items
  const onKey = (e) => {
    if (e.key !== 'ArrowDown' && e.key !== 'ArrowUp') return;
    e.preventDefault();
    const items = [...wrap.current.querySelectorAll('[role="menuitem"]')];
    const at = items.indexOf(document.activeElement);
    const step = e.key === 'ArrowDown' ? 1 : -1;
    const next = at === -1 ? (step === 1 ? 0 : items.length - 1) : (at + step + items.length) % items.length;
    items[next]?.focus();
  };

  return (
    <div className="acd-me" ref={wrap}>
      <button
        ref={button}
        type="button"
        className="acd-me__button"
        aria-haspopup="menu"
        aria-expanded={open}
        aria-label={`Your account: ${name}`}
        onClick={() => setOpen((o) => !o)}
      >
        <StudentPhoto student={student} size={32} />
      </button>

      {open && (
        <div className="acd-me__menu" role="menu" aria-label="Your account" tabIndex={-1} onKeyDown={onKey}>
          <a role="menuitem" className="acd-me__who" href={accountPath}>
            <StudentPhoto student={student} size={44} />
            <span className="acd-me__who-text">
              <span className="acd-me__name">{name}</span>
              {contact && <span className="acd-me__contact">{contact}</span>}
            </span>
            <ChevronRight size={18} aria-hidden="true" />
          </a>

          <button type="button" role="menuitem" className="acd-me__item acd-me__item--out" onClick={signOut}>
            <span className="acd-me__tile" aria-hidden="true">
              <LogOut size={16} />
            </span>
            Logout
          </button>
        </div>
      )}
    </div>
  );
}