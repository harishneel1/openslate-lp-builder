import { todayIn, zoned } from '../utils/slots';
import { coachZone } from './buildBookingsJson';
import { agoLabel } from './bookingUpdates';
import { waitingPosts } from './feed';

// ------------------------------------------------------------
// Feed posts waiting for the coach's Approve, for the bell
// (UpdatesBell.jsx): one line each, while it waits.
//
//   (MJ) Meera Joshi wants to post                     12 min ago
//        “My mat corner at home!”
//
// Worked out from the Feed (data/feed.js), so nothing new is saved: the
// line goes once it's approved or declined. A click opens the Feed, where
// it's first, with Decline and Approve.
// ------------------------------------------------------------

// The first words of a post, up to about a line
const clip = (text, max = 80) => (text.length > max ? `${text.slice(0, max).replace(/\s+\S*$/, '')}…` : text);

export function buildFeedUpdates({ lastSeen = 0, now = Date.now() }) {
  const zone = coachZone();
  return waitingPosts().map((p) => ({
    key: `feed-waiting:${p.id}`,
    kind: 'feed-waiting',
    at: p.at,
    name: p.by.name,
    first: p.by.name,
    detail: p.text ? `“${clip(p.text.replace(/\s+/g, ' '))}”` : p.photos.length === 1 ? 'A photo' : `${p.photos.length} photos`,
    today: zoned(p.at, zone).date === todayIn(zone, now),
    unread: p.at > lastSeen,
    ago: agoLabel(p.at, now, zone),
  }));
}
