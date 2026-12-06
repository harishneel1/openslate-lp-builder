import { useEffect } from 'react';
import { Mail, StoreIcon } from 'lucide-react';
import { LogoFill, boxStyle } from '../components/BrandMark';
import { useStudentBrand } from '../data/branding';
import './StudentSignIn.css'; // the card, logo, buttons and footer students already see at sign-in
import './AccountLocked.css';

// ------------------------------------------------------------
// What students and visitors see on every public page (storefront,
// booking, checkout, course and webinar links, the student academy) while
// the coach's account is waiting to be deleted (main.jsx). Nothing can be
// bought or opened. In the student sign-in's look (StudentSignIn.jsx): the
// coach's logo on a white card, their name in the footer. It doesn't say
// "deleted": the coach may still cancel. After the deletion date the links
// fall back to PageNotFound.
//
//   ┌──────────────────────────────────────┐
//   │ [HN]                                 │
//   │ [🏪]                                 │
//   │ This page isn’t available right now  │
//   │ Harish Neel isn’t taking bookings…   │
//   │ [ ✉ Email Harish Neel ]              │
//   │ harish@example.com                   │
//   └──────────────────────────────────────┘
//      © 2026 Harish Neel. All rights reserved.
//
// email: the coach's, for questions about something already paid for
// ------------------------------------------------------------

export default function AccountUnavailablePage({ email }) {
  const brand = useStudentBrand();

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
          <StoreIcon size={22} />
        </span>
        <h1 className="lock__title">This page isn’t available right now</h1>
        <p className="lock__text">
          {brand.name} isn’t taking bookings or new students at the moment. If you’ve already paid for something,
          get in touch with them directly.
        </p>

        <a className="ssi__btn ssi__btn--outline lock__mail" href={`mailto:${email}`}>
          <Mail size={20} aria-hidden="true" /> Email {brand.name}
        </a>
        <p className="lock__address">{email}</p>
      </main>

      <p className="ssi__foot">
        © {new Date().getFullYear()} {brand.name}. All rights reserved.
      </p>
    </div>
  );
}
