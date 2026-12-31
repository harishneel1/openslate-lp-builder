import { useRef, useState } from 'react';
import { ArrowLeft, CalendarDays, Check, ChevronDown, CircleCheck, FlaskConical, Globe, Video } from 'lucide-react';
import DowngradeDialog from '../components/DowngradeDialog';
import LinkCompare from '../components/LinkCompare';
import RazorpayMock from '../components/RazorpayMock';
import SaleExample from '../components/SaleExample';
import UpgradeWelcome from '../components/UpgradeWelcome';
import { OpenSlateMark } from './CoachLogin';
import { DASHBOARD_URL } from '../data/coachLogin';
import { showDate } from '../data/coachAccount';
import {
  PLAN_IDS,
  PLAN_INFO,
  downgradePlan,
  keepPlan,
  nextPayment,
  rupees,
  upgradeCost,
  upgradePlan,
  usePlan,
} from '../data/plan';
import { CALL_URL, WHITE_LABEL, useWhiteLabel } from '../data/whiteLabel';
import { slotLabel } from '../data/whatsappSetupCall';
import { PlanControlRows } from './PlanSettings';
import { WhiteLabelControlRow } from './WhiteLabelGate';
import '../components/PrototypeControls.css';
import './PlansPage.css';

// ------------------------------------------------------------
// The plans page, at ?mock=plans (see main.jsx). Upgrade plan opens it:
// from the account menu (AccountMenu.jsx) and Settings → Plan & billing
// (PlanSettings.jsx) in the same tab; from Cloud Storage and "Ready to
// join?", when storage is almost full or full, in a new one. Back to
// dashboard leaves it. The link: PLANS_HREF in data/cloudStorage.js.
//
//   Basic            Pro (Best value)    Growth
//   price, commission, button
//   students, storage, live video minutes: the same three rows on each
//   what the plan adds
//   ─ White label: its own one-time purchase, on any plan. Bought on a
//     call with our team, so its button is Book a call (WhiteLabelBuy)
//   ─ What a live video minute is
//
// Everything the page says is in PLANS below; names, prices and
// commission are in data/plan.js, and white label in data/whiteLabel.js.
//
// Not built yet, though the page lists them: certificates (both kinds),
// WhatsApp and email broadcasts, gamification, the affiliate program,
// upsells, and white label's brand colour and custom email. Build them,
// or take them off, before payment is connected.
//
// Upgrading opens a stand-in for Razorpay's pop-up over the page
// (RazorpayMock.jsx). Paid: they're on the plan straight away, with a
// full-screen welcome (UpgradeWelcome.jsx); closed, a line above the plans
// still says so. Failed or closed: nothing changes.
//
// Downgrading first says what changes (DowngradeDialog.jsx). They keep the
// plan they've paid for until the next payment would be due: until then a
// line above the plans says so, the lower plan's button has its start date,
// and their own plan's button is Keep Pro, which calls it off.
//
// Storage is a real limit (data/cloudStorage.js). Students only bring up
// a banner (StudentBanner.jsx), and live minutes aren't counted.
// ------------------------------------------------------------

const PLANS = [
  {
    id: 'basic',
    tagline: 'Start selling today. Pay only when you earn.',
    per: 'No monthly fee',
    commissionNote: 'Payment gateway fee included',
    limits: ['200', '20 GB', '10,000'],
    items: [
      { text: 'Webinar builder' },
      { text: '1:1 calls' },
      { text: 'Live classes' },
      { text: 'Course hosting' },
      { text: 'Storefront' },
      { text: 'Checkout, coupons and invoices' },
      { text: 'Community feed and chat rooms' },
      { text: 'WhatsApp and email reminders' },
      { text: 'Team management' },
      { text: 'Access to the OpenSlate community' },
    ],
  },
  {
    id: 'pro',
    tagline: 'For coaches who sell high-ticket programs.',
    per: '+ GST / month',
    commissionNote: 'You only pay the payment gateway fee',
    button: 'Go Pro',
    recommended: true,
    limits: ['Unlimited', '200 GB', '50,000'],
    includes: 'Everything in Basic, plus',
    items: [
      { text: 'Priority support' },
      { text: 'Certificates' },
      { text: 'WhatsApp and email broadcasts' },
    ],
    example: true,
  },
  {
    id: 'growth',
    tagline: 'For academies that want students to stay, finish and refer.',
    per: '+ GST / month',
    commissionNote: 'You only pay the payment gateway fee',
    button: 'Choose Growth',
    limits: ['Unlimited', '1 TB', '150,000'],
    includes: 'Everything in Pro, plus',
    items: [
      { text: 'Onboarding help' },
      { text: 'Dedicated success manager' },
      { text: 'Gamification: points, badges and leaderboards' },
      { text: 'Custom-designed certificates' },
      { text: 'Affiliate program' },
      { text: 'Upsells at checkout' },
    ],
  },
];

// The words across the top of the recommended plan
const BAND = 'Best value';

// The rows each plan's `limits` fill, in this order
const LIMITS = ['Students', 'Cloud storage', 'Live video minutes / month'];

export default function PlansPage() {
  const plan = usePlan();
  const current = plan.id;
  // The upgrade being paid for: { id, cost }, or null
  const [paying, setPaying] = useState(null);
  const [downTo, setDownTo] = useState(null); // the lower plan the pop-up is asking about
  const [done, setDone] = useState(null); // what they've just done: 'paid', 'kept' or null
  const lineRef = useRef(null);
  const [welcome, setWelcome] = useState(null); // the plan they've just upgraded from, while the welcome shows
  const [fails, setFails] = useState(false); // prototype controls

  const press = (id) => {
    setDone(null);
    if (id === current) {
      keepPlan();
      setDone('kept');
      showLine();
    } else if (PLAN_IDS.indexOf(id) < PLAN_IDS.indexOf(current)) setDownTo(id);
    else setPaying({ id, cost: upgradeCost(plan, id) });
  };
  // Up to the line that says what's changed. The button they pressed may be
  // off now, so the keyboard goes there too.
  const showLine = () =>
    requestAnimationFrame(() => {
      window.scrollTo({ top: 0 });
      lineRef.current?.focus({ preventScroll: true });
    });
  const onDowngrade = () => {
    downgradePlan(downTo);
    setDownTo(null);
    showLine();
  };
  const onPaid = () => {
    setWelcome(current);
    upgradePlan(paying.id);
    setPaying(null);
    setDone('paid');
    window.scrollTo({ top: 0 });
  };

  return (
    <div className="plans">
      <header className="plans__bar">
        <a className="plans__back" href={DASHBOARD_URL} aria-label="Back to dashboard">
          <ArrowLeft size={16} aria-hidden="true" />
          <span>
            Back<span className="plans__back-to"> to dashboard</span>
          </span>
        </a>
        <OpenSlateMark />
      </header>

      <main className="plans__main">
        <div className="plans__head">
          <h1 className="plans__title">Start free. Keep 100% when you grow.</h1>
          <p className="plans__sub">Everything you need to teach, sell and run your academy in one place.</p>
        </div>

        <div role="status" ref={lineRef} tabIndex={-1} className="plans__status">
          {plan.next && (
            <p className="plans__paid plans__paid--next">
              <CalendarDays size={22} aria-hidden="true" />
              <span>
                <strong>
                  You’re on {PLAN_INFO[current].name} until {showDate(plan.next.on)}.
                </strong>{' '}
                Then you move to {PLAN_INFO[plan.next.id].name}.
              </span>
            </p>
          )}
          {!plan.next && done && current !== 'basic' && (
            <p className="plans__paid">
              <CircleCheck size={22} aria-hidden="true" />
              <span>
                <strong>
                  {done === 'kept' ? `You’re staying on ${PLAN_INFO[current].name}.` : `You’re on ${PLAN_INFO[current].name} now.`}
                </strong>{' '}
                Your next payment is on {showDate(nextPayment(plan))}.
              </span>
            </p>
          )}
        </div>

        <div className="plans__grid">
          {PLANS.map((p) => (
            <PlanCard key={p.id} plan={p} current={current} next={plan.next} onPress={() => press(p.id)} />
          ))}
        </div>

        <section className="plans__wl" aria-labelledby="plans-wl-title">
          <div className="plans__wl-text">
            <h2 className="plans__wl-title" id="plans-wl-title">
              <Globe size={20} aria-hidden="true" /> Make it yours with white label
            </h2>
            <p className="plans__wl-sub">Add it to any plan, even Basic. Pay once and keep it forever.</p>
            <LinkCompare />
            <ItemList items={WHITE_LABEL.items} />
          </div>
          <WhiteLabelBuy />
        </section>

        <p className="plans__note">
          <strong>What’s a live video minute?</strong> One person in a live session for one minute. A 60-minute webinar
          with 50 people uses 3,000 minutes. Minutes reset every month. We may change these limits, and we’ll tell you
          before we do.
        </p>

        <TestControls fails={fails} onFails={setFails} />
      </main>

      {welcome && (
        <UpgradeWelcome id={current} from={welcome} next={nextPayment(plan)} onClose={() => setWelcome(null)} />
      )}
      {downTo && (
        <DowngradeDialog plan={plan} to={downTo} onKeep={() => setDownTo(null)} onConfirm={onDowngrade} />
      )}
      {paying && (
        <RazorpayMock
          amount={paying.cost.now}
          about={aboutPayment(paying.cost)}
          fails={fails}
          onPaid={onPaid}
          onClose={() => setPaying(null)}
        />
      )}
    </div>
  );
}

// What the pop-up says is charged, and when
const aboutPayment = ({ now, owed, monthly, on }) =>
  owed
    ? `You’ll be charged ${rupees(now)} now: your missed payment of ${rupees(owed)}, and the difference until ${showDate(on)}. After that, it’s ${rupees(monthly)} every month.`
    : now === monthly
    ? `You’ll be charged ${rupees(monthly)} now, then ${rupees(monthly)} every month.`
    : `You’ll be charged ${rupees(now)} now, the difference until ${showDate(on)}. After that, it’s ${rupees(monthly)} every month.`;

// current: the id of the plan they're on; next: the lower plan they're moving to ({ id, on }), or null
function PlanCard({ plan, current, next, onPress }) {
  const { name, price, commission } = PLAN_INFO[plan.id];
  const isCurrent = plan.id === current;
  const isLower = PLAN_IDS.indexOf(plan.id) < PLAN_IDS.indexOf(current);
  // Nothing nudges them towards a downgrade: a lower plan is never the highlighted one
  const recommended = plan.recommended && !isLower;
  const isNext = plan.id === next?.id;
  let button = plan.button;
  if (isNext) button = `Starts on ${showDate(next.on)}`;
  else if (isCurrent) button = next ? `Keep ${name}` : 'Your current plan';
  else if (isLower) button = `Downgrade to ${name}`;
  return (
    <section className={`plans__card${recommended ? ' plans__card--rec' : ''}`} aria-labelledby={`plan-${plan.id}`}>
      {recommended && <p className="plans__band">{BAND}</p>}
      <div className="plans__card-top">
        <h2 className="plans__name" id={`plan-${plan.id}`}>
          {name}
        </h2>
        <p className="plans__tagline">{plan.tagline}</p>
      </div>

      <p className="plans__price">
        {rupees(price)} <span className="plans__per">{plan.per}</span>
      </p>
      <div className="plans__commission">
        <p className="plans__commission-rate">{commission}</p>
        <p className="plans__commission-note">{plan.commissionNote}</p>
      </div>

      <div>
        <button
          type="button"
          className={`plans__btn${recommended ? ' plans__btn--main' : ''}`}
          disabled={isNext || (isCurrent && !next)}
          onClick={onPress}
        >
          {button}
        </button>
      </div>

      <dl className="plans__limits">
        {LIMITS.map((label, i) => (
          <div className="plans__limit" key={label}>
            <dt>{label}</dt>
            <dd>{plan.limits[i]}</dd>
          </div>
        ))}
      </dl>

      <div>
        {plan.includes && <p className="plans__includes">{plan.includes}</p>}
        <ItemList items={plan.items} />
        {plan.example && (
          <div className="plans__example">
            <SaleExample />
          </div>
        )}
      </div>
    </section>
  );
}

function ItemList({ items }) {
  return (
    <ul className="plans__items">
      {items.map(({ text }) => (
        <li key={text} className="plans__item">
          <Check size={16} strokeWidth={2.5} aria-hidden="true" />
          <span>{text}</span>
        </li>
      ))}
    </ul>
  );
}

// The price and Book a call; once booked, when it is and Join call; once
// they have it, that they do.
function WhiteLabelBuy() {
  const { booking, unlocked } = useWhiteLabel();
  if (unlocked)
    return (
      <div className="plans__wl-buy">
        <p className="plans__wl-have">
          <CircleCheck size={20} aria-hidden="true" /> You have white label
        </p>
        <p className="plans__wl-note">It’s yours to keep, on any plan. Set it up in Settings, under White label.</p>
      </div>
    );
  return (
    <div className="plans__wl-buy">
      <p className="plans__price">
        {WHITE_LABEL.price} <span className="plans__per">{WHITE_LABEL.per}</span>
      </p>
      <a className="plans__btn" href={booking ? booking.joinUrl : CALL_URL} target="_blank" rel="noreferrer">
        {booking ? (
          <>
            <Video size={16} aria-hidden="true" /> Join call
          </>
        ) : (
          'Book a call'
        )}
      </a>
      <p className="plans__wl-note">
        {booking ? (
          <>
            Your call: <strong>{slotLabel(booking.startsAt)}</strong>.{' '}
            <a href={CALL_URL} target="_blank" rel="noreferrer">
              Reschedule
            </a>
          </>
        ) : (
          'Talk to our team first. We set it up together.'
        )}
      </p>
    </div>
  );
}

// ---------- Prototype controls: not part of the product ----------
// Whether the next payment goes through, and which plan they're on
function TestControls({ fails, onFails }) {
  const [open, setOpen] = useState(false);
  return (
    <section className={`proto ${open ? 'proto--open' : ''}`} aria-label="Prototype controls">
      <button type="button" className="proto__head" aria-expanded={open} onClick={() => setOpen(!open)}>
        <FlaskConical size={16} aria-hidden="true" />
        <span className="proto__title">Prototype controls</span>
        <span className="proto__tag">For testing, not part of the product</span>
        <ChevronDown size={16} className="proto__chevron" aria-hidden="true" />
      </button>
      {open && (
        <div className="proto__body">
          <div className="proto__row">
            <span className="proto__label">Next payment</span>
            <div className="proto__controls">
              <button type="button" className="proto__btn" aria-pressed={!fails} onClick={() => onFails(false)}>
                Goes through
              </button>
              <button type="button" className="proto__btn" aria-pressed={fails} onClick={() => onFails(true)}>
                Fails
              </button>
            </div>
          </div>
          <PlanControlRows />
          <WhiteLabelControlRow />
        </div>
      )}
    </section>
  );
}
