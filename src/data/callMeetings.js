// ------------------------------------------------------------
// 1:1 video calls happen on Zoom, like webinars. Each booking gets its
// own Zoom meeting when it's made, so there's always a link and the
// coach never pastes one (no Google Meet, Teams or other rooms).
//
//   the guest   joins with the booking's link (callJoinLink): in the
//               calendar invite, the emails, WhatsApp and the booked page
//   the coach   joins from Join call, which opens the meeting as its
//               host (callRoomHref): "Ready to join?" first, with
//               Record this call ticked, as for a webinar session
//
// In the real product the meeting is made through the Zoom connection
// (with cloud recording on). For now the coach's side is the mock room
// in this app (?mock=zoom&booking=<id>, ZoomMeetingPage) and the guest's
// link is a made-up zoom.us address.
// ------------------------------------------------------------

// The booking's Zoom meeting ID, made from its id so it never changes
// (a reschedule keeps the same meeting): '845 2193 0761'
export function callMeetingId(bookingId) {
  let h = 2166136261;
  for (const ch of `call:${bookingId}`) h = Math.imul(h ^ ch.charCodeAt(0), 16777619) >>> 0;
  const digits = `8${String(h).padStart(10, '0')}`.slice(0, 11);
  return `${digits.slice(0, 3)} ${digits.slice(3, 7)} ${digits.slice(7)}`;
}

// The link the guest joins with: 'https://zoom.us/j/84521930761'
export function callJoinLink(bookingId) {
  return `https://zoom.us/j/${callMeetingId(bookingId).replace(/\s/g, '')}`;
}

// Where the coach's Join call goes: the meeting, as its host
export function callRoomHref(bookingId) {
  return `/?mock=zoom&booking=${encodeURIComponent(bookingId)}`;
}

// A link for previews (emails, WhatsApp) before there's a real booking
export const SAMPLE_CALL_LINK = 'https://zoom.us/j/84521930761';
