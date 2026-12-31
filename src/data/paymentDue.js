import { PLAN_INFO, missedPayment } from './plan';

// ------------------------------------------------------------
// The "Your payment is due" pop-up (PaymentDue.jsx) shows once each time
// the coach logs in, and again when the academy closes. This remembers
// that they've seen it, for this tab: logIn (coachLogin.js) forgets it.
//
// Also what the pop-up and the banner say. The three emails to the coach
// (the day it fails, the last day, and once it's closed) aren't sent in
// the prototype: the real product's server does.
// ------------------------------------------------------------

const SEEN_KEY = 'coach-payment-due-seen';

export function seenDuePopup(state) {
  try {
    return sessionStorage.getItem(SEEN_KEY) === state;
  } catch {
    return false;
  }
}

export function markDuePopupSeen(state) {
  try {
    sessionStorage.setItem(SEEN_KEY, state);
  } catch {
    // fine: it shows again after a reload
  }
}

export function forgetDuePopup() {
  try {
    sessionStorage.removeItem(SEEN_KEY);
  } catch {
    // fine
  }
}

// What's owed, with the words' parts: missedPayment's, and
//   planName, day ('7 Jan', the last day to pay)
export function paymentDue(plan, now = Date.now()) {
  const missed = missedPayment(plan, now);
  if (!missed) return null;
  return {
    ...missed,
    planName: PLAN_INFO[plan.id].name,
    day: new Date(missed.payBy).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' }),
  };
}
