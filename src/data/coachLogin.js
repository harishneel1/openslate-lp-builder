import { coachAccount, saveContact, saveName, signInCoach, signOutCoach } from './coachAccount';
import { memberFor, signInMember, signOutMember } from './team';
import { EMAIL, INDIAN_MOBILE } from './students';
import { forgetDuePopup } from './paymentDue';

// ------------------------------------------------------------
// The dashboard's log in (CoachLogin.jsx), behind the landing page's "Log in".
// One log in for everyone who uses the dashboard: the coach (owner) and
// their team (Settings → Team, data/team.js). Same screen, same steps;
// who they are only changes what the dashboard shows afterwards.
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

// The landing page is the site's home (public/landing-final.html, served
// at / by public/_redirects; main.jsx sends / there when running locally).
// The dashboard lives at /dashboard.
export const LANDING_URL = '/';
export const BOOK_CALL_URL = '/#book';
export const DASHBOARD_URL = '/dashboard';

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

// Who logs in with this: { kind: 'owner' } (the coach's own account),
// { kind: 'member', id } (on the coach's team), or null (nobody: no account).
// to: { phone: '9876543210' } or { email }
export function whoIs(to) {
  const account = coachAccount();
  if (to.phone && nationalNumber(account.phone) === to.phone) return { kind: 'owner' };
  if (to.email && account.email.toLowerCase() === to.email.toLowerCase()) return { kind: 'owner' };
  const member = memberFor(to.phone ? { phone: `+91 ${to.phone}` } : to);
  return member ? { kind: 'member', id: member.id } : null;
}

// The code they typed: right or not. Stand-in: anything but FAIL_CODE.
export const codeIsRight = (code) => code.length === 6 && code !== FAIL_CODE;

// The right code: log them in. One person per browser, so the prototype
// signs the other one (owner or member) out.
export function logIn(who) {
  forgetDuePopup(); // a missed payment pops up at every log in
  if (who.kind === 'member') {
    signOutCoach();
    signInMember(who.id);
    return;
  }
  signOutMember();
  signInCoach();
}

// Sign out, whoever's signed in: back to the log in, which says so once
const SIGNED_OUT_NOTE = 'coach-login-signed-out';

export function logOut() {
  try {
    sessionStorage.setItem(SIGNED_OUT_NOTE, '1');
  } catch {
    // fine: the log in just won't say so
  }
  signOutMember();
  signOutCoach();
  window.location.assign('/login');
}

// Whether to say "You're signed out" (just this once: then clear it)
export function signedOutNote() {
  try {
    return sessionStorage.getItem(SIGNED_OUT_NOTE) === '1';
  } catch {
    return false;
  }
}

export function clearSignedOutNote() {
  try {
    sessionStorage.removeItem(SIGNED_OUT_NOTE);
  } catch {
    // fine
  }
}

// ---------- Sign-up (CoachSignup.jsx) ----------
// The sign-up's address: public, but hidden. Nothing links to it; Harish
// sends it to a coach after their demo call. /signup and the like stay
// "page not found". Change it here to move it (the old link then stops working).
export const SIGNUP_PATH = 'register';

// A number or email that already has an account (owner or team): they log in instead
export const isTaken = (to) => whoIs(to) !== null;

// Both codes right: make the account and log them in. Stand-in: the
// prototype has one account (coachAccount.js), so this becomes it.
export function createAccount({ name, phone, email }) {
  saveName(name);
  saveContact('phone', showMobile(phone));
  saveContact('email', email);
  logIn({ kind: 'owner' });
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
