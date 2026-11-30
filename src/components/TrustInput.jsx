import { TrackRecordField } from '../screens/CourseLandingExtras';
import TestimonialsList from './TestimonialsList';
import '../screens/CoursePage.css'; // the editors' frames and boxes (lnd__part, lrn__box)
import './TrustInput.css';

// ------------------------------------------------------------
// The coach's track record and testimonials, on their profile, with the
// same editors as a course's landing page (CourseLandingExtras.jsx,
// CourseTestimonials.jsx) in a coach's words, kept short:
//
//   Setup screen 3, "Show people you're trusted": TrackRecordInput
//     Clients you've helped [ 125 ]   Rating [ 4.7 ] / 5   Reviews [ 12 ]
//     4.7 ★★★★★ · 12 reviews · 125 clients
//     [● Show these on my storefront]  Recommended
//
//   Setup screen 4, "What do past clients say?": TestimonialsInput
//     a short list, one row per testimonial (photo, name, first line),
//     each opened in a side panel to edit: TestimonialsList.jsx
//     + Add testimonial
//     Focusing a field tells setup which one (question.onFocusField), so
//     the example page beside it highlights that part of a testimonial.
//
//   Edit profile: TrackRecordInput and TestimonialsInput, each in its own
//   panel, saved with Edit profile's Save.
//
// No headings of their own: the screen's title (or the panel's) names them.
// In setup, each change saves straight away. No "Saved" line: the screen's
// own button (Save and continue / Save and finish) says it.
//
// Both are optional. The track record shows nothing until it's switched on.
// On the storefront: the numbers under the bio (buildProfileJson.js, until
// real ratings take over) and the testimonials in "What clients say".
//
// Saves (as answers):
//   trackRecord   { students, rating, reviews, source, on }
//   testimonials  [{ id, name, from, text, photo, source, linkedin }]
// answers, onChange(value, id): as any setup question
// ------------------------------------------------------------

const TRACK_COPY = {
  title: null,
  why: null,
  countLabel: 'Clients you’ve helped',
  unit: 'clients',
  switchLabel: 'Show these on my storefront',
  showSource: false,
  showReviews: true, // Reviews [ 12 ], beside clients and rating
};

const TESTIMONIAL_COPY = {
  title: null,
  help: null,
  textPlaceholder: 'One call with her and I finally knew what to say in my salary negotiation.',
};

// The editors save a change as { trackRecord } or { testimonials }
const saver = (onChange) => (change) => {
  Object.entries(change).forEach(([id, value]) => onChange(value, id));
  return true;
};

// No "Saved" line: the screen's "Save and continue" (or Edit profile's Save) covers it
export function TrackRecordInput({ answers, onChange }) {
  const save = saver(onChange);
  return (
    <div>
      <TrackRecordField course={answers} onSave={save} copy={TRACK_COPY} />
    </div>
  );
}

// onFocusField(field): 'photo' | 'name' | 'from' | 'text' | 'linkedin', or
// null when focus leaves the testimonials (from question.onFocusField)
export function TestimonialsInput({ question, answers, onChange }) {
  const onFocusField = question?.onFocusField;
  const save = saver(onChange);
  return (
    <div
      onFocus={(e) => onFocusField?.(e.target.closest?.('[data-field]')?.dataset.field ?? null)}
      onBlur={(e) => !e.currentTarget.contains(e.relatedTarget) && onFocusField?.(null)}
    >
      {/* No "Saved" line here: Add / Done in the side panel already shows it's kept */}
      <TestimonialsList answers={answers} onSave={save} textPlaceholder={TESTIMONIAL_COPY.textPlaceholder} />
    </div>
  );
}
