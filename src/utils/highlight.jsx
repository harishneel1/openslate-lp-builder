// One highlighted phrase in a line of text (the headline's marker).
// The phrase is saved on its own (e.g. answers.headlineHighlight), never
// inside the text, so the headline stays plain everywhere else
// (page title, funnel name, summaries).

// Where the phrase sits in the text: { start, end }, or null when it's
// empty or no longer in the text (they edited those words away)
export function highlightRange(text, phrase) {
  const t = String(text ?? '');
  const p = String(phrase ?? '').trim();
  if (!p) return null;
  const start = t.indexOf(p);
  return start === -1 ? null : { start, end: start + p.length };
}

// The text with the phrase wrapped in <mark className={className}>
export function withHighlight(text, phrase, className) {
  const t = String(text ?? '');
  const r = highlightRange(t, phrase);
  if (!r) return t;
  return (
    <>
      {t.slice(0, r.start)}
      <mark className={className}>{t.slice(r.start, r.end)}</mark>
      {t.slice(r.end)}
    </>
  );
}

// A selection grown to whole words, without spaces or punctuation at
// either end: selecting "ock mon" in "block money," gives "block money".
// Returns { start, end } or null when nothing is left.
export function wordRange(text, start, end) {
  const t = String(text ?? '');
  let s = Math.min(start, end);
  let e = Math.max(start, end);
  if (s === e) return null;
  while (s > 0 && /\S/.test(t[s - 1])) s--;
  while (e < t.length && /\S/.test(t[e])) e++;
  while (s < e && /[\s"“”‘’'(),.!?;:—-]/.test(t[s])) s++;
  while (e > s && /[\s"“”‘’'(),.!?;:—-]/.test(t[e - 1])) e--;
  return e > s ? { start: s, end: e } : null;
}

// ---------- Bold words (several phrases in one line) ----------
// Saved as a list of phrases next to the text (a problem's textBold),
// never inside it. A phrase that's no longer in the text is ignored.

// Where each phrase sits: [{ start, end }], in order, without overlaps
export function boldRanges(text, phrases) {
  const t = String(text ?? '');
  const ranges = [];
  (Array.isArray(phrases) ? phrases : []).forEach((p) => {
    const r = highlightRange(t, p);
    if (r && !ranges.some((o) => r.start < o.end && r.end > o.start)) ranges.push(r);
  });
  return ranges.sort((a, b) => a.start - b.start);
}

// Only the phrases still in the text (after an edit)
export const keepBold = (text, phrases) =>
  boldRanges(text, phrases).map((r) => String(text).slice(r.start, r.end));

// The text with each phrase wrapped in <strong className={className}>
export function withBold(text, phrases, className) {
  const t = String(text ?? '');
  const ranges = boldRanges(t, phrases);
  if (!ranges.length) return t;
  const out = [];
  let at = 0;
  ranges.forEach((r, i) => {
    out.push(t.slice(at, r.start));
    out.push(
      <strong key={i} className={className}>
        {t.slice(r.start, r.end)}
      </strong>
    );
    at = r.end;
  });
  out.push(t.slice(at));
  return <>{out}</>;
}

// Bold on or off for the selected words: selecting bold words takes the
// bold off them; otherwise the words are added (merging with any bold
// words they touch is left out on purpose: phrases stay as selected).
// Returns { phrases, removed }.
export function toggleBold(text, phrases, range) {
  const t = String(text ?? '');
  const ranges = boldRanges(t, phrases);
  const hit = ranges.filter((r) => range.start < r.end && range.end > r.start);
  if (hit.length) {
    return { phrases: ranges.filter((r) => !hit.includes(r)).map((r) => t.slice(r.start, r.end)), removed: true };
  }
  return { phrases: [...ranges.map((r) => t.slice(r.start, r.end)), t.slice(range.start, range.end)], removed: false };
}
