// ------------------------------------------------------------
// MOCK AI suggestions. Replace getSuggestions with a real API
// call later; the screen doesn't need to change.
// Rule for the real version: never invent facts, numbers or
// credentials the creator didn't give us.
// ------------------------------------------------------------

// Drops trailing full stops so drafted sentences don't end in ".."
const noStop = (text) => String(text ?? '').trim().replace(/[.\s]+$/, '');

// Lists for the "Suggest for me" screens, keyed by question id.
// (The headline and the line under it have their own mock: getHeadlinePairs, below.)
const MOCKS = {
  // Items: one object per point, using the question's itemFields ids.
  // The first 3 prefill the list, the rest show under "More ideas".
  learnings: [
    { title: 'The 5 most common Vasthu mistakes', description: 'How to spot each one in your own home' },
    { title: 'Why money keeps leaving', description: 'The Vasthu patterns that are often behind it' },
    { title: 'Fixes that need no broken walls', description: 'Simple remedies using placement, colour and objects' },
    { title: 'The money corner of your home', description: 'Where it is, and what should never be kept there' },
    { title: 'Bringing calm back home', description: 'Changes that ease constant tension in the family' },
    { title: 'Checking a home before you move in', description: 'What to look at before you buy or build' },
    { title: 'Your main entrance', description: 'Which way it should face, and how to correct it if it can’t' },
    { title: 'The kitchen and the bedroom', description: 'Where they should sit, and what to do if they don’t' },
    { title: 'Reading your own floor plan', description: 'A simple way to check any home yourself' },
  ],

  // Pain points, written to the visitor ("You…") so they recognise themselves.
  // textBold: the words shown bold on the page (they can change them)
  // The real version drafts these from the "What are they struggling with?" answer.
  painPoints: [
    { text: 'You earn well, but by the 20th of the month the money is already gone.', textBold: ['the money is already gone'] },
    { text: 'There’s tension at home most evenings, and nobody can say why.', textBold: ['tension at home most evenings'] },
    { text: 'You’ve spent on remedies and pujas, and nothing really changed.', textBold: ['nothing really changed'] },
    { text: 'You walk into your own home and it doesn’t feel restful.', textBold: ['it doesn’t feel restful'] },
    { text: 'You’re about to buy or build, and you’re worried you’ll get it wrong.', textBold: ['worried you’ll get it wrong'] },
    { text: 'Every expert says something different, and you don’t know whom to trust.', textBold: ['you don’t know whom to trust'] },
  ],

  // What they get on top of the session (the session itself isn't a bonus)
  bonuses: (a) =>
    [
      a.format !== 'Pre-recorded' && { title: 'Live Q&A: ask your own questions' },
      { title: 'A one-page checklist to check your own home' },
      { title: 'A room-by-room map of the common mistakes' },
      { title: 'The recording, to watch again later' },
      { title: 'A 7-day plan to make your first changes' },
    ].filter(Boolean),

  // Built from their answers, so answers are never made up.
  // Questions we have no answer for yet are left out.
  faqs: (a) =>
    [
      a.audience && {
        question: 'Who is this webinar for?',
        answer: `It's for ${noStop(a.audience)}.`,
      },
      {
        question: 'Will I need to break any walls?',
        answer: 'No. Every fix in this session uses placement, colour and objects, not construction.',
      },
      a.duration && {
        question: 'How long is the session?',
        answer: `About ${a.duration}.`,
      },
      a.format && {
        question: 'Is it live?',
        answer: a.format === 'Live' ? "Yes, it's a live session." : "No, it's a pre-recorded session.",
      },
      a.language && {
        question: 'What language is it in?',
        answer: `It's in ${a.language}.`,
      },
      a.pricing && {
        question: 'Does it cost anything?',
        answer:
          a.pricing === 'Free'
            ? "No, it's free. Just register to save your seat."
            : a.price
              ? `It costs ₹${a.price}.`
              : "Yes, it's a paid session.",
      },
    ].filter(Boolean),
};

const BATCH_SIZE = 3;

// Returns { items, hasMore } after a short fake delay
export function getSuggestions(questionId, answers, batch = 0) {
    // A mock can be a fixed list, or a function that builds the list from their answers
  const source = MOCKS[questionId];
  const all = typeof source === 'function' ? source(answers) : source ?? [];
  const start = batch * BATCH_SIZE;
  const items = all.slice(start, start + BATCH_SIZE);

  return new Promise((resolve, reject) => {
    setTimeout(() => {
      if (!items.length) reject(new Error('No suggestions'));
      else resolve({ items, hasMore: all.length > start + BATCH_SIZE });
    }, 1000);
  });
}

// ------------------------------------------------------------
// "What they'll learn": ideas for ONE step, the next empty one.
// The real version sends the topic, the problems step, and the
// steps already written (in order), and asks for 3 options that
// would come next in the teaching order:
//   prompt in:  { topic, painPoints, steps: [{ title, description }], slot }
//   reply:      { items: [{ title, description }] }   // 3 items
// Step 1 has no steps yet, so it leans on the topic and problems.
// The mock walks LEARN_ORDER (already in teaching order) and skips
// anything they already have.
// ------------------------------------------------------------
const LEARN_ORDER = [
  { title: 'Why money keeps leaving', description: 'The Vasthu patterns that are often behind it' },
  { title: 'The 5 most common Vasthu mistakes', description: 'How to spot each one in your own home' },
  { title: 'Reading your own floor plan', description: 'A simple way to check any home yourself' },
  { title: 'Your main entrance', description: 'Which way it should face, and how to correct it if it can’t' },
  { title: 'The money corner of your home', description: 'Where it is, and what should never be kept there' },
  { title: 'The kitchen and the bedroom', description: 'Where they should sit, and what to do if they don’t' },
  { title: 'Fixes that need no broken walls', description: 'Simple remedies using placement, colour and objects' },
  { title: 'Bringing calm back home', description: 'Changes that ease constant tension in the family' },
  { title: 'Checking a home before you move in', description: 'What to look at before you buy or build' },
];

const sameTitle = (a, b) => String(a ?? '').trim().toLowerCase() === String(b ?? '').trim().toLowerCase();

// steps: the steps they've written so far, in order (titles filled).
// slot:  the step number these ideas are for (1-based).
// Resolves { items } (3 ideas) after a short fake delay.
export function getNextStepIdeas(answers, steps, slot) {
  const fresh = LEARN_ORDER.filter((idea) => !steps.some((s) => sameTitle(s.title, idea.title)));
  const items = fresh.slice(0, 3); // slot is what the real call uses

  return new Promise((resolve, reject) => {
    setTimeout(() => {
      if (!items.length) reject(new Error('No suggestions'));
      else resolve({ items });
    }, 1000);
  });
}

// ------------------------------------------------------------
// Headline + the line under it, written together as pairs.
// Same shape the real AI prompt returns, so swapping in the real
// call later doesn't change the screen:
//   { core_promise, options: [{ angle, pick, headline, subheadline }] }
// angle is one of: 'outcome' | 'pain' | 'method_or_proof'
// pick is true on exactly one option: the one the AI recommends
// headlineHighlight: the words to mark, copied exactly from the headline
// (the promise or the method name). They can change it on the screen.
//
// round: 0 for the first set, 1+ each time they press "Write 3 new ones".
// For the real call, send the headlines they've already seen so the
// AI doesn't repeat them.
// ------------------------------------------------------------
const HEADLINE_SETS = [
  [
    {
      angle: 'outcome',
      pick: true,
      headline: 'Fix the Vasthu mistakes that block money in your home, without breaking a single wall',
      headlineHighlight: 'without breaking a single wall',
      subheadline: 'A webinar for families who want money to stay and calm at home, using simple changes to placement, colour and objects.',
    },
    {
      angle: 'pain',
      headline: 'Money keeps leaving and home feels tense? Your Vasthu may be why',
      headlineHighlight: 'Your Vasthu may be why',
      subheadline: 'Learn to spot the common mistakes in your own home and the simple fixes you can do this weekend.',
    },
    {
      angle: 'method_or_proof',
      headline: 'What 3,000 homes taught me about Vasthu and money',
      headlineHighlight: '3,000 homes',
      subheadline: 'In this webinar, I share the same room-by-room checks I use with every family, built on 15 years of practice.',
    },
  ],
  [
    {
      angle: 'outcome',
      headline: 'Bring money and calm back into your home with simple Vasthu fixes',
      headlineHighlight: 'simple Vasthu fixes',
      subheadline: 'For families who have spent on remedies before, with nothing to break or rebuild. Just changes you can make yourself.',
    },
    {
      angle: 'pain',
      pick: true,
      headline: 'Earning well but money never stays? Check these spots in your home first',
      headlineHighlight: 'Check these spots',
      subheadline: 'A webinar on the Vasthu mistakes most families miss, and how to correct them without construction.',
    },
    {
      angle: 'method_or_proof',
      headline: 'The room-by-room Vasthu check I use in every home I visit',
      headlineHighlight: 'room-by-room Vasthu check',
      subheadline: 'Go through your entrance, kitchen, bedroom and money corner with me, and leave knowing exactly what to change.',
    },
  ],
];

// Resolves after a short fake delay, like a real call would
export function getHeadlinePairs(answers, round = 0) {
  const options = HEADLINE_SETS[round % HEADLINE_SETS.length];
  return new Promise((resolve) => {
    setTimeout(() => {
      resolve({
        core_promise: 'Families learn to fix the Vasthu mistakes that block money and calm, without construction.',
        options,
      });
    }, 1200);
  });
}
// ------------------------------------------------------------
// The turnaround (the strip after their problems), written as pairs
// like the headline: { turnText, turnLast, pick }. The keys are the
// screen's field ids, so the picker fills the right boxes.
// The real version writes these from their struggle and approach
// answers, and never blames the visitor.
// round: 0 for the first set, 1+ for "Write 3 new ones".
// ------------------------------------------------------------
const TURNAROUND_SETS = [
  [
    {
      pick: true,
      turnText: 'It’s not bad luck, and it’s not your fault. Nobody ever showed you how your home affects your money.',
      turnLast: 'That’s what this webinar is for.',
    },
    {
      turnText: 'You’ve tried remedies that cost a lot and changed nothing. The problem was never you. It was the advice.',
      turnLast: 'In this webinar, you’ll finally see what really works.',
    },
    {
      turnText: 'You don’t need to break walls or spend lakhs. You just need to know where to look.',
      turnLast: 'That’s exactly what I’ll show you.',
    },
  ],
  [
    {
      pick: true,
      turnText: 'You’re not doing anything wrong. You were just never taught the simple rules that keep money in a home.',
      turnLast: 'That’s what this webinar is for.',
    },
    {
      turnText: 'Every expert told you something different, so of course you’re confused. It’s not your fault.',
      turnLast: 'Let me make it simple for you.',
    },
    {
      turnText: 'Small mistakes at home add up over the years. Once you can spot them, they’re easy to fix.',
      turnLast: 'In 90 minutes, you’ll know how.',
    },
  ],
];

export function getTurnaroundPairs(answers, round = 0) {
  const options = TURNAROUND_SETS[round % TURNAROUND_SETS.length];
  return new Promise((resolve) => {
    setTimeout(() => resolve({ options }), 1000);
  });
}
