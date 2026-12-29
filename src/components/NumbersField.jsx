import { useEffect, useRef, useState } from 'react';
import { Check, ChevronDown, Plus, X } from 'lucide-react';
import { STAT_IDEAS, STAT_GROUPS, SUFFIX, SUFFIX_TIP, formatStat, statProblem, tidyRaw, toRow, withoutEnding } from '../data/statIdeas';
import './NumbersField.css';

// Sent by QuestionFlow when a locked Next is pressed: fields that can
// say what's missing do so (here: the unfinished number rows, in red)
export const SHOW_MISSING_EVENT = 'flow:show-missing';

let counter = 0;
const newId = () => `n-${Date.now()}-${counter++}`;
const CUSTOM = '__custom';

// "What it counts": a button that opens the list of ideas, grouped
// (Experience, Reach…), each with how its number will look in grey
// ("Students · 4,500+"). The last option, "Something else…", lets them
// type their own. Ideas used in another row are shown but can't be picked.
// Keyboard: Up / Down move, Enter picks, Escape closes.
function StatPicker({ value, usedElsewhere, onPick, label, bad = false }) {
  const [open, setOpen] = useState(false);
  const wrap = useRef(null);
  const button = useRef(null);
  const chosen = STAT_IDEAS.find((x) => x.id === value);

  useEffect(() => {
    if (!open) return undefined;
    const onDown = (e) => {
      if (!wrap.current?.contains(e.target)) setOpen(false);
    };
    document.addEventListener('mousedown', onDown);
    // Start on the picked one, else the first that can be picked
    const list = wrap.current?.querySelector('.nums__menu');
    (list?.querySelector('[aria-selected="true"]') ?? list?.querySelector('[role="option"]:not([aria-disabled="true"])'))?.focus();
    return () => document.removeEventListener('mousedown', onDown);
  }, [open]);

  const close = () => {
    setOpen(false);
    button.current?.focus();
  };

  const choose = (id) => {
    onPick(id);
    setOpen(false);
  };

  const onMenuKey = (e) => {
    if (e.key === 'Escape') {
      e.preventDefault();
      close();
      return;
    }
    if (e.key === 'Tab') {
      setOpen(false);
      return;
    }
    if (e.key !== 'ArrowDown' && e.key !== 'ArrowUp') return;
    e.preventDefault();
    const items = [...wrap.current.querySelectorAll('[role="option"]:not([aria-disabled="true"])')];
    const at = items.indexOf(document.activeElement);
    items[(at + (e.key === 'ArrowDown' ? 1 : -1) + items.length) % items.length]?.focus();
  };

  const option = (id, text, sample, disabled) => (
    <button
      key={id}
      type="button"
      role="option"
      className="nums__option"
      aria-selected={value === id}
      aria-disabled={disabled || undefined}
      tabIndex={-1}
      onClick={() => !disabled && choose(id)}
    >
      <span className="nums__option-text">{text}</span>
      {disabled ? <span className="nums__option-sample">Added</span> : sample && <span className="nums__option-sample">{sample}</span>}
      {value === id && <Check size={15} className="nums__option-check" aria-hidden="true" />}
    </button>
  );

  return (
    <div className="nums__picker" ref={wrap}>
      <button
        ref={button}
        type="button"
        className={`qinput__text qinput__field-input nums__pick ${chosen ? '' : 'nums__pick--empty'} ${bad ? 'nums__pick--bad' : ''}`}
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-label={chosen ? `${label}: ${chosen.chip}` : label}
        onClick={() => setOpen((o) => !o)}
        onKeyDown={(e) => {
          if (e.key === 'ArrowDown' && !open) {
            e.preventDefault();
            setOpen(true);
          }
        }}
      >
        <span className="nums__pick-text">{chosen ? chosen.chip : 'What it counts'}</span>
        <ChevronDown size={16} className="nums__chevron" aria-hidden="true" />
      </button>

      {open && (
        <div className="nums__menu" role="listbox" aria-label={label} onKeyDown={onMenuKey}>
          {STAT_GROUPS.map((g) => (
            <div key={g} role="group" aria-label={g} className="nums__menu-group">
              <span className="nums__menu-heading" aria-hidden="true">{g}</span>
              {STAT_IDEAS.filter((x) => x.group === g).map((x) =>
                option(x.id, x.chip, formatStat({ raw: x.example, kind: x.kind }), usedElsewhere(x.id))
              )}
            </div>
          ))}
          <div className="nums__menu-divider" role="separator" />
          {option(CUSTOM, 'Something else…', 'Type your own', false)}
        </div>
      )}
    </div>
  );
}

// "Your numbers" on the host step (type: 'numbers').
// Each row: "What it counts" on the left, then the number on the right.
// "What it counts" is a dropdown of ideas grouped by kind (Experience,
// Reach…); its last option, "Something else…", turns it into a text box.
// The app adds the ending a pick needs ("+", "★", "%"), shown inside the
// number box, and tidies the number when they leave it (4500 → 4,500,
// 1000000 → 1M). "Something else" keeps the number as they typed it.
// Saved as [{ id, value, label, raw, kind, idea }]; value is what the
// page shows (hostStats.numbersOf reads value and label).
export default function NumbersField({ field, value, onChange }) {
  const max = field.max ?? 3;
  const min = field.min ?? 1;
  const saved = (Array.isArray(value) ? value : []).map(toRow);
  // Always at least `min` rows (2), empty ones added to make up the count
  const rows = [...saved];
  while (rows.length < min) rows.push({ id: `n-empty-${rows.length}`, raw: '', label: '' });
  const focusId = useRef(null); // the "Something else" box to focus next
  const boxes = useRef({});
  const listRef = useRef(null);
  // Turned on by pressing a locked Next; each row's red goes as it's finished
  const [showMissing, setShowMissing] = useState(false);

  useEffect(() => {
    const onMissing = () => {
      setShowMissing(true);
      // Bring the first unfinished row into view and put the cursor in
      // its first empty box
      requestAnimationFrame(() => {
        const first = listRef.current?.querySelector('.nums__item--missing');
        first?.scrollIntoView({ behavior: 'smooth', block: 'center' });
        first?.querySelector('.nums__pick--bad, .nums__numbox--bad input')?.focus({ preventScroll: true });
      });
    };
    window.addEventListener(SHOW_MISSING_EVENT, onMissing);
    return () => window.removeEventListener(SHOW_MISSING_EVENT, onMissing);
  }, []);

  const has = (v) => String(v ?? '').trim() !== '';
  // What a row still needs, in words, or null when it's done (or an
  // optional 3rd row left empty)
  const missingIn = (r, i) => {
    const num = has(r.raw);
    const what = has(r.label);
    if (num && what) return null;
    if (!num && !what) return i < min ? 'Pick what it counts and add the number' : null;
    return num ? 'Pick what this number counts' : 'Add the number';
  };

  useEffect(() => {
    if (focusId.current && boxes.current[focusId.current]) {
      boxes.current[focusId.current].focus();
      focusId.current = null;
    }
  });

  const save = (next) => onChange(next.map((r) => ({ ...r, value: formatStat(r) })));
  const update = (id, patch) => save(rows.map((r) => (r.id === id ? { ...r, ...patch } : r)));
  const remove = (id) => save(rows.filter((r) => r.id !== id));

  const pick = (r, choice) => {
    if (choice === CUSTOM) {
      focusId.current = r.id;
      update(r.id, { kind: 'custom', idea: null, label: '' });
      return;
    }
    const idea = STAT_IDEAS.find((i) => i.id === choice);
    if (idea) update(r.id, { kind: idea.kind, idea: idea.id, label: idea.label, raw: tidyRaw(r.raw, idea.kind) });
  };

  // Ideas picked in one row can't be picked again in another
  const usedBy = (id) => rows.find((r) => r.idea === id)?.id;

  return (
    <div className="qinput__field nums" ref={listRef}>
      <span className="qinput__label">{field.label}</span>
      {field.helper && <p className="nums__guide">{field.helper}</p>}

      {rows.map((r, i) => {
        const idea = STAT_IDEAS.find((x) => x.id === r.idea);
        const suffix = SUFFIX[r.kind];
        const problem = statProblem(r);
        const missing = showMissing ? missingIn(r, i) : null;
        return (
          <div key={r.id} className={`nums__item ${missing ? 'nums__item--missing' : ''}`}>
            <div className="qinput__listrow">
              {/* What it counts: the dropdown, or their own words */}
              {r.kind === 'custom' ? (
                <div className="nums__own">
                  <input
                    ref={(el) => {
                      boxes.current[r.id] = el;
                    }}
                    className={`qinput__text qinput__field-input nums__own-input ${missing && !has(r.label) ? 'nums__pick--bad' : ''}`}
                    value={r.label}
                    maxLength={30}
                    placeholder="What it counts"
                    aria-label={`What number ${i + 1} counts`}
                    onChange={(e) => update(r.id, { label: e.target.value })}
                  />
                  <button
                    type="button"
                    className="nums__own-list"
                    aria-label="Pick from the list instead"
                    title="Pick from the list instead"
                    onClick={() => update(r.id, { kind: undefined, idea: null, label: '' })}
                  >
                    <ChevronDown size={16} />
                  </button>
                </div>
              ) : (
                <StatPicker
                  bad={Boolean(missing) && !has(r.label)}
                  value={r.idea}
                  label={`What number ${i + 1} counts`}
                  usedElsewhere={(id) => Boolean(usedBy(id)) && usedBy(id) !== r.id}
                  onPick={(choice) => pick(r, choice)}
                />
              )}

              {/* The number, with the ending the pick needs */}
              <div className={`nums__numbox ${problem || (missing && !has(r.raw)) ? 'nums__numbox--bad' : ''}`}>
                <input
                  className="nums__num"
                  inputMode={r.kind === 'custom' ? 'text' : 'decimal'}
                  value={r.raw}
                  maxLength={12}
                  placeholder={`e.g. ${idea?.example ?? (r.kind === 'custom' ? '12+' : '4,500')}`}
                  aria-label={`Number ${i + 1}`}
                  onChange={(e) => update(r.id, { raw: withoutEnding(e.target.value, r.kind) })}
                  onBlur={() => {
                    const tidy = tidyRaw(r.raw, r.kind);
                    if (tidy !== r.raw) update(r.id, { raw: tidy });
                  }}
                />
                {/* The ending sits right after their number ("4,500+") and moves as
                    they type: an invisible copy of their text pushes it along.
                    Shows once there's a number, so an empty box reads "e.g. 50". */}
                {suffix && String(r.raw ?? '').trim() && (
                  <span className="nums__ghost" aria-hidden="true">
                    <span className="nums__ghost-text">{r.raw}</span>
                    <span className="nums__suffix" title={SUFFIX_TIP[r.kind]}>
                      {suffix}
                    </span>
                  </span>
                )}
              </div>

              {/* × only above the minimum; at 2 they change a row instead */}
              {rows.length > min && (
                <button type="button" className="qinput__listremove" aria-label={`Remove number ${i + 1}`} onClick={() => remove(r.id)}>
                  <X size={16} />
                </button>
              )}
            </div>
            {(problem || missing) && <p className="nums__bad" role="alert">{problem ?? missing}</p>}
          </div>
        );
      })}

      {rows.length < max && (
        <button type="button" className="qinput__listadd" onClick={() => save([...rows, { id: newId(), raw: '', label: '' }])}>
          <Plus size={15} /> Add another
        </button>
      )}
    </div>
  );
}
