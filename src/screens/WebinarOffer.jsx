import { useEffect, useState } from 'react';
import { X } from 'lucide-react';
import { BUTTON_MAX, TITLE_MAX, hideOffer, offerOf, onExtrasChange, saveOffer, showOffer, webLink } from '../data/webinarExtras';
import './WebinarOffer.css'; // after ZoomMeetingPage.css, whose colours (.zm) it uses

// ------------------------------------------------------------
// The offer in a webinar: a title and a link the coach types, shown to
// every viewer as a card with a button. It isn't tied to anything they
// sell here.
//
//   ┌ Offer ───────────────── ✕ ┐      ┌ On the viewers' screens ──── ✕ ┐
//   │ Title  [                ] │      │ Join my 8-week yoga course     │
//   │ Link   [ https://…      ] │  →   │ [ Buy now ]                    │
//   │ Button text [ Buy now   ] │      └────────────────────────────────┘
//   │ [    Show to viewers    ] │
//   └───────────────────────────┘
//
// They can fill it in any time, practice included; it's kept as they type
// and nobody sees it until Show to viewers. The panel then shows the card
// as the viewers see it, with Stop showing, which brings the boxes back.
// ------------------------------------------------------------

// { title, link, button, shownAt }, up to date
export function useOffer(meetingKey) {
  const [, setTick] = useState(0);
  useEffect(() => onExtrasChange(() => setTick((n) => n + 1)), []);
  return meetingKey ? offerOf(meetingKey) : null;
}

// What the card says, the same for the coach and the viewers
function OfferBody({ offer }) {
  return (
    <>
      <p className="of-card__title" role="status">
        {offer.title}
      </p>
      <a className="zm__primary of-card__go" href={offer.link} target="_blank" rel="noopener noreferrer">
        {offer.button}
      </a>
    </>
  );
}

// The coach's panel. practice: nobody to show it to yet
export function OfferPanel({ meetingKey, practice, onClose }) {
  const { shownAt, ...offer } = useOffer(meetingKey);
  const shown = shownAt !== null;
  const [problems, setProblems] = useState({}); // { title, link }: what's wrong, after they press Show
  const set = (what) => (e) => {
    setProblems((p) => ({ ...p, [what]: undefined }));
    saveOffer(meetingKey, { ...offer, [what]: e.target.value });
  };
  const show = (e) => {
    e.preventDefault();
    const link = webLink(offer.link);
    const title = offer.title.trim();
    if (!title || !link) {
      setProblems({
        title: title ? undefined : 'Add a title.',
        link: link ? undefined : offer.link.trim() ? 'This link doesn’t look right. Check it and try again.' : 'Add a link.',
      });
      return;
    }
    showOffer(meetingKey, { title, link, button: offer.button.trim() || 'Learn more' });
  };

  const field = (what, label, props) => (
    <label className="of__field">
      {label}
      <input
        className="of__input"
        value={offer[what]}
        onChange={set(what)}
        aria-invalid={Boolean(problems[what])}
        autoComplete="off"
        {...props}
      />
      {problems[what] && (
        <span className="of__problem" role="alert">
          {problems[what]}
        </span>
      )}
    </label>
  );

  return (
    <aside className="zm__panel of" aria-labelledby="of-title">
      <div className="zm__panel-head">
        <h2 className="zm__panel-title" id="of-title">
          Offer
        </h2>
        <button type="button" className="zm__icon" onClick={onClose} aria-label="Close offer">
          <X size={16} aria-hidden="true" />
        </button>
      </div>
      {shown ? (
        <div className="of__form">
          <p className="of__on" role="status">
            <span className="of__on-dot" aria-hidden="true" />
            Viewers can see this now
          </p>
          <div className="of__preview">
            <OfferBody offer={offer} />
          </div>
          <button type="button" className="zm__secondary of__go" onClick={() => hideOffer(meetingKey)}>
            Stop showing
          </button>
        </div>
      ) : (
        <form className="of__form" onSubmit={show} noValidate>
          {field('title', 'Title', { placeholder: 'Join my 8-week course', maxLength: TITLE_MAX })}
          {field('link', 'Link', { placeholder: 'https://', inputMode: 'url' })}
          {field('button', 'Button text', { placeholder: 'Learn more', maxLength: BUTTON_MAX })}
          <button type="submit" className="zm__primary of__go" disabled={practice}>
            Show to viewers
          </button>
          <p className="of__note">
            {practice ? 'You can fill this in now and show it once you’re live.' : 'Viewers can’t see this yet.'}
          </p>
        </form>
      )}
    </aside>
  );
}

// The viewers' card. Closing it is only for them, until it's shown again
export function OfferCard({ meetingKey }) {
  const { shownAt, ...offer } = useOffer(meetingKey);
  const [closedAt, setClosedAt] = useState(null); // the showing they closed
  if (shownAt === null || closedAt === shownAt) return null;
  return (
    <section className="of-card" aria-label="Offer from the host">
      <button type="button" className="zm__icon of-card__close" onClick={() => setClosedAt(shownAt)} aria-label="Close offer">
        <X size={16} aria-hidden="true" />
      </button>
      <OfferBody offer={offer} />
    </section>
  );
}
