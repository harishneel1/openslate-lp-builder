import { useEffect, useState } from 'react';
import { ArrowRight, Check, Info } from 'lucide-react';
import { CodeStep } from '../components/LoginFlow';
import { OpenSlateMark } from './CoachLogin';
import {
  DASHBOARD_URL,
  createAccount,
  isTaken,
  nationalNumber,
  showMobile,
  validEmail,
  validMobile,
} from '../data/coachLogin';
import '../screens/StudentSignIn.css';
import './CoachLogin.css';

// ------------------------------------------------------------
// The coach's sign-up, at a hidden address (SIGNUP_PATH in
// data/coachLogin.js, e.g. /start-k7q2x9m4). Public, but nothing links to
// it: Harish sends it after a demo call. /signup is "page not found".
// In the log in's look (LoginFlow.jsx, CoachLogin.css), with its code step.
//
//   1. Create your account            2. Enter the 6-digit code
//      MOBILE NUMBER                     Sent to +91 98765 43210. Change
//      [+91 | 98765 43210        ]       [ ][ ][ ][ ][ ][ ]
//      [      Send code          ]       [      Continue        ]
//      Already have an account? Log in
//
//   3. A few more details             4. Enter the 6-digit code
//      ✓ +91 98765 43210 confirmed       Sent to meera@example.com. Change
//      YOUR NAME  [Meera Joshi    ]      [ ][ ][ ][ ][ ][ ]
//      EMAIL      [meera@…        ]      [   Create account     ]
//      [   Send email code       ]
//
// Then the account's made and the dashboard opens. Both the phone and the
// email are confirmed with a code before it exists; neither can be skipped.
//
// A number or email that already has an account: "You already have an
// account", with Log in. Same stand-in as the log in: any 6 digits, 000000
// always wrong.
// ------------------------------------------------------------

export default function CoachSignup() {
  const [step, setStep] = useState('phone'); // 'phone' | 'phone-code' | 'details' | 'email-code' | 'taken'
  const [phone, setPhone] = useState('');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [error, setError] = useState(null); // { field: 'phone' | 'name' | 'email', text }

  useEffect(() => {
    document.title = 'Create your account · OpenSlate';
  }, []);

  const national = nationalNumber(phone);

  const sendPhone = (e) => {
    e.preventDefault();
    if (!validMobile(phone)) return setError({ field: 'phone', text: 'Enter a 10-digit mobile number' });
    setError(null);
    setStep(isTaken({ phone: national }) ? 'taken' : 'phone-code');
    return undefined;
  };

  const sendEmail = (e) => {
    e.preventDefault();
    if (!name.trim()) return setError({ field: 'name', text: 'Enter your name' });
    if (!validEmail(email)) return setError({ field: 'email', text: 'Enter an email, like name@example.com' });
    if (isTaken({ email: email.trim() })) {
      return setError({ field: 'email', text: 'This email is already on an account. Use another, or log in.' });
    }
    setError(null);
    setStep('email-code');
    return undefined;
  };

  const errorFor = (field) =>
    error?.field === field ? (
      <p className="ssi__error" role="alert">
        {error.text}
      </p>
    ) : null;

  return (
    <div className="clg clg--openslate">
      <header className="clg__top">
        <OpenSlateMark />
      </header>

      <main className="ssi__card clg__card">
        {step === 'phone' && (
          <>
            <h1 className="clg__title">Create your account</h1>
            <p className="clg__sub">Start with your mobile number. We’ll text you a 6-digit code.</p>
            <form className="ssi__form" onSubmit={sendPhone} noValidate>
              <label className="ssi__label" htmlFor="csu-phone">
                Mobile number
              </label>
              <div className={`ssi__field ${error?.field === 'phone' ? 'ssi__field--error' : ''}`}>
                <span className="ssi__country" aria-hidden="true">
                  <span className="ssi__flag">IN</span> +91
                </span>
                <input
                  id="csu-phone"
                  className="ssi__input"
                  type="tel"
                  inputMode="numeric"
                  autoComplete="tel-national"
                  placeholder="98765 43210"
                  maxLength={16}
                  value={phone}
                  autoFocus
                  onChange={(e) => {
                    setPhone(e.target.value.replace(/[^\d +]/g, ''));
                    setError(null);
                  }}
                />
              </div>
              {errorFor('phone') ?? (
                <p className="ssi__note">
                  <Info size={17} aria-hidden="true" />
                  Indian mobile numbers only, for now.
                </p>
              )}
              <button type="submit" className="ssi__btn">
                Send code
              </button>
            </form>
            <p className="clg__new">
              Already have an account? <a href="/login">Log in</a>
            </p>
          </>
        )}

        {step === 'phone-code' && (
          <CodeStep
            key="phone"
            to={{ phone: national }}
            button="Continue"
            onChange={() => setStep('phone')}
            onRight={() => setStep('details')}
          />
        )}

        {step === 'details' && (
          <>
            <p className="clg__done">
              <Check size={17} aria-hidden="true" />
              {showMobile(national)} confirmed
            </p>
            <h1 className="clg__title">A few more details</h1>
            <p className="clg__sub">We’ll email you a code to confirm your email too.</p>
            <form className="ssi__form clg__fields" onSubmit={sendEmail} noValidate>
              <label className="ssi__label" htmlFor="csu-name">
                Your name
              </label>
              <div className={`ssi__field ${error?.field === 'name' ? 'ssi__field--error' : ''}`}>
                <input
                  id="csu-name"
                  className="ssi__input"
                  autoComplete="name"
                  placeholder="Meera Joshi"
                  maxLength={60}
                  value={name}
                  autoFocus
                  onChange={(e) => {
                    setName(e.target.value);
                    setError(null);
                  }}
                />
              </div>
              {errorFor('name')}

              <label className="ssi__label" htmlFor="csu-email">
                Email
              </label>
              <div className={`ssi__field ${error?.field === 'email' ? 'ssi__field--error' : ''}`}>
                <input
                  id="csu-email"
                  className="ssi__input"
                  type="email"
                  inputMode="email"
                  autoComplete="email"
                  placeholder="name@example.com"
                  value={email}
                  onChange={(e) => {
                    setEmail(e.target.value);
                    setError(null);
                  }}
                />
              </div>
              {errorFor('email')}

              <button type="submit" className="ssi__btn">
                Send email code
              </button>
            </form>
          </>
        )}

        {step === 'email-code' && (
          <CodeStep
            key="email"
            to={{ email: email.trim() }}
            button="Create account"
            onChange={() => setStep('details')}
            onRight={() => {
              createAccount({ name: name.trim(), phone: national, email: email.trim() });
              window.location.assign(DASHBOARD_URL);
            }}
          />
        )}

        {step === 'taken' && (
          <>
            <h1 className="clg__title">You already have an account</h1>
            <p className="clg__sub">
              <strong>{showMobile(national)}</strong> is already on OpenSlate. Log in with it instead.
            </p>
            <a className="ssi__btn clg__btnlink" href="/login">
              Log in
              <ArrowRight size={18} aria-hidden="true" />
            </a>
            <p className="clg__new">
              <button type="button" className="ssi__link" onClick={() => setStep('phone')}>
                Use another number
              </button>
            </p>
          </>
        )}
      </main>
    </div>
  );
}
