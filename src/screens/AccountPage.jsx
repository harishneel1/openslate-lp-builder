import { useEffect } from 'react';
import { User } from 'lucide-react';
import { academyCoursesPath } from '../data/courses';
import { mockAccount } from '../data/myPage';
import { BIO_MAX, updateStudent, usedByOther } from '../data/students';
import AcademyTop from '../components/AcademyTop';
import { AccountSection, BioField, NameField, PhotoPicker, SignInDetails } from '../components/AccountSections';
import { tintClass } from '../utils/tint';
import { initials } from '../utils/initials';
import './AccountPage.css';

// ------------------------------------------------------------
// My account: /web/account. A student's own page, from the name at the
// top of their menu. The coach's Settings → Account, in the academy:
// the same sections, built from the same parts (AccountSections.jsx).
//
//   My account
//   ┌──────────────────────────────────────────────────────────┐
//   │ Profile                                                  │
//   │ (PS)  [Change photo] [Remove]                            │
//   │ Name  [Priya Sharma           ] [Save]                   │
//   │ Bio   [A few lines about them            ]        [Save] │
//   ├──────────────────────────────────────────────────────────┤
//   │ Sign-in details                                          │
//   │ [📱] Phone number   +91 98765 43210              [Edit]  │
//   │ [✉]  Email          priya@example.com            [Edit]  │
//   └──────────────────────────────────────────────────────────┘
//
// Name: from their sign-up, and theirs to change (empty when we don't
// know it). Their initials on our orange tint until they add a
// photo, as the top bar's.
// Bio: theirs to write, up to BIO_MAX characters; the coach sees it on
// their Customers page (CustomerPage.jsx).
// Sign-in details: the coach's drawer, and also refused when another
// student uses it. Their courses stay: the old number or email is kept
// with them (students.js), so sign-ups made with it still count.
// No email yet: "Not added", and Add.
// Logout is in the photo menu (AcademyTop.jsx). No delete account.
//
// student: who's signed in (AcademyCoursesPage.jsx only opens this for one)
// ------------------------------------------------------------

export default function AccountPage({ student }) {
  useEffect(() => {
    document.title = `My account - ${mockAccount.name}`;
  }, []);

  // Another student's number or email can't be used
  const check = (kind, value) =>
    usedByOther(student.id, { [kind]: value }) ? `Another account uses this ${kind === 'phone' ? 'number' : 'email'}` : null;

  return (
    <div className="acd acc">
      <AcademyTop student={student} home={academyCoursesPath} onCourses={false} />

      <main className="acc__main">
        <h1 className="acc__title">My account</h1>

        <div className="acc-card acs">
          <AccountSection id="acs-profile" title="Profile">
            <PhotoPicker
              photo={student.photo}
              placeholder={
                // Their initials in their own colour, as everywhere in the academy (utils/tint.js)
                <span className={`acs-photo__fill ${tintClass(student.id ?? student.name)}`}>
                  {student.name ? initials(student.name) : <User size={30} strokeWidth={2} />}
                </span>
              }
              tint
              onSave={(photo) => updateStudent(student.id, { photo })}
            />
            <NameField name={student.name ?? ''} onSave={(name) => updateStudent(student.id, { name })} />
            <BioField bio={student.bio ?? ''} max={BIO_MAX} onSave={(bio) => updateStudent(student.id, { bio })} />
          </AccountSection>

          <SignInDetails
            phone={student.phone}
            email={student.email}
            check={check}
            onSave={(kind, value) => updateStudent(student.id, { [kind]: value })}
          />
        </div>
      </main>
    </div>
  );
}
