import { useState, useSyncExternalStore } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { initials } from '../utils/initials';
import { roleOf } from '../utils/roomPeople';
import { AvStatus } from './CallPeople';
import './VideoStage.css';

// ------------------------------------------------------------
// Everyone in a 1:1 call or a group class, for the coach's room
// (ZoomMeetingPage) and the guests' (JoinMeetingPage).
//
//   People     Across and down
//   1          one, large
//   2          2 × 1 (phones: one above the other)
//   3 to 4     2 × 2
//   5 to 6     3 × 2 (phones: 2 × 3, the most on a page)
//   7 to 9     3 × 3
//   10 to 12   4 × 3
//   more       12 to a page, ‹ 1 / 3 ›
//
// First the coach, then you, then whoever is sharing, then cameras that
// are on, then everyone else as they joined.
//
// While someone shares, their screen takes the room, with up to 4 tiles
// beside it (3 below it on phones). The last says how many more there
// are, and opens Participants.
//
// people: [{ id, name, host, me, muted, videoOn, sharing, camera }]
//         camera: your own live camera, when it's on
// screen: what's shared (SharedScreen or TheirScreen), or null
// onMore(): open Participants
// ------------------------------------------------------------

const PHONE = '(max-width: 720px)';
const onPhoneChange = (fn) => {
  const mq = window.matchMedia(PHONE);
  mq.addEventListener('change', fn);
  return () => mq.removeEventListener('change', fn);
};
const usePhone = () => useSyncExternalStore(onPhoneChange, () => window.matchMedia(PHONE).matches);

const rank = (p) => (p.host ? 0 : p.me ? 1 : p.sharing ? 2 : p.videoOn ? 3 : 4);

function columnsFor(count, phone) {
  if (count === 1 || (phone && count === 2)) return 1;
  if (phone || count <= 4) return 2;
  return count <= 9 ? 3 : 4;
}

export default function VideoStage({ people, screen = null, onMore }) {
  const phone = usePhone();
  const [asked, setPage] = useState(0);

  const order = [...people].sort((a, b) => rank(a) - rank(b)); // keeps joining order within a rank
  const perPage = phone ? 6 : 12;
  const pages = Math.ceil(order.length / perPage);
  const page = Math.min(asked, pages - 1); // people left: the last page there is

  const beside = phone ? 3 : 4;
  const shown = screen
    ? order.slice(0, order.length > beside ? beside - 1 : beside)
    : order.slice(page * perPage, (page + 1) * perPage);
  const more = screen ? order.length - shown.length : 0;

  // Every page's tiles are the same size, the last one's too
  const cols = columnsFor(Math.min(order.length, perPage), phone);
  const rows = Math.ceil(Math.min(order.length, perPage) / cols);

  return (
    <section className={screen ? 'vs vs--share' : 'vs'} aria-label="Video">
      {screen}
      <div className="vs__area">
        <div className="vs__tiles" style={{ '--cols': cols, '--rows': rows }}>
          {order.map((p) => {
            const here = shown.includes(p);
            // Your own camera stays on while you look at another page
            if (!here && !p.camera) return null;
            return (
              <div key={p.id} className={p.camera ? 'zm__tile zm__tile--video vs__tile' : 'zm__tile vs__tile'} hidden={!here}>
                {p.camera ?? (
                  <span className={p.host ? 'zm__avatar' : 'zm__avatar zm__avatar--guest'} aria-hidden="true">
                    {initials(p.name)}
                  </span>
                )}
                <span className="zm__nameplate">
                  <AvStatus muted={p.muted} />
                  <span className="vs__name">
                    {p.name} {roleOf(p)}
                  </span>
                </span>
              </div>
            );
          })}
          {more > 0 && (
            <button type="button" className="zm__tile vs__tile vs__more" onClick={onMore} aria-label={`${more} more. Open Participants`}>
              +{more} more
            </button>
          )}
        </div>
      </div>
      {!screen && pages > 1 && (
        <nav className="vs__pages" aria-label="Pages of people">
          <button type="button" className="vs__page" onClick={() => setPage(page - 1)} disabled={page === 0} aria-label="Previous page">
            <ChevronLeft size={20} aria-hidden="true" />
          </button>
          <span aria-live="polite">
            {page + 1} / {pages}
          </span>
          <button
            type="button"
            className="vs__page"
            onClick={() => setPage(page + 1)}
            disabled={page === pages - 1}
            aria-label="Next page"
          >
            <ChevronRight size={20} aria-hidden="true" />
          </button>
        </nav>
      )}
    </section>
  );
}
