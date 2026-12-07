import { useState } from 'react';
import { ArrowLeft } from 'lucide-react';
import ConfirmDialog from '../components/ConfirmDialog';
import { GRACE_DAYS, deletionDate, scheduleDeletion, showDate } from '../data/coachAccount';

// ------------------------------------------------------------
// Settings → Account → Delete account, inside the Account panel. Kept
// simple: one red box with what happens, one button, one "Are you sure?".
//
// Two stages, and these words everywhere: for GRACE_DAYS the account is
// DEACTIVATED (signed out, student links stop working, can be cancelled);
// after that it's DELETED (all data gone for good).
//
//   ← Back to Account
//   Delete account
//   ┌ red ──────────────────────────────────────────────┐
//   │ Delete account                                    │
//   │ • Deactivated right away: signed out, links stop  │
//   │ • Change your mind: sign in before 6 Jan 2027     │
//   │ • After that: everything permanently deleted      │
//   └───────────────────────────────────────────────────┘
//   [Delete account]
//
// Delete account asks once more (ConfirmDialog, "Deactivate your
// account?"); confirming deactivates it and signs them out. From then on
// main.jsx shows only PendingDeletionPage to them, and
// AccountUnavailablePage to everyone else.
//
// onExit(): back to Account (also after confirming)
// ------------------------------------------------------------

export default function DeleteAccountFlow({ onExit }) {
  const [asking, setAsking] = useState(false);
  const on = showDate(deletionDate());

  return (
    <>
      <div className="oh__panel-head">
        <button type="button" className="dac-back" onClick={onExit}>
          <ArrowLeft size={16} aria-hidden="true" /> Back to Account
        </button>
        <h2 className="oh__panel-title">Delete account</h2>
      </div>

      <div className="settings__body">
        <div className="dac">
          <div className="dac-warn">
            <h3 className="dac-warn__title">Delete account</h3>
            <ul className="dac-points">
              <li>
                Your account is <strong>deactivated right away</strong>. You’re signed out and your links stop working
                for students.
              </li>
              <li>
                You can change your mind any time in the next {GRACE_DAYS} days. Sign in before <strong className="dac-date">{on}</strong>{' '}
                and cancel.
              </li>
              <li>
                After that, your storefront, offerings, courses, student records and files are{' '}
                <strong>permanently deleted</strong>.
              </li>
            </ul>
          </div>
          <div>
            <button type="button" className="acs-btn acs-btn--danger-solid" onClick={() => setAsking(true)}>
              Delete account
            </button>
          </div>
        </div>
      </div>

      {asking && (
        <ConfirmDialog
          title="Delete your account?"
          confirmLabel="Delete account"
          danger
          onCancel={() => setAsking(false)}
          onConfirm={() => {
            scheduleDeletion();
            onExit();
          }}
        >
          Your account will be permanently deleted on {on} unless you sign in and cancel.
        </ConfirmDialog>
      )}
    </>
  );
}
