import { Fragment, useEffect, useRef, useState } from 'react';
import { ArrowRight, GripVertical, ImagePlus, Pencil, Plus, RotateCcw, Sparkles, Trash2, User, X } from 'lucide-react';
import { getNextStepIdeas, getSuggestions } from '../data/mockSuggestions';
import { EXAMPLE_FOCUS_EVENT } from '../data/referenceAnnotations';
import { learnHeadingOf } from '../data/buildPageJson';
import { readPhoto } from '../utils/readPhoto';
import { initials } from '../utils/initials';
import googleIcon from '../assets/google-g.svg'; // Google's official "G" icon
import './SuggestionPicker.css'; // reuses .spick__panel, .spick__heading, .spick__cards, .spick__status, .spick__skeleton, .spick__bar, .spick__link
import BoldTextarea from './BoldTextarea';
import { withBold } from '../utils/highlight';
import './ItemsInput.css';

const isFilled = (v) => String(v ?? '').trim() !== '';
const same = (a, b) =>
  String(a ?? '').trim().toLowerCase() === String(b ?? '').trim().toLowerCase();

let counter = 0;
const newId = () => `item-${Date.now()}-${counter++}`;
const withId = (item) => ({ ...item, id: newId() });

// An empty card, and a check for one (every box empty)
const blankItem = (fields) => ({ ...Object.fromEntries(fields.map((f) => [f.id, ''])), id: newId() });
const isBlank = (item, fields) => fields.every((f) => !isFilled(item?.[f.id]));

// Puts the cursor at the end of a box's text
const focusAtEnd = (id) => {
  const box = document.getElementById(id);
  if (!box) return;
  box.focus();
  box.setSelectionRange(box.value.length, box.value.length);
};

// The round picture beside a reviewer's name. Shows, in order:
// their photo → the Google icon → their initials → a plain person icon.
// Clicking it opens a small menu: upload a photo, use the Google icon, remove.
// photo: data URL for now; the real app should upload it and save the link.
// source: 'google' when they chose the Google icon, otherwise ''.
// startOpen: opens with the menu showing (ReviewsInput's "Add their photo").
export function ItemPicture({ name, photo, source, startOpen = false, onChange }) {
  const [open, setOpen] = useState(startOpen);
  const [error, setError] = useState('');
  const wrapRef = useRef(null);
  const inputRef = useRef(null);

  const hasPhoto = isFilled(photo);
  const isGoogle = !hasPhoto && source === 'google';
  const letters = initials(name);

  // Closes on a click outside or Escape
  useEffect(() => {
    if (!open) return undefined;
    const onPointerDown = (e) => {
      if (!wrapRef.current?.contains(e.target)) setOpen(false);
    };
    const onKeyDown = (e) => {
      if (e.key === 'Escape') setOpen(false);
    };
    document.addEventListener('mousedown', onPointerDown);
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('mousedown', onPointerDown);
      document.removeEventListener('keydown', onKeyDown);
    };
  }, [open]);

  const handleFile = async (e) => {
    const file = e.target.files?.[0];
    e.target.value = ''; // lets them pick the same file again
    if (!file) return;

    try {
      setError('');
      onChange({ photo: await readPhoto(file), source: '' });
    } catch (err) {
      setError(err.message);
    }
  };

  const choose = (patch) => {
    setError('');
    onChange(patch);
    setOpen(false);
  };

  let label;
  if (hasPhoto) label = 'Photo added. Change picture';
  else if (isGoogle) label = 'Google icon. Change picture';
  else label = 'Add a picture';

  return (
    <div className="items__picture" ref={wrapRef}>
      <button
        type="button"
        className={`items__avatar ${isGoogle ? 'items__avatar--icon' : ''}`}
        aria-label={label}
        aria-expanded={open}
        onClick={() => setOpen((o) => !o)}
      >
        {hasPhoto ? (
          <img src={photo} alt="" />
        ) : isGoogle ? (
          <img src={googleIcon} alt="" />
        ) : letters ? (
          <span className="items__avatar-letters">{letters}</span>
        ) : (
          <User size={22} />
        )}
      </button>

      <button
        type="button"
        className="items__picture-link"
        aria-hidden="true"
        tabIndex={-1} // the circle above does the same thing
        onClick={() => setOpen((o) => !o)}
      >
        {hasPhoto || isGoogle ? 'Change' : 'Add picture'}
      </button>

      {open && (
        <div className="items__menu" role="menu">
          <button
            type="button"
            role="menuitem"
            className="items__menu-item"
            onClick={() => {
              setOpen(false);
              inputRef.current?.click();
            }}
          >
            <ImagePlus size={16} /> {hasPhoto ? 'Upload a different photo' : 'Upload a photo'}
          </button>
          {!isGoogle && (
            <button
              type="button"
              role="menuitem"
              className="items__menu-item"
              onClick={() => choose({ photo: '', source: 'google' })}
            >
              <img className="items__menu-icon" src={googleIcon} alt="" /> Use Google icon
            </button>
          )}
          {(hasPhoto || isGoogle) && (
            <button
              type="button"
              role="menuitem"
              className="items__menu-item items__menu-item--danger"
              onClick={() => choose({ photo: '', source: '' })}
            >
              <Trash2 size={16} /> Remove picture
            </button>
          )}
        </div>
      )}

      <input ref={inputRef} type="file" accept="image/*" hidden onChange={handleFile} />
      {error && <span className="items__picture-error" role="alert">{error}</span>}
    </div>
  );
}

// A list the creator edits: learnings, personas, reviews, FAQs.
// With suggest: true, AI ideas sit below to add, and a first visit opens
// with one empty card to fill in. Nothing is ever put in the list for them.
// minItems only decides when Next unlocks (see QuestionFlow). startItems sets
// how many empty cards a first visit opens with (reviews start with 2).
// With suggest: false (reviews) it's a plain list.
// Each card is numbered by its place in the list ("Point 1", "Point 2"),
// using itemLabel; removing one renumbers the rest.
// A list with a picture field (reviews) shows the picture beside the fields
// marked besidePicture (name, who they are); the rest go full width below.
// The heading above the learning steps (question.headingBox): shown
// written, with an Edit button that turns it into a box (Save / Cancel).
// Until they edit it, it's built for them (learnHeadingOf: the method
// their headline names, the step count, the length), so it keeps up as
// steps change. Once edited it's theirs (learnHeading); "Use the
// automatic heading" goes back.
function LearnHeadingInput({ answers, onChange }) {
  const own = String(answers.learnHeading ?? '').trim();
  const automatic = learnHeadingOf({ ...answers, learnHeading: '' });
  const shown = own || automatic;
  const [draft, setDraft] = useState(null); // text while editing, else null

  const save = () => {
    const text = String(draft ?? '').trim();
    // Empty, or the automatic text unchanged, keeps it automatic
    onChange(text === '' || text === automatic ? '' : text, 'learnHeading');
    setDraft(null);
  };

  return (
    <div className="items__heading">
      <span className="items__heading-label">Section heading</span>
      {draft === null ? (
        <div className="items__heading-row">
          <p className="items__heading-text">{shown}</p>
          <button type="button" className="items__heading-edit" onClick={() => setDraft(shown)}>
            <Pencil size={14} /> Edit
          </button>
        </div>
      ) : (
        <>
          <textarea
            className="qinput__text items__heading-input"
            rows={2}
            value={draft}
            maxLength={100}
            autoFocus
            onChange={(e) => setDraft(e.target.value.replace(/\n/g, ' '))}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                e.preventDefault();
                save();
              }
              if (e.key === 'Escape') setDraft(null);
            }}
          />
          <div className="items__heading-actions">
            <button type="button" className="items__heading-save" onClick={save}>
              Save
            </button>
            <button type="button" className="spick__link" onClick={() => setDraft(null)}>
              Cancel
            </button>
          </div>
        </>
      )}
      {own && draft === null && (
        <button type="button" className="spick__link items__heading-link" onClick={() => onChange('', 'learnHeading')}>
          <RotateCcw size={14} /> Use the automatic heading
        </button>
      )}
    </div>
  );
}

// Ideas for one step only: the next empty one (question.ideasPerStep).
// "Ideas for step 3" is built from the steps already written, in order, so
// what it offers follows on from them. Tapping one fills the first empty
// card (or adds a card), and the box moves on to the step after it.
// Deleting or reordering steps changes what's "above", so it asks again.
// One call per change: waits for typing to pause, and remembers answers
// for a list it has already seen (going back after an undo costs nothing).
function StepIdeas({ answers, steps, slot, mainField, fields, onAdd, paused }) {
  const filled = steps.filter((s) => isFilled(s[mainField]));
  // What the ideas depend on: the slot, and the step titles in order
  const key = `${slot}|${filled.map((s) => String(s[mainField]).trim().toLowerCase()).join('|')}`;

  const cache = useRef(new Map()); // key → { status, items }
  const [, setTick] = useState(0);
  const rerender = () => setTick((t) => t + 1);
  const [askedKey, setAskedKey] = useState(null);

  // Waits for typing (and dragging) to settle before asking
  useEffect(() => {
    if (paused) return undefined;
    const t = setTimeout(() => setAskedKey(key), cache.current.has(key) ? 0 : 700);
    return () => clearTimeout(t);
  }, [key, paused]);

  const ask = (k) => {
    cache.current.set(k, { status: 'loading', items: [] });
    rerender();
    getNextStepIdeas(answers, filled, slot)
      .then(({ items }) => cache.current.set(k, { status: 'ready', items: items.map(withId) }))
      .catch(() => cache.current.set(k, { status: 'error', items: [] }))
      .finally(rerender);
  };

  useEffect(() => {
    if (askedKey && !cache.current.has(askedKey)) ask(askedKey);
  }, [askedKey]); // eslint-disable-line react-hooks/exhaustive-deps

  // Until the new ask settles, show loading rather than ideas for an older list
  const entry = askedKey === key ? cache.current.get(key) : null;
  const status = entry?.status ?? 'loading';
  // Never offer something they already have (they may have typed it themselves)
  const ideas = (entry?.items ?? []).filter((idea) => !steps.some((s) => same(s[mainField], idea[mainField])));

  return (
    <div className="spick__panel items__pool" role="group" aria-label={`Ideas for step ${slot}`} aria-busy={status === 'loading'}>
      <p className="spick__heading">
        <Sparkles size={18} /> Ideas for step {slot}
      </p>
      <p className="items__pool-sub">
        {filled.length === 0
          ? 'Based on your topic and their problems. Tap one to add it.'
          : 'These follow on from the steps you have so far. Tap one to add it.'}
      </p>

      <div className="spick__cards">
        {status === 'loading' &&
          [0, 1, 2].map((i) => (
            <div key={`sk-${i}`} className="spick__skeleton items__skeleton">
              <div className="spick__bar" />
              <div className="spick__bar spick__bar--short" />
            </div>
          ))}

        {status === 'ready' &&
          ideas.map((idea) => (
            <button key={idea.id} type="button" className="items__idea" onClick={() => onAdd(idea)}>
              <span className="items__idea-body">
                <span className="items__idea-title">{idea[fields[0].id]}</span>
                {fields.slice(1).map((f) =>
                  isFilled(idea[f.id]) ? (
                    <span key={f.id} className="items__idea-text">{idea[f.id]}</span>
                  ) : null
                )}
              </span>
              <span className="items__idea-add">
                <Plus size={14} /> Add as step {slot}
              </span>
            </button>
          ))}
      </div>

      {status === 'ready' && ideas.length === 0 && (
        <p className="items__note">No more ideas for this step. Add your own above.</p>
      )}

      {status === 'error' && (
        <p className="items__note items__pool-error">
          We couldn't write ideas right now. You can still add your own above.{' '}
          <button type="button" className="spick__link items__retry" onClick={() => ask(key)}>
            <RotateCcw size={14} /> Try again
          </button>
        </p>
      )}
    </div>
  );
}

export default function ItemsInput({ question, answers, onChange }) {
  const {
    id: questionId,
    itemFields,
    mainField,
    maxItems = Infinity,
    suggest,
    suggestLabel = 'ideas',
    itemLabel = 'Item', // what one card is called: "Point", "Review"
  } = question;

  const list = Array.isArray(answers[questionId]) ? answers[questionId] : [];
  // hidden: kept on older items, never asked for (a review's "Who they are")
  const fields = itemFields.filter((f) => f.type !== 'image' && !f.hidden);
  const photoField = itemFields.find((f) => f.type === 'image'); // optional picture per item
  const besideFields = photoField ? fields.filter((f) => f.besidePicture) : [];
  // Fields with `group` sit side by side behind one optional link
  // (a review's Before → Now), opened per item
  const belowFields = fields.filter((f) => !besideFields.includes(f) && !f.group);
  const groupFields = fields.filter((f) => f.group);
  const [openGroups, setOpenGroups] = useState(() => new Set());
  const groupOpen = (item) => openGroups.has(item.id) || groupFields.some((f) => isFilled(item[f.id]));

  // Tells the example panel which part to highlight (focusPart, else the field id)
  const focusPart = (id) => window.dispatchEvent(new CustomEvent(EXAMPLE_FOCUS_EVENT, { detail: { fieldId: id } }));

  // One empty card on the first visit; coming back keeps their list
  const [firstVisit] = useState(answers[questionId] === undefined);

  const [pool, setPool] = useState([]);
  const [status, setStatus] = useState(suggest && !question.ideasPerStep ? 'loading' : 'off'); // 'loading' | 'ready' | 'error' | 'off'
  const [hasMore, setHasMore] = useState(false);
  const [nextBatch, setNextBatch] = useState(2);
  const [loadingMore, setLoadingMore] = useState(false);
  const focusId = useRef(null); // the item to focus after "Add your own"

  // First load: 2 batches (6 ideas), all shown under "More ideas".
  // None go into the list on their own.
  useEffect(() => {
    // A first visit opens with a single empty card to fill in
    // startItems: how many empty cards a first visit opens with (reviews: 2)
    if (firstVisit && (suggest || question.startItems)) {
      onChange(Array.from({ length: question.startItems ?? 1 }, () => blankItem(fields)));
    }
    if (!suggest || question.ideasPerStep) return;
    let cancelled = false;

    Promise.allSettled([
      getSuggestions(questionId, answers, 0),
      getSuggestions(questionId, answers, 1),
    ]).then(([a, b]) => {
      if (cancelled) return;
      const ideas = [a, b]
        .filter((r) => r.status === 'fulfilled')
        .flatMap((r) => r.value.items)
        .map(withId);

      if (!ideas.length) {
        setStatus('error');
        return;
      }

      setPool(ideas);
      setHasMore(b.status === 'fulfilled' && b.value.hasMore);
      setStatus('ready');
    });

    return () => {
      cancelled = true;
    };
  }, [questionId]); // eslint-disable-line react-hooks/exhaustive-deps

  const showMore = () => {
    setLoadingMore(true);
    getSuggestions(questionId, answers, nextBatch)
      .then(({ items, hasMore: more }) => {
        setPool((p) => [...p, ...items.map(withId)]);
        setHasMore(more);
        setNextBatch((n) => n + 1);
      })
      .catch(() => setHasMore(false))
      .finally(() => setLoadingMore(false));
  };

  // ---------- List edits ----------
  const atMax = list.length >= maxItems;

  // patch: the fields to change, e.g. { name: 'Priya' } or { photo: '', source: 'google' }
  const updateItem = (id, patch) => {
    onChange(list.map((item) => (item.id === id ? { ...item, ...patch } : item)));
  };

  const removeItem = (id) => onChange(list.filter((item) => item.id !== id));

  // ---------- Reorder (question.ideasPerStep: the learning steps) ----------
  // Drag the grip to move a step; it swaps with a neighbour once the
  // pointer passes that neighbour's middle. Works with mouse and touch.
  // Arrow Up / Down on the grip moves it one place, for the keyboard.
  const listRef = useRef(null);
  const [dragId, setDragId] = useState(null);

  const moveItem = (from, to) => {
    if (to < 0 || to >= list.length || from === to) return;
    const next = [...list];
    const [moved] = next.splice(from, 1);
    next.splice(to, 0, moved);
    onChange(next);
  };

  const onGripMove = (e) => {
    if (!dragId) return;
    const cards = [...(listRef.current?.querySelectorAll('[data-item-id]') ?? [])];
    const at = cards.findIndex((c) => c.dataset.itemId === dragId);
    if (at === -1) return;
    const mid = (el) => {
      const r = el.getBoundingClientRect();
      return r.top + r.height / 2;
    };
    if (at > 0 && e.clientY < mid(cards[at - 1])) moveItem(at, at - 1);
    else if (at < cards.length - 1 && e.clientY > mid(cards[at + 1])) moveItem(at, at + 1);
  };

  const gripProps = (item, index) => ({
    type: 'button',
    className: 'items__grip',
    'aria-label': `Move ${itemLabel.toLowerCase()} ${index + 1}. Drag, or use the arrow keys.`,
    onPointerDown: (e) => {
      e.preventDefault();
      e.currentTarget.setPointerCapture(e.pointerId);
      setDragId(item.id);
    },
    onPointerMove: onGripMove,
    onPointerUp: () => setDragId(null),
    onPointerCancel: () => setDragId(null),
    onKeyDown: (e) => {
      if (e.key !== 'ArrowUp' && e.key !== 'ArrowDown') return;
      e.preventDefault();
      moveItem(index, e.key === 'ArrowUp' ? index - 1 : index + 1);
      // Keep focus on the grip that moved
      requestAnimationFrame(() =>
        listRef.current?.querySelector(`[data-item-id="${item.id}"] .items__grip`)?.focus()
      );
    },
  });

  const addOwn = () => {
    if (atMax) return;
    const item = blankItem(fields);
    focusId.current = item.id;
    onChange([...list, item]);
  };

  // Fills the first empty card if there is one; otherwise adds a new card
  const hasBlank = list.some((item) => isBlank(item, fields));

  const addIdea = (idea) => {
    const blankAt = list.findIndex((item) => isBlank(item, fields));
    if (blankAt !== -1) {
      onChange(list.map((item, i) => (i === blankAt ? withId(idea) : item)));
      return;
    }
    if (atMax) return;
    onChange([...list, withId(idea)]);
  };

  // Ideas already in the list are hidden; removing one brings it back
  const ideas = pool.filter((idea) => !list.some((item) => same(item[mainField], idea[mainField])));

  // compact (problems): each item is one box, no header or label:
  // "01" on the left, their words, × on the right. A field with bold: true
  // lets them make words bold (BoldTextarea), saved as `${id}Bold`.
  const renderCompact = (item, index) => {
    const f = fields[0];
    const boxId = `${item.id}-${f.id}`;
    const boxProps = {
      id: boxId,
      rows: 1,
      className: 'items__input items__input--row',
      maxLength: f.maxLength,
      placeholder: f.example ? `e.g. ${f.example}` : '',
      'aria-label': `${itemLabel} ${index + 1}`,
      onFocus: () => focusPart(f.focusPart ?? f.id),
      onKeyDown: (e) => e.key === 'Enter' && e.preventDefault(),
    };
    const focusRef = (el) => {
      if (el && focusId.current === item.id) {
        el.focus();
        focusId.current = null;
      }
    };
    return (
      <div key={item.id} className="items__row" onClick={(e) => e.target === e.currentTarget && focusAtEnd(boxId)}>
        <span className="items__num" aria-hidden="true">{String(index + 1).padStart(2, '0')}</span>
        <div className="items__row-text">
          {f.bold ? (
            <BoldTextarea
              {...boxProps}
              boxRef={focusRef}
              value={item[f.id] ?? ''}
              phrases={item[`${f.id}Bold`]}
              onChange={(text, phrases) => updateItem(item.id, { [f.id]: text, [`${f.id}Bold`]: phrases })}
            />
          ) : (
            <textarea
              {...boxProps}
              ref={focusRef}
              value={item[f.id] ?? ''}
              onChange={(e) => updateItem(item.id, { [f.id]: e.target.value.replace(/\n/g, ' ') })}
            />
          )}
        </div>
        <button
          type="button"
          className="items__remove items__row-remove"
          aria-label={`Remove ${itemLabel.toLowerCase()} ${index + 1}`}
          onClick={() => removeItem(item.id)}
        >
          <X size={16} />
        </button>
      </div>
    );
  };

  // One box with its label tucked inside at the top ("Who they are"),
  // their text under it, and "e.g. …" as the hint while it's empty.
  // The first field is a little heavier and gets the cursor after "Add your own".
  const renderField = (item, f) => {
    const isFirst = f.id === fields[0].id;
    const boxId = `${item.id}-${f.id}`;
    return (
      <div key={f.id} className="items__field">
        {/* Clicking the box's padding also puts the cursor in it */}
        <div
          className="items__box"
          onClick={(e) => e.target === e.currentTarget && focusAtEnd(boxId)}
        >
          <label htmlFor={boxId} className="items__caption">{f.label}</label>
          {/* Side-by-side fields (a review's Before → Now) stay one line,
              so both boxes keep the same height; long text scrolls inside */}
          {(() => {
            const Box = f.group ? 'input' : 'textarea';
            return (
          <Box
            id={boxId}
            {...(f.group ? { type: 'text' } : { rows: 1 })}
            className={`items__input ${isFirst ? 'items__input--lead' : ''} ${f.group ? 'items__input--line' : ''}`}
            value={item[f.id] ?? ''}
            maxLength={f.maxLength}
            placeholder={f.example ? `e.g. ${f.example}` : ''}
            ref={(el) => {
              if (el && isFirst && focusId.current === item.id) {
                el.focus();
                focusId.current = null;
              }
            }}
            onChange={(e) => updateItem(item.id, { [f.id]: e.target.value.replace(/\n/g, ' ') })}
            onFocus={() => focusPart(f.focusPart ?? f.id)}
            onKeyDown={(e) => e.key === 'Enter' && e.preventDefault()}
          />
            );
          })()}
          {/* Shows on hover and while typing */}
          <button
            type="button"
            className="items__edit"
            aria-label={`Edit ${f.label.toLowerCase()}`}
            tabIndex={-1} // the box itself is already reachable with Tab
            onClick={() => focusAtEnd(boxId)}
          >
            <Pencil size={15} />
          </button>
        </div>
      </div>
    );
  };

  return (
    <div className="items">
      {question.headingBox && <LearnHeadingInput answers={answers} onChange={onChange} />}

      {/* ---------- Their list ---------- */}
      {list.length > 0 && (
        <div ref={listRef} className={`items__list ${question.compact ? 'items__list--compact' : ''}`}>
          {fields[0].bold && (
            <p className="items__bold-tip">
              <span className="items__bold-tip-b" aria-hidden="true">B</span>
              Select a few words and tap Bold to make them stand out, like on the page.
            </p>
          )}
          {list.map((item, index) => question.compact ? renderCompact(item, index) : (
            <div
              key={item.id}
              data-item-id={item.id}
              className={`items__card ${dragId === item.id ? 'items__card--dragging' : ''}`}
            >
              {/* "Person 1" on the left, × on the right */}
              <div className="items__card-head">
                <span className="items__card-title">
                  {question.ideasPerStep && list.length > 1 && (
                    <button {...gripProps(item, index)}>
                      <GripVertical size={16} />
                    </button>
                  )}
                  {itemLabel} {index + 1}
                </span>
                <button
                  type="button"
                  className="items__remove"
                  aria-label={`Remove ${itemLabel.toLowerCase()} ${index + 1}`}
                  onClick={() => removeItem(item.id)}
                >
                  <X size={16} />
                </button>
              </div>

              {/* Reviews: picture on the left, name and who they are beside it */}
              {photoField && (
                <div className="items__person">
                  <div className="items__picwrap" onPointerDownCapture={() => focusPart('photo')}>
                  <ItemPicture
                    name={item[(besideFields[0] ?? fields[0]).id]}
                    photo={item[photoField.id] ?? ''}
                    source={item.source ?? ''}
                    onChange={(patch) =>
                      updateItem(item.id, {
                        [photoField.id]: patch.photo,
                        source: patch.source,
                      })
                    }
                  />
                  </div>
                  {besideFields.length > 0 && (
                    <div className="items__person-fields">
                      {besideFields.map((f) => renderField(item, f))}
                    </div>
                  )}
                </div>
              )}

              {belowFields.map((f) => renderField(item, f))}

              {/* Before → Now: one link until it's opened (or filled) */}
              {groupFields.length > 0 &&
                (groupOpen(item) ? (
                  <div className="items__pair">
                    {groupFields.map((f, i) => (
                      <Fragment key={f.id}>
                        {/* A round arrow badge in its own column between the boxes */}
                        {i > 0 && (
                          <span className="items__pair-arrow" aria-hidden="true">
                            <ArrowRight size={14} strokeWidth={2.5} />
                          </span>
                        )}
                        <div className="items__pair-cell">{renderField(item, f)}</div>
                      </Fragment>
                    ))}
                  </div>
                ) : (
                  <button
                    type="button"
                    className="items__group-link"
                    onClick={() => {
                      setOpenGroups((s) => new Set(s).add(item.id));
                      focusPart(groupFields[0].focusPart ?? groupFields[0].id);
                    }}
                  >
                    <Plus size={14} /> {question.groupLink ?? 'Add more'}
                  </button>
                ))}
            </div>
          ))}
        </div>
      )}

      {list.length === 0 && question.emptyText && (
        <p className="items__empty">{question.emptyText}</p>
      )}

      <button type="button" className="items__add" onClick={addOwn} disabled={atMax}>
        <Plus size={16} /> {question.addLabel ?? 'Add your own'}
      </button>
      {atMax && <p className="items__note">{maxItems} is the most for this section.</p>}
      {/* listNote(list): a screen's own nudge about the list (reviews: add one more to make pairs) */}
      {!atMax && question.listNote?.(list) && <p className="items__note">{question.listNote(list)}</p>}

      {/* ---------- Ideas for the next step (learning steps) ---------- */}
      {/* The slot is the first empty card, else the next new one. Hidden once
          every card is filled and the list is full. */}
      {suggest && question.ideasPerStep && (hasBlank || !atMax) && (
        <StepIdeas
          answers={answers}
          steps={list}
          slot={(hasBlank ? list.findIndex((item) => isBlank(item, fields)) : list.length) + 1}
          mainField={mainField}
          fields={fields}
          onAdd={addIdea}
          paused={dragId !== null}
        />
      )}

      {/* ---------- More ideas ---------- */}
      {status === 'error' && (
        <p className="items__note">
          We couldn't draft these right now. Add your own above.
        </p>
      )}

      {status === 'ready' && (ideas.length > 0 || hasMore) && (
        <div className="spick__panel items__pool" role="group" aria-label="More ideas">
          <p className="spick__heading">
            <Sparkles size={18} /> More ideas from your answers. Tap one to add it.
          </p>

          <div className="spick__cards">
            {ideas.map((idea) => (
              <button
                key={idea.id}
                type="button"
                className="items__idea"
                disabled={atMax && !hasBlank}
                onClick={() => addIdea(idea)}
              >
                <span className="items__idea-body">
                  <span className={`items__idea-title ${fields[0].bold ? 'items__idea-title--plain' : ''}`}>
                    {fields[0].bold ? withBold(idea[fields[0].id], idea[`${fields[0].id}Bold`], 'items__idea-bold') : idea[fields[0].id]}
                  </span>
                  {fields.slice(1).map((f) =>
                    isFilled(idea[f.id]) ? (
                      <span key={f.id} className="items__idea-text">{idea[f.id]}</span>
                    ) : null
                  )}
                </span>
                <span className="items__idea-add">
                  <Plus size={14} /> Add
                </span>
              </button>
            ))}

            {loadingMore &&
              [0, 1, 2].map((i) => (
                <div key={`more-${i}`} className="spick__skeleton items__skeleton">
                  <div className="spick__bar" />
                  <div className="spick__bar spick__bar--short" />
                </div>
              ))}
          </div>

          {hasMore && (
            <div className="spick__links">
              <button
                type="button"
                className="spick__link spick__more"
                disabled={loadingMore}
                onClick={showMore}
              >
                <Plus size={14} /> Show 3 more
              </button>
            </div>
          )}
        </div>
      )}

      {/* Ideas still loading under their list */}
      {status === 'loading' && (
        <p className="spick__status">
          <Sparkles size={15} /> Writing more {suggestLabel}…
        </p>
      )}
    </div>
  );
}