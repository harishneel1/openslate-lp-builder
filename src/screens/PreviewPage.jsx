import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { ArrowRight, ArrowUpDown, CalendarX, Check, Eye, Monitor, Palette, Pencil, Smartphone, X } from 'lucide-react';
import EditPanel from '../components/EditPanel';
import ConfirmDialog from '../components/ConfirmDialog';
import ReorderDialog from '../components/ReorderDialog';
import ThemePanel from '../components/ThemePanel';
import SimpleDesign from '../components/designs/SimpleDesign';
import ThankYouDesign from '../components/designs/ThankYouDesign';
import SignupDesign from '../components/designs/SignupDesign';
import { buildPageJson } from '../data/buildPageJson';
import { getTheme, recommendedThemeId, themes } from '../data/themes';
import { funnelTypes } from '../data/funnelTypes';
import { loadSaved } from '../utils/storage';
import { funnelName } from '../utils/funnelName';
import { DASHBOARD_URL } from '../data/coachLogin';
import { productNameTaken } from '../data/uniqueNames';
import { editGroup, withHeadlineCheck, withoutDate } from '../utils/editScreens';
import { savePageEdit } from '../utils/pageEdits';
import { pageOrderOf, withPageOrder } from '../data/pageOrder';
import {
  currentRun,
  isCancelled,
  lengthLabel,
  nextOpenRun,
  ownContract,
  webinarEnd,
  webinarPrice,
  webinarWhen,
  withSeriesIds,
} from '../data/webinar';
import { addSignup, attendingOf } from '../data/webinarSignups';
import './PreviewPage.css';

// Full-screen preview of one funnel's landing page, opened in a new tab
// at ?preview=<funnelId> (see main.jsx). A new tab starts with no state,
// so everything is read from the save (localStorage).
//
// The link they share opens here too, at ?go=<seriesId> (linkId): it
// shows whichever run of the webinar is current (currentRun in
// data/webinar.js), so it keeps working when they run it again. From
// there, everything is about that one run: the landing page's button goes
// to ?preview=<that run>&page=signup, so someone who's signing up stays on
// the date they saw, even if a newer one takes over the link meanwhile.
//
// Once a published webinar is
// over, its landing and sign-up pages show "This webinar has ended"
// instead (EndedPage), so nobody signs up for a date that's gone. If the
// coach has run it again, that page points to the new date. The top bar
// keeps "See the page anyway", since the coach previews here too.
//
// A cancelled session is over too: its pages say "This session was
// cancelled" (the same EndedPage, in other words), and the link skips it
// for the next session (currentRun). Someone who had its sign-up page open
// when it was cancelled can't register: the save checks again first.
//
// While a published webinar is still to come, its link works end to end:
// the landing page's button opens the sign-up page, and registering there
// saves them to the webinar's People (data/webinarSignups.js) and shows
// the thank you page.
//
// Edit mode ("Edit page", or opened with &edit=1 from the overview's Edit):
// the landing page is where it's edited. Its bar turns orange, each part of
// the page that comes from a setup screen outlines on hover (EditSpot in
// SimpleDesign.jsx), and a click opens that screen in a panel beside the
// page (EditPanel). The page follows as they type, but nothing is saved, or
// seen by visitors, until Save (utils/pageEdits.js). "Reorder" in the bar
// opens the page as blocks, to move the speaker and the reviews
// (ReorderDialog.jsx, data/pageOrder.js). "Change theme", at the bottom right,
// opens the themes (ThemePanel.jsx, data/themes.js): the page changes as they
// click through them, and is saved with Save, like everything else.

const MODES = [
  { id: 'mobile', label: 'Mobile', icon: Smartphone },
  { id: 'desktop', label: 'Desktop', icon: Monitor },
];

// The builder's own address, since this page can also be open at a
// webinar's link (/<slug>), which would only open this page again.
const builderUrl = () => DASHBOARD_URL;

const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);

// Opened straight in edit mode (?preview=<id>&edit=1). Kept in the address
// while editing, so a refresh stays there; never added to a shared link.
const askedToEdit = () => {
  const params = new URLSearchParams(window.location.search);
  return params.has('preview') && params.get('edit') === '1';
};
function showEditInAddress(on) {
  const url = new URL(window.location.href);
  if (!url.searchParams.has('preview')) return;
  if (on) url.searchParams.set('edit', '1');
  else url.searchParams.delete('edit');
  window.history.replaceState(null, '', url);
}

// One funnel from the save → what the preview needs. null if it's missing or unreadable.
// fromLink: id is a shared link's (a series, or any run): read its current run.
function readFunnel(id, fromLink = false) {
  const { funnels: saved } = loadSaved();
  if (!Array.isArray(saved)) return null;
  const funnels = withSeriesIds(saved.filter((item) => item && typeof item === 'object'));

  const f = fromLink ? currentRun(id, funnels) : funnels.find((item) => item.id === id);
  if (!f) return null;

  const type = funnelTypes.find((t) => t.id === f.type);
  if (!type) return null;

  const answers =
    f.answers && typeof f.answers === 'object' && !Array.isArray(f.answers) ? f.answers : {};

  // Run again since: the soonest later run that's still to come (data/webinar.js)
  const next = nextOpenRun(f, funnels);
  const nextAnswers = next?.answers && typeof next.answers === 'object' ? next.answers : {};

  return {
    id: f.id,
    answers,
    themeId: typeof f.themeId === 'string' ? f.themeId : null,
    donePages: Array.isArray(f.donePages) ? f.donePages : [],
    name: funnelName({ answers }, type),
    publishedAt: Number.isFinite(f.publishedAt) ? f.publishedAt : null,
    cancelled: isCancelled(f),
    nextRun: next ? { id: next.id, answers: nextAnswers } : null,
  };
}

// Tabs opened from Funnels can close themselves. If this one can't
// (the address was typed or bookmarked), go to Funnels instead.
function closePreview() {
  window.close();
  setTimeout(() => window.location.assign(builderUrl()), 150);
}

// Shown instead of the page when there's nothing to preview
function Message({ title, text }) {
  return (
    <div className="preview">
      <div className="preview__message">
        <h1 className="preview__message-title">{title}</h1>
        <p className="preview__message-text">{text}</p>
        <a className="preview__home" href={builderUrl()}>
          Go to Webinars <ArrowRight size={18} />
        </a>
      </div>
    </div>
  );
}

// The three pages: which donePages entry each needs, and what the bar says
const PAGE_INFO = {
  landing: { done: 'landing', label: 'Preview', name: 'landing page' },
  signup: { done: 'registration', label: 'Preview: Sign-up page', name: 'sign-up page' },
  'thank-you': { done: 'thank-you', label: 'Preview: Thank you page', name: 'thank you page' },
};

// funnelId: one run (?preview=), or
// linkId: a shared link (?go=), which opens its current run's landing page
// page: 'landing' (default), 'signup' or 'thank-you'
export default function PreviewPage({ funnelId: runId = null, linkId = null, page: pageId = 'landing' }) {
  const isThankYou = pageId === 'thank-you';
  const info = PAGE_INFO[pageId] ?? PAGE_INFO.landing;
  const [funnel, setFunnel] = useState(() => (linkId !== null ? readFunnel(linkId, true) : readFunnel(runId)));
  // The run on show, from here on (sign-up, People and the thank you page all use it)
  const funnelId = funnel?.id ?? runId;
  const [mode, setMode] = useState('desktop');
  const [showAnyway, setShowAnyway] = useState(false); // the coach looking past "This webinar has ended"
  // Cancelled while this page was open (found when they tried to register)
  const [cancelledNow, setCancelledNow] = useState(false);

  // ---------- Edit mode ----------
  const [editing, setEditing] = useState(() => pageId === 'landing' && askedToEdit());
  // The open screen: { id, before: the answers it opened with, answers: as they are now }
  const [draft, setDraft] = useState(null);
  const draftRef = useRef(null); // Save right after an answer reads the newest one
  const typed = useRef(false); // some screens tidy their answers as they open: that isn't a change
  const [saveError, setSaveError] = useState(null);
  const [justSaved, setJustSaved] = useState(false);
  const [leaving, setLeaving] = useState(null); // unsaved changes: what to do if they discard them
  const setDraftNow = (next) => {
    draftRef.current = next;
    setDraft(next);
  };
  // Change theme: the theme on show while its panel is open, or null
  const [themeDraft, setThemeDraft] = useState(null);
  const themeRef = useRef(null); // { before, now }, for the tab's closing check
  const themeButton = useRef(null);
  const themeChanged = () => Boolean(themeRef.current) && themeRef.current.before !== themeRef.current.now;
  const unsaved = () =>
    themeChanged() ||
    (Boolean(draftRef.current) && typed.current && !same(draftRef.current.before, draftRef.current.answers));

  // Opening or closing the panel changes the page's width, so everything
  // moves. The part being edited is put back where it was, and in view.
  const pageRef = useRef(null);
  const keep = useRef(null); // { id, top }
  const spotOf = (id) => pageRef.current?.querySelector(`[data-edit="${id}"]`);
  const keepInPlace = (id) => {
    const el = spotOf(id);
    keep.current = el ? { id, top: el.getBoundingClientRect().top } : null;
  };
  const openId = draft?.id ?? null;
  useLayoutEffect(() => {
    const was = keep.current;
    keep.current = null;
    const el = was && spotOf(was.id);
    if (!el || el.closest('.sd__toast')) return;
    const { top, height } = el.getBoundingClientRect();
    const highest = 130; // clear of the preview bar and the page's top bar
    const lowest = Math.max(highest, window.innerHeight - height - 24);
    window.scrollBy(0, top - Math.min(Math.max(was.top, highest), lowest));
  }, [openId]);

  const openScreen = (id) => {
    keepInPlace(id);
    typed.current = false;
    setSaveError(null);
    setJustSaved(false);
    setDraftNow({ id, before: funnel.answers, answers: funnel.answers });
  };
  const closeScreen = () => {
    if (draftRef.current) keepInPlace(draftRef.current.id);
    setSaveError(null);
    setDraftNow(null);
  };
  // Asks first when there's something to lose
  const leaveScreen = (then) => (unsaved() ? setLeaving(() => then) : then());
  const pick = (id) => {
    if (id !== draftRef.current?.id)
      leaveScreen(() => {
        showTheme(null);
        openScreen(id);
      });
  };
  const answer = (id, value) => {
    const d = draftRef.current;
    if (d) setDraftNow({ ...d, answers: { ...d.answers, [id]: value } });
  };
  const saveScreen = () => {
    const d = draftRef.current;
    if (!d) return;
    if (!same(d.before, d.answers)) {
      if (!savePageEdit(funnelId, d.before, d.answers)) {
        setSaveError('We couldn’t save that. Your browser’s storage may be full. Try a smaller photo, or try again.');
        return;
      }
      setFunnel(readFunnel(funnelId));
      setJustSaved(true);
    }
    closeScreen();
  };
  // ---------- Change theme ----------
  // It and a screen are never open together (the button goes while one is).
  const currentTheme = () => getTheme(funnel.themeId).id;
  const showTheme = (id) => {
    themeRef.current = id && { before: currentTheme(), now: id };
    setThemeDraft(id);
    setSaveError(null);
  };
  const openThemes = () => {
    setJustSaved(false);
    showTheme(currentTheme());
  };
  const closeThemes = () => {
    showTheme(null);
    setTimeout(() => themeButton.current?.focus({ preventScroll: true })); // it's back once the panel has gone
  };
  const saveTheme = () => {
    if (themeChanged()) {
      if (!savePageEdit(funnelId, funnel.answers, funnel.answers, themeRef.current.now)) {
        setSaveError('We couldn’t save that. Your browser’s storage may be full. Try again.');
        return;
      }
      setFunnel(readFunnel(funnelId));
      setJustSaved(true);
    }
    closeThemes();
  };

  // ---------- Reorder: the page as blocks, in a pop-up ----------
  // A screen that's open beside the page keeps its unsaved answers.
  const [reordering, setReordering] = useState(false);
  const [orderError, setOrderError] = useState(null);
  const [moved, setMoved] = useState(null); // { id }: the block to scroll to once it's saved
  const openReorder = () => {
    setOrderError(null);
    setReordering(true);
  };
  // movedId: the block they moved last
  const saveOrder = (order, movedId) => {
    if (!same(order, pageOrderOf(funnel.answers))) {
      if (!savePageEdit(funnelId, funnel.answers, withPageOrder(funnel.answers, order))) {
        setOrderError('We couldn’t save that. Your browser’s storage may be full. Try again.');
        return;
      }
      const d = draftRef.current;
      if (d) setDraftNow({ ...d, before: withPageOrder(d.before, order), answers: withPageOrder(d.answers, order) });
      setFunnel(readFunnel(funnelId));
      setJustSaved(true);
      setMoved({ id: movedId });
    }
    setReordering(false);
  };
  useEffect(() => {
    const el = moved && spotOf(moved.id);
    if (!el) return;
    // A little of what's above it stays in view, so it's clear where it landed
    const still = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    window.scrollTo({ top: window.scrollY + el.getBoundingClientRect().top - 240, behavior: still ? 'auto' : 'smooth' });
  }, [moved]); // eslint-disable-line react-hooks/exhaustive-deps

  const startEditing = () => {
    setEditing(true);
    showEditInAddress(true);
  };
  const stopEditing = () =>
    leaveScreen(() => {
      setDraftNow(null);
      showTheme(null);
      setEditing(false);
      setJustSaved(false);
      showEditInAddress(false);
    });

  useEffect(() => {
    if (!justSaved) return undefined;
    const timer = setTimeout(() => setJustSaved(false), 3000);
    return () => clearTimeout(timer);
  }, [justSaved]);

  // Closing the tab with something unsaved: the browser asks
  useEffect(() => {
    const ask = (e) => unsaved() && e.preventDefault();
    window.addEventListener('beforeunload', ask);
    return () => window.removeEventListener('beforeunload', ask);
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  // Tab title: "Preview: <their headline>"
  useEffect(() => {
    if (!funnel) document.title = 'Preview';
    else document.title = pageId === 'landing' ? `Preview: ${funnel.name}` : `${info.label} · ${funnel.name}`;
  }, [funnel, pageId]); // eslint-disable-line react-hooks/exhaustive-deps

  if (!funnel) {
    return (
      <Message
        title="This webinar isn't here anymore"
        text="It may have been deleted. You'll find your other webinars under Webinars."
      />
    );
  }

  if (!funnel.donePages.includes(info.done)) {
    return (
      <Message
        title={`This ${info.name} isn't finished yet`}
        text="Finish it in Webinars, then you can preview it here."
      />
    );
  }

  // Its design (data/themes.js)
  const resolvedId = themeDraft ?? getTheme(funnel.themeId).id;
  // While a screen is open the page shows its unsaved answers
  const page = buildPageJson(draft?.answers ?? funnel.answers, resolvedId);
  const screens = draft
    ? withHeadlineCheck(funnel.publishedAt ? withoutDate(editGroup(draft.id)) : editGroup(draft.id), (a) =>
        productNameTaken('webinar', a.headline, { exceptId: funnelId }),
      )
    : [];

  // Published and over (or cancelled): visitors can't sign up any more
  // (the thank you page is only seen after signing up)
  const end = webinarEnd(funnel.answers);
  const cancelled = funnel.cancelled || cancelledNow;
  const over = Boolean(funnel.publishedAt) && (cancelled || (end !== null && end <= Date.now()));
  const ended = over && !isThankYou;
  // Published and still to come: people can register from here
  const open = Boolean(funnel.publishedAt) && !over;
  const pageHref = (id) => `?preview=${encodeURIComponent(funnelId)}&page=${id}`;
  const canRegister = open && funnel.donePages.includes('registration');

  // Saves them to People, then shows the thank you page. false if it couldn't save.
  // answers, amount, currency: from its contract (SignupDesign.jsx), when it has one
  const register = ({ name, email, phone, answers = [], amount: paid, currency = 'INR' }) => {
    // The coach may have cancelled it since this page opened: check the
    // latest save first, and show the cancelled page instead of saving
    if (readFunnel(funnelId)?.cancelled) {
      setCancelledNow(true);
      setShowAnyway(false);
      return true; // not a save failure: the page changes instead
    }
    const price = webinarPrice(funnel.answers);
    const amount = paid ?? (price.isFree ? 0 : Number(funnel.answers.price) || 0);
    const person = addSignup({ webinarId: funnelId, name, email, phone, amount, currency, answers });
    if (!person) return false;
    window.location.assign(pageHref('thank-you'));
    return true;
  };

  return (
    <div className={`preview preview--${mode} ${editing ? 'preview--editing' : ''} ${draft ? 'preview--panel' : ''}`}>
      <div className="preview__bar">
        <span className="preview__label">{editing ? 'Editing' : info.label}</span>
        <p className="preview__name" aria-live="polite">
          {!editing ? (
            funnel.name
          ) : justSaved ? (
            <span className="preview__saved">
              <Check size={16} strokeWidth={3} aria-hidden="true" /> Saved
            </span>
          ) : (
            'Click any part of the page to change it'
          )}
        </p>

        <div className="preview__toggle" role="group" aria-label="Preview size">
          {MODES.map(({ id, label, icon: Icon }) => (
            <button
              key={id}
              type="button"
              aria-pressed={mode === id}
              className={`preview__toggle-btn ${mode === id ? 'preview__toggle-btn--active' : ''}`}
              onClick={() => setMode(id)}
            >
              <Icon size={14} /> {label}
            </button>
          ))}
        </div>

        {ended && !editing && (
          <button type="button" className="preview__close" aria-pressed={showAnyway} onClick={() => setShowAnyway((v) => !v)}>
            <Eye size={16} /> {showAnyway ? 'Show what visitors see' : 'See the page anyway'}
          </button>
        )}

        {editing ? (
          <>
            <button type="button" className="preview__close" onClick={openReorder}>
              <ArrowUpDown size={16} /> Reorder
            </button>
            <button type="button" className="preview__edit" onClick={stopEditing}>
              <Check size={16} /> Done
            </button>
          </>
        ) : (
          <>
            {pageId === 'landing' && (
              <button type="button" className="preview__edit" onClick={startEditing}>
                <Pencil size={16} /> Edit page
              </button>
            )}
            <button type="button" className="preview__close" onClick={closePreview}>
              <X size={16} /> Close preview
            </button>
          </>
        )}
      </div>

      <main className="preview__stage">
        <div className="preview__page" ref={pageRef}>
          {ended && !showAnyway && !editing ? (
            <EndedPage name={funnel.name} answers={funnel.answers} nextRun={funnel.nextRun} cancelled={cancelled} />
          ) : isThankYou ? (
            <ThankYouDesign answers={funnel.answers} theme={getTheme(resolvedId)} />
          ) : pageId === 'signup' ? (
            <SignupDesign answers={funnel.answers} contract={ownContract(funnel)} onRegister={canRegister ? register : null} />
          ) : (
            <SimpleDesign
              page={page}
              theme={getTheme(resolvedId)}
              edit={editing ? { active: openId, onPick: pick } : null}
              signupHref={canRegister ? pageHref('signup') : null}
              // Real people who signed up, for the "Priya registered" pop-up (newest first)
              recentSignups={funnel.publishedAt ? attendingOf(funnelId).slice(0, 10) : []}
            />
          )}
        </div>
      </main>

      {draft && (
        <EditPanel
          key={draft.id}
          label={`Edit: ${screens[0]?.reviewLabel ?? 'landing page'}`}
          questions={screens}
          answers={draft.answers}
          onAnswer={answer}
          onSave={saveScreen}
          onCancel={() => leaveScreen(closeScreen)}
          onTyped={() => {
            typed.current = true;
          }}
          error={saveError}
        />
      )}

      {editing && !draft && themeDraft === null && themes.length > 1 && (
        <button ref={themeButton} type="button" className="preview__theme" onClick={openThemes}>
          <Palette size={18} aria-hidden="true" /> Change theme
        </button>
      )}

      {themeDraft !== null && (
        <ThemePanel
          answers={funnel.answers}
          themeId={themeDraft}
          bestId={recommendedThemeId(funnel.answers.category)}
          changed={themeChanged()}
          onChange={showTheme}
          onSave={saveTheme}
          onCancel={closeThemes}
          error={saveError}
        />
      )}

      {reordering && (
        <ReorderDialog page={page} error={orderError} onCancel={() => setReordering(false)} onSave={saveOrder} />
      )}

      {leaving && (
        <ConfirmDialog
          title="Discard your changes?"
          confirmLabel="Discard"
          cancelLabel="Keep editing"
          danger
          onCancel={() => setLeaving(null)}
          onConfirm={() => {
            setLeaving(null);
            leaving();
          }}
        >
          You changed {themeDraft !== null ? 'the theme' : 'this section'} but haven’t saved it.
        </ConfirmDialog>
      )}
    </div>
  );
}

// What visitors see on an ended (or cancelled) webinar's link. With a
// newer run that's still to come, it points there; otherwise it just says
// it's over. A cancelled session says so instead of "has ended".
//   This webinar has ended
//   "Fix the Vasthu mistakes…" was on Sat 31 Oct, 7:00 pm IST.
//   ┌ A new date is open ──────────────────────┐
//   │ Sat 7 Nov, 7:00 pm IST · 60 min · Free   │
//   │ [Sign up for Sat 7 Nov →]                │
//   └──────────────────────────────────────────┘
function EndedPage({ name, answers, nextRun, cancelled = false }) {
  const was = webinarWhen(answers);
  const next = nextRun ? webinarWhen(nextRun.answers) : null;
  const nextDay = next ? `${next.weekday} ${next.day} ${next.month}` : null;
  const nextDetails = nextRun
    ? [next?.line, lengthLabel(nextRun.answers), webinarPrice(nextRun.answers).label].filter(Boolean).join(' · ')
    : '';

  return (
    <div className="ended">
      <span className="ended__icon" aria-hidden="true">
        <CalendarX size={24} />
      </span>
      <h1 className="ended__title">{cancelled ? 'This session was cancelled' : 'This webinar has ended'}</h1>
      <p className="ended__text">
        {cancelled
          ? `“${name}” on ${was ? was.line : 'this date'} won’t go ahead.`
          : `“${name}” was on ${was ? was.line : 'an earlier date'}.`}
      </p>

      {nextRun ? (
        <section className="ended__next" aria-labelledby="ended-next-title">
          <h2 className="ended__next-title" id="ended-next-title">
            A new date is open
          </h2>
          <p className="ended__next-when">{nextDetails}</p>
          <a className="ended__next-btn" href={`?preview=${encodeURIComponent(nextRun.id)}`}>
            Sign up for {nextDay ?? 'the new date'} <ArrowRight size={16} aria-hidden="true" />
          </a>
        </section>
      ) : (
        <p className="ended__text">There’s no new date yet.</p>
      )}
    </div>
  );
}