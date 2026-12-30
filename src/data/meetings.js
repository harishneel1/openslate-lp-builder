import { funnelTypes } from './funnelTypes';
import { isCancelled, webinarEnd, webinarStart, webinarWhen } from './webinar';
import { classDay, classTime, dayOn, getBatch, nextClasses } from './batches';
import { classRecId } from './classRecordings';
import { getBooking, isActive } from './bookingsStore';
import { coachZone, exactDay } from './buildBookingsJson';
import { mockAccount } from './myPage';
import { formatTime, zoned } from '../utils/slots';
import { funnelName } from '../utils/funnelName';
import { loadSaved } from '../utils/storage';

// ------------------------------------------------------------
// The mock Zoom's meetings, read the same way by the coach's room
// (ZoomMeetingPage, as host) and the students' join page
// (JoinMeetingPage, as attendees). Each is a webinar session, a 1:1
// video call (a booking) or a batch's live classes (one meeting for all).
// ------------------------------------------------------------

// The meeting, whichever it's for:
//   { kind: 'webinar' | 'batch' | 'call', id, name, start, end (ms, or null),
//     whenLine ('Sat 24 Oct, 7:00 pm IST' / 'Tomorrow, 6:30 am'), cancelled,
//     guest (a call's guest's first name), hostName,
//     recId (what its recording is kept under, recordings.js),
//     presenceKey (meetingPresence.js) }
// or null when it's gone (or a phone call, which has no meeting)
function readRaw(webinarId, batchId, bookingId) {
  if (bookingId) {
    const booking = getBooking(bookingId);
    if (!booking || booking.format === 'phone') return null;
    const start = Date.parse(booking.start);
    const zone = coachZone();
    const guest = String(booking.guest?.name ?? '').trim().split(/\s+/)[0] || 'Your guest';
    return {
      kind: 'call',
      id: booking.id,
      recId: booking.id,
      name: `${booking.title} with ${guest}`,
      start,
      end: Date.parse(booking.end),
      whenLine: `${exactDay(zoned(start, zone).date)}, ${formatTime(start, zone)}`,
      cancelled: !isActive(booking),
      guest,
    };
  }
  if (batchId) {
    const batch = getBatch(batchId);
    if (!batch) return null;
    const now = Date.now();
    const c = nextClasses(batch, now, 1)[0] ?? null;
    return {
      kind: 'batch',
      id: batch.id,
      recId: classRecId(batch.id, c?.id), // each class has its own recording
      name: batch.title,
      start: c?.start ?? null,
      end: c?.end ?? null,
      whenLine: c ? `${classDay(c.date, dayOn(now, batch))}, ${classTime(c, batch)}` : null,
      cancelled: false,
    };
  }
  const { funnels } = loadSaved();
  const f = Array.isArray(funnels) ? funnels.find((item) => item?.id === webinarId) : null;
  if (!f) return null;
  const type = funnelTypes.find((t) => t.id === f.type);
  const answers = f.answers && typeof f.answers === 'object' && !Array.isArray(f.answers) ? f.answers : {};
  return {
    kind: 'webinar',
    id: webinarId,
    recId: webinarId,
    name: funnelName({ answers }, type),
    start: webinarStart(answers),
    end: webinarStart(answers) === null ? null : webinarEnd(answers),
    whenLine: webinarWhen(answers)?.line ?? null,
    cancelled: isCancelled(f),
  };
}


// What the room shows as the host, and where who's in is kept
const PRESENCE_KIND = { webinar: 'webinar', call: 'call', batch: 'class' };

export function readMeeting(webinarId, batchId = null, bookingId = null) {
  const m = readRaw(webinarId, batchId, bookingId);
  if (!m) return null;
  return { ...m, hostName: mockAccount.name, presenceKey: `${PRESENCE_KIND[m.kind]}:${m.id}` };
}
