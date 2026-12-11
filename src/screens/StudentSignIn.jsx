import LoginFlow from '../components/LoginFlow';
import { LogoFill, boxStyle } from '../components/BrandMark';
import { useStudentBrand } from '../data/branding';
import { signIn } from '../data/students';

// ------------------------------------------------------------
// The academy's sign-in, for students: shown in place of any academy page
// (Courses, a lesson) when nobody's signed in; once they are, that same
// page opens (the address never changes).
//
// The same log in as the coach's and their team's (LoginFlow.jsx): same
// screen, same steps. Only the branding differs: the coach's logo and
// business name (Settings → Branding, else their initials and name) and
// their colour, never OpenSlate's, since it's often on their own domain.
//
//   (HN) Harish Neel
//   ┌──────────────────────────────────────┐
//   │ Log in to Harish Neel                │
//   │ We'll text you a 6-digit code.       │
//   │ MOBILE NUMBER                        │
//   │ [IN +91 | 98765 43210              ] │
//   │ [            Send code             ] │
//   │ ─────────────── or ───────────────── │
//   │ [ ✉ Use email instead              ] │
//   └──────────────────────────────────────┘
//
// Any number or email gets a code: a student who's new is made on the way
// in (data/students.js), as before. Team members log in at /login now, with
// the coach (CoachLogin.jsx), not here.
//
// UI only: no code is sent, any 6 digits sign them in and 000000 always
// fails (data/coachLogin.js). The devs build the real one.
// ------------------------------------------------------------

export default function StudentSignIn() {
  // Their logo and business name (Settings → Branding), else initials and name
  const brand = useStudentBrand();

  return (
    <LoginFlow
      mark={
        <span className="clg__brand">
          <span className="ssi__logo" style={boxStyle(brand)} aria-hidden="true">
            <LogoFill brand={brand} />
          </span>
          {brand.name}
        </span>
      }
      name={brand.name}
      find={() => ({ kind: 'student' })}
      onLogIn={(who, to) => signIn(to)}
      look="academy"
    />
  );
}
