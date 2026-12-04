import { useEffect, useRef, useState } from 'react';
import { ArrowRight, BadgeCheck, Check, ChevronDown, Lock, ShieldCheck } from 'lucide-react';
import './SimpleDesign.css';
import { loadThemeFont } from '../../data/themes';
import { initials } from '../../utils/initials';
import { withHighlight } from '../../utils/highlight';

// One renderer for every theme. Renders ONLY from the page JSON
// (buildPageJson); the look comes from the theme (themes.js).
// The real renderer will replace this.
//
// Section order follows Sudharsan's yoga page (the default for every niche):
//   urgency bar → hero → pain → turnaround → steps → teacher → reviews
//   → what they get → FAQ → final call to action → bar at the bottom
// A section with nothing in it is left out.

const formatPrice = (n) => `₹${Number(n).toLocaleString('en-IN')}`;

// Theme tokens → CSS variables: { accent: '#f4b223' } → { '--sd-accent': '#f4b223' }
const themeStyle = (theme) =>
  Object.fromEntries(Object.entries(theme.tokens).map(([key, value]) => [`--sd-${key}`, value]));

// Loads a theme's Google Fonts once; switching back doesn't reload them
function useThemeFont(theme) {
  useEffect(() => {
    loadThemeFont(theme);
  }, [theme]);
}

const isPaidOf = (pricing) => pricing.type === 'paid' && pricing.price !== null;

// "Reserve my seat for ₹49" on paid pages, the plain label otherwise
function buttonText(pricing) {
  return isPaidOf(pricing) ? `${pricing.ctaLabel} for ${formatPrice(pricing.price)}` : pricing.ctaLabel;
}

// A link to the sign-up page on a live link; just the look in previews and thumbnails
function CtaButton({ signupHref, children, className = '' }) {
  const classes = `sd__button ${className}`;
  return signupHref ? (
    <a className={`${classes} sd__button--link`} href={signupHref}>
      {children}
    </a>
  ) : (
    <span className={classes}>{children}</span>
  );
}

// The line under each sign-up button, exactly as wide as the button:
// first item on its left edge, second on its right edge.
//   paid + guarantee:  🔒 Secure payment  ·  🛡 100% money-back guarantee
//   paid:              🔒 Secure payment  ·  ✓ Instant confirmation
//   free:              ✓ Free to join     ·  ✓ Instant confirmation
function trustItems(pricing) {
  if (!isPaidOf(pricing)) {
    return [
      { icon: BadgeCheck, text: 'Free to join' },
      { icon: BadgeCheck, text: 'Instant confirmation' },
    ];
  }
  return [
    { icon: Lock, text: 'Secure payment' },
    pricing.guarantee
      ? { icon: ShieldCheck, text: '100% money-back guarantee' }
      : { icon: BadgeCheck, text: 'Instant confirmation' },
  ];
}

// The button with its trust line under it, sharing one width
function CtaStack({ pricing, signupHref, label, stackRef }) {
  const [first, second] = trustItems(pricing);
  return (
    <div className="sd__cta-stack" ref={stackRef}>
      <CtaButton signupHref={signupHref}>
        {label} <ArrowRight size={18} />
      </CtaButton>
      <p className="sd__trust">
        <span className="sd__trust-item">
          <first.icon size={15} className="sd__trust-icon" /> {first.text}
        </span>
        <span className="sd__trust-dot" aria-hidden="true" />
        <span className="sd__trust-item">
          <second.icon size={15} className="sd__trust-icon" /> {second.text}
        </span>
      </p>
    </div>
  );
}

// Date, Time, Duration, Language (or Where) as small labelled boxes
function DetailBoxes({ boxes }) {
  const shown = boxes.filter((b) => b.value);
  if (!shown.length) return null;
  return (
    <dl className="sd__boxes">
      {shown.map((b) => (
        <div key={b.label} className="sd__box">
          <dt>{b.label}</dt>
          <dd>{b.value}</dd>
        </div>
      ))}
    </dl>
  );
}

// ---------- Urgency bar (top) ----------
// seatsTaken: real sign-ups on a published page, or null in previews
function UrgencyBar({ urgency, event, seatsTaken }) {
  const seats =
    event.seatLimit && Number.isFinite(seatsTaken)
      ? `${Math.min(seatsTaken, event.seatLimit)} of ${event.seatLimit} seats claimed`
      : event.seatLimit
        ? `Only ${event.seatLimit} seats`
        : null;
  if (!urgency.when && !seats) return null;
  return (
    <div className="sd__topbar">
      {urgency.label && (
        <span className="sd__live">
          <span className="sd__live-dot" /> {urgency.label}
        </span>
      )}
      {urgency.when && <span>Next session: {urgency.when}</span>}
      {seats && <strong className="sd__seats">{seats}</strong>}
    </div>
  );
}

// ---------- Hero ----------
function Hero({ hero, event, pricing, signupHref, heroCtaRef }) {
  const isPaid = isPaidOf(pricing);

  return (
    <header className="sd__hero">
      <div className="sd__hero-text">
        {hero.eyebrow && <p className="sd__eyebrow">{hero.eyebrow}</p>}
        <h1 className="sd__headline">{withHighlight(hero.title, hero.highlight, 'sd__mark')}</h1>
        {hero.subtitle && <p className="sd__sub">{hero.subtitle}</p>}
      </div>

      {/* Sign-up card: the details on top, price + button below */}
      <div className="sd__card">
        <DetailBoxes
          boxes={[
            { label: 'Date', value: event.date },
            { label: 'Time', value: event.time },
            { label: 'Duration', value: event.duration },
            { label: 'Language', value: event.language },
          ]}
        />

        <div className="sd__stub">
          {isPaid && (
            <p className="sd__price">
              {formatPrice(pricing.price)}
              {pricing.oldPrice !== null && <s>{formatPrice(pricing.oldPrice)}</s>}
            </p>
          )}
          <CtaStack pricing={pricing} signupHref={signupHref} label={buttonText(pricing)} stackRef={heroCtaRef} />
        </div>
      </div>
    </header>
  );
}

// ---------- Does this sound familiar? ----------
function Pain({ pain }) {
  if (!pain.items.length) return null;
  return (
    <section className="sd__band sd__band--soft">
      <div className="sd__inner">
        <h2 className="sd__h2">{pain.title}</h2>
        <ul className="sd__pain">
          {pain.items.map((item) => (
            <li key={item} className="sd__pain-item">
              {item}
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}

// ---------- The turnaround (dark strip) ----------
function Turn({ turn }) {
  if (!turn.lines.length) return null;
  const last = turn.lines.length - 1;
  return (
    <section className="sd__band sd__band--deep">
      <div className="sd__inner sd__turn">
        {turn.lines.map((line, i) => (
          <p key={i} className={i === last && last > 0 ? 'sd__turn-last' : ''}>
            {line}
          </p>
        ))}
      </div>
    </section>
  );
}

// ---------- What you'll learn: numbered steps ----------
function Steps({ pillars }) {
  if (!pillars.items.length) return null;
  return (
    <section className="sd__band sd__band--ivory">
      <div className="sd__inner">
        <h2 className="sd__h2">{pillars.title}</h2>
        <ol className="sd__steps">
          {pillars.items.map((item, i) => (
            <li key={i} className="sd__step">
              <span className="sd__step-num">{i + 1}</span>
              <div>
                <h3 className="sd__h3">{item.title}</h3>
                {item.description && <p className="sd__muted">{item.description}</p>}
              </div>
            </li>
          ))}
        </ol>
      </div>
    </section>
  );
}

// ---------- Meet your teacher ----------
function Teacher({ instructor }) {
  if (!instructor.name && !instructor.paragraphs.length) return null;
  return (
    <section className="sd__band">
      <div className="sd__inner sd__teacher">
        <div className="sd__teacher-side">
          {instructor.photo ? (
            <img className="sd__teacher-photo" src={instructor.photo} alt="" />
          ) : (
            <div className="sd__teacher-photo sd__teacher-photo--initials">{initials(instructor.name)}</div>
          )}
          {instructor.credentials.length > 0 && (
            <ul className="sd__badges">
              {instructor.credentials.map((c) => (
                <li key={c}>{c}</li>
              ))}
            </ul>
          )}
        </div>

        <div>
          <h2 className="sd__h2 sd__h2--left">Meet your teacher: {instructor.name}</h2>
          {instructor.role && <p className="sd__role">{instructor.role}</p>}
          {instructor.stats.length > 0 && (
            <ul className="sd__stats">
              {instructor.stats.map((s) => (
                <li key={`${s.value}-${s.label}`}>
                  <strong>{s.value}</strong> {s.label}
                </li>
              ))}
            </ul>
          )}
          {instructor.paragraphs.map((p, i) => (
            <p key={i} className="sd__para">
              {p}
            </p>
          ))}
          {instructor.name && (
            <p className="sd__signoff">
              – {[instructor.name, instructor.role].filter(Boolean).join(', ')}
            </p>
          )}
        </div>
      </div>
    </section>
  );
}

// ---------- Reviews ----------
function Reviews({ testimonials }) {
  if (!testimonials.items.length) return null;
  return (
    <section className="sd__band sd__band--soft">
      <div className="sd__inner">
        <h2 className="sd__h2">Here’s what people say</h2>
        <div className="sd__reviews">
          {testimonials.items.map((t, i) => (
            <figure key={i} className="sd__review">
              <figcaption className="sd__reviewer">
                {t.photo ? (
                  <img className="sd__reviewer-pic" src={t.photo} alt="" />
                ) : (
                  <span className="sd__reviewer-pic">{initials(t.name)}</span>
                )}
                <div>
                  <h3 className="sd__h3">{t.name}</h3>
                  {t.before && t.after ? (
                    <p className="sd__change">
                      {t.before} → <strong>now: {t.after}</strong>
                    </p>
                  ) : (
                    t.from && <p className="sd__muted">{t.from}</p>
                  )}
                </div>
              </figcaption>
              <blockquote className="sd__quote">“{t.quote}”</blockquote>
            </figure>
          ))}
        </div>
      </div>
    </section>
  );
}

// ---------- What they get ----------
function Bonuses({ bonuses }) {
  if (!bonuses.items.length) return null;
  return (
    <section className="sd__band">
      <div className="sd__inner">
        <h2 className={`sd__h2${bonuses.subtitle ? ' sd__h2--tight' : ''}`}>{bonuses.title}</h2>
        {bonuses.subtitle && <p className="sd__h2-sub">{bonuses.subtitle}</p>}
        <ul className="sd__bonuses">
          {bonuses.items.map((item) => (
            <li key={item}>
              <Check size={18} className="sd__tick" /> {item}
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}

// ---------- FAQ ----------
function Faq({ faq }) {
  if (!faq.items.length) return null;
  return (
    <section className="sd__band sd__band--ivory">
      <div className="sd__inner">
        <h2 className="sd__h2">Frequently asked questions</h2>
        <div className="sd__faq">
          {faq.items.map((f, i) => (
            <details key={i} className="sd__faq-item">
              <summary>
                <h3 className="sd__h3">{f.question}</h3>
                <ChevronDown size={18} className="sd__faq-icon" />
              </summary>
              {f.answer && <p className="sd__muted">{f.answer}</p>}
            </details>
          ))}
        </div>
      </div>
    </section>
  );
}

// ---------- Final call to action ----------
function FinalCta({ finalCta, event, pricing, signupHref }) {
  return (
    <section className="sd__band sd__band--soft">
      <div className="sd__inner sd__final">
        <h2 className="sd__h2">{finalCta.title}</h2>
        <DetailBoxes
          boxes={[
            { label: 'Date', value: event.date },
            { label: 'Time', value: event.time },
            { label: 'Where', value: event.isLive ? 'Live on Zoom' : 'Online' },
            { label: 'Language', value: event.language },
          ]}
        />
        <CtaStack pricing={pricing} signupHref={signupHref} label={buttonText(pricing)} />
      </div>
    </section>
  );
}

// ---------- Bar that stays at the bottom of the screen ----------
function StickyBar({ urgency, pricing, signupHref }) {
  const isPaid = isPaidOf(pricing);
  return (
    <div className="sd__sticky">
      <div className="sd__sticky-left">
        {urgency.when && (
          <span className="sd__sticky-when">
            {urgency.label ? `${urgency.label} · ` : ''}
            {urgency.when}
          </span>
        )}
        <span className="sd__sticky-price">
          {isPaid ? (
            <>
              {pricing.oldPrice !== null && <s>{formatPrice(pricing.oldPrice)}</s>} {formatPrice(pricing.price)}
            </>
          ) : (
            'Free'
          )}
        </span>
      </div>
      <CtaButton signupHref={signupHref} className="sd__button--small">
        {pricing.ctaLabel} <ArrowRight size={16} />
      </CtaButton>
    </div>
  );
}

// ---------- Recent sign-ups pop-up (bottom left) ----------
// Real registrations only (first name + how long ago), newest first.
// Shows one at a time: 2s after load, 5s on screen, 5s gap. On phones it
// waits until the hero button has scrolled away, so it never covers it.
const TOAST = { firstDelay: 2000, visibleFor: 5000, pause: 5000 };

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

function RecentSignups({ people, heroCtaRef }) {
  const toastRef = useRef(null);
  const [index, setIndex] = useState(0);
  const [shown, setShown] = useState(false);

  useEffect(() => {
    if (!people.length) return undefined;
    let timer;
    let i = 0;
    const cycle = () => {
      setIndex(i);
      // Wait (same person) while it would cover the hero button
      if (coversHeroButton(toastRef.current, heroCtaRef.current)) {
        timer = setTimeout(cycle, 500);
        return;
      }
      setShown(true);
      timer = setTimeout(() => {
        setShown(false);
        i = (i + 1) % people.length;
        timer = setTimeout(cycle, TOAST.pause);
      }, TOAST.visibleFor);
    };
    timer = setTimeout(cycle, TOAST.firstDelay);
    // Hide it if scrolling brings the hero button under it
    const onScroll = () => {
      if (coversHeroButton(toastRef.current, heroCtaRef.current)) setShown(false);
    };
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => {
      clearTimeout(timer);
      window.removeEventListener('scroll', onScroll);
    };
  }, [people, heroCtaRef]);

  if (!people.length) return null;
  const person = people[index % people.length];
  const first = String(person.name ?? '').trim().split(/\s+/)[0] || 'Someone';

  return (
    <div ref={toastRef} className={`sd__toast ${shown ? 'sd__toast--shown' : ''}`} aria-hidden="true">
      <span className="sd__toast-avatar">{first.charAt(0).toUpperCase()}</span>
      <div className="sd__toast-body">
        <p className="sd__toast-line">
          <strong>{first}</strong> registered for the webinar
        </p>
        <p className="sd__toast-time">{ago(person.registeredAt)}</p>
      </div>
    </div>
  );
}

// signupHref: where the sign-up buttons go (a published webinar's link
// that hasn't ended), or null for buttons that are only shown.
// seatsTaken: how many have signed up (published pages), or null.
// recentSignups: real registrations [{ name, registeredAt }], newest first,
//   for the pop-up. Empty in previews, so no pop-up there.
export default function SimpleDesign({ page, theme, signupHref = null, seatsTaken = null, recentSignups = [] }) {
  useThemeFont(theme);
  const heroCtaRef = useRef(null);

  return (
    <div
      className={`sd sd--hero-${theme.layout.hero} sd--card-${theme.layout.card}`}
      style={themeStyle(theme)}
    >
      <UrgencyBar urgency={page.urgency} event={page.event} seatsTaken={seatsTaken} />
      <Hero {...page} signupHref={signupHref} heroCtaRef={heroCtaRef} />
      <Pain pain={page.pain} />
      <Turn turn={page.turn} />
      <Steps pillars={page.pillars} />
      <Teacher instructor={page.instructor} />
      <Reviews testimonials={page.testimonials} />
      <Bonuses bonuses={page.bonuses} />
      <Faq faq={page.faq} />
      <FinalCta {...page} signupHref={signupHref} />
      <StickyBar urgency={page.urgency} pricing={page.pricing} signupHref={signupHref} />
      <RecentSignups people={recentSignups} heroCtaRef={heroCtaRef} />
    </div>
  );
}
