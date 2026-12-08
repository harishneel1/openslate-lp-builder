import { useEffect, useRef, useState } from 'react';
import { Mail, Smartphone } from 'lucide-react';
import CodeBoxes, { CODE_LENGTH, emptyCode } from '../components/CodeBoxes';
import { LogoFill, boxStyle } from '../components/BrandMark';
import { useStudentBrand } from '../data/branding';
import { showPhone } from '../data/students';
import { getMember, signInMember } from '../data/team';
import './StudentSignIn.css';

// ------------------------------------------------------------
// /web/team/join/<member id>: where a team invite's email links
// (data/team.js). Laid out as the academy's sign-in (StudentSignIn.jsx).
//
//   ┌──────────────────────────────────────┐
//   │ (HN)                                 │
//   │ Join Harish Neel’s team              │
//   │ We’ll text a one-time code to        │
//   │ +91 98765 43210.                     │
//   │ [             Send OTP             ] │
//   │ ─────────────── or ───────────────── │
//   │ [ ✉ Continue with email            ] │
//   └──────────────────────────────────────┘
//
// As students sign in: an OTP to their mobile number, or to their email
// instead. Send OTP opens the code step (six boxes, Resend after 30
// seconds); Verify makes them Active and opens the dashboard as them.
// The number and email are the ones the coach added, and can't be
// changed here. An Active member using the
// link again just signs in. A deleted member's link says it's no longer
// valid.
//
// UI only: no code is sent, and any 6 digits work. The devs build the
// real one, which also ends a student's role and subscriptions here.
// ------------------------------------------------------------

const RESEND_AFTER = 30;

export default function TeamJoinPage({ memberId }) {
  const [member] = useState(() => getMember(memberId));
  const [by, setBy] = useState('phone'); // 'phone' | 'email'
  const [sent, setSent] = useState(false);
  const brand = useStudentBrand();
  const joining = member?.status === 'invited';

  useEffect(() => {
    document.title = `${joining ? 'Join' : 'Sign in'} - ${brand.name}`;
  }, [brand.name, joining]);

  return (
    <div className="ssi">
      <main className="ssi__card">
        <span className="ssi__logo" style={boxStyle(brand)} aria-label={brand.name} role="img">
          <LogoFill brand={brand} />
        </span>

        {!member ? (
          <h1 className="ssi__intro">This invite is no longer valid.</h1>
        ) : sent ? (
          <CodeStep member={member} to={by === 'phone' ? showPhone(member.phone) : member.email} />
        ) : (
          <>
            <h1 className="ssi__intro">{joining ? `Join ${brand.name}’s team` : `Sign in to ${brand.name}`}</h1>
            <p className="ssi__sent">
              We’ll {by === 'phone' ? 'text' : 'email'} a one-time code to{' '}
              <strong>{by === 'phone' ? showPhone(member.phone) : member.email}</strong>.
            </p>
            <button type="button" className="ssi__btn" autoFocus onClick={() => setSent(true)}>
              Send OTP
            </button>

            <p className="ssi__or">
              <span>or</span>
            </p>

            <button
              type="button"
              className="ssi__btn ssi__btn--outline"
              onClick={() => setBy((b) => (b === 'phone' ? 'email' : 'phone'))}
            >
              {by === 'phone' ? <Mail size={19} aria-hidden="true" /> : <Smartphone size={19} aria-hidden="true" />}
              {by === 'phone' ? 'Continue with email' : 'Continue with mobile number'}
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

function CodeStep({ member, to }) {
  const [code, setCode] = useState(emptyCode);
  const [error, setError] = useState(null);
  const [left, setLeft] = useState(RESEND_AFTER);
  const [resent, setResent] = useState(false);
  const boxes = useRef(null);

  useEffect(() => {
    boxes.current?.focus();
  }, []);

  useEffect(() => {
    if (left <= 0) return undefined;
    const t = setTimeout(() => setLeft((s) => s - 1), 1000);
    return () => clearTimeout(t);
  }, [left]);

  const verify = (e) => {
    e.preventDefault();
    if (code.join('').length < CODE_LENGTH) {
      setError('Enter the 6-digit code');
      boxes.current?.focus();
      return;
    }
    if (!signInMember(member.id)) {
      setError('This invite is no longer valid.');
      return;
    }
    window.location.assign('/');
  };

  const resend = () => {
    setCode(emptyCode());
    setLeft(RESEND_AFTER);
    setResent(true);
    setError(null);
    boxes.current?.focus();
  };

  return (
    <>
      <h1 className="ssi__intro">Enter the 6-digit code</h1>
      <p className="ssi__sent">
        We sent it to <strong>{to}</strong>.
      </p>

      <form className="ssi__form" onSubmit={verify} noValidate>
        <CodeBoxes
          ref={boxes}
          value={code}
          invalid={Boolean(error)}
          onChange={(next) => {
            setCode(next);
            setError(null);
          }}
        />

        {error && (
          <p className="ssi__error" role="alert">
            {error}
          </p>
        )}

        <button type="submit" className="ssi__btn">
          {member.status === 'invited' ? 'Verify and join' : 'Verify and sign in'}
        </button>
      </form>

      <p className="ssi__resend" aria-live="polite">
        {left > 0 ? (
          <>
            {resent ? 'New code sent. ' : ''}Didn’t get it? Resend in 0:{String(left).padStart(2, '0')}
          </>
        ) : (
          <>
            Didn’t get it?{' '}
            <button type="button" className="ssi__link" onClick={resend}>
              Resend code
            </button>
          </>
        )}
      </p>
    </>
  );
}
