import { useSyncExternalStore } from 'react';

// ------------------------------------------------------------
// The plan the coach is on with us: Basic, Pro or Growth. The avatar menu
// (AccountMenu.jsx) names it, Settings → Plan & billing (PlanSettings.jsx)
// looks after it, and the pricing page (PlansPage.jsx) marks it as current.
//
// A stand-in: kept in this browser. Nothing is charged and no limit
// changes with it. In the real product the server knows the plan and the
// payment gateway takes the monthly payment. Upgrading and downgrading on the
// pricing page change it, and so do the prototype controls there and on
// Plan & billing.
//
//   { id: 'basic' | 'pro' | 'growth',
//     since: when the paid plan started (ms), or null on Basic,
//     changes: upgrades since then: [{ at (ms), from, to (plan ids), total (₹ paid for it) }],
//     next: the lower plan they've picked: { id, on (ms, when it starts) }, or null,
//     past: invoices from before a downgrade, as planInvoices gives them,
//     log: every plan they've been on and when it started, oldest first:
//       [{ at (ms), id }]. Basic before the first. planAt reads it. }
// ------------------------------------------------------------

const KEY = 'coach-plan';
const CHANGED = 'coach-plan-changed';

// Prices in whole rupees, before GST. In order: later ones cost more.
// perks: what a paid plan is worth having for, on Plan & billing's card.
export const PLAN_INFO = {
  basic: { name: 'Basic', price: 0, commission: '10% commission', commissionRate: 0.1 },
  pro: {
    name: 'Pro', price: 5000, commission: '0% commission', commissionRate: 0,
    perks: ['0% commission on every sale', 'Unlimited students', 'Priority support'],
  },
  growth: {
    name: 'Growth', price: 15000, commission: '0% commission', commissionRate: 0,
    perks: ['0% commission on every sale', 'Unlimited students', 'Dedicated success manager'],
  },
};
export const PLAN_IDS = Object.keys(PLAN_INFO);
export const TOP_PLAN = PLAN_IDS[PLAN_IDS.length - 1];
const GST_RATE = 0.18;
const withGst = (price) => Math.round(price * (1 + GST_RATE));
// What a month on plan `id` costs, GST included
export const monthlyTotal = (id) => withGst(PLAN_INFO[id].price);

// 15000 → '₹15,000'
export const rupees = (n) => `₹${n.toLocaleString('en-IN')}`;

const EMPTY = { id: 'basic', since: null, changes: [], next: null, past: [], log: [] };

let cache = null;
function read() {
  if (!cache) {
    try {
      const saved = JSON.parse(localStorage.getItem(KEY));
      const ok = saved && Object.hasOwn(PLAN_INFO, saved.id) && (saved.id === 'basic' || Number.isFinite(saved.since));
      cache = ok ? { ...EMPTY, ...saved } : EMPTY;
      // Saved before the log was kept: worked out from what it does say
      if (ok && !saved.log && cache.since !== null)
        cache.log = [{ at: cache.since, id: cache.changes[0]?.from ?? cache.id }, ...cache.changes.map((c) => ({ at: c.at, id: c.to }))];
      // The day they picked to move down has come
      if (cache.next && cache.next.on <= Date.now()) cache = movedDown(cache, cache.next.on);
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

// Calls fn when the plan changes, here or in another tab. Returns the unsubscribe.
export function onPlanChange(fn) {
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
  return useSyncExternalStore(onPlanChange, read);
}

// The id of the plan they were on at a moment: what a sale made then is
// charged by (earnings.js), whatever plan they're on now
export function planAt(ms) {
  const { log, next } = read();
  if (next && ms >= next.on) return next.id;
  return log.reduce((id, entry) => (entry.at <= ms ? entry.id : id), 'basic');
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
  if (plan.since === null) return plan.past;
  const monthly = Array.from({ length: paymentsMade(plan, now) }, (_, i) => {
    const date = monthsAfter(plan.since, i);
    const { name, price } = PLAN_INFO[plan.changes.find((c) => c.at > date)?.from ?? plan.id];
    return { id: `month-${date}`, date, planName: name, total: withGst(price) };
  });
  const changes = plan.changes.map((c) => ({ id: `change-${c.at}`, date: c.at, planName: PLAN_INFO[c.to].name, total: c.total }));
  return [...monthly, ...changes, ...plan.past].sort((a, b) => b.date - a.date);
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

// They've paid: on the new plan straight away. A downgrade they'd picked is off.
export function upgradePlan(id, now = Date.now()) {
  const plan = read();
  const log = [...plan.log, { at: now, id }];
  if (plan.since === null) write({ ...plan, id, since: now, log });
  else write({ ...plan, id, log, next: null, changes: [...plan.changes, { at: now, from: plan.id, to: id, total: upgradeCost(plan, id, now).now }] });
}

// ---------- Downgrading ----------
// They keep the plan they've paid for until the next payment would be due,
// and move down that day. No refund, and nothing to pay now.
export function downgradePlan(id, now = Date.now()) {
  const plan = read();
  write({ ...plan, next: { id, on: nextPayment(plan, now) } });
}

// They've changed their mind: the downgrade is off
export const keepPlan = () => write({ ...read(), next: null });

// The plan once the downgrade has happened, on day `on`. The lower plan
// starts afresh that day; the invoices so far are kept as they are.
function movedDown(plan, on) {
  const { id } = plan.next;
  return {
    ...EMPTY,
    id,
    since: id === 'basic' ? null : on,
    past: planInvoices(plan, plan.next.on - 1),
    log: [...plan.log, { at: on, id }],
  };
}

// Prototype controls: the day of the downgrade is today
export const demoMoveDown = () => write(movedDown(read(), Date.now()));

// Prototype controls: put them on a plan, about two months in
export function demoPlan(id) {
  const since = monthsAfter(Date.now(), -2) - 5 * 24 * 60 * 60 * 1000;
  write(id === 'basic' ? EMPTY : { ...EMPTY, id, since, log: [{ at: since, id }] });
}
