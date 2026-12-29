// ------------------------------------------------------------
// The landing page's themes. Every theme is the same page (SimpleDesign):
// only its colours, background and corners change. A new webinar gets the best
// match for its topic, and coaches switch with Change theme in the landing
// page's edit mode (PreviewPage, ThemePanel).
//
// To add one: add an entry to `themes`. Nothing else needs to change.
//   id           saved on the webinar, so never rename or reuse one
//                (nor one of the retired ids below)
//   name, description   what the coach sees
//   topics       the topics it's the best match for (the first question's
//                options, webinarQuestions.js). A topic belongs to one theme;
//                topics no theme lists get the first theme.
//   look         its values. Each becomes a --<name> variable on the page, used
//                all through SimpleDesign.css. The names are the ones in the
//                hand-made theme files, so a new file's block can be copied
//                over. Anything in SHARED can be set here too, to differ.
//   fontUrl      Google Fonts for it, if it isn't Inter
// ------------------------------------------------------------
const INTER =
  'https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700;800;900&display=swap';

// The same in every theme, unless a theme's look says otherwise
const SHARED = {
  'font-heading': '"Inter", -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, "Helvetica Neue", Arial, sans-serif',
  'font-body': '"Inter", -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, "Helvetica Neue", Arial, sans-serif',
  'heading-weight': '800',
  surface: '#ffffff',
  'on-accent': '#ffffff',
  'bar-highlight': '#ffd27a',
  'bar-highlight-hover': '#ffc552',
  live: '#ff4d4d',
  'deep-highlight': '#ffd27a',
  'bg-pattern-mask': 'radial-gradient(ellipse 60% 55% at 50% 45%, transparent 35%, #000 90%)',
  'radius-btn': '8px',
  'radius-chip': '10px',
  'radius-card': '12px',
  'radius-tile': '12px',
  'radius-panel': '14px',
  'radius-panel-lg': '16px',
  'tile-hover': 'rotate(-6deg) scale(1.08)',
};

const THEMES = [
  {
    id: 'herbal',
    name: 'Herbal Garden',
    description: 'Leafy green with touches of gold',
    topics: [
      'Health, Nutrition & Holistic Medicine',
      'Yoga, Fitness & Meditation',
      'Mental Health & Emotional Healing',
      'Life Coaching & Personal Growth',
      'Parenting & Relationships',
    ],
    look: {
      // The page behind everything
      'bg-color': '#f8f6ec',
      'bg-top-wash': 'linear-gradient(180deg, #e9ead0 0%, #f8f6ec 520px)',
      'bg-pattern': `url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='76' height='76' viewBox='0 0 76 76'%3E%3Cg transform='rotate(-38 38 38)' fill='none' stroke='%236b7f35' stroke-width='1.1' stroke-linecap='round' stroke-linejoin='round'%3E%3Cpath d='M38 22 C48 29 48 43 38 54 C28 43 28 29 38 22 Z'/%3E%3Cpath d='M38 26 V52'/%3E%3Cpath d='M38 34 L42 31 M38 41 L43 37 M38 34 L34 31 M38 41 L33 37'/%3E%3C/g%3E%3Cg fill='%23b8861b'%3E%3Ccircle cx='0' cy='0' r='1.6'/%3E%3Ccircle cx='76' cy='0' r='1.6'/%3E%3Ccircle cx='0' cy='76' r='1.6'/%3E%3Ccircle cx='76' cy='76' r='1.6'/%3E%3C/g%3E%3C/svg%3E")`,
      'bg-pattern-size': '76px 76px',
      'bg-pattern-opacity': '0.11',
      // Boxes, tints and lines
      'surface-soft': '#f4f5e8',
      tint: '#eff1dd',
      placeholder: '#e5e8d2',
      border: '#e3e3cb',
      'border-strong': '#d0d19f',
      track: '#d7d8ad',
      // Text
      'text-color': '#22281a',
      'text-muted': '#525843',
      label: '#6f5410',
      'highlight-text': '#46652a',
      highlight: '#f3dc9a',
      // Buttons and accents
      'accent-color': '#4a6a2a',
      'accent-dark': '#3b5621',
      'accent-2': '#b8861b',
      'shadow-rgb': '74, 106, 42',
      'bar-button-text': '#2b3a14',
      motif: `url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24' fill='none' stroke='%23000' stroke-width='1.7' stroke-linecap='round' stroke-linejoin='round'%3E%3Cpath d='M12 3 C18 7 18 15 12 21 C6 15 6 7 12 3 Z'/%3E%3Cpath d='M12 6 V19'/%3E%3C/svg%3E")`,
      // Section strips
      'band-soft': 'linear-gradient(180deg, #ecedd5 0%, #f2f2e2 100%)',
      'band-deep': 'radial-gradient(ellipse 70% 120% at 50% 0%, #5b7a34 0%, #445e25 60%, #36491c 100%)',
      'on-deep': '#f8f4e2',
      'band-ivory': '#fffdf6',
    },
  },
  {
    id: 'royal-heritage',
    name: 'Royal Heritage',
    description: 'Deep maroon and gold on warm cream',
    topics: [
      'Spirituality, Astrology & Energy Healing',
      'Leadership & Corporate Training',
      'Career & Communication Skills',
      'Business & Entrepreneurship',
      'Marketing, Sales & Personal Branding',
      'Tech & AI',
      'Finance & Wealth',
      'Education, Languages & Study Abroad',
      'Arts & Creative Skills',
    ],
    look: {
      // The page behind everything
      'bg-color': '#faf5ec',
      'bg-top-wash': 'linear-gradient(180deg, #f5e6c8 0%, #faf5ec 520px)',
      'bg-pattern': `url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='56' height='56' viewBox='0 0 56 56'%3E%3Cg fill='none' stroke='%23b7791f' stroke-width='1'%3E%3Cpath d='M28 8 L48 28 L28 48 L8 28 Z'/%3E%3Cpath d='M28 18 L38 28 L28 38 L18 28 Z'/%3E%3C/g%3E%3Cg fill='%23b7791f'%3E%3Ccircle cx='0' cy='0' r='2'/%3E%3Ccircle cx='56' cy='0' r='2'/%3E%3Ccircle cx='0' cy='56' r='2'/%3E%3Ccircle cx='56' cy='56' r='2'/%3E%3Ccircle cx='28' cy='28' r='1.6'/%3E%3C/g%3E%3C/svg%3E")`,
      'bg-pattern-size': '56px 56px',
      'bg-pattern-opacity': '0.16',
      // Boxes, tints and lines
      'surface-soft': '#fdf6e7',
      tint: '#fbf0d9',
      placeholder: '#f1e4cb',
      border: '#e6d7bf',
      'border-strong': '#d9b878',
      track: '#e3cc9c',
      // Text
      'text-color': '#2b1d14',
      'text-muted': '#5c4a3d',
      label: '#7a4f0f',
      'highlight-text': '#a3201f',
      highlight: '#f6dc9f',
      // Buttons and accents
      'accent-color': '#8a1c1c',
      'accent-dark': '#6e1414',
      'accent-2': '#b7791f',
      'shadow-rgb': '138, 28, 28',
      'bar-button-text': '#3d0f0f',
      motif: `url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24' fill='none' stroke='%23000' stroke-width='1.7' stroke-linejoin='round'%3E%3Cpath d='M12 3 L21 12 L12 21 L3 12 Z'/%3E%3Cpath d='M12 7.5 L16.5 12 L12 16.5 L7.5 12 Z'/%3E%3Ccircle cx='12' cy='12' r='1.3' fill='%23000' stroke='none'/%3E%3C/svg%3E")`,
      // Section strips
      'band-soft': 'linear-gradient(180deg, #f5e6c8 0%, #f8eedb 100%)',
      'band-deep': 'radial-gradient(ellipse 70% 120% at 50% 0%, #8f2323 0%, #6e1414 60%, #5a1010 100%)',
      'on-deep': '#fff6e6',
      'band-ivory': '#fffcf6',
    },
  },
];

// Styles that are gone. Webinars saved with one show the first theme, so
// these ids can't be used again: those pages would change on their own.
// heritage, calm, rose, professional, creative, bold,
// peacock, harbour, sunrise, studio

// The --sd-<name> variables, for what goes with the page: the thank you page
// (ThankYouDesign) and the sign-up pop-up. Made from the look, so a theme is
// only written once.
const tokensOf = (look) => ({
  display: look['font-heading'],
  body: look['font-body'],
  tracking: '-0.02em',
  h1: '32px',
  'h1-wide': '52px',
  'h1-leading': '1.12',
  'display-weight': look['heading-weight'],
  page: look['bg-color'],
  text: look['text-color'],
  muted: look['text-muted'],
  accent: look['accent-color'],
  'accent-text': look['on-accent'],
  icon: look['accent-color'],
  highlight: look['accent-2'],
  soft: look.tint,
  'soft-text': look.label,
  line: look.border,
  'card-bg': look.surface,
  'card-border': `1px solid ${look.border}`,
  radius: look['radius-card'],
  'button-radius': look['radius-btn'],
  'chip-radius': look['radius-chip'],
  'hero-bg': look['bg-top-wash'],
  'hero-text': look['text-color'],
  'hero-muted': look['text-muted'],
  'band-soft': look['band-soft'],
  'band-deep': look['band-deep'],
  'band-deep-text': look['on-deep'],
  'band-ivory': look['band-ivory'],
  bar: look['bar-highlight'],
});

export const themes = THEMES.map((theme) => {
  const look = { ...SHARED, ...theme.look };
  return { fontUrl: INTER, ...theme, look, tokens: tokensOf(look) };
});

// A webinar's theme. The first one when it has none, or one that's gone.
export const getTheme = (id) => themes.find((t) => t.id === id) ?? themes[0];

// The best match for a topic (the category answer). No topic, "Other" or
// one no theme lists: the first theme.
export const recommendedThemeId = (category) =>
  (themes.find((t) => t.topics.includes(String(category ?? '').trim())) ?? themes[0]).id;

// Adds a theme's Google Fonts to the page once
export function loadThemeFont(theme) {
  const url = theme?.fontUrl;
  if (!url || document.querySelector(`link[href="${url}"]`)) return;
  const link = document.createElement('link');
  link.rel = 'stylesheet';
  link.href = url;
  document.head.appendChild(link);
}
