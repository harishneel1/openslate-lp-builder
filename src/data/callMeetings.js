// ------------------------------------------------------------
// 1:1 video calls happen on Zoom, like webinars. Each booking gets its
// own Zoom meeting when it's made, so there's always a link and the
// coach never pastes one (no Google Meet, Teams or other rooms).
//
//   the guest   joins with the booking's link (callJoinLink): our own
//               join page (JoinMeetingPage, /join/call/<id>), in the
//               calendar invite, the emails, WhatsApp and the booked page.
//               No login: the meeting runs in that page (the Zoom
//               Meeting SDK, as an attendee)
//   the coach   joins from Join call, which opens the meeting as its
//               host (callRoomHref): "Ready to join?" first, with
//               Record this call ticked, as for a webinar session
//
// In the real product the meeting is made through the Zoom connection
// (with cloud recording on, no waiting room, and no recording pop-up for
// the guest). For now the coach's side is the mock room in this app
// (?mock=zoom&booking=<id>, ZoomMeetingPage) and the guest's is the join
// page beside it.
// ------------------------------------------------------------

// The booking's Zoom meeting ID, made from its id so it never changes
// (a reschedule keeps the same meeting): '845 2193 0761'
export function callMeetingId(bookingId) {
  let h = 2166136261;
  for (const ch of `call:${bookingId}`) h = Math.imul(h ^ ch.charCodeAt(0), 16777619) >>> 0;
  const digits = `8${String(h).padStart(10, '0')}`.slice(0, 11);
  return `${digits.slice(0, 3)} ${digits.slice(3, 7)} ${digits.slice(7)}`;
}

// The link the guest joins with: 'https://<our domain>/join/call/bk_…'
export function callJoinLink(bookingId) {
  return `${window.location.origin}/join/call/${encodeURIComponent(bookingId)}`;
}

// Where the coach's Join call goes: the meeting, as its host
export function callRoomHref(bookingId) {
  return `/?mock=zoom&booking=${encodeURIComponent(bookingId)}`;
}

// A link for previews (emails, WhatsApp) before there's a real booking
export const SAMPLE_CALL_LINK = `${window.location.origin}/join/call/sample`;
