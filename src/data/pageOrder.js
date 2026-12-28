// ------------------------------------------------------------
// The order of a webinar's landing page. It's fixed, except that the coach
// can move two sections up, to right after the top of the page ("Move to
// top" in edit mode): their reviews and the speaker. Moved back, a section
// returns to its usual place, so the page always reads well.
// Saved as answers.topSections: the ids moved up (none on older webinars).
// Ids are the setup screens' (EditSpot in SimpleDesign.jsx).
//
// topSectionsOf(answers)      the ones moved up, in the order they show
// moveSection(answers, id)    the answers with that one moved up, or back
// sectionOrder(topSections)   every section between the hero and the end
// ------------------------------------------------------------
const MOVABLE = ['testimonials', 'hostDetails']; // both up: reviews, then the speaker
const USUAL = ['painPoints', 'turnaround', 'learnings', 'hostDetails', 'testimonials', 'bonuses', 'faqs'];

export const canMove = (id) => MOVABLE.includes(id);

export function topSectionsOf(answers) {
  const up = Array.isArray(answers?.topSections) ? answers.topSections : [];
  return MOVABLE.filter((id) => up.includes(id));
}

export function moveSection(answers, id) {
  const up = topSectionsOf(answers);
  const next = up.includes(id) ? up.filter((x) => x !== id) : [...up, id];
  return { ...answers, topSections: topSectionsOf({ topSections: next }) };
}

export const sectionOrder = (topSections) => [...topSections, ...USUAL.filter((id) => !topSections.includes(id))];
