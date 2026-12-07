import { useEffect, useRef, useState } from 'react';
import { Camera, Check, Info, Mail, Smartphone } from 'lucide-react';
import Drawer from '../components/Drawer';
import CodeBoxes, { CODE_LENGTH, emptyCode } from '../components/CodeBoxes';
import { EMAIL, INDIAN_MOBILE, fullPhone, showPhone } from '../data/students';
import { accountDemo, saveContact, saveName, savePhoto, useCoachAccount } from '../data/coachAccount';
import { initials } from '../utils/initials';
import { readPhoto } from '../utils/readPhoto';
import DeleteAccountFlow from './DeleteAccountFlow';
import './StudentSignIn.css'; // the code boxes' look (.ssi__code, .ssi__digit)
import './AccountSettings.css';

// ------------------------------------------------------------
// Settings → Account: the coach's own account, in three parts on one page.
//
//   Account
//   Your name, photo and sign-in details. Your storefront has its own.
//   ┌──────────────────────────────────────────────────────────┐
//   │ Profile                                                  │
//   │ (HN)  [Change photo] [Remove]                            │
//   │ Name  [Harish Neel            ] [Save]                   │
//   ├──────────────────────────────────────────────────────────┤
//   │ Sign-in details                                          │
//   │ [📱] Phone number   +91 98765 43210              [Edit]  │
//   │      Only Indian numbers for now                         │
//   │ [✉]  Email          harish@example.com           [Edit]  │
//   ├──────────────────────────────────────────────────────────┤
//   │ ┌ Delete account (red) ───────────────────────────────┐  │
//   │ │ Delete account                      [Delete account]│  │
//   │ └─────────────────────────────────────────────────────┘  │
//   └──────────────────────────────────────────────────────────┘
//
// Profile: their own photo and name, NOT the storefront's (that's Edit
// profile on the storefront). Changing one never changes the other.
// Sign-in details: Edit opens a drawer: the new number or email, Send OTP,
// then the code sent to the NEW one (any 6 digits work here). The same
// rules and code boxes as the student's Update number/email
// (UpdateContactPage.jsx).
// Delete account (red box): its button opens its page in this panel
// (DeleteAccountFlow.jsx): a warning, then "Are you sure?". Confirming
// signs them out and locks the product (PendingDeletionPage.jsx).
// ------------------------------------------------------------

export default function AccountSettings() {
  const account = useCoachAccount();
  const [deleting, setDeleting] = useState(false);

  if (deleting) return <DeleteAccountFlow onExit={() => setDeleting(false)} />;

  return (
    <>
      <div className="oh__panel-head">
        <h2 className="oh__panel-title">Account</h2>
        <p className="oh__panel-sub">Your name, photo and sign-in details. Your storefront has its own.</p>
      </div>

      <div className="settings__body acs">
        <ProfileSection account={account} />
        <ContactSection account={account} />
        <DangerZone onDelete={() => setDeleting(true)} />
      </div>
    </>
  );
}

// ---------- Profile: photo and name ----------
function ProfileSection({ account }) {
  const [name, setName] = useState(account.name);
  const [saved, setSaved] = useState(false);
  const [photoError, setPhotoError] = useState(null);
  const picker = useRef(null);
  const clean = name.trim();
  const changed = clean !== account.name;

  const pick = async (e) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    try {
      savePhoto(await readPhoto(file, { maxSide: 256 }));
      setPhotoError(null);
    } catch (err) {
      setPhotoError(err.message);
    }
  };

  const save = (e) => {
    e.preventDefault();
    if (!clean || !changed) return;
    saveName(clean);
    setSaved(true);
  };

  return (
    <section className="acs-section" aria-labelledby="acs-profile">
      <h3 className="acs-section__title" id="acs-profile">
        Profile
      </h3>
      <p className="acs-section__sub">On invoices and emails from OpenSlate to you. Students don’t see it.</p>

      <div className="acs-photo">
        <button
          type="button"
          className="acs-photo__pic"
          aria-label={account.photo ? 'Change photo' : 'Add a photo'}
          onClick={() => picker.current?.click()}
        >
          {account.photo ? (
            <img src={account.photo} alt="" />
          ) : (
            <span aria-hidden="true">{initials(account.name) || '?'}</span>
          )}
          <span className="acs-photo__cam" aria-hidden="true">
            <Camera size={16} />
          </span>
        </button>
        <div className="acs-photo__actions">
          <button type="button" className="acs-btn acs-btn--quiet" onClick={() => picker.current?.click()}>
            {account.photo ? 'Change photo' : 'Add photo'}
          </button>
          {account.photo && (
            <button type="button" className="acs-btn acs-btn--quiet" onClick={() => savePhoto(null)}>
              Remove
            </button>
          )}
          <input ref={picker} type="file" accept="image/jpeg,image/png,image/webp" hidden onChange={pick} />
        </div>
      </div>
      {photoError && (
        <p className="acs-error" role="alert">
          {photoError}
        </p>
      )}

      <form className="acs-name" onSubmit={save} noValidate>
        <label className="acs-label" htmlFor="acs-name">
          Name
        </label>
        <div className="acs-name__row">
          <input
            id="acs-name"
            className={`po-input ${!clean ? 'po-input--error' : ''}`}
            value={name}
            maxLength={60}
            autoComplete="name"
            aria-invalid={!clean}
            onChange={(e) => {
              setName(e.target.value);
              setSaved(false);
            }}
          />
          <button type="submit" className="acs-btn acs-btn--primary" disabled={!changed || !clean}>
            Save
          </button>
        </div>
        {!clean ? (
          <p className="acs-error">Enter your name</p>
        ) : (
          saved &&
          !changed && (
            <p className="acs-saved" role="status">
              <Check size={16} aria-hidden="true" /> Saved
            </p>
          )
        )}
      </form>
    </section>
  );
}

// ---------- Sign-in details: phone and email ----------
const CONTACT = {
  phone: { label: 'Phone number', thing: 'number', Icon: Smartphone, done: 'Number updated' },
  email: { label: 'Email', thing: 'email', Icon: Mail, done: 'Email updated' },
};

function ContactSection({ account }) {
  const [editing, setEditing] = useState(null); // 'phone' | 'email' | null
  const [updated, setUpdated] = useState(null); // the one just changed

  return (
    <section className="acs-section" aria-labelledby="acs-signin">
      <h3 className="acs-section__title" id="acs-signin">
        Sign-in details
      </h3>
      <p className="acs-section__sub">What you sign in with. A one-time code confirms every change.</p>

      <ul className="acs-rows">
        {['phone', 'email'].map((kind) => {
          const { label, Icon, done } = CONTACT[kind];
          return (
            <li key={kind} className="acs-row">
              <span className="acs-row__icon" aria-hidden="true">
                <Icon size={18} />
              </span>
              <div className="acs-row__text">
                <span className="acs-row__label">{label}</span>
                <span className="acs-row__value">{kind === 'phone' ? showPhone(account.phone) : account.email}</span>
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
                aria-label={`Edit ${label.toLowerCase()}`}
                onClick={() => {
                  setUpdated(null);
                  setEditing(kind);
                }}
              >
                Edit
              </button>
            </li>
          );
        })}
      </ul>

      {editing && (
        <ContactDrawer
          kind={editing}
          current={account[editing]}
          onClose={() => setEditing(null)}
          onDone={() => {
            setUpdated(editing);
            setEditing(null);
          }}
        />
      )}
    </section>
  );
}

const RESEND_AFTER = 30;

// The new number or email, then the code sent to it
function ContactDrawer({ kind, current, onClose, onDone }) {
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
      if (value.replace(/\s/g, '') === String(current).replace(/\s/g, '')) return setError('That’s already your number');
    } else {
      value = draft.trim().toLowerCase();
      if (!EMAIL.test(value)) return setError('Enter an email address, like name@example.com');
      if (value === current) return setError('That’s already your email');
    }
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
    const { error: failed } = saveContact(kind, sentTo);
    if (failed) return setError(failed);
    onDone();
  };

  const where = kind === 'phone' ? showPhone(sentTo ?? '') : sentTo;

  return (
    <Drawer
      title={`Change ${label.toLowerCase()}`}
      sub={sentTo ? `Enter the code we sent to ${where}` : `Now: ${kind === 'phone' ? showPhone(current) : current}`}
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
            New {thing}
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
            We’ll send a 6-digit code to the new {thing}. Your {thing} changes once you enter it.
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

// ---------- Delete account ----------
// A red-outlined box at the foot of the page. Once it's confirmed the coach
// is signed out and can't get back in here (PendingDeletionPage instead),
// so it only ever offers Delete.
function DangerZone({ onDelete }) {
  return (
    <section className="acs-danger" aria-labelledby="acs-danger">
      <h3 className="acs-danger__title" id="acs-danger">
        Delete account
      </h3>
      <div className="acs-danger__row">
        <p className="acs-danger__text">
          Your account will be deactivated. All your files and data including storefront, offerings, student records
          will be permanently deleted after the 30 day deactivation period.
        </p>
        <button type="button" className="acs-btn acs-btn--danger" onClick={onDelete}>
          Delete account
        </button>
      </div>
    </section>
  );
}

// ---------- Prototype controls (SettingsPage.jsx shows them) ----------
export function AccountControlRows() {
  return (
    <div className="proto__row">
      <span className="proto__label">Account</span>
      <div className="proto__controls">
        <button type="button" className="proto__btn" onClick={accountDemo.reset}>
          Reset name, photo, contacts and deletion
        </button>
      </div>
    </div>
  );
}
