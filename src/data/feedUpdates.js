import { todayIn, zoned } from '../utils/slots';
import { coachZone } from './buildBookingsJson';
import { agoLabel } from './bookingUpdates';
import { mentionsOfCoach, waitingPosts } from './feed';

// ------------------------------------------------------------
// The Feed, for the bell (UpdatesBell.jsx): a post waiting for the
// coach's Approve, one line while it waits; and a post or comment where a
// student named the coach with @, for two weeks.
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

const KEEP = 14 * 24 * 60 * 60 * 1000;

export function buildFeedUpdates({ lastSeen = 0, now = Date.now() }) {
  const zone = coachZone();
  const mentions = mentionsOfCoach()
    .filter(({ item }) => now - item.at < KEEP)
    .map(({ item }) => ({
      key: `feed-mention:${item.id}`,
      kind: 'feed-mention',
      at: item.at,
      name: item.by.name,
      first: item.by.name,
      detail: `“${clip(item.text.replace(/\s+/g, ' '))}”`,
      today: zoned(item.at, zone).date === todayIn(zone, now),
      unread: item.at > lastSeen,
      ago: agoLabel(item.at, now, zone),
    }));
  const waiting = waitingPosts().map((p) => ({
    key: `feed-waiting:${p.id}`,
    kind: 'feed-waiting',
    at: p.at,
    name: p.by.name,
    first: p.by.name,
    detail: p.text
      ? `“${clip(p.text.replace(/\s+/g, ' '))}”`
      : p.photos.length === 1
        ? 'A photo'
        : p.photos.length > 1
          ? `${p.photos.length} photos`
          : (p.files ?? [])[0]?.name ?? '',
    today: zoned(p.at, zone).date === todayIn(zone, now),
    unread: p.at > lastSeen,
    ago: agoLabel(p.at, now, zone),
  }));
  return [...waiting, ...mentions];
}
