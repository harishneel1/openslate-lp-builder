import { loadBookings } from './bookingsStore';
import { coachZone, exactDay } from './buildBookingsJson';
import { recordingOf } from './recordings';
import { formatTime, zoned } from '../utils/slots';

// ------------------------------------------------------------
// Recordings of 1:1 video calls. The coach records a call from its Zoom
// meeting ("Ready to join?", Record this call ticked: ZoomMeetingPage),
// and it's kept under the booking's id in recordings.js, as a webinar
// session's is under the session's. Only the coach sees it: the guest is
// never sent it, and the coach can download it and share it themselves.
//
// Where it shows:
//   the booking's side panel   in the call's box, once the call is over
//                              (BookingDrawer, RecordingPanel)
//   the Calendar and the call's own page
//                              "▶ Recording" on the booking's row once
//                              it's ready
//   the bell                   "Your recording is ready" (recordingUpdates.js)
//   Cloud Storage              with the webinar recordings and files
//                              (cloudStorage.js), counted in their storage
// ------------------------------------------------------------

// The guest's name, or 'your guest'
const guestOf = (booking) => String(booking.guest?.name ?? '').trim() || 'your guest';

// 'Clarity Call with Priya Sharma'
export const callRecordingName = (booking) => `${booking.title} with ${guestOf(booking)}`;

// 'Sat 12 Dec, 4:00 pm', on the coach's clock
export function callWhenLine(booking, zone = coachZone()) {
  const start = Date.parse(booking.start);
  return `${exactDay(zoned(start, zone).date)}, ${formatTime(start, zone)}`;
}

// Every 1:1 video call that has a recording ready to watch:
//   [{ booking, rec (recordingOf), name, when }]
export function readyCallRecordings(now = Date.now()) {
  const zone = coachZone();
  return loadBookings()
    .filter((b) => b.format !== 'phone')
    .map((booking) => ({ booking, rec: recordingOf(booking.id, now) }))
    .filter(({ rec }) => rec.status === 'ready')
    .map(({ booking, rec }) => ({ booking, rec, name: callRecordingName(booking), when: callWhenLine(booking, zone) }));
}

// Whether a booking's recording can be watched now
export const hasReadyRecording = (bookingId, now = Date.now()) => recordingOf(bookingId, now).status === 'ready';

// ---------- Demo only ----------
// So a call's recording can be seen without sitting through a call: once,
// the latest ended video call that has no recording gets a ready one, as
// if the coach had run it with Record this call ticked. Every other ended
// call stays unrecorded, which shows that state too. Remove the call in
// App.jsx for production.
const SEEDED_KEY = 'pagebuilder:call-recordings-seeded';
const RECORDINGS_KEY = 'pagebuilder:webinar-recordings'; // recordings.js keeps calls' and sessions' together

export function seedDemoCallRecording(now = Date.now()) {
  try {
    if (localStorage.getItem(SEEDED_KEY)) return;
  } catch {
    return;
  }
  const latest = loadBookings()
    .filter((b) => b.format !== 'phone' && b.status !== 'cancelled' && Date.parse(b.end) <= now)
    .sort((a, b) => Date.parse(b.start) - Date.parse(a.start))[0];
  if (!latest) return; // nothing has ended yet: try again next time

  try {
    const all = JSON.parse(localStorage.getItem(RECORDINGS_KEY) ?? '{}') ?? {};
    if (!all[latest.id]) {
      const start = Date.parse(latest.start) + 60_000; // joined a minute late
      const end = Math.max(start + 60_000, Date.parse(latest.end) - 60_000);
      all[latest.id] = { segments: [{ start, end }], lastSeenAt: end };
      localStorage.setItem(RECORDINGS_KEY, JSON.stringify(all));
    }
    localStorage.setItem(SEEDED_KEY, '1');
  } catch {
    // fine: it seeds once more next time
  }
}
