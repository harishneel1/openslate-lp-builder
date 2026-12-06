// ------------------------------------------------------------
// Create urgency: "80 of 100 seats claimed" in the top bar, and
// "Priya just signed up · 20 seats left" pop-ups at the bottom left.
//
// PROTOTYPE ONLY: the claimed count and the pop-up names here are
// sample numbers for the preview. Before launch the backend fills
// both in from real sign-ups (seatsTaken and recentSignups on
// SimpleDesign), and the samples go away.
// ------------------------------------------------------------

export const DEFAULT_SEAT_LIMIT = 100;
export const MIN_SEAT_LIMIT = 10;
export const CLAIMED_SHARE = 0.8; // 100 seats → 80 claimed, 20 left
export const MIN_LEFT = 5;        // the countdown stops here, so it never looks sold out

// How the pop-ups run on the page (SimpleDesign), and what the Create
// urgency screen tells them (UrgencyInput): first one 2s after load,
// each on screen 5s, then a 10s gap before the next.
export const POPUP_TIMING = { firstDelay: 2000, visibleFor: 5000, pause: 10000 };

// Sample first names for the pop-ups (prototype only)
export const SAMPLE_NAMES = ['Priya', 'Arjun', 'Kavitha', 'Rahul', 'Sneha', 'Vikram', 'Ananya', 'Deepa', 'Madhu', 'Hemant', 'Lakshmi', 'Karthik', 'Meera', 'Rohan', 'Divya', 'Suresh'];

// '150' → 150; 'No limit', '' or anything else → null
export const seatLimitOf = (v) => {
  const n = parseInt(String(v ?? '').trim(), 10);
  return Number.isFinite(n) && n > 0 ? n : null;
};

// The step's answers, with defaults: both on, 100 seats
export const urgencyOf = (answers = {}) => ({
  showSeats: answers.showSeats ?? true,
  seatLimit: seatLimitOf(answers.seatLimit) ?? DEFAULT_SEAT_LIMIT,
  showPopups: answers.showPopups ?? true,
});

// Where the numbers start, and how many pop-ups fit before the floor.
// 100 → 80 claimed, 20 left; pop-ups say 20, 19 … 5 left (16 pop-ups).
// The first pop-up matches the bar (80 claimed · 20 left); each one
// after that takes one more seat.
export function seatPlan(total) {
  const claimed = Math.round(total * CLAIMED_SHARE);
  const left = total - claimed;
  return { total, claimed, left, popups: Math.max(0, left - MIN_LEFT + 1) };
}

// Seats after `shown` pop-ups
export function seatsAfter(plan, shown) {
  const taken = Math.min(Math.max(0, shown - 1), Math.max(0, plan.popups - 1));
  return { claimed: plan.claimed + taken, left: plan.left - taken };
}

// The Create urgency screen tells the example panel what's switched on,
// so its live demo follows the switches
export const URGENCY_EVENT = 'urgency-settings';
let lastSettings = null;
export const lastUrgency = () => lastSettings;
export function announceUrgency(settings) {
  lastSettings = settings;
  window.dispatchEvent(new CustomEvent(URGENCY_EVENT, { detail: settings }));
}
