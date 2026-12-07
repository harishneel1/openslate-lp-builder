import { tintClass } from '../utils/tint';
import './RoomPhoto.css';

// ------------------------------------------------------------
// A chat room's picture (Community → Messages): its photo, else its
// initials on a soft tint, picked by its id so it keeps the same one
// (utils/tint.js; the colours are in styles/foundations.css). A rounded
// square, so rooms never look like people (who are round).
//
// room: { id, name, photo }
// size: in px
// ------------------------------------------------------------
// "Wins & Questions" → "WQ": the first two words that start with a letter or number
function roomInitials(name) {
  const words = String(name ?? '').trim().split(/\s+/).filter((w) => /^[\p{L}\p{N}]/u.test(w));
  return words.slice(0, 2).map((w) => w.charAt(0).toUpperCase()).join('');
}

export default function RoomPhoto({ room, size = 44 }) {
  return (
    <span
      className={`cmm-photo ${room.photo ? '' : tintClass(room.id)}`}
      style={{ width: size, height: size, fontSize: Math.round(size * 0.34), borderRadius: Math.round(size * 0.28) }}
      aria-hidden="true"
    >
      {room.photo ? <img src={room.photo} alt="" /> : roomInitials(room.name)}
    </span>
  );
}

