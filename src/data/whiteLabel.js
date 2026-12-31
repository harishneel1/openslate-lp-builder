import { useSyncExternalStore } from 'react';

// ------------------------------------------------------------
// White label is sold and set up on a call with our team, never by a pay
// button: ₹25,000 is a lot to pay without talking to someone, and the
// domain is set up together. Until then Settings → White label is locked
// (WhiteLabelGate.jsx), and the pricing page has Book a call too.
//
// On the call our team takes the payment, then reads out a 6-digit code.
// Typing it unlocks White label for good, on any plan. (WhatsApp's setup
// call, whatsappSetupCall.js, is the same idea, but its unlock only lasts
// for the call.)
//
// Kept in this browser (localStorage) under KEY:
//   { booking: { startsAt: ISO string, joinUrl } or null
//              their call, once booked. The real product reads this from
//              our own booking page (CALL_URL).
//     unlockedAt: ISO string or null    when the code was typed }
//
// The code: the real product checks it on our server. Each code is made by
// our team for one coach, once they've paid, and works once. The prototype
// accepts DEMO_CODE only, so a wrong code can be tried.
// ------------------------------------------------------------

const KEY = 'pagebuilder:white-label';
const CHANGED = 'white-label-changed';

// Our booking page for these calls. TODO: the real link
export const CALL_URL = 'https://example.com/book-a-call';

// The one code the prototype accepts (not WhatsApp's)
export const DEMO_CODE = '739264';

export const WHITE_LABEL = {
  price: '₹25,000',
  per: '+ GST, one time',
  // note: a line more about it, on Settings → White label only
  items: [
    { id: 'domain', text: 'Your own domain', note: 'Students sign in at your address.' },
    { id: 'brand', text: 'Your name, logo and browser icon', note: 'Your brand where ours is today.' },
    { id: 'colour', text: 'Your brand colour', note: 'Buttons and links that match your brand.' },
    { id: 'email', text: 'Emails from your own address', note: 'Like hello@yourbrand.com.' },
  ],
};

const EMPTY = { booking: null, unlockedAt: null };

let cache = null;
function read() {
  if (!cache) {
    try {
      const s = JSON.parse(localStorage.getItem(KEY));
      const b = s?.booking;
      cache = {
        booking: typeof b?.startsAt === 'string' ? { startsAt: b.startsAt, joinUrl: String(b.joinUrl ?? '') } : null,
        unlockedAt: typeof s?.unlockedAt === 'string' ? s.unlockedAt : null,
      };
    } catch {
      cache = EMPTY;
    }
  }
  return cache;
}

function write(next) {
  cache = next;
  try {
    localStorage.setItem(KEY, JSON.stringify(next));
  } catch {
    // fine: it just won't be remembered after a reload
  }
  window.dispatchEvent(new Event(CHANGED));
}

function onChange(fn) {
  const fromOtherTab = (e) => {
    if (e.key === KEY || e.key === null) {
      cache = null;
      fn();
    }
  };
  window.addEventListener(CHANGED, fn);
  window.addEventListener('storage', fromOtherTab);
  return () => {
    window.removeEventListener(CHANGED, fn);
    window.removeEventListener('storage', fromOtherTab);
  };
}

// { booking, unlocked }, kept up to date
export function useWhiteLabel() {
  const { booking, unlockedAt } = useSyncExternalStore(onChange, read);
  return { booking, unlocked: Boolean(unlockedAt) };
}

// The code they typed: { ok: true }, or { error } in plain words
export function unlockWhiteLabel(text) {
  const code = String(text ?? '').replace(/\D/g, '');
  if (!code) return { error: 'Enter the code from your call.' };
  if (code.length !== 6) return { error: 'The code has 6 digits.' };
  if (code !== DEMO_CODE) return { error: 'That code didn’t work. Check it with our team on the call.' };
  write({ ...read(), unlockedAt: new Date().toISOString() });
  return { ok: true };
}

// ---------- Prototype controls ----------
// Tomorrow at 4 pm, as if booked on our page
function tomorrowAt4() {
  const d = new Date();
  d.setDate(d.getDate() + 1);
  d.setHours(16, 0, 0, 0);
  return d.toISOString();
}

const demoBooking = () => ({ startsAt: tomorrowAt4(), joinUrl: 'https://example.com/join-call' });

export const whiteLabelDemo = {
  locked: () => write(EMPTY),
  booked: () => write({ booking: demoBooking(), unlockedAt: null }),
  unlocked: () => write({ booking: demoBooking(), unlockedAt: new Date().toISOString() }),
};
