import { CalendarDays, Check, Download } from 'lucide-react';
import SaleExample from '../components/SaleExample';
import { showDate } from '../data/coachAccount';
import { PLANS_HREF } from '../data/cloudStorage';
import { forgetDuePopup, paymentDue } from '../data/paymentDue';
import {
  PLAN_IDS,
  PLAN_INFO,
  TOP_PLAN,
  demoMissed,
  demoMoveDown,
  demoPlan,
  keepPlan,
  monthlyTotal,
  nextPayment,
  payMissed,
  planInvoices,
  rupees,
  usePlan,
} from '../data/plan';
import '../components/AccountSections.css'; // buttons and sections, as Account's
import './PlanSettings.css';

// ------------------------------------------------------------
// Settings → Plan & billing: the coach's plan with us (data/plan.js).
//
//   ┌──────────────────────────────────────────────────────────┐
//   │ Your plan                      ✓ 0% commission on every… │
//   │ Pro                            ✓ Unlimited students      │
//   │ ₹5,000 + GST / month           ✓ Priority support        │
//   │ [Change plan]                                            │
//   │ Next payment on 26 Jan 2027                              │
//   └──────────────────────────────────────────────────────────┘
//   Invoices
//   26 Dec 2026   Pro plan   Paid   ₹5,900          [Download]
//
// The card looks different on each plan: Basic is plain, with what Pro
// would save on a sale; Pro is OpenSlate's sunrise; Growth is dark. The
// account menu's plan tag matches (AccountMenu.css).
//
// Moving to a lower plan on a date: the last line says so, and Keep Pro
// calls it off, beside Change plan.
//
// Basic: Upgrade plan, and their invoices only if they were on a paid plan
// before.
// The card's button opens the pricing page, the only way to upgrade or
// downgrade: there's no Cancel here on purpose.
// No usage here on purpose: how much of a limit they've used isn't shown.
// ------------------------------------------------------------

export default function PlanSettings() {
  const plan = usePlan();
  const { name, price, commission, perks } = PLAN_INFO[plan.id];
  const { next } = plan; // the lower plan they're moving to, or null
  const paid = plan.id !== 'basic';
  const invoices = planInvoices(plan);
  const due = paymentDue(plan); // a payment that didn't go through, or null

  return (
    <>
      <div className="oh__panel-head">
        <h2 className="oh__panel-title">Plan & billing</h2>
        <p className="oh__panel-sub">Your OpenSlate plan and what you’ve paid for it.</p>
      </div>

      <div className="settings__body">
        <section className={`pln-card pln-card--${plan.id}`} aria-labelledby="pln-name">
          <div className="pln-card__main">
            <p className="pln-card__label">Your plan</p>
            <h3 className="pln-card__name" id="pln-name">
              {name}
            </h3>
            <p className="pln-card__price">
              {paid ? (
                <>
                  <strong>{rupees(price)}</strong> + GST / month
                </>
              ) : (
                `No monthly fee, ${commission}`
              )}
            </p>
            <div className="pln-card__actions">
              {next && (
                <button type="button" className="pln-btn pln-btn--main" onClick={keepPlan}>
                  Keep {name}
                </button>
              )}
              <a className={`pln-btn ${next ? '' : 'pln-btn--main'}`} href={PLANS_HREF}>
                {paid ? 'Change plan' : 'Upgrade plan'}
              </a>
            </div>
          </div>
          <div className="pln-card__side">
            {paid ? (
              <ul className="pln-perks">
                {perks.map((perk) => (
                  <li key={perk}>
                    <Check size={16} strokeWidth={2.5} aria-hidden="true" />
                    {perk}
                  </li>
                ))}
              </ul>
            ) : (
              <SaleExample />
            )}
          </div>
          {paid && (
            <p className="pln-card__foot">
              <CalendarDays size={16} aria-hidden="true" />
              {due
                ? `${rupees(due.amount)} ${due.state === 'closed' ? 'was' : 'is'} due by ${showDate(due.payBy)}`
                : next
                ? `${name} until ${showDate(next.on)}, then ${PLAN_INFO[next.id].name}${
                    next.id === 'basic' ? '. No more payments.' : ` at ${rupees(monthlyTotal(next.id))} a month with GST.`
                  }`
                : `Next payment on ${showDate(nextPayment(plan))}`}
            </p>
          )}
        </section>

        {invoices.length > 0 && (
          <section className="pln-block" aria-labelledby="pln-invoices">
            <h3 className="acs-section__title" id="pln-invoices">
              Invoices
            </h3>
            <InvoiceList invoices={invoices} />
          </section>
        )}
      </div>
    </>
  );
}

// Download opens the invoice in a new tab (PlanInvoicePage.jsx), to save as
// a PDF, as Download invoice does in Sales → Transactions.
function InvoiceList({ invoices }) {
  return (
    <ul className="pln-invoices">
      {invoices.map((inv) => (
        <li key={inv.id} className="pln-invoice">
          <span className="pln-invoice__date">{showDate(inv.date)}</span>
          <span className="pln-invoice__what">{inv.planName} plan</span>
          <span className="pln-invoice__paid">Paid</span>
          <span className="pln-invoice__total">{rupees(inv.total)}</span>
          <a
            className="acs-btn acs-btn--quiet"
            href={`/?mock=plan-invoice&id=${encodeURIComponent(inv.id)}`}
            target="_blank"
            rel="noreferrer"
            aria-label={`Download the invoice from ${showDate(inv.date)}`}
          >
            <Download size={16} aria-hidden="true" />
            <span className="pln-invoice__dl">Download</span>
          </a>
        </li>
      ))}
    </ul>
  );
}

// ---------- Prototype controls (SettingsPage.jsx shows them) ----------
export function PlanControlRows() {
  const plan = usePlan();
  const payment = paymentDue(plan)?.state ?? 'paid';
  return (
    <>
      <div className="proto__row">
        <span className="proto__label">Plan</span>
        <div className="proto__controls">
          {PLAN_IDS.map((id) => (
            <button key={id} type="button" className="proto__btn" aria-pressed={plan.id === id} onClick={() => demoPlan(id)}>
              {PLAN_INFO[id].name}
              {id === TOP_PLAN ? ' (top plan)' : ''}
            </button>
          ))}
        </div>
      </div>
      <div className="proto__row">
        <span className="proto__label">Monthly payment</span>
        <div className="proto__controls">
          {[
            ['paid', 'Paid'],
            ['due', 'Payment due'],
            ['closed', 'Closed'],
          ].map(([id, label]) => (
            <button
              key={id}
              type="button"
              className="proto__btn"
              aria-pressed={payment === id}
              onClick={() => {
                forgetDuePopup();
                if (id === 'paid') payMissed();
                else demoMissed(id);
              }}
            >
              {label}
            </button>
          ))}
          <a className="proto__btn" href="/web/courses" target="_blank" rel="noreferrer">
            See it as a student
          </a>
          <p className="proto__note">
            Payment due: it failed today. Closed: the 7 days are over, so students only see the closed page (sign in
            with any mobile number and any 6 digits). On Basic, these put you on Pro first.
          </p>
        </div>
      </div>
      {plan.next && (
        <div className="proto__row">
          <span className="proto__label">Downgrade</span>
          <div className="proto__controls">
            <button type="button" className="proto__btn" onClick={demoMoveDown}>
              Jump to {showDate(plan.next.on)}
            </button>
          </div>
        </div>
      )}
    </>
  );
}
