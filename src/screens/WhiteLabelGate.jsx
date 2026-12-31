import { useState } from 'react';
import { BadgeCheck, Globe, Mail, Palette, Video } from 'lucide-react';
import LinkCompare from '../components/LinkCompare';
import { CALL_URL, DEMO_CODE, WHITE_LABEL, unlockWhiteLabel, useWhiteLabel, whiteLabelDemo } from '../data/whiteLabel';
import { slotLabel } from '../data/whatsappSetupCall';
import './WhatsAppSetupCall.css'; // the code's field, and the demo code in Prototype controls
import './WhiteLabelGate.css';

// ------------------------------------------------------------
// Settings → White label until it's unlocked (data/whiteLabel.js), in
// place of the setup steps. It's bought and set up on a call.
//
//   ┌ dark ─────────────────────────────────────────┐
//   │ Give your students a link they’ll remember    │
//   │ [app.openslate.ai/login?…] → [academy.your…]  │
//   ├───────────────────────┬───────────────────────┤
//   │ ◍ Your own domain     │ ◍ Your name, logo …   │
//   │ ◍ Your brand colour   │ ◍ Emails from your …  │
//   ├ tinted ───────────────┼───────────────────────┤
//   │ ₹25,000 + GST         │ Have a code?          │
//   │ [Book a call]         │ [ ______ ] [Unlock]   │
//   └───────────────────────┴───────────────────────┘
//   Booked: when the call is, [Join call] [Reschedule] on the left
//
// The code is the only way in. Once it's typed the steps take this
// page's place, for good.
// ------------------------------------------------------------

const ICONS = { domain: Globe, brand: BadgeCheck, colour: Palette, email: Mail };

export default function WhiteLabelGate() {
  const { booking } = useWhiteLabel();
  const [code, setCode] = useState('');
  const [error, setError] = useState(null);
  const submit = (e) => {
    e.preventDefault();
    const result = unlockWhiteLabel(code);
    if (result.error) setError(result.error);
  };

  return (
    <>
      <div className="oh__panel-head">
        <h2 className="oh__panel-title">White label</h2>
        <p className="oh__panel-sub">Your students see your brand, not ours.</p>
      </div>
      <div className="settings__body wlg">
        <section className="wlg__hero" aria-labelledby="wlg-title">
          <h3 className="wlg__title" id="wlg-title">
            Give your students a link they’ll remember
          </h3>
          <p className="wlg__text">
            Today they need a long link to reach your academy, and it’s easy to lose. With white label, they just type
            your own address.
          </p>
          <LinkCompare />
        </section>

        <ul className="wlg__items">
          {WHITE_LABEL.items.map(({ id, text, note }) => {
            const Icon = ICONS[id];
            return (
              <li key={id} className="wlg__item">
                <span className="wlg__icon" aria-hidden="true">
                  <Icon size={20} />
                </span>
                <div>
                  <p className="wlg__item-title">{text}</p>
                  <p className="wlg__item-note">{note}</p>
                </div>
              </li>
            );
          })}
        </ul>

        <div className="wlg__actions">
          <section className="wlg__box wlg__box--call" aria-label="Book a call">
            {booking ? (
              <>
                <div>
                  <p className="wlg__label">Your call with our team</p>
                  <p className="wlg__big">{slotLabel(booking.startsAt)}</p>
                  <p className="wlg__small">We’ll answer your questions and set it up together.</p>
                </div>
                <div className="wlg__row">
                  <a className="oh__add wlg__book" href={booking.joinUrl} target="_blank" rel="noreferrer">
                    <Video size={16} aria-hidden="true" /> Join call
                  </a>
                  <a className="oh__edit wlg__book" href={CALL_URL} target="_blank" rel="noreferrer">
                    Reschedule
                  </a>
                </div>
              </>
            ) : (
              <>
                <div>
                  <p className="wlg__label">Pay once, keep it on any plan</p>
                  <p className="wlg__big">
                    {WHITE_LABEL.price} <small>{WHITE_LABEL.per}</small>
                  </p>
                  <p className="wlg__small">Talk to our team first. We set it up together.</p>
                </div>
                <div className="wlg__row">
                  <a className="oh__add wlg__book" href={CALL_URL} target="_blank" rel="noreferrer">
                    Book a call
                  </a>
                </div>
              </>
            )}
          </section>

          <form className="wlg__box" onSubmit={submit} noValidate>
            <div>
              <label className="wlg__label" htmlFor="wlg-code">
                White label code
              </label>
              <p
                className={`wlg__small ${error ? 'wlg__small--error' : ''}`}
                id="wlg-code-note"
                role={error ? 'alert' : undefined}
              >
                {error ?? 'Our team gives you this on the call.'}
              </p>
            </div>
            <div className="wlg__row">
              <input
                id="wlg-code"
                className={`po-input wsc__code-input wlg__code ${error ? 'po-input--error' : ''}`}
                value={code}
                inputMode="numeric"
                autoComplete="one-time-code"
                placeholder="6 digits"
                maxLength={7}
                onChange={(e) => {
                  setCode(e.target.value);
                  setError(null);
                }}
                aria-invalid={Boolean(error)}
                aria-describedby="wlg-code-note"
              />
              <button type="submit" className="oh__edit">
                Unlock
              </button>
            </div>
          </form>
        </div>
      </div>
    </>
  );
}

// ---------- Prototype controls: not part of the product ----------
// Here and on the pricing page: nothing booked, booked (tomorrow, 4 pm),
// or unlocked as if the code was typed
export function WhiteLabelControlRow() {
  const { booking, unlocked } = useWhiteLabel();
  const now = unlocked ? 'unlocked' : booking ? 'booked' : 'locked';
  return (
    <div className="proto__row">
      <span className="proto__label">White label</span>
      <div className="proto__controls">
        {[
          ['locked', 'Locked'],
          ['booked', 'Call booked'],
          ['unlocked', 'Unlocked'],
        ].map(([id, label]) => (
          <button key={id} type="button" className="proto__btn" aria-pressed={now === id} onClick={whiteLabelDemo[id]}>
            {label}
          </button>
        ))}
        <span className="proto__hint">Code: {DEMO_CODE}</span>
      </div>
    </div>
  );
}
