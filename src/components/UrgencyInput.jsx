import { useEffect } from 'react';
import { Check } from 'lucide-react';
import { urgencyOf, announceUrgency, POPUP_TIMING, SAMPLE_NAMES } from '../data/urgency';
import '../screens/WebinarReminders.css'; // the on/off switch (rm__switch)
import './QuestionInput.css';
import './UrgencyInput.css';

// The last landing step, "Create urgency": one switch, on to start.
//   Show sign-up pop-ups → "Priya just signed up"
// Saved as showPopups. The seat line ("Almost full. Only 5 seats left!") is
// on every page, so there's nothing to set for it here (data/urgency.js).
// PROTOTYPE ONLY: the names are samples (data/urgency.js).
function Switch({ on, label, onChange }) {
  return (
    <button type="button" role="switch" aria-checked={on} aria-label={label} className="rm__switch" onClick={() => onChange(!on)}>
      <span className="rm__switch-thumb" aria-hidden="true" />
    </button>
  );
}

export default function UrgencyInput({ answers, onChange }) {
  const u = urgencyOf(answers);

  // Save the default so the page and the review rows show it
  useEffect(() => {
    if (answers.showPopups === undefined) onChange(true, 'showPopups');
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  // Tell the example panel what's on, so its live demo follows the switch
  useEffect(() => {
    announceUrgency({ showPopups: u.showPopups });
  }, [u.showPopups]);

  return (
    <div className="qinput urg">
      <section className="qinput__card urg__card">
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
                <span className="urg__toast-sub">just now</span>
              </span>
            </div>
            {/* How the pop-ups work, one tick per point. Numbers come from the
                same settings the page uses, so this always matches it. */}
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
            </ul>
          </div>
        )}
      </section>
    </div>
  );
}
