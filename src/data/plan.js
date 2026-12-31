import { useSyncExternalStore } from 'react';

// ------------------------------------------------------------
// The plan the coach is on with us: Basic, Pro or Growth. The avatar menu
// (AccountMenu.jsx) names it, Settings → Plan & billing (PlanSettings.jsx)
// looks after it, and the pricing page (PlansPage.jsx) marks it as current.
//
// A stand-in: kept in this browser. Nothing is charged and no limit
// changes with it. In the real product the server knows the plan and the
// payment gateway takes the monthly payment. Upgrading on the pricing page changes
// it, and so do the prototype controls there and on Plan & billing.
//
//   { id: 'basic' | 'pro' | 'growth',
//     since: when the paid plan started (ms), or null on Basic,
//     changes: upgrades since then: [{ at (ms), from, to (plan ids), total (₹ paid for it) }] }
// ------------------------------------------------------------

const KEY = 'coach-plan';
const CHANGED = 'coach-plan-changed';

// Prices in whole rupees, before GST. In order: later ones cost more.
// perks: what a paid plan is worth having for, on Plan & billing's card.
export const PLAN_INFO = {
  basic: { name: 'Basic', price: 0, commission: '10% commission' },
  pro: {
    name: 'Pro', price: 5000, commission: '0% commission',
    perks: ['0% commission on every sale', 'Unlimited students', 'Priority support'],
  },
  growth: {
    name: 'Growth', price: 15000, commission: '0% commission',
    perks: ['0% commission on every sale', 'Unlimited students', 'Dedicated success manager'],
  },
};
export const PLAN_IDS = Object.keys(PLAN_INFO);
export const TOP_PLAN = PLAN_IDS[PLAN_IDS.length - 1];
const GST_RATE = 0.18;
const withGst = (price) => Math.round(price * (1 + GST_RATE));

// 15000 → '₹15,000'
export const rupees = (n) => `₹${n.toLocaleString('en-IN')}`;

const EMPTY = { id: 'basic', since: null, changes: [] };

let cache = null;
function read() {
  if (!cache) {
    try {
      const saved = JSON.parse(localStorage.getItem(KEY));
      const ok = saved && Object.hasOwn(PLAN_INFO, saved.id) && (saved.id === 'basic' || Number.isFinite(saved.since));
      cache = ok ? { ...EMPTY, ...saved } : EMPTY;
    } catch {
      cache = EMPTY;
    }
  }
  return cache;
}

function write(next) {
  cache = next;
  try {
    localStorage.setItem(KEY, JSON.stringify(next));
  } catch {
    // fine: it just won't be remembered after a reload
  }
  window.dispatchEvent(new Event(CHANGED));
}

function subscribe(fn) {
  const onStorage = (e) => {
    if (e.key === KEY || e.key === null) {
      cache = null;
      fn();
    }
  };
  window.addEventListener(CHANGED, fn);
  window.addEventListener('storage', onStorage);
  return () => {
    window.removeEventListener(CHANGED, fn);
    window.removeEventListener('storage', onStorage);
  };
}

export function usePlan() {
  return useSyncExternalStore(subscribe, read);
}

// The same day n months on, or that month's last day (31 Jan → 28 Feb)
function monthsAfter(ms, n) {
  const d = new Date(ms);
  const day = d.getDate();
  d.setDate(1);
  d.setMonth(d.getMonth() + n);
  d.setDate(Math.min(day, new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate()));
  return d.getTime();
}

// How many monthly payments they've made by now
function paymentsMade(plan, now) {
  let n = 0;
  while (monthsAfter(plan.since, n) <= now) n += 1;
  return n;
}

// When the next payment is due; null on Basic
export const nextPayment = (plan, now = Date.now()) =>
  plan.since === null ? null : monthsAfter(plan.since, paymentsMade(plan, now));

// Our invoices to them, newest first: [{ id, date (ms), planName, total (₹, with GST) }].
// One a month, for the plan they were on that day, and one per change.
export function planInvoices(plan, now = Date.now()) {
  if (plan.since === null) return [];
  const monthly = Array.from({ length: paymentsMade(plan, now) }, (_, i) => {
    const date = monthsAfter(plan.since, i);
    const { name, price } = PLAN_INFO[plan.changes.find((c) => c.at > date)?.from ?? plan.id];
    return { id: `month-${date}`, date, planName: name, total: withGst(price) };
  });
  const changes = plan.changes.map((c) => ({ id: `change-${c.at}`, date: c.at, planName: PLAN_INFO[c.to].name, total: c.total }));
  return [...monthly, ...changes].sort((a, b) => b.date - a.date);
}

// ---------- Upgrading ----------
// What moving up to plan `id` costs, GST included:
//   { now: charged today, monthly: charged every month after, on: the next monthly payment (ms) }
// From Basic it's a full month, starting today. From Pro to Growth it's
// only the difference, for the days left before their next payment, and
// that date stays the same.
export function upgradeCost(plan, id, now = Date.now()) {
  const monthly = withGst(PLAN_INFO[id].price);
  if (plan.since === null) return { now: monthly, monthly, on: monthsAfter(now, 1) };
  const on = nextPayment(plan, now);
  const began = monthsAfter(plan.since, paymentsMade(plan, now) - 1);
  const left = (on - now) / (on - began);
  return { now: Math.max(1, Math.round((monthly - withGst(PLAN_INFO[plan.id].price)) * left)), monthly, on };
}

// They've paid: on the new plan straight away
export function upgradePlan(id, now = Date.now()) {
  const plan = read();
  if (plan.since === null) write({ id, since: now, changes: [] });
  else write({ ...plan, id, changes: [...plan.changes, { at: now, from: plan.id, to: id, total: upgradeCost(plan, id, now).now }] });
}

// Prototype controls: put them on a plan, about two months in
export const demoPlan = (id) =>
  write(id === 'basic' ? EMPTY : { id, since: monthsAfter(Date.now(), -2) - 5 * 24 * 60 * 60 * 1000, changes: [] });
