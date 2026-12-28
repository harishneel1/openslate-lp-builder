// ------------------------------------------------------------
// The order of a webinar's landing page. Most of it is fixed: the top comes
// first, and the bonuses, FAQs and final sign-up button end the page. In
// between are three blocks the coach can put in any order (the Reorder
// pop-up, ReorderDialog.jsx, moves the speaker and the reviews):
//   story         the problems, "It's not your fault" and the steps, which
//                 always stay together, in that order
//   hostDetails   the speaker
//   testimonials  the reviews
// Saved as answers.pageOrder: those three ids, top to bottom. None yet: the
// usual order. (answers.topSections is an older way of saving it, still read.)
// Section ids are the setup screens' (EditSpot in SimpleDesign.jsx).
//
// pageOrderOf(answers)           the three blocks, in this page's order
// withPageOrder(answers, order)  the answers with that order
// sectionsInOrder(order)         every section between the top and the final button
// ------------------------------------------------------------
const USUAL = ['story', 'hostDetails', 'testimonials'];
const STORY = ['painPoints', 'turnaround', 'learnings'];
const ENDING = ['bonuses', 'faqs'];

export function pageOrderOf(answers) {
  const saved = answers?.pageOrder;
  if (Array.isArray(saved) && saved.length === USUAL.length && USUAL.every((id) => saved.includes(id))) return saved;

  // Older: only the ones moved up to the top, reviews first
  const older = Array.isArray(answers?.topSections) ? answers.topSections : [];
  const up = ['testimonials', 'hostDetails'].filter((id) => older.includes(id));
  return [...up, ...USUAL.filter((id) => !up.includes(id))];
}

export function withPageOrder(answers, order) {
  const next = { ...answers, pageOrder: order };
  delete next.topSections;
  return next;
}

export const sectionsInOrder = (order) => [...order.flatMap((id) => (id === 'story' ? STORY : [id])), ...ENDING];
