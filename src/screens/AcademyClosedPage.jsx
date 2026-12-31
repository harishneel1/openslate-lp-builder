import { useEffect } from 'react';
import { DoorClosed } from 'lucide-react';
import { LogoFill, boxStyle } from '../components/BrandMark';
import { useStudentBrand } from '../data/branding';
import { useCoachAccount } from '../data/coachAccount';
import './StudentSignIn.css'; // the card, logo and footer students already see at sign-in
import './AccountLocked.css';
import './AcademyClosedPage.css';

// ------------------------------------------------------------
// All a signed-in student sees in the academy (AcademyCoursesPage.jsx)
// once the coach's payment to us is 7 days late (data/plan.js), until
// they pay. In the student sign-in's look. It never says why: that's the
// coach's business. Everyone sees the same page.
//
//   ┌──────────────────────────────────────┐
//   │ [HN]                                 │
//   │ [🚪]                                 │
//   │ This academy isn’t available right   │
//   │ now                                  │
//   │ Please contact Harish Neel for help. │
//   │ harish@example.com                   │
//   └──────────────────────────────────────┘
//
// The email is the one the coach signs in with (coachAccount.js), as
// plain text to copy: one click selects all of it.
// ------------------------------------------------------------
export default function AcademyClosedPage() {
  const brand = useStudentBrand();
  const { email } = useCoachAccount();

  useEffect(() => {
    document.title = `${brand.name} - Not available`;
  }, [brand.name]);

  return (
    <div className="ssi">
      <main className="ssi__card">
        <span className="ssi__logo" style={boxStyle(brand)} aria-label={brand.name} role="img">
          <LogoFill brand={brand} />
        </span>
        <span className="lock__icon lock__icon--grey" aria-hidden="true">
          <DoorClosed size={22} />
        </span>
        <h1 className="lock__title">This academy isn’t available right now</h1>
        <p className="lock__text">Please contact {brand.name} for help.</p>

        <p className="closed__email">{email}</p>
      </main>

      <p className="ssi__foot">
        © {new Date().getFullYear()} {brand.name}. All rights reserved.
      </p>
    </div>
  );
}
