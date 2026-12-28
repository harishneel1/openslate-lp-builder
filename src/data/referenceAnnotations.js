// ------------------------------------------------------------
// Annotations on the example landing page (desktop, 1440px wide).
// Shown beside each question so creators see where their answer
// goes on a real, finished page.
//
// box: the area to highlight, as % of the full screenshot
//      (x, w = % of width; y, h = % of height), so it works at
//      any resolution as long as it's the same capture.
// label: names the part (the orange pill).
// tip:   why it matters (the white bubble), one or two short lines.
// tipY:  optional. Where the bubble's top goes, as % of the height. Used
//        for parts of the hero, so the bubble sits below the hero (at the
//        start of "What you'll learn") instead of covering it. Without
//        it, the bubble sits just under the box.
// labelBelow: the pill goes under the box instead of above it.
// image: another screenshot, for a part this example page doesn't have.
// Keys match question ids in webinarQuestions.js.
// finalCta is auto, so it has no entry.
// Measured on Sudharsan's herbal page, cropped to 1501 × 8000
// (the old example's width, so the panel shows it at the same zoom).
// ------------------------------------------------------------

// Sent by a screen's boxes on focus ({ detail: { fieldId } }), so the
// example highlights only that part (see parts below).
export const EXAMPLE_FOCUS_EVENT = 'example-focus';

export const referenceImage = {
  src: '/reference/webinar-example-herbal.png', // switch to .webp later to make it lighter
  // aspect ratio of the screenshot, for layout before it loads
  width: 1501,
  height: 8000,
};

// The same page with a picture beside its details: the top 3000px, 1501 wide
const pictureImage = {
  src: '/reference/webinar-example-picture.jpg',
  width: 1501,
  height: 3000,
};

export const referenceAnnotations = {
  headline: {
    box: { x: 18.39, y: 2.56, w: 63.30, h: 4.44 },
    label: 'This is your headline',
    tipY: 13.0, // below the hero, so it doesn't cover the page around the headline
    tip: 'The big line grabs attention. The line under it gives a reason to believe it. Most visitors decide right here.',
    // parts: one box per field, shown while that field is being worked on.
    // defaultPart shows until one is focused (the box with the cursor).
    defaultPart: 'headline',
    parts: {
      headline: {
        box: { x: 19.05, y: 2.65, w: 61.96, h: 2.50 },
        label: 'This is your headline',
        tip: 'The big line grabs attention. Most visitors decide right here.',
      },
      subheadline: {
        box: { x: 18.39, y: 5.53, w: 63.29, h: 1.50 },
        label: 'This is your subheadline',
        tip: 'It gives a reason to believe the headline. Keep it to two lines.',
      },
    },
  },
  heroMedia: {
    image: pictureImage,
    box: { x: 50.75, y: 12.53, w: 39.22, h: 11.04 },
    label: 'This is your picture',
    labelBelow: true, // above it is the headline
    tip: 'It shows what your webinar is about before they read a word.',
  },
  eventDetails: {
    box: { x: 22.71, y: 7.62, w: 54.63, h: 0.94 },
    label: 'These are your event details',
    tipY: 13.0,
    tip: 'When, how long, and in what language. Clear details make it easy to say yes.',
  },
  pricing: {
    box: { x: 35.04, y: 9.12, w: 29.99, h: 1.00 },
    label: 'This is your sign-up button',
    tipY: 13.0,
    tip: 'The one thing you want every visitor to click. Free or paid changes what it says.',
    // The price boxes (shown for Paid) point at the price on the button
    parts: {
      button: {
        box: { x: 35.04, y: 9.12, w: 29.99, h: 1.00 },
        label: 'This is your sign-up button',
        tip: 'The one thing you want every visitor to click. Free or paid changes what it says.',
      },
      price: {
        box: { x: 54.50, y: 9.40, w: 3.74, h: 0.45 },
        label: 'This is your price',
        tip: 'It shows on every button. The regular price shows crossed out on the bar at the bottom.',
      },
    },
  },
  priceDetails: {
    box: { x: 54.50, y: 9.40, w: 3.74, h: 0.45 },
    label: 'This is your price',
    tipY: 13.0,
    tip: 'It shows on every button. The regular price shows crossed out on the bar at the bottom.',
  },
  guarantee: {
    box: { x: 35.04, y: 10.38, w: 29.99, h: 0.38 },
    label: 'This is your guarantee',
    tipY: 13.0,
    tip: 'A money-back promise takes the risk away. Only offer it if you’ll refund anyone who asks.',
  },
  painPoints: {
    box: { x: 10.06, y: 13.69, w: 79.94, h: 6.19 },
    label: 'These are their struggles',
    tip: 'Visitors keep reading when they see their own day described. Write them as “You…”.',
  },
  turnaround: {
    box: { x: 26.72, y: 21.81, w: 46.64, h: 2.50 },
    label: 'This is your turnaround',
    tip: 'It tells them it isn’t their fault, and that your webinar is the answer.',
    defaultPart: 'turnText',
    parts: {
      turnText: {
        box: { x: 28.05, y: 21.88, w: 43.97, h: 0.94 },
        label: 'This is what you tell them',
        tip: 'It tells them it isn’t their fault.',
      },
      turnLast: {
        box: { x: 26.72, y: 23.56, w: 46.64, h: 0.78 },
        label: 'This is your last line',
        tip: 'One short line that points to your webinar.',
      },
    },
  },
  learnings: {
    box: { x: 8.06, y: 26.19, w: 83.94, h: 9.94 },
    label: "This is what they'll learn",
    tip: 'Numbered steps make the session feel like a clear path. Vague points get skipped.',
  },
  hostDetails: {
    box: { x: 7.73, y: 38.25, w: 84.60, h: 8.75 },
    label: 'This is you, the host',
    tip: 'A real photo, your training and real numbers. People join people they trust.',
    parts: {
      hostPhoto: {
        box: { x: 7.73, y: 38.25, w: 30.31, h: 5.69 },
        label: 'This is your photo',
        tip: 'A clear, friendly photo. People join people they can see.',
      },
      hostName: {
        box: { x: 41.71, y: 38.22, w: 20.65, h: 0.90 },
        label: 'This is your name',
        tip: 'The name your students know you by.',
      },
      hostRole: {
        box: { x: 41.71, y: 39.50, w: 41.31, h: 0.44 },
        label: 'This is your title',
        tip: 'What you do, in a few words.',
      },
      hostQualifications: {
        box: { x: 7.73, y: 44.31, w: 30.31, h: 2.65 },
        label: 'These are your qualifications',
        tip: 'Your training and degrees. One short line each.',
      },
      hostNumbers: {
        box: { x: 41.71, y: 40.15, w: 40.64, h: 0.62 },
        label: 'These are your numbers',
        tip: 'Students taught, years, centres. Real numbers build trust fast.',
      },
      hostBio: {
        box: { x: 41.71, y: 41.38, w: 49.63, h: 5.31 },
        label: 'This is your bio',
        tip: 'Why you started, your training, and who you’ve helped.',
      },
    },
  },
  testimonials: {
    box: { x: 10.06, y: 48.81, w: 79.94, h: 19.75 },
    label: 'These are your reviews',
    tip: 'What others say about you convinces more than anything you say yourself.',
    // Clicking into a review's box highlights that part of the first review
    parts: {
      photo: {
        box: { x: 26.25, y: 50.38, w: 6.80, h: 1.27 },
        label: 'This is their photo',
        tip: 'No photo? Their initials show instead.',
      },
      name: {
        box: { x: 18.79, y: 51.75, w: 21.72, h: 0.45 },
        label: 'This is their name',
        tip: 'A real name makes the review believable.',
      },
      quote: {
        box: { x: 12.52, y: 53.12, w: 34.31, h: 2.65 },
        label: 'This is what they said',
        tip: 'Copy their words as they wrote them.',
      },
      change: {
        box: { x: 12.59, y: 52.23, w: 33.98, h: 0.35 },
        label: 'This is their before → after',
        tip: 'Where they started, and where they are now. Short and simple.',
      },
    },
  },
  bonuses: {
    box: { x: 21.39, y: 70.38, w: 57.30, h: 7.19 },
    label: 'This is what they get',
    tip: 'Listing everything they walk away with makes the price feel small.',
  },
  faqs: {
    box: { x: 18.05, y: 79.56, w: 63.96, h: 9.81 },
    label: 'These are your FAQs',
    tip: 'Answer the doubts that would otherwise stop someone from signing up.',
  },
  // Create urgency: the seats in the top bar. The panel also plays a live
  // demo here (UrgencyDemo in ExamplePreview.jsx): the seat count on the bar
  // and pop-ups at the bottom left, following the step's switches.
  // labelBelow: the bar is at the very top, so the pill sits under the box.
  urgency: {
    box: { x: 81.3, y: 0.05, w: 17.9, h: 0.62 },
    label: 'Seats claimed',
    labelBelow: true,
    tip: 'Seats filling up gives people a reason to sign up now, not later.',
    parts: {
      popups: {
        label: 'Goes up with each pop-up',
        tip: 'Each sign-up pop-up takes a seat, so the bar and the pop-ups always agree.',
      },
    },
  },
};
