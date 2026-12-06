import { useEffect, useRef, useState } from 'react';
import './SimpleDesign.css';
import { loadThemeFont } from '../../data/themes';
import { initials } from '../../utils/initials';
import { withHighlight, withBold } from '../../utils/highlight';
import useSignupLoop from '../../utils/useSignupLoop';
import { seatPlan, seatsAfter, SAMPLE_NAMES, POPUP_TIMING } from '../../data/urgency';

// One renderer for every theme. Renders ONLY from the page JSON
// (buildPageJson); the look comes from the theme (themes.js).
//
// The markup and styles follow Sudharsan's page (the hand-built yoga /
// Ayurveda page) section by section. SimpleDesign.css is that page's
// stylesheet, scoped under .lp, with its seven themes picked by
// data-theme (heritage, herbal, calm, rose, professional, creative, bold:
// the same ids as themes.js). The outer .sd is the size container, so
// the phone preview gets the phone layout.
//
//   top bar → hero → problems → not your fault → steps → teacher
//   → reviews → bonuses → FAQ → final call to action → bar at the bottom
// A section with nothing in it is left out.

const formatPrice = (n) => `₹${Number(n).toLocaleString('en-IN')}`;

// Old theme tokens → --sd-* variables, still used by the sign-up pop-up
const themeStyle = (theme) =>
  Object.fromEntries(Object.entries(theme.tokens).map(([key, value]) => [`--sd-${key}`, value]));

// The serif for the teacher's name, as on Sudharsan's page
const FRAUNCES = 'https://fonts.googleapis.com/css2?family=Fraunces:opsz,wght@9..144,600&display=swap';

// Loads a theme's Google Fonts (and the serif) once
function useFonts(theme) {
  useEffect(() => {
    loadThemeFont(theme);
    if (!document.querySelector(`link[href="${FRAUNCES}"]`)) {
      const link = document.createElement('link');
      link.rel = 'stylesheet';
      link.href = FRAUNCES;
      document.head.appendChild(link);
    }
  }, [theme]);
}

const isPaidOf = (pricing) => pricing.type === 'paid' && pricing.price !== null;

// The line under each sign-up button, with his small accent-colour icons
//   paid + guarantee:  [lock] Secure payment · [shield] 100% money-back guarantee
//   paid:              [lock] Secure payment · [shield] Instant confirmation
//   free:              [shield] Free to join · [shield] Instant confirmation
const LockIcon = () => (
  <svg className="trust-icon" viewBox="0 0 24 24" aria-hidden="true">
    <path d="M7.6 10.5V7.8a4.4 4.4 0 0 1 8.8 0v2.7" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" />
    <rect x="4.6" y="10" width="14.8" height="11.2" rx="2.6" fill="currentColor" />
    <circle cx="12" cy="15.4" r="1.7" fill="#fff" />
  </svg>
);
const ShieldIcon = () => (
  <svg className="trust-icon" viewBox="0 0 24 24" aria-hidden="true">
    <path d="M12 2.2 4.2 5.3v6.1c0 4.8 3.3 8.8 7.8 10.4 4.5-1.6 7.8-5.6 7.8-10.4V5.3z" fill="currentColor" />
    <path d="M8.4 12.1l2.5 2.5 4.8-5" fill="none" stroke="#fff" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
  </svg>
);

function TrustLine({ pricing, className }) {
  const paid = isPaidOf(pricing);
  const first = paid ? [<LockIcon key="i" />, 'Secure payment'] : [<ShieldIcon key="i" />, 'Free to join'];
  const second = paid && pricing.guarantee ? '100% money-back guarantee' : 'Instant confirmation';
  return (
    <div className={`${className} trust-line`}>
      <span className="trust-item">{first}</span>
      <span className="trust-dot" aria-hidden="true" />
      <span className="trust-item">
        <ShieldIcon />
        {second}
      </span>
    </div>
  );
}

// The sign-up button: a link on a live page, just the look in previews
function CtaButton({ signupHref, className, children, buttonRef }) {
  return signupHref ? (
    <a ref={buttonRef} className={className} href={signupHref}>
      {children}
    </a>
  ) : (
    <span ref={buttonRef} className={className}>
      {children}
    </span>
  );
}

// "Reserve my seat for ₹49 →" on paid pages, the plain label otherwise
function ButtonLabel({ pricing }) {
  return (
    <>
      {pricing.ctaLabel}
      {isPaidOf(pricing) && <> for {formatPrice(pricing.price)}</>} <span aria-hidden="true">→</span>
    </>
  );
}

// ---------- Small icons for the detail chips (from Sudharsan's page) ----------
const ICON = {
  Date: (
    <>
      <rect x="3.5" y="5" width="17" height="15" rx="2" />
      <path d="M3.5 10h17M8 3v4M16 3v4" />
    </>
  ),
  Time: (
    <>
      <circle cx="12" cy="12" r="8.5" />
      <path d="M12 7.5V12l3 2" />
    </>
  ),
  Duration: <path d="M7 3h10M7 21h10M8 3c0 5 8 5 8 9s-8 4-8 9M16 3c0 5-8 5-8 9s8 4 8 9" />,
  Where: (
    <>
      <rect x="3" y="4.5" width="18" height="12" rx="1.5" />
      <path d="M8 20.5h8M12 16.5v4" />
    </>
  ),
  Language: (
    <>
      <path d="M4.5 5.5h15v10h-8l-4.5 3.5v-3.5h-2.5z" />
      <path d="M8.5 9.5h7M8.5 12h4.5" />
    </>
  ),
};

// Date, Time, Duration/Where, Language as small chips with icons
function DetailChips({ chips, className = '' }) {
  const shown = chips.filter((c) => c.value);
  if (!shown.length) return null;
  return (
    <div className={`event-details ${className}`}>
      {shown.map((c) => (
        <div key={c.label} className="final-cta-detail">
          <span className="final-cta-detail-icon" aria-hidden="true">
            <svg
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.8"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              {ICON[c.label]}
            </svg>
          </span>
          <span className="final-cta-detail-label">{c.label}</span>
          <span className="final-cta-detail-value">{c.value}</span>
        </div>
      ))}
    </div>
  );
}

// '90 min' → '90 Minutes', for the Duration chip
const durationChip = (v) =>
  v ? String(v).replace(/\bmin\b\.?$/i, 'Minutes').replace(/\b([a-z])/g, (c) => c.toUpperCase()) : null;

// ---------- Top bar ----------
// Seats only when "Show seats left" is on (Create urgency step).
// seats: { claimed, total } worked out in SimpleDesign, or null
function TopBar({ urgency, event, seats }) {
  if (!urgency.when) return null;
  return (
    <div className="top-status-bar">
      <div className="top-status-content">
        <div className="status-live">
          <span className="live-indicator" />
          {event.isLive ? 'LIVE ON ZOOM' : 'WEBINAR'}
        </div>
        <div className="status-session">
          Next Session: <strong>{urgency.when}</strong>
        </div>
        {seats ? (
          <div className="status-seats">
            <strong>{seats.claimed}</strong> seats claimed of <strong>{seats.total}</strong>
          </div>
        ) : (
          <div className="status-seats" aria-hidden="true" />
        )}
      </div>
    </div>
  );
}

// ---------- Hero ----------
function Hero({ hero, event, pricing, signupHref, heroCtaRef }) {
  return (
    <section className="hero">
      <div className="hero-content">
        {hero.eyebrow && (
          <div className="hero-badges-container">
            <div className="hero-badge">{hero.eyebrow}</div>
          </div>
        )}
        <h1 className="hero-title">{withHighlight(hero.title, hero.highlight, 'gradient-text')}</h1>
        {hero.subtitle && <p className="hero-subtitle">{hero.subtitle}</p>}

        <DetailChips
          chips={[
            { label: 'Date', value: event.date },
            { label: 'Time', value: event.time },
            { label: 'Duration', value: durationChip(event.duration) },
            { label: 'Language', value: event.language },
          ]}
        />

        <div className="hero-cta-section">
          <div className="cta-stack">
            <CtaButton signupHref={signupHref} className="hero-cta-button" buttonRef={heroCtaRef}>
              <ButtonLabel pricing={pricing} />
            </CtaButton>
            <TrustLine pricing={pricing} className="hero-cta-subtext" />
          </div>
        </div>
      </div>
    </section>
  );
}

// ---------- Does this sound familiar? (numbered 01, 02… by the stylesheet) ----------
function Pain({ pain }) {
  if (!pain.items.length) return null;
  return (
    <section className="pain-section band band-soft">
      <div className="section-header">
        <h2 className="section-title">{pain.title}</h2>
      </div>
      <div className="pain-panel">
        {pain.items.map((item, i) => (
          <div key={i} className="pain-cell">
            <p className="pain-cell-text">{withBold(item, pain.bold?.[i], 'pain-key')}</p>
          </div>
        ))}
      </div>
    </section>
  );
}

// ---------- It's not your fault (deep band, gold rule, punchline) ----------
function Turn({ turn }) {
  if (!turn.lines.length) return null;
  const setup = turn.lines.length > 1 ? turn.lines.slice(0, -1) : [];
  const punch = turn.lines[turn.lines.length - 1];
  return (
    <section className="turn-band band band-deep">
      <div className="turn-text">
        {setup.length > 0 && (
          <>
            <p className="turn-setup">
              {setup.map((line, i) => (
                <span key={i}>{i > 0 ? ' ' : ''}{line}</span>
              ))}
            </p>
            <span className="turn-rule" aria-hidden="true" />
          </>
        )}
        <p className="turn-punch">{punch}</p>
      </div>
    </section>
  );
}

// ---------- The steps: a timeline that fills in as they scroll ----------
function Steps({ pillars }) {
  const blockRef = useRef(null);
  const [reached, setReached] = useState(0); // how many steps are lit
  const [fill, setFill] = useState(0); // px of the gold line

  useEffect(() => {
    const block = blockRef.current;
    if (!block || typeof IntersectionObserver === 'undefined') return undefined;
    const items = [...block.querySelectorAll('.outcome-item')];
    const seen = new Set();
    const io = new IntersectionObserver(
      (entries) => {
        entries.forEach((e) => e.isIntersecting && seen.add(items.indexOf(e.target)));
        const count = seen.size ? Math.max(...seen) + 1 : 0;
        setReached(count);
        const last = items[count - 1]?.querySelector('.outcome-check');
        if (last) setFill(last.offsetTop + last.offsetHeight / 2);
      },
      { rootMargin: '0px 0px -35% 0px' }
    );
    items.forEach((el) => io.observe(el));
    return () => io.disconnect();
  }, [pillars.items.length]);

  if (!pillars.items.length) return null;
  return (
    <section className="learn-section band band-ivory">
      <div className="section-header">
        <h2 className="section-title">{pillars.title}</h2>
      </div>
      <div className="method-block outcomes-list" ref={blockRef}>
        <div className="method-fill" aria-hidden="true" style={{ height: fill }} />
        {pillars.items.map((item, i) => (
          <div key={i} className={`outcome-item ${i < reached ? 'is-active' : ''}`}>
            <span className="outcome-check">{i + 1}</span>
            <div className="outcome-body">
              <span className="outcome-step" />
              <h3 className="outcome-title">{item.title}</h3>
              {item.description && <p className="outcome-desc">{item.description}</p>}
            </div>
          </div>
        ))}
      </div>
    </section>
  );
}

// ---------- Meet your teacher ----------
function Teacher({ instructor }) {
  if (!instructor.name && !instructor.paragraphs.length) return null;
  return (
    <section className="instructor-section">
      <div className="teacher-layout">
        <div className="teacher-left">
          {instructor.photo ? (
            <img className="teacher-photo" src={instructor.photo} alt={instructor.name} />
          ) : (
            <div className="teacher-photo lp-photo-initials" aria-hidden="true">
              {initials(instructor.name)}
            </div>
          )}
          {instructor.credentials.length > 0 && (
            <ul className="teacher-creds">
              {instructor.credentials.map((c) => (
                <li key={c}>
                  <span className="cred-mark lp-cred-mark" aria-hidden="true" />
                  <span>{c}</span>
                </li>
              ))}
            </ul>
          )}
        </div>

        <div className="teacher-right">
          <div className="teacher-head">
            <h2 className="teacher-name">
              <span className="teacher-eyebrow">
                Meet Your Teacher<span className="visually-hidden">:</span>
              </span>{' '}
              <span className="teacher-name-text">{instructor.name}</span>
            </h2>
            {instructor.role && <p className="teacher-role-line">{instructor.role}</p>}
          </div>

          {instructor.stats.length > 0 && (
            <div className="teacher-stats">
              {instructor.stats.map((s) => (
                <div key={`${s.value}-${s.label}`} className="teacher-stat">
                  <span className="teacher-stat-num">{s.value}</span>
                  <span className="teacher-stat-label">{s.label}</span>
                </div>
              ))}
            </div>
          )}

          {instructor.paragraphs.length > 0 && (
            <div className="teacher-story">
              {instructor.paragraphs.map((p, i) => (
                <p key={i}>{p}</p>
              ))}
              {instructor.name && (
                <p className="teacher-signoff">
                  - {instructor.name}
                  {instructor.role && (
                    <>
                      , <span className="teacher-signoff-role">{instructor.role}</span>
                    </>
                  )}
                </p>
              )}
            </div>
          )}
        </div>
      </div>
    </section>
  );
}

// ---------- Reviews: centred cards, photo, name, before → now, quote ----------
function Reviews({ testimonials }) {
  if (!testimonials.items.length) return null;
  return (
    <section className="testimonials-section band band-soft band-pattern">
      <div className="section-header">
        <h2 className="section-title">{testimonials.title}</h2>
      </div>
      <div className="tz-list">
        {testimonials.items.map((t, i) => (
          <article key={i} className="tz-card">
            {t.photo ? (
              <img className="tz-avatar" src={t.photo} alt="" />
            ) : (
              <span className="tz-avatar" aria-hidden="true">
                {initials(t.name)}
              </span>
            )}
            {t.name && <h3 className="tz-name">{t.name}</h3>}
            {t.before && t.after ? (
              <p className="tz-change">
                <span className="tz-before">{t.before}</span> <span className="tz-arrow" aria-hidden="true">→</span>
                <span className="visually-hidden">, now:</span> <span className="tz-after">{t.after}</span>
              </p>
            ) : (
              t.from && <p className="tz-change">{t.from}</p>
            )}
            <p className="tz-quote">“{t.quote}”</p>
          </article>
        ))}
      </div>
    </section>
  );
}

// ---------- Bonuses: "Bonus 01", "Bonus 02"… (numbered by the stylesheet) ----------
function Bonuses({ bonuses }) {
  if (!bonuses.items.length) return null;
  return (
    <section className="offer-section">
      <div className="section-header">
        <h2 className="section-title">{bonuses.title}</h2>
        {bonuses.subtitle && <p className="section-subtitle">{bonuses.subtitle}</p>}
      </div>
      <ol className="offer-panel">
        {bonuses.items.map((item, i) => (
          <li key={i} className="offer-bonus">
            <span className="offer-bonus-text">{item}</span>
          </li>
        ))}
      </ol>
    </section>
  );
}

// ---------- FAQ: the first one starts open ----------
function Faq({ faq }) {
  const [open, setOpen] = useState(0);
  if (!faq.items.length) return null;
  return (
    <section className="faq-section band band-ivory">
      <div className="section-header">
        <h2 className="section-title">Frequently Asked Questions</h2>
      </div>
      <div className="faq-container">
        {faq.items.map((f, i) => {
          const isOpen = open === i;
          const toggle = () => setOpen(isOpen ? -1 : i);
          return (
            <div key={i} className={`faq-item ${isOpen ? 'active' : ''}`}>
              <div
                className="faq-question"
                role="button"
                tabIndex={0}
                aria-expanded={isOpen}
                onClick={toggle}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    toggle();
                  }
                }}
              >
                <h3 className="faq-question-text">{f.question}</h3>
                <span className="faq-icon" aria-hidden="true" />
              </div>
              <div className="faq-answer">
                {f.answer && <p className="faq-answer-text">{f.answer}</p>}
              </div>
            </div>
          );
        })}
      </div>
    </section>
  );
}

// ---------- Final call to action ----------
function FinalCta({ finalCta, event, pricing, signupHref }) {
  return (
    <section className="final-cta band band-soft band-pattern">
      <div className="final-cta-content">
        <h2 className="final-cta-title">{withHighlight(finalCta.title, finalCta.highlight, 'gradient-text')}</h2>
        <DetailChips
          className="final-cta-chips"
          chips={[
            { label: 'Date', value: event.date },
            { label: 'Time', value: event.time },
            { label: 'Where', value: event.isLive ? 'Live on Zoom' : 'Online' },
            { label: 'Language', value: event.language },
          ]}
        />
        <div className="cta-stack">
          <CtaButton signupHref={signupHref} className="final-cta-button">
            <ButtonLabel pricing={pricing} />
          </CtaButton>
          <TrustLine pricing={pricing} className="final-cta-price" />
        </div>
      </div>
    </section>
  );
}

// ---------- Bar at the bottom: shows once the hero button scrolls away ----------
function StickyBar({ urgency, pricing, signupHref, heroCtaRef }) {
  const [visible, setVisible] = useState(false);
  useEffect(() => {
    const cta = heroCtaRef.current;
    if (!cta || typeof IntersectionObserver === 'undefined') return undefined;
    const io = new IntersectionObserver(([e]) => setVisible(!e.isIntersecting && e.boundingClientRect.top < 0));
    io.observe(cta);
    return () => io.disconnect();
  }, [heroCtaRef]);

  const isPaid = isPaidOf(pricing);
  return (
    <div className={`sticky-bottom-bar ${visible ? 'visible' : ''}`}>
      <div className="container">
        <div className="sticky-bar-content">
          {urgency.when && (
            <div className="sticky-bar-left">
              <span className="sticky-bar-text">
                <strong>
                  {urgency.label ? `${urgency.label.toUpperCase()} ` : ''}
                  {urgency.when}
                </strong>
              </span>
            </div>
          )}
          <div className="sticky-bar-right">
            <div className="sticky-bar-price">
              {isPaid ? (
                <>
                  {pricing.oldPrice !== null && <span className="sticky-price-old">{formatPrice(pricing.oldPrice)}</span>}
                  <span className="sticky-price-current">{formatPrice(pricing.price)}</span>
                </>
              ) : (
                <span className="sticky-price-current">Free</span>
              )}
            </div>
            <CtaButton signupHref={signupHref} className="sticky-bar-button">
              {pricing.ctaLabel} <span aria-hidden="true">→</span>
            </CtaButton>
          </div>
        </div>
      </div>
    </div>
  );
}

// ---------- Sign-up pop-up (bottom left) ----------
// "Priya just signed up" / "20 seats left". One at a time: 2s after load,
// 5s on screen, 10s gap (useSignupLoop). It waits while it would cover the
// hero button. Timing lives in data/urgency.js (POPUP_TIMING), so the
// Create urgency screen describes exactly this.
const TOAST = POPUP_TIMING;

function ago(ms, now = Date.now()) {
  const mins = Math.max(1, Math.round((now - ms) / 60_000));
  if (mins < 60) return `${mins} min ago`;
  const hours = Math.floor(mins / 60);
  if (hours < 24) return `${hours} hr ago`;
  const days = Math.floor(hours / 24);
  return `${days} day${days === 1 ? '' : 's'} ago`;
}

function coversHeroButton(toast, heroCta) {
  if (!toast || !heroCta) return false;
  const c = heroCta.getBoundingClientRect();
  const t = toast.getBoundingClientRect();
  const pad = 8;
  return t.top < c.bottom + pad && t.bottom > c.top - pad && t.left < c.right && t.right > c.left;
}

function SignupToast({ toastRef, person, sub, shown }) {
  const first = String(person?.name ?? '').trim().split(/\s+/)[0] || 'Someone';
  return (
    <div ref={toastRef} className={`sd__toast ${shown ? 'sd__toast--shown' : ''}`} aria-hidden="true">
      <span className="sd__toast-avatar">{first.charAt(0).toUpperCase()}</span>
      <div className="sd__toast-body">
        <p className="sd__toast-line">
          <strong>{first}</strong> just signed up
        </p>
        <p className="sd__toast-time">{sub}</p>
      </div>
    </div>
  );
}

// signupHref: where the sign-up buttons go (a published webinar's link
// that hasn't ended), or null for buttons that are only shown.
// seatsTaken: how many have signed up (published pages), or null.
// recentSignups: real registrations [{ name, registeredAt }], newest first.
// popups: false turns the sign-up pop-ups off (small thumbnails).
//
// PROTOTYPE ONLY: with no real sign-ups yet, the seats and pop-ups use
// sample numbers (data/urgency.js): 80 of 100 claimed, then each pop-up
// takes one seat, so the bar and the pop-ups always agree. Before launch
// the backend passes real seatsTaken and recentSignups instead.
export default function SimpleDesign({ page, theme, signupHref = null, seatsTaken = null, recentSignups = [], popups = true }) {
  useFonts(theme);
  const heroCtaRef = useRef(null);
  const toastRef = useRef(null);

  const limit = page.event.seatLimit;
  const realSeats = Number.isFinite(seatsTaken) && seatsTaken > 0;
  const realPeople = recentSignups.length > 0;
  const plan = limit && !realSeats ? seatPlan(limit) : null;
  const people = realPeople ? recentSignups : SAMPLE_NAMES.map((name) => ({ name }));
  const total = realPeople ? recentSignups.length : plan ? plan.popups : SAMPLE_NAMES.length;

  const popupsOn = popups && page.urgency.popups !== false && total > 0;
  const loop = useSignupLoop({
    enabled: popupsOn,
    total,
    ...TOAST,
    canShow: () => !coversHeroButton(toastRef.current, heroCtaRef.current),
  });

  // Hide the pop-up if scrolling brings the hero button under it
  useEffect(() => {
    const onScroll = () => {
      if (coversHeroButton(toastRef.current, heroCtaRef.current)) loop.hide();
    };
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const seats = !limit
    ? null
    : realSeats
      ? { claimed: Math.min(seatsTaken, limit), left: Math.max(0, limit - seatsTaken), total: limit }
      : { ...seatsAfter(plan, loop.count), total: limit };

  const person = people[Math.max(0, loop.count - 1) % people.length];
  const sub = seats
    ? `${seats.left} seat${seats.left === 1 ? '' : 's'} left`
    : person?.registeredAt
      ? ago(person.registeredAt)
      : 'just now';

  return (
    <div className="sd" style={themeStyle(theme)}>
      <div className="lp" data-theme={theme.id}>
        <TopBar urgency={page.urgency} event={page.event} seats={seats} />
        <div className="container">
          <Hero {...page} signupHref={signupHref} heroCtaRef={heroCtaRef} />
          <Pain pain={page.pain} />
          <Turn turn={page.turn} />
          <Steps pillars={page.pillars} />
          <Teacher instructor={page.instructor} />
          <Reviews testimonials={page.testimonials} />
          <Bonuses bonuses={page.bonuses} />
          <Faq faq={page.faq} />
          <FinalCta {...page} signupHref={signupHref} />
        </div>
        <div className="lp-sticky-wrap">
          <StickyBar urgency={page.urgency} pricing={page.pricing} signupHref={signupHref} heroCtaRef={heroCtaRef} />
        </div>
        {popupsOn && <SignupToast toastRef={toastRef} person={person} sub={sub} shown={loop.shown} />}
      </div>
    </div>
  );
}
