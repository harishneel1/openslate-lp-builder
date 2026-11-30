// ------------------------------------------------------------
// Bookings of the creator's own calls, for the mock: saved when
// checkout succeeds, so a booked time can't be booked again (one
// calendar for all their calls). Kept in this browser; in the real
// product the server saves them when payment goes through, emails
// the creator (ideally with a calendar invite attached), and the
// confirmation page loads one by its id.
//
// Saved shape:
//   { id, serviceId, title, start, end, format: 'video' | 'phone',
//     guest: { name, email, phone },
//     guestTimeZone: the zone they booked in, e.g. 'Europe/London'
//                    (null on bookings made before it was saved),
//     answers: [{ question, answer }] the call's booking questions as they
//              were asked, with what they answered ('' when skipped)
//              (callQuestions.js). Bookings made before questions could be
//              set have only topic:
//     topic: what they'd like to talk about ('' when they left it empty),
//     paid: the total they paid, 0 for a free call
//           (null on bookings made before it was saved),
//     currency: what paid is in, 'INR' | 'USD' | 'EUR' (missing on
//           older bookings: INR). Someone abroad pays the call's
//           contract's price in their currency (callContracts.js),
//     meetingLink: the creator's link when it was booked (what the
//                  confirmation email sent), DEFAULT_MEETING_LINK when they
//                  had none, or null for a phone call,
//     status: 'booked' | 'cancelled',
//     cancelledAt, cancelMessage, cancelledBy   once cancelled
//     rescheduledAt, previousStart, rescheduledBy once moved
//     whatsappConfirm: { forStart, askedAt, repliedAt, closedAt }
//       the 2-hour WhatsApp message's answer (whatsappConfirm.js). Only
//       counts for the start it was asked about (forStart), so moving the
//       call asks again. Missing on most bookings: the mock works it out.
//       (…By: 'creator' | 'guest'. cancelMessage is the creator's note
//        to the guest, or the guest's reason when they cancelled.
//        Bookings saved before …By existed were changed by the creator.)
//     createdAt }
//
// Every change fires BOOKINGS_CHANGED_EVENT, so open screens (the
// Bookings page, the sidebar's count) refresh. Other tabs hear it
// through the browser's own storage event (see onBookingsChange).
// ------------------------------------------------------------

const KEY = 'pagebuilder:mock-bookings';

// Every video call has a Google Meet link. Until each call has its own,
// bookings use this one (new bookings save it; older ones read it).
export const DEFAULT_MEETING_LINK = 'https://meet.google.com/abc-defg-hij';
export const BOOKINGS_CHANGED_EVENT = 'pagebuilder:bookings-changed';

export function loadBookings() {
  try {
    const list = JSON.parse(localStorage.getItem(KEY) ?? '[]');
    return Array.isArray(list) ? list.filter((b) => b && typeof b.id === 'string') : [];
  } catch {
    return [];
  }
}

// Still happening (not cancelled). Older bookings have no status: they're booked.
export const isActive = (booking) => booking?.status !== 'cancelled';

// The bookings that hold a time: what the booking page and checkout check against
export const activeBookings = () => loadBookings().filter(isActive);

export function getBooking(id) {
  if (!id) return null;
  return loadBookings().find((b) => b.id === id) ?? null;
}

// Returns true if it saved
function saveAll(list) {
  try {
    localStorage.setItem(KEY, JSON.stringify(list));
  } catch {
    return false;
  }
  window.dispatchEvent(new Event(BOOKINGS_CHANGED_EVENT));
  return true;
}

// Runs `callback` whenever bookings change, here or in another tab.
// Returns the function that stops listening.
export function onBookingsChange(callback) {
  const fromOtherTab = (e) => {
    if (e.key === KEY || e.key === null) callback();
  };
  window.addEventListener(BOOKINGS_CHANGED_EVENT, callback);
  window.addEventListener('storage', fromOtherTab);
  return () => {
    window.removeEventListener(BOOKINGS_CHANGED_EVENT, callback);
    window.removeEventListener('storage', fromOtherTab);
  };
}

// Saves a booking. meetingLink: the creator's link, for a video call.
// Returns the booking, or null if it couldn't be saved.
export function createBooking({
  serviceId,
  title,
  start,
  durationMins,
  format,
  guest,
  guestTimeZone = null,
  answers = null,
  topic = '',
  paid = null,
  currency = 'INR',
  meetingLink = null,
}) {
  const startMs = Date.parse(start);
  const booking = {
    id: `bk_${startMs.toString(36)}${Math.random().toString(36).slice(2, 7)}`,
    serviceId,
    title,
    start: new Date(startMs).toISOString(),
    end: new Date(startMs + durationMins * 60_000).toISOString(),
    format,
    guest,
    guestTimeZone,
    ...(Array.isArray(answers) ? { answers } : { topic: String(topic ?? '').trim() }),
    paid: Number.isFinite(paid) ? paid : null,
    currency: currency || 'INR',
    meetingLink: format === 'video' ? meetingLink || DEFAULT_MEETING_LINK : null,
    status: 'booked',
    createdAt: new Date().toISOString(),
  };

  return saveAll([...loadBookings(), booking]) ? booking : null;
}

// Changes one booking. Returns the changed booking, or null if it
// isn't there or couldn't be saved.
function updateBooking(id, change) {
  const list = loadBookings();
  const index = list.findIndex((b) => b.id === id);
  if (index === -1) return null;
  const next = { ...list[index], ...change(list[index]) };
  const copy = [...list];
  copy[index] = next;
  return saveAll(copy) ? next : null;
}

// Cancels a booking, which frees its time for others to book.
// by: who cancelled, 'creator' or 'guest'.
// message: the creator's note to the guest, or the guest's reason
//          (the real product emails it to the other side).
export function cancelBooking(id, { message = '', by = 'creator' } = {}) {
  return updateBooking(id, () => ({
    status: 'cancelled',
    cancelledAt: new Date().toISOString(),
    cancelMessage: String(message).trim(),
    cancelledBy: by,
  }));
}

// Moves a booking to a new start, keeping its length.
// by: who moved it, 'creator' or 'guest'.
// The real product updates the guest's calendar invite too.
export function rescheduleBooking(id, start, { by = 'creator' } = {}) {
  const startMs = Date.parse(start);
  if (!Number.isFinite(startMs)) return null;
  return updateBooking(id, (b) => ({
    start: new Date(startMs).toISOString(),
    end: new Date(startMs + (Date.parse(b.end) - Date.parse(b.start))).toISOString(),
    previousStart: b.start,
    rescheduledAt: new Date().toISOString(),
    rescheduledBy: by,
  }));
}

// Saves what the 2-hour WhatsApp message got back (whatsappConfirm.js),
// or clears it (null). The real product saves this when our WhatsApp
// partner tells us the message went, and when the student taps Yes.
export function setWhatsAppConfirm(id, record) {
  return updateBooking(id, () => ({ whatsappConfirm: record ?? undefined }));
}

// Clear them all (for testing)
export function clearBookings() {
  try {
    localStorage.removeItem(KEY);
  } catch {
    // nothing saved to clear
  }
  window.dispatchEvent(new Event(BOOKINGS_CHANGED_EVENT));
}