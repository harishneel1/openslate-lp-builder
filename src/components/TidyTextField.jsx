import { useState } from 'react';
import { RotateCcw, Sparkles } from 'lucide-react';
import { tidyText } from '../data/mockTidy';
import './TidyTextField.css';

const MIN_TO_TIDY = 40; // about a sentence or two; less has nothing to tidy

// A long text box with "Tidy it up" (field.tidy: true), used for the bio.
// The tidied text goes straight into the same box, so they read it where it
// lives and can keep editing. A bar under it switches between their own
// words and the tidied ones, as often as they like, with no new AI call.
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
  // Tidy is offered when there's enough to tidy, and it would give something new
  const canTidy = text.trim().length >= MIN_TO_TIDY && (!record || (!showingTidied && mineChanged));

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

      {/* Which version is on show, and the way to the other one */}
      {record && !working && (
        <div className="tidy__bar">
          {showingTidied ? (
            <>
              <span className="tidy__bar-note">
                <Sparkles size={14} /> Tidied with AI
              </span>
              <button type="button" className="tidy__bar-link" onClick={() => show('mine')}>
                <RotateCcw size={13} /> Back to my version
              </button>
            </>
          ) : (
            <>
              <span className="tidy__bar-note">Your version</span>
              <button type="button" className="tidy__bar-link" onClick={() => show('tidied')}>
                <Sparkles size={13} /> Use the tidied version
              </button>
            </>
          )}
        </div>
      )}

      <span className="qinput__under">
        <span className="tidy__left">
          {working ? (
            <span className="tidy__status">
              <Sparkles size={14} /> Tidying…
            </span>
          ) : status === 'error' ? (
            <span className="tidy__status tidy__status--error" role="alert">
              Couldn't tidy it right now.{' '}
              <button type="button" className="tidy__link" onClick={tidy}>
                Try again
              </button>
            </span>
          ) : canTidy ? (
            <button type="button" className="tidy__link" onClick={tidy}>
              <Sparkles size={14} /> {field.tidyLabel ?? 'Tidy it up'}
            </button>
          ) : (
            !record && field.example && <span className="qinput__example">e.g. {field.example}</span>
          )}
        </span>
        {field.maxLength && (
          <span className="qinput__count">
            {text.length}/{field.maxLength}
          </span>
        )}
      </span>
    </div>
  );
}
