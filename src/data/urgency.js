// ------------------------------------------------------------
// Create urgency, on the webinar landing page:
//   1. The seat line, "Almost full. Only 5 seats left!". Fixed words in
//      the top bar of every page: nothing to switch on, nothing to count.
//   2. "Priya just signed up" pop-ups at the bottom left, which the last
//      setup step switches on or off (UrgencyInput.jsx).
//
// PROTOTYPE ONLY: the pop-up names here are samples for the preview.
// Before launch the backend passes in real sign-ups (recentSignups on
// SimpleDesign), and the samples go away.
// ------------------------------------------------------------

// The seat line. To change the words, change them here.
export const SEAT_LINE = {
  lead: 'Almost full.',
  main: 'Only 5 seats left!', // the top bar shows this part in its highlight colour
};

// How the pop-ups run on the page (SimpleDesign), and what the Create
// urgency screen tells them (UrgencyInput): first one 2s after load,
// each on screen 5s, then a 10s gap before the next.
export const POPUP_TIMING = { firstDelay: 2000, visibleFor: 5000, pause: 10000 };

// Sample first names for the pop-ups (prototype only)
export const SAMPLE_NAMES = ['Priya', 'Arjun', 'Kavitha', 'Rahul', 'Sneha', 'Vikram', 'Ananya', 'Deepa', 'Madhu', 'Hemant', 'Lakshmi', 'Karthik', 'Meera', 'Rohan', 'Divya', 'Suresh'];

// The step's answer, with its default: on.
// (Older saves may also have showSeats and seatLimit. They're ignored now.)
export const urgencyOf = (answers = {}) => ({
  showPopups: answers.showPopups ?? true,
});

// The Create urgency screen tells the example panel what's switched on,
// so its live demo follows the switch
export const URGENCY_EVENT = 'urgency-settings';
let lastSettings = null;
export const lastUrgency = () => lastSettings;
export function announceUrgency(settings) {
  lastSettings = settings;
  window.dispatchEvent(new CustomEvent(URGENCY_EVENT, { detail: settings }));
}
