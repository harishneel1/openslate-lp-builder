import UrgencyInput from './UrgencyInput';
import { useEffect, useRef, useState } from 'react';
import { ChevronDown, Lock, Plus, Upload, User, X } from 'lucide-react';
import { EXAMPLE_FOCUS_EVENT } from '../data/referenceAnnotations';
import './QuestionInput.css';
import SuggestionPicker from './SuggestionPicker';
import ItemsInput from './ItemsInput';
import ReviewsInput from './ReviewsInput';
import NumbersField from './NumbersField';
import TidyTextField from './TidyTextField';
import { defaultCtaLabel } from '../data/webinarQuestions';
import { readPhoto } from '../utils/readPhoto';
import RambleInput from './RambleInput';
import HeadlinePicker from './HeadlinePicker';
import HeroMediaInput from './HeroMediaInput';
import HandleInput from './HandleInput';
import OfferTypeInput from './OfferTypeInput';
import CallDetailsInput, { PriceWithDiscount } from './CallDetailsInput';
import CallAboutInput from './CallAboutInput';
import PriceExample from './PriceExample';
import WeeklyHoursInput from './WeeklyHoursInput';
import ServiceSummaryInput from './ServiceSummaryInput';
import CalendarConnectInput from './CalendarConnectInput';
import { TestimonialsInput, TrackRecordInput } from './TrustInput';
import QuestionsInput from './QuestionsInput';
import DatePicker from './DatePicker';
import TimePicker from './TimePicker';
import { questionsOf } from '../data/callQuestions';

const CTA_MAX = 25;

// Button text field under the free/paid choice, always visible.
// Shows the default for Free/Paid until they write their own.
// Only saved as ctaLabel once they change it.
function ButtonTextLine({ pricing, answers, onChange }) {
  const fallback = defaultCtaLabel(pricing);
  const custom = String(answers.ctaLabel ?? '').trim();

  const [draft, setDraft] = useState(custom || fallback);

  // Switching Free/Paid updates the box too, unless they wrote their own
  useEffect(() => {
    if (!custom) setDraft(fallback);
  }, [fallback]); // eslint-disable-line react-hooks/exhaustive-deps

  const handleType = (e) => {
    const text = e.target.value;
    setDraft(text);
    // Typing the default back counts as "no custom text"
    onChange(text.trim() === fallback ? '' : text, 'ctaLabel');
  };

  // An empty box falls back to the default when they leave it
  const handleBlur = () => {
    if (!draft.trim()) setDraft(fallback);
  };

  const useDefault = () => {
    setDraft(fallback);
    onChange('', 'ctaLabel');
  };

  // Paid: the page button adds " for ₹49" (what they pay, after any
  // discount). It shows joined to the box as a locked grey block, so the
  // field reads like the button. Only the words are editable.
  const paid = pricing === 'Paid';
  const pay = Number(answers.price) || 0;
  const suffix = paid ? `for ${pay > 0 ? `₹${pay.toLocaleString('en-IN')}` : '₹…'}` : null;

  return (
    <label className="qinput__field qinput__cta-text">
      <span className="qinput__label">Button text</span>
      {suffix ? (
        // Two joined parts: their words (editable), then the price in a
        // grey block with a lock, like the ₹ beside the price box
        <span className="qinput__cta-group">
          <input
            className="qinput__text qinput__cta-input qinput__cta-words"
            value={draft}
            maxLength={CTA_MAX}
            placeholder={fallback}
            onChange={handleType}
            onBlur={handleBlur}
            aria-describedby="cta-price"
          />
          <span id="cta-price" className="qinput__cta-price" title="Added from your price">
            <Lock size={13} aria-hidden="true" /> {suffix}
          </span>
        </span>
      ) : (
        <input
          className="qinput__text qinput__cta-input"
          value={draft}
          maxLength={CTA_MAX}
          placeholder={fallback}
          onChange={handleType}
          onBlur={handleBlur}
        />
      )}
      <span className="qinput__cta-under">
        {custom ? (
          <button type="button" className="qinput__change" onClick={useDefault}>
            Use the default
          </button>
        ) : (
          <span />
        )}
        <span className="qinput__count">{draft.length}/{CTA_MAX}</span>
      </span>
    </label>
  );
}

// error: message from the question's validate(). It shows once they've
// pasted, left the box or pressed Enter, not while they're still typing.
function TextInput({ question, value, onChange, onSubmit, error = null }) {
  const { maxLength, example, inputMode } = question;
  const [checked, setChecked] = useState(false);
  const showError = checked && error;
  const errorId = `${question.id}-error`;

  return (
    <div className="qinput">
      <input
        autoFocus
        className={`qinput__text ${showError ? 'qinput__text--error' : ''}`}
        value={value}
        maxLength={maxLength}
        inputMode={inputMode}
        spellCheck={inputMode === 'url' ? false : undefined}
        autoCapitalize={inputMode === 'url' ? 'off' : undefined}
        placeholder={example ? `e.g. ${example}` : ''}
        aria-label={question.question}
        aria-invalid={showError ? true : undefined}
        aria-describedby={showError ? errorId : undefined}
        onChange={(e) => onChange(e.target.value)}
        onPaste={() => setChecked(true)}
        onBlur={() => setChecked(true)}
        onKeyDown={(e) => {
          if (e.key !== 'Enter') return;
          setChecked(true);
          onSubmit();
        }}
      />
      {showError && (
        <p id={errorId} className="qinput__error qinput__text-error" role="alert">
          {error}
        </p>
      )}
      {maxLength && (
        <span className="qinput__count">
          {value.length}/{maxLength}
        </span>
      )}
      {/* Short how-to for people who haven't set things up yet (e.g. their group). Closed until they ask. */}
      {question.setupSteps && (
        <details className="qinput__setup">
          <summary className="qinput__setup-toggle">
            {question.setupTitle ?? 'Need help?'}
            <ChevronDown size={16} className="qinput__setup-chevron" aria-hidden="true" />
          </summary>
          <ol className="qinput__setup-steps">
            {question.setupSteps.map((step) => (
              <li key={step}>{step}</li>
            ))}
          </ol>
        </details>
      )}
    </div>
  );
}

// Rupee amount: digits only, ₹ shown inside the box
function NumberInput({ question, value, answers, onChange, onSubmit }) {
  const { example, mustExceed } = question;
  const floor = mustExceed ? Number(answers[mustExceed]) || 0 : 0;
  const tooLow = floor > 0 && String(value).trim() !== '' && Number(value) <= floor;

  return (
    <div className="qinput">
      <div className="qinput__money">
        <span className="qinput__currency" aria-hidden="true">₹</span>
        <input
          autoFocus
          inputMode="numeric"
          aria-label={question.question}
          className="qinput__text qinput__money-input"
          value={value}
          maxLength={6}
          onChange={(e) => onChange(e.target.value.replace(/\D/g, '').replace(/^0+/, ''))}
          onKeyDown={(e) => e.key === 'Enter' && onSubmit()}
        />
      </div>
      {tooLow ? (
        <p className="qinput__error qinput__money-note" role="alert">
          This needs to be more than your price (₹{floor}) to show crossed out.
        </p>
      ) : (
        example && <p className="qinput__example qinput__money-note">e.g. ₹{example}</p>
      )}
    </div>
  );
}

// Tells the example panel which part to highlight
const focusExample = (fieldId) => window.dispatchEvent(new CustomEvent(EXAMPLE_FOCUS_EVENT, { detail: { fieldId } }));

function ChoiceInput({ question, value, answers, onChange }) {
  return (
    <>
      <div className="qinput qinput__choices">
        {question.options.map((option) => (
          <button
            key={option}
            type="button"
            aria-pressed={value === option}
            className={`qinput__choice ${value === option ? 'qinput__choice--selected' : ''}`}
            onClick={() => {
              onChange(option);
              // Picking Paid points at the price; Free at the button
              if (question.priceWhen) focusExample(option === question.priceWhen ? 'price' : 'button');
            }}
          >
            {option}
            {question.recommended === option && <span className="qinput__recommended">Recommended</span>}
          </button>
        ))}
      </div>

      {/* priceWhen: the price boxes, right under the pick that needs them (Paid) */}
      {question.priceWhen && value === question.priceWhen && (
        <section
          className="qinput__card qinput__card--prices qinput__choice-extra"
          onFocusCapture={() => focusExample('price')}
        >
          <PriceWithDiscount
            answers={answers}
            onChange={onChange}
            ids={question.priceIds}
            label={question.priceLabel}
            example="999"
          />
        </section>
      )}

      {/* Appears once they've picked, since the default depends on the pick */}
      {question.buttonText && value && (
        <div className="qinput__fieldwrap" onFocusCapture={() => focusExample('button')}>
          <ButtonTextLine pricing={value} answers={answers} onChange={onChange} />
        </div>
      )}
    </>
  );
}

function SentenceInput({ question, answers, onChange, onSubmit }) {
  const refs = useRef([]);

  // Enter moves to the next blank; on the last one it goes to the next question
  const handleKeyDown = (e, i) => {
    if (e.key !== 'Enter') return;
    e.preventDefault();
    const next = refs.current[i + 1];
    next ? next.focus() : onSubmit();
  };

  return (
    <div className="qinput qinput__sentence">
      {question.parts.map((part, i) => (
        <label key={part.id} className="qinput__part">
          <span className="qinput__lead">{part.lead}</span>
          <textarea
            ref={(el) => (refs.current[i] = el)}
            autoFocus={i === 0}
            rows={1}
            className="qinput__text qinput__blank"
            value={answers[part.id] ?? ''}
            maxLength={part.maxLength}
            onChange={(e) => onChange(e.target.value.replace(/\n/g, ' '), part.id)}
            onKeyDown={(e) => handleKeyDown(e, i)}
          />
          <span className="qinput__example">e.g. {part.example}</span>
        </label>
      ))}
    </div>
  );
}

function Pills({ field, value, onPick }) {
  return (
    <div className="qinput__pills" role="group" aria-label={field.label}>
      {field.options.map((option) => (
        <button
          key={option}
          type="button"
          aria-pressed={value === option}
          className={`qinput__pill ${value === option ? 'qinput__pill--selected' : ''}`}
          onClick={() => onPick(option)}
        >
          {option}
        </button>
      ))}
    </div>
  );
}

// Round avatar + Upload button. readPhoto checks and shrinks the photo.

function PhotoField({ field, value, initial, onChange }) {
  const inputRef = useRef(null);
  const [error, setError] = useState('');

   const handleFile = async (e) => {
    const file = e.target.files?.[0];
    e.target.value = ''; // lets them pick the same file again
    if (!file) return;

    try {
      setError('');
      onChange(await readPhoto(file));
    } catch (err) {
      setError(err.message);
    }
  };

  return (
    <div className="qinput__field">
      <span className="qinput__label">{field.label}</span>
      <div className="qinput__photo">
        {value ? (
          <img className="qinput__avatar" src={value} alt="Your photo" />
        ) : (
          <div className="qinput__avatar">{initial || <User size={28} />}</div>
        )}
        <div className="qinput__photo-actions">
          <button
            type="button"
            className="qinput__photo-btn"
            onClick={() => inputRef.current?.click()}
          >
            <Upload size={16} /> {value ? 'Change photo' : 'Upload photo'}
          </button>
          {value && (
            <button type="button" className="qinput__change" onClick={() => onChange('')}>
              Remove
            </button>
          )}
        </div>
        <input ref={inputRef} type="file" accept="image/*" hidden onChange={handleFile} />
      </div>
      {field.helper && <span className="qinput__example">{field.helper}</span>}
      {error && <span className="qinput__error" role="alert">{error}</span>}
    </div>
  );
}

// A short list of one-line entries (qualifications): one box per entry,
// "+ Add another" up to field.max, × to remove. Saved as an array of strings.
function ListField({ field, value, onChange }) {
  const rows = Array.isArray(value) && value.length ? value : [''];
  const set = (next) => onChange(next);
  return (
    <div className="qinput__field">
      <span className="qinput__label">{field.label}</span>
      {rows.map((row, i) => (
        <div key={i} className="qinput__listrow">
          <input
            className="qinput__text qinput__field-input"
            value={row}
            maxLength={field.maxLength}
            placeholder={i === 0 && field.example ? `e.g. ${field.example}` : ''}
            onChange={(e) => set(rows.map((r, j) => (j === i ? e.target.value : r)))}
          />
          {rows.length > 1 && (
            <button type="button" className="qinput__listremove" aria-label="Remove" onClick={() => set(rows.filter((_, j) => j !== i))}>
              <X size={16} />
            </button>
          )}
        </div>
      ))}
      {rows.length < (field.max ?? 4) && (
        <button type="button" className="qinput__listadd" onClick={() => set([...rows, ''])}>
          <Plus size={15} /> Add another
        </button>
      )}
    </div>
  );
}

// Number + word pairs ("4,500+" "students"): same as ListField, two boxes
// per row. Saved as [{ value, label }].
function PairsField({ field, value, onChange }) {
  const blank = { value: '', label: '' };
  const rows = Array.isArray(value) && value.length ? value : [blank];
  const set = (next) => onChange(next);
  const [numEx, wordEx] = field.examples ?? [];
  const update = (i, patch) => set(rows.map((r, j) => (j === i ? { ...r, ...patch } : r)));
  return (
    <div className="qinput__field">
      <span className="qinput__label">{field.label}</span>
      {rows.map((row, i) => (
        <div key={i} className="qinput__listrow">
          <input
            className="qinput__text qinput__field-input qinput__pairnum"
            value={row.value}
            maxLength={12}
            placeholder={i === 0 && numEx ? `e.g. ${numEx}` : 'Number'}
            onChange={(e) => update(i, { value: e.target.value })}
          />
          <input
            className="qinput__text qinput__field-input"
            value={row.label}
            maxLength={30}
            placeholder={i === 0 && wordEx ? `e.g. ${wordEx}` : 'What it counts'}
            onChange={(e) => update(i, { label: e.target.value })}
          />
          {rows.length > 1 && (
            <button type="button" className="qinput__listremove" aria-label="Remove" onClick={() => set(rows.filter((_, j) => j !== i))}>
              <X size={16} />
            </button>
          )}
        </div>
      ))}
      {rows.length < (field.max ?? 3) && (
        <button type="button" className="qinput__listadd" onClick={() => set([...rows, blank])}>
          <Plus size={15} /> Add another
        </button>
      )}
    </div>
  );
}

// Several small fields on one screen; each saves under its own id
function GroupInput({ question, answers, onChange }) {
  const [open, setOpen] = useState({}); // which collapsible fields are expanded
  const valueOf = (f) => answers[f.id] ?? f.default ?? '';

  // Save defaults (IST, Live) right away so the preview shows them.
  // fromOld(answers): a field's value from how older saves kept it
  useEffect(() => {
    question.fields.forEach((f) => {
      if (answers[f.id] !== undefined) return;
      const old = f.fromOld?.(answers);
      if (old !== undefined && old !== null) onChange(old, f.id);
      else if (f.default !== undefined) onChange(f.default, f.id);
    });
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  // Tells the example panel which field is being worked on, so it
  // highlights just that part (when the annotation has parts)
  const focusField = (id) => window.dispatchEvent(new CustomEvent(EXAMPLE_FOCUS_EVENT, { detail: { fieldId: id } }));

  const renderField = (f) => (
    <div
      key={f.id}
      className="qinput__fieldwrap"
      onFocusCapture={() => focusField(f.id)}
      onPointerDownCapture={() => focusField(f.id)}
    >
      {renderFieldInner(f)}
    </div>
  );

  const renderFieldInner = (f) => {
    const value = valueOf(f);

    if (f.type === 'list') {
      return <ListField field={f} value={answers[f.id]} onChange={(v) => onChange(v, f.id)} />;
    }
    if (f.type === 'numbers') {
      return <NumbersField field={f} value={answers[f.id]} onChange={(v) => onChange(v, f.id)} />;
    }
    if (f.type === 'pairs') {
      return <PairsField field={f} value={answers[f.id]} onChange={(v) => onChange(v, f.id)} />;
    }

        if (f.type === 'image') {
      // The letter shown before a photo: from the name field (initialFrom), or the host's name
      const initial = String(answers[f.initialFrom ?? 'hostName'] ?? '').trim().charAt(0).toUpperCase();
      return (
        <PhotoField
          key={f.id}
          field={f}
          value={value}
          initial={initial}
          onChange={(v) => onChange(v, f.id)}
        />
      );
    }

    // A long box with "Tidy it up" and a way back to their own words (the bio)
    if (f.type === 'textarea' && f.tidy) {
      return <TidyTextField key={f.id} field={f} value={value} answers={answers} onChange={onChange} />;
    }

    if (f.type === 'text' || f.type === 'textarea') {
      const isLong = f.type === 'textarea';
      const Box = isLong ? 'textarea' : 'input';
      return (
        <label key={f.id} className="qinput__field">
          <span className="qinput__label">{f.label}</span>
          <Box
            className={`qinput__text qinput__field-input ${isLong ? 'qinput__blank qinput__field-input--long' : ''}`}
            value={value}
            maxLength={f.maxLength}
            onChange={(e) => onChange(e.target.value, f.id)}
          />
          {(f.example || f.maxLength) && (
            <span className="qinput__under">
              <span className="qinput__example">{f.example ? `e.g. ${f.example}` : ''}</span>
              {f.maxLength && (
                <span className="qinput__count">{value.length}/{f.maxLength}</span>
              )}
            </span>
          )}
        </label>
      );
    }

        // Rupee amount: digits only, ₹ inside the box (price, regular price)
    if (f.type === 'number') {
      const floor = f.mustExceed ? Number(answers[f.mustExceed]) || 0 : 0;
      const tooLow = floor > 0 && String(value).trim() !== '' && Number(value) <= floor;
      const note = tooLow ? null : f.helper ?? (f.example ? `e.g. ₹${f.example}` : null);

      return (
        <label key={f.id} className="qinput__field">
          <span className="qinput__label">
            {f.label}
            {!f.required && <span className="qinput__optional"> · Optional</span>}
          </span>
          <span className="qinput__money">
            <span className="qinput__currency" aria-hidden="true">₹</span>
            <input
              inputMode="numeric"
              className="qinput__text qinput__money-input"
              value={value}
              maxLength={6}
              onChange={(e) => onChange(e.target.value.replace(/\D/g, '').replace(/^0+/, ''), f.id)}
            />
          </span>
          {tooLow && (
            <span className="qinput__error" role="alert">
                This needs to be more than your discounted price (₹{floor}) to show crossed out.
            </span>
          )}
          {note && <span className="qinput__example">{note}</span>}
        </label>
      );
    }

    // Our own pickers (DatePicker, TimePicker), the same as in Run again
    if (f.type === 'date' || f.type === 'time') {
      const id = `qinput-${f.id}`;
      const Picker = f.type === 'date' ? DatePicker : TimePicker;
      return (
        <div key={f.id} className="qinput__field">
          <label className="qinput__label" htmlFor={id}>
            {f.label}
          </label>
          <Picker id={id} value={value} onChange={(v) => onChange(v, f.id)} className="qinput__text qinput__picker" />
        </div>
      );
    }

    if (f.collapsible) {
      const isOpen = !!open[f.id];
      return (
        <div key={f.id} className="qinput__field qinput__field--inline">
          <p className="qinput__inline">
            {f.label}: <strong>{value}</strong>
            <button
              type="button"
              className="qinput__change"
              onClick={() => setOpen((o) => ({ ...o, [f.id]: !isOpen }))}
            >
              {isOpen ? 'Done' : 'Change'}
            </button>
          </p>
          {isOpen && <Pills field={f} value={value} onPick={(v) => onChange(v, f.id)} />}
        </div>
      );
    }

    return (
      <div key={f.id} className="qinput__field">
        <span className="qinput__label">{f.label}</span>
        <Pills field={f} value={value} onPick={(v) => onChange(v, f.id)} />
      </div>
    );
  };

  // A helper on any field in the row shows under the whole row.
  const renderBlocks = (fields) => {
    const blocks = [];
    fields.forEach((f) => {
      const last = blocks[blocks.length - 1];
      if (f.half && Array.isArray(last)) last.push(f);
      else blocks.push(f.half ? [f] : f);
    });

    return blocks.map((b) => {
      if (!Array.isArray(b)) return renderField(b);
      const helpers = b.map((f) => f.helper).filter(Boolean);
      return (
        <div key={b[0].id} className="qinput__field">
          <div className="qinput__row">{b.map(renderField)}</div>
          {helpers.map((h) => (
            <span key={h} className="qinput__example">{h}</span>
          ))}
        </div>
      );
    });
  };

  // Fields with the same `card` sit together in one card, in the order they appear.
  // hidden: kept in the data, not shown on this screen (seats, for now)
  const cards = [];
  question.fields.filter((f) => !f.hidden).forEach((f) => {
    const name = f.card ?? '';
    const existing = cards.find((c) => c.name === name);
    if (existing) existing.fields.push(f);
    else cards.push({ name, fields: [f] });
  });

  return (
    <div className="qinput qinput__group">
      {cards.map((c) => (
        <section key={c.name || 'fields'} className="qinput__card">
          {c.name && <h2 className="qinput__card-title">{c.name}</h2>}
          {renderBlocks(c.fields)}
          {question.pricePreview && (
            <PriceExample price={answers.price} oldPrice={answers.oldPrice} />
          )}
        </section>
      ))}
    </div>
  );
}

export default function QuestionInput(props) {

    // AI-suggested text answers: pick one of a few drafts
  const { suggest, type } = props.question;
  if (suggest && (type === 'text' || type === 'textarea')) {
    return <SuggestionPicker {...props} />;
  }

  
  switch (props.question.type) {
    case 'text':
      return <TextInput {...props} />;
    case 'choice':
      return <ChoiceInput {...props} />;
    case 'number':
      return <NumberInput {...props} />;
    case 'sentence':
      return <SentenceInput {...props} />;
    case 'group':
      return <GroupInput {...props} />;
    case 'items':
      return props.question.oneAtATime ? <ReviewsInput {...props} /> : <ItemsInput {...props} />;
    case 'ramble':
      return <RambleInput {...props} />;  
    case 'headlinePair':
      return <HeadlinePicker {...props} />;
    // An optional picture or video (webinar landing page)
    case 'heroMedia':
      return <HeroMediaInput {...props} />;
    case 'handle':
      return <HandleInput {...props} />;
    case 'trackRecord':
      return <TrackRecordInput {...props} />;
    case 'testimonials':
      return <TestimonialsInput {...props} />;
    case 'offerType':
      return <OfferTypeInput {...props} />;
    // A price, with a discount only when it's ticked (webinar "Set your price")
    case 'priceDiscount':
      return (
        // In a white card, like the other webinar screens with fields
        <section className="qinput__card qinput__card--prices">
          <PriceWithDiscount
            answers={props.answers}
            onChange={props.onChange}
            ids={props.question.ids}
            label={props.question.priceLabel}
            example="999"
          />
        </section>
      );
    case 'urgency':
      return <UrgencyInput {...props} />;
    case 'callDetails':
      return <CallDetailsInput {...props} />;
    case 'callAbout':
      return <CallAboutInput {...props} />;
    case 'weeklyHours':
      return <WeeklyHoursInput {...props} />;
    case 'serviceSummary':
      return <ServiceSummaryInput {...props} />;
    case 'calendar':
      return <CalendarConnectInput {...props} />;
    case 'callQuestions':
      // The same builder as the call editor's Booking questions, starting from
      // the call's questions (the default one until they change it)
      return <QuestionsInput cards value={questionsOf(props.answers)} onChange={(list) => props.onChange(list)} />;
    default:
      return (
        <p className="qinput__todo">
          The "{props.question.type}" input is coming in a later step.
        </p>
      );
  }
}