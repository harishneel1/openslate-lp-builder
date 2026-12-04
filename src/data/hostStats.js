// ------------------------------------------------------------
// The host's qualifications and numbers, read from the answers.
// New saves keep them as lists (hostQualifications: ['M.Sc in Yoga …'],
// hostNumbers: [{ value: '4,500+', label: 'students' }]); older ones
// kept one big box each, one per line (hostCredentials, hostStats).
// ------------------------------------------------------------

const text = (v) => String(v ?? '').trim();

// "4,500+ students\n7+ years" → [{ value: '4,500+', label: 'students' }, …]
export function splitStats(raw) {
  return text(raw)
    .split(/\n+/)
    .map(text)
    .filter(Boolean)
    .slice(0, 3)
    .map((line) => {
      const [value, ...rest] = line.split(/\s+/);
      return { value, label: rest.join(' ') };
    });
}

// Up to 4 lines
export function qualificationsOf(a) {
  const list = Array.isArray(a.hostQualifications)
    ? a.hostQualifications
    : text(a.hostCredentials).split(/\n+/);
  return list.map(text).filter(Boolean).slice(0, 4);
}

// Up to 3 { value, label }, only ones with a number
export function numbersOf(a) {
  const list = Array.isArray(a.hostNumbers) ? a.hostNumbers : splitStats(a.hostStats);
  return list
    .map((n) => ({ value: text(n?.value), label: text(n?.label) }))
    .filter((n) => n.value)
    .slice(0, 3);
}
