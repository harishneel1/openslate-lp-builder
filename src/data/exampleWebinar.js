// ------------------------------------------------------------
// The sample webinar, for the Webinars tab's Prototype controls
// (WebinarsPage.jsx). Not part of the product: it fills in every answer
// the real setup asks for (webinarQuestions.js, thankYouQuestions.js),
// so a webinar can be made, published and tested in one click.
//
// A made-up session on using AI at work, by Meera Joshi (the same
// made-up coach as mockProfile.js). Two versions:
//   free  a 60-minute live session, free to join
//   paid  a 90-minute hands-on workshop at ₹499 (₹999 before the
//         discount), with a money-back guarantee, and a picture at the
//         top of its page (the free one has none, to show both looks)
//
// sampleWebinarAnswers(paid, now) → the answers, as the flows save them
// (flat, items with ids, a date 7 days from now at 7:00 pm IST)
// ------------------------------------------------------------

import { GROUP_OPTIONS } from './thankYouQuestions';
import { exampleHeroPicture } from './exampleHero';

let counter = 0;
const newId = () => `item-${Date.now()}-${counter++}`;
const items = (list) => list.map((item) => ({ ...item, id: newId() }));

// 'YYYY-MM-DD', `days` from now (local date, as the date picker saves it)
function dateIn(days, now) {
  const d = new Date(now);
  d.setDate(d.getDate() + days);
  const pad = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

// What both versions share: the About you answers and most of the landing page
const SHARED = {
  // ---------- About you ----------
  category: 'Tech & AI',
  audience:
    'Working professionals in their late 20s to 40s (managers, teachers, consultants and small business owners) who spend hours every week on emails, reports and slides, and keep hearing about AI but have never used it properly.',
  problem:
    'Their days disappear into routine writing and admin. They have tried ChatGPT once or twice, got generic answers, and gave up. They worry about falling behind colleagues who seem to get twice as much done.',
  result:
    'They will have a short list of tasks they now hand to AI every day, prompts they can reuse, and at least 5 hours a week back for the work that actually matters.',
  teach:
    'Where AI saves the most time at work, how to write a prompt that gets a usable first draft, three everyday workflows (email, meeting notes, reports), how to check the output so nothing wrong goes out, and how to build a personal prompt library.',
  approach:
    'No coding and no theory. Every idea is shown live on real work examples, and people leave with prompts they can copy the same day instead of a list of tools to try.',
  trust:
    'I have trained over 4,000 professionals at 60 companies on using AI at work, and I ran operations teams for 10 years before that, so I know what a busy workday looks like.',

  // ---------- Landing page ----------
  headlineHighlight: '5 Hours a Week',
  painPoints: items([
    { text: 'You spend your evenings finishing emails and reports you couldn’t get to in the day.' },
    { text: 'You tried ChatGPT once, got a bland answer, and never went back.' },
    { text: 'You see colleagues using AI and worry you’re falling behind.' },
    { text: 'You know AI could help, but you don’t know where to start or what’s safe to share.' },
  ]),
  turnText: 'It’s not that AI isn’t for you. Nobody showed you how to use it on your own work, step by step.',
  turnLast: 'That’s what this session is for.',
  learnings: items([
    { title: 'The 3 tasks to hand to AI first', description: 'Where it saves the most time in a normal workday' },
    { title: 'The prompt formula that works', description: 'Get a usable first draft instead of a generic answer' },
    { title: 'Emails and replies in minutes', description: 'Draft, shorten and fix the tone of any email' },
    { title: 'Meeting notes and reports', description: 'Turn rough notes into a clean summary or report' },
    { title: 'Check before you send', description: 'Spot mistakes and keep private data out of AI tools' },
  ]),
  hostName: 'Meera Joshi',
  hostRole: 'AI Productivity Coach · Founder, WorkSmart Academy',
  hostQualifications: ['MBA, IIM Bangalore', 'Google Certified AI Essentials Trainer'],
  hostNumbers: [
    { id: 'n-0', idea: 'students', kind: 'count', raw: '4000', value: '4,000+', label: 'students' },
    { id: 'n-1', idea: 'corporate', kind: 'count', raw: '60', value: '60+', label: 'corporate clients' },
    { id: 'n-2', idea: 'rating', kind: 'rating', raw: '4.9', value: '4.9★', label: 'average rating' },
  ],
  hostBio:
    'I spent 10 years running operations teams, buried in emails and reports like everyone else. When AI tools arrived I started using them on my own work, then taught my team. Since then I have trained over 4,000 professionals at 60 companies to save hours every week, without writing a line of code.',
  testimonials: items([
    {
      name: 'Priya R.',
      quote: 'I used the email prompts the very next morning. My inbox took 30 minutes instead of two hours.',
      before: 'Inbox took 2 hours',
      after: 'Done in 30 minutes',
    },
    {
      name: 'Arjun M.',
      quote: 'Clear, practical and no jargon. I finally understand how to get good answers out of ChatGPT.',
      before: 'Gave up on AI',
      after: 'Uses it every day',
    },
  ]),
  bonuses: items([
    { title: 'My 50 ready-to-use prompts for everyday work' },
    { title: 'A one-page checklist for checking AI output before you send it' },
  ]),
  faqs: items([
    { question: 'Do I need to know coding?', answer: 'Not at all. Everything is done in plain English in free tools.' },
    { question: 'Which tools will we use?', answer: 'ChatGPT and Gemini, both free. Everything works on a laptop or phone.' },
    { question: 'Will there be a recording?', answer: 'Join live for the bonuses. A recording is shared with everyone who signs up.' },
  ]),
  showSeats: true,
  seatLimit: '100',
  showPopups: true,

  // ---------- Thank you page ----------
  groupApp: GROUP_OPTIONS.whatsapp,
  groupLink: 'https://chat.whatsapp.com/SampleGroupInvite123',

  // ---------- Event details (the date is added below) ----------
  time: '19:00',
  timeZone: 'IST',
  language: 'English',
  format: 'Live',
};

export function sampleWebinarAnswers(paid, now = Date.now()) {
  const date = dateIn(7, now);
  if (!paid) {
    return {
      ...SHARED,
      headline: 'Use AI to Save 5 Hours a Week at Work',
      subheadline: 'A free 60-minute live session for busy professionals. No coding, no jargon, just prompts you can use the same day.',
      date,
      duration: '60 min',
      pricing: 'Free',
    };
  }
  return {
    ...SHARED,
    headline: 'The AI at Work Workshop: Save 5 Hours a Week',
    subheadline: 'A 90-minute hands-on workshop. Build your own prompt library on your real work, live with me.',
    heroMedia: { image: exampleHeroPicture, video: null },
    date,
    duration: '90 min',
    pricing: 'Paid',
    price: '499',
    oldPrice: '999',
    guarantee: 'Yes',
  };
}
