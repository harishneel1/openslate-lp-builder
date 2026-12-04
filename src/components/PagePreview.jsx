import { useEffect, useRef } from 'react';
import { CalendarDays, Clock, Globe, Video, Check, Users } from 'lucide-react';
import PreviewFrame from './PreviewFrame';
import { landingSections, defaultCtaLabel } from '../data/webinarQuestions';
import { learnHeadingOf } from '../data/buildPageJson';
import { numbersOf, qualificationsOf } from '../data/hostStats';
import { initials } from '../utils/initials';
import googleIcon from '../assets/google-g.svg';
import './PagePreview.css';
import { withHighlight } from '../utils/highlight';

const isFilled = (v) =>
  Array.isArray(v) ? v.length > 0 : String(v ?? '').trim() !== '';


// Lists (learnings, pain points...) only count entries whose main field is filled
const filledItems = (list, key) =>
  Array.isArray(list) ? list.filter((item) => isFilled(item?.[key])) : [];

function formatDate(value) {
  const d = new Date(value);
  return Number.isNaN(d.getTime())
    ? value
    : d.toLocaleDateString('en-IN', { weekday: 'short', day: 'numeric', month: 'short' });
}

function whenText(a) {
  const date = isFilled(a.date) ? formatDate(a.date) : '';
  const time = [a.time, a.timeZone].filter(isFilled).join(' ');
  return [date, time].filter(Boolean).join(' at ');
}

// Their own text if they changed it, otherwise the Free/Paid default
const buttonLabel = (a) => String(a.ctaLabel ?? '').trim() || defaultCtaLabel(a.pricing);

// ------------------------------------------------------------
// One renderer per landing section. Returns null when there is
// nothing to show yet, and the section shows a placeholder instead.
// ------------------------------------------------------------
function renderHero(a) {
  if (!isFilled(a.headline)) return null;
  return (
    <>
      <h1 className="pv__headline">{withHighlight(a.headline, a.headlineHighlight, 'pv__mark')}</h1>
      {isFilled(a.subheadline) && <p className="pv__sub">{a.subheadline}</p>}
    </>
  );
}

function renderEvent(a) {
  const when = whenText(a);
  const chips = [
    when && { icon: CalendarDays, text: when },
    isFilled(a.duration) && { icon: Clock, text: a.duration },
    isFilled(a.language) && { icon: Globe, text: a.language },
    isFilled(a.format) && { icon: Video, text: a.format },
    Number(a.seatLimit) > 0 && { icon: Users, text: `${a.seatLimit} seats` },
  ].filter(Boolean);

  if (!chips.length) return null;
  return (
    <div className="pv__chips">
      {chips.map(({ icon: Icon, text }) => (
        <span key={text} className="pv__chip">
          <Icon size={13} /> {text}
        </span>
      ))}
    </div>
  );
}

function renderCta(a) {
  if (!isFilled(a.pricing)) return null;
  const showPrice = a.pricing === 'Paid' && isFilled(a.price);
  return (
    <div className="pv__cta">
      {showPrice && (
        <p className="pv__price">
          ₹{a.price}
                              {Number(a.oldPrice) > Number(a.price) && <s>₹{a.oldPrice}</s>}
        </p>
      )}
      <span className="pv__button">{buttonLabel(a)}</span>
    </div>
  );
}

function renderPain(a) {
  const items = filledItems(a.painPoints, 'text');
  if (!items.length) return null;
  return (
    <>
      <h2 className="pv__h2">Does this sound familiar?</h2>
      <div className="pv__stack">
        {items.map((item, i) => (
          <div key={i} className="pv__card">{item.text}</div>
        ))}
      </div>
    </>
  );
}

function renderTurn(a) {
  // The two boxes, or the three lines older webinars saved
  const lines = (isFilled(a.turnText) || isFilled(a.turnLast)
    ? [a.turnText, a.turnLast]
    : [a.turnLine1, a.turnLine2, a.turnLine3]
  ).filter(isFilled);
  if (!lines.length) return null;
  return (
    <div className="pv__turn">
      {lines.map((line, i) => (
        <p key={i} className={i === lines.length - 1 ? 'pv__turn-last' : ''}>{line}</p>
      ))}
    </div>
  );
}

function renderLearn(a) {
  const items = filledItems(a.learnings, 'title');
  if (!items.length) return null;
  return (
    <>
      <h2 className="pv__h2">{learnHeadingOf(a)}</h2>
      <ul className="pv__list">
        {items.map((item, i) => (
          <li key={i} className="pv__item">
            <span className="pv__step">{i + 1}</span>
            <div>
              <strong>{item.title}</strong>
              {isFilled(item.description) && <p className="pv__muted">{item.description}</p>}
            </div>
          </li>
        ))}
      </ul>
    </>
  );
}

function renderHost(a) {
  if (![a.hostName, a.hostRole, a.hostBio].some(isFilled)) return null;
  const initial = String(a.hostName ?? '').trim().charAt(0).toUpperCase();
  return (
    <>
      <h2 className="pv__h2">Your host</h2>
      {/* Wrapper lets desktop put the photo beside the bio */}
      <div className="pv__host-grid">
        <div className="pv__host">
          {isFilled(a.hostPhoto) ? (
            <img className="pv__avatar" src={a.hostPhoto} alt="" />
          ) : (
            <div className="pv__avatar">{initial}</div>
          )}
          <div>
            {isFilled(a.hostName) && <strong>{a.hostName}</strong>}
            {isFilled(a.hostRole) && <p className="pv__muted">{a.hostRole}</p>}
          </div>
        </div>
        {qualificationsOf(a).length > 0 && (
          <div className="pv__chips">
            {qualificationsOf(a).map((c) => (
              <span key={c} className="pv__chip">{c}</span>
            ))}
          </div>
        )}
        {numbersOf(a).length > 0 && (
          <div className="pv__stats">
            {numbersOf(a).map((n) => (
              <span key={`${n.value}-${n.label}`}>
                <strong>{n.value}</strong> {n.label}
              </span>
            ))}
          </div>
        )}
        {isFilled(a.hostBio) && <p className="pv__bio">{a.hostBio}</p>}
      </div>
    </>
  );
}

// Reviewer's picture: their photo → Google icon → initials → nothing
function ReviewerPicture({ review }) {
  if (isFilled(review.photo)) {
    return <img className="pv__reviewer-photo" src={review.photo} alt="" />;
  }
  if (review.source === 'google') {
    return (
      <span className="pv__reviewer-photo pv__reviewer-photo--icon">
        <img src={googleIcon} alt="Google review" />
      </span>
    );
  }
  const letters = initials(review.name);
  return letters ? <span className="pv__reviewer-photo pv__reviewer-initials">{letters}</span> : null;
}

function renderProof(a) {
  const items = filledItems(a.testimonials, 'quote');
  if (!items.length) return null;
  return (
    <>
      <h2 className="pv__h2">What people say</h2>
      <div className="pv__stack">
        {items.map((t, i) => (
          <div key={i} className="pv__card">
            <p>“{t.quote}”</p>
            <div className="pv__reviewer">
              <ReviewerPicture review={t} />
              <div>
                <p className="pv__muted">{[t.name, t.from].filter(isFilled).join(', ')}</p>
                {isFilled(t.before) && isFilled(t.after) && (
                  <p className="pv__muted">{t.before} → now: {t.after}</p>
                )}
              </div>
            </div>
          </div>
        ))}
      </div>
    </>
  );
}

function renderBonuses(a) {
  const items = filledItems(a.bonuses, 'title');
  if (!items.length) return null;
  return (
    <>
      <h2 className="pv__h2">{a.format === 'Pre-recorded' ? 'What you get' : 'Join live and get these'}</h2>
      <ul className="pv__list">
        {items.map((item, i) => (
          <li key={i} className="pv__item">
            <Check size={15} className="pv__check" />
            <div>{item.title}</div>
          </li>
        ))}
      </ul>
    </>
  );
}

function renderFaq(a) {
  const items = filledItems(a.faqs, 'question');
  if (!items.length) return null;
  return (
    <>
      <h2 className="pv__h2">Common questions</h2>
      <div className="pv__stack">
        {items.map((f, i) => (
          <div key={i} className="pv__card">
            <strong>{f.question}</strong>
            {isFilled(f.answer) && <p className="pv__muted">{f.answer}</p>}
          </div>
        ))}
      </div>
    </>
  );
}

// Built automatically from event details + price
function renderFinalCta(a) {
  if (!isFilled(a.pricing)) return null;
  const when = whenText(a);
  return (
    <div className="pv__cta">
      <h2 className="pv__h2">Save your seat</h2>
      {when && <p className="pv__muted">{when}</p>}
      <span className="pv__button">{buttonLabel(a)}</span>
    </div>
  );
}

const RENDERERS = {
  hero: renderHero,
  event: renderEvent,
  cta: renderCta,
  pain: renderPain,
  turn: renderTurn,
  learn: renderLearn,
  host: renderHost,
  proof: renderProof,
  bonuses: renderBonuses,
  faq: renderFaq,
  finalCta: renderFinalCta,
};

// Which skeleton shape each unfilled section shows
const PLACEHOLDERS = {
  hero: 'hero',
  cta: 'button',
  finalCta: 'button',
  pain: 'list',
  learn: 'list',
  proof: 'list',
  bonuses: 'list',
  faq: 'list',
};

// Headline, event details and price sit together in one top band
const heroSections = landingSections.filter((s) => s.themeSection === 'hero');
const otherSections = landingSections.filter((s) => s.themeSection !== 'hero');


function Placeholder({ name, variant }) {
  return (
    <div className="pv__placeholder">
      <span className="pv__placeholder-name">{name}</span>
      {variant === 'hero' && (
        <>
          <div className="pv__bar pv__bar--xl" />
          <div className="pv__bar pv__bar--xl pv__bar--short" />
          <div className="pv__bar" />
        </>
      )}
      {variant === 'button' && <div className="pv__bar pv__bar--button" />}
      {variant === 'list' && (
        <div className="pv__bar-grid">
          {[0, 1, 2].map((i) => (
            <div key={i} className="pv__bar-card">
              <div className="pv__bar" />
              <div className="pv__bar pv__bar--short" />
            </div>
          ))}
        </div>
      )}
      {!variant && (
        <>
          <div className="pv__bar" />
          <div className="pv__bar pv__bar--short" />
        </>
      )}
    </div>
  );
}

export default function PagePreview({ answers, currentSection, mode = 'mobile', onModeChange }) {  
  const screenRef = useRef(null);
  const sectionRefs = useRef({});

  // Scroll the preview (not the whole app) to the section being worked on.
  // Runs again when switching Desktop/Mobile, since the layout changes.
  useEffect(() => {
    const screen = screenRef.current;
    const el = sectionRefs.current[currentSection];
    if (!screen || !el) return;
    const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    screen.scrollTo({ top: Math.max(el.offsetTop - 24, 0), behavior: reduceMotion ? 'auto' : 'smooth' });
  }, [currentSection, mode]);

  const renderSection = (s) => {
    const content = RENDERERS[s.id](answers);
    return (
      <section
        key={s.id}
        data-section={s.id}
        ref={(el) => {
          sectionRefs.current[s.id] = el;
        }}
        className={[
          'pv__section',
          `pv__section--${s.themeSection}`,
          s.id === currentSection && 'pv__section--current',
        ].filter(Boolean).join(' ')}
      >
        {content ?? <Placeholder name={s.name} variant={PLACEHOLDERS[s.id]} />}
      </section>
    );
  };

  return (
    <PreviewFrame
      mode={mode}
      onModeChange={onModeChange}
      caption="Page outline"
      note="Shows where your content goes. You'll choose a design after this."
      screenRef={screenRef}
    >
      <div className="pv__heroband">{heroSections.map(renderSection)}</div>
      {otherSections.map(renderSection)}
    </PreviewFrame>
  );
}