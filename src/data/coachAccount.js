import { useSyncExternalStore } from 'react';
import { mockAccount } from './myPage';

// ------------------------------------------------------------
// The coach's own account (Settings → Account, AccountSettings.jsx):
// their name and photo, the number and email they sign in with, and a
// deletion they've asked for.
//
// Separate from their storefront: the storefront's photo and name (Edit
// profile, EditProfile.jsx) are what students see; these are the account
// holder's, for invoices from us, emails to them and the account menu.
// Changing one never changes the other.
//
// deletion: null, or { requestedAt, deleteOn } once they've confirmed
//   Delete account: the account is DEACTIVATED until deleteOn (30 days on),
//   then DELETED. Until then the whole product is locked (main.jsx): the coach sees only
//   PendingDeletionPage (Cancel deletion or Sign out), and students and
//   visitors see AccountUnavailablePage on every public page.
// signedOut: confirming signs them out; signing in again shows the
//   pending deletion screen. (There's no real coach sign-in yet: this
//   stands in for it.)
//
// A stand-in: kept in this browser. The real app saves it to the account,
// stores the photo as a file, and sends real one-time codes.
// ------------------------------------------------------------

const KEY = 'coach-account';
const CHANGED = 'coach-account-changed';

export const GRACE_DAYS = 30;

const EMPTY = {
  name: mockAccount.name,
  photo: null, // a data URL, or null (their initials)
  phone: '+91 98765 43210',
  email: 'harish@example.com',
  deletion: null,
  signedOut: false,
};

let cache = null;
function read() {
  if (cache) return cache;
  try {
    cache = { ...EMPTY, ...JSON.parse(localStorage.getItem(KEY)) };
  } catch {
    cache = EMPTY;
  }
  return cache;
}

function write(changes) {
  cache = { ...read(), ...changes };
  try {
    localStorage.setItem(KEY, JSON.stringify(cache));
  } catch {
    // fine: it just won't be remembered after a reload
  }
  window.dispatchEvent(new Event(CHANGED));
}

function subscribe(fn) {
  const onStorage = (e) => {
    if (e.key === KEY) {
      cache = null;
      fn();
    }
  };
  window.addEventListener(CHANGED, fn);
  window.addEventListener('storage', onStorage);
  return () => {
    window.removeEventListener(CHANGED, fn);
    window.removeEventListener('storage', onStorage);
  };
}

// The account, and updates when it changes
export function useCoachAccount() {
  return useSyncExternalStore(subscribe, read);
}

export const coachAccount = () => read();

export function saveName(name) {
  write({ name: name.trim() });
}

export function savePhoto(photo) {
  write({ photo });
}

// kind: 'phone' (a full '+91 …' number) or 'email'. Returns { error } when
// it can't be used.
export function saveContact(kind, value) {
  if (value === read()[kind]) return { error: kind === 'phone' ? 'That’s already your number' : 'That’s already your email' };
  write({ [kind]: value });
  return {};
}

// ---------- Deleting the account ----------
// The day it goes: GRACE_DAYS from now
export function deletionDate(from = Date.now()) {
  return new Date(from + GRACE_DAYS * 24 * 60 * 60 * 1000);
}

// '5 Jan 2027'
export const showDate = (when) =>
  new Date(when).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });

// They've confirmed: lock everything, sign them out, delete on the day
export function scheduleDeletion() {
  const now = Date.now();
  write({ deletion: { requestedAt: now, deleteOn: deletionDate(now).getTime() }, signedOut: true });
}

// Cancel deletion: everything as it was
export function cancelDeletion() {
  write({ deletion: null, signedOut: false });
}

// Whole days left until it's deleted (at least 1 while it's pending)
export function daysLeft(deleteOn, now = Date.now()) {
  return Math.max(1, Math.ceil((deleteOn - now) / (24 * 60 * 60 * 1000)));
}

export const signOutCoach = () => write({ signedOut: true });
export const signInCoach = () => write({ signedOut: false });

// ---------- Prototype controls ----------
export const accountDemo = {
  reset() {
    cache = null;
    try {
      localStorage.removeItem(KEY);
    } catch {
      // fine
    }
    window.dispatchEvent(new Event(CHANGED));
  },
};
