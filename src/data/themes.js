// ------------------------------------------------------------
// The landing page's design. There's one for now, used by every webinar,
// whatever its topic (and whatever style an older webinar was saved with).
//
// The landing page's own colours and spacing are in SimpleDesign.css.
// The tokens here become --sd-<name> variables, for what goes with it:
// the thank you page (ThankYouDesign) and the sign-up pop-up.
//
// To offer more than one later: add it to `themes`, look ids up in
// getTheme, and give SimpleDesign.css a set of variables for it.
// ------------------------------------------------------------
const INTER =
  'https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700;800;900&display=swap';
const INTER_STACK = "'Inter', system-ui, -apple-system, 'Segoe UI', Roboto, sans-serif";

const typeScale = {
  display: INTER_STACK,
  body: INTER_STACK,
  tracking: '-0.02em',
  h1: '32px',
  'h1-wide': '52px',
  'h1-leading': '1.12',
};

export const themes = [
  {
    id: 'herbal',
    fontUrl: INTER,
    tokens: {
      ...typeScale,
      'hero-bg': 'linear-gradient(180deg, #e9ead0 0%, #f8f6ec 520px)',
      'hero-text': '#22281a',
      'hero-muted': '#525843',
      accent: '#4a6a2a', // olive green
      'accent-text': '#ffffff',
      page: '#f8f6ec',
      text: '#22281a',
      muted: '#525843',
      soft: '#eff1dd',
      'soft-text': '#6f5410', // dark gold, labels
      line: '#e3e3cb',
      icon: '#4a6a2a',
      'card-bg': '#ffffff',
      'card-border': '1px solid #e3e3cb',
      radius: '12px',
      'button-radius': '8px',
      'chip-radius': '10px',
      'display-weight': '800',
      // Section strips
      'band-soft': 'linear-gradient(180deg, #ecedd5 0%, #f2f2e2 100%)',
      'band-deep': 'radial-gradient(ellipse 70% 120% at 50% 0%, #5b7a34 0%, #445e25 60%, #36491c 100%)',
      'band-deep-text': '#f8f4e2',
      'band-ivory': '#fffdf6',
      highlight: '#b8861b', // gold: step numbers, stats
      bar: '#ffd27a', // the urgency bar's highlight
    },
  },
];

// Every webinar gets the one design. Takes the saved id, so callers don't
// change when there's more than one.
export const getTheme = () => themes[0];

// The design a new webinar is saved with
export const recommendedThemeId = () => themes[0].id;

// Adds a theme's Google Fonts to the page once
export function loadThemeFont(theme) {
  const url = theme?.fontUrl;
  if (!url || document.querySelector(`link[href="${url}"]`)) return;
  const link = document.createElement('link');
  link.rel = 'stylesheet';
  link.href = url;
  document.head.appendChild(link);
}
