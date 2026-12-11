import { coachAccount, signInCoach } from './coachAccount';
import { memberFor, signOutMember } from './team';
import { EMAIL, INDIAN_MOBILE } from './students';

// ------------------------------------------------------------
// The coach's log in (CoachLogin.jsx), behind the landing page's "Log in".
//
// New coaches can't sign up themselves: the founder creates their account
// after a free call. So a number or email with no account never starts a
// sign-up. It gets "No account yet. Book a free call" instead.
//
// Phone (+91, a code by SMS) is the main way in; email (a code by email)
// is the fallback. Both are unique to one account.
//
// A stand-in: there's no backend. The account is the one in
// coachAccount.js (its phone and email), any 6 digits log in, and
// FAIL_CODE always fails, so the error can be seen. The real app asks
// the server (MSG91 for the SMS) and keeps the wait after too many tries
// on the server, not in this browser.
// ------------------------------------------------------------

// Where "Book a free call" goes: the landing page's booking section.
// Points at the frozen landing page, copied into public/ to try it locally.
// Change it to the live site's address once there is one.
export const LANDING_URL = '/landing-final.html';
export const BOOK_CALL_URL = `${LANDING_URL}#book`;

// Where team members log in: the academy's own sign-in (StudentSignIn.jsx)
export const TEAM_LOGIN_URL = '/web/courses';

export const FAIL_CODE = '000000';
export const RESEND_AFTER = 30; // seconds
export const MAX_TRIES = 5; // wrong codes before a wait
export const WAIT_MINUTES = 15;

// '+91 98765 43210', '098765 43210', '9876543210' → '9876543210'
export function nationalNumber(text) {
  const digits = String(text ?? '').replace(/\D/g, '');
  if (digits.length === 12 && digits.startsWith('91')) return digits.slice(2);
  if (digits.length === 11 && digits.startsWith('0')) return digits.slice(1);
  return digits;
}

export const validMobile = (text) => INDIAN_MOBILE.test(nationalNumber(text));
export const validEmail = (text) => EMAIL.test(String(text ?? '').trim());

// '9876543210' → '+91 98765 43210'
export const showMobile = (national) => `+91 ${national.slice(0, 5)} ${national.slice(5)}`;

// Who logs in with this: 'owner' (the coach's own account), 'member' (on
// a coach's team, who logs in from the academy instead) or null (nobody).
// to: { phone: '9876543210' } or { email }
export function whoIs(to) {
  const account = coachAccount();
  if (to.phone && nationalNumber(account.phone) === to.phone) return 'owner';
  if (to.email && account.email.toLowerCase() === to.email.toLowerCase()) return 'owner';
  if (memberFor(to.phone ? { phone: `+91 ${to.phone}` } : to)) return 'member';
  return null;
}

// The code they typed: right or not. Stand-in: anything but FAIL_CODE.
export const codeIsRight = (code) => code.length === 6 && code !== FAIL_CODE;

// The right code: log the owner in (and any team member out of this browser)
export function logIn() {
  signOutMember();
  signInCoach();
}

// ---------- The wait after too many wrong codes ----------
// Kept per number or email, so another way in still works.
const WAIT_KEY = 'coach-login-waits';

const keyOf = (to) => (to.phone ? `phone:${to.phone}` : `email:${to.email.toLowerCase()}`);

function readWaits() {
  try {
    return JSON.parse(localStorage.getItem(WAIT_KEY)) ?? {};
  } catch {
    return {};
  }
}

function writeWaits(waits) {
  try {
    localStorage.setItem(WAIT_KEY, JSON.stringify(waits));
  } catch {
    // fine: the wait just won't outlast a reload
  }
}

// When they can try again (ms), or null if they can now
export function waitUntil(to, now = Date.now()) {
  const until = readWaits()[keyOf(to)];
  return until && until > now ? until : null;
}

export function startWait(to, now = Date.now()) {
  const until = now + WAIT_MINUTES * 60 * 1000;
  writeWaits({ ...readWaits(), [keyOf(to)]: until });
  return until;
}

// '3:05 pm'
export const showTime = (when) =>
  new Date(when).toLocaleTimeString('en-IN', { hour: 'numeric', minute: '2-digit', hour12: true }).toLowerCase();

// ---------- Prototype controls ----------
export const loginDemo = {
  clearWaits() {
    try {
      localStorage.removeItem(WAIT_KEY);
    } catch {
      // fine
    }
  },
};
