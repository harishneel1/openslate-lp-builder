import { useEffect, useRef, useState } from 'react';
import { ArrowRight, Check, FlaskConical, Info, Mail, Smartphone } from 'lucide-react';
import CodeBoxes, { CODE_LENGTH, emptyCode } from '../components/CodeBoxes';
import { coachAccount } from '../data/coachAccount';
import { loadTeam } from '../data/team';
import {
  BOOK_CALL_URL,
  FAIL_CODE,
  LANDING_URL,
  MAX_TRIES,
  RESEND_AFTER,
  TEAM_LOGIN_URL,
  WAIT_MINUTES,
  codeIsRight,
  logIn,
  loginDemo,
  nationalNumber,
  showMobile,
  showTime,
  startWait,
  validEmail,
  validMobile,
  waitUntil,
  whoIs,
} from '../data/coachLogin';
import '../components/PrototypeControls.css';
import './StudentSignIn.css'; // the card, fields, buttons and code boxes
import './CoachLogin.css';

// ------------------------------------------------------------
// The coach's log in, at /login: where the landing page's "Log in" goes,
// and what a signed-out coach sees in place of the dashboard (main.jsx).
// In the landing page's look: Poppins, the sunrise glow, paper grain and
// the openslate logo. Rules and the stand-in are in data/coachLogin.js.
//
//   1. Log in                         2. Enter the code
//      Log in to OpenSlate               Enter the 6-digit code
//      We'll text you a 6-digit code.    Sent to +91 98765 43210. Change
//      MOBILE NUMBER                     [ ][ ][ ][ ][ ][ ]
//      [+91 | 98765 43210        ]       [        Log in        ]
//      [      Send code          ]       Resend code in 0:24
//      ────────── or ──────────
//      [ ✉ Use email instead     ]
//      New here? Every account starts with a free call, …  Book a free call
//
//   No account: "No account with this number yet", [Book a free call],
//     Try another number. Nothing is sent, and nothing is signed up.
//   A team member's number: "You're on a team", [Go to team log in]
//     (they keep their own sign-in at the academy).
//
// The code logs in as soon as the 6th digit goes in. Wrong code: red boxes,
// cleared. After MAX_TRIES wrong codes: a WAIT_MINUTES wait for that number
// or email, with the other way in offered. Then the dashboard opens (or,
// while a deletion is pending, the Cancel deletion screen; main.jsx).
//
// signedOut: they just pressed Sign out, so say so
// ------------------------------------------------------------

export default function CoachLogin({ signedOut = false }) {
  const [by, setBy] = useState('phone'); // 'phone' | 'email'
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [error, setError] = useState(null);
  // What's showing: null (the log in), or { step: 'code' | 'none' | 'member', to }
  const [at, setAt] = useState(null);

  useEffect(() => {
    document.title = 'Log in · OpenSlate';
  }, []);

  const send = (e) => {
    e?.preventDefault();
    let to;
    if (by === 'phone') {
      if (!validMobile(phone)) return setError('Enter a 10-digit mobile number');
      to = { phone: nationalNumber(phone) };
    } else {
      if (!validEmail(email)) return setError('Enter an email, like name@example.com');
      to = { email: email.trim() };
    }
    setError(null);
    const who = whoIs(to);
    // Checked before any code is sent: no account, no SMS
    setAt({ step: who === 'owner' ? 'code' : who === 'member' ? 'member' : 'none', to });
    return undefined;
  };

  const swap = (next = by === 'phone' ? 'email' : 'phone') => {
    setBy(next);
    setError(null);
    setAt(null);
  };

  // Prototype controls: fill the box and go back to the start
  const fill = (kind, value) => {
    setBy(kind);
    if (kind === 'phone') setPhone(value);
    else setEmail(value);
    setError(null);
    setAt(null);
  };

  return (
    <div className="clg">
      <header className="clg__top">
        <OpenSlateMark />
      </header>

      <main className="ssi__card clg__card">
        {at?.step === 'code' ? (
          <CodeStep to={at.to} onChange={() => setAt(null)} onOtherWay={() => swap(at.to.phone ? 'email' : 'phone')} />
        ) : at?.step === 'none' ? (
          <NoAccount to={at.to} onBack={() => setAt(null)} />
        ) : at?.step === 'member' ? (
          <OnATeam onBack={() => setAt(null)} />
        ) : (
          <>
            {signedOut && (
              <p className="clg__done" role="status">
                <Check size={17} aria-hidden="true" />
                You’re signed out.
              </p>
            )}
            <h1 className="clg__title">Log in to OpenSlate</h1>
            <p className="clg__sub">
              {by === 'phone' ? 'We’ll text you a 6-digit code.' : 'We’ll email you a 6-digit code.'}
            </p>

            <form className="ssi__form" onSubmit={send} noValidate>
              {by === 'phone' ? (
                <>
                  <label className="ssi__label" htmlFor="clg-phone">
                    Mobile number
                  </label>
                  <div className={`ssi__field ${error ? 'ssi__field--error' : ''}`}>
                    <span className="ssi__country" aria-hidden="true">
                      <span className="ssi__flag">IN</span> +91
                    </span>
                    <input
                      id="clg-phone"
                      className="ssi__input"
                      type="tel"
                      inputMode="numeric"
                      autoComplete="tel-national"
                      placeholder="98765 43210"
                      maxLength={16}
                      value={phone}
                      autoFocus
                      aria-invalid={Boolean(error)}
                      aria-describedby={error ? 'clg-error' : 'clg-note'}
                      onChange={(e) => {
                        setPhone(e.target.value.replace(/[^\d +]/g, ''));
                        setError(null);
                      }}
                    />
                  </div>
                </>
              ) : (
                <>
                  <label className="ssi__label" htmlFor="clg-email">
                    Email
                  </label>
                  <div className={`ssi__field ${error ? 'ssi__field--error' : ''}`}>
                    <input
                      id="clg-email"
                      className="ssi__input"
                      type="email"
                      inputMode="email"
                      autoComplete="email"
                      placeholder="name@example.com"
                      value={email}
                      autoFocus
                      aria-invalid={Boolean(error)}
                      aria-describedby={error ? 'clg-error' : undefined}
                      onChange={(e) => {
                        setEmail(e.target.value);
                        setError(null);
                      }}
                    />
                  </div>
                </>
              )}

              {error ? (
                <p id="clg-error" className="ssi__error" role="alert">
                  {error}
                </p>
              ) : (
                by === 'phone' && (
                  <p id="clg-note" className="ssi__note">
                    <Info size={17} aria-hidden="true" />
                    Indian mobile numbers only, for now.
                  </p>
                )
              )}

              <button type="submit" className="ssi__btn">
                Send code
              </button>
            </form>

            <p className="ssi__or">
              <span>or</span>
            </p>

            <button type="button" className="ssi__btn ssi__btn--outline" onClick={() => swap()}>
              {by === 'phone' ? <Mail size={19} aria-hidden="true" /> : <Smartphone size={19} aria-hidden="true" />}
              {by === 'phone' ? 'Use email instead' : 'Use mobile number instead'}
            </button>

            <p className="clg__new">
              <strong>New here?</strong> Every account starts with a free call, where we learn what you need and set it
              all up. <a href={BOOK_CALL_URL}>Book a free call</a>
            </p>
          </>
        )}
      </main>

      <LoginControls onFill={fill} />
    </div>
  );
}

// The code step: six boxes, Log in, Change, Resend, and the wait after
// too many wrong codes
function CodeStep({ to, onChange, onOtherWay }) {
  const [code, setCode] = useState(emptyCode);
  const [error, setError] = useState(null);
  const [tries, setTries] = useState(0);
  const [until, setUntil] = useState(() => waitUntil(to));
  const [left, setLeft] = useState(RESEND_AFTER);
  const [resent, setResent] = useState(false);
  const boxes = useRef(null);
  // Focus the first box once the cleared boxes are on screen
  const refocus = () => requestAnimationFrame(() => boxes.current?.focus());
  const where = to.phone ? showMobile(to.phone) : to.email;
  const other = to.phone ? 'email' : 'mobile number';

  useEffect(() => {
    if (!until) boxes.current?.focus();
  }, [until]);

  useEffect(() => {
    if (left <= 0) return undefined;
    const t = setTimeout(() => setLeft((s) => s - 1), 1000);
    return () => clearTimeout(t);
  }, [left]);

  const check = (digits) => {
    const typed = digits.join('');
    if (typed.length < CODE_LENGTH) {
      setError('Enter the 6-digit code');
      boxes.current?.focus();
      return;
    }
    if (codeIsRight(typed)) {
      logIn();
      window.location.assign('/');
      return;
    }
    const wrong = tries + 1;
    setTries(wrong);
    setCode(emptyCode());
    if (wrong >= MAX_TRIES) {
      setUntil(startWait(to));
      return;
    }
    setError('That code isn’t right. Try again or resend it.');
    setResent(false);
    refocus();
  };

  const resend = () => {
    setCode(emptyCode());
    setLeft(RESEND_AFTER);
    setResent(true);
    setError(null);
    refocus();
  };

  if (until) {
    return (
      <>
        <h1 className="clg__title">Too many tries</h1>
        <p className="clg__sub">
          Wait {WAIT_MINUTES} minutes and try again after <strong>{showTime(until)}</strong>, or log in with your{' '}
          {other}.
        </p>
        <button type="button" className="ssi__btn" onClick={onOtherWay}>
          {to.phone ? <Mail size={19} aria-hidden="true" /> : <Smartphone size={19} aria-hidden="true" />}
          Use {other} instead
        </button>
      </>
    );
  }

  return (
    <>
      <h1 className="clg__title">Enter the 6-digit code</h1>
      <p className="clg__sub">
        Sent to <strong>{where}</strong>.{' '}
        <button type="button" className="ssi__link" onClick={onChange}>
          Change
        </button>
      </p>

      <form
        className="ssi__form"
        onSubmit={(e) => {
          e.preventDefault();
          check(code);
        }}
        noValidate
      >
        <CodeBoxes
          ref={boxes}
          value={code}
          invalid={Boolean(error)}
          onChange={(next) => {
            setCode(next);
            setError(null);
            // The 6th digit in: log in straight away
            if (next.every(Boolean) && next.join('').length === CODE_LENGTH) check(next);
          }}
        />

        {error && (
          <p className="ssi__error" role="alert">
            {error}
          </p>
        )}

        <button type="submit" className="ssi__btn">
          Log in
        </button>
      </form>

      <p className="ssi__resend" aria-live="polite">
        {left > 0 ? (
          <>
            {resent ? 'New code sent. ' : ''}Resend code in 0:{String(left).padStart(2, '0')}
          </>
        ) : (
          <button type="button" className="ssi__link" onClick={resend}>
            Resend code
          </button>
        )}
      </p>
    </>
  );
}

// No account with this number or email: no code, no sign-up. A free call first.
function NoAccount({ to, onBack }) {
  const what = to.phone ? 'number' : 'email';
  return (
    <>
      <h1 className="clg__title">No account with this {what} yet</h1>
      <p className="clg__sub">
        <strong>{to.phone ? showMobile(to.phone) : to.email}</strong> isn’t on OpenSlate yet. Every account starts
        with a free call, where we learn what you need and set it all up.
      </p>
      <a className="ssi__btn clg__btnlink" href={BOOK_CALL_URL}>
        Book a free call
        <ArrowRight size={18} aria-hidden="true" />
      </a>
      <p className="clg__new">
        <button type="button" className="ssi__link" onClick={onBack}>
          Try another {what}
        </button>
      </p>
    </>
  );
}

// A team member's number or email: they log in from the academy instead
function OnATeam({ onBack }) {
  return (
    <>
      <h1 className="clg__title">You’re on a team</h1>
      <p className="clg__sub">Team members log in from the academy page, with this same number or email.</p>
      <a className="ssi__btn clg__btnlink" href={TEAM_LOGIN_URL}>
        Go to team log in
        <ArrowRight size={18} aria-hidden="true" />
      </a>
      <p className="clg__new">
        <button type="button" className="ssi__link" onClick={onBack}>
          Try another number
        </button>
      </p>
    </>
  );
}

// The landing page's logo: the slate tile, then open·slate. Goes to the landing page.
function OpenSlateMark() {
  return (
    <a href={LANDING_URL} className="clg__mark" aria-label="OpenSlate home">
      <svg className="clg__tile" width="34" height="34" viewBox="0 0 34 34" aria-hidden="true">
        <rect width="34" height="34" rx="9" fill="#141414" />
        <circle cx="15" cy="18" r="7" fill="none" stroke="#fff" strokeWidth="3.2" />
        <circle cx="24.5" cy="9.5" r="3.6" fill="#c2560c" />
      </svg>
      <span className="clg__word">
        <span>open</span>
        <span className="clg__dot" aria-hidden="true" />
        <span>slate</span>
      </span>
    </a>
  );
}

// ---------- Prototype controls: not part of the product ----------
// Fill in a number or email to try each screen. Sign out (from your name at
// the foot of the sidebar) brings you back here.
function LoginControls({ onFill }) {
  const [open, setOpen] = useState(false);
  const [cleared, setCleared] = useState(false);
  const account = coachAccount();
  const member = loadTeam().find((m) => !m.owner && m.phone);

  return (
    <section className={`proto clg__proto ${open ? 'proto--open' : ''}`} aria-label="Prototype controls">
      <button type="button" className="proto__head" aria-expanded={open} onClick={() => setOpen((o) => !o)}>
        <FlaskConical size={16} aria-hidden="true" />
        <span className="proto__title">Prototype controls</span>
        <span className="proto__tag">For testing, not part of the product</span>
      </button>
      {open && (
        <div className="proto__body">
          <div className="proto__row">
            <span className="proto__label">Fill in</span>
            <div className="proto__controls">
              <button type="button" className="proto__btn" onClick={() => onFill('phone', nationalNumber(account.phone))}>
                Your number
              </button>
              <button type="button" className="proto__btn" onClick={() => onFill('email', account.email)}>
                Your email
              </button>
              <button type="button" className="proto__btn" onClick={() => onFill('phone', '9123456789')}>
                A number with no account
              </button>
              <button
                type="button"
                className="proto__btn"
                disabled={!member}
                onClick={() => onFill('phone', nationalNumber(member.phone))}
              >
                A team member’s number
              </button>
              <p className="proto__note">
                Any 6 digits log in. {FAIL_CODE} is always wrong; {MAX_TRIES} wrong codes start the wait.
                {!member && ' Add a team member in Settings → Team to try theirs.'}
              </p>
            </div>
          </div>
          <div className="proto__row">
            <span className="proto__label">Wait</span>
            <div className="proto__controls">
              <button
                type="button"
                className="proto__btn"
                onClick={() => {
                  loginDemo.clearWaits();
                  setCleared(true);
                }}
              >
                End the wait
              </button>
              <p className="proto__note">
                {cleared ? 'Done. Send the code again.' : 'Lets you try again straight away after too many tries.'}
              </p>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
