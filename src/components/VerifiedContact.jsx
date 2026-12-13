import { useEffect, useRef, useState } from 'react';
import { CheckCircle2, Lock } from 'lucide-react';
import CodeBoxes, { CODE_LENGTH, emptyCode } from './CodeBoxes';
import { COUNTRY_CODES } from '../data/checkoutRules';
import { RESEND_AFTER, codeIsRight, emailTakenBy, linkedTo } from '../data/buyerIdentity';
import '../screens/StudentSignIn.css'; // the code boxes' look (.ssi__code, .ssi__digit)
import './VerifiedContact.css';

// ------------------------------------------------------------
// "Your details" on every checkout: the 1:1 call checkout, the contract
// checkout and the webinar sign-up page. The phone number comes first and
// is who they are (data/buyerIdentity.js): one phone = one email.
//
//   Name   [Priya Sharma          ]   always first, editable
//   1. phone     [+91 | 98765 00001 ] [Send code]
//   2. code      Sent to +91 98765 00001. Change
//                [ ][ ][ ][ ][ ][ ]   (checks itself on the 6th digit)
//                Resend code in 0:24
//   3. done      +91 98765 00001  ✓ Verified · Change
//                Email  [priya.sharma@…     🔒]  known number: locked
//                       "You can change this in your account settings."
//                No extra button: the right code is the step. The page
//                then shows the questions, coupon, GST and an enabled Pay
//                (contactReady). A new number's email is checked when
//                they leave the box, and again at Pay.
//
// Controlled: the page keeps `contact` (useState(EMPTY_CONTACT)) so it can
// read the details at Pay, and Prototype controls can put a test number in.
//   contact: { code, phone, stage: 'phone' | 'code' | 'done',
//              name, email, locked (the email came from their number) }
// errors: the page's own messages for name / email / phone after Pay
// (checkContact), shown under those fields.
// prefix: 'co' (checkouts) or 'su' (webinar sign-up): the inputs' ids are
// <prefix>-phone, <prefix>-name, <prefix>-email, so Pay can focus a miss.
// preview: the creator's preview: every field shows, nothing is sent.
// ------------------------------------------------------------

export const EMPTY_CONTACT = { code: '+91', phone: '', stage: 'phone', name: '', email: '', locked: false };

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const digits = (v) => String(v ?? '').replace(/\D/g, '');

// Their details are confirmed: the rest of the form can show
export const contactReady = (contact) => contact.stage === 'done';

// Under Pay while it's still off: what to do first
// (the page passes its contact; one message for now)
export const contactNote = () => 'Verify your phone number to continue.';

// '+91 98765 00001', as checkouts save it
export const contactPhone = (contact) => `${contact.code} ${contact.phone.trim()}`;

// The number without its country code or a leading 0, as people paste it:
// '+91 98765 00001', '098765 00001', '9876500001' → '9876500001'
function nationalOf(code, phone) {
  const d = digits(phone);
  const cc = digits(code);
  if (d.length > 10 && d.startsWith(cc)) return d.slice(cc.length);
  return d.replace(/^0/, '');
}

function checkPhone({ code, phone }) {
  const d = nationalOf(code, phone);
  if (!d) return 'Enter your phone number';
  if (code === '+91') return /^[6-9]\d{9}$/.test(d) ? null : 'Enter a 10-digit mobile number';
  return d.length < 6 || d.length > 15 ? 'Enter a valid phone number' : null;
}

// At Pay: an error per field, null where it's fine
export function checkContact(contact) {
  const email = contact.email.trim();
  return {
    phone: contact.stage === 'done' ? null : 'Verify your phone number first',
    name: contact.name.trim() ? null : 'Enter your name',
    email: !email
      ? 'Enter your email address'
      : !EMAIL.test(email)
        ? 'Enter an email address like name@example.com'
        : !contact.locked && emailTakenBy(email, contact.code, contact.phone)
          ? 'This email is already used with another phone number. Use a different email.'
          : null,
  };
}

const clock = (s) => `0:${String(s).padStart(2, '0')}`;

export default function VerifiedContact({ contact, setContact, errors = {}, onFix, prefix = 'co', emailHint, preview = false }) {
  const [code, setCode] = useState(emptyCode);
  const [codeError, setCodeError] = useState(null);
  const [own, setOwn] = useState({}); // this block's own messages: phone, name, email
  const [left, setLeft] = useState(0); // seconds until "Resend code"
  const [resent, setResent] = useState(false);
  const boxes = useRef(null);
  const nameRef = useRef(null);
  const emailRef = useRef(null);
  const id = (key) => `${prefix}-${key}`;
  const { stage } = contact;

  // The resend countdown
  useEffect(() => {
    if (left <= 0) return undefined;
    const t = setTimeout(() => setLeft((s) => s - 1), 1000);
    return () => clearTimeout(t);
  }, [left]);

  // The code step: the first box. Once verified: the first thing still empty.
  useEffect(() => {
    if (stage === 'code') requestAnimationFrame(() => boxes.current?.focus());
    if (stage === 'done') {
      requestAnimationFrame(() => {
        if (!contact.name.trim()) nameRef.current?.focus();
        else if (!contact.email.trim()) emailRef.current?.focus();
      });
    }
    // Only when the step changes
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [stage]);

  const update = (changes) => setContact((c) => ({ ...c, ...changes }));
  const error = (key) => own[key] ?? errors[key] ?? null;
  const clear = (key) => {
    if (own[key]) setOwn((o) => ({ ...o, [key]: null }));
    if (errors[key]) onFix?.(key);
  };

  const sendCode = () => {
    const problem = checkPhone(contact);
    setOwn((o) => ({ ...o, phone: problem }));
    if (problem) return;
    setCode(emptyCode());
    setCodeError(null);
    setResent(false);
    setLeft(RESEND_AFTER);
    onFix?.('phone');
    // Saved tidy: '98765 00001' for India, the digits elsewhere
    const national = nationalOf(contact.code, contact.phone);
    update({ stage: 'code', phone: contact.code === '+91' ? national.replace(/^(\d{5})(\d{5})$/, '$1 $2') : national });
  };

  const resend = () => {
    setCode(emptyCode());
    setCodeError(null);
    setResent(true);
    setLeft(RESEND_AFTER);
    requestAnimationFrame(() => boxes.current?.focus());
  };

  // Back to the number: an email that came from the old number goes with it
  const changeNumber = () => {
    setCode(emptyCode());
    setCodeError(null);
    setOwn({});
    setContact((c) => ({ ...c, stage: 'phone', email: c.locked ? '' : c.email, locked: false }));
  };

  const checkCode = (typed) => {
    const text = typed.join('');
    if (text.length < CODE_LENGTH) {
      setCodeError('Enter the 6-digit code');
      boxes.current?.focus();
      return;
    }
    if (!codeIsRight(text)) {
      setCode(emptyCode());
      setCodeError('That code isn’t right. Check the SMS and try again, or resend it.');
      setResent(false);
      requestAnimationFrame(() => boxes.current?.focus());
      return;
    }
    // Right: now (and only now) look the number up
    const linked = linkedTo(contact.code, contact.phone);
    setContact((c) =>
      linked
        ? { ...c, stage: 'done', name: c.name.trim() ? c.name : linked.name ?? '', email: linked.email, locked: true }
        : { ...c, stage: 'done', email: c.locked ? '' : c.email, locked: false },
    );
  };

  // A new number's email, checked as soon as they leave the box
  // (format, and not already someone else's); Pay checks it again
  const checkEmail = () => {
    if (contact.locked || !contact.email.trim()) return;
    setOwn((o) => ({ ...o, email: checkContact(contact).email }));
  };

  // Enter in a field moves the step on instead of sending the whole form
  const onEnter = (fn) => (e) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      fn();
    }
  };

  const aria = (key, hasHint = false) => ({
    'aria-required': true,
    'aria-invalid': error(key) ? true : undefined,
    'aria-describedby': [hasHint && `${id(key)}-hint`, error(key) && `${id(key)}-error`].filter(Boolean).join(' ') || undefined,
  });

  const message = (key) =>
    error(key) && (
      <p className="co-field__error" id={`${id(key)}-error`}>
        {error(key)}
      </p>
    );

  const label = (key, text) => (
    <label className="co-field__label" htmlFor={id(key)}>
      {text}
      <span className="co-field__req" aria-hidden="true">
        {' '}*
      </span>
    </label>
  );

  // ---------- The phone: typed, waiting for its code, or verified ----------
  const phoneField =
    stage === 'phone' || preview ? (
      <div className={error('phone') ? 'co-field co-field--error' : 'co-field'}>
        {label('phone', 'Phone number')}
        {!preview && (
          <p className="co-field__hint" id={`${id('phone')}-hint`}>
            We’ll text you a 6-digit code to confirm it’s you.
          </p>
        )}
        <div className="co-phone vc__phone">
          <select
            className="co-input co-select co-phone__code"
            aria-label="Country code"
            value={contact.code}
            onChange={(e) => {
              update({ code: e.target.value });
              clear('phone');
            }}
          >
            {COUNTRY_CODES.map((c) => (
              <option key={c.code} value={c.code} title={c.name}>
                {c.code}
              </option>
            ))}
          </select>
          <input
            id={id('phone')}
            className="co-input"
            type="tel"
            autoComplete={preview ? 'off' : 'tel-national'}
            inputMode="tel"
            value={contact.phone}
            onChange={(e) => {
              update({ phone: e.target.value });
              clear('phone');
            }}
            onKeyDown={preview ? undefined : onEnter(sendCode)}
            {...aria('phone', !preview)}
          />
          {!preview && (
            <button type="button" className="vc__send" onClick={sendCode}>
              Send code
            </button>
          )}
        </div>
        {message('phone')}
      </div>
    ) : (
      <div className="co-field">
        <span className="co-field__label">Phone number</span>
        <p className="vc__number">
          <span className="vc__number-text">{contactPhone(contact)}</span>
          {stage !== 'code' && (
            <span className="vc__verified">
              <CheckCircle2 size={15} aria-hidden="true" /> Verified
            </span>
          )}
          <button type="button" className="co__link vc__change" onClick={changeNumber}>
            Change
          </button>
        </p>
      </div>
    );

  return (
    <div className="vc">
      {/* Name first, as on any checkout; it isn't who they are, so it's never locked */}
      <div className={error('name') ? 'co-field co-field--error' : 'co-field'}>
        {label('name', 'Name')}
        <input
          id={id('name')}
          ref={nameRef}
          className="co-input"
          type="text"
          autoComplete={preview ? 'off' : 'name'}
          value={contact.name}
          onChange={(e) => {
            update({ name: e.target.value });
            clear('name');
          }}
          onKeyDown={preview || stage !== 'phone' ? undefined : onEnter(() => document.getElementById(id('phone'))?.focus())}
          {...aria('name')}
        />
        {message('name')}
      </div>

      {phoneField}

      {/* ---------- The code ---------- */}
      {stage === 'code' && !preview && (
        <div className={codeError ? 'co-field co-field--error vc__code' : 'co-field vc__code'}>
          <span className="co-field__label">Enter the 6-digit code</span>
          <p className="co-field__hint">We sent it by SMS to {contactPhone(contact)}.</p>
          <CodeBoxes
            ref={boxes}
            value={code}
            invalid={Boolean(codeError)}
            onChange={(next) => {
              setCode(next);
              setCodeError(null);
              // The 6th digit in: check it straight away
              if (next.every(Boolean)) checkCode(next);
            }}
          />
          {codeError && (
            <p className="co-field__error" role="alert">
              {codeError}
            </p>
          )}
          <div className="vc__code-foot">
            <button type="button" className="vc__verify" onClick={() => checkCode(code)}>
              Verify
            </button>
            <p className="vc__resend" aria-live="polite">
              {left > 0 ? (
                <>
                  {resent ? 'New code sent. ' : ''}Resend code in {clock(left)}
                </>
              ) : (
                <button type="button" className="co__link" onClick={resend}>
                  Resend code
                </button>
              )}
            </p>
          </div>
        </div>
      )}

      {/* ---------- The email, once the number is theirs ---------- */}
      {(stage === 'done' || preview) && (
        <>
          <div className={error('email') ? 'co-field co-field--error' : 'co-field'}>
            {label('email', 'Email')}
            <p className="co-field__hint" id={`${id('email')}-hint`}>
              {contact.locked ? 'This email is linked to your phone number.' : emailHint}
            </p>
            {contact.locked ? (
              <div className="vc__locked">
                <input
                  id={id('email')}
                  ref={emailRef}
                  className="co-input vc__locked-input"
                  type="email"
                  value={contact.email}
                  readOnly
                  aria-readonly="true"
                  aria-describedby={`${id('email')}-hint ${id('email')}-note`}
                />
                <Lock size={15} className="vc__lock" aria-hidden="true" />
              </div>
            ) : (
              <input
                id={id('email')}
                ref={emailRef}
                className="co-input"
                type="email"
                autoComplete={preview ? 'off' : 'email'}
                inputMode="email"
                value={contact.email}
                onChange={(e) => {
                  update({ email: e.target.value });
                  clear('email');
                }}
                onBlur={checkEmail}
                {...aria('email', true)}
              />
            )}
            {contact.locked && (
              <p className="vc__note" id={`${id('email')}-note`}>
                You can change this in your account settings.
              </p>
            )}
            {message('email')}
          </div>
        </>
      )}
    </div>
  );
}
