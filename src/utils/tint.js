// ------------------------------------------------------------
// One of a few soft tints for something without a picture (a person, a
// chat room), picked from its id so it always keeps the same one. The
// colours themselves are in styles/foundations.css (.tint--<name>).
// ------------------------------------------------------------
export const TINTS = ['orange', 'blue', 'green', 'violet', 'pink', 'teal'];

export function tintOf(key) {
  let h = 0;
  for (const ch of String(key ?? '')) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  return TINTS[h % TINTS.length];
}

// The classes to put on it: "tint tint--blue"
export const tintClass = (key) => `tint tint--${tintOf(key)}`;
