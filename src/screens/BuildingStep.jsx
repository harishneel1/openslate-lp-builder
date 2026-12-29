import { useEffect, useState } from 'react';
import { ArrowRight, Check, ExternalLink } from 'lucide-react';
import PageThumbnail from '../components/PageThumbnail';
import './QuestionFlow.css'; // reuses .flow__next and the flow-in animation
import './BuildingStep.css';

// Shown once, right after the last question of a page: their page "comes
// together" (a short checklist ticks off while the thumbnail sharpens),
// then it's revealed. The page itself opens the preview (new tab): it's
// always dimmed a little with "Open preview" in the middle, so it's clear
// it can be clicked. "Save & continue" goes back to the overview.
// page: 'landing' (default) or 'thank-you'.
// Both are in the webinar's theme (data/themes.js), which is changed in the
// landing page's edit mode, not here.

const PAGES = {
  landing: {
    name: 'landing page',
    next: 'Save & continue',
    steps: () => [
      'Putting your answers on the page',
      'Laying out your sections',
      'Setting up your sign-up card',
      'Making it work on phones',
    ],
  },
  'thank-you': {
    name: 'thank you page',
    next: 'Finish',
    steps: (answers) => [
      'Matching your landing page style',
      'Adding your webinar details',
      answers.groupApp === 'No group' ? 'Adding a note about the email' : 'Setting up your group button',
      'Making it work on phones',
    ],
  },
};

const STEP_MS = 700;     // one tick every 0.7s
const READY_PAUSE = 400; // short beat after the last tick, then the reveal (~3.2s in all)

const prefersReducedMotion = () =>
  typeof window !== 'undefined' &&
  window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

export default function BuildingStep({
  page = 'landing',
  answers,
  themeId,
  previewHref,
  onPreview,
  onContinue,
  nextLabel, // overrides the button's words (e.g. when the next page is already done)
}) {
  const { name, next } = PAGES[page] ?? PAGES.landing;
  // Fixed once it starts, so the list doesn't change mid-animation
  const [STEPS] = useState(() => (PAGES[page] ?? PAGES.landing).steps(answers));

  // Reduced motion: skip straight to the finished page
  const [skip] = useState(prefersReducedMotion);
  const [done, setDone] = useState(skip ? STEPS.length : 0); // how many steps are ticked
  const [ready, setReady] = useState(skip);

  useEffect(() => {
    if (skip) return undefined;
    const timers = STEPS.map((_, i) => setTimeout(() => setDone(i + 1), STEP_MS * (i + 1)));
    timers.push(setTimeout(() => setReady(true), STEP_MS * STEPS.length + READY_PAUSE));
    return () => timers.forEach(clearTimeout);
  }, [skip]); // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <div
      className={`building ${ready ? 'building--ready' : ''}`}
      style={{ '--building-progress': done / STEPS.length }}
    >
      <h1 className="building__title">
        {ready ? `Your ${name} is ready` : `Building your ${name}`}
      </h1>
      {!ready && <p className="building__text">This only takes a few seconds.</p>}

      {/* Their real page, blurred at first and sharpening with each tick.
          Once it's ready, the page itself is the way to preview it. */}
      {ready ? (
        <a
          className="building__shot building__shot--link"
          href={previewHref}
          target="_blank"
          rel="noopener"
          onClick={onPreview}
          aria-label={`Open your ${name} (opens in a new tab)`}
        >
          <PageThumbnail answers={answers} themeId={themeId} page={page} />
          {/* Always there: the page dimmed a little, "Open preview" in the middle */}
          <span className="building__overlay" aria-hidden="true">
            <span className="building__overlay-btn">
              <ExternalLink size={16} /> Open preview
            </span>
          </span>
        </a>
      ) : (
        <div className="building__shot">
          <PageThumbnail answers={answers} themeId={themeId} page={page} />
        </div>
      )}

      {ready ? (
        <div className="building__actions">
          {/* The way forward: back to the overview (Finish after the last page) */}
          <button type="button" className="flow__next building__continue" onClick={onContinue}>
            {nextLabel ?? next} <ArrowRight size={17} aria-hidden="true" />
          </button>
        </div>
      ) : (
        <ul className="building__steps" aria-hidden="true">
          {STEPS.map((label, i) => {
            const state = i < done ? 'done' : i === done ? 'current' : 'todo';
            return (
              <li key={label} className={`building__step building__step--${state}`}>
                <span className="building__mark">
                  {state === 'done' && <Check size={14} strokeWidth={3} />}
                </span>
                {label}
              </li>
            );
          })}
        </ul>
      )}

      {/* Tells screen readers when the page is ready */}
      <p className="building__sr" aria-live="polite">
        {ready ? `Your ${name} is ready.` : ''}
      </p>
    </div>
  );
}