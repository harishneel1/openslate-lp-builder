import { landingQuestions } from '../data/webinarQuestions';

// ------------------------------------------------------------
// The setup screens, opened again to change an answer: from the landing
// page's edit mode (PreviewPage.jsx) and the overview (App.jsx).
// ------------------------------------------------------------

// The screens one edit opens: the screen itself, then any that only show
// because of it (Free or paid → Money-back guarantee, when Paid).
export function editGroup(questionId, questions = landingQuestions) {
  const own = questions.find((q) => q.id === questionId);
  if (!own) return [];
  return [own, ...questions.filter((q) => q.showIf?.field === questionId)];
}

// A published session's date and time only move through Reschedule, which
// tells everyone who signed up (data/reschedule.js). So its event details
// come without them.
const DATE_FIELDS = ['date', 'time', 'timeZone'];
export const withoutDate = (questions) =>
  questions.map((q) =>
    q.id === 'eventDetails'
      ? {
          ...q,
          helper: 'To change the date or time, use Reschedule on the webinar’s page, so everyone who signed up is told.',
          fields: q.fields.filter((f) => !DATE_FIELDS.includes(f.id)),
        }
      : q,
  );

// A webinar's headline is its name: no two webinars may share one
// (data/uniqueNames.js). The headline screen says so in red
// (HeadlinePicker) and keeps its button disabled.
// isTaken(answers): true when another webinar has this headline
export const withHeadlineCheck = (questions, isTaken) =>
  questions.map((q) =>
    q.id === 'headline'
      ? {
          ...q,
          nameTaken: isTaken,
          isComplete: (a) =>
            (q.fields ?? []).every((f) => !f.required || String(a[f.id] ?? f.default ?? '').trim() !== '') &&
            !isTaken(a),
          nextHint: (a) =>
            isTaken(a)
              ? 'Pick a headline you haven’t used for another webinar to continue'
              : typeof q.nextHint === 'function'
                ? q.nextHint(a)
                : q.nextHint,
        }
      : q,
  );
