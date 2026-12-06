import { useState } from 'react';
import { ArrowLeft, CircleHelp } from 'lucide-react';
import ConfirmDialog from '../components/ConfirmDialog';
import { GRACE_DAYS, deletionDate, scheduleDeletion, showDate } from '../data/coachAccount';

// ------------------------------------------------------------
// Settings → Account → Delete account, inside the Account panel. Kept
// simple, like TagMango's: one warning, one button, one "Are you sure?".
//
//   ← Back to Account
//   Delete account
//   ┌ red ───────────────────────────────┐  ┌──────────────────────┐
//   │ Delete account                     │  │ [?] What happens next │
//   │ This can be permanent.             │  │ Signed out, all       │
//   │ Your storefront, offerings, …      │  │ stops now; gone after │
//   │ deleted after 30 days.             │  │ 30 days. Sign in to   │
//   └────────────────────────────────────┘  │ cancel.               │
//   [Continue to account deletion]          └──────────────────────┘
//
// Continue asks once more (ConfirmDialog); Delete account schedules it
// GRACE_DAYS on and signs them out. From then on main.jsx shows only
// PendingDeletionPage to them, and AccountUnavailablePage to everyone else.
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

      <div className="settings__body settings__body--split">
        <div className="dac">
          <div className="dac-warn">
            <h3 className="dac-warn__title">Delete account</h3>
            <p className="dac-warn__lead">This can be permanent.</p>
            <p>
              Your storefront, offerings, courses, student records and files will be deleted after {GRACE_DAYS} days.
              Until then you can sign in and cancel to get everything back.
            </p>
          </div>
          <div>
            <button type="button" className="acs-btn acs-btn--danger-solid" onClick={() => setAsking(true)}>
              Continue to account deletion
            </button>
          </div>
        </div>

        <aside className="settings__help" aria-labelledby="dac-help-title">
          <span className="dac-help__icon" aria-hidden="true">
            <CircleHelp size={20} />
          </span>
          <h3 className="settings__help-title" id="dac-help-title">
            What happens next
          </h3>
          <p>You’re signed out, and everything stops straight away: your pages, sales and messages to students.</p>
          <p>
            After {GRACE_DAYS} days everything is deleted for good. Changed your mind? Sign in before then and cancel.
          </p>
        </aside>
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
          You’ll be signed out, and your account will be deleted on {on}. Sign in any time before then to cancel.
        </ConfirmDialog>
      )}
    </>
  );
}
