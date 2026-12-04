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
