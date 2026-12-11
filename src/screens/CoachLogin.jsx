import { useState } from 'react';
import { FlaskConical } from 'lucide-react';
import LoginFlow from '../components/LoginFlow';
import { coachAccount } from '../data/coachAccount';
import { loadTeam, teamDemo } from '../data/team';
import { BOOK_CALL_URL, DASHBOARD_URL, FAIL_CODE, LANDING_URL, MAX_TRIES, logIn, loginDemo, nationalNumber, whoIs } from '../data/coachLogin';
import '../components/PrototypeControls.css';

// ------------------------------------------------------------
// The dashboard's log in, at /login: where the landing page's "Log in"
// goes, and what anyone signed out sees in place of the dashboard
// (main.jsx). One log in for the coach (owner) and their team alike;
// afterwards the dashboard shows what their role allows (a pending
// deletion shows the Cancel deletion screen instead; main.jsx).
//
// The flow itself is LoginFlow.jsx, the same one students use on the
// academy (StudentSignIn.jsx). Here it has OpenSlate's logo and the
// landing page's look, and a number or email with no account gets
// "Every account starts with a free call" with Book a free call:
// new coaches can't sign up themselves. Rules: data/coachLogin.js.
// ------------------------------------------------------------

const NEW_HERE = {
  text: 'Every account starts with a free call, where we learn what you need and set it all up.',
  label: 'Book a free call',
  href: BOOK_CALL_URL,
};

export default function CoachLogin() {
  return (
    <LoginFlow
      mark={<OpenSlateMark />}
      name="OpenSlate"
      find={whoIs}
      onLogIn={(who) => {
        logIn(who);
        window.location.assign(DASHBOARD_URL);
      }}
      newHere={NEW_HERE}
      look="openslate"
      controls={(fill) => <LoginControls onFill={fill} />}
    />
  );
}

// The landing page's logo: the slate tile, then open·slate. Goes to the landing page.
export function OpenSlateMark() {
  return (
    <a href={LANDING_URL} className="clg__mark" aria-label="OpenSlate home">
      <svg className="clg__tile" width="34" height="34" viewBox="0 0 34 34" aria-hidden="true">
        <rect width="34" height="34" rx="9" fill="#141414" />
        <circle cx="15" cy="18" r="7" fill="none" stroke="#fff" strokeWidth="3.2" />
        <circle cx="24.5" cy="9.5" r="3.6" fill="#c2560c" />
      </svg>
      <span className="clg__word">
        <span>open</span>
        <span className="clg__dot" aria-hidden="true" />
        <span>slate</span>
      </span>
    </a>
  );
}

// ---------- Prototype controls: not part of the product ----------
// Fill in a number or email to try each screen: the owner's, a team
// member's (add the sample team first) or one with no account. Sign out
// (from your name at the foot of the sidebar) brings you back here.
function LoginControls({ onFill }) {
  const [open, setOpen] = useState(false);
  const [cleared, setCleared] = useState(false);
  const [, setTeamAdded] = useState(0); // to show the sample team once added
  const account = coachAccount();
  const member = loadTeam().find((m) => !m.owner && m.phone);

  return (
    <section className={`proto clg__proto ${open ? 'proto--open' : ''}`} aria-label="Prototype controls">
      <button type="button" className="proto__head" aria-expanded={open} onClick={() => setOpen((o) => !o)}>
        <FlaskConical size={16} aria-hidden="true" />
        <span className="proto__title">Prototype controls</span>
        <span className="proto__tag">For testing, not part of the product</span>
      </button>
      {open && (
        <div className="proto__body">
          <div className="proto__row">
            <span className="proto__label">Fill in</span>
            <div className="proto__controls">
              <button type="button" className="proto__btn" onClick={() => onFill('phone', nationalNumber(account.phone))}>
                Your number
              </button>
              <button type="button" className="proto__btn" onClick={() => onFill('email', account.email)}>
                Your email
              </button>
              <button type="button" className="proto__btn" onClick={() => onFill('phone', '9123456789')}>
                A number with no account
              </button>
              <button
                type="button"
                className="proto__btn"
                disabled={!member}
                onClick={() => onFill('phone', nationalNumber(member.phone))}
              >
                A team member’s number
              </button>
              {!member && (
                <button
                  type="button"
                  className="proto__btn"
                  onClick={() => {
                    teamDemo.addSamples();
                    setTeamAdded((n) => n + 1);
                  }}
                >
                  Add sample team
                </button>
              )}
              <p className="proto__note">
                Any 6 digits log in. {FAIL_CODE} is always wrong; {MAX_TRIES} wrong codes start the wait.
                {member ? ` The team member is ${member.name}.` : ' Add a sample team to try a team member’s log in.'}
              </p>
            </div>
          </div>
          <div className="proto__row">
            <span className="proto__label">Wait</span>
            <div className="proto__controls">
              <button
                type="button"
                className="proto__btn"
                onClick={() => {
                  loginDemo.clearWaits();
                  setCleared(true);
                }}
              >
                End the wait
              </button>
              <p className="proto__note">
                {cleared ? 'Done. Send the code again.' : 'Lets you try again straight away after too many tries.'}
              </p>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
