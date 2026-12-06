// ------------------------------------------------------------
// "Your numbers" on the host step: the ideas they can pick from,
// and how each kind of number is written on the page.
//
// A saved number keeps the page's shape ({ value, label }) so the
// preview and page JSON don't change, plus what's needed to edit it:
//   { id, value: '4,500+', label: 'students',
//     raw: '4500', kind: 'count', idea: 'students' }
// kind: 'count'   → "4,500+", big ones as K / M
//       'rating'  → "4.9★"   (0 to 5)
//       'percent' → "92%"    (0 to 100)
//       'plain'   → "3"      (exact counts: books, certifications)
//       'custom'  → "Something else": numbers get commas, anything else
//                   ("12+", "Top 10") is kept exactly as typed
// A row with no kind yet hasn't had "What it counts" picked.
// ------------------------------------------------------------

// group: where it shows under "See more ideas". popular: one of the 5 shown first.
// chip: the button text. label: the word(s) after the number on the page.
// example: the hint in the empty number box.
export const STAT_IDEAS = [
  // Experience
  { id: 'years', group: 'Experience', chip: 'Years teaching', label: 'years teaching', kind: 'count', example: '12', popular: true },
  { id: 'hours', group: 'Experience', chip: 'Hours taught', label: 'hours taught', kind: 'count', example: '10,000' },
  { id: 'batches', group: 'Experience', chip: 'Batches run', label: 'batches run', kind: 'count', example: '500' },
  // Reach
  { id: 'students', group: 'Reach', chip: 'Students', label: 'students', kind: 'count', example: '4,500', popular: true },
  { id: 'countries', group: 'Reach', chip: 'Countries', label: 'countries', kind: 'count', example: '50', popular: true },
  { id: 'views', group: 'Reach', chip: 'YouTube views', label: 'YouTube views', kind: 'count', example: '1,000,000' },
  { id: 'followers', group: 'Reach', chip: 'Followers', label: 'followers', kind: 'count', example: '200,000' },
  { id: 'readers', group: 'Reach', chip: 'Newsletter readers', label: 'newsletter readers', kind: 'count', example: '25,000' },
  // Results
  { id: 'resultsPct', group: 'Results', chip: '% who see results', label: 'see results in 30 days', kind: 'percent', example: '92' },
  { id: 'stories', group: 'Results', chip: 'Success stories', label: 'success stories', kind: 'count', example: '3,000', popular: true },
  { id: 'rating', group: 'Results', chip: 'Average rating', label: 'average rating', kind: 'rating', example: '4.9', popular: true },
  { id: 'fiveStar', group: 'Results', chip: '5-star reviews', label: '5-star reviews', kind: 'count', example: '1,200' },
  // Work done
  { id: 'sessions', group: 'Work done', chip: '1:1 sessions', label: '1:1 sessions', kind: 'count', example: '800' },
  { id: 'workshops', group: 'Work done', chip: 'Workshops', label: 'workshops', kind: 'count', example: '150' },
  { id: 'corporate', group: 'Work done', chip: 'Corporate clients', label: 'corporate clients', kind: 'count', example: '60' },
  { id: 'teachers', group: 'Work done', chip: 'Teachers trained', label: 'teachers trained', kind: 'count', example: '300' },
  // Credentials
  { id: 'books', group: 'Credentials', chip: 'Books published', label: 'books published', kind: 'plain', example: '3' },
  { id: 'media', group: 'Credentials', chip: 'Media features', label: 'media features', kind: 'count', example: '20' },
  { id: 'certs', group: 'Credentials', chip: 'Certifications', label: 'certifications', kind: 'plain', example: '5' },
];

export const STAT_GROUPS = ['Experience', 'Reach', 'Results', 'Work done', 'Credentials'];

// What each kind adds after the number, shown inside the number box
export const SUFFIX = { count: '+', rating: '★', percent: '%' };

const text = (v) => String(v ?? '').trim();

// "4,500" / "4500" / "1.2M" / "200k" → a number, or null if it isn't one
export function parseNumber(raw) {
  // "92%" or "4.9★" typed into their own row isn't parsed, so it's kept as typed
  const t = text(raw).replace(/[,\s]/g, '');
  const m = /^(\d+(?:\.\d+)?)([kKmM]?)$/.exec(t);
  if (!m) return null;
  const n = Number(m[1]);
  const unit = m[2].toLowerCase();
  return unit === 'k' ? n * 1_000 : unit === 'm' ? n * 1_000_000 : n;
}

// 1.20 → "1.2", 4 → "4"
const trimDecimals = (n, places) => String(Number(n.toFixed(places)));

// Counts: 4500 → "4,500", 200000 → "200K", 1000000 → "1M", 1250000 → "1.3M"
// Under 100,000 stays written out ("25,000"); 100,000 and up uses K or M.
function shortCount(n) {
  if (n >= 1_000_000) return `${trimDecimals(n / 1_000_000, 1)}M`;
  if (n >= 100_000) return `${trimDecimals(n / 1_000, 0)}K`;
  return Math.round(n).toLocaleString('en-US');
}

// The number as it should sit in the box once they leave it.
// Anything that isn't a number is left as they typed it.
export function tidyRaw(raw, kind) {
  const n = parseNumber(raw);
  if (n === null) return text(raw);
  if (kind === 'rating') return trimDecimals(Math.min(n, 5), 1);
  if (kind === 'percent') return trimDecimals(Math.min(n, 100), 0);
  return shortCount(n);
}

// What the page shows: number + its suffix. Empty box → ''.
export function formatStat({ raw, kind }) {
  const t = text(raw);
  if (!t) return '';
  const n = parseNumber(t);
  if (n === null) return t; // their own words ("Top 10"), kept as typed
  return `${tidyRaw(t, kind)}${SUFFIX[kind] ?? ''}`;
}

// What they typed, minus an ending the app already adds, so it's never
// doubled: "4500+" → "4500" on a count, "4.9/5" or "4.9 stars" → "4.9" on
// a rating, "92%" → "92" on a percentage. Their own rows keep everything.
export function withoutEnding(typed, kind) {
  const t = String(typed ?? '');
  if (kind === 'count') return t.replace(/\s*\++\s*$/, '');
  if (kind === 'rating') return t.replace(/\s*(★|\*|\/\s*5|out of 5|stars?)\s*$/i, '');
  if (kind === 'percent') return t.replace(/\s*%+\s*$/, '');
  return t;
}

// What the "+" / "★" / "%" says on hover
export const SUFFIX_TIP = {
  count: 'Added for you. It means “more than”.',
  rating: 'Added for you. Ratings show out of 5 stars.',
  percent: 'Added for you.',
};

// A short warning for a number that can't be right, else null
export function statProblem({ raw, kind }) {
  const n = parseNumber(raw);
  if (n === null) return null;
  if (kind === 'rating' && n > 5) return 'Ratings go up to 5.';
  if (kind === 'percent' && n > 100) return 'A percentage goes up to 100.';
  return null;
}

// Older saves are { value: '4,500+', label: 'students' } only.
// Those open as "Something else" rows, with the number kept as it was.
export function toRow(saved, index = 0) {
  if (saved && 'raw' in saved) return { ...saved, id: saved.id ?? `n-${index}` };
  const value = text(saved?.value);
  const label = text(saved?.label);
  if (!value && !label) return { id: `n-${index}`, raw: '', label: '' }; // an empty old row: nothing picked yet
  return { id: `n-${index}`, raw: value, label, kind: 'custom', value };
}
