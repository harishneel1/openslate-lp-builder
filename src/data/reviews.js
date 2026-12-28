// ------------------------------------------------------------
// A webinar's reviews (answers.testimonials): each is text, a video or a
// picture (review.format; older ones have none: text).
//   text     name, quote, and optionally before, after, photo, source
//   video    videoMedia    (kept as in heroMedia.js)
//   picture  pictureMedia
// Older videos and pictures can have a name too: it no longer shows anywhere.
//
// formatOf(review)       'text' | 'video' | 'picture'
// reviewStarted(review)  false when there's nothing in it at all
// reviewNeeds(review)    what it still needs, in words, or null when done
// reviewCounts(list) → { done, needs (of the first unfinished one, or null) }
// ------------------------------------------------------------
const has = (v) => String(v ?? '').trim() !== '';

export const formatOf = (review) =>
  review?.format === 'video' || review?.format === 'picture' ? review.format : 'text';

export function reviewStarted(review) {
  const format = formatOf(review);
  if (format !== 'text') return Boolean(review[`${format}Media`]);
  return ['name', 'quote', 'before', 'after', 'photo'].some((id) => has(review?.[id]));
}

export function reviewNeeds(review) {
  const format = formatOf(review);
  if (format !== 'text') return review[`${format}Media`] ? null : `the ${format}`;
  const name = has(review?.name) ? null : 'their name';
  const rest = has(review?.quote) ? null : 'what they said';
  return [name, rest].filter(Boolean).join(' and ') || null;
}

export function reviewCounts(list) {
  const started = (Array.isArray(list) ? list : []).filter(reviewStarted);
  const done = started.filter((r) => !reviewNeeds(r));
  return {
    done: done.length,
    needs: started.map(reviewNeeds).find(Boolean) ?? null,
  };
}
