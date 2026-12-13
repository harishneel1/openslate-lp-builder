import { customersOf } from './customers';

// ------------------------------------------------------------
// Who a buyer is, at checkout: their phone number. One phone = one email,
// per coach. Used by the details block every checkout shares
// (components/VerifiedContact.jsx): the 1:1 call checkout, the contract
// checkout and the webinar sign-up page.
//
//   1. They enter their phone and get a 6-digit code by SMS.
//   2. Once the code is right we look the number up:
//        known  → its email comes back, filled in and locked (they change
//                 it in their account settings, not here). Its name too,
//                 still editable.
//        new    → they type their email. If that email already belongs
//                 to another number, it's refused.
//   The linked email is never shown before the code is right.
//
// A stand-in: there's no backend and no SMS. Any 6 digits are right,
// except WRONG_CODE, which always fails, so the error can be seen.
// The real app asks the server (MSG91 for the SMS).
//
// Where "known" comes from, in this browser:
//   - everyone who has booked, registered or bought from the coach
//     (customers.js, matched on the phone's last 10 digits)
//   - links made at checkout here (KEY), so a number is known straight
//     after its first checkout, even before anything else saves it
//   - the test buyers below, for trying each case from Prototype controls
//
// Test numbers (98765 000xx) only ever count as known through the test
// buyers and KEY, never through real bookings, so "Reset test buyers"
// makes them new again however many times they've been used.
// ------------------------------------------------------------

const KEY = 'pagebuilder:buyer-identities';
export const WRONG_CODE = '000000';
export const RESEND_AFTER = 30; // seconds before "Resend code"

// The one-tap numbers in Prototype controls
export const TEST_BUYERS = [
  {
    phone: '9876500001',
    label: 'Known buyer',
    note: 'Already bought from you: their email fills in and locks after the code.',
    known: { name: 'Priya Sharma', email: 'priya.sharma@example.com' },
  },
  {
    phone: '9876500002',
    label: 'New buyer',
    note: 'Never seen before: they type their own email.',
  },
  {
    phone: '9876500003',
    label: 'New, email taken',
    note: 'New number. After the code, type priya.sharma@example.com to see it refused.',
  },
];
const TEST_PREFIX = '98765000';

const digitsOf = (v) => String(v ?? '').replace(/\D/g, '');
// '+91', '98765 00001' → '9876500001' (the last 10 digits, as customers.js matches)
export const phoneKey = (code, phone) => {
  const all = digitsOf(phone).replace(/^0+/, '');
  return (all.length > 10 ? all : `${digitsOf(code)}${all}`).slice(-10);
};
const isTestNumber = (key) => key.startsWith(TEST_PREFIX);
const lower = (v) => String(v ?? '').trim().toLowerCase();

function loadLinks() {
  try {
    const raw = JSON.parse(localStorage.getItem(KEY) ?? '{}');
    return raw && typeof raw === 'object' && !Array.isArray(raw) ? raw : {};
  } catch {
    return {};
  }
}

function saveLinks(links) {
  try {
    localStorage.setItem(KEY, JSON.stringify(links));
  } catch {
    // Storage blocked: the mock carries on without remembering
  }
}

// Every number we know, by key → { name, email }. Later sources win:
// real customers, then the test buyers, then links made at checkout.
function known() {
  const map = new Map();
  try {
    customersOf().forEach((p) => {
      const key = digitsOf(p.phone).slice(-10);
      if (key.length === 10 && p.email && !isTestNumber(key)) map.set(key, { name: p.name, email: p.email });
    });
  } catch {
    // Nothing saved yet
  }
  const links = loadLinks();
  TEST_BUYERS.forEach((b) => {
    if (b.known) map.set(b.phone, b.known);
  });
  Object.entries(links).forEach(([key, who]) => {
    if (who?.email) map.set(key, who);
  });
  return map;
}

// The code they typed: right or not
export const codeIsRight = (code) => /^\d{6}$/.test(code) && code !== WRONG_CODE;

// Once the code is right: { name, email } linked to this number, or null (new)
export function linkedTo(code, phone) {
  return known().get(phoneKey(code, phone)) ?? null;
}

// Is this email already someone else's? (one email = one number too)
export function emailTakenBy(email, code, phone) {
  const mine = phoneKey(code, phone);
  const want = lower(email);
  if (!want) return false;
  for (const [key, who] of known()) {
    if (key !== mine && lower(who.email) === want) return true;
  }
  return false;
}

// After a checkout goes through: this number is now theirs, with this email
export function linkBuyer(code, phone, { name, email }) {
  const key = phoneKey(code, phone);
  if (key.length < 6) return;
  const links = loadLinks();
  links[key] = { name: String(name ?? '').trim(), email: String(email ?? '').trim() };
  saveLinks(links);
}

// Prototype controls: every test number back to how it started (the known
// one known, the new ones new). Real customers' numbers stay as they are.
export function resetTestBuyers() {
  const links = loadLinks();
  Object.keys(links).forEach((key) => {
    if (isTestNumber(key)) delete links[key];
  });
  saveLinks(links);
}

// '9876500001' → '98765 00001'
export const showNumber = (national) => String(national).replace(/^(\d{5})(\d{5})$/, '$1 $2');
