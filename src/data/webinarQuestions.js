import { getTurnaroundPairs } from './mockSuggestions';
import { splitStats } from './hostStats';
import { urgencyOf, seatLimitOf, DEFAULT_SEAT_LIMIT, MIN_SEAT_LIMIT } from './urgency';
// ------------------------------------------------------------
// Sections of an opinionated webinar landing page, in order.
// themeSection: which section `type` in the theme JSON this renders
// auto: true means the user answers nothing; we build it for them
// ------------------------------------------------------------
export const landingSections = [
  { id: 'hero', name: 'Headline', themeSection: 'hero' },
  { id: 'event', name: 'Event details', themeSection: 'hero' },
  { id: 'cta', name: 'Sign-up button', themeSection: 'hero' },
  // The flow below follows Sudharsan's yoga page, now the default for every niche:
  // pain → turnaround → method → teacher → reviews → bonuses → FAQ → final button
  { id: 'pain', name: 'Does this sound familiar?', themeSection: 'pain' },
  { id: 'turn', name: 'The turnaround', themeSection: 'turn' },
  { id: 'learn', name: "What you'll learn", themeSection: 'pillars' },
  { id: 'host', name: 'About you, the host', themeSection: 'instructor' },
  { id: 'proof', name: 'Reviews', themeSection: 'testimonials' },
  { id: 'bonuses', name: 'What they get', themeSection: 'bonuses' },
  { id: 'faq', name: 'Common questions', themeSection: 'faq' },
  // Not a section of its own: the seats in the top bar and the sign-up pop-ups
  { id: 'urgency', name: 'Create urgency', themeSection: 'urgency' },
  { id: 'finalCta', name: 'Final sign-up button', themeSection: 'finalCta', auto: true },
];


// Button text until the creator writes their own (saved as ctaLabel)
export const defaultCtaLabel = (pricing) =>
  pricing === 'Paid' ? 'Reserve my seat' : 'Register for free';

// ------------------------------------------------------------
// Questions. Each answer is stored flat under its `id`.
// section:  'about' (context) or a landingSections id
// reviewLabel: its short name on review screens (the checkpoint)
// target:   where it ends up in the theme JSON (for buildPageJson)
// suggest:  show the "Suggest for me" button (3 AI options)
// prefill:  value we already know from the creator's account
// showIf:   only ask when another answer matches
// ------------------------------------------------------------

// Two weeks from today, as YYYY-MM-DD in their own time zone.
// Prefilled so they can move on without deciding a date yet.
function twoWeeksFromToday() {
  const d = new Date();
  d.setDate(d.getDate() + 14);
  const pad = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

// What "About the speaker" still needs, in words for the Next hint:
// ['your name', 'your bio', '2 numbers'] (or '1 more number').
// A number counts once it has both the number and what it counts.
const NUMBERS_NEEDED = 2;
function hostMissing(a) {
  const filled = (v) => String(v ?? '').trim() !== '';
  const numbers = (Array.isArray(a.hostNumbers) ? a.hostNumbers : []).filter((n) => filled(n?.value) && filled(n?.label)).length;
  const short = NUMBERS_NEEDED - numbers;
  return [
    !filled(a.hostName) && 'your name',
    !filled(a.hostBio) && 'your bio',
    short > 0 && (numbers === 0 ? '2 numbers' : 'your second number'),
  ].filter(Boolean);
}

// How many items have their main field filled
const filledCount = (list, key) =>
  (Array.isArray(list) ? list : []).filter((item) => String(item?.[key] ?? '').trim() !== '').length;

// The hover on a locked Next for "at least `min`, in pairs" lists:
// counts what's missing. 3 of 4 → "Add 1 more problem to continue (4 needed)",
// 5 → "Add 1 more problem to continue (6 needed)", 0 → "Add 4 problems…"
// An odd count past the minimum names both ways out:
// 5 → "Add 1 more or remove 1. Problems show in pairs (4 or 6)."
const pairsHint = (n, min, noun, pairs) => {
  if (n >= min && n % 2 === 1) return oddNote(noun, pairs);
  const diff = min - n;
  return `Add ${diff}${n > 0 ? ' more' : ''} ${noun}${diff === 1 ? '' : 's'} to continue (${min} needed)`;
};
const oddNote = (noun, pairs) =>
  `Add 1 more or remove 1. ${noun[0].toUpperCase()}${noun.slice(1)}s show in pairs${pairs ? ` (${pairs})` : ''}.`;

// Reviews: how many have anything typed (started) and how many have
// both a name and what they said (done)
const reviewCounts = (list) => {
  const items = Array.isArray(list) ? list : [];
  const has = (v) => String(v ?? '').trim() !== '';
  const started = items.filter((t) => has(t?.name) || has(t?.quote) || has(t?.before) || has(t?.after) || has(t?.photo));
  return { started: started.length, done: started.filter((t) => has(t.name) && has(t.quote)).length };
};

export const webinarQuestions = [
  // ---------- About you (context for AI + theme picks) ----------
  {
    id: 'category',
    reviewLabel: 'Topic',
    section: 'about',
    type: 'choice',
    question: 'What is your webinar about?',
    options: [
      'Life Coaching & Personal Growth',
      'Mental Health & Emotional Healing',
      'Leadership & Corporate Training',
      'Career & Communication Skills',
      'Business & Entrepreneurship',
      'Marketing, Sales & Personal Branding',
      'Tech & AI',
      'Finance & Wealth',
      'Health, Nutrition & Holistic Medicine',
      'Yoga, Fitness & Meditation',
      'Spirituality, Astrology & Energy Healing',
      'Parenting & Relationships',
      'Education, Languages & Study Abroad',
      'Arts & Creative Skills',
      'Other',
    ],    
    required: true,
  },
   
  // Ramble question: they write freely, we summarise, they approve.
  // The approved summary saves under its id (audience);
  // everything they wrote saves under audienceRaw.
  {
    id: 'audience',
    reviewLabel: "Who it's for",
    section: 'about',
    type: 'ramble',
    question: 'Who is your webinar for?',
    intro: "Describe them like you're telling a friend. Who are they, what's their life like, why would they show up? Write as much as you like, and we'll tidy it up.",    placeholder: "e.g. Mostly families in their 30s and 40s who are building or buying their first home. Many have already spent a lot on the house and are worried something's off…",
    nextHint: 'Press Done, then approve your answer',
    required: true,
  },

  // TEMPORARY: the other two blanks stay as a sentence until
  // we turn them into ramble questions in the next steps.
    {
    id: 'problem',
    reviewLabel: 'Their struggle',
    section: 'about',
    type: 'ramble',
    question: 'What are they struggling with?',
    intro: "What's going wrong for them right now? What have they already tried, and what keeps them up at night? Write as much as you like, and we'll tidy it up.",
    placeholder: "e.g. Money comes in but never seems to stay. There's constant tension at home and they can't work out why. Some have already spent on remedies that didn't help…",
    required: true,
  },

  // TEMPORARY: the last blank stays as a sentence until it
  // becomes a ramble question in the next step.
   {
    id: 'result',
    reviewLabel: 'What changes for them',
    section: 'about',
    type: 'ramble',
    question: 'What will change in their life after the webinar?',
    intro: "Once the webinar ends, how will their life look different? What will they be able to do, have, or stop worrying about? Write as much as you like, and we'll tidy it up.",
    placeholder: "e.g. They'll stop worrying that their home is working against them. Money will feel steadier, there'll be less tension at home, and they'll know exactly what to fix without spending on expensive remedies…",
    required: true,
  },

    {
    id: 'teach',
    reviewLabel: "What you'll teach",
    section: 'about',
    type: 'ramble',
    question: 'What will you teach?',
    intro: "Walk us through what you'll cover in the session. The main ideas, the steps, the examples you'll share, anything you'd normally explain. Write as much as you like, and we'll tidy it up.",
    placeholder: "e.g. I'll start with why Vasthu matters for money. Then I'll go room by room: the entrance, the kitchen, the bedroom and the money corner. For each one I'll show the common mistake and a fix that doesn't need any construction…",
    required: true,
  },

    {
    id: 'approach',
    reviewLabel: 'What makes you different',
    section: 'about',
    type: 'ramble',
    question: 'What makes your approach different?',
    intro: "What have people usually tried that didn't work for them? What do you do differently, and why does it work? Write as much as you like, and we'll tidy it up.",
    placeholder: "e.g. Most Vasthu advice tells people to break walls or move rooms around. That's expensive, and most families never do it. I only use simple fixes like moving furniture, changing colours or placing the right objects, so anyone can do them in a weekend…",
    required: true,
  },

  {
    id: 'trust',
    reviewLabel: 'Why trust you',
    section: 'about',
    type: 'ramble',
    question: 'Why should people trust you on this?',
    intro: "Share anything that shows your approach works: years of experience, number of clients, results people got, a story about one client, or any training you've done. No big numbers yet? That's fine. Share what you have. Write as much as you like, and we'll tidy it up.",
    placeholder: "e.g. I've practised Vasthu for 15 years and visited over 3,000 homes. One family in Chennai had money troubles for years. After we moved their tijori and fixed their entrance, they paid off their loan within a year…",
    required: true,
  },

  // ---------- 1. Headline ----------
     // ---------- 1. Headline (headline + the line under it, one screen) ----------
  // Each line still saves under its own id (headline, subheadline),
  // so the page, preview and funnel name work as before.
  {
    id: 'headline',
    reviewLabel: 'Headline',
    section: 'hero',
    type: 'headlinePair',
    question: "Let's write your headline",
    helper: 'Pick an AI suggestion from below or type your own',
    nextHint: 'Add a headline and the line under it to continue',
    fields: [
      {
        id: 'headline',
        target: 'hero.title',
        label: 'Headline',
        placeholder: 'Pick one below, or write your own',
        maxLength: 120,
        required: true,
        // They can mark one phrase (saved as headlineHighlight); the page
        // shows it with a marker, like "4-Step Ayurvedic Method"
        highlight: true,
      },
      {
        id: 'subheadline',
        target: 'hero.subtitle',
        label: 'Subheadline',
        placeholder: 'A line that backs up your headline',
        maxLength: 200,
        required: true,
      },
    ],
    required: true,
  },

  // ---------- Picture (optional) ----------
  // Without one the page keeps its centred hero (data/heroMedia.js)
  {
    id: 'heroMedia',
    reviewLabel: 'Picture',
    section: 'hero',
    target: 'hero.media',
    type: 'heroMedia',
    question: 'Add a picture',
    helper: 'Optional. It shows at the top of your page, next to your event details.',
  },

  // ---------- 2. Event details ----------
    // ---------- 2. Event details (one screen) ----------
  // Each field is saved flat under its own id, like sentence parts.
  {
    id: 'eventDetails',
    reviewLabel: 'Event details',
    section: 'event',
    type: 'group',
    question: 'Now, your event details',
    helper: 'These show at the top of your page, next to the sign-up button.',
    fields: [
                  {
        id: 'date',
        card: 'When',
        target: 'event.start',
        type: 'date',
        label: 'Date',
        half: true,
        default: twoWeeksFromToday(),
        helper: 'Not sure yet? Pick any date. You can change it later.',
        required: true,
      },
      {
        id: 'time',
        card: 'When',
        target: 'event.start',
        type: 'time',
        label: 'Start time',
        half: true,
        default: '19:00', // 7:00 pm
        required: true,
      },
      {
        id: 'timeZone',
                card: 'When',
        target: 'event.timeZone',
        type: 'choice',
        label: 'Time zone',
        options: ['IST', 'GST (Dubai)', 'GMT (London)', 'EST (New York)'],
        default: 'IST',
        required: true,
      },
      {
        id: 'duration',
                card: 'Format',
        target: 'hero.details',
        type: 'choice',
        label: 'How long',
        options: ['30 min', '60 min', '90 min', '2 hours'],
        required: true,
      },
      {
        id: 'language',
        card: 'Format',
        target: 'hero.details',
        type: 'choice',
        label: 'Language',
        options: ['English', 'Hindi', 'Tamil', 'Telugu', 'Kannada', 'Malayalam'],
        required: true,
      },
      {
        id: 'format',
        card: 'Format',
        target: 'hero.details',
        type: 'choice',
        label: 'Session',
        options: ['Live', 'Pre-recorded'],
        default: 'Live',
        required: true,
      },
    ],
    required: true,
  },

  // ---------- 3. Price & sign-up button ----------
  // Free or paid, the price (only for Paid) and the button text, on one
  // screen. The price boxes appear under Paid; a discount only if ticked
  // (PriceWithDiscount in CallDetailsInput.jsx, as in Contracts and the
  // 1:1 call). Saved as before:
  //   no discount   price = the price, oldPrice = ''
  //   discount      oldPrice = the price (shown crossed out),
  //                 price = the discounted price (what they pay)
  // `fields` describes what's saved, for buildPageJson and the review rows.
  {
    id: 'pricing',
    reviewLabel: 'Free or paid',
    section: 'cta',
    type: 'choice',
    question: 'Is it free or paid?',
    options: ['Free', 'Paid'],
    buttonText: true,
    // The price boxes, shown when they pick Paid
    priceWhen: 'Paid',
    priceIds: { price: 'price', compare: 'oldPrice' },
    priceLabel: 'Price',
    // Free: done. Paid: a price, and a discount (if ticked) lower than it
    isComplete: (answers) => {
      if (answers.pricing === 'Free') return true;
      if (answers.pricing !== 'Paid') return false;
      const pay = Number(answers.price) || 0;
      const regular = Number(answers.oldPrice) || 0;
      return pay > 0 && (regular === 0 || pay < regular);
    },
    nextHint: (answers) =>
      !answers.pricing
        ? 'Pick free or paid to continue'
        : String(answers.oldPrice ?? '').trim() !== ''
          ? 'Add a discounted price lower than your price, or untick it'
          : 'Add your price to continue',
    fields: [
      {
        id: 'price',
        target: 'pricing.price',
        type: 'number',
        label: 'What people pay',
        example: '499',
      },
      {
        id: 'oldPrice',
        target: 'pricing.oldPrice',
        type: 'number',
        label: 'Price before the discount (shown crossed out)',
      },
    ],
    required: true,
  },

  // Shown under the sign-up buttons as "100% money-back guarantee".
  // Only when they say yes: it's a promise they have to keep.
  {
    id: 'guarantee',
    reviewLabel: 'Money-back guarantee',
    section: 'cta',
    type: 'choice',
    question: 'Do you offer a money-back guarantee?',
    helper: 'Almost no one asks for their money back, but the promise helps more people say yes. It shows under your sign-up buttons.',
    options: ['Yes', 'No'],
    recommended: 'Yes', // gets a "Recommended" tag on its button
    default: 'Yes',
    showIf: { field: 'pricing', equals: 'Paid' },
    required: true,
  },

  // ---------- 4. Does this sound familiar? ----------
  {
    id: 'painPoints',
    reviewLabel: 'Their problems',
    section: 'pain',
    target: 'pain.items',
    type: 'items',
    question: 'What problems do your customers face?',
    helper: 'Write 4 or 6 problems. Start each one with "You", like "You wake up tired every day." Stuck? Tap an idea below.',
    mainField: 'text',
    itemLabel: 'Problem', // cards read "Problem 1", "Problem 2"
    // One box per problem ("01 · their words · ×"), and they can make
    // words bold (saved per problem as textBold: ['waking at 3 am', …])
    compact: true,
    itemFields: [
      { id: 'text', label: 'The problem', example: 'You wake up tired every day.', maxLength: 140, bold: true },
    ],
    // 4 or 6, so they line up in pairs on the page. Opens with 4 empty
    // cards; tapping an idea fills the next empty one.
    startItems: 4,
    minItems: 4,
    maxItems: 6,
    suggest: true,
    suggestLabel: 'problems', // "Writing problems from your answers…"
    required: true,
    isComplete: (a) => {
      const n = filledCount(a.painPoints, 'text');
      return n >= 4 && n % 2 === 0;
    },
    nextHint: (a) => pairsHint(filledCount(a.painPoints, 'text'), 4, 'problem', '4 or 6'),
    listNote: (list) => {
      const n = filledCount(list, 'text');
      return n > 4 && n % 2 === 1 ? oddNote('problem', '4 or 6') : null;
    },
  },

  // ---------- 5. The turnaround (the dark strip after the problems) ----------
  // Works like the headline screen: two boxes, and 3 written versions to pick
  // from, built from their struggle and approach answers (getTurnaroundPairs).
  // Older webinars saved three lines (turnLine1-3); prefill carries them over.
  {
    id: 'turnaround',
    reviewLabel: 'It’s not their fault',
    section: 'turn',
    type: 'headlinePair',
    question: 'Bridge their problems to your offer',
    helper: 'This shows right after their problems. It tells them there’s a way out, so they keep reading about your offer.',
    nextHint: 'Fill in both boxes to continue',
    getPairs: getTurnaroundPairs,
    loadingLabel: 'Writing these from your answers…',
    prefill: (a) => ({
      turnText: [a.turnLine1, a.turnLine2].map((v) => String(v ?? '').trim()).filter(Boolean).join(' '),
      turnLast: String(a.turnLine3 ?? '').trim() || 'That’s what this webinar is for.',
    }),
    fields: [
      {
        id: 'turnText',
        target: 'turn.lines',
        label: 'What you tell them',
        placeholder: 'e.g. It’s not bad luck, and it’s not your fault. Nobody showed you how this really works.',
        maxLength: 180,
        required: true,
      },
      {
        id: 'turnLast',
        target: 'turn.lines',
        label: 'Your last line',
        placeholder: 'That’s what this webinar is for.',
        maxLength: 90,
        required: true,
      },
    ],
    required: true,
  },

  // ---------- 6. What you'll learn ----------
  {
    id: 'learnings',
    reviewLabel: "What they'll learn",
    section: 'learn',
    target: 'pillars.items',
    type: 'items',
    question: 'What will people learn?',
    // Shown on the page as numbered steps: "Here's what you'll discover in 90 min"
    helper: 'Add 3 to 7 steps or ideas, in the order you’ll teach them. They show as numbered steps. Stuck? Pick from the ideas below.',
    mainField: 'title', // an item counts once this is filled
    itemLabel: 'Step', // cards read "Step 1", "Step 2"
    itemFields: [
      { id: 'title', label: 'Title', example: 'The money corner of your home', maxLength: 60 },
      { id: 'description', label: 'One line about it', example: 'Where it is, and what should never be kept there', maxLength: 100 },
    ],
    minItems: 3,
    maxItems: 7,
    // The section heading, shown above the steps (LearnHeadingInput in ItemsInput):
    // Built from the method their headline names → "Here's the 4-Step Ayurvedic
    // Method you'll discover in 90 minutes"; learnHeading, once they edit it, replaces it.
    headingBox: true,
    suggest: true,
    // One ideas box for the next empty step, built from the steps above it,
    // and a drag grip on each step to reorder (ItemsInput → StepIdeas)
    ideasPerStep: true,
    suggestLabel: 'learning points',
    required: true,
  },

    // ---------- 7. Host (one screen) ----------
  {
    id: 'hostDetails',
    reviewLabel: 'About the speaker',
    section: 'host',
    type: 'group',
    question: 'About the speaker',
    helper: "This is how you'll appear on your page.",
    // Name, bio and at least 2 numbers (a number with what it counts)
    isComplete: (a) => hostMissing(a).length === 0,
    // Names only what's still missing: "Add your bio and 1 more number to continue"
    nextHint: (a) => {
      const missing = hostMissing(a);
      if (!missing.length) return null;
      const list = missing.length === 1 ? missing[0] : `${missing.slice(0, -1).join(', ')} and ${missing[missing.length - 1]}`;
      return `Fill in ${list} to continue`;
    },
    fields: [
      {
        id: 'hostPhoto',
        target: 'instructor.photo',
        type: 'image',
        label: 'Photo',
        helper: 'A clear photo of your face works best. JPG or PNG, up to 5 MB.',
        prefill: 'creator.photo',
      },
      {
        id: 'hostName',
        target: 'instructor.name',
        type: 'text',
        label: 'Name',
        maxLength: 40,
        prefill: 'creator.name',
        required: true,
      },
      {
        id: 'hostRole',
        target: 'instructor.role',
        type: 'text',
        label: 'Your title',
        example: 'Yoga Therapist · Founder, Sudharsan Yoga',
        maxLength: 80,
      },
      {
        // One short box each, "+ Add another" up to 4 (ListField)
        id: 'hostQualifications',
        target: 'instructor.credentials',
        type: 'list',
        label: 'Qualifications',
        example: 'M.Sc in Yoga, SVYASA University',
        maxLength: 70,
        max: 4,
        // Older saves: one big box, one per line
        fromOld: (a) => (String(a.hostCredentials ?? '').trim() ? String(a.hostCredentials).split(/\n+/).map((t) => t.trim()).filter(Boolean).slice(0, 4) : null),
      },
      {
        // Pick an idea (Students, Average rating…) or add your own; the app
        // adds the "+", "★" or "%" and the commas (NumbersField, data/statIdeas.js).
        // 2 to 3: at least 2 to continue (hostMissing); the page shows 3 side by side.
        id: 'hostNumbers',
        target: 'instructor.stats',
        type: 'numbers',
        label: 'Your numbers',
        helper: 'Add 2 or 3 numbers you can back up.',
        min: 2,
        max: 3,
        fromOld: (a) => (String(a.hostStats ?? '').trim() ? splitStats(a.hostStats) : null),
      },
      {
        id: 'hostBio',
        target: 'instructor.paragraphs',
        type: 'textarea',
        label: 'Bio',
        example: 'Why you started, your training, and who you’ve helped.',
        maxLength: 900,
        // "Tidy it up" under the box, with "Back to my version" (TidyTextField).
        // Both versions are kept in hostBioTidy.
        tidy: true,
        required: true,
      },
    ],
    required: true,
  },
  // ---------- 8. Reviews ----------
    {
    id: 'testimonials',
    reviewLabel: 'Reviews',
    section: 'proof',
    target: 'testimonials.items',
    mainField: 'quote',
    type: 'items',
    question: 'Add your reviews',
    helper: 'Add at least 2 real reviews from Google, WhatsApp or Instagram.',
    addLabel: 'Add a review',
    groupLink: 'Add their before → after (recommended)',
    itemLabel: 'Review', // cards read "Review 1", "Review 2"
       itemFields: [
      { id: 'name', label: 'Name', example: 'Priya R.', besidePicture: true },
      // No longer asked; older reviews keep it, and the page shows it when there's no before → now
      { id: 'from', label: 'Who they are', hidden: true },
      { id: 'quote', label: 'What they said', example: 'Within a month of moving the tijori, things felt calmer at home' },
      // Optional "before → now" line under their name, behind groupLink
      { id: 'before', label: 'Before', example: 'Money never stayed', maxLength: 40, group: 'change', focusPart: 'change' },
      { id: 'after', label: 'Now', example: 'Saving every month', maxLength: 40, group: 'change', focusPart: 'change' },
      { id: 'photo', label: 'Photo', type: 'image' },
    ],
    // At least 2, and always an even number so the cards line up in pairs
    // on the page. A review counts once it has a name and what they said.
    startItems: 2,
    minItems: 2,
    maxItems: 6,
    suggest: false, // never generate reviews: they must be real
    required: true,
    isComplete: (a) => {
      const r = reviewCounts(a.testimonials);
      return r.started === r.done && r.done >= 2 && r.done % 2 === 0;
    },
    nextHint: (a) => {
      const r = reviewCounts(a.testimonials);
      if (r.started > r.done) return 'Add a name and what they said to each review';
      return pairsHint(r.done, 2, 'review');
    },
    listNote: (list) => {
      const r = reviewCounts(list);
      return r.started === r.done && r.done >= 2 && r.done % 2 === 1
        ? oddNote('review')
        : null;
    },
  },

  // ---------- 9. What they get (bonuses) ----------
  {
    id: 'bonuses',
    reviewLabel: 'What they get',
    section: 'bonuses',
    target: 'bonuses.items',
    mainField: 'title',
    type: 'items',
    question: 'What bonuses do they get for joining live?',
    // A recorded webinar has no "live" to join
    questionFor: (a) =>
      (a.format || 'Live') === 'Live' ? 'What bonuses do they get for joining live?' : 'What bonuses do they get for joining?',
    // No helper line: the ideas below show what a bonus looks like.
    // One box per bonus ("01 · their words · ×"), like the problems
    compact: true,
    itemLabel: 'Bonus',
    itemFields: [
      { id: 'title', label: 'What they get', example: 'A one-page checklist to check your own home', maxLength: 90 },
    ],
    // 2 to 6. Opens with 2 empty boxes; Next says what's missing on hover
    startItems: 2,
    minItems: 2,
    nextHint: (a) => {
      const n = filledCount(a.bonuses, 'title');
      const d = Math.max(1, 2 - n);
      return `Add ${d}${n > 0 ? ' more' : ''} bonus${d === 1 ? '' : 'es'} to continue (2 needed)`;
    },
    maxItems: 6,
    suggest: true,
    suggestLabel: 'ideas',
    required: true,
  },

  // ---------- 10. Common questions ----------
  {
    id: 'faqs',
    reviewLabel: 'FAQs',
    section: 'faq',
    target: 'faq.items',
    mainField: 'question',
    type: 'items',
    question: 'FAQs',
    helper: 'Add the questions people usually ask you. Stuck? Pick from the ideas below.',
    suggestLabel: 'questions', // "Writing questions from your answers…"
    itemLabel: 'Question', // cards read "Question 1", "Question 2"
    itemFields: [
      { id: 'question', label: 'What people ask', example: 'Will I need to break any walls?' },
      { id: 'answer', label: 'Your answer', example: 'No. Every remedy in this session is non-structural.' },
    ],
    minItems: 3,
    maxItems: 14,
    suggest: true,
    required: true,
  },

  // ---------- 11. Create urgency ----------
  // Two switches, both on to start (UrgencyInput.jsx):
  //   showSeats + seatLimit  "80 of 100 seats claimed" in the top bar
  //   showPopups             "Priya just signed up · 20 seats left" pop-ups
  // The two use the same numbers, so they always agree (data/urgency.js).
  // PROTOTYPE ONLY: the numbers are samples; real sign-ups fill them in at launch.
  {
    id: 'urgency',
    reviewLabel: 'Seats and sign-up pop-ups',
    section: 'urgency',
    type: 'urgency',
    question: 'Show people that seats are filling up',
    helper: 'Both are on to start. Turn off anything you don’t want.',
    // Seats on: at least 10 in the box (an empty box blocks; an old
    // "No limit" from the event details screen reads as 100)
    isComplete: (answers) => {
      if (!urgencyOf(answers).showSeats) return true;
      const t = String(answers.seatLimit ?? '');
      const n = answers.seatLimit !== undefined && /^\d*$/.test(t) ? seatLimitOf(t) ?? 0 : DEFAULT_SEAT_LIMIT;
      return n >= MIN_SEAT_LIMIT;
    },
    nextHint: () => `Add at least ${MIN_SEAT_LIMIT} seats, or turn off “Show seats left”`,
    required: true,
  },

  // 12. Final sign-up button: auto, built from event details + price.
];

// The flow runs in two parts with a checkpoint in between
export const aboutQuestions = webinarQuestions.filter((q) => q.section === 'about');
export const landingQuestions = webinarQuestions.filter((q) => q.section !== 'about');