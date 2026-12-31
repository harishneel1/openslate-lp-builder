import { useEffect, useState } from 'react';
import { TrendingUp, X } from 'lucide-react';
import { PLANS_HREF } from '../data/cloudStorage';
import { usePlan } from '../data/plan';
import { BASIC_STUDENTS, NEARLY_STUDENTS, useStudentCount } from '../data/studentLimit';
import './StudentBanner.css';

// ------------------------------------------------------------
// A strip under the top bar for a coach on Basic with a lot of students,
// suggesting Pro. Only a suggestion: nothing stops at 200.
//
//   160 to 199  [↗] You’re growing fast! You have 160 students, and the
//                   Basic plan is made for up to 200.  [See Pro plan] [×]
//   200 or more [↗] You’ve outgrown the Basic plan 🎉 You have 200 students.
//                   Move to the Pro plan for unlimited students.  [Upgrade]
//
// The number is their real one. The first can be closed, and stays closed
// until they reach 200 (or drop under 160 and come back). The second
// stays until they upgrade. Both buttons open the pricing page.
// Never on Pro or Growth. AppLayout leaves it out in focus mode and for
// team members, as it does the KYC banner.
// ------------------------------------------------------------

const CLOSED_KEY = 'pagebuilder:student-banner-closed';

function loadClosed() {
  try {
    return localStorage.getItem(CLOSED_KEY) === '1';
  } catch {
    return false;
  }
}

function saveClosed(closed) {
  try {
    if (closed) localStorage.setItem(CLOSED_KEY, '1');
    else localStorage.removeItem(CLOSED_KEY);
  } catch {
    // fine: it just comes back after a reload
  }
}

export default function StudentBanner() {
  const plan = usePlan();
  const count = useStudentCount();
  const [closed, setClosed] = useState(loadClosed);
  const nearly = count >= NEARLY_STUDENTS;
  const outgrown = count >= BASIC_STUDENTS;

  // Back under 160: the next time they reach it, it shows again
  if (!nearly && closed) setClosed(false);
  useEffect(() => saveClosed(closed), [closed]);

  if (plan.id !== 'basic' || !nearly || (closed && !outgrown)) return null;

  const students = count.toLocaleString('en-IN');
  return (
    <div className="stubanner" role="region" aria-label="Your plan">
      <span className="stubanner__icon" aria-hidden="true">
        <TrendingUp size={18} />
      </span>
      <p className="stubanner__text">
        {outgrown ? (
          <>
            <strong>You’ve outgrown the Basic plan 🎉</strong> You have {students} students. Move to the Pro plan for unlimited
            students.
          </>
        ) : (
          <>
            <strong>You’re growing fast!</strong> You have {students} students, and the Basic plan is made for up to{' '}
            {BASIC_STUDENTS}.
          </>
        )}
      </p>
      <a className="stubanner__btn" href={PLANS_HREF}>
        {outgrown ? 'Upgrade' : 'See Pro plan'}
      </a>
      {!outgrown && (
        <button type="button" className="stubanner__close" aria-label="Close" onClick={() => setClosed(true)}>
          <X size={18} aria-hidden="true" />
        </button>
      )}
    </div>
  );
}
