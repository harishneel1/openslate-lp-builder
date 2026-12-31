import { Fragment, useEffect, useState } from 'react';
import {
  ChevronDown, ChevronRight, ArrowLeft, Check, AlertTriangle,
  LayoutGrid, Sparkles, BarChart3, Briefcase, ShoppingCart,
  ArrowLeftRight, User, TrendingUp, SlidersHorizontal, MonitorPlay,
  CalendarCheck, Users, Store, Video, Repeat, Cloud, BookOpen, TicketPercent, Contact,
  Compass, MessageCircle
} from 'lucide-react';
import { SETUP_CHANGED_EVENT, savedHandle } from '../data/myPage';
import { loadBookings, onBookingsChange } from '../data/bookingsStore';
import { buildBookingsJson, shortDay } from '../data/buildBookingsJson';
import { isCancelled, webinarEnd, webinarStart } from '../data/webinar';
import { isPublished } from '../utils/publish';
import { allClassesBetween, onBatchesChange } from '../data/batches';
import { loadSaved } from '../utils/storage';
import { formatTime, zoned } from '../utils/slots';
import AccountMenu from './AccountMenu';
import BrandMark from './BrandMark';
import { useBranding, useFavicon } from '../data/branding';
import KycBanner from './KycBanner';
import PaymentDue, { useMinute } from './PaymentDue';
import { paymentDue } from '../data/paymentDue';
import { usePlan } from '../data/plan';
import StorageBanner from './StorageBanner';
import StudentBanner from './StudentBanner';
import { useMember } from '../data/team';
import UpdatesBell from './UpdatesBell';
import { useMessagesNews } from './AcademyTop';
import { useFeedNews } from '../data/feed';
import { openPending } from '../screens/PendingPosts';
import InlineTitle from './InlineTitle';
import '../styles/foundations.css';
import './AppLayout.css';

// Two groups, split by a hairline: what the coach sells (their offerings,
// and the storefront that sells them), then who bought and the money.
// Cloud Storage sits at the foot, with their name (the way into Settings). Bookings has no item
// here: the "Your calendar" card at the top is the way in.
const sidebarItems = [
  // Where 1:1 calls are made and managed. My offerings only shows them.
  // Users, not Video: Video is Workshops in the top nav.
  { id: 'calls', label: '1:1 calls', icon: Users, group: 1 },
  // Webinars, each with its pages (landing, sign-up, thank you). The id is
  // still 'page-builder' so saves made when this was Funnels open here.
  // MonitorPlay, not Video: Video is Workshops in the top nav.
  { id: 'page-builder', label: 'Webinars', icon: MonitorPlay, group: 1 },
  // Batches: classes that meet every week, joined by paying monthly
  // (LiveClassesPage.jsx). Repeat, for classes that come round every week.
  // hidden: left out of the sidebar for now. Everything else about live
  // classes still works; remove `hidden` to bring the item back.
  { id: 'live-classes', label: 'Live classes', icon: Repeat, hidden: false, group: 1 },
  { id: 'courses', label: 'Courses', icon: BookOpen, group: 1 },
  // Their storefront (the offerings page). The id is still 'my-page'.
  { id: 'my-page', label: 'Storefront', icon: Store, group: 1 },
  // Everyone who has bought or joined any contract, free or paid (CustomersPage.jsx)
  { id: 'customers', label: 'Customers', icon: Contact, group: 2 },
  { id: 'services', label: 'Contracts', icon: Briefcase, group: 2 },
  // Codes people type at checkout for a percentage off a paid contract
  // (CouponsPage.jsx), so they sit right under Contracts
  { id: 'coupons', label: 'Coupons', icon: TicketPercent, group: 2 },
  // The coach's money with us: what they can withdraw and the account
  // statement (SalesPage.jsx). ArrowLeftRight, for money in and out.
  { id: 'sales', label: 'Sales', icon: ArrowLeftRight, group: 2 },
];

// Published webinars that aren't over yet, soonest first: { start, end }
// (ms). Drafts aren't on the calendar until they're published; cancelled
// sessions are off it.
function webinarsAhead(now) {
  const { funnels } = loadSaved();
  return (Array.isArray(funnels) ? funnels : [])
    .filter((f) => f?.type === 'webinar' && isPublished(f) && !isCancelled(f))
    .map((f) => ({ start: webinarStart(f.answers ?? {}), end: webinarEnd(f.answers ?? {}) }))
    .filter((w) => w.start !== null && w.end > now)
    .sort((a, b) => a.start - b.start);
}

const plural = (n, word) => `${n} ${word}${n === 1 ? '' : 's'}`;

// Today, for the "Your calendar" card: what's left today, one short line
// each for calls, webinars and live classes (each fits the narrow card on
// its own), then what's next. Follows new bookings (even from another tab) and the clock,
// so it moves on as things end.
//   "2 calls left today" / "1 webinar left today" / "Next: webinar at 7:00 pm"
//   "Nothing left today" / "Next: tomorrow, 10:00 am"
//   "Nothing coming up"
function todayOf(now = Date.now()) {
  const page = buildBookingsJson({ bookings: loadBookings(), now });
  const { zone, today, next: call, upcomingToday: callsLeft } = page;

  const webinars = webinarsAhead(now);
  const webinarsLeft = webinars.filter((w) => zoned(w.start, zone).date === today).length;

  // Live classes: every batch's classes from now to the end of tomorrow
  // (enough to say what's next when today's are over)
  const classes = allClassesBetween(now, now + 2 * 86_400_000).filter((c) => c.end > now);
  const classesLeft = classes.filter((c) => zoned(c.start, zone).date === today).length;

  // The next thing of either kind: { kind, start, live }
  const nextCall = call ? { kind: 'call', start: Date.parse(call.start), live: call.state === 'live' } : null;
  const nextWebinar = webinars[0] ? { kind: 'webinar', start: webinars[0].start, live: webinars[0].start <= now } : null;
  const nextClass = classes[0] ? { kind: 'class', start: classes[0].start, live: classes[0].start <= now } : null;
  const next = [nextCall, nextWebinar, nextClass].filter(Boolean).sort((a, b) => a.start - b.start)[0] ?? null;

  const lines = [];
  if (callsLeft > 0) lines.push(`${plural(callsLeft, 'call')} left today`);
  if (webinarsLeft > 0) lines.push(`${plural(webinarsLeft, 'webinar')} left today`);
  if (classesLeft > 0) lines.push(`${classesLeft} ${classesLeft === 1 ? 'class' : 'classes'} left today`);

  let nextLine = null;
  if (next?.live) {
    nextLine = next.kind === 'call' ? 'A call is on now' : next.kind === 'class' ? 'A class is on now' : 'Your webinar is on now';
  } else if (next) {
    const time = formatTime(next.start, zone);
    const date = zoned(next.start, zone).date;
    if (date === today) {
      // Say which kind only when today has more than one kind
      const kinds = [callsLeft, webinarsLeft, classesLeft].filter((n) => n > 0).length;
      nextLine = kinds > 1 ? `Next: ${next.kind} at ${time}` : `Next at ${time}`;
    } else {
      nextLine = `Next: ${shortDay(date, today).toLowerCase()}, ${time}`;
    }
  }

  if (lines.length === 0) lines.push(next ? 'Nothing left today' : 'Nothing coming up');
  return { busy: callsLeft + webinarsLeft + classesLeft > 0, lines, nextLine };
}

function useToday() {
  const [summary, setSummary] = useState(todayOf);
  useEffect(() => {
    const update = () => setSummary(todayOf());
    const stop = onBookingsChange(update);
    const stopBatches = onBatchesChange(update); // a batch made or moved changes today's classes
    const timer = setInterval(update, 60_000);
    return () => {
      stop();
      stopBatches();
      clearInterval(timer);
    };
  }, []);
  return summary;
}

// Whether their storefront has a link yet; follows setup as it saves one
function useHasStorefront() {
  const [has, setHas] = useState(() => Boolean(savedHandle()));
  useEffect(() => {
    const update = () => setHas(Boolean(savedHandle()));
    window.addEventListener(SETUP_CHANGED_EVENT, update);
    return () => window.removeEventListener(SETUP_CHANGED_EVENT, update);
  }, []);
  return has;
}

// Cloud Storage and who's signed in, at the foot of the sidebar. Their
// name is the way into Settings (AccountMenu.jsx), so it isn't twice.
function SidebarFoot({ activeNav, onNavigate }) {
  return (
    <div className="sidebar__foot">
      {/* Everything they keep with us, and how much of their plan's space
          it uses (CloudStoragePage.jsx). */}
      <button
        type="button"
        onClick={() => onNavigate('cloud-storage')}
        className={`sidebar__item ${activeNav === 'cloud-storage' ? 'sidebar__item--active' : ''}`}
        title="Cloud Storage"
      >
        <span className="sidebar__icon-wrap">
          <Cloud size={20} className="sidebar__icon" />
        </span>
        <span className="sidebar__label">Cloud Storage</span>
      </button>
      <AccountMenu activeNav={activeNav} onNavigate={onNavigate} />
    </div>
  );
}

// Focus mode: while a webinar or a 1:1 call is open, the app's top nav and
// sidebar step back and one slim bar takes their place: exit on the left,
// its name in the middle, save status on the right.
// focus: null for the normal shell, or { title, onExit, saveFailed, exitLabel,
//   minimal, when, icon, status, onRename, titleMax, renameHint, renameTaken, actions }
// exitLabel: where the exit goes ('All webinars', or 'Webinar details'
// while editing a published webinar's pages)
// minimal: on a page that already shows the title big and edits nothing
// (the webinar details page): no title here and no "Saved", only the way
// back. "Not saved" still shows if saving ever fails.
// when: the webinar's date ("Sat 24 Oct, 2:00 pm IST"), or a call's details
// ("Video call · 30 min"). Given, the middle shows it (icon, title, when)
// even when minimal: the email editors use it, so it's clear whose email is open.
// icon: the one beside the title with `when` (a webinar's Video; a call's Users)
// status: false for no "Saved" on the right: on screens that save with their
//   own button (a 1:1 call's editor), or that show their own save status
//   (a course's page, in its steps row). "Not saved" still shows if
//   saveFailed is passed as true.
// onRename(title): the title can be renamed right here (only a course's
//   page passes it): it becomes a box with an always-visible pencil
//   (InlineTitle, variant 'bar'). Other pages don't pass it, so their bar
//   is unchanged.
// titleMax: the longest the title can be (with onRename); how many
//   characters are left shows while editing, from 20 left
// renameHint: one line under the box while it's being renamed (a
//   published course: "Students and your landing page will show the new
//   name straight away.")
// renameTaken(title): true when that new title is already taken (another
//   course's name: data/uniqueNames.js), so it can't be saved
// actions: buttons for the right of the bar, in the save status's place
//   (a published course's Copy link, View landing page and ● Published ▾:
//   CoursePage.jsx). "Not saved" still shows before them if saving fails.
function FocusBar({
  title,
  onExit,
  saveFailed,
  exitLabel = 'All webinars',
  minimal = false,
  when = null,
  icon: Icon = Video,
  status = true,
  onRename = null,
  titleMax = 100,
  renameHint = null,
  renameTaken = null,
  actions = null,
}) {
  return (
    <header className="focusbar">
      <button type="button" className="focusbar__exit" onClick={onExit}>
        <ArrowLeft size={16} /> {exitLabel}
      </button>

      {when ? (
        <p className="focusbar__context">
          <Icon size={15} aria-hidden="true" className="focusbar__context-icon" />
          <span className="focusbar__title" title={title}>
            {title}
          </span>
          <span className="focusbar__when">{when}</span>
        </p>
      ) : minimal ? (
        <span />
      ) : onRename ? (
        <InlineTitle
          id="focusbar-title"
          label="Name"
          variant="bar"
          value={title}
          maxLength={titleMax}
          onSave={onRename}
          hint={renameHint}
          isTaken={renameTaken}
          countNear={20}
        />
      ) : (
        <p className="focusbar__title" title={title}>
          {title}
        </p>
      )}

      {actions ? (
        <div className="focusbar__end">
          {saveFailed && (
            <p className="focusbar__status focusbar__status--error">
              <AlertTriangle size={15} /> Not saved
            </p>
          )}
          {actions}
        </div>
      ) : saveFailed ? (
        <p className="focusbar__status focusbar__status--error">
          <AlertTriangle size={15} /> Not saved
        </p>
      ) : minimal || !status ? (
        <span />
      ) : (
        <p className="focusbar__status">
          <Check size={15} strokeWidth={2.5} /> Saved
        </p>
      )}
    </header>
  );
}

// "Your calendar": pinned above the nav, because what's on today is what a
// coach opens the app for. Collapsed it's a calendar icon, with a dot when
// something is left today; expanded it says what's left today (calls and
// webinars) and what's next, with a small arrow by its name to show it
// opens. The whole card opens the calendar (Bookings).
// It's the same height open or closed: its words are laid out (just
// hidden) while the rail is collapsed, and nothing is added when it opens,
// so the nav below never moves under the pointer.
function CalendarCard({ active, onOpen }) {
  const { busy, lines, nextLine } = useToday();
  return (
    <div className={`mypage bkcard ${active ? 'mypage--active' : ''}`}>
      <button
        type="button"
        className="mypage__main"
        onClick={onOpen}
        title="Your calendar"
        aria-label={`Your calendar: ${[...lines, nextLine].filter(Boolean).join('. ')}. Open`}
      >
        <span className="mypage__avatar bkcard__icon">
          <CalendarCheck size={17} aria-hidden="true" />
          {busy && <span className="bkcard__dot" aria-hidden="true" />}
        </span>
        <span className="mypage__text bkcard__text">
          <span className="mypage__label bkcard__label">
            Your calendar <ChevronRight size={15} aria-hidden="true" className="bkcard__arrow" />
          </span>
          {lines.map((line) => (
            <span key={line} className="mypage__link">
              {line}
            </span>
          ))}
          {nextLine && <span className="mypage__link bkcard__next">{nextLine}</span>}
        </span>
      </button>

    </div>
  );
}

// Once the coach has saved their branding, the browser tab shows it:
// their favicon (or logo) and business name. Put back when they leave.
function useBrandTab(brand) {
  useFavicon(brand.saved ? brand.favicon || brand.logo : null);
  const name = brand.saved ? brand.name : null;
  useEffect(() => {
    if (!name) return undefined;
    const before = document.title;
    document.title = name;
    return () => {
      document.title = before;
    };
  }, [name]);
}

// onOpenBooking(id): an update in the bell was clicked; open that call on Bookings
// onOpenWebinar(id): a sign-up line in the bell was clicked; open that
//   webinar session with its people showing
// webinars: every webinar session, for the bell's sign-up lines
// onOpenBatch(id, { tab }): a "joined" line in the bell was clicked; open that batch
// onOpenPayments(): the KYC banner's Complete KYC; open Settings → Payment details
// hideKycBanner: true on Payment details, where they're already doing it
export default function AppLayout({ activeNav, onNavigate, onOpenBooking, onOpenWebinar, onOpenBatch, onOpenPayments, hideKycBanner = false, webinars = [], focus = null, children }) {
  const hasStorefront = useHasStorefront();
  const brand = useBranding();
  const member = useMember();
  const due = paymentDue(usePlan(), useMinute()); // their monthly payment didn't go through
  const news = useMessagesNews(null);
  const feedNews = useFeedNews(null);
  useBrandTab(brand);

  // One tree for both modes: the top bar and sidebar change, but the page
  // (<main>) stays in the same place. Switching into focus mode then keeps
  // the page as it is: a screen with state of its own (1:1 calls, which
  // turns focus mode on for a call) isn't rebuilt from scratch.
  return (
    <div className="app">
      {focus ? (
        <FocusBar {...focus} />
      ) : (
        <header className="topnav">
          {/* OpenSlate's logo until the coach saves their branding
              (Settings → Branding), then theirs: their logo, or initials */}
          <BrandMark brand={brand} />

          {/* The academy's Feed and Messages, in the middle, as students
              see them, with the coach's own controls (CommunityPage.jsx).
              Messages gets a small orange dot while a room has something
              unread, and Feed while there's a post they haven't seen. */}
          <nav className="topnav__tabs" aria-label="Academy">
            {[
              { id: 'community', label: 'Feed', Icon: Compass, dot: feedNews && activeNav !== 'community', what: 'New posts' },
              { id: 'messages', label: 'Messages', Icon: MessageCircle, dot: news && activeNav !== 'messages', what: 'New messages' },
            ].map(({ id, label, Icon, dot, what }) => (
              <button
                key={id}
                type="button"
                className={`topnav__tab ${activeNav === id ? 'topnav__tab--on' : ''}`}
                aria-current={activeNav === id ? 'page' : undefined}
                onClick={() => onNavigate(id)}
              >
                <span className="nav-icon">
                  <Icon size={19} aria-hidden="true" />
                  {dot && <span className="nav-dot" aria-label={what} />}
                </span>
                {label}
              </button>
            ))}
          </nav>

          {/* Updates. Their account (and through it, Settings) is at the foot of the sidebar. */}
          <div className="topnav__actions">
            <UpdatesBell
              webinars={webinars}
              onOpenBooking={onOpenBooking}
              onOpenWebinar={onOpenWebinar}
              onOpenBatch={onOpenBatch}
              onOpenFeed={() => onNavigate('community')}
              onOpenPending={() => {
                openPending(); // the Feed opens on its posts waiting for approval
                onNavigate('community');
              }}
            />
          </div>
        </header>
      )}

      {/* A missed monthly payment: on every page, focus mode too, and in
          place of the banners below. key: the pop-up shows again once it closes. */}
      {!member && due && <PaymentDue key={due.state} due={due} />}

      {/* Until KYC is verified: across the app, under the top bar. Not in focus mode. */}
      {!focus && !member && !due && <KycBanner onOpen={onOpenPayments} hidden={hideKycBanner} />}

      {/* Storage almost full or full. When it isn't: on Basic with 160
          students or more, a suggestion to move to Pro. One at a time. */}
      {!focus && !member && !due && (
        <StorageBanner
          webinars={webinars}
          onOpenStorage={activeNav === 'cloud-storage' ? null : () => onNavigate('cloud-storage')}
        >
          <StudentBanner />
        </StorageBanner>
      )}

      <div className="app__body">
        {!focus && (
          <div className="sidebar-rail">
            <aside className="sidebar">
              <CalendarCard active={activeNav === 'bookings'} onOpen={() => onNavigate('bookings')} />

              <nav className="sidebar__nav">
                {sidebarItems.filter((item) => !item.hidden).map(({ id, label, icon: Icon, badge, hasMenu, group }, i, shown) => {
                  // Storefront, before it has a link: a small "Set up" tag
                  const tag = id === 'my-page' && !hasStorefront ? 'Set up' : badge;
                  const newGroup = i > 0 && shown[i - 1].group !== group;
                  return (
                    <Fragment key={id}>
                      {newGroup && <span className="sidebar__divider" aria-hidden="true" />}
                      <button
                        type="button"
                        onClick={() => onNavigate(id)}
                        className={`sidebar__item ${activeNav === id ? 'sidebar__item--active' : ''}`}
                      >
                        <span className="sidebar__icon-wrap">
                          <Icon size={20} className="sidebar__icon" />
                        </span>
                        <span className="sidebar__label">{label}</span>
                        {tag && <span className="sidebar__badge">{tag}</span>}
                        {hasMenu && <ChevronDown size={16} className="sidebar__chevron" />}
                      </button>
                    </Fragment>
                  );
                })}
              </nav>

              <SidebarFoot activeNav={activeNav} onNavigate={onNavigate} />
            </aside>
          </div>
        )}

        {/* Feed and Messages fill the page edge to edge, with their own scrolling parts */}
        <main className={`app__main ${(activeNav === 'community' || activeNav === 'messages') && !focus ? 'app__main--fill' : ''}`}>
          {children}
        </main>
      </div>
    </div>
  );
}