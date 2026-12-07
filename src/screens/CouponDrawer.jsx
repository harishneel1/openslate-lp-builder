import { useMemo, useState } from 'react';
import { Check, Search } from 'lucide-react';
import Drawer from '../components/Drawer';
import DatePicker, { todayISO } from '../components/DatePicker';
import TimePicker from '../components/TimePicker';
import {
  CODE_MAX,
  amountAbroad,
  cleanCode,
  codeTaken,
  lengthInWords,
  longWhen,
  paidContracts,
  saveCoupon,
  shortDate,
} from '../data/coupons';

// ------------------------------------------------------------
// Making or changing a coupon: a panel from the right with four things
// to decide, top to bottom, and nothing else.
//
//   Code            [ SAVE30              ]
//   Discount        [% off] [Fixed amount]
//                   [ 30   % ]                 or   [ ₹ 500    ]
//                                                   Buyers paying in dollars or euros get $6 or €5 off.
//   Works on        (●) All paid contracts  ( ) Only some
//   When            Starts  [Now] [Pick a date]     (a running coupon: "Started 7 Nov  Change")
//                   Ends    [Never] [24 hours] [7 days] [30 days] [Pick a date]
//                   ┌──────────────────────────────────────────────┐
//                   │ Works from now until Sun 14 Dec, 11:59 PM IST │
//                   │ (7 days).                                     │
//                   └──────────────────────────────────────────────┘
//                                             [Cancel] [Create coupon]
//
// A picked start has a day and a time (12:00 AM unless they change it).
// A picked end is a day only and stops at 11:59 PM, the way people mean
// "until Friday". The end chips count from the start, or from now when
// the start has already passed, so a chip can never land in the past.
// Changing a coupon keeps its dates
// unless they pick something else: a running one shows "Started 7 Nov"
// with Change (its day and time, any day, earlier too), its end on Pick a
// date with that date in. The sentence at the bottom
// says exactly when it works, in the coach's own time zone.
//
// Everything can be changed, used or not: each sale already keeps the
// discount it got, so old receipts stay right.
//
// coupon: the one to change, or null for a new one
// onClose(), onSaved(coupon, isNew)
// ------------------------------------------------------------

const ENDS = [
  { id: 'never', label: 'Never' },
  { id: '24h', label: '24 hours', ms: 86_400_000 },
  { id: '7d', label: '7 days', ms: 7 * 86_400_000 },
  { id: '30d', label: '30 days', ms: 30 * 86_400_000 },
  { id: 'date', label: 'Pick a date' },
];

const pad = (n) => String(n).padStart(2, '0');
const isoDay = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const hhmm = (d) => `${pad(d.getHours())}:${pad(d.getMinutes())}`;
const at = (day, time) => new Date(`${day}T${time}:00`).getTime();

const START_TIME = '00:00';
// Pick a date starts on tomorrow, 12:00 AM: today's midnight has already gone
const tomorrowISO = () => {
  const d = new Date();
  d.setDate(d.getDate() + 1);
  return isoDay(d);
};
const END_TIME = '23:59';

// The form, from a coupon being changed or for a new one
function initial(coupon) {
  if (!coupon) {
    return {
      code: '',
      kind: 'percent',
      percent: '',
      amount: '',
      scope: 'all',
      picked: [],
      starts: 'now',
      startDay: tomorrowISO(),
      startTime: START_TIME,
      ends: '7d',
      endDay: '',
      keptStart: null,
      keptEnd: null,
    };
  }
  const start = new Date(coupon.startsAt);
  const end = coupon.endsAt ? new Date(coupon.endsAt) : null;
  const started = start.getTime() <= Date.now();
  return {
    code: coupon.code,
    kind: coupon.kind === 'amount' ? 'amount' : 'percent',
    percent: coupon.kind === 'amount' ? '' : String(coupon.percent),
    amount: coupon.kind === 'amount' ? String(coupon.amountInr) : '',
    scope: coupon.contracts === 'all' ? 'all' : 'some',
    picked: coupon.contracts === 'all' ? [] : coupon.contracts,
    // Already running: keep its start. Not yet: its date and time, ready to change.
    starts: started ? 'kept' : 'date',
    startDay: started ? tomorrowISO() : isoDay(start),
    startTime: started ? START_TIME : hhmm(start),
    ends: end ? 'date' : 'never',
    endDay: end ? isoDay(end) : '',
    // The exact moments it has now, kept as they are until something else is picked
    keptStart: start.getTime(),
    keptEnd: end ? end.getTime() : null,
  };
}

export default function CouponDrawer({ coupon = null, onClose, onSaved }) {
  const isNew = !coupon;
  const contracts = useMemo(() => paidContracts(), []);
  const [f, setF] = useState(() => initial(coupon));
  const [errors, setErrors] = useState({});
  const [query, setQuery] = useState('');
  // The moment the drawer opened: "now" for a start of Now, so the sentence doesn't tick
  const [openedAt] = useState(() => Date.now());

  const set = (key, value) => {
    setF((x) => ({ ...x, [key]: value }));
    const errorKey = { startDay: 'when', startTime: 'when', endDay: 'when', ends: 'when', starts: 'when', picked: 'contracts', scope: 'contracts' }[key] ?? key;
    if (errors[errorKey]) setErrors((e) => ({ ...e, [errorKey]: null }));
  };

  // ---------- When, worked out ----------
  // A coupon that's already live keeps its start: shown as words, not choices
  const running = f.keptStart != null && f.keptStart <= openedAt;
  const startMs =
    f.starts === 'kept' ? f.keptStart : f.starts === 'now' ? openedAt : f.startDay ? at(f.startDay, f.startTime || START_TIME) : null;
  // A running coupon's start, being moved: its own day and time to start from
  const moveStart = () => {
    const d = new Date(f.keptStart);
    setF((x) => ({ ...x, starts: 'moved', startDay: isoDay(d), startTime: hhmm(d) }));
  };
  // The chips count from the start, or from now when the start has passed
  const from = startMs == null ? null : Math.max(startMs, openedAt);
  const presetEnd = (e) => (from == null ? null : from + e.ms);
  const preset = ENDS.find((e) => e.id === f.ends);
  // A picked end: 11:59 PM that day, or the exact end it already has when that day hasn't changed
  const pickedEnd = !f.endDay
    ? null
    : f.keptEnd != null && f.endDay === isoDay(new Date(f.keptEnd))
      ? f.keptEnd
      : at(f.endDay, END_TIME);
  const endMs = f.ends === 'never' ? null : preset?.ms ? presetEnd(preset) : pickedEnd;
  const endMissing = f.ends === 'date' && !f.endDay;
  const backwards = startMs != null && endMs != null && endMs <= startMs;

  let sentence;
  const startPassed = f.starts === 'date' && startMs != null && startMs < openedAt;
  if (f.starts === 'date' && !f.startDay) sentence = 'Pick the day it starts.';
  else if (startPassed) sentence = 'That start time has already passed. Pick a later time, or choose Now.';
  else if (endMissing) sentence = 'Pick the day it ends.';
  else if (backwards) sentence = null;
  else {
    const fromWords = f.starts === 'now' ? 'now' : longWhen(new Date(startMs).toISOString());
    const started = startMs < openedAt && f.starts !== 'now';
    const head = started ? `Started ${fromWords}` : `Works from ${fromWords}`;
    sentence =
      endMs == null
        ? `${head}, with no end date.`
        : started
          ? `${head}. Works until ${longWhen(new Date(endMs).toISOString())} (${lengthInWords(endMs - openedAt)} from now).`
          : `${head} until ${longWhen(new Date(endMs).toISOString())} (${lengthInWords(endMs - startMs)}).`;
  }

  // ---------- Discount ----------
  const fixed = f.kind === 'amount';
  const percent = Number(f.percent);
  const amount = Number(f.amount);
  const percentOk = Number.isInteger(percent) && percent >= 1 && percent <= 100;
  const amountOk = Number.isInteger(amount) && amount >= 1;

  const shown = contracts.filter((c) => c.title.toLowerCase().includes(query.trim().toLowerCase()));
  const toggle = (id) => set('picked', f.picked.includes(id) ? f.picked.filter((x) => x !== id) : [...f.picked, id]);

  // ---------- Save ----------
  const save = () => {
    const code = cleanCode(f.code);
    const found = {};
    {
      if (!code) found.code = 'Enter a code, like SAVE30.';
      else if (code.length < 3) found.code = 'Use at least 3 letters or numbers.';
      else if (codeTaken(code, coupon?.id)) found.code = `You already have a coupon called ${code}. Codes can’t repeat.`;
      if (fixed && !amountOk) found.percent = 'Enter an amount in whole rupees, like 500.';
      else if (!fixed && !percentOk) found.percent = 'Enter a whole number from 1 to 100.';
    }
    if (f.scope === 'some' && f.picked.length === 0) found.contracts = 'Pick at least one contract.';
    if (f.starts === 'date' && !f.startDay) found.when = 'Pick the day it starts.';
    else if (f.starts === 'date' && startMs < Date.now()) found.when = 'That start time has already passed. Pick a later time, or choose Now.';
    else if (endMissing) found.when = 'Pick the day it ends.';
    else if (backwards) found.when = 'The end has to be after the start.';
    else if (endMs != null && endMs <= Date.now()) found.when = 'This coupon has ended. Pick a new end to bring it back, or choose Never.';
    setErrors(found);
    const first = Object.keys(found)[0];
    if (first) {
      document.getElementById(`cpn-${first}`)?.focus();
      return;
    }
    const saved = saveCoupon({
      id: coupon?.id ?? null,
      code,
      kind: f.kind,
      percent,
      amountInr: amount,
      contracts: f.scope === 'all' ? 'all' : f.picked,
      // Now means the moment it's saved, so it's live straight away
      startsAt: new Date(f.starts === 'now' ? Date.now() : startMs).toISOString(),
      // A chip counted from now: from the moment it's saved, too
      ...(preset?.ms && from === openedAt ? { endsAt: new Date(Date.now() + preset.ms).toISOString() } : {}),
      endsAt: endMs == null ? null : new Date(endMs).toISOString(),
    });
    if (!saved) {
      setErrors({ form: 'We couldn’t save it just now. Try again.' });
      return;
    }
    onSaved(saved, isNew);
  };

  return (
    <Drawer
      className="cpn-drawer"
      title={isNew ? 'New coupon' : `Edit ${coupon.code}`}
      onClose={onClose}
      footer={
        <div className="cpn-drawer__foot">
          {errors.form && (
            <p className="cpn-field__error" role="alert">
              {errors.form}
            </p>
          )}
          <button type="button" className="ct-btn ct-btn--quiet" onClick={onClose}>
            Cancel
          </button>
          <button type="button" className="ct-btn ct-btn--primary" onClick={save}>
            {isNew ? 'Create coupon' : 'Save changes'}
          </button>
        </div>
      }
    >
      <div className="cpn-form">
        {/* ---------- Code ---------- */}
        <div className="cpn-field">
          <label className="cpn-field__label" htmlFor="cpn-code">
            Code
          </label>
          <input
            id="cpn-code"
            className="cpn-input cpn-input--code"
            value={f.code}
            maxLength={CODE_MAX}
            autoComplete="off"
            spellCheck={false}
            placeholder="SAVE30"
            onChange={(e) => set('code', cleanCode(e.target.value))}
            aria-invalid={errors.code ? true : undefined}
            aria-describedby="cpn-code-hint"
          />
          {errors.code ? (
            <p className="cpn-field__error" id="cpn-code-hint" role="alert">
              {errors.code}
            </p>
          ) : null}
        </div>

        {/* ---------- Discount ---------- */}
        <fieldset className="cpn-field">
          <legend className="cpn-field__label">Discount</legend>
          <div className="cpn-choices" role="radiogroup" aria-label="Kind of discount">
            <Choice on={!fixed} onClick={() => set('kind', 'percent')}>
              % off
            </Choice>
            <Choice on={fixed} onClick={() => set('kind', 'amount')}>
              Fixed amount
            </Choice>
          </div>
          {/* One box, its unit inside it: ₹ before an amount, % after a percentage */}
          <label className="cpn-input cpn-money">
            {fixed && <span className="cpn-money__unit">₹</span>}
            <input
              id="cpn-percent"
              type="text"
              inputMode="numeric"
              aria-label={fixed ? 'Amount off, in rupees' : 'Percent off'}
              value={fixed ? f.amount : f.percent}
              placeholder={fixed ? '500' : '30'}
              onChange={(e) => {
                const digits = e.target.value.replace(/\D/g, '');
                if (fixed) set('amount', digits.slice(0, 7));
                else set('percent', digits.slice(0, 3));
                if (errors.percent) setErrors((x) => ({ ...x, percent: null }));
              }}
              aria-invalid={errors.percent ? true : undefined}
              aria-describedby="cpn-percent-hint"
            />
            {!fixed && <span className="cpn-money__unit">%</span>}
          </label>

          {/* A fixed amount, as people paying in dollars or euros get it */}
          {fixed && amountOk && (
            <p className="cpn-field__hint">
              Buyers paying in dollars or euros get {amountAbroad(amount).map((x) => x.label).join(' or ')} off.
            </p>
          )}

          {errors.percent ? (
            <p className="cpn-field__error" id="cpn-percent-hint" role="alert">
              {errors.percent}
            </p>
          ) : null}
        </fieldset>

        {/* ---------- Works on ---------- */}
        <fieldset className="cpn-field">
          <legend className="cpn-field__label">Works on</legend>
          <div className="cpn-choices" role="radiogroup" aria-label="Works on">
            <Choice on={f.scope === 'all'} onClick={() => set('scope', 'all')} id="cpn-contracts">
              All paid contracts
            </Choice>
            <Choice on={f.scope === 'some'} onClick={() => set('scope', 'some')}>
              Only some
            </Choice>
          </div>
          {f.scope === 'some' && (
            <div className="cpn-pick">
              {contracts.length > 6 && (
                <label className="cpn-pick__search">
                  <Search size={16} aria-hidden="true" />
                  <span className="sr-only">Search contracts</span>
                  <input type="search" value={query} placeholder="Search contracts" onChange={(e) => setQuery(e.target.value)} />
                </label>
              )}
              {contracts.length === 0 ? (
                <p className="cpn-pick__none">You don’t have any paid contracts yet.</p>
              ) : (
                <ul className="cpn-pick__list">
                  {shown.map((c) => {
                    const on = f.picked.includes(c.id);
                    return (
                      <li key={c.id}>
                        <label className={`cpn-pick__row ${on ? 'cpn-pick__row--on' : ''}`}>
                          <input type="checkbox" checked={on} onChange={() => toggle(c.id)} />
                          <span className="cpn-pick__box" aria-hidden="true">
                            {on && <Check size={14} strokeWidth={3} />}
                          </span>
                          <span className="cpn-pick__name">{c.title}</span>
                          <span className="cpn-pick__price">{c.priceLabel}</span>
                        </label>
                      </li>
                    );
                  })}
                  {shown.length === 0 && <li className="cpn-pick__none">No contracts match “{query.trim()}”.</li>}
                </ul>
              )}
            </div>
          )}
          {errors.contracts && (
            <p className="cpn-field__error" role="alert">
              {errors.contracts}
            </p>
          )}
        </fieldset>

        {/* ---------- When ---------- */}
        <fieldset className="cpn-field">
          <legend className="cpn-field__label">When it works</legend>

          <div className="cpn-slots">
            <div className="cpn-slot">
              <div className="cpn-slot__head">
                <span className="cpn-slot__label" id="cpn-starts-label">
                  Starts
                </span>
                {running && f.starts === 'moved' && (
                  <button type="button" className="cpn-link cpn-link--quiet" onClick={() => set('starts', 'kept')}>
                    Keep {shortDate(new Date(f.keptStart).toISOString())}
                  </button>
                )}
              </div>
              {running && f.starts === 'kept' ? (
                <p className="cpn-when__text">
                  Started {shortDate(new Date(f.keptStart).toISOString())}
                  <button type="button" className="cpn-link" id="cpn-when" onClick={moveStart}>
                    Change
                  </button>
                </p>
              ) : (
                !running && (
                  <div className="cpn-choices" role="radiogroup" aria-labelledby="cpn-starts-label">
                    <Choice on={f.starts === 'now'} onClick={() => set('starts', 'now')} id="cpn-when">
                      Now
                    </Choice>
                    <Choice on={f.starts === 'date'} onClick={() => set('starts', 'date')}>
                      Pick a date
                    </Choice>
                  </div>
                )
              )}
              {(f.starts === 'date' || f.starts === 'moved') && (
                <div className="cpn-day">
                  <div className="cpn-day__date">
                    {/* Moving a running coupon's start can go back in time too */}
                    <DatePicker
                      id="cpn-start-day"
                      value={f.startDay}
                      onChange={(v) => set('startDay', v)}
                      min={f.starts === 'moved' ? '2000-01-01' : todayISO()}
                      className="cpn-input cpn-input--picker"
                    />
                  </div>
                  <div className="cpn-day__time">
                    <TimePicker id="cpn-start-time" value={f.startTime} onChange={(v) => set('startTime', v)} className="cpn-input cpn-input--picker" />
                  </div>
                </div>
              )}
            </div>

            <div className="cpn-slot">
              <div className="cpn-slot__head">
                <span className="cpn-slot__label" id="cpn-ends-label">
                  Ends
                </span>
              </div>
              <div className="cpn-choices cpn-choices--wrap" role="radiogroup" aria-labelledby="cpn-ends-label">
                {ENDS.map((e) => (
                  <Choice key={e.id} on={f.ends === e.id} onClick={() => set('ends', e.id)}>
                    {e.label}
                  </Choice>
                ))}
              </div>
              {f.ends === 'date' && (
                <div className="cpn-day">
                  <div className="cpn-day__date">
                    <DatePicker
                      id="cpn-end-day"
                      value={f.endDay}
                      onChange={(v) => set('endDay', v)}
                      min={f.starts === 'date' && f.startDay > todayISO() ? f.startDay : todayISO()}
                      className="cpn-input cpn-input--picker"
                    />
                  </div>
                </div>
              )}
            </div>
          </div>

          {errors.when ? (
            <p className="cpn-field__error cpn-sentence cpn-sentence--error" role="alert">
              {errors.when}
            </p>
          ) : backwards ? (
            <p className="cpn-field__error cpn-sentence cpn-sentence--error" role="alert">
              The end has to be after the start.
            </p>
          ) : (
            sentence && (
              <p className="cpn-sentence" aria-live="polite">
                {sentence}
              </p>
            )
          )}
        </fieldset>
      </div>
    </Drawer>
  );
}

// One option in a row of pill buttons, like the Contracts page's filters
function Choice({ on, onClick, id, children }) {
  return (
    <button type="button" role="radio" aria-checked={on} id={id} className={`cpn-choice ${on ? 'cpn-choice--on' : ''}`} onClick={onClick}>
      {children}
    </button>
  );
}
