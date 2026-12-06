// ------------------------------------------------------------
// MOCK "Tidy it up" for longer boxes (the host's bio).
// Replace tidyText with a real API call later; the screen doesn't
// need to change.
//
// Rules for the real version (the prompt):
// - Only use what they wrote. Never add facts, numbers, names,
//   qualifications or claims they didn't give us.
// - Keep it in their voice, first person ("I…").
// - Fix grammar, spelling and flow; cut repeats and filler.
// - Keep about the same length, and keep their paragraph breaks.
// - Stay under maxLength characters.
//
// This mock can't really rewrite. It fixes spacing, capitals, "i" → "I"
// and full stops per paragraph, so the screen can be tested.
// ------------------------------------------------------------

const cap = (x) => x.charAt(0).toUpperCase() + x.slice(1);

function tidyParagraph(p) {
  const flat = p.replace(/\s+/g, ' ').replace(/\s+([,.!?])/g, '$1').replace(/\bi\b/g, 'I').trim();
  if (!flat) return '';
  const sentences = (flat.match(/[^.!?]+[.!?]*/g) ?? [flat]).map((s) => cap(s.trim())).filter(Boolean);
  const joined = sentences.join(' ');
  return /[.!?…"”]$/.test(joined) ? joined : `${joined}.`;
}

// Resolves to the tidied text after a short fake delay
export function tidyText(fieldId, raw, { maxLength = Infinity } = {}) {
  const out = String(raw ?? '')
    .split(/\n+/)
    .map(tidyParagraph)
    .filter(Boolean)
    .join('\n')
    .slice(0, maxLength);

  return new Promise((resolve, reject) => {
    setTimeout(() => (out ? resolve(out) : reject(new Error('Nothing to tidy'))), 1200);
  });
}
