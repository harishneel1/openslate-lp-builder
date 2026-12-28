import { useEffect, useRef, useState } from 'react';
import { ArrowRight, ChevronRight, Image, Pencil, Play, PlayCircle, Plus, Trash2, Type, User, X } from 'lucide-react';
import { EXAMPLE_FOCUS_EVENT } from '../data/referenceAnnotations';
import { formatOf, reviewNeeds, reviewStarted } from '../data/reviews';
import { pageMediaOf } from '../data/heroMedia';
import { initials } from '../utils/initials';
import useStoredFile from '../utils/useStoredFile';
import googleIcon from '../assets/google-g.svg'; // Google's official "G" icon
import { ItemPicture } from './ItemsInput'; // and its boxes' styles (.items__…)
import ReviewMediaInput, { preloadMediaInput } from './ReviewMediaInput';
import './ReviewsInput.css';

const FORMATS = [
  { id: 'text', label: 'Text', about: 'Copy and paste what they wrote', icon: Type },
  { id: 'video', label: 'Video', about: 'Upload it, or paste a YouTube or Vimeo link', icon: PlayCircle },
  { id: 'picture', label: 'Picture', about: 'A screenshot from WhatsApp, Google or Instagram', icon: Image },
];
const TITLES = { text: 'Text review', video: 'Video review', picture: 'Picture review' };

const isFilled = (v) => String(v ?? '').trim() !== '';

let counter = 0;
const newId = () => `review-${Date.now()}-${counter++}`;

// Tells the example panel which part to highlight
const focusPart = (id) => window.dispatchEvent(new CustomEvent(EXAMPLE_FOCUS_EVENT, { detail: { fieldId: id } }));

// ------------------------------------------------------------
// "Add your reviews" (webinar setup and edit mode), one thing at a time:
//   1. one button, Add a review
//   2. Text, Video or Picture?
//   3. only that kind's boxes, then Done
// A finished review shows as a card, much as on their page, with Edit and
// Remove. Next waits while one is open (onBusy).
// What they type is saved as they go, so the page follows in edit mode, and
// a refresh halfway leaves a card that says what's missing. Cancel puts a
// review back as it was (a new one goes).
// ------------------------------------------------------------
export default function ReviewsInput({ question, answers, onChange, onBusy }) {
  const saved = answers[question.id];
  const list = Array.isArray(saved) ? saved : [];
  const [choosing, setChoosing] = useState(false);
  // The review being added or changed: { id, before (as it was; null: new) }
  const [open, setOpen] = useState(null);
  const [mediaBusy, setMediaBusy] = useState(null);
  const addRef = useRef(null);

  // Always onto the newest list: an upload finishes long after it started
  const newest = useRef(list);
  newest.current = list;
  const save = (next) => {
    newest.current = next;
    onChange(next);
  };
  const update = (id, patch) => save(newest.current.map((r) => (r.id === id ? { ...r, ...patch } : r)));

  const busy = mediaBusy ?? (open || choosing ? 'Press Done on this review to continue' : null);
  useEffect(() => {
    onBusy?.(busy);
  }, [busy]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => () => onBusy?.(null), []); // eslint-disable-line react-hooks/exhaustive-deps

  // Empty ones (older setups opened with two) never show
  const rows = list.filter((r) => reviewStarted(r) || r.id === open?.id);

  const start = (format) => {
    const review = { id: newId(), format, name: '', ...(format === 'text' ? { quote: '', before: '', after: '', photo: '' } : {}) };
    setChoosing(false);
    setOpen({ id: review.id, before: null });
    save([...newest.current.filter(reviewStarted), review]);
  };

  // Back to the list, with the button to add another in reach
  const close = () => {
    setOpen(null);
    setChoosing(false);
    focusPart(question.id);
    requestAnimationFrame(() => addRef.current?.focus({ preventScroll: true }));
  };
  const cancel = () => {
    const { id, before } = open;
    save(before ? newest.current.map((r) => (r.id === id ? before : r)) : newest.current.filter((r) => r.id !== id));
    close();
  };

  return (
    <div className="revs">
      {rows.length > 0 && (
        <ul className="revs__list">
          {rows.map((review) => (
            <li key={review.id}>
              {review.id === open?.id ? (
                <ReviewForm
                  review={review}
                  question={question}
                  isNew={!open.before}
                  busy={mediaBusy}
                  onBusy={setMediaBusy}
                  onUpdate={(patch) => update(review.id, patch)}
                  onDone={close}
                  onCancel={cancel}
                />
              ) : (
                <ReviewCard
                  review={review}
                  locked={Boolean(open || choosing)}
                  onEdit={() => setOpen({ id: review.id, before: review })}
                  onRemove={() => save(newest.current.filter((r) => r.id !== review.id))}
                />
              )}
            </li>
          ))}
        </ul>
      )}

      {choosing && <Chooser onPick={start} onCancel={close} />}

      {!open && !choosing && (
        <>
          {rows.length < (question.maxItems ?? Infinity) && (
            <button
              ref={addRef}
              type="button"
              className="items__add"
              onClick={() => setChoosing(true)}
            >
              <Plus size={16} aria-hidden="true" /> {rows.length ? 'Add another review' : 'Add a review'}
            </button>
          )}
        </>
      )}
    </div>
  );
}

// Below a few finished reviews, what just opened can start out of view
const bringIntoView = (el) => {
  el?.scrollIntoView({ block: 'nearest' });
};

function Chooser({ onPick, onCancel }) {
  const ref = useRef(null);
  useEffect(() => {
    ref.current?.focus({ preventScroll: true });
    bringIntoView(ref.current);
    preloadMediaInput().catch(() => {}); // the form tries again
  }, []);
  return (
    <div className="revs__card" ref={ref} tabIndex={-1} role="group" aria-label="What kind of review is it?">
      <div className="revs__head">
        <p className="revs__title">What kind of review is it?</p>
        <button type="button" className="items__remove" aria-label="Cancel" onClick={onCancel}>
          <X size={16} aria-hidden="true" />
        </button>
      </div>
      <div className="revs__kinds">
        {FORMATS.map(({ id, label, about, icon: Icon }) => (
          <button key={id} type="button" className="revs__kind" onClick={() => onPick(id)}>
            <Icon size={20} aria-hidden="true" />
            <span>
              <strong>{label}</strong>
              <small>{about}</small>
            </span>
            <ChevronRight size={18} aria-hidden="true" />
          </button>
        ))}
      </div>
    </div>
  );
}

function ReviewForm({ review, question, isNew, busy, onBusy, onUpdate, onDone, onCancel }) {
  const format = formatOf(review);
  const field = (id) => question.itemFields.find((f) => f.id === id);
  const media = review[`${format}Media`];
  const needs = reviewNeeds(review);
  const [tried, setTried] = useState(false); // pressed Done too early: says what's missing
  // The optional parts stay behind a link until they're wanted (or filled)
  const [shown, setShown] = useState({
    change: isFilled(review.before) || isFilled(review.after),
    thumb: Boolean(review.videoMedia?.image),
  });
  // Done stays in view as the form grows
  const ref = useRef(null);
  useEffect(() => {
    bringIntoView(ref.current);
  }, [Boolean(media), shown.change, shown.thumb]); // eslint-disable-line react-hooks/exhaustive-deps
  const show = (part) => setShown((s) => ({ ...s, [part]: true }));
  const box = (id, props) => (
    <Box key={id} field={field(id)} id={`${review.id}-${id}`} value={review[id]} onChange={(v) => onUpdate({ [id]: v })} {...props} />
  );

  return (
    <div ref={ref} className={`revs__card revs__card--${format}`} role="group" aria-label={TITLES[format]}>
      <p className="revs__title">{TITLES[format]}</p>

      {format === 'text' ? (
        <>
          <div className="items__person">
            <div className="items__picwrap" onPointerDownCapture={() => focusPart('photo')}>
              <ItemPicture
                name={review.name}
                photo={review.photo ?? ''}
                source={review.source ?? ''}
                onChange={({ photo, source }) => onUpdate({ photo, source })}
              />
            </div>
            <div className="items__person-fields">{box('name', { lead: true, pencil: true, autoFocus: isNew })}</div>
          </div>
          {box('quote', { pencil: true })}
          {/* Before → Now: one link until it's opened (or filled) */}
          {shown.change ? (
            <div className="items__pair">
              <div className="items__pair-cell">{box('before', { line: true, pencil: true })}</div>
              <span className="items__pair-arrow" aria-hidden="true">
                <ArrowRight size={14} strokeWidth={2.5} />
              </span>
              <div className="items__pair-cell">{box('after', { line: true, pencil: true })}</div>
            </div>
          ) : (
            <button type="button" className="items__group-link" onClick={() => show('change')}>
              <Plus size={14} aria-hidden="true" /> Add their before → after (recommended)
            </button>
          )}
        </>
      ) : (
        <>
          <ReviewMediaInput
            format={format}
            value={media}
            showThumb={shown.thumb}
            onChange={(value) => onUpdate({ [`${format}Media`]: value })}
            onBusy={onBusy}
          />
          {/* Whose it is, once there's something to put a name to */}
          {(media || isFilled(review.name)) && box('name', format === 'picture' ? { label: 'Name (optional)' } : {})}
          {format === 'video' && media && !shown.thumb && (
            <div className="revs__extras">
              <span>Optional:</span>
              <button type="button" onClick={() => show('thumb')}>
                Add a thumbnail
              </button>
            </div>
          )}
        </>
      )}

      {tried && (busy || needs) && (
        <p className="revs__problem" role="alert">
          {busy ?? `Add ${needs} first.`}
        </p>
      )}
      <div className="revs__actions">
        <button type="button" className="revs__cancel" onClick={onCancel}>
          Cancel
        </button>
        <button
          type="button"
          className="revs__done"
          aria-disabled={Boolean(busy || needs)}
          onClick={() => (busy || needs ? setTried(true) : onDone())}
        >
          Done
        </button>
      </div>
    </div>
  );
}

// One box with its label inside, as in ItemsInput. line: stays one line.
// lead: a little heavier (a text review's name). pencil: shows on hover and while typing
function Box({ field, id, value, onChange, label = field.label, line = false, lead = false, pencil = false, autoFocus = false }) {
  const Input = line ? 'input' : 'textarea';
  const ref = useRef(null);
  const focusAtEnd = () => {
    ref.current.focus();
    ref.current.setSelectionRange(ref.current.value.length, ref.current.value.length);
  };
  return (
    <div className="items__field">
      <div className={`items__box ${pencil ? '' : 'revs__box'}`} onClick={(e) => e.target === e.currentTarget && focusAtEnd()}>
        <label htmlFor={id} className="items__caption">
          {label}
        </label>
        <Input
          ref={ref}
          id={id}
          {...(line ? { type: 'text' } : { rows: 1 })}
          className={`items__input ${lead ? 'items__input--lead' : ''} ${line ? 'items__input--line' : ''}`}
          value={value ?? ''}
          maxLength={field.maxLength}
          placeholder={field.example ? `e.g. ${field.example}` : ''}
          autoFocus={autoFocus} // eslint-disable-line jsx-a11y/no-autofocus
          onChange={(e) => onChange(e.target.value.replace(/\n/g, ' '))}
          onFocus={() => focusPart(field.focusPart ?? field.id)}
          onKeyDown={(e) => e.key === 'Enter' && e.preventDefault()}
        />
        {pencil && (
          <button
            type="button"
            className="items__edit"
            aria-label={`Edit ${label.toLowerCase()}`}
            tabIndex={-1} // the box itself is already reachable with Tab
            onClick={focusAtEnd}
          >
            <Pencil size={15} aria-hidden="true" />
          </button>
        )}
      </div>
    </div>
  );
}

// A finished review. One left halfway (or whose file is gone) says so.
function ReviewCard({ review, locked, onEdit, onRemove }) {
  const format = formatOf(review);
  const needs = reviewNeeds(review);
  const media = format === 'text' ? null : pageMediaOf({ heroMedia: review[`${format}Media`] });
  const deleted = format !== 'text' && review[`${format}Media`] && !media;
  const name = isFilled(review.name) ? review.name : TITLES[format];

  return (
    <div className="revs__done-card">
      <div className="revs__who">
        {format === 'text' && (
          <span className="items__avatar revs__avatar" aria-hidden="true">
            <Avatar review={review} />
          </span>
        )}
        <div className="revs__names">
          <strong>{name}</strong>
          {format === 'text' && isFilled(review.before) && isFilled(review.after) && (
            <span>
              {review.before} → <b>{review.after}</b>
            </span>
          )}
        </div>
        {!locked && (
          <div className="revs__tools">
            <button type="button" className="items__remove" aria-label={`Edit ${name}`} onClick={onEdit}>
              <Pencil size={16} aria-hidden="true" />
            </button>
            <button type="button" className="items__remove" aria-label={`Remove ${name}`} onClick={onRemove}>
              <Trash2 size={16} aria-hidden="true" />
            </button>
          </div>
        )}
      </div>
      {format === 'text' && isFilled(review.quote) && <p className="revs__quote">“{review.quote}”</p>}
      {media && (format === 'video' ? <VideoShot media={media} /> : <PictureShot media={media} />)}
      {(needs || deleted) && (
        <p className="revs__missing">{needs ? `Still needs ${needs}` : 'This file was deleted from your Cloud Storage'}</p>
      )}
    </div>
  );
}

function Avatar({ review }) {
  if (isFilled(review.photo)) return <img src={review.photo} alt="" />;
  if (review.source === 'google') return <img className="revs__google" src={googleIcon} alt="" />;
  return initials(review.name) || <User size={20} />;
}

// Its thumbnail, or else the video's first moment. It plays on the page, not here
function VideoShot({ media }) {
  const file = useStoredFile(media.poster ? null : media.fileId);
  return (
    <div className="revs__video">
      {media.poster ? <img src={media.poster} alt="" /> : file && <video src={`${file}#t=0.1`} preload="metadata" muted playsInline />}
      <span aria-hidden="true">
        <Play size={18} fill="currentColor" />
      </span>
    </div>
  );
}

function PictureShot({ media }) {
  const file = useStoredFile(media.fileId);
  const src = file ?? media.src;
  return src ? <img className="revs__shot" src={src} alt="" /> : <p className="revs__quote">{media.name}</p>;
}
