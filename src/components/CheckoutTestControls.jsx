import { useState } from 'react';
import { ChevronDown, FlaskConical } from 'lucide-react';
import { TEST_BUYERS, WRONG_CODE, resetTestBuyers, showNumber } from '../data/buyerIdentity';
import { EMPTY_CONTACT } from './VerifiedContact';
import './PrototypeControls.css';
import './VerifiedContact.css';

// ------------------------------------------------------------
// Prototype controls under every checkout (call, contract, webinar
// sign-up): for trying each case of the phone-first details without
// remembering numbers. Not part of the product, and it says so;
// developers leave it out.
//
//   Test numbers   [Known buyer 98765 00001] [New buyer …02] [New, email taken …03]
//   Codes          Any 6 digits work. 000000 is always wrong.
//   Slot hold      [1 minute] [10 minutes]          (calls only)
//   Start again    [Reset test buyers]
//
// setContact: the page's details (VerifiedContact.jsx). A test number
// goes in at the start, as if typed, ready for Send code.
// hold: the call checkout's &hold (seconds), or undefined on pages with no hold.
// ------------------------------------------------------------

const OPEN_KEY = 'pagebuilder:checkout-test-controls-open';

// The page again, with &hold set (or taken away)
function reloadWithHold(seconds) {
  const url = new URL(window.location.href);
  if (seconds) url.searchParams.set('hold', String(seconds));
  else url.searchParams.delete('hold');
  window.location.assign(url.toString());
}

export default function CheckoutTestControls({ setContact, hold, showHold = false }) {
  const [open, setOpen] = useState(() => {
    try {
      return sessionStorage.getItem(OPEN_KEY) !== '0'; // open until closed once
    } catch {
      return true;
    }
  });
  const [done, setDone] = useState(null); // what the last click did, said under the buttons
  const toggle = () =>
    setOpen((o) => {
      try {
        sessionStorage.setItem(OPEN_KEY, o ? '0' : '1');
      } catch {
        // fine: it just won't be remembered
      }
      return !o;
    });

  const use = (buyer) => {
    setContact((c) => ({ ...EMPTY_CONTACT, name: c.name, phone: showNumber(buyer.phone) }));
    setDone(`${buyer.label}: ${showNumber(buyer.phone)} is in the phone field. Press Send code.`);
    requestAnimationFrame(() => document.querySelector('#co-phone, #su-phone')?.focus());
  };

  const shortHold = Number(hold) === 60;

  return (
    <section className={`proto co__proto ${open ? 'proto--open' : ''}`} aria-label="Prototype controls">
      <button type="button" className="proto__head" aria-expanded={open} onClick={toggle}>
        <FlaskConical size={16} aria-hidden="true" />
        <span className="proto__title">Prototype controls</span>
        <span className="proto__tag">For testing, not part of the product</span>
        <ChevronDown size={16} className="proto__chevron" aria-hidden="true" />
      </button>

      {open && (
        <div className="proto__body">
          <div className="proto__row">
            <span className="proto__label">Test numbers</span>
            <div className="proto__controls">
              {TEST_BUYERS.map((b) => (
                <button key={b.phone} type="button" className="proto__btn" onClick={() => use(b)}>
                  {b.label} · {showNumber(b.phone)}
                </button>
              ))}
              <ul className="proto__note co__proto-list">
                {TEST_BUYERS.map((b) => (
                  <li key={b.phone}>
                    <strong>{b.label}:</strong> {b.note}
                  </li>
                ))}
                <li>
                  Any real number works too. It counts as known if it has booked, registered or bought from you in this
                  browser.
                </li>
              </ul>
              {done && (
                <p className="proto__note" role="status">
                  {done}
                </p>
              )}
            </div>
          </div>

          <div className="proto__row">
            <span className="proto__label">Codes</span>
            <div className="proto__controls">
              <p className="proto__note co__proto-plain">
                No SMS is sent. Any 6 digits are right, except <strong>{WRONG_CODE}</strong>, which is always wrong.
                Resend unlocks after 30 seconds.
              </p>
            </div>
          </div>

          {showHold && (
            <div className="proto__row">
              <span className="proto__label">Slot hold</span>
              <div className="proto__controls">
                <button type="button" className="proto__btn" aria-pressed={shortHold} onClick={() => reloadWithHold(60)}>
                  1 minute
                </button>
                <button type="button" className="proto__btn" aria-pressed={!hold} onClick={() => reloadWithHold(null)}>
                  10 minutes
                </button>
                <p className="proto__note">
                  The hold keeps counting while they wait for the code. Use 1 minute to see it run out mid-way. Reloads the page.
                </p>
              </div>
            </div>
          )}

          <div className="proto__row">
            <span className="proto__label">Start again</span>
            <div className="proto__controls">
              <button
                type="button"
                className="proto__btn"
                onClick={() => {
                  resetTestBuyers();
                  setContact(EMPTY_CONTACT);
                  setDone('Test buyers reset: 98765 00001 is known again, 00002 and 00003 are new again.');
                }}
              >
                Reset test buyers
              </button>
              <p className="proto__note">
                A test number you’ve checked out with becomes known. This makes the new ones new again.
              </p>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
