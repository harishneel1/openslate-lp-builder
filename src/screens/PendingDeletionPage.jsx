import { useEffect, useState } from 'react';
import { Clock, LogOut } from 'lucide-react';
import { LogoFill, boxStyle } from '../components/BrandMark';
import { useStudentBrand } from '../data/branding';
import { cancelDeletion, daysLeft, showDate, signInCoach, signOutCoach } from '../data/coachAccount';
import './StudentSignIn.css'; // the card, logo, buttons and footer of the app's sign-in
import './AccountLocked.css';

// ------------------------------------------------------------
// What the coach sees while their account is deactivated (waiting to be
// deleted),
// instead of the whole dashboard (main.jsx). Nothing else opens until
// they cancel. In the sign-in's look (StudentSignIn.jsx).
//
//   Signed out (straight after confirming, or after Sign out):
//     [HN]
//     You’re signed out
//     Your account is deactivated. Sign in before **6 Jan 2027** …  [ Sign in ]
//
//   Signed in:
//     [HN]
//     ┌ 29 days left ─────────┐
//     Your account is deactivated
//     It will be permanently deleted on **6 Jan 2027**. …
//     [ Cancel deletion ]
//     [ ⏻ Sign out ]
//
// Cancel deletion clears it, and the dashboard comes back as it was.
// There's no real coach sign-in yet: Sign in here stands in for it.
//
// deleteOn: when it goes (ms); signedOut: show the signed-out screen
// ------------------------------------------------------------

export default function PendingDeletionPage({ deleteOn, signedOut }) {
  const brand = useStudentBrand();
  const [now, setNow] = useState(() => Date.now());

  // Keep the count right if the page stays open past midnight
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 60 * 1000);
    return () => clearInterval(t);
  }, []);

  useEffect(() => {
    document.title = 'Account pending deletion';
  }, []);

  const left = daysLeft(deleteOn, now);

  return (
    <div className="ssi">
      <main className="ssi__card">
        <span className="ssi__logo" style={boxStyle(brand)} aria-label={brand.name} role="img">
          <LogoFill brand={brand} />
        </span>

        {signedOut ? (
          <>
            <h1 className="lock__title">You’re signed out</h1>
            <p className="lock__text">
              Your account is deactivated. Sign in before <strong className="lock__date">{showDate(deleteOn)}</strong>{' '}
              if you want to cancel.
            </p>
            <button type="button" className="ssi__btn" onClick={signInCoach}>
              Sign in
            </button>
          </>
        ) : (
          <>
            <p className="lock__count">
              <Clock size={18} aria-hidden="true" />
              <span>
                <strong>{left}</strong> {left === 1 ? 'day left' : 'days left'}
              </span>
            </p>
            <h1 className="lock__title">Your account is deactivated</h1>
            <p className="lock__text">
              It will be permanently deleted on <strong className="lock__date">{showDate(deleteOn)}</strong>. Until
              then your storefront and links are offline, nobody can buy, and no messages go to your students. Cancel
              to get it all back exactly as it was.
            </p>
            <button type="button" className="ssi__btn" onClick={cancelDeletion}>
              Cancel deletion
            </button>
            <button type="button" className="ssi__btn ssi__btn--outline lock__second" onClick={signOutCoach}>
              <LogOut size={20} aria-hidden="true" /> Sign out
            </button>
          </>
        )}
      </main>

      <p className="ssi__foot">
        © {new Date().getFullYear()} {brand.name}. All rights reserved.
      </p>
    </div>
  );
}
