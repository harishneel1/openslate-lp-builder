import { useEffect, useRef, useState } from 'react';
import { AlertTriangle } from 'lucide-react';
import AppLayout from './components/AppLayout';
import WebinarsPage from './screens/WebinarsPage';
import FunnelOverview from './screens/FunnelOverview';
import WebinarDetails from './screens/WebinarDetails';
import { attendingOf, deleteSignupsOf, peopleOf, refundAll } from './data/webinarSignups';
import { deleteRecordingsOf, seedDemoRecordings } from './data/recordings';
import { seedDemoCallRecording } from './data/callRecordings';
import QuestionFlow from './screens/QuestionFlow';
import Checkpoint from './screens/Checkpoint';
import SectionProgress from './components/SectionProgress';
import { funnelTypes } from './data/funnelTypes';
import { aboutQuestions, landingQuestions } from './data/webinarQuestions';
import Transition from './screens/Transition';
import DesignStep from './screens/DesignStep';
import BuildingStep from './screens/BuildingStep';
import LandingEditor from './screens/LandingEditor';
import SignupStep from './screens/SignupStep';
import { deleteService, getService, saveWebinarContract } from './data/mockServices';
import { thankYouQuestions, firstMissing } from './data/thankYouQuestions';
import { canCancel, contractKey, currentRun, laterRuns, linkAfterCancel, ownContract, seriesIdOf, upcomingSiblings, withSharedChanges, webinarContractFields, webinarPrice, webinarStatus, webinarWhen, withSeriesIds } from './data/webinar';
import RunAgainDialog from './components/RunAgainDialog';
import ReminderEditor from './screens/ReminderEditor';
import CancelSession from './screens/CancelSession';
import RescheduleSession from './screens/RescheduleSession';
import { canReschedule, moveProblem, moveWarnings, movesOf } from './data/reschedule';
import { withEmail, withOn } from './data/reminders';
import { loadSaved, saveProgress, createFunnel } from './utils/storage';
import { editGroup } from './utils/answerSummary';
import ExamplePreview from './components/ExamplePreview';
import MyPageSetup from './screens/MyPageSetup';
import BookingsPage from './screens/BookingsPage';
import ContractsPage from './screens/ContractsPage';
import CoursesPage from './screens/CoursesPage';
import CouponsPage from './screens/CouponsPage';
import CustomersPage from './screens/CustomersPage';
import CallsPage from './screens/CallsPage';
import LiveClassesPage from './screens/LiveClassesPage';
import CloudStoragePage from './screens/CloudStoragePage';
import CommunityPage from './screens/CommunityPage';
import { seedDemoFiles } from './data/cloudStorage';
import SalesPage from './screens/SalesPage';
import SettingsPage from './screens/SettingsPage';
import { OPEN_SETTINGS_EVENT } from './data/whatsappConnection';
import { useMember } from './data/team';
import { seedDemoEarnings } from './data/earnings';
import './App.css';
import { funnelName } from './utils/funnelName';
import { recommendedThemeId } from './data/themes';
import { makeSlug } from './utils/publish';
import { sampleWebinarAnswers } from './data/exampleWebinar';
import { accountHandle } from './data/myPage';
import { getMockProfile } from './data/mockProfile';
import { EDIT_REQUEST_KEY, editRequestId, takeEditParam } from './utils/editRequest';
import { numbered, productNameTaken } from './data/uniqueNames';

// ('design' is only kept so old saves on the removed creation-time picker restore cleanly)
const STEPS = ['details', 'reminder-edit', 'cancel-session', 'reschedule-session', 'overview', 'review', 'review-edit', 'about', 'checkpoint', 'edit', 'transition', 'landing', 'design', 'building', 'review-design', 'registration', 'thank-you', 'thank-you-building'];

// Stable empty values, so screens that memoise on answers don't recompute for nothing
const NO_ANSWERS = {};
const NO_PAGES = [];
const NO_POSITIONS = {};

const isObject = (v) => v && typeof v === 'object' && !Array.isArray(v);

// Nothing entered and nothing finished: not worth keeping
const isEmptyFunnel = (f) => Object.keys(f.answers).length === 0 && f.donePages.length === 0;

// One saved funnel → safe values. Returns null if it can't be used.
function restoreFunnel(f) {
  if (!isObject(f) || typeof f.id !== 'string') return null;
  if (!funnelTypes.some((t) => t.id === f.type)) return null;

  let step = STEPS.includes(f.step) ? f.step : 'overview';
  if (step === 'details' && !Number.isFinite(f.publishedAt)) step = 'overview'; // only published ones have a details page
  if (step === 'reminder-edit') step = 'details'; // an email being edited → back to the webinar (unsaved changes are gone)
  if (step === 'cancel-session') step = 'details'; // halfway through cancelling → back to the webinar, not cancelled
  if (step === 'reschedule-session') step = 'details'; // halfway through moving it → back to the webinar, not moved
  if (step === 'edit') step = 'checkpoint'; // editing one answer → back to the checkpoint
  if (step === 'review-edit') step = 'review'; // editing one screen → back to "Edit your landing page"
  if (step === 'review-design') step = 'review'; // changing the style from there → back to it
  // The style picker no longer runs during creation: send them back to the
  // last landing screen, where Finish builds the page with the best-match style
  const fromOldPicker = step === 'design';
  if (fromOldPicker) step = 'landing';

  return {
    id: f.id,
    type: f.type,
    createdAt: Number(f.createdAt) || Date.now(),
    updatedAt: Number(f.updatedAt) || Date.now(),
    step,
    answers: isObject(f.answers) ? f.answers : {},
    themeId: typeof f.themeId === 'string' ? f.themeId : null,
    serviceId: typeof f.serviceId === 'string' ? f.serviceId : null, // registration page
    donePages: Array.isArray(f.donePages) ? f.donePages : [],
    resumeAtEnd: f.resumeAtEnd === true,
    landingAtEnd: fromOldPicker || f.landingAtEnd === true,
    // Screen they're on in each flow: { about: { at, furthest }, landing: { at, furthest } }
    positions: isObject(f.positions) ? f.positions : {},
    // Saves from before publishing existed have neither: not live yet
    publishedAt: Number.isFinite(f.publishedAt) ? f.publishedAt : null,
    slug: typeof f.slug === 'string' && f.slug ? f.slug : null,
    // The series it belongs to: every run of one webinar shares it and its
    // link (data/webinar.js). Older saves get it in restore().
    seriesId: typeof f.seriesId === 'string' && f.seriesId ? f.seriesId : null,
    // The webinar this one was run again from: history only. Older
    // saves' `sessions` (runs kept inside one webinar) are dropped.
    copiedFrom: typeof f.copiedFrom === 'string' ? f.copiedFrom : null,
    // Been to its webinar page: its pages screen is then just for editing
    // the pages (no link card, no Join, no "Go to your webinar")
    seenDetails: f.seenDetails === true,
    // Reminder emails: on/off and the coach's own text (data/reminders.js)
    reminders: isObject(f.reminders) ? f.reminders : {},
    // Cancelled: when, who was emailed, what was refunded (data/webinar.js)
    cancelled: isObject(f.cancelled) && Number.isFinite(f.cancelled.at) ? f.cancelled : null,
    // Its latest move to a new date: when, and from where (data/reschedule.js)
    rescheduled: isObject(f.rescheduled) && Number.isFinite(f.rescheduled.at) ? f.rescheduled : null,
    // Every move, oldest first, for its Activity tab
    moves: Array.isArray(f.moves) ? f.moves.filter((m) => isObject(m) && Number.isFinite(m.at)) : [],
  };
}

// The whole save → safe starting values
function restore(saved) {
  // Saves from before series existed: each run joins the series of the
  // first run up its copiedFrom chain
  const withSeries = withSeriesIds(
    (Array.isArray(saved.funnels) ? saved.funnels : [])
      .map(restoreFunnel)
      .filter(Boolean),
  );
  // Runs copied before series existed got their own slug ('…-2'): every run
  // takes its series' first slug, so they all show the one shared address
  const firstSlug = new Map();
  [...withSeries]
    .sort((x, y) => x.createdAt - y.createdAt)
    .forEach((f) => f.slug && !firstSlug.has(f.seriesId) && firstSlug.set(f.seriesId, f.slug));
  const funnels = withSeries.map((f) => (firstSlug.has(f.seriesId) ? { ...f, slug: firstSlug.get(f.seriesId) } : f));
  const openId = funnels.some((f) => f.id === saved.openId) ? saved.openId : null;

  return {
    activeNav: typeof saved.activeNav === 'string' ? saved.activeNav : 'get-started',
    previewMode: saved.previewMode === 'desktop' ? 'desktop' : 'mobile',
    openId,
    // Drop empty funnels left behind, except the one that's open
    funnels: funnels.filter((f) => f.id === openId || !isEmptyFunnel(f)),
  };
}

// Addresses a webinar's slug can't take: the creators' own pages
// (localhost:5173/<handle>), which main.jsx checks first
const takenByPages = () => [accountHandle(), getMockProfile().creator.handle];

function App() {
  // Read the save once, on first load
  const [initial] = useState(() => restore(loadSaved()));

  const [activeNav, setActiveNav] = useState(initial.activeNav);
  // A team member signed in (data/team.js): Settings is the owner's alone,
  // so nothing opens it for them, and they're moved off it if it's open
  const member = useMember();
  useEffect(() => {
    if (member && activeNav === 'settings') setActiveNav('calls');
  }, [member, activeNav]);
  const [previewMode, setPreviewMode] = useState(initial.previewMode); // live preview: 'desktop' | 'mobile' (same for every funnel)
  const [funnels, setFunnels] = useState(initial.funnels); // every funnel they've started, newest first
  const [openId, setOpenId] = useState(initial.openId);    // the funnel being worked on; null = on the picker
  // The email editor's "any unsaved changes?" check, for the top bar's ← Reminders
  const leaveGuard = useRef(null);
  const [editingId, setEditingId] = useState(null);         // which screen is being edited, about or landing (not saved)
  const [saveFailed, setSaveFailed] = useState(false);      // shows the "couldn't save" notice

  // ---------- The open funnel ----------
  const current = funnels.find((f) => f.id === openId) ?? null;
  const funnel = current ? funnelTypes.find((t) => t.id === current.type) : null;

  const step = current?.step ?? 'overview'; // 'overview' | 'review' | 'review-edit' | 'about' | 'checkpoint' | 'edit' | 'transition' | 'landing' | 'building' | 'review-design' | 'registration' | 'thank-you' | 'thank-you-building'
  const answers = current?.answers ?? NO_ANSWERS;
  const themeId = current?.themeId ?? null;       // design they picked; null = the one recommended for their topic
  const donePages = current?.donePages ?? NO_PAGES; // pages they've finished, e.g. ['landing']
  const resumeAtEnd = current?.resumeAtEnd ?? false;   // Back from checkpoint → last about screen
  const landingAtEnd = current?.landingAtEnd ?? false; // reopen the landing flow on its last screen
  const positions = current?.positions ?? NO_POSITIONS; // saved screen in each flow
  const serviceId = current?.serviceId ?? null;         // service used as the registration page
  const publishedAt = current?.publishedAt ?? null;     // when it went live; null = not yet

  // ---------- Unique headlines (data/uniqueNames.js) ----------
  // A webinar's headline is its name: no two webinars may share one (every
  // session of one webinar shares its own). The headline screen says so in
  // red (HeadlinePicker) and keeps Next disabled.
  const headlineTaken = (a) =>
    Boolean(openId) && productNameTaken('webinar', a.headline, { exceptId: openId, funnels });
  const withHeadlineCheck = (questions) =>
    questions.map((q) =>
      q.id === 'headline'
        ? {
            ...q,
            nameTaken: headlineTaken,
            isComplete: (a) =>
              (q.fields ?? []).every((f) => !f.required || String(a[f.id] ?? f.default ?? '').trim() !== '') &&
              !headlineTaken(a),
            nextHint: (a) =>
              headlineTaken(a)
                ? 'Pick a headline you haven’t used for another webinar to continue'
                : typeof q.nextHint === 'function'
                  ? q.nextHint(a)
                  : q.nextHint,
          }
        : q,
    );

  // Change the open funnel. Pass an object, or a function of the funnel
  // (use the function form when the change depends on what's already there).
  // touch: false → doesn't count as an edit ("Edited 5 min ago" stays the same).
  // A change to the pages, price or emails of a published session also
  // goes to the webinar's other sessions still to come (withSharedChanges,
  // data/webinar.js), so the coach edits once. Its date stays its own.
  const updateOpen = (change, { touch = true } = {}) => updateRun(openId, change, { touch });

  // The same, for any session by id (the Emails tab works on the next session)
  const updateRun = (id, change, { touch = true } = {}) => {
    setFunnels((prev) => {
      const before = prev.find((f) => f.id === id);
      if (!before) return prev;
      const after = {
        ...before,
        ...(typeof change === 'function' ? change(before) : change),
        ...(touch ? { updatedAt: Date.now() } : {}),
      };
      return withSharedChanges(prev, before, after);
    });
  };

  const setStep = (next) => updateOpen({ step: next });

  const handleAnswer = (id, value) => {
    updateOpen((f) => ({ answers: { ...f.answers, [id]: value } }));
  };

  // Remembers which screen they're on in a flow ('about' or 'landing').
  // Moving between screens isn't an edit, so it doesn't touch updatedAt.
  const savePosition = (flow) => (pos) => {
    const prev = positions[flow];
    if (prev && prev.at === pos.at && prev.furthest === pos.furthest) return;
    updateOpen((f) => ({ positions: { ...(f.positions ?? {}), [flow]: pos } }), { touch: false });
  };

  // "Start" on a funnel card: always a new, empty funnel
  const startFunnel = (type) => {
    const created = createFunnel(type);
    setFunnels((prev) => [created, ...prev]);
    setOpenId(created.id);
  };

  // Back to the picker. A funnel they opened but never filled in isn't kept.
  const closeFunnel = () => {
    setFunnels((prev) => prev.filter((f) => f.id !== openId || !isEmptyFunnel(f)));
    setOpenId(null);
  };


  // From the Contracts page (a contract a webinar is using): open that
  // funnel on its overview, where its contract can be changed
  const openFunnelFrom = (id) => {
    if (!funnels.some((f) => f.id === id)) return;
    setFunnels((prev) => prev.map((f) => (f.id === id ? { ...f, step: 'overview' } : f)));
    setActiveNav('page-builder');
    setOpenId(id);
  };

  // "Edit page" in a landing page's preview tab: open that webinar's
  // landing page editor here (see utils/editRequest.js)
  const openLandingEditor = (id) => {
    setFunnels((prev) => {
      if (!prev.some((f) => f.id === id)) return prev;
      return prev.map((f) => (f.id === id ? { ...f, step: 'review', returnTo: undefined } : f));
    });
    setActiveNav('page-builder');
    setOpenId((open) => (funnels.some((f) => f.id === id) ? id : open));
  };
  const openEditorRef = useRef(openLandingEditor);
  openEditorRef.current = openLandingEditor;
  useEffect(() => {
    // Opened at ?edit=<id> (the preview tab couldn't close itself)
    const fromAddress = takeEditParam();
    if (fromAddress) openEditorRef.current(fromAddress);
    // Asked from a preview tab while this one is open
    const onStorage = (e) => {
      if (e.key !== EDIT_REQUEST_KEY || !e.newValue) return;
      const id = editRequestId(e.newValue);
      if (id) openEditorRef.current(id);
    };
    window.addEventListener('storage', onStorage);
    return () => window.removeEventListener('storage', onStorage);
  }, []);

  // Delete from the Webinars list (so never the open one). Its sign-up
  // page was made for it alone, so that contract goes too; one picked by
  // hand on an older webinar stays in Contracts.
  const deleteFunnel = (id) => {
    const gone = funnels.find((f) => f.id === id);
    const own = gone ? ownContract(gone) : null;
    if (own) deleteService(own.id);
    deleteSignupsOf(id); // its people go with it
    deleteRecordingsOf(id); // and its recording
    setFunnels((prev) => prev.filter((f) => f.id !== id));
  };

  // ---------- Cancelling a session ----------
  // One session only (a webinar is never cancelled whole), and only before
  // it starts (canCancel). Its people stay, as a record. What happens:
  //   - everyone who signed up is sent the cancellation email (the coach
  //     edits it in the cancel flow; the prototype only records it)
  //   - with refund on (the default) on a paid session, everyone who paid
  //     is refunded automatically (refundAll): in full, or the same part
  //     amount each (refundEach, whole rupees) when the coach chose that
  //   - it counts as over from here on (data/webinar.js): the link skips
  //     it, sign-ups and reminders stop, its Zoom meeting closes
  // email: { subject, body } or null; refund: true unless they unticked it
  // Returns false when it can't be cancelled (gone, live, over, cancelled).
  // Started from the session's side panel: with people signed up, through
  // the cancel page (CancelSession.jsx, step 'cancel-session', where the
  // email is edited); with nobody, straight from a pop-up there.
  // refundEach: rupees each for a part refund, null for a full one
  const cancelSession = (id, { email = null, refund = true, refundEach = null } = {}) => {
    const run = funnels.find((f) => f.id === id);
    if (!run || !canCancel(run)) return false;
    const paid = !webinarPrice(run.answers ?? {}).isFree;
    const at = Date.now(); // the refunds share it, so Activity shows them as part of the cancel
    const refunded = refund && paid ? refundAll(id, { each: refundEach, at }) : null;
    updateRun(id, {
      cancelled: {
        at,
        emailedTo: attendingOf(id).length, // removed people aren't emailed
        email,
        refund: refunded && refunded.count > 0 ? refunded : null,
      },
    });
    return true;
  };

  // ---------- Rescheduling a session ----------
  // Moves one session to a new date and time (the only way its date
  // changes once published). Its people, payments, Zoom meeting and pages
  // stay; reminders follow the new date by themselves. Only before it
  // starts (canReschedule), and only to a time moveProblem allows.
  // Its sign-up page record (contract) gets the new date here, since the
  // session may not be the one open (the sync below follows the open one).
  // email: { subject, body } sent to everyone who signed up (the reschedule
  // page, RescheduleSession.jsx), or null when nobody had.
  // Returns false when it can't be moved.
  const rescheduleSession = (id, { date, time, email = null }) => {
    const run = funnels.find((f) => f.id === id);
    const all = funnels.filter((f) => f.type === 'webinar');
    if (!run || !canReschedule(run) || moveProblem(run, all, date, time)) return false;
    const at = Date.now();
    const from = { date: run.answers.date, time: run.answers.time ?? '19:00' };
    const emailedTo = email ? attendingOf(id).length : 0; // removed people aren't emailed
    const moved = {
      ...run,
      answers: { ...run.answers, date, time },
      rescheduled: { at, from, emailedTo, email },
      // Every move, for its Activity tab (older saves start from their latest)
      moves: [...movesOf(run), { at, from, to: { date, time }, emailedTo }],
    };
    updateRun(id, { answers: moved.answers, rescheduled: moved.rescheduled, moves: moved.moves });
    if (run.donePages.includes('registration') && ownContract(run)) saveContract(moved);
    return true;
  };

  // ---------- The sign-up page (its contract) ----------
  // Made from the event details and price, never picked. Confirming the
  // sign-up page makes it (or swaps an older webinar's hand-picked one for it).
  const saveContract = (f) =>
    saveWebinarContract({
      webinarId: f.id,
      contractId: ownContract(f)?.id ?? null,
      fields: webinarContractFields(f.answers),
      startDate: f.answers.date,
    });

  // Changed on its contract (Contracts, ContractEditor.jsx): the headline,
  // the line under it and the price (webinarAnswersFrom). Saved like an
  // edit on the webinar, so its other sessions still to come get them too
  // (withSharedChanges), and their contracts are brought up to date. The
  // contract screen has already saved this webinar's own contract.
  const saveWebinarFromContract = (id, set) => {
    const before = funnels.find((f) => f.id === id);
    if (!before) return false;
    const after = { ...before, answers: { ...before.answers, ...set }, updatedAt: Date.now() };
    const next = withSharedChanges(funnels, before, after);
    setFunnels(next);
    next.forEach((f) => {
      if (f.id === id || funnels.includes(f)) return; // this one, or one that didn't change
      if (f.donePages?.includes('registration') && ownContract(f)) saveContract(f);
    });
    return true;
  };

  // Makes (or updates) the webinar's own contract and links it. Called as
  // the sign-up page's build starts; returns false if it couldn't save.
  const createSignup = () => {
    const id = saveContract(current);
    if (!id) {
      setSaveFailed(true);
      return false;
    }
    updateOpen({ serviceId: id });
    return true;
  };

  // At the reveal: the sign-up page counts as done
  const markSignupDone = () =>
    updateOpen((f) => ({
      donePages: f.donePages.includes('registration') ? f.donePages : [...f.donePages, 'registration'],
    }));

  // Opening a webinar (a click on its row, "Ran again on …", Go to <date>):
  // its details page once it's published, the setup screen (the three
  // page cards) while it's a draft
  const openWebinar = (id) => {
    setFunnels((prev) => prev.map((f) => (f.id === id ? { ...f, step: f.publishedAt ? 'details' : 'overview' } : f)));
    setActiveNav('page-builder');
    setOpenId(id);
  };

  // From the bell: a webinar's sign-up line, or a recording that's ready.
  // That session's details page, on Sessions, with it open in the side
  // panel: on its people, or on its Recording tab ({ tab: 'recording' }).
  // The request is cleared once the page has opened the panel, so opening
  // the webinar again later (from its row) doesn't open the panel by itself.
  const [sessionRequest, setSessionRequest] = useState(null);
  const openSignups = (id, { tab = 'people' } = {}) => {
    if (!funnels.some((f) => f.id === id)) return;
    setFunnels((prev) =>
      prev.map((f) => (f.id === id ? { ...f, step: f.publishedAt ? 'details' : 'overview', detailsTab: 'sessions' } : f)),
    );
    setActiveNav('page-builder');
    setOpenId(id);
    setSessionRequest({ id, n: Date.now(), tab });
  };

  // Edit webinar pages: the three page cards, where each page is edited
  const openPages = (id) => {
    setFunnels((prev) => prev.map((f) => (f.id === id ? { ...f, step: 'overview' } : f)));
    setOpenId(id);
  };

  // The newest run made from this webinar, or null
  const latestRun = (f) => laterRuns(f, funnels)[0]?.webinar ?? null;

  // ---------- Run again on a new date ----------
  // Makes a new webinar: a full copy on the new date, with its own pages,
  // sign-up page (contract) and Zoom meeting. It joins the same series, so
  // it shares the earlier one's link: that link opens whichever run is
  // current (data/webinar.js). The earlier one stays exactly as it was,
  // with its own people. The copy is ready to share
  // straight away (its pages are already done) and opens on its details page.
  // Asked in a pop-up, from the list or the webinar's overview.
  const [runAgainId, setRunAgainId] = useState(null);
  const runningAgain = funnels.find((f) => f.id === runAgainId) ?? null;

  const runAgain = ({ date, time }) => {
    const f = runningAgain;
    if (!f) return;
    const now = Date.now();
    const series = seriesIdOf(f, funnels);
    const taken = [...takenByPages(), ...funnels.filter((item) => item.slug && seriesIdOf(item, funnels) !== series).map((item) => item.slug)];
    const copy = {
      ...createFunnel(f.type), // new id, so a new Zoom meeting and its own people
      step: 'details',
      answers: { ...f.answers, date, time },
      themeId: f.themeId,
      donePages: [...f.donePages],
      positions: f.positions ?? {},
      publishedAt: now,
      seriesId: series, // the same link as the earlier run
      slug: f.slug ?? makeSlug(f.answers.headline, taken),
      copiedFrom: f.id,
      seenDetails: true, // they're adding it from the webinar page
      reminders: f.reminders ?? {}, // the same emails and switches; dates fill in fresh
    };
    // Its own sign-up page, starting from the earlier one's settings
    const contractId = saveWebinarContract({
      webinarId: copy.id,
      contractId: null,
      fields: webinarContractFields(copy.answers),
      startDate: date,
      copyOf: ownContract(f)?.id ?? null,
    });
    if (!contractId) {
      setSaveFailed(true);
      return;
    }
    setFunnels((prev) => [{ ...copy, serviceId: contractId }, ...prev]);
    setRunAgainId(null);
    setActiveNav('page-builder');
    setOpenId(copy.id);
  };

  // ---------- Prototype controls: not part of the product ----------
  // Create sample webinar (WebinarsPage's Prototype controls) makes, in one
  // click, a published webinar as the real setup would leave it: every
  // answer filled in (data/exampleWebinar.js), its three pages done, the
  // style picked for its topic, its own sign-up page (contract: free, or
  // ₹499 with ₹999 crossed out), a link and a Zoom meeting. It stays on
  // the list; deleting it deletes its contract too, as for any webinar.
  // Returns the webinar, or null if its contract couldn't be saved.
  const createSampleWebinar = (paid) => {
    const now = Date.now();
    const sample = sampleWebinarAnswers(paid, now);
    // "… 2", "… 3" when another webinar already has its headline
    const answers = {
      ...sample,
      headline: numbered(sample.headline, (h) => productNameTaken('webinar', h, { funnels })),
    };
    const taken = [...takenByPages(), ...funnels.filter((f) => f.slug).map((f) => f.slug)];
    const made = {
      ...createFunnel('webinar'),
      step: 'details',
      answers,
      themeId: recommendedThemeId(answers.category),
      donePages: ['landing', 'registration', 'thank-you'],
      publishedAt: now,
      slug: makeSlug(answers.headline, taken),
    };
    const contractId = saveWebinarContract({
      webinarId: made.id,
      contractId: null,
      fields: webinarContractFields(answers),
      startDate: answers.date,
    });
    if (!contractId) return null;
    const webinar = { ...made, serviceId: contractId };
    setFunnels((prev) => [webinar, ...prev]);
    return webinar;
  };

  // Demo only: one ended session gets a ready recording, so the Recording
  // tab can be seen without running a meeting (data/recordings.js).
  // Remove for production.
  useEffect(() => {
    seedDemoRecordings(funnels.filter((f) => f.type === 'webinar'));
    seedDemoCallRecording(); // and the latest ended 1:1 video call (data/callRecordings.js)
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  // Demo only: a few files in Cloud Storage until coaches can upload their
  // own (data/cloudStorage.js). Remove when uploads arrive.
  useEffect(() => {
    seedDemoFiles();
  }, []);

  // Demo only: about 80 days of payments, withdrawals, a refund and TDS,
  // so Sales has history to show (data/earnings.js). Remove for production.
  useEffect(() => {
    seedDemoEarnings();
  }, []);

  // The first visit to a published webinar's page: remember it, so its
  // pages screen turns into just the pages (FunnelOverview's editing)
  useEffect(() => {
    if (current && step === 'details' && publishedAt && !current.seenDetails) {
      updateOpen({ seenDetails: true }, { touch: false });
    }
  }, [current?.id, step]); // eslint-disable-line react-hooks/exhaustive-deps

  // After that it follows the landing page: a new headline, date or price
  // updates the contract a moment later. Only the webinar's own contract,
  // and those of its other sessions still to come, which just got the same
  // headline and price (each keeps its own date).
  const syncKey =
    current && current.donePages.includes('registration') ? `${current.id}|${contractKey(current.answers)}` : null;
  useEffect(() => {
    if (!syncKey || !current || !ownContract(current)) return undefined;
    const timer = setTimeout(() => {
      saveContract(current);
      upcomingSiblings(current, funnels).forEach((f) => {
        if (f.donePages.includes('registration') && ownContract(f)) saveContract(f);
      });
    }, 400);
    return () => clearTimeout(timer);
  }, [syncKey]); // eslint-disable-line react-hooks/exhaustive-deps



  // Publish the open funnel. The slug is made once, from the headline, and
  // kept after that, so editing the headline never breaks a link they've shared.
  // Runs of the same series share a slug, so only other series' count as taken.
  const publishFunnel = () => {
    const series = current ? seriesIdOf(current, funnels) : null;
    const taken = [
      ...takenByPages(),
      ...funnels.filter((f) => f.id !== openId && f.slug && seriesIdOf(f, funnels) !== series).map((f) => f.slug),
    ];
    updateOpen((f) => ({
      publishedAt: Date.now(),
      slug: f.slug ?? makeSlug(f.answers.headline, taken),
    }));
  };

  // Settings, opened on one of its pages: { section, create, n } (n opens it fresh
  // again on a second request). From a Reminders tab's "Set up in Settings"
  // (OPEN_SETTINGS_EVENT, whatsappConnection.js). Null: its first tab, as
  // every other way there (the sidebar, Sales) opens it.
  const [settingsRequest, setSettingsRequest] = useState(null);

  // A chat clicked on the Feed: Messages opens on it
  const [chatToOpen, setChatToOpen] = useState(null);
  // A customer picked in Messages (View customer): Customers opens on them
  const [customerToOpen, setCustomerToOpen] = useState(null);

  const handleNavigate = (id) => {
    if (member && id === 'settings') return;
    setActiveNav(id);
    setChatToOpen(null);
    setCustomerToOpen(null);
    setSettingsRequest(null);
    closeFunnel();
  };

  // The Settings page open now ('payments', 'whatsapp-connection', …), as
  // SettingsPage reports it: the KYC banner hides on Payment details
  const [settingsPage, setSettingsPage] = useState(null);

  // The KYC banner's Complete KYC: Settings, on Payment details
  const openPayments = () => {
    handleNavigate('settings');
    setSettingsRequest({ section: 'payments', n: Date.now() });
  };

  // From the bell: go to Bookings with that call open. n makes a second
  // click on the same update open it again.
  const [bookingRequest, setBookingRequest] = useState(null);
  const openBooking = (id) => {
    handleNavigate('bookings');
    setBookingRequest({ id, n: Date.now() });
  };

  // From a call's contract on the Contracts page: go to 1:1 calls with
  // that call's editor open, since the call is where its contract changes.
  // Cleared on the way to 1:1 calls from the sidebar, so that opens the list.
  const [callRequest, setCallRequest] = useState(null);

  // A Reminders tab's "Set up in Settings": Settings, on WhatsApp. Or, from
  // a reminder's "Create a new template", on Templates with the editor open
  // for that message (create: { product, moment })
  useEffect(() => {
    const open = (e) => {
      handleNavigate('settings');
      setSettingsRequest({ section: e.detail?.page ?? 'whatsapp', create: e.detail?.create ?? null, n: Date.now() });
    };
    window.addEventListener(OPEN_SETTINGS_EVENT, open);
    return () => window.removeEventListener(OPEN_SETTINGS_EVENT, open);
  }); // every render, so it always uses the current handleNavigate

  // A 1:1 call open on its page or in its editor: the same focus bar as an
  // open webinar ({ title, exitLabel, onExit, ... }), or null on the list
  const [callFocus, setCallFocus] = useState(null);
  const [courseFocus, setCourseFocus] = useState(null);
  // Edit profile or a call's editor, opened from the storefront page (MyPageSetup.jsx)
  const [storefrontFocus, setStorefrontFocus] = useState(null);
  // A contract being made or changed (ContractsPage.jsx)
  const [contractFocus, setContractFocus] = useState(null);

  const openCall = (id) => {
    handleNavigate('calls');
    setCallRequest({ id, n: Date.now() });
  };

  // From the bell (someone joined) or a batch's contract on Contracts: go to
  // Live classes with that batch's page open. Cleared on the way there from
  // the sidebar, so that opens the list.
  const [batchRequest, setBatchRequest] = useState(null);
  // A batch open on its page or in its editor: its focus bar, or null on the list
  const [batchFocus, setBatchFocus] = useState(null);
  const openBatch = (id, { tab = 'classes' } = {}) => {
    handleNavigate('live-classes');
    setBatchRequest({ id, tab, n: Date.now() });
  };

  // Edit on a course in the storefront page: Courses, with that course open
  const [courseRequest, setCourseRequest] = useState(null);
  const openCourse = (id) => {
    handleNavigate('courses');
    setCourseRequest({ id, n: Date.now() });
  };

  // Edit on the storefront page, for anything not edited there: that item,
  // open in its own tab (kind and ids as in storefrontItems.js)
  const openStorefrontItem = (kind, id) => {
    if (kind === 'call') {
      // The call's own page (bookings, emails), not its editor
      handleNavigate('calls');
      setCallRequest({ id, view: 'details', n: Date.now() });
    } else if (kind === 'course') openCourse(id);
    else if (kind === 'class') openBatch(id);
    else if (kind === 'webinar') openWebinar(id);
  };

  const navigateFromSidebar = (id) => {
    setCallRequest(null);
    setBatchRequest(null);
    setCourseRequest(null);
    handleNavigate(id);
  };

  // ---------- Saving ----------
  // Save a moment after every change (not on every keystroke)
  const latest = useRef(null);
  useEffect(() => {
    const snapshot = { activeNav, previewMode, openId, funnels };
    latest.current = snapshot;
    const timer = setTimeout(() => setSaveFailed(!saveProgress(snapshot)), 300);
    return () => clearTimeout(timer);
  }, [activeNav, previewMode, openId, funnels]);

  // If they close or refresh within that moment, save right away
  useEffect(() => {
    const flush = () => {
      if (latest.current) saveProgress(latest.current);
    };
    window.addEventListener('pagehide', flush);
    return () => window.removeEventListener('pagehide', flush);
  }, []);

  // Save right now, without waiting for the moment above
  // (before a preview opens in a new tab, so it shows the latest changes)
  const saveNow = () => {
    if (latest.current) setSaveFailed(!saveProgress(latest.current));
  };

  // Each QuestionFlow has its own `key` so its screen index resets
  // when we switch between about / edit / landing.
  const renderPageBuilder = () => {
    if (!funnel) {
      return (
        <WebinarsPage
          webinars={funnels.filter((f) => f.type === 'webinar')}
          onCreate={() => startFunnel('webinar')}
          onOpen={setOpenId}
          // A click on the row: straight to its overview (the three page cards)
          onOpenOverview={openWebinar}
          onRunAgain={setRunAgainId}
          // A row is a whole webinar: every one of its dates goes
          onDelete={(ids) => [].concat(ids).forEach(deleteFunnel)}
          // Preview in ⋯: save first, so the new tab shows the latest
          onPreview={saveNow}
          // Prototype controls: a complete free or paid webinar in one click
          onCreateSample={createSampleWebinar}
        />
      );
    }

    // A published webinar's own page: its header, then People
    if (step === 'details' && publishedAt) {
      return (
        <WebinarDetails
          key={openId}
          webinar={current}
          webinars={funnels.filter((f) => f.type === 'webinar')}
          tab={['reminders', 'whatsapp'].includes(current.detailsTab) ? current.detailsTab : 'sessions'}
          onTab={(detailsTab) => updateOpen({ detailsTab }, { touch: false })}
          // Emails: the session the page names (the next one), not always the open one
          onToggleReminder={(runId, id, on) => updateRun(runId, (f) => ({ reminders: withOn(f.reminders, id, on) }))}
          onEditReminder={(runId, id) => {
            setFunnels((prev) => prev.map((f) => (f.id === runId ? { ...f, step: 'reminder-edit', editingReminder: id } : f)));
            setOpenId(runId);
          }}
          onEditPages={(id) => openPages(id ?? openId)}
          // Edit session (a session's side panel): the title and price, which
          // updateRun passes on to the sessions still to come
          // (withSharedChanges). The date moves with Reschedule instead.
          onSaveSession={(id, changes) => updateRun(id, (f) => ({ answers: { ...f.answers, ...changes } }))}
          // "Add another session": a copy of the session it names (the latest)
          onRunAgain={(id) => setRunAgainId(id ?? openId)}
          // Delete one session (its side panel). If it's the one open, stay on
          // the webinar through another session; the list when none is left.
          onDelete={(id) => {
            const rest = funnels.filter((f) => f.id !== id && f.type === 'webinar');
            const other = currentRun(seriesIdOf(current, funnels), rest);
            deleteFunnel(id);
            if (id !== openId) return;
            if (other) openWebinar(other.id);
            else setOpenId(null);
          }}
          // 👁 on the landing page picture: save first, so the preview tab shows the latest
          onPreview={saveNow}
          // Cancel session (a session's side panel): with people signed up,
          // the cancel page, where the email is edited; with nobody, at once
          onCancelSession={(id) => {
            setFunnels((prev) => prev.map((f) => (f.id === id ? { ...f, step: 'cancel-session' } : f)));
            setOpenId(id);
          }}
          onCancelNow={(id) => cancelSession(id)}
          // Reschedule (a session's side panel): a new date and time. With
          // nobody signed up it moves at once; with people, the reschedule
          // page comes first (the email they're sent), at step 'reschedule-session'
          onReschedule={(id, when) => rescheduleSession(id, when)}
          onStartReschedule={(id, when) => {
            setFunnels((prev) => prev.map((f) => (f.id === id ? { ...f, step: 'reschedule-session', movingTo: when } : f)));
            setOpenId(id);
          }}
          // A sign-up line in the bell: open this session's people
          openSession={sessionRequest}
          onSessionOpened={() => setSessionRequest(null)}
        />
      );
    }

    // Rescheduling one session people signed up for, with the email they're
    // sent. Moving it or going back both land on the webinar with that
    // session open in its side panel.
    if (step === 'reschedule-session' && publishedAt && current.movingTo) {
      const to = current.movingTo;
      const back = () => {
        updateOpen({ movingTo: undefined }, { touch: false });
        openSignups(openId);
      };
      const now = Date.now();
      return (
        <RescheduleSession
          key={`${openId}-${to.date}-${to.time}`}
          run={current}
          to={to}
          people={attendingOf(openId)}
          hostName={answers.hostName}
          now={now}
          warnings={moveWarnings(current, funnels.filter((f) => f.type === 'webinar'), to.date, to.time, now)}
          guardRef={leaveGuard}
          onConfirm={({ email }) => {
            const ok = rescheduleSession(openId, { ...to, email });
            if (ok) back();
            return ok;
          }}
          onClose={back}
        />
      );
    }

    // Cancelling one session, with its email. Cancelling or going back
    // both land on the webinar with that session open in its side panel.
    if (step === 'cancel-session' && publishedAt) {
      const back = () => openSignups(openId); // its details page, with the session's panel open
      const moveTo = linkAfterCancel(current, funnels.filter((f) => f.type === 'webinar'));
      const moveWhen = moveTo ? webinarWhen(moveTo.answers ?? {}) : null;
      return (
        <CancelSession
          key={openId}
          run={current}
          people={attendingOf(openId)}
          nextDay={moveWhen ? `${moveWhen.weekday} ${moveWhen.day} ${moveWhen.month}` : null}
          hostName={answers.hostName}
          now={Date.now()}
          guardRef={leaveGuard}
          onConfirm={(choice) => {
            const ok = cancelSession(openId, choice);
            if (ok) back();
            return ok;
          }}
          onClose={back}
        />
      );
    }

    // One reminder's email, in the full-page editor. Save keeps the
    // coach's version (or none, if it matches the template) and stays on
    // the page; ← Emails goes back to the Emails tab, asking first about
    // unsaved changes.
    if (step === 'reminder-edit' && publishedAt && current.editingReminder) {
      const id = current.editingReminder;
      const now = Date.now();
      const ended = webinarStatus(current, now) === 'past';
      const back = () => updateOpen({ step: 'details', editingReminder: undefined, detailsTab: 'reminders' }, { touch: false });
      return (
        <ReminderEditor
          key={`${openId}-${id}`}
          webinar={current}
          id={id}
          people={peopleOf(openId)}
          hostName={answers.hostName}
          now={now}
          ended={ended}
          guardRef={leaveGuard}
          // Saving stays on the page (the editor shows "Changes saved");
          // ← Emails in the top bar goes back
          onSave={(email) => {
            updateOpen((f) => ({ reminders: withEmail(f.reminders, id, email) }));
          }}
          onClose={back}
        />
      );
    }

    if (step === 'overview' || step === 'details') {
      return (
        <FunnelOverview
          funnel={funnel}
          webinarId={openId}
          webinarSlug={current.slug}
          // Any session of it counts: sessions added before this was remembered don't have it
          onEditSignup={() => {
            setEditingId('signup');
            updateOpen({ step: 'review-edit', editReturn: 'overview' }, { touch: false });
          }}
          editing={
            Boolean(publishedAt) &&
            funnels.some((f) => f.seenDetails && seriesIdOf(f, funnels) === seriesIdOf(current, funnels))
          }
          onOpenDetails={() => updateOpen({ step: 'details', returnTo: undefined, editReturn: undefined }, { touch: false })}
          // The newer run of this one, once it's been run again ("Ran again on …")
          nextRun={latestRun(current)}
          onOpenRun={openWebinar}
          onRunAgain={() => setRunAgainId(openId)}
          done={donePages}
          answers={answers}
          themeId={themeId}
          publishedAt={publishedAt}
          onPublish={publishFunnel}
          previewHref={`?preview=${encodeURIComponent(openId)}`}
          onPreview={saveNow}
          onEdit={() => updateOpen({ step: 'review', returnTo: undefined }, { touch: false })}
          // "Change" by the date: just the event details screen, then back here
          onChangeDate={() => {
            setEditingId('eventDetails');
            updateOpen({ step: 'review-edit', editReturn: 'overview' }, { touch: false });
          }}
          service={getService(serviceId)}
          serviceIsOwn={Boolean(ownContract(current))}
          onChangeService={() => updateOpen({ step: 'registration' }, { touch: false })}
          onEditThankYou={() => updateOpen({ step: 'thank-you' }, { touch: false })}
          /* pageId: the card they clicked (always the next page to build) */
          onStart={(pageId) => {
            if (pageId === 'registration') {
              setStep('registration');
              return;
            }
            if (pageId === 'thank-you') {
              setStep('thank-you');
              return;
            }
            updateOpen({ resumeAtEnd: false, step: 'about' });
          }}
        />
      );
    }

    // One row of "Edit your landing page": that screen only (Free or paid also
    // brings Price and Crossed-out price when Paid), then back to the list.
    // Answers save as they type, so Save and Back both just return.
    // From the overview's "Change" by the date (editReturn), back to the overview.
    if (step === 'review-edit') {
      const backToReview = () =>
        updateOpen((f) => ({ step: f.editReturn ?? 'review', editReturn: undefined }), { touch: false });
      // The sign-up page's Edit: the two screens it's made from (date and price)
      const screens =
        editingId === 'signup' ? [...editGroup('eventDetails'), ...editGroup('pricing')] : editGroup(editingId);
      if (screens.length > 0) {
        return (
          <QuestionFlow
            key={`review-edit-${editingId}`}
            questions={withHeadlineCheck(screens)}
            answers={answers}
            onAnswer={handleAnswer}
            hideProgress
            finishLabel="Save"
            onExit={backToReview}
            onComplete={backToReview}
          />
        );
      }
    }

    // "Edit your landing page" (after it's done): one row per screen.
    // Opening and leaving it isn't an edit, so "Edited … ago" stays the same.
    // (Also shown if the screen being edited can't be found.)
    if (step === 'review' || step === 'review-edit') {
      return (
        <LandingEditor
          answers={answers}
          themeId={themeId}
          onEdit={(id) => {
            setEditingId(id);
            updateOpen({ step: 'review-edit' }, { touch: false });
          }}
          onChangeDesign={() =>
            // Remember the current style, so Back can undo what they tried
            updateOpen((f) => ({ themeBefore: f.themeId, step: 'review-design' }), { touch: false })
          }
          // Back to where they came from: the sign-up page when they opened it there
          onDone={() => updateOpen((f) => ({ step: f.returnTo ?? 'overview', returnTo: undefined }), { touch: false })}
        />
      );
    }

    if (step === 'about') {
      return (
        <QuestionFlow
          key="about"
          backAtTop
          backLabel="Previous"
          pageName="About your webinar"
          questions={withHeadlineCheck(aboutQuestions)}
          answers={answers}
          onAnswer={handleAnswer}
          startAtEnd={resumeAtEnd}
          startAt={positions.about?.at}
          startFurthest={positions.about?.furthest}
          onPositionChange={savePosition('about')}
          finishLabel="Continue"
          onExit={() => setStep('overview')}
          onComplete={() => setStep('checkpoint')}
          wide
          renderProgress={({ index, visible, furthest, goTo }) => (
            <SectionProgress
              current={index}
              questions={visible}
              furthest={furthest}
              onJump={goTo}
            />
          )}
        />
      );
    }

    if (step === 'checkpoint') {
      return (
        <Checkpoint
          questions={aboutQuestions}
          answers={answers}
          onEdit={(id) => {
            setEditingId(id);
            setStep('edit');
          }}
          onBack={() => updateOpen({ resumeAtEnd: true, step: 'about' })}
          onContinue={() => setStep('transition')}
        />
      );
    }

    // "Change" on the style row of "Edit your landing page": the same picker,
    // but Back undoes what they tried and both buttons return to the list
    // (no "page is ready" moment; the page is already done).
    if (step === 'review-design') {
      return (
        <DesignStep
          answers={answers}
          themeId={themeId}
          savedThemeId={current.themeBefore ?? null}
          onThemeChange={(id) => updateOpen({ themeId: id })}
          mode={previewMode}
          onModeChange={setPreviewMode}
          onBack={() =>
            updateOpen((f) => ({ themeId: f.themeBefore ?? f.themeId, themeBefore: undefined, step: 'review' }))
          }
          onUse={(id) => updateOpen({ themeId: id, themeBefore: undefined, step: 'review' })}
        />
      );
    }

    // Right after picking a style: the page "builds", then Preview / Continue.
    // The landing page is already marked done, so the preview tab shows it.
    if (step === 'building') {
      return (
        <BuildingStep
          answers={answers}
          themeId={themeId}
          previewHref={`?preview=${encodeURIComponent(openId)}`}
          onPreview={saveNow}
          /* "Next: Sign-up page" goes back to the overview (the three page cards),
             where the sign-up page card is next */
          nextLabel={donePages.includes('registration') ? 'Back to overview' : undefined}
          onContinue={() => setStep('overview')}
        />
      );
    }

    // Sign-up page: nothing to fill in or change. It's made from the event
    // details (a short build), shown, and Done goes back to the overview.
    // Coming back via Review: already made, so it's shown straight away.
    if (step === 'registration') {
      const own = ownContract(current);
      const picked = getService(serviceId);
      return (
        <SignupStep
          key={openId}
          answers={answers}
          made={Boolean(own) && donePages.includes('registration')}
          legacy={picked && !own ? picked : null}
          previewHref={`?preview=${encodeURIComponent(openId)}&page=signup`}
          onPreview={saveNow}
          onCreate={createSignup}
          onReady={markSignupDone}
          onDone={() => updateOpen({ step: 'overview' }, { touch: false })}
        />
      );
    }

    // Thank you page: how people get the webinar link. Finishing marks the
    // page done and goes back to the overview. Answers save as they go.
    if (step === 'thank-you') {
      return (
        <QuestionFlow
          key="thank-you"
          backAtTop
          pageName="Thank you page"
          /* "Add meeting link" / "Add community link" on the overview opens straight on that screen */
          startAt={donePages.includes('thank-you') ? firstMissing(answers) : null}
          questions={withHeadlineCheck(thankYouQuestions)}
          answers={answers}
          onAnswer={handleAnswer}
          finishLabel="Done"
          onExit={() => updateOpen({ step: 'overview' }, { touch: false })}
          /* Done or "I'll add it later". The first time, their page "builds" with
             Preview; after an edit, straight back to the overview. */
          onComplete={() =>
            updateOpen((f) => {
              const firstTime = !f.donePages.includes('thank-you');
              return {
                donePages: firstTime ? [...f.donePages, 'thank-you'] : f.donePages,
                step: firstTime ? 'thank-you-building' : 'overview',
              };
            })
          }
        />
      );
    }

    // Right after finishing the thank you page: it "builds", then Preview / Continue
    if (step === 'thank-you-building') {
      return (
        <BuildingStep
          key="thank-you-building"
          page="thank-you"
          answers={answers}
          themeId={themeId}
          previewHref={`?preview=${encodeURIComponent(openId)}&page=thank-you`}
          onPreview={saveNow}
          onContinue={() => setStep('overview')}
        />
      );
    }

    if (step === 'edit') {
      return (
        <QuestionFlow
          key={`edit-${editingId}`}
          questions={withHeadlineCheck(aboutQuestions.filter((q) => q.id === editingId))}
          answers={answers}
          onAnswer={handleAnswer}
          hideProgress
          finishLabel="Save"
          onExit={() => setStep('checkpoint')}
          onComplete={() => setStep('checkpoint')}
        />
      );
    }

    if (step === 'transition') {
      return (
        <Transition
          onBack={() => setStep('checkpoint')}
          onContinue={() => updateOpen({ landingAtEnd: false, step: 'landing' })}
        />
      );
    }

    return (
      <QuestionFlow
        key="landing"
        backAtTop
        backLabel="Previous"
        questions={withHeadlineCheck(landingQuestions)}
        answers={answers}
        onAnswer={handleAnswer}
        onExit={() => setStep('transition')}
        startAtEnd={landingAtEnd}
        startAt={positions.landing?.at}
        startFurthest={positions.landing?.furthest}
        onPositionChange={savePosition('landing')}
        /* Finish: pick the style for their topic behind the scenes and build the
           page straight away. A style they chose earlier (in the editor) is kept. */
        onComplete={() =>
          updateOpen((f) => ({
            themeId: f.themeId ?? recommendedThemeId(f.answers.category),
            donePages: f.donePages.includes('landing') ? f.donePages : [...f.donePages, 'landing'],
            step: 'building', // the "page is ready" moment, then the overview
          }))
        }
        asideWidth="half"
        renderProgress={({ index, visible, furthest, goTo }) => (
          <SectionProgress
            current={index}
            questions={visible}
            furthest={furthest}
            onJump={goTo}
          />
        )}
        renderAside={({ question }) => (
          <ExamplePreview questionId={question.id} />
        )}
      />
    );
  };

  return (
    <AppLayout
      activeNav={activeNav}
      onNavigate={navigateFromSidebar}
      onOpenBooking={openBooking}
      // The bell's webinar sign-ups
      webinars={funnels.filter((f) => f.type === 'webinar')}
      onOpenWebinar={openSignups}
      onOpenBatch={openBatch}
      // The KYC banner, until KYC is verified: Complete KYC opens Payment details,
      // and it hides while that page is open
      onOpenPayments={openPayments}
      hideKycBanner={activeNav === 'settings' && settingsPage === 'payments'}
      focus={
        activeNav === 'page-builder' && funnel
          ? {
              title: funnelName(current, funnel),
              saveFailed,
              // Its details page shows the title big already, and edits nothing;
              // the email editor has its own heading and Save
              minimal:
                (step === 'details' || step === 'reminder-edit' || step === 'cancel-session' || step === 'reschedule-session') &&
                Boolean(publishedAt),
              // Editing an automatic email: back to the Emails tab, asking first about changes.
              // Editing a published webinar's pages: back to its details page. Otherwise the list.
              ...(publishedAt && step === 'reminder-edit'
                ? {
                    exitLabel: 'Emails',
                    // Which webinar this email belongs to: its title and date, centred
                    when: webinarWhen(current.answers)?.line ?? null,
                    onExit: () => {
                      if (leaveGuard.current && leaveGuard.current() === false) return;
                      updateOpen({ step: 'details', editingReminder: undefined, detailsTab: 'reminders' }, { touch: false });
                    },
                  }
                : publishedAt && (step === 'cancel-session' || step === 'reschedule-session')
                ? {
                    exitLabel: 'Your webinar',
                    when: webinarWhen(current.answers)?.line ?? null,
                    // Asks first when the email was changed (CancelSession's guard)
                    onExit: () => {
                      if (leaveGuard.current && leaveGuard.current() === false) return;
                      openSignups(openId);
                    },
                  }
                : publishedAt && step !== 'details'
                ? {
                    exitLabel: 'Your webinar',
                    onExit: () => updateOpen({ step: 'details', returnTo: undefined, editReturn: undefined }, { touch: false }),
                  }
                : { onExit: closeFunnel }),
            }
          : activeNav === 'calls'
            ? callFocus // a 1:1 call's page or editor, while one is open (CallsPage.jsx)
            : activeNav === 'live-classes'
              ? batchFocus // a batch's page or editor, while one is open (LiveClassesPage.jsx)
              : activeNav === 'courses'
                ? courseFocus // a course's page, while one is open (CoursePage.jsx)
                : activeNav === 'my-page'
                  ? storefrontFocus // Edit profile or a call's editor (MyPageSetup.jsx)
                  : activeNav === 'services'
                    ? contractFocus // a contract being made or changed (ContractsPage.jsx)
                    : null
      }
    >
        {activeNav === 'page-builder' ? (
        renderPageBuilder()
      ) : activeNav === 'my-page' ? (
        <MyPageSetup onGoToTab={navigateFromSidebar} onOpenItem={openStorefrontItem} onFocus={setStorefrontFocus} />
      ) : activeNav === 'calls' ? (
        <CallsPage openRequest={callRequest} onFocus={setCallFocus} />
      ) : activeNav === 'live-classes' ? (
        <LiveClassesPage openRequest={batchRequest} onFocus={setBatchFocus} onOpenContracts={() => handleNavigate('services')} />
      ) : activeNav === 'services' ? (
        <ContractsPage
          onGoToOfferings={() => handleNavigate('calls')}
          onOpenWebinar={openFunnelFrom}
          onOpenCall={openCall}
          onOpenBatch={openBatch}
          onSaveWebinar={saveWebinarFromContract}
          onFocus={setContractFocus}
        />
      ) : activeNav === 'coupons' ? (
        <CouponsPage />
      ) : activeNav === 'customers' ? (
        <CustomersPage key={customerToOpen ?? 'list'} startId={customerToOpen} />
      ) : activeNav === 'courses' ? (
        <CoursesPage onFocus={setCourseFocus} openRequest={courseRequest} />
      ) : activeNav === 'bookings' ? (
        <BookingsPage onNavigate={handleNavigate} openRequest={bookingRequest} />
      ) : activeNav === 'sales' ? (
        // Real paid sign-ups and their refunds are in its statement, so the money matches the webinars.
        // No verified bank account: its card sends them to Settings → Bank account.
        <SalesPage
          webinars={funnels.filter((f) => f.type === 'webinar')}
          onOpenPayouts={() => handleNavigate('settings')}
        />
      ) : activeNav === 'settings' && !member ? (
        // From the sidebar's Settings or account menu, or Sales' "Add bank account"; Withdraw money goes back to Sales
        <SettingsPage
          key={settingsRequest?.n ?? 'settings'}
          startOn={settingsRequest?.section}
          startCreate={settingsRequest?.create}
          onPageChange={setSettingsPage}
          onWithdraw={() => handleNavigate('sales')}
        />
      ) : activeNav === 'community' || activeNav === 'messages' ? (
        // The top bar's Feed and Messages: the academy's, as the coach sees them
        <CommunityPage
          key={activeNav}
          student={null}
          preview
          inApp
          page={activeNav === 'messages' ? 'messages' : null}
          chatId={chatToOpen}
          onOpenChat={(id) => {
            handleNavigate('messages');
            setChatToOpen(id);
          }}
          onOpenCustomer={(id) => {
            handleNavigate('customers');
            setCustomerToOpen(id);
          }}
        />
      ) : activeNav === 'cloud-storage' ? (
        // A recording's name opens its session on the Recording tab, or its 1:1 booking
        <CloudStoragePage
          webinars={funnels.filter((f) => f.type === 'webinar')}
          onOpenRecording={(a) => (a.bookingId ? openBooking(a.bookingId) : openSignups(a.webinarId, { tab: 'recording' }))}
        />
      ) : (
        <p style={{ color: 'var(--color-text-muted)' }}>
          Dummy page. Click <strong>Webinars</strong> in the sidebar.
        </p>
      )}

      {runningAgain && (
        <RunAgainDialog
          key={runningAgain.id}
          name={funnelName(runningAgain, funnelTypes.find((t) => t.id === runningAgain.type))}
          answers={runningAgain.answers}
          onCancel={() => setRunAgainId(null)}
          onSchedule={runAgain}
        />
      )}

      {saveFailed && (
        <p className="save-notice" role="alert">
          <AlertTriangle size={18} />
          We couldn't save your latest changes, so they'll be lost if you close or refresh this page.
        </p>
      )}
    </AppLayout>
  );
}

export default App;