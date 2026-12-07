import { useState } from 'react';
import { AccountSection, NameField, PhotoPicker, SignInDetails } from '../components/AccountSections';
import { accountDemo, saveContact, saveName, savePhoto, useCoachAccount } from '../data/coachAccount';
import { initials } from '../utils/initials';
import DeleteAccountFlow from './DeleteAccountFlow';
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
// then the code sent to the NEW one (any 6 digits work here).
// The photo and Sign-in details are shared with the student's My account
// (components/AccountSections.jsx), so both sides look and work the same.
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
        <SignInDetails phone={account.phone} email={account.email} onSave={saveContact} />
        <DangerZone onDelete={() => setDeleting(true)} />
      </div>
    </>
  );
}

// ---------- Profile: photo and name ----------
function ProfileSection({ account }) {
  return (
    <AccountSection id="acs-profile" title="Profile" sub="On invoices and emails from OpenSlate to you. Students don’t see it.">
      <PhotoPicker
        photo={account.photo}
        placeholder={initials(account.name) || '?'}
        onSave={(photo) => {
          savePhoto(photo);
          return null;
        }}
      />
      <NameField name={account.name} onSave={(name) => saveName(name)} />
    </AccountSection>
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
