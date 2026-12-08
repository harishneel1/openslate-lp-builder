import { useEffect, useRef, useState } from 'react';
import { Camera, Check, Info, Mail, Smartphone } from 'lucide-react';
import Drawer from './Drawer';
import CodeBoxes, { CODE_LENGTH, emptyCode } from './CodeBoxes';
import { EMAIL, INDIAN_MOBILE, fullPhone, showPhone } from '../data/students';
import { readPhoto } from '../utils/readPhoto';
import '../screens/StudentSignIn.css'; // the code boxes' look (.ssi__code, .ssi__digit)
import './AccountSections.css';

// ------------------------------------------------------------
// The parts of an account page both sides share, so they look and work
// the same: the coach's Settings → Account (AccountSettings.jsx) and the
// student's My account (AccountPage.jsx).
//
//   <AccountSection title sub>   a titled section, a rule under it
//   <PhotoPicker>                the round photo, Change photo, Remove
//   <NameField>                  Name, and Save once it's changed
//   <BioField>                   Bio, a few lines about them, and Save
//                                once it's changed (the student's only)
//   <SignInDetails>              Phone number and Email, each with Edit
//                                (Add when there's no email), opening
//                                the drawer: the new one, Send OTP, then
//                                the code sent to the NEW one
//
// Each page says how to save: these never know whose account it is.
// UI only: no code is sent, and any 6 digits work.
// ------------------------------------------------------------

export function AccountSection({ id, title, sub, children }) {
  return (
    <section className="acs-section" aria-labelledby={id}>
      <h3 className="acs-section__title" id={id}>
        {title}
      </h3>
      {sub && <p className="acs-section__sub">{sub}</p>}
      {children}
    </section>
  );
}

// ---------- The photo ----------
// photo: a data URL, or null
// placeholder: what shows until there's a photo (their initials)
// tint: the academy's look, initials on our orange tint
// onSave(photo | null) → { error } when it couldn't be saved
export function PhotoPicker({ photo, placeholder, tint = false, onSave }) {
  const [error, setError] = useState(null);
  const picker = useRef(null);
  const pick = () => picker.current?.click();

  const save = (next) => setError(onSave(next)?.error ?? null);

  const picked = async (e) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    try {
      save(await readPhoto(file, { maxSide: 256 }));
    } catch (err) {
      setError(err.message);
    }
  };

  return (
    <>
      <div className="acs-photo">
        <button
          type="button"
          className={`acs-photo__pic ${tint ? 'acs-photo__pic--tint' : ''}`}
          aria-label={photo ? 'Change photo' : 'Add a photo'}
          onClick={pick}
        >
          {photo ? <img src={photo} alt="" /> : <span aria-hidden="true">{placeholder}</span>}
          <span className="acs-photo__cam" aria-hidden="true">
            <Camera size={16} />
          </span>
        </button>
        <div className="acs-photo__actions">
          <button type="button" className="acs-btn acs-btn--quiet" onClick={pick}>
            {photo ? 'Change photo' : 'Add photo'}
          </button>
          {photo && (
            <button type="button" className="acs-btn acs-btn--quiet" onClick={() => save(null)}>
              Remove
            </button>
          )}
          <input ref={picker} type="file" accept="image/jpeg,image/png,image/webp" hidden onChange={picked} />
        </div>
      </div>
      {error && (
        <p className="acs-error" role="alert">
          {error}
        </p>
      )}
    </>
  );
}

// ---------- The name ----------
// name: theirs now ('' when we don't know it)
// onSave(name) → { error } when it couldn't be saved
export function NameField({ name, onSave }) {
  const [draft, setDraft] = useState(name);
  const [touched, setTouched] = useState(false);
  const [saved, setSaved] = useState(false);
  const [error, setError] = useState(null);
  const clean = draft.trim();
  const changed = clean !== name;
  const empty = touched && !clean;

  const save = (e) => {
    e.preventDefault();
    if (!clean || !changed) return;
    const failed = onSave(clean)?.error;
    if (failed) return setError(failed);
    setSaved(true);
  };

  return (
    <form className="acs-name" onSubmit={save} noValidate>
      <label className="acs-label" htmlFor="acs-name">
        Name
      </label>
      <div className="acs-name__row">
        <input
          id="acs-name"
          className={`acs-name__input ${empty ? 'acs-name__input--error' : ''}`}
          value={draft}
          maxLength={60}
          autoComplete="name"
          aria-invalid={empty}
          onChange={(e) => {
            setDraft(e.target.value);
            setTouched(true);
            setSaved(false);
            setError(null);
          }}
        />
        <button type="submit" className="acs-btn acs-btn--primary" disabled={!changed || !clean}>
          Save
        </button>
      </div>
      {empty ? (
        <p className="acs-error">Enter your name</p>
      ) : error ? (
        <p className="acs-error" role="alert">
          {error}
        </p>
      ) : (
        saved &&
        !changed && (
          <p className="acs-saved" role="status">
            <Check size={16} aria-hidden="true" /> Saved
          </p>
        )
      )}
    </form>
  );
}

// ---------- Bio ----------
// A few lines about them, up to max characters. It can be cleared: Save
// with nothing in it removes it. The count shows once they're near the end.
// onSave(bio) → { error } when it couldn't be saved
export function BioField({ bio, max, onSave }) {
  const [draft, setDraft] = useState(bio);
  const [saved, setSaved] = useState(false);
  const [error, setError] = useState(null);
  const clean = draft.trim();
  const changed = clean !== bio;
  const near = draft.length >= max - 50;

  const save = (e) => {
    e.preventDefault();
    if (!changed) return;
    const failed = onSave(clean)?.error;
    if (failed) return setError(failed);
    setSaved(true);
  };

  return (
    <form className="acs-bio" onSubmit={save} noValidate>
      <label className="acs-label" htmlFor="acs-bio">
        Bio
      </label>
      <textarea
        id="acs-bio"
        className="acs-bio__input"
        value={draft}
        rows={3}
        maxLength={max}
        onChange={(e) => {
          setDraft(e.target.value);
          setSaved(false);
          setError(null);
        }}
      />
      <div className="acs-bio__foot">
        {error ? (
          <p className="acs-error" role="alert">
            {error}
          </p>
        ) : saved && !changed ? (
          <p className="acs-saved" role="status">
            <Check size={16} aria-hidden="true" /> Saved
          </p>
        ) : (
          <span />
        )}
        <div className="acs-bio__end">
          {near && (
            <span className="acs-bio__count">
              {draft.length}/{max}
            </span>
          )}
          <button type="submit" className="acs-btn acs-btn--primary" disabled={!changed}>
            Save
          </button>
        </div>
      </div>
    </form>
  );
}

// ---------- Sign-in details: phone and email ----------
const CONTACT = {
  phone: { label: 'Phone number', thing: 'number', Icon: Smartphone, done: 'Number updated' },
  email: { label: 'Email', thing: 'email', Icon: Mail, done: 'Email updated' },
};

// phone, email: what they sign in with now ('+91 98765 43210'); email may
//   be empty (signed in with their number): "Not added", and Add
// check(kind, value) → why it can't be used (beyond the form's own
//   checks), or null. value: '+91 9876543210', or a lower-case email
// onSave(kind, value) → { error } when it couldn't be saved
export function SignInDetails({ phone, email, check = () => null, onSave }) {
  const [editing, setEditing] = useState(null); // 'phone' | 'email' | null
  const [updated, setUpdated] = useState(null); // the one just changed
  const now = { phone, email };

  return (
    <AccountSection
      id="acs-signin"
      title="Sign-in details"
      sub="What you sign in with. A one-time code confirms every change."
    >
      <ul className="acs-rows">
        {['phone', 'email'].map((kind) => {
          const { label, Icon, done } = CONTACT[kind];
          const value = now[kind];
          return (
            <li key={kind} className="acs-row">
              <span className="acs-row__icon" aria-hidden="true">
                <Icon size={18} />
              </span>
              <div className="acs-row__text">
                <span className="acs-row__label">{label}</span>
                <span className="acs-row__value">{value ? (kind === 'phone' ? showPhone(value) : value) : 'Not added'}</span>
                {kind === 'phone' && <span className="acs-row__note">Only Indian numbers for now</span>}
                {updated === kind && (
                  <span className="acs-saved" role="status">
                    <Check size={16} aria-hidden="true" /> {done}
                  </span>
                )}
              </div>
              <button
                type="button"
                className="acs-btn acs-btn--quiet"
                aria-label={`${value ? 'Edit' : 'Add'} ${label.toLowerCase()}`}
                onClick={() => {
                  setUpdated(null);
                  setEditing(kind);
                }}
              >
                {value ? 'Edit' : 'Add'}
              </button>
            </li>
          );
        })}
      </ul>

      {editing && (
        <ContactDrawer
          kind={editing}
          current={now[editing]}
          check={check}
          onSave={onSave}
          onClose={() => setEditing(null)}
          onDone={() => {
            setUpdated(editing);
            setEditing(null);
          }}
        />
      )}
    </AccountSection>
  );
}

const RESEND_AFTER = 30;
const bare = (v) => String(v ?? '').replace(/\s/g, '');

// The new number or email, then the code sent to it
function ContactDrawer({ kind, current, check, onSave, onClose, onDone }) {
  const { label, thing } = CONTACT[kind];
  const [draft, setDraft] = useState('');
  const [error, setError] = useState(null);
  const [sentTo, setSentTo] = useState(null); // the new value, once the code's "sent"
  const [code, setCode] = useState(emptyCode);
  const [left, setLeft] = useState(RESEND_AFTER);
  const field = useRef(null);
  const boxes = useRef(null);
  const id = `acs-new-${kind}`;

  useEffect(() => {
    requestAnimationFrame(() => (sentTo ? boxes.current?.focus() : field.current?.focus()));
  }, [sentTo]);

  useEffect(() => {
    if (!sentTo || left <= 0) return undefined;
    const t = setTimeout(() => setLeft((s) => s - 1), 1000);
    return () => clearTimeout(t);
  }, [sentTo, left]);

  const send = (e) => {
    e?.preventDefault();
    let value;
    if (kind === 'phone') {
      const national = draft.replace(/\D/g, '');
      if (!INDIAN_MOBILE.test(national)) return setError('Enter a 10-digit Indian mobile number');
      value = fullPhone(national);
      if (bare(value) === bare(current)) return setError('That’s already your number');
    } else {
      value = draft.trim().toLowerCase();
      if (!EMAIL.test(value)) return setError('Enter an email address, like name@example.com');
      if (value === current) return setError('That’s already your email');
    }
    const refused = check(kind, value);
    if (refused) return setError(refused);
    setError(null);
    setCode(emptyCode());
    setLeft(RESEND_AFTER);
    setSentTo(value);
    return undefined;
  };

  const verify = (e) => {
    e?.preventDefault();
    if (code.join('').length < CODE_LENGTH) {
      setError('Enter the 6-digit code');
      boxes.current?.focus();
      return;
    }
    const failed = onSave(kind, sentTo)?.error;
    if (failed) return setError(failed);
    onDone();
  };

  const show = (v) => (kind === 'phone' ? showPhone(v) : v);
  const verb = current ? 'Change' : 'Add';

  return (
    <Drawer
      title={`${verb} ${label.toLowerCase()}`}
      sub={sentTo ? `Enter the code we sent to ${show(sentTo)}` : current ? `Now: ${show(current)}` : undefined}
      onClose={onClose}
      footer={
        <div className="acs-drawer__foot">
          <button type="button" className="acs-btn acs-btn--quiet" onClick={onClose}>
            Cancel
          </button>
          <button type="button" className="acs-btn acs-btn--primary" onClick={sentTo ? verify : send}>
            {sentTo ? 'Verify' : 'Send OTP'}
          </button>
        </div>
      }
    >
      {!sentTo ? (
        <form className="acs-drawer" onSubmit={send} noValidate>
          <label className="acs-label" htmlFor={id}>
            {current ? `New ${thing}` : label}
          </label>
          <div className={`acs-field ${error ? 'acs-field--error' : ''}`}>
            {kind === 'phone' && (
              <span className="acs-field__prefix" aria-hidden="true">
                +91
              </span>
            )}
            <input
              ref={field}
              id={id}
              className="acs-field__input"
              type={kind === 'phone' ? 'tel' : 'email'}
              inputMode={kind === 'phone' ? 'numeric' : 'email'}
              autoComplete={kind === 'phone' ? 'tel-national' : 'email'}
              placeholder={kind === 'phone' ? '98765 43210' : 'name@example.com'}
              maxLength={kind === 'phone' ? 14 : 254}
              value={draft}
              aria-invalid={Boolean(error)}
              aria-describedby={error ? `${id}-error` : undefined}
              onChange={(e) => {
                setDraft(kind === 'phone' ? e.target.value.replace(/[^\d ]/g, '') : e.target.value);
                setError(null);
              }}
            />
          </div>
          {error ? (
            <p id={`${id}-error`} className="acs-error" role="alert">
              {error}
            </p>
          ) : (
            kind === 'phone' && (
              <p className="acs-row__note acs-drawer__note">
                <Info size={15} aria-hidden="true" /> Only Indian mobile numbers can be used for now.
              </p>
            )
          )}
          <p className="acs-drawer__help">
            We’ll send a 6-digit code to the {current ? 'new ' : ''}
            {thing}. Your {thing} {current ? 'changes' : 'is added'} once you enter it.
          </p>
        </form>
      ) : (
        <form className="acs-drawer" onSubmit={verify} noValidate>
          <CodeBoxes
            ref={boxes}
            value={code}
            invalid={Boolean(error)}
            onChange={(next) => {
              setCode(next);
              setError(null);
            }}
          />
          {error && (
            <p className="acs-error" role="alert">
              {error}
            </p>
          )}
          <p className="acs-drawer__help" aria-live="polite">
            {left > 0 ? (
              `Resend in 0:${String(left).padStart(2, '0')}`
            ) : (
              <button type="button" className="ssi__link" onClick={() => send()}>
                Resend code
              </button>
            )}
            {' · '}
            <button
              type="button"
              className="ssi__link"
              onClick={() => {
                setSentTo(null);
                setError(null);
              }}
            >
              Use a different {thing}
            </button>
          </p>
        </form>
      )}
    </Drawer>
  );
}
