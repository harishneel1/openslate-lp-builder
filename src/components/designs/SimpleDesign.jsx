import { Fragment, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { ArrowDown, ArrowUp, ImagePlus, Pencil } from 'lucide-react';
import HeroMedia from './HeroMedia';
import { PictureReview, ReviewZoom, VideoReview } from './ReviewMedia';
import './SimpleDesign.css';
import { loadThemeFont } from '../../data/themes';
import { initials } from '../../utils/initials';
import { withHighlight, withBold } from '../../utils/highlight';
import useSignupLoop from '../../utils/useSignupLoop';
import { canMove, sectionOrder } from '../../data/pageOrder';
import { seatPlan, seatsAfter, SAMPLE_NAMES, POPUP_TIMING } from '../../data/urgency';

// The landing page. Renders ONLY from the page JSON (buildPageJson).
//
// The markup, its class names and how it moves are theme2.html's (the
// hand-made page this design comes from), section by section, and
// SimpleDesign.css is that page's stylesheet, scoped under .lp. Keep the
// two matching: the design is meant to be the same, pixel for pixel. The
// outer .sd is the size container, so the phone preview gets the phone layout.
//
//   top bar → hero → problems → not your fault → steps → teacher
//   → reviews → bonuses → FAQ → final call to action → bar at the bottom
// The coach can move the reviews and the teacher up to right after the hero
// (page.topSections, data/pageOrder.js).
// A section with nothing in it is left out.

const formatPrice = (n) => `₹${Number(n).toLocaleString('en-IN')}`;

// Theme tokens → --sd-* variables, used by the sign-up pop-up
const themeStyle = (theme) =>
  Object.fromEntries(Object.entries(theme.tokens).map(([key, value]) => [`--sd-${key}`, value]));

// The serif for the teacher's name, as on theme2.html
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

// ---------- Edit mode (PreviewPage.jsx) ----------
// Each block below stands for one setup screen. In edit mode a button is laid
// over the whole block: it outlines on hover, and a click opens that screen.
// (So links, questions and anything else under it can't be pressed.)
// The sections that can move (data/pageOrder.js) get a second button beside
// the label: Move to top, or Move back.
// edit: { active: the open screen's id or null, onPick(id),
//         topSections, onMove(id) }, or null
const EDIT_LABELS = {
  headline: 'headline',
  heroMedia: 'picture',
  eventDetails: 'event details',
  pricing: 'price and button',
  painPoints: 'problems',
  turnaround: 'this message',
  learnings: 'steps',
  hostDetails: 'speaker',
  testimonials: 'reviews',
  bonuses: 'bonuses',
  faqs: 'FAQs',
  urgency: 'seats and pop-ups',
};

function EditSpot({ edit, id, className = '', label = EDIT_LABELS[id] }) {
  if (!edit) return null;
  const on = edit.active === id;
  const text = (
    <span className="lp-edit__label" aria-hidden="true">
      <Pencil size={13} /> {on ? 'Editing' : 'Edit'} {label}
    </span>
  );
  const button = (
    <button
      type="button"
      className={`lp-edit ${on ? 'lp-edit--on' : ''} ${className}`}
      data-edit={id}
      aria-label={`Edit ${label}`}
      aria-pressed={on}
      onClick={() => edit.onPick(id)}
    >
      {!canMove(id) && text}
    </button>
  );
  if (!canMove(id)) return button;

  const up = edit.topSections.includes(id);
  return (
    <>
      {button}
      <div className="lp-edit-tools">
        <button
          type="button"
          className="lp-edit__label lp-edit__move"
          data-move={id}
          aria-label={up ? `Move ${label} back` : `Move ${label} to the top`}
          onClick={() => edit.onMove(id)}
        >
          {up ? <ArrowDown size={13} aria-hidden="true" /> : <ArrowUp size={13} aria-hidden="true" />}
          {up ? 'Move back' : 'Move to top'}
        </button>
        {text}
      </div>
    </>
  );
}

const isPaidOf = (pricing) => pricing.type === 'paid' && pricing.price !== null;

// The line under each sign-up button. "seats" only when "Show seats left"
// is on, and the guarantee only when they offer one.
//   hero:   🔒 Secure payment • Instant confirmation • Limited seats
//   final:  Only 150 seats · 🔒 Secure payment · Instant confirmation
const trustParts = (pricing) =>
  isPaidOf(pricing)
    ? ['🔒 Secure payment', pricing.guarantee ? '100% money-back guarantee' : 'Instant confirmation']
    : ['Free to join', 'Instant confirmation'];

const heroTrust = (pricing, event) =>
  [...trustParts(pricing), event.seatLimit && 'Limited seats'].filter(Boolean).join(' • ');

const finalTrust = (pricing, event) =>
  [event.seatLimit && `Only ${event.seatLimit} seats`, ...trustParts(pricing)].filter(Boolean).join(' · ');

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
      {isPaidOf(pricing) ? (
        <>
          {`${pricing.ctaLabel} for `}
          <span>{formatPrice(pricing.price)}</span>
        </>
      ) : (
        pricing.ctaLabel
      )}{' '}
      <span aria-hidden="true">→</span>
    </>
  );
}

// ---------- Small icons for the detail chips (from theme2.html) ----------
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
      <path d="M8 20h8M12 16.5V20" />
    </>
  ),
  Language: (
    <>
      <path d="M4.5 5.5h15v10h-8l-4.5 3.5v-3.5h-2.5z" />
      <path d="M8.5 9.5h7M8.5 12.5h4" />
    </>
  ),
};

// Date, Time, Duration/Where, Language as small chips with icons
function DetailChips({ chips, className = '', children }) {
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
      {children}
    </div>
  );
}

// '90 min' → '90 Minutes', for the Duration chip
const durationChip = (v) =>
  v ? String(v).replace(/\bmin\b\.?$/i, 'Minutes').replace(/\b([a-z])/g, (c) => c.toUpperCase()) : null;

// ---------- Top bar ----------
// Seats only when "Show seats left" is on (Create urgency step).
// seats: { claimed, total } worked out in SimpleDesign, or null
function TopBar({ urgency, event, seats, edit }) {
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
      <EditSpot edit={edit} id="urgency" />
    </div>
  );
}

// ---------- Hero ----------
// ctaRef: the button and the line under it (the bottom bar shows once they've
// scrolled away). buttonRef: the button itself (the pop-up keeps clear of it).
// With a picture or video (hero.media): the headline runs across the top,
// the details sit on the left and the picture on the right (hero--media in
// SimpleDesign.css). Without one, everything is centred.
// A headline longer than about two lines there is set a little smaller.
const titleFit = (title) => Math.max(0.7, Math.min(1, 82 / title.length));

function Hero({ hero, event, pricing, signupHref, ctaRef, buttonRef, edit }) {
  return (
    <section className={hero.media ? 'hero hero--media' : 'hero'}>
      <div className="hero-content">
        {hero.eyebrow && (
          <div className="hero-badges-container">
            <div className="hero-badge">{hero.eyebrow}</div>
          </div>
        )}
        {hero.media ? (
          <>
            {/* The headline and the line under it are apart here, so edit mode has a button on each */}
            <div className="lp-hero-text lp-hero-text--title">
              <h1 className="hero-title" style={{ '--title-fit': titleFit(hero.title) }}>
                {withHighlight(hero.title, hero.highlight, 'gradient-text')}
              </h1>
              <EditSpot edit={edit} id="headline" />
            </div>
            <HeroMedia media={hero.media}>
              <EditSpot edit={edit} id="heroMedia" />
            </HeroMedia>
            {hero.subtitle && (
              <div className="lp-hero-text">
                <p className="hero-subtitle">{hero.subtitle}</p>
                <EditSpot edit={edit} id="headline" label="subheadline" />
              </div>
            )}
          </>
        ) : (
          <>
            {/* One block in edit mode: the headline and the line under it */}
            <div className="lp-hero-text">
              <h1 className="hero-title">{withHighlight(hero.title, hero.highlight, 'gradient-text')}</h1>
              {hero.subtitle && <p className="hero-subtitle">{hero.subtitle}</p>}
              <EditSpot edit={edit} id="headline" />
            </div>
            {/* It's optional, so edit mode gives it a place while there's none. Visitors never see this. */}
            {edit && (
              <div className="lp-edit-media">
                <ImagePlus size={18} aria-hidden="true" /> Add a picture
                <EditSpot edit={edit} id="heroMedia" />
              </div>
            )}
          </>
        )}

        <DetailChips
          chips={[
            { label: 'Date', value: event.date },
            { label: 'Time', value: event.time },
            { label: 'Duration', value: durationChip(event.duration) },
            { label: 'Language', value: event.language },
          ]}
        >
          <EditSpot edit={edit} id="eventDetails" />
        </DetailChips>

        <div className="hero-cta-section" ref={ctaRef}>
          <CtaButton signupHref={signupHref} className="hero-cta-button" buttonRef={buttonRef}>
            <ButtonLabel pricing={pricing} />
          </CtaButton>
          <div className="hero-cta-subtext">{heroTrust(pricing, event)}</div>
          <EditSpot edit={edit} id="pricing" />
        </div>
      </div>
    </section>
  );
}

// ---------- Does this sound familiar? (numbered 01, 02… by the stylesheet) ----------
function Pain({ pain, edit }) {
  if (!pain.items.length) return null;
  return (
    <section className="pain-section band band-soft">
      <EditSpot edit={edit} id="painPoints" className="lp-edit--band" />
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
// Each sentence of the setup gets its own line (on phones they run together).
// "Dr." and other short words with a full stop don't end a sentence.
const sentences = (line) =>
  line.replace(/([a-z\d’']{2,}[.!?…]["”’]?)\s+(?=["“‘]?[A-Z])/g, '$1\n').split('\n');

function Turn({ turn, edit }) {
  if (!turn.lines.length) return null;
  const setup = turn.lines.length > 1 ? turn.lines.slice(0, -1).flatMap(sentences) : [];
  const punch = turn.lines[turn.lines.length - 1];
  return (
    <section className="turn-band band band-deep">
      <EditSpot edit={edit} id="turnaround" className="lp-edit--band" />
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
function Steps({ pillars, edit }) {
  const blockRef = useRef(null);
  const [reached, setReached] = useState(0); // how many steps are lit
  const [fill, setFill] = useState(null); // the gold line: { left, top, height }

  // The gold line runs from the first number down to the reading line (60%
  // down the screen), and each step lights up as its number passes it.
  useEffect(() => {
    const block = blockRef.current;
    if (!block) return undefined;
    let frame = 0;
    const update = () => {
      frame = 0;
      const tiles = [...block.querySelectorAll('.outcome-check')];
      if (!tiles.length) return;
      const box = block.getBoundingClientRect();
      const line = window.innerHeight * 0.6;
      const centers = tiles.map((tile) => {
        const r = tile.getBoundingClientRect();
        return { x: r.left + r.width / 2 - box.left, y: r.top + r.height / 2 };
      });
      const first = centers[0].y;
      const last = centers[centers.length - 1].y;
      setReached(centers.filter((c) => c.y <= line).length);
      // One step has no line to fill
      if (tiles.length < 2) setFill(null);
      else
        setFill({
          left: centers[0].x - 1,
          top: first - box.top,
          height: Math.max(0, Math.min(line, last) - first),
        });
    };
    const queue = () => {
      if (!frame) frame = requestAnimationFrame(update);
    };
    // capture: also hears scrolling inside a preview frame
    window.addEventListener('scroll', queue, { passive: true, capture: true });
    // Resizing, switching to the phone preview, or fonts arriving
    const resized = new ResizeObserver(queue);
    resized.observe(block);
    window.addEventListener('resize', queue);
    update();
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener('scroll', queue, { capture: true });
      window.removeEventListener('resize', queue);
      resized.disconnect();
    };
  }, [pillars.items.length]);

  if (!pillars.items.length) return null;
  return (
    <section className="learn-section band band-ivory">
      <EditSpot edit={edit} id="learnings" className="lp-edit--band" />
      <div className="section-header">
        <h2 className="section-title">{pillars.title}</h2>
      </div>
      <div className="method-block outcomes-list" ref={blockRef}>
        <div className="method-fill" aria-hidden="true" style={fill ?? undefined} />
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
// The small picture beside each qualification, picked from its words
const CREDENTIAL_ICONS = [
  ['🎓', /\b(m\.?\s?sc|b\.?\s?sc|m\.?\s?a|b\.?\s?a|m\.?\s?tech|b\.?\s?tech|mba|ph\.?\s?d|m\.?\s?phil|b\.?\s?ed|degree|masters?|bachelors?|diploma|university|college|iit|iim)\b/i],
  ['🏥', /\b(clinic\w*|hospital\w*|residency|medical|medicine|doctor|mbbs|bams|bhms|nurs\w*)\b/i],
  ['🌿', /\b(ayurved\w*|herb\w*|naturopath\w*|nutrition\w*|diet\w*|wellness)\b/i],
  ['🧘', /\b(yoga|yogic|meditat\w*|spiritual\w*|mindful\w*|breathwork|pranayama|reiki|vedic|vedanta)\b/i],
  ['🏆', /\b(award\w*|winner|won|medal\w*|champion\w*)\b/i],
  ['💼', /\b(years?|founder|ceo|director|manager|worked)\b/i],
];
const credentialIcon = (line) => CREDENTIAL_ICONS.find(([, words]) => words.test(line))?.[0] ?? '🎓';

function Teacher({ instructor, edit }) {
  if (!instructor.name && !instructor.paragraphs.length) return null;
  return (
    <section className="instructor-section">
      <EditSpot edit={edit} id="hostDetails" className="lp-edit--band" />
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
                  <span className="cred-mark" aria-hidden="true">{credentialIcon(c)}</span>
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
                  {`- ${instructor.name}${instructor.role ? ', ' : ''}`}
                  {instructor.role && <span className="teacher-signoff-role">{instructor.role}</span>}
                </p>
              )}
            </div>
          )}
        </div>
      </div>
    </section>
  );
}

// How many reviews go in a row, so none is ever left alone in the last one:
// 2 or 4 in twos, otherwise threes, with the last row centred (7 is 3 + 2 + 2)
const rowsOf = (n) => {
  if (n === 1) return 'tz-list--one';
  if (n === 2 || n === 4) return '';
  return n % 3 === 1 ? 'tz-list--threes tz-list--twos-last' : 'tz-list--threes';
};

// A long review is cut (.tz-words), with a button for the rest, so it
// doesn't stretch its whole row
function Quote({ text }) {
  const ref = useRef(null);
  const [long, setLong] = useState(false);
  const [all, setAll] = useState(false);
  useLayoutEffect(() => {
    const el = ref.current;
    if (all || typeof ResizeObserver === 'undefined') return undefined;
    const measure = () => setLong(el.scrollHeight > el.clientHeight + 2);
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => ro.disconnect();
  }, [text, all]);
  return (
    <div className="tz-quote">
      <p ref={ref} className={all ? undefined : 'tz-words'}>{`“${text}”`}</p>
      {long && (
        <button type="button" className="tz-more" aria-expanded={all} onClick={() => setAll(!all)}>
          {all ? 'Read less' : 'Read more'}
        </button>
      )}
    </div>
  );
}

// ---------- Reviews: centred cards, photo, name, before → now, quote ----------
// Each card fades and slides up once it's well into the screen, then stays
function Reviews({ testimonials, edit }) {
  const listRef = useRef(null);
  const [zoomed, setZoomed] = useState(null); // the screenshot open larger
  const { items, videos, pictures } = testimonials;
  const count = items.length + videos.length + pictures.length;
  const editing = Boolean(edit); // nothing moves in edit mode
  useLayoutEffect(() => {
    const cards = [...(listRef.current?.children ?? [])];
    const still = editing || window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    if (!cards.length || still || typeof IntersectionObserver === 'undefined') return undefined;
    const isPhone = listRef.current.closest('.lp').offsetWidth <= 768;
    const io = new IntersectionObserver(
      (entries) => {
        entries
          .filter((e) => e.isIntersecting)
          .forEach((e, k) => {
            // Several at once (page load, a fast scroll): one just after another
            e.target.style.transitionDelay = `${k * 0.12}s`;
            e.target.classList.remove('tz-hidden');
            io.unobserve(e.target);
          });
      },
      { rootMargin: isPhone ? '0px 0px -22% 0px' : '0px 0px -12% 0px' }
    );
    cards.forEach((card) => {
      card.classList.add('tz-hidden');
      void card.offsetWidth; // hidden first, so only the way in is animated
      card.classList.add('tz-animate');
      io.observe(card);
    });
    return () => {
      io.disconnect();
      cards.forEach((card) => card.classList.remove('tz-hidden', 'tz-animate'));
    };
  }, [count, editing]);

  if (!count) return null;
  return (
    <section className="testimonials-section band band-soft band-pattern">
      <EditSpot edit={edit} id="testimonials" className="lp-edit--band" />
      <div className="section-header">
        <h2 className="section-title">{testimonials.title}</h2>
      </div>
      {/* Videos first, then text, then screenshots, so each kind keeps together */}
      <div className={`tz-list ${rowsOf(count)}`} ref={listRef}>
        {videos.map((v, i) => (
          <VideoReview key={`v${i}`} review={v} />
        ))}
        {items.map((t, i) => (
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
            <Quote text={t.quote} />
          </article>
        ))}
        {pictures.map((p, i) => (
          <PictureReview key={`p${i}`} review={p} onZoom={() => setZoomed(p)} />
        ))}
      </div>
      {zoomed && <ReviewZoom review={zoomed} onClose={() => setZoomed(null)} />}
    </section>
  );
}

// ---------- Bonuses: "Bonus 01", "Bonus 02"… (numbered by the stylesheet) ----------
function Bonuses({ bonuses, edit }) {
  if (!bonuses.items.length) return null;
  return (
    <section className="offer-section">
      <EditSpot edit={edit} id="bonuses" className="lp-edit--band" />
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
function Faq({ faq, edit }) {
  const [open, setOpen] = useState(0);
  if (!faq.items.length) return null;
  return (
    <section className="faq-section band band-ivory">
      <EditSpot edit={edit} id="faqs" className="lp-edit--band" />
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
        <CtaButton signupHref={signupHref} className="final-cta-button">
          <ButtonLabel pricing={pricing} />
        </CtaButton>
        <div className="final-cta-price">{finalTrust(pricing, event)}</div>
      </div>
    </section>
  );
}

// ---------- Bar at the bottom: shows once the hero button scrolls away ----------
function StickyBar({ urgency, pricing, signupHref, ctaRef }) {
  const [visible, setVisible] = useState(false);
  useEffect(() => {
    const cta = ctaRef.current;
    if (!cta || typeof IntersectionObserver === 'undefined') return undefined;
    const io = new IntersectionObserver(([e]) => setVisible(!e.isIntersecting && e.boundingClientRect.top < 0));
    io.observe(cta);
    return () => io.disconnect();
  }, [ctaRef]);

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
                  {[urgency.dateShort, urgency.time].filter(Boolean).map((part, i) => (
                    <Fragment key={part}>
                      {i > 0 && ' • '}
                      <span>{part}</span>
                    </Fragment>
                  ))}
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
// edit: edit mode, { active, onPick(id) } (see EditSpot), or null.
// popups: false turns the sign-up pop-ups off (small thumbnails).
//
// PROTOTYPE ONLY: with no real sign-ups yet, the seats and pop-ups use
// sample numbers (data/urgency.js): 80 of 100 claimed, then each pop-up
// takes one seat, so the bar and the pop-ups always agree. Before launch
// the backend passes real seatsTaken and recentSignups instead.
export default function SimpleDesign({ page, theme, signupHref: href = null, seatsTaken = null, recentSignups = [], popups: wantPopups = true, edit = null }) {
  // Edit mode is for changing the page: no pop-ups, and its buttons go nowhere
  const popups = wantPopups && !edit;
  const signupHref = edit ? null : href;
  useFonts(theme);
  const ctaRef = useRef(null);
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

  const sections = {
    painPoints: <Pain pain={page.pain} edit={edit} />,
    turnaround: <Turn turn={page.turn} edit={edit} />,
    learnings: <Steps pillars={page.pillars} edit={edit} />,
    hostDetails: <Teacher instructor={page.instructor} edit={edit} />,
    testimonials: <Reviews testimonials={page.testimonials} edit={edit} />,
    bonuses: <Bonuses bonuses={page.bonuses} edit={edit} />,
    faqs: <Faq faq={page.faq} edit={edit} />,
  };

  return (
    <div className="sd" style={themeStyle(theme)}>
      <div className={`lp ${edit ? 'lp--editing' : ''}`}>
        <TopBar urgency={page.urgency} event={page.event} seats={seats} edit={edit} />
        {/* Phones have no top bar, so edit mode gives its screen a place of its own */}
        {edit && (
          <div className="lp-edit-seats">
            Seats left
            <EditSpot edit={edit} id="urgency" />
          </div>
        )}
        <div className="container">
          <Hero {...page} signupHref={signupHref} ctaRef={ctaRef} buttonRef={heroCtaRef} edit={edit} />
          {sectionOrder(page.topSections).map((id) => (
            <Fragment key={id}>{sections[id]}</Fragment>
          ))}
          <FinalCta {...page} signupHref={signupHref} />
        </div>
        <div className="lp-sticky-wrap">
          {/* It only repeats the date and price, so edit mode goes without it */}
          {!edit && (
            <StickyBar urgency={page.urgency} pricing={page.pricing} signupHref={signupHref} ctaRef={ctaRef} />
          )}
        </div>
        {popupsOn && <SignupToast toastRef={toastRef} person={person} sub={sub} shown={loop.shown} />}
      </div>
    </div>
  );
}
