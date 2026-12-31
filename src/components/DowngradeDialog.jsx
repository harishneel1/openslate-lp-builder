import { useEffect, useRef } from 'react';
import { CalendarDays, CircleMinus, HardDrive, Percent, Users, Video, Wallet } from 'lucide-react';
import { showDate } from '../data/coachAccount';
import { PLAN_INFO, monthlyTotal, nextPayment, rupees } from '../data/plan';
import './DowngradeDialog.css';

// ------------------------------------------------------------
// "Downgrade to Basic?" on the pricing page (PlansPage.jsx): what changes,
// and when, before they decide. Nothing changes until the date they've
// paid up to, and until then they can still change their mind.
//
//   ┌────────────────────────────────────────────┐
//   │ Downgrade to Basic?                        │
//   │ ▦ You keep Pro until 26 Jan 2027.          │
//   │   You've already paid for it.              │
//   │ On 26 Jan 2027, you move to Basic          │
//   │ Here's what changes:                       │
//   │ %  10% commission on every sale            │
//   │ …  students, storage, live minutes         │
//   │ ⊖  what they lose                          │
//   │ [Keep Pro]  [Downgrade to Basic]           │
//   └────────────────────────────────────────────┘
//
// Keep is the main button, but downgrading is one click too, the same
// size: no "are you really sure" after this one.
//
// plan: their plan (usePlan), to: the lower plan's id
// onKeep(): closed with nothing changed (Escape and a click outside too)
// onConfirm(): they've downgraded
// ------------------------------------------------------------

const CHANGES = {
  basic: [
    { icon: Percent, title: '10% commission on every sale', note: 'That’s ₹4,000 from a ₹40,000 sale. Right now it’s ₹0.' },
    { icon: Users, title: 'Up to 200 students', note: 'If you have more, nobody is removed. You just can’t add new ones.' },
    { icon: HardDrive, title: '20 GB cloud storage', note: 'If you’ve used more, your files stay. You just can’t upload new ones.' },
    { icon: Video, title: '10,000 live video minutes a month' },
  ],
  pro: [
    { icon: HardDrive, title: '200 GB cloud storage', note: 'If you’ve used more, your files stay. You just can’t upload new ones.' },
    { icon: Video, title: '50,000 live video minutes a month' },
  ],
};

// What each paid plan adds, as on the pricing page
const EXTRAS = {
  pro: 'priority support, certificates, and WhatsApp and email broadcasts',
  growth: 'your success manager, gamification, custom-designed certificates, the affiliate program and upsells',
};
const lost = (from, to) =>
  from === 'growth' && to === 'basic'
    ? 'Your success manager, priority support, certificates, broadcasts, gamification, the affiliate program and upsells.'
    : `${EXTRAS[from].charAt(0).toUpperCase()}${EXTRAS[from].slice(1)}.`;

export default function DowngradeDialog({ plan, to, onKeep, onConfirm }) {
  const ref = useRef(null);
  const from = PLAN_INFO[plan.id].name;
  const name = PLAN_INFO[to].name;
  const until = showDate(nextPayment(plan));

  useEffect(() => {
    const dialog = ref.current;
    if (dialog && !dialog.open) dialog.showModal();
    return () => dialog?.open && dialog.close();
  }, []);

  const rows = [
    ...(to === 'basic'
      ? []
      : [{ icon: Wallet, title: `${rupees(monthlyTotal(to))} a month, with GST`, note: `Instead of ${rupees(monthlyTotal(plan.id))}. You still pay 0% commission.` }]),
    ...CHANGES[to],
    { icon: CircleMinus, title: `You lose what comes with ${from}`, note: lost(plan.id, to) },
  ];

  return (
    <dialog
      ref={ref}
      className="dgr"
      aria-labelledby="dgr-title"
      onCancel={(e) => {
        e.preventDefault();
        onKeep();
      }}
      onClick={(e) => e.target === ref.current && onKeep()}
    >
      <div className="dgr__in">
        <h2 className="dgr__title" id="dgr-title">
          Downgrade to {name}?
        </h2>
        <p className={`dgr__until dgr__until--${plan.id}`}>
          <CalendarDays size={20} aria-hidden="true" />
          <span>
            <strong>
              You keep {from} until {until}.
            </strong>
            {!plan.missed && ' You’ve already paid for it.'}
          </span>
        </p>

        <h3 className="dgr__after">
          On {until}, you move to {name}
        </h3>
        <p className="dgr__after-sub">Here’s what changes:</p>
        <ul className="dgr__list">
          {rows.map(({ icon: Icon, title, note }) => (
            <li key={title} className="dgr__row">
              <Icon size={18} aria-hidden="true" />
              <div>
                <p className="dgr__what">{title}</p>
                {note && <p className="dgr__note">{note}</p>}
              </div>
            </li>
          ))}
        </ul>

        <div className="dgr__actions">
          <button type="button" className="dgr__btn dgr__btn--main" onClick={onKeep} autoFocus>
            Keep {from}
          </button>
          <button type="button" className="dgr__btn" onClick={onConfirm}>
            Downgrade to {name}
          </button>
        </div>
      </div>
    </dialog>
  );
}
