import { useEffect } from 'react';
import { Check, Info } from 'lucide-react';
import {
  urgencyOf,
  seatPlan,
  announceUrgency,
  MIN_SEAT_LIMIT,
  MIN_LEFT,
  POPUP_TIMING,
  SAMPLE_NAMES,
} from '../data/urgency';
import { EXAMPLE_FOCUS_EVENT } from '../data/referenceAnnotations';
import '../screens/WebinarReminders.css'; // the on/off switch (rm__switch)
import './QuestionInput.css';
import './UrgencyInput.css';

// The last landing step, "Create urgency": two switches, both on to start.
//   Show seats left    → "80 of 100 seats claimed" in the top bar
//   Show sign-up pop-ups → "Priya just signed up · 20 seats left"
// Saved as showSeats, seatLimit (text, like '100') and showPopups.
// PROTOTYPE ONLY: the numbers are samples (data/urgency.js).
function Switch({ on, label, onChange }) {
  return (
    <button type="button" role="switch" aria-checked={on} aria-label={label} className="rm__switch" onClick={() => onChange(!on)}>
      <span className="rm__switch-thumb" aria-hidden="true" />
    </button>
  );
}

export default function UrgencyInput({ answers, onChange }) {
  const u = urgencyOf(answers);
  const typed = answers.seatLimit;
  // What's in the box: their number, or 100 until they change it.
  // An old "No limit" from the event details screen reads as 100.
  const boxValue = typed === undefined || !/^\d*$/.test(String(typed)) ? String(u.seatLimit) : String(typed);
  const limit = parseInt(boxValue, 10) || 0;
  const tooFew = u.showSeats && limit < MIN_SEAT_LIMIT;
  const plan = seatPlan(limit >= MIN_SEAT_LIMIT ? limit : u.seatLimit);

  // Save the defaults so the page and the review rows show them
  useEffect(() => {
    if (answers.showSeats === undefined) onChange(true, 'showSeats');
    if (answers.showPopups === undefined) onChange(true, 'showPopups');
    if (answers.seatLimit === undefined || boxValue !== String(typed)) onChange(boxValue, 'seatLimit');
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  // Tell the example panel what's on, so its live demo follows the switches
  useEffect(() => {
    announceUrgency({ showSeats: u.showSeats, showPopups: u.showPopups, seatLimit: plan.total });
  }, [u.showSeats, u.showPopups, plan.total]);

  const focus = (id) => window.dispatchEvent(new CustomEvent(EXAMPLE_FOCUS_EVENT, { detail: { fieldId: id } }));

  return (
    <div className="qinput urg">
      <section className="qinput__card urg__card" onPointerDownCapture={() => focus('seats')} onFocusCapture={() => focus('seats')}>
        <div className="urg__row">
          <div className="urg__text">
            <h2 className="urg__title">Show seats left</h2>
            <p className="urg__desc">A line at the top of your page shows how many seats are taken.</p>
          </div>
          <Switch on={u.showSeats} label="Show seats left" onChange={(v) => onChange(v, 'showSeats')} />
        </div>

        {u.showSeats && (
          <div className="urg__body">
            <label className="qinput__field urg__seats">
              <span className="qinput__label">How many seats?</span>
              <input
                inputMode="numeric"
                className="qinput__text urg__seats-input"
                value={boxValue}
                maxLength={5}
                onChange={(e) => onChange(e.target.value.replace(/\D/g, '').replace(/^0+/, ''), 'seatLimit')}
              />
            </label>
            {tooFew ? (
              <p className="qinput__error" role="alert">Add at least {MIN_SEAT_LIMIT} seats.</p>
            ) : (
              <p className="urg__shows">
                Your page shows: <strong>{plan.claimed} of {plan.total} seats claimed</strong>
              </p>
            )}
          </div>
        )}
      </section>

      <section className="qinput__card urg__card" onPointerDownCapture={() => focus('popups')} onFocusCapture={() => focus('popups')}>
        <div className="urg__row">
          <div className="urg__text">
            <h2 className="urg__title">Show sign-up pop-ups</h2>
            <p className="urg__desc">A small note pops up at the bottom left each time someone signs up.</p>
          </div>
          <Switch on={u.showPopups} label="Show sign-up pop-ups" onChange={(v) => onChange(v, 'showPopups')} />
        </div>

        {u.showPopups && (
          <div className="urg__body">
            <div className="urg__toast" aria-hidden="true">
              <span className="urg__toast-avatar">P</span>
              <span className="urg__toast-text">
                <span className="urg__toast-line">
                  <strong>Priya</strong> just signed up
                </span>
                <span className="urg__toast-sub">{u.showSeats ? `${plan.left} seats left` : 'just now'}</span>
              </span>
            </div>
            {/* How the pop-ups work, one tick per point. Numbers come from the
                same settings the page uses, so this always matches it.
                The seat lines only apply while "Show seats left" is on. */}
            <ul className="urg__facts">
              <li>
                <Check size={16} aria-hidden="true" />
                Names are common Indian first names, like {SAMPLE_NAMES.slice(0, 2).join(', ')} and {SAMPLE_NAMES[2]}
              </li>
              <li>
                <Check size={16} aria-hidden="true" />
                Each pop-up stays on screen for {POPUP_TIMING.visibleFor / 1000} seconds
              </li>
              <li>
                <Check size={16} aria-hidden="true" />
                Then a {POPUP_TIMING.pause / 1000}-second break with no pop-up, before the next one
              </li>
              {u.showSeats && (
                <>
                  <li>
                    <Check size={16} aria-hidden="true" />
                    Each one takes a seat: {plan.left}, {plan.left - 1}, {plan.left - 2} seats left…
                  </li>
                  <li>
                    <Check size={16} aria-hidden="true" />
                    It stops at {MIN_LEFT} seats left, so your page never looks full
                  </li>
                </>
              )}
            </ul>
          </div>
        )}
      </section>
    </div>
  );
}
