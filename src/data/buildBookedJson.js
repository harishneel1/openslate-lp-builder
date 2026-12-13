import { buildProfileJson } from './buildProfileJson';
import { getMockProfile } from './mockProfile';
import { getMyProfile, isMyCall } from './myProfile';
import { getBooking } from './bookingsStore';
import { callJoinLink } from './callMeetings';
import { zoneOptions } from './timeZones';
import { formatTime, zoned } from '../utils/slots';

// ------------------------------------------------------------
// Everything the confirmation page shows. In the real product
// this is the saved booking, loaded by its id; here it's
// rebuilt from the details checkout put in the URL, plus, for the
// creator's own calls, the booking checkout saved (bookingId),
// with the creator's meeting link.
//
// Returns null when the call or the time can't be found.
// ------------------------------------------------------------

export function buildBookedJson({ serviceId, time, timeZone, profileState, bookingId = null }) {
  const mine = isMyCall(serviceId);
  const raw = mine ? getMyProfile() : getMockProfile(profileState);
  const page = buildProfileJson(raw);
  const service = page.services.find((s) => s.id === serviceId && s.kind === 'call');
  const ms = Date.parse(time);
  if (!service || !Number.isFinite(ms)) return null;

  const { durationMins, format } = raw.services.find((s) => s.id === serviceId);
  const end = ms + durationMins * 60_000;

  const z = zoned(ms, timeZone);
  const [y, m, d] = z.date.split('-').map(Number);
  const date = new Date(Date.UTC(y, m - 1, d));
  const part = (opts) => date.toLocaleDateString('en-GB', { timeZone: 'UTC', ...opts });

  const { name, firstName = name.split(' ')[0], initials, photo } = page.creator;

  // A video call's own Zoom meeting: the saved booking's, or, for Meera's
  // demo calls, one made up from the call and its time
  const saved = mine ? getBooking(bookingId) : null;
  const meetingLink =
    format === 'phone' ? null : mine ? (saved ? callJoinLink(saved.id) : null) : callJoinLink(`${serviceId}${ms}`);

  return {
    id: saved?.id ?? `booking-${serviceId}-${ms}`,
    creator: { name, firstName, initials, photo },
    service,
    format, // 'video' | 'phone'
    meetingLink, // null: a phone call (or, for a booking made before links were needed, none saved)
    meetingProvider: meetingLink ? 'Zoom' : null, // every video call is on Zoom
    start: ms,
    end,
    weekday: part({ weekday: 'long' }),
    day: d,
    month: part({ month: 'short' }),
    monthLong: part({ month: 'long' }),
    time: formatTime(ms, timeZone),
    ends: formatTime(end, timeZone),
    zoneLabel: zoneOptions(timeZone).find((o) => o.id === timeZone)?.label ?? timeZone,
  };
}