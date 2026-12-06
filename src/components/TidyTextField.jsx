import { useState } from 'react';
import { RotateCcw, Sparkles } from 'lucide-react';
import { tidyText } from '../data/mockTidy';
import './TidyTextField.css';

const MIN_TO_TIDY = 40; // about a sentence or two; less has nothing to tidy

// A long text box with "Tidy it up" (field.tidy: true), used for the bio.
// The tidied text goes straight into the same box, so they read it where it
// lives and can keep editing. The one button under it then reads "Undo",
// which puts back exactly what they wrote.
//
// Saves the box as answers[field.id] (what the page shows), and both
// versions under answers[`${field.id}Tidy`]:
//   { mine, tidied, from, showing: 'tidied' | 'mine' }
// mine/tidied: each version, with any edits made to it
// from: what "mine" was when it was tidied, so a changed "mine" can be tidied again
export default function TidyTextField({ field, value, answers, onChange }) {
  const tidyKey = `${field.id}Tidy`;
  const [status, setStatus] = useState('idle'); // 'idle' | 'working' | 'error'
  const text = String(value ?? '');

  // If the box was changed somewhere else (another screen), the saved
  // versions are out of date: start fresh rather than switch to old text
  const saved = answers[tidyKey] ?? null;
  const record = saved && text === (saved.showing === 'tidied' ? saved.tidied : saved.mine) ? saved : null;
  const showingTidied = record?.showing === 'tidied';
  const mineChanged = record && record.mine !== record.from;
  // One button under the box, never more:
  //   their words on show → "Tidy it up" (greyed until there's enough to tidy).
  //     If they haven't changed their words since the last tidy, it brings
  //     that tidy straight back, with no new AI call.
  //   tidied words on show → "Undo", back to exactly what they wrote.
  const enoughText = text.trim().length >= MIN_TO_TIDY;
  const onTidy = () => (record && !mineChanged ? show('tidied') : tidy());

  const type = (next) => {
    onChange(next, field.id);
    // Typing keeps the version on show up to date, so switching never loses edits
    if (record) onChange({ ...record, [showingTidied ? 'tidied' : 'mine']: next }, tidyKey);
  };

  const tidy = () => {
    if (status === 'working') return;
    const mine = text;
    setStatus('working');
    tidyText(field.id, mine, { maxLength: field.maxLength })
      .then((tidied) => {
        onChange({ mine, tidied, from: mine, showing: 'tidied' }, tidyKey);
        onChange(tidied, field.id);
        setStatus('idle');
      })
      .catch(() => setStatus('error'));
  };

  const show = (which) => {
    onChange({ ...record, showing: which }, tidyKey);
    onChange(which === 'tidied' ? record.tidied : record.mine, field.id);
  };

  const working = status === 'working';

  return (
    <div className="qinput__field tidy">
      <label className="qinput__label" htmlFor={`tidy-${field.id}`}>
        {field.label}
      </label>
      <textarea
        id={`tidy-${field.id}`}
        className={`qinput__text qinput__field-input qinput__blank qinput__field-input--long ${working ? 'tidy__box--working' : ''}`}
        value={text}
        maxLength={field.maxLength}
        readOnly={working}
        aria-busy={working}
        onChange={(e) => type(e.target.value)}
      />

      {/* Under the box: the hint on the left; Tidy it up and the count on the right */}
      <span className="qinput__under">
        <span className="tidy__left">
          {status === 'error' ? (
            <span className="tidy__status tidy__status--error" role="alert">
              Couldn't tidy it right now.{' '}
              <button type="button" className="tidy__link" onClick={tidy}>
                Try again
              </button>
            </span>
          ) : (
            showingTidied ? (
              <span className="tidy__status">
                <Sparkles size={14} /> Tidied with AI
              </span>
            ) : (
              field.example && <span className="qinput__example">e.g. {field.example}</span>
            )
          )}
        </span>
        <span className="tidy__right">
          {working ? (
            <span className="tidy__status">
              <Sparkles size={14} /> Tidying…
            </span>
          ) : showingTidied ? (
            <span className="tidy__tipwrap" data-tip="Go back to exactly what you wrote" data-tip-align="end">
              <button type="button" className="tidy__btn tidy__btn--undo" onClick={() => show('mine')}>
                <RotateCcw size={14} /> Undo
              </button>
            </span>
          ) : (
            // The hint sits on a wrapper: a greyed (disabled) button gets no hover of its own
            <span
              className="tidy__tipwrap"
              data-tip={
                enoughText
                  ? 'Fixes grammar and flow. Uses only what you wrote.'
                  : 'Write a sentence or two first, then we can tidy it for you using AI.'
              }
              data-tip-align="end"
            >
              <button type="button" className="tidy__btn" onClick={onTidy} disabled={!enoughText}>
                <Sparkles size={14} /> {field.tidyLabel ?? 'Tidy it up'}
              </button>
            </span>
          )}
          {field.maxLength && (
            <span className="qinput__count">
              {text.length}/{field.maxLength}
            </span>
          )}
        </span>
      </span>
    </div>
  );
}
