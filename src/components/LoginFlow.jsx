import { useEffect, useRef, useState } from 'react';
import { ArrowRight, Check, Info, Mail, Smartphone } from 'lucide-react';
import CodeBoxes, { CODE_LENGTH, emptyCode } from './CodeBoxes';
import {
  MAX_TRIES,
  RESEND_AFTER,
  WAIT_MINUTES,
  codeIsRight,
  nationalNumber,
  showMobile,
  showTime,
  startWait,
  clearSignedOutNote,
  signedOutNote,
  validEmail,
  validMobile,
  waitUntil,
} from '../data/coachLogin';
import '../screens/StudentSignIn.css'; // the card, fields, buttons and code boxes
import '../screens/CoachLogin.css';

// ------------------------------------------------------------
// The one log in, the same screen and steps for everyone: the coach and
// their team at /login (CoachLogin.jsx, OpenSlate's look) and students on
// the coach's academy (StudentSignIn.jsx, the coach's logo and name).
// Who they are only changes what opens afterwards.
//
//   1. Log in                         2. Enter the code
//      [logo]                            Enter the 6-digit code
//      Log in to OpenSlate               Sent to +91 98765 43210. Change
//      We'll text you a 6-digit code.    [ ][ ][ ][ ][ ][ ]
//      MOBILE NUMBER                     [        Log in        ]
//      [+91 | 98765 43210        ]       Resend code in 0:24
//      [      Send code          ]
//      ────────── or ──────────
//      [ ✉ Use email instead     ]
//      (newHere: what to do without an account)
//
//   No account (find returned null): "No account with this number yet",
//     newHere's words and button, Try another number. Nothing is sent.
//
// The code logs in as soon as the 6th digit goes in. Wrong code: red boxes,
// cleared. After MAX_TRIES wrong codes: a WAIT_MINUTES wait for that number
// or email, with the other way in offered. Rules and the stand-in (any 6
// digits, 000000 always wrong) are in data/coachLogin.js.
//
// mark: the logo at the top
// name: who they're logging in to ('OpenSlate', or the coach's business)
// find(to): who has this number or email, or null (no account); to is
//   { phone: '9876543210' } or { email }
// onLogIn(who, to): the code was right
// newHere: null, or { text, label, href }: shown under the form and on No account
// look: 'openslate' (the landing page's glow and grain) or 'academy' (plain,
//   in the coach's colour)
// controls(fill): prototype controls under the card; fill(kind, value)
//   puts a number or email in the box
// ------------------------------------------------------------

export default function LoginFlow({ mark, name, find, onLogIn, newHere = null, look = 'openslate', controls = null }) {
  const [by, setBy] = useState('phone'); // 'phone' | 'email'
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [error, setError] = useState(null);
  // What's showing: null (the log in), { step: 'code', to, who } or { step: 'none', to }
  const [at, setAt] = useState(null);
  // "You're signed out", once, straight after Sign out
  const [signedOut] = useState(signedOutNote);
  useEffect(clearSignedOutNote, []);

  useEffect(() => {
    document.title = `Log in · ${name}`;
  }, [name]);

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
    // Checked before any code is sent: no account, no SMS
    const who = find(to);
    setAt(who ? { step: 'code', to, who } : { step: 'none', to });
    return undefined;
  };

  const swap = (next = by === 'phone' ? 'email' : 'phone') => {
    setBy(next);
    setError(null);
    setAt(null);
  };

  const fill = (kind, value) => {
    setBy(kind);
    if (kind === 'phone') setPhone(value);
    else setEmail(value);
    setError(null);
    setAt(null);
  };

  return (
    <div className={`clg clg--${look}`}>
      <header className="clg__top">{mark}</header>

      <main className="ssi__card clg__card">
        {at?.step === 'code' ? (
          <CodeStep
            to={at.to}
            onRight={() => onLogIn(at.who, at.to)}
            onChange={() => setAt(null)}
            onOtherWay={() => swap(at.to.phone ? 'email' : 'phone')}
          />
        ) : at?.step === 'none' ? (
          <NoAccount to={at.to} name={name} newHere={newHere} onBack={() => setAt(null)} />
        ) : (
          <>
            {signedOut && (
              <p className="clg__done" role="status">
                <Check size={17} aria-hidden="true" />
                You’re signed out.
              </p>
            )}
            <h1 className="clg__title">Log in to {name}</h1>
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

            {newHere && (
              <p className="clg__new">
                <strong>New here?</strong> {newHere.text} <a href={newHere.href}>{newHere.label}</a>
              </p>
            )}
          </>
        )}
      </main>

      {controls?.(fill)}
    </div>
  );
}

// The code step: six boxes, Log in, Change, Resend, and the wait after
// too many wrong codes. Also the sign-up's (CoachSignup.jsx).
// onOtherWay: null when there's no other way in (the wait just says when)
// button: the submit button's words
export function CodeStep({ to, onRight, onChange, onOtherWay = null, button = 'Log in' }) {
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
      onRight();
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
          Wait {WAIT_MINUTES} minutes and try again after <strong>{showTime(until)}</strong>
          {onOtherWay ? `, or log in with your ${other}.` : '.'}
        </p>
        {onOtherWay && (
          <button type="button" className="ssi__btn" onClick={onOtherWay}>
            {to.phone ? <Mail size={19} aria-hidden="true" /> : <Smartphone size={19} aria-hidden="true" />}
            Use {other} instead
          </button>
        )}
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
          {button}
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

// No account with this number or email: no code, no sign-up
function NoAccount({ to, name, newHere, onBack }) {
  const what = to.phone ? 'number' : 'email';
  return (
    <>
      <h1 className="clg__title">No account with this {what} yet</h1>
      <p className="clg__sub">
        <strong>{to.phone ? showMobile(to.phone) : to.email}</strong> isn’t on {name} yet.
        {newHere ? ` ${newHere.text}` : ''}
      </p>
      {newHere && (
        <a className="ssi__btn clg__btnlink" href={newHere.href}>
          {newHere.label}
          <ArrowRight size={18} aria-hidden="true" />
        </a>
      )}
      <p className="clg__new">
        <button type="button" className="ssi__link" onClick={onBack}>
          Try another {what}
        </button>
      </p>
    </>
  );
}
