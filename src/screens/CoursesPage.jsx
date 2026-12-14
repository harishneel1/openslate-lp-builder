import { useEffect, useMemo, useRef, useState } from 'react';
import { BookOpen, Check, ChevronDown, ExternalLink, Eye, FlaskConical, Link2, MoreHorizontal, Pencil, Plus, Search, Trash2, Type, X } from 'lucide-react';
import {
  COURSE_TITLE_MAX,
  academyCoursesUrl,
  addLesson,
  addSection,
  descriptionText,
  courseLandingUrl,
  createCourse,
  coursesIncludedWith,
  deleteCourse,
  isPublished,
  loadCourses,
  onCoursesChange,
  publishCourse,
  renameSection,
  updateCourse,
  updateLesson,
} from '../data/courses';
import { EXAMPLE_COURSE } from '../data/exampleCourse';
import { copyText } from '../utils/copyText';
import CourseCard from '../components/CourseCard';
import ConfirmDialog from '../components/ConfirmDialog';
import CoursePage from './CoursePage';
import { syncContractTitle } from './CoursePricing';
import { createContract, deleteService } from '../data/mockServices';
import { tiedTo } from '../data/tiedProducts';
import { nameKey, numbered, productNameTaken, useShownAfterPause } from '../data/uniqueNames';
import NameTaken, { NAME_TAKEN_CLASS } from '../components/NameTaken';
import '../components/PrototypeControls.css'; // the Prototype controls panel, as on a batch's page
import './CoursesPage.css';

// ------------------------------------------------------------
// Courses (the sidebar's Courses): where the coach makes and manages
// courses. Same frame as Contracts (ContractsPage.css): a heading with
// its main button on the right, then the content.
//
//   Courses                   [View as student ↗] [+ Create course]
//   [🔍 Search courses        ]  [All 3] [Published 1] [Drafts 2]
//   ┌────────┐ ┌────────┐ ┌────────┐
//   │ cover  │ │ cover  │ │ cover  │   CourseCard.jsx
//   │PUBLISHED│ │ DRAFT  │ │        │
//   │ Title  │ │        │ │        │
//   │[✎ Edit course][👁][⋯]│ │        │
//   └────────┘ └────────┘ └────────┘
//
// No courses yet: one card in the middle saying "Your courses will appear
// here", with Create course.
//
// All / Published / Drafts narrows the list, with how many of each (of
// what matches the search). A course is published from its page.
//
// Create course opens "Create new course": a working title (required, up
// to 100 characters), nothing else; everything else is on the course's
// page. Continue makes a draft course and opens its page (CoursePage.jsx)
// here, in focus mode: the focus bar's "← All courses" back to the list.
//
// On each card:
//   Edit course   opens the course's page
//   👁            its landing page, in a new tab: the live one, as buyers
//                 see it, once published ("View landing page"); the
//                 preview, with its strip, while it's a draft ("Preview
//                 landing page")
//   ⋯             Edit course · Rename · Copy link · Delete
//     Rename      "Rename course": the title, as Create new course has it,
//                 with Save. It's the same name as everywhere else (the
//                 course page's focus bar, its Landing page step), and
//                 renames the course's own contract too. A published one
//                 says students and its landing page show the new name
//                 straight away. The link never changes.
//     Copy link   the course's landing page link (/web/course/<course>,
//                 the one to share; a draft's opens once it's published)
//     Delete      asks first; the course goes, and its contracts stay as
//                 they are. Deleting a published one says students lose
//                 it too. This is the only place a course is deleted.
//
// At the bottom, Prototype controls (not part of the product): Create
// sample course makes a whole course in one click, and its contract.
//
// View as student opens the academy's Courses page as a preview (/web/courses?preview=1,
// AcademyCoursesPage.jsx) in a new tab: what students see (published
// courses only).
// ------------------------------------------------------------

const FILTERS = [
  { id: 'all', label: 'All' },
  { id: 'published', label: 'Published' },
  { id: 'draft', label: 'Drafts' },
];

function useCourses() {
  const [list, setList] = useState(loadCourses);
  useEffect(() => onCoursesChange(() => setList(loadCourses())), []);
  return list;
}

// onFocus(focus | null): the focus bar while a course is open (App.jsx →
// AppLayout's FocusBar), as 1:1 calls do
// openRequest: { id, n } from elsewhere (a course's Edit on the storefront
//   page): open that course. n opens it again on a second click.
export default function CoursesPage({ onFocus, openRequest = null }) {
  const courses = useCourses();
  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState('all');
  const [creating, setCreating] = useState(false);
  const [openId, setOpenId] = useState(openRequest?.id ?? null); // the course whose page is open
  const [menuFor, setMenuFor] = useState(null); // the card whose ⋯ menu is open
  const [renaming, setRenaming] = useState(null); // the course the rename pop-up is about
  const [deleting, setDeleting] = useState(null); // the course the delete pop-up is about
  const [notice, setNotice] = useState(null); // { text, tone }

  const noticeTimer = useRef(null);
  const tell = (text, tone = 'ok') => {
    clearTimeout(noticeTimer.current);
    setNotice({ text, tone });
    noticeTimer.current = setTimeout(() => setNotice(null), 3200);
  };
  useEffect(() => () => clearTimeout(noticeTimer.current), []);

  // Asked to open a course (Edit on the storefront page)
  useEffect(() => {
    if (openRequest) setOpenId(openRequest.id);
  }, [openRequest?.n]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (!openId) document.title = 'Courses';
  }, [openId]);

  // What matches the search, then the filter
  const matching = useMemo(() => {
    const words = query.trim().toLowerCase();
    return words ? courses.filter((c) => c.title.toLowerCase().includes(words)) : courses;
  }, [courses, query]);
  const counts = {
    all: matching.length,
    published: matching.filter(isPublished).length,
    draft: matching.filter((c) => !isPublished(c)).length,
  };
  const shown = matching.filter((c) => filter === 'all' || (filter === 'published') === isPublished(c));

  // Delete: the course, and the contract it made for itself (its Buy
  // button's, buyContractMade), unless something else still uses that
  // contract: a webinar, call or live class, or another course it's
  // included with. A contract the coach picked for an older course stays.
  const confirmDelete = () => {
    const course = deleting;
    setDeleting(null);
    const ownId = course.buyContractMade ? course.buyContractId : null;
    const stillUsed =
      ownId && (tiedTo(ownId).length > 0 || coursesIncludedWith(ownId).some((c) => c.id !== course.id));
    if (!deleteCourse(course.id)) {
      tell('We couldn’t delete it just now. Try again.', 'error');
      return;
    }
    if (ownId && !stillUsed) deleteService(ownId);
    tell(`“${course.title}” deleted`);
  };

  const copyLink = async (course) => {
    const ok = await copyText(courseLandingUrl(course.id));
    if (!ok) tell('We couldn’t copy it. Open the course, then View landing page.', 'error');
    else tell(isPublished(course) ? 'Link copied' : 'Link copied. It opens once the course is published.');
  };

  if (openId) {
    return <CoursePage courseId={openId} onBack={() => setOpenId(null)} onFocus={onFocus} />;
  }

  const createButton = (
    <button type="button" className="crs-btn crs-btn--primary" onClick={() => setCreating(true)}>
      <Plus size={18} aria-hidden="true" />
      Create course
    </button>
  );

  return (
    <div className="crs">
      <header className="crs__head">
        <div className="crs__head-text">
          <h1 className="crs__title">Courses</h1>
        </div>
        <div className="crs__head-actions">
          <a className="crs-btn crs-btn--quiet" href={academyCoursesUrl()} target="_blank" rel="noopener">
            View as student
            <ExternalLink size={16} aria-hidden="true" />
            <span className="sr-only"> (opens in a new tab)</span>
          </a>
          {courses.length > 0 && createButton}
        </div>
      </header>

      {courses.length === 0 ? (
        <section className="crs__panel crs__empty">
          <span className="crs__empty-icon" aria-hidden="true">
            <BookOpen size={28} />
          </span>
          <h2 className="crs__empty-title">Your courses will appear here</h2>
          <p className="crs__empty-text">Give your first course a working title to get started.</p>
          {createButton}
        </section>
      ) : (
        <>
          <div className="crs__tools">
            <label className="crs__search">
              <Search size={18} aria-hidden="true" />
              <span className="sr-only">Search courses</span>
              <input type="search" value={query} placeholder="Search courses" onChange={(e) => setQuery(e.target.value)} />
            </label>
            <div className="crs__filters" role="group" aria-label="Show">
              {FILTERS.map((f) => (
                <button
                  key={f.id}
                  type="button"
                  className="crs__chip"
                  aria-pressed={filter === f.id}
                  onClick={() => setFilter(f.id)}
                >
                  {f.label} <span className="crs__chip-count">{counts[f.id]}</span>
                </button>
              ))}
            </div>
          </div>

          {shown.length === 0 ? (
            <section className="crs__panel crs__none">
              {query.trim() ? (
                <p>No {filter === 'all' ? '' : `${filter === 'draft' ? 'draft' : 'published'} `}courses match “{query.trim()}”.</p>
              ) : (
                <p>{filter === 'published' ? 'No courses published yet. Publish one from its page.' : 'No drafts: every course is published.'}</p>
              )}
              <button
                type="button"
                className="crs-btn crs-btn--quiet"
                onClick={() => {
                  setQuery('');
                  setFilter('all');
                }}
              >
                Show all courses
              </button>
            </section>
          ) : (
            <ul className="crs__grid" aria-label="Your courses">
              {shown.map((c) => {
                const live = isPublished(c);
                const viewLabel = live ? 'View landing page' : 'Preview landing page';
                return (
                  <li key={c.id} className={menuFor === c.id ? 'crs__grid-item--menu' : undefined}>
                    <CourseCard course={c}>
                      <button type="button" className="crs-btn crs-btn--quiet crs-btn--small crs-btn--grow" onClick={() => setOpenId(c.id)}>
                        <Pencil size={15} aria-hidden="true" />
                        Edit course
                        <span className="sr-only">: {c.title}</span>
                      </button>
                      {/* Its landing page: live once published, the preview while it's a draft */}
                      <a
                        className="crs-icon-btn crs__view"
                        href={courseLandingUrl(c.id, !live)}
                        target="_blank"
                        rel="noopener"
                        title={viewLabel}
                      >
                        <Eye size={18} aria-hidden="true" />
                        <span className="sr-only">
                          {viewLabel}: {c.title} (opens in a new tab)
                        </span>
                      </a>
                      <CardMenu
                        title={c.title}
                        open={menuFor === c.id}
                        onOpenChange={(open) => setMenuFor(open ? c.id : null)}
                        onEdit={() => {
                          setMenuFor(null);
                          setOpenId(c.id);
                        }}
                        onRename={() => {
                          setMenuFor(null);
                          setRenaming(c);
                        }}
                        onCopy={() => {
                          setMenuFor(null);
                          copyLink(c);
                        }}
                        onDelete={() => {
                          setMenuFor(null);
                          setDeleting(c);
                        }}
                      />
                    </CourseCard>
                  </li>
                );
              })}
            </ul>
          )}
        </>
      )}

      {creating && (
        <CreateCourseDialog
          onCancel={() => setCreating(false)}
          onCreated={(course) => {
            setCreating(false);
            setOpenId(course.id);
          }}
        />
      )}

      {renaming && (
        <RenameCourseDialog
          course={renaming}
          onCancel={() => setRenaming(null)}
          onRenamed={(course) => {
            setRenaming(null);
            tell(`Renamed to “${course.title}”`);
          }}
        />
      )}

      {deleting && (
        <ConfirmDialog
          title={isPublished(deleting) ? 'Delete this published course?' : 'Delete this course?'}
          confirmLabel="Delete course"
          danger
          onCancel={() => setDeleting(null)}
          onConfirm={confirmDelete}
        >
          <p>
            <strong>{deleting.title}</strong> will be deleted.{' '}
            {isPublished(deleting) && 'It’s published, so students lose it straight away, and their progress with it. '}
            {deleting.buyContractMade && deleting.buyContractId
              ? 'Its contract is deleted too. '
              : 'Its contracts stay as they are. '}
            This can’t be undone.
          </p>
        </ConfirmDialog>
      )}

      <CourseTestControls onCreated={(course) => tell(`“${course.title}” created, with its contract`)} />

      <div className="crs__notice-wrap" aria-live="polite">
        {notice && (
          <p className={`crs__notice ${notice.tone === 'error' ? 'crs__notice--error' : ''}`}>
            {notice.tone === 'error' ? <X size={16} aria-hidden="true" /> : <Check size={16} strokeWidth={3} aria-hidden="true" />}
            {notice.text}
          </p>
        )}
      </div>
    </div>
  );
}

// ⋯ on a card: Edit course, Rename, Copy link, then Delete. Closes on a
// click outside or Escape.
function CardMenu({ title, open, onOpenChange, onEdit, onRename, onCopy, onDelete }) {
  const wrap = useRef(null);
  const button = useRef(null);
  const menuId = useRef(`crs-menu-${Math.random().toString(36).slice(2)}`).current;

  useEffect(() => {
    if (!open) return undefined;
    const onDown = (e) => {
      if (!wrap.current?.contains(e.target)) onOpenChange(false);
    };
    const onKey = (e) => {
      if (e.key === 'Escape') {
        onOpenChange(false);
        button.current?.focus();
      }
    };
    document.addEventListener('mousedown', onDown);
    document.addEventListener('keydown', onKey);
    wrap.current?.querySelector('[role="menuitem"]')?.focus();
    return () => {
      document.removeEventListener('mousedown', onDown);
      document.removeEventListener('keydown', onKey);
    };
  }, [open]); // eslint-disable-line react-hooks/exhaustive-deps

  const onMenuKey = (e) => {
    if (e.key !== 'ArrowDown' && e.key !== 'ArrowUp') return;
    e.preventDefault();
    const items = [...wrap.current.querySelectorAll('[role="menuitem"]')];
    const at = items.indexOf(document.activeElement);
    items[(at + (e.key === 'ArrowDown' ? 1 : -1) + items.length) % items.length]?.focus();
  };

  return (
    <div className="crs-menu" ref={wrap}>
      <button
        ref={button}
        type="button"
        className="crs-icon-btn"
        aria-haspopup="menu"
        aria-expanded={open}
        aria-controls={open ? menuId : undefined}
        onClick={() => onOpenChange(!open)}
      >
        <MoreHorizontal size={18} aria-hidden="true" />
        <span className="sr-only">More for {title}</span>
      </button>
      {open && (
        <div className="crs-menu__list" id={menuId} role="menu" aria-label={`More for ${title}`} onKeyDown={onMenuKey}>
          <button type="button" role="menuitem" className="crs-menu__item" onClick={onEdit}>
            <Pencil size={16} aria-hidden="true" />
            Edit course
          </button>
          <button type="button" role="menuitem" className="crs-menu__item" onClick={onRename}>
            <Type size={16} aria-hidden="true" />
            Rename
          </button>
          <button type="button" role="menuitem" className="crs-menu__item" onClick={onCopy}>
            <Link2 size={16} aria-hidden="true" />
            Copy link
          </button>
          <div className="crs-menu__divider" role="separator" />
          <button type="button" role="menuitem" className="crs-menu__item crs-menu__item--danger" onClick={onDelete}>
            <Trash2 size={16} aria-hidden="true" />
            Delete
          </button>
        </div>
      )}
    </div>
  );
}

// "Create new course": just a working title, as TagMango's. Everything
// else (price, landing page, content) is on the course's page. The
// browser's own <dialog>: dims the page, keeps the keyboard inside,
// Escape closes. A click outside doesn't close it, so nothing typed is
// lost by a stray click. A title another course has can't be used
// (data/uniqueNames.js): it says so in red, and Continue stays disabled.
function CreateCourseDialog({ onCancel, onCreated }) {
  const ref = useRef(null);
  const [title, setTitle] = useState('');
  const [failed, setFailed] = useState(false);
  const taken = productNameTaken('course', title);
  const showTaken = useShownAfterPause(taken);
  const ready = title.trim().length > 0 && !taken;

  useEffect(() => {
    const dialog = ref.current;
    if (dialog && !dialog.open) dialog.showModal();
    return () => dialog?.open && dialog.close();
  }, []);

  const submit = (e) => {
    e.preventDefault();
    if (!ready) return;
    const course = createCourse({ title });
    if (!course) {
      setFailed(true);
      return;
    }
    onCreated(course);
  };

  return (
    <dialog
      ref={ref}
      className="crs-dialog"
      aria-labelledby="crs-create-title"
      onCancel={(e) => {
        e.preventDefault();
        onCancel();
      }}
    >
      <form className="crs-dialog__form" onSubmit={submit} noValidate>
        <div className="crs-dialog__top">
          <h2 className="crs-dialog__title" id="crs-create-title">
            Create new course
          </h2>
          <button type="button" className="crs-dialog__close" onClick={onCancel} aria-label="Close">
            <X size={18} aria-hidden="true" />
          </button>
        </div>

        <div className="crs-dialog__body">
          <div className="crs-dialog__intro">
            <span className="crs-dialog__icon" aria-hidden="true">
              <BookOpen size={26} />
            </span>
            <p className="crs-dialog__ask">How about a working title?</p>
            <p className="crs-dialog__help">It’s fine if you can’t think of a good one now. You can change it later.</p>
          </div>

          <div className="crs-field">
            <span className="crs-field__row">
              <label className="crs-field__label" htmlFor="crs-create-name">
                Title
              </label>
              <span className="crs-field__count">
                {title.length}/{COURSE_TITLE_MAX}
              </span>
            </span>
            <input
              id="crs-create-name"
              className={`crs-input ${taken ? NAME_TAKEN_CLASS : ''}`}
              value={title}
              maxLength={COURSE_TITLE_MAX}
              placeholder="e.g. AI Engineering Accelerator"
              autoComplete="off"
              aria-invalid={taken || undefined}
              aria-describedby={showTaken ? 'crs-create-taken' : undefined}
              onChange={(e) => {
                setTitle(e.target.value);
                setFailed(false);
              }}
              autoFocus // eslint-disable-line jsx-a11y/no-autofocus
            />
            <NameTaken id="crs-create-taken" show={showTaken} />
          </div>

          {failed && (
            <p className="crs-dialog__error" role="alert">
              We couldn’t create the course just now. Try again.
            </p>
          )}
        </div>

        <div className="crs-dialog__foot">
          <button type="submit" className="crs-btn crs-btn--primary crs-btn--wide" disabled={!ready}>
            Continue
          </button>
          {!title.trim() && <p className="crs-dialog__hint">Add a title to continue</p>}
        </div>
      </form>
    </dialog>
  );
}

// "Rename course": the title, as Create new course has it, with Cancel
// and Save. The words start selected, ready to type over. An empty title
// can't be saved; an unchanged one just closes. It renames the course's
// own contract too (syncContractTitle), as renaming on its page does.
// A title another course has can't be saved (its own current one can).
function RenameCourseDialog({ course, onCancel, onRenamed }) {
  const ref = useRef(null);
  const input = useRef(null);
  const [title, setTitle] = useState(course.title);
  const [failed, setFailed] = useState(false);
  const taken = nameKey(title) !== nameKey(course.title) && productNameTaken('course', title, { exceptId: course.id });
  const showTaken = useShownAfterPause(taken);
  const ready = title.trim().length > 0 && !taken;
  const live = isPublished(course);

  useEffect(() => {
    const dialog = ref.current;
    if (dialog && !dialog.open) dialog.showModal();
    input.current?.select();
    return () => dialog?.open && dialog.close();
  }, []);

  const submit = (e) => {
    e.preventDefault();
    if (!ready) return;
    const next = title.trim();
    if (next === course.title) {
      onCancel();
      return;
    }
    const saved = updateCourse(course.id, { title: next });
    if (!saved) {
      setFailed(true);
      return;
    }
    syncContractTitle(saved, saved.title);
    onRenamed(saved);
  };

  return (
    <dialog
      ref={ref}
      className="crs-dialog"
      aria-labelledby="crs-rename-title"
      onCancel={(e) => {
        e.preventDefault();
        onCancel();
      }}
    >
      <form className="crs-dialog__form" onSubmit={submit} noValidate>
        <div className="crs-dialog__top">
          <h2 className="crs-dialog__title" id="crs-rename-title">
            Rename course
          </h2>
          <button type="button" className="crs-dialog__close" onClick={onCancel} aria-label="Close">
            <X size={18} aria-hidden="true" />
          </button>
        </div>

        <div className="crs-dialog__body">
          <div className="crs-field">
            <span className="crs-field__row">
              <label className="crs-field__label" htmlFor="crs-rename-name">
                Title
              </label>
              <span className="crs-field__count">
                {title.length}/{COURSE_TITLE_MAX}
              </span>
            </span>
            <input
              ref={input}
              id="crs-rename-name"
              className={`crs-input ${taken ? NAME_TAKEN_CLASS : ''}`}
              value={title}
              maxLength={COURSE_TITLE_MAX}
              autoComplete="off"
              aria-invalid={taken || undefined}
              aria-describedby={[showTaken && 'crs-rename-taken', live && 'crs-rename-note'].filter(Boolean).join(' ') || undefined}
              onChange={(e) => {
                setTitle(e.target.value);
                setFailed(false);
              }}
            />
            <NameTaken id="crs-rename-taken" show={showTaken} />
          </div>

          {live && (
            <p className="crs-dialog__help crs__rename-note" id="crs-rename-note">
              Students and your landing page will show the new name straight away.
            </p>
          )}

          {failed && (
            <p className="crs-dialog__error" role="alert">
              We couldn’t rename it just now. Try again.
            </p>
          )}
        </div>

        <div className="crs-dialog__foot crs-dialog__foot--row">
          <button type="button" className="crs-btn crs-btn--quiet" onClick={onCancel}>
            Cancel
          </button>
          <button type="submit" className="crs-btn crs-btn--primary" disabled={!ready}>
            Save
          </button>
        </div>
      </form>
    </dialog>
  );
}
// ---------- Prototype controls: not part of the product ----------
// The same panel as on a batch's page (PrototypeControls.css).
// Create sample course makes, in one click, a published course (so its
// landing page's Buy now works straight away): the example course's title, landing page and curriculum
// (exampleCourse.js), each lesson with a short text so students can open
// it, and its own contract at ₹2,499 (₹4,999 before the discount), as
// its Pricing step makes one (CoursePricing.jsx). Deleting the course
// deletes that contract too, as for any course.
const OPEN_KEY = 'pagebuilder:courses-controls-open';

function createSampleCourse() {
  const ex = EXAMPLE_COURSE;
  // "… 2", "… 3" when a course already has its name; its contract gets the same name
  const title = numbered(ex.title, (t) => productNameTaken('course', t));
  const course = createCourse({ title });
  if (!course) return null;
  let ok = Boolean(
    updateCourse(course.id, {
      subtitle: ex.subtitle,
      description: ex.description,
      duration: ex.duration,
      outcomes: ex.outcomes,
      requirements: ex.requirements,
      audience: ex.audience,
    }),
  );
  for (const sec of ex.sections) {
    const added = ok && addSection(course.id);
    ok = Boolean(added && renameSection(course.id, added.section.id, sec.title));
    for (const les of sec.lessons) {
      const made = ok && addLesson(course.id, added.section.id, les.title);
      ok = Boolean(made && updateLesson(course.id, made.lesson.id, { content: { kind: 'text', html: `<p>${les.title}</p>` } }));
      if (!ok) break;
    }
    if (!ok) break;
  }
  const contract =
    ok &&
    createContract({
      title,
      description: descriptionText(ex.description),
      type: 'onetime',
      prices: [{ currency: 'INR', price: 4999, discount: 2499 }],
    });
  const priced = contract && updateCourse(course.id, { buyContractId: contract.id, buyContractMade: true, contractIds: [contract.id] });
  const saved = priced && publishCourse(course.id);
  if (!saved) {
    if (contract) deleteService(contract.id);
    deleteCourse(course.id);
    return null;
  }
  return saved;
}

function CourseTestControls({ onCreated }) {
  const [open, setOpen] = useState(() => {
    try {
      return sessionStorage.getItem(OPEN_KEY) === '1';
    } catch {
      return false;
    }
  });
  const [failed, setFailed] = useState(false);
  const toggle = () =>
    setOpen((o) => {
      try {
        sessionStorage.setItem(OPEN_KEY, o ? '0' : '1');
      } catch {
        // fine: it just won't be remembered
      }
      return !o;
    });

  return (
    <section className={`proto ${open ? 'proto--open' : ''}`} aria-label="Prototype controls">
      <button type="button" className="proto__head" aria-expanded={open} onClick={toggle}>
        <FlaskConical size={16} aria-hidden="true" />
        <span className="proto__title">Prototype controls</span>
        <span className="proto__tag">For testing, not part of the product</span>
        <ChevronDown size={16} className="proto__chevron" aria-hidden="true" />
      </button>
      {open && (
        <div className="proto__body">
          <div className="proto__row">
            <span className="proto__label">Courses</span>
            <div className="proto__controls">
              <button
                type="button"
                className="proto__btn"
                onClick={() => {
                  const course = createSampleCourse();
                  setFailed(!course);
                  if (course) onCreated(course);
                }}
              >
                Create sample course
              </button>
              <p className="proto__note">
                {failed
                  ? 'It couldn’t be saved just now. Try again.'
                  : 'A published course: landing page, 6 sections of lessons, and its own contract at ₹2,499.'}
              </p>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
