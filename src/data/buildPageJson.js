import { urgencyOf } from './urgency';
import { defaultCtaLabel } from './webinarQuestions';
import { numbersOf, qualificationsOf } from './hostStats';
import { pageMediaOf } from './heroMedia';
import { topSectionsOf } from './pageOrder';
import { highlightRange, keepBold } from '../utils/highlight';

// ------------------------------------------------------------
// Turns the flat answers into a basic page JSON, one key per
// page section. Designs render from this, never from answers.
// ------------------------------------------------------------

const text = (v) => String(v ?? '').trim();
const isFilled = (v) => text(v) !== '';
const toNumber = (v) => (isFilled(v) ? Number(v) : null);

// Keeps items whose main field is filled, drops our internal ids
function cleanItems(list, mainField, fields) {
  if (!Array.isArray(list)) return [];
  return list
    .filter((item) => isFilled(item?.[mainField]))
    .map((item) => Object.fromEntries(fields.map((f) => [f, text(item[f])])));
}

// "2026-10-20" → "Tue, 20 Oct". Built from parts so the day never shifts with time zones.
function formatDate(date) {
  const [y, m, d] = date.split('-').map(Number);
  const value = new Date(y, m - 1, d);
  return Number.isNaN(value.getTime())
    ? date
    : value.toLocaleDateString('en-IN', { weekday: 'short', day: 'numeric', month: 'short' });
}

// "19:00" → "7:00 pm"
function formatTime(time) {
  const [h, min] = time.split(':').map(Number);
  if (Number.isNaN(h) || Number.isNaN(min)) return time;
  const suffix = h >= 12 ? 'pm' : 'am';
  return `${h % 12 || 12}:${String(min).padStart(2, '0')} ${suffix}`;
}

// The landing page writes dates and times its own way:
// "2026-12-03" → { chip: "Thu, 03 Dec", bar: "Dec 3rd" }
function pageDate(date) {
  const [y, m, d] = date.split('-').map(Number);
  const value = new Date(y, m - 1, d);
  if (Number.isNaN(value.getTime())) return { chip: date, bar: date };
  const weekday = value.toLocaleDateString('en-US', { weekday: 'short' });
  const month = value.toLocaleDateString('en-US', { month: 'short' });
  const teen = d >= 11 && d <= 13;
  const suffix = teen ? 'th' : { 1: 'st', 2: 'nd', 3: 'rd' }[d % 10] ?? 'th';
  return { chip: `${weekday}, ${String(d).padStart(2, '0')} ${month}`, bar: `${month} ${d}${suffix}` };
}

// "19:00" → "7:00 PM"
const pageTime = (time) => formatTime(time).replace(/ (am|pm)$/, (s) => s.toUpperCase());

// Text with one entry per line → a list, at most `max` entries
const lines = (v, max) => text(v).split(/\n+/).map(text).filter(Boolean).slice(0, max);

// '90 minutes' → '90 Minutes'
const titleCase = (v) => text(v).replace(/\b([a-z])/g, (c) => c.toUpperCase());

// '90 min' → '90 minutes'; '2 hours' stays as it is
export const durationWords = (v) => text(v).replace(/\bmin\b\.?$/i, 'minutes');

// A method name from the headline, to suggest: "the 4-Step Ayurvedic Method …"
// → "Ayurvedic Method". null when the headline doesn't name one.
export function methodFromHeadline(headline) {
  const m = text(headline).match(/\d+[-\s]?step\s+((?:[A-Za-z’'-]+\s+){0,3}?(?:method|system|formula|framework|plan|blueprint|roadmap))\b/i);
  return m ? m[1].replace(/\b\w/g, (c) => c.toUpperCase()) : null;
}

// The heading above the learning steps:
//   their own (learnHeading), or
//   with a method name (methodName from older saves, else the one their
//   headline names): "Here's the 4-Step Ayurvedic Method You'll Discover in 90 Minutes"
//   without:            "Here's What You'll Discover in 90 Minutes"
// Title Case, like the other section headings on the page.
// The number is how many steps they've added, so it stays right.
export function learnHeadingOf(a) {
  if (text(a.learnHeading)) return text(a.learnHeading);
  const steps = Array.isArray(a.learnings) ? a.learnings.filter((i) => text(i?.title)).length : 0;
  const name = (text(a.methodName) || text(methodFromHeadline(a.headline)))
    .replace(/^the\s+/i, '')
    .replace(/^\d+[-\s]?step\s+/i, '');
  const when = text(a.duration) ? ` in ${titleCase(durationWords(a.duration))}` : '';
  if (name && steps > 0) return `Here’s the ${steps}-Step ${name} You’ll Discover${when}`;
  if (name) return `Here’s the ${name} You’ll Discover${when}`;
  return `Here’s What You’ll Discover${when}`;
}

// date + time both target event.start, so they're combined here
function buildEvent(a) {
  const date = text(a.date);
  const time = text(a.time);
  const timeZone = text(a.timeZone) || 'IST';

  const when = [date && formatDate(date), time && `${formatTime(time)} ${timeZone}`]
    .filter(Boolean)
    .join(' at ');

  return {
    start: date ? (time ? `${date}T${time}` : date) : null,
    timeZone,
    label: when || null, // "Tue, 20 Oct at 7:00 pm IST"
    // The parts on their own, for the detail boxes (Date, Time, Duration, Language)
    date: date ? pageDate(date).chip : null, // "Tue, 20 Oct"
    time: time ? `${pageTime(time)} ${timeZone}` : null, // "7:00 PM IST"
    dateShort: date ? pageDate(date).bar : null, // "Oct 20th", for the bar at the bottom
    duration: text(a.duration) || null,
    language: text(a.language) || null,
    isLive: text(a.format || 'Live') === 'Live',
    // How many can join, when "Show seats left" is on (Create urgency step).
    // The page shows sign-ups against it: sample numbers in the prototype.
    seatLimit: urgencyOf(a).showSeats ? urgencyOf(a).seatLimit : null,
  };
}

function buildPricing(a) {
  const isPaid = a.pricing === 'Paid';
  const price = isPaid ? toNumber(a.price) : null;
  const oldPrice = isPaid ? toNumber(a.oldPrice) : null;

  return {
    type: isPaid ? 'paid' : 'free',
    currency: 'INR',
    price,
    // Only worth showing crossed out when it's higher than the price
    oldPrice: price !== null && oldPrice !== null && oldPrice > price ? oldPrice : null,
    // Their own button text, or the Free/Paid default
    ctaLabel: text(a.ctaLabel) || defaultCtaLabel(a.pricing),
    // "100% money-back guarantee" under the buttons, only when they offer one
    guarantee: isPaid && a.guarantee === 'Yes',
  };
}

// Reviews of one format (older ones have none: text)
const reviewsOf = (a, format) =>
  (Array.isArray(a.testimonials) ? a.testimonials : []).filter((t) => (t?.format ?? 'text') === format);

// Leaves out ones without a file, or whose file was deleted from Cloud Storage
const mediaReviews = (a, format) =>
  reviewsOf(a, format)
    .map((t) => ({ name: text(t.name), media: pageMediaOf({ heroMedia: t[`${format}Media`] }) }))
    .filter((t) => t.media && (format === 'picture' ? t.media.kind === 'image' : t.media.kind === 'video' && t.name));

export function buildPageJson(a, themeId = null) {
  const event = buildEvent(a);
  const pricing = buildPricing(a);

  return {
    meta: {
      funnel: 'webinar',
      page: 'landing',
      theme: themeId, // its design (an id from themes.js)
    },

    // The sections moved up to right after the hero (pageOrder.js)
    topSections: topSectionsOf(a),

    hero: {
      // The small line above the headline: "Live webinar with Sudharsan"
      eyebrow: [text(a.format || 'Live') === 'Live' ? 'Live webinar' : 'Webinar', text(a.hostName)]
        .filter(Boolean)
        .join(' with '),
      title: text(a.headline),
      // The phrase they marked, only while it's still in the headline
      highlight: highlightRange(text(a.headline), a.headlineHighlight) ? text(a.headlineHighlight) : null,
      subtitle: text(a.subheadline),
      // Their picture or video, or null (data/heroMedia.js)
      media: pageMediaOf(a),
      // duration, language and format all show as chips at the top
      details: [a.duration, a.language, a.format].map(text).filter(Boolean),
    },

    event,
    pricing,

    // "Does this sound familiar?"
    pain: {
      title: 'Does this sound familiar?',
      items: cleanItems(a.painPoints, 'text', ['text']).map((item) => item.text),
      // The bold words in each problem, in the same order as items
      bold: (Array.isArray(a.painPoints) ? a.painPoints : [])
        .filter((item) => text(item?.text) !== '')
        .map((item) => keepBold(text(item.text), item.textBold)),
    },

    // The dark strip after the pain points: short lines, the last one stands out
    // (turnLine1-3: how older webinars saved it, before the two boxes)
    turn: {
      lines: (text(a.turnText) || text(a.turnLast)
        ? [a.turnText, a.turnLast]
        : [a.turnLine1, a.turnLine2, a.turnLine3]
      ).map(text).filter(Boolean),
    },

    // Numbered steps
    pillars: {
      title: learnHeadingOf(a),
      items: cleanItems(a.learnings, 'title', ['title', 'description']),
    },

    instructor: {
      name: text(a.hostName),
      role: text(a.hostRole) || null,
      photo: text(a.hostPhoto) || null,
      credentials: qualificationsOf(a), // the list under their photo
      stats: numbersOf(a), // [{ value: '4,500+', label: 'students' }]
      // Each line break in the bio starts a new paragraph
      paragraphs: text(a.hostBio).split(/\n+/).map(text).filter(Boolean),
    },

    testimonials: {
      title: 'Here’s What People Have to Say',
      // Text ones; then the videos and pictures, each { name, media }
      items: cleanItems(reviewsOf(a, 'text'), 'quote', ['quote', 'name', 'from', 'before', 'after', 'photo', 'source']),
      videos: mediaReviews(a, 'video'),
      pictures: mediaReviews(a, 'picture'),
    },

    // "Join Live and Get These Bonuses" (section headings are Title Case)
    bonuses: {
      title: text(a.format || 'Live') === 'Live' ? 'Join Live and Get These Bonuses' : 'What You Get',
      items: cleanItems(a.bonuses, 'title', ['title']).map((item) => item.title),
      // The line under the heading, built from their event details:
      // "Live on Zoom · 90 minutes" (Zoom, like the "Where" box at the end)
      subtitle: [
        text(a.format || 'Live') === 'Live' ? 'Live on Zoom' : 'Watch online',
        text(a.duration) && durationWords(a.duration),
      ]
        .filter(Boolean)
        .join(' · '),
    },

    faq: {
      items: cleanItems(a.faqs, 'question', ['question', 'answer']),
    },

    // Built for them from the event and price
    // The end of the heading gets the same brush underline as the headline
    finalCta: {
      title: text(a.duration)
        ? `You can keep guessing. Or you can spend ${durationWords(a.duration)} getting a clear plan.`
        : 'You can keep guessing. Or you can get a clear plan.',
      highlight: 'a clear plan.',
      when: event.label,
      ctaLabel: pricing.ctaLabel,
    },

    // The bar at the top (live, date, seats) and the one that stays at the
    // bottom of the screen (date, price, button): built from the above
    urgency: {
      label: event.isLive ? 'Live' : null,
      when: [event.date, event.time].filter(Boolean).join(', ') || null, // "Tue, 20 Oct, 7:00 PM IST"
      dateShort: event.dateShort, // the bottom bar: "Oct 20th • 7:00 PM IST"
      time: event.time,
      // "Priya just signed up" pop-ups at the bottom left (Create urgency step)
      popups: urgencyOf(a).showPopups,
    },
  };
}