import { contractOf, getAllServices } from './mockServices';
import { couponOffIn, couponOffLabel, formatMoney, payAmount } from './contractPricing';
import { contractLabel } from './uniqueNames';

// ------------------------------------------------------------
// Coupons: a code that takes a percentage or a fixed amount off a contract's price, made on
// the Coupons tab (CouponsPage.jsx) and typed in at any checkout that
// sells a paid contract: a contract's own checkout, a course's (the same
// page), a 1:1 call's and a paid webinar's sign-up page (CouponBox.jsx).
//
//   { id, code: 'SAVE30',
//     kind: 'percent' | 'amount',
//     percent: 1–100 (kind percent),
//     amountInr: whole rupees (kind amount). People paying in dollars or
//       euros get the same in their currency (couponOffIn, contractPricing.js).
//     contracts: 'all' | ['svc-…', …],
//     startsAt: ISO, endsAt: ISO | null (never ends),
//     off: true when the coach turned it off by hand,
//     uses: how many paid sign-ups used it,
//     createdAt }
//
// Its status comes from the clock, so nobody has to switch it on or off:
//   scheduled  before startsAt
//   live       between startsAt and endsAt (or no end)
//   ended      after endsAt
//   off        turned off by hand (it can be turned back on)
//
// Everything about a coupon can be changed, used or not: each sale keeps
// the code and discount it got, so old receipts stay true. It can be
// deleted only while it's never been used;
// after that it's turned off instead.
//
// Kept in this browser for the mock, with three examples the first time
// (WELCOME10 and FRIEND20 were the old fixed codes, so older sign-ups
// that name them still match).
// ------------------------------------------------------------

const KEY = 'pagebuilder:coupons';
export const COUPONS_KEY = KEY;
export const COUPONS_EVENT = 'coupons-changed';

export const CODE_MAX = 20;

// Letters and numbers only, in capitals: what the code box keeps as they type
export const cleanCode = (text) => String(text ?? '').toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, CODE_MAX);

function seed() {
  // Days from today: starting at 12:00 AM, or ending at 11:59 PM, as the panel makes them
  const day = (days, end = false) => {
    const d = new Date();
    d.setDate(d.getDate() + days);
    d.setHours(end ? 23 : 0, end ? 59 : 0, 0, 0);
    return d.toISOString();
  };
  return [
    { id: 'cpn_welcome10', code: 'WELCOME10', percent: 10, contracts: 'all', startsAt: day(-60), endsAt: null, off: false, uses: 14, createdAt: day(-60) },
    { id: 'cpn_friend20', code: 'FRIEND20', percent: 20, contracts: 'all', startsAt: day(-30), endsAt: day(5, true), off: false, uses: 6, createdAt: day(-30) },
    { id: 'cpn_diwali30', code: 'DIWALI30', percent: 30, contracts: 'all', startsAt: day(-40), endsAt: day(-33, true), off: false, uses: 21, createdAt: day(-41) },
  ];
}

export function loadCoupons() {
  try {
    const raw = localStorage.getItem(KEY);
    if (raw === null) {
      const first = seed();
      localStorage.setItem(KEY, JSON.stringify(first));
      return first;
    }
    const list = JSON.parse(raw);
    return Array.isArray(list) ? list.filter((c) => c && typeof c.id === 'string' && typeof c.code === 'string') : [];
  } catch {
    return [];
  }
}

function saveAll(list) {
  try {
    localStorage.setItem(KEY, JSON.stringify(list));
  } catch {
    return false;
  }
  window.dispatchEvent(new Event(COUPONS_EVENT));
  return true;
}

// Runs fn when coupons change, here or in another tab; returns the stop function
export function onCouponsChange(fn) {
  const onStorage = (e) => e.key === KEY && fn();
  window.addEventListener(COUPONS_EVENT, fn);
  window.addEventListener('storage', onStorage);
  return () => {
    window.removeEventListener(COUPONS_EVENT, fn);
    window.removeEventListener('storage', onStorage);
  };
}

export const findCoupon = (code) => loadCoupons().find((c) => c.code === cleanCode(code)) ?? null;

// Another coupon already has this code (codes are one each, ever)
export const codeTaken = (code, exceptId = null) => loadCoupons().some((c) => c.code === cleanCode(code) && c.id !== exceptId);

// Makes a new coupon, or changes one (with id). → the coupon, or null when it couldn't save.
// kind 'percent' with percent, or 'amount' with amountInr.
export function saveCoupon({ id = null, code, kind = 'percent', percent, amountInr, contracts, startsAt, endsAt }) {
  const list = loadCoupons();
  const fixed = kind === 'amount';
  const fields = {
    code: cleanCode(code),
    kind: fixed ? 'amount' : 'percent',
    percent: fixed ? null : Math.min(100, Math.max(1, Math.round(Number(percent) || 0))),
    amountInr: fixed ? Math.max(1, Math.round(Number(amountInr) || 0)) : null,
    contracts: contracts === 'all' ? 'all' : [...new Set(contracts)],
    startsAt,
    endsAt: endsAt ?? null,
  };
  if (id) {
    const old = list.find((c) => c.id === id);
    if (!old) return null;
    const next = { ...old, ...fields };
    return saveAll(list.map((c) => (c.id === id ? next : c))) ? next : null;
  }
  const made = {
    id: `cpn_${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`,
    ...fields,
    off: false,
    uses: 0,
    createdAt: new Date().toISOString(),
  };
  return saveAll([made, ...list]) ? made : null;
}

export function setCouponOff(id, off) {
  return saveAll(loadCoupons().map((c) => (c.id === id ? { ...c, off } : c)));
}

// Only a coupon nobody has used
export function deleteCoupon(id) {
  const list = loadCoupons();
  if (list.find((c) => c.id === id)?.uses > 0) return false;
  return saveAll(list.filter((c) => c.id !== id));
}

// A sign-up went through with this coupon: one more use
export function recordCouponUse(code) {
  const list = loadCoupons();
  if (!list.some((c) => c.code === code)) return false;
  return saveAll(list.map((c) => (c.code === code ? { ...c, uses: (c.uses ?? 0) + 1 } : c)));
}

// ---------- Status ----------

export function statusOf(c, now = Date.now()) {
  if (c.off) return 'off';
  if (Date.parse(c.startsAt) > now) return 'scheduled';
  if (c.endsAt && Date.parse(c.endsAt) <= now) return 'ended';
  return 'live';
}

export const STATUS_LABELS = { live: 'Live', scheduled: 'Scheduled', ended: 'Ended', off: 'Off' };

// ---------- Contracts ----------

// The contracts a coupon can be for: every paid one, newest first.
// → [{ id, title, priceLabel, amount, currency }]
export function paidContracts() {
  return getAllServices()
    .map((s) => contractOf(s))
    .filter((c) => c.type !== 'free')
    .map((c) => {
      const price = c.prices.find((p) => p.currency === 'INR' && p.price > 0) ?? c.prices.find((p) => p.price > 0);
      return price ? { id: c.id, title: contractLabel(c), amount: payAmount(price), currency: price.currency } : null;
    })
    .filter(Boolean)
    .map((c) => ({ ...c, priceLabel: formatMoney(c.amount, c.currency) }));
}

export const appliesTo = (c, contractId) => c.contracts === 'all' || (contractId != null && c.contracts.includes(contractId));

// "All paid contracts", "Career clarity call", "Career clarity call + 2 more".
// Contracts deleted since are left out.
export function contractsLabel(c, all = paidContracts()) {
  if (c.contracts === 'all') return 'All paid contracts';
  const names = c.contracts.map((id) => all.find((x) => x.id === id)?.title).filter(Boolean);
  if (names.length === 0) return 'No contracts';
  return names.length === 1 ? names[0] : `${names[0]} + ${names.length - 1} more`;
}

// ---------- At checkout ----------

// What someone typed, for the contract they're buying →
//   { coupon: { code, percent } or { code, amountInr } } or { error: 'SAVE20 ended on 2 Dec.' }
export function checkCoupon(typed, contractId, now = Date.now()) {
  const code = cleanCode(typed);
  if (!code) return { error: 'Enter a coupon code.' };
  const c = findCoupon(code);
  if (!c) return { error: `${code} isn’t a valid coupon. Check the spelling.` };
  const status = statusOf(c, now);
  if (status === 'off') return { error: `${code} isn’t active right now.` };
  if (status === 'scheduled') return { error: `${code} starts on ${shortDate(c.startsAt, now)}.` };
  if (status === 'ended') return { error: `${code} ended on ${shortDate(c.endsAt, now)}.` };
  if (!appliesTo(c, contractId)) return { error: `${code} can’t be used for this.` };
  return { coupon: applied(c) };
}

// What a checkout keeps once it's applied: { code, percent } or { code, amountInr }
export const applied = (c) => (isFixed(c) ? { code: c.code, amountInr: c.amountInr } : { code: c.code, percent: c.percent });

export const isFixed = (c) => c?.kind === 'amount';

// "30% off" or "₹500 off", for the list
export const discountLabel = (c) => couponOffLabel(applied(c), 'INR');

// A fixed amount in the other currencies: [{ currency, label: '$6' }]
export const amountAbroad = (amountInr) =>
  ['USD', 'EUR'].map((currency) => ({ currency, label: formatMoney(couponOffIn(amountInr, currency), currency) }));

// ?coupon=SAVE30 on a checkout's address: the code to try straight away
export const couponFromAddress = () =>
  typeof window === 'undefined' ? '' : cleanCode(new URLSearchParams(window.location.search).get('coupon'));

// A checkout link with the coupon on it
export function withCoupon(url, code) {
  const u = new URL(url, window.location.origin);
  u.searchParams.set('coupon', code);
  return u.toString();
}

// ---------- Dates in words ----------

const zoneName = (d) =>
  new Intl.DateTimeFormat('en-IN', { timeZoneName: 'short' }).formatToParts(d).find((p) => p.type === 'timeZoneName')?.value ?? '';

const timeOf = (d) => d.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' });

// "2 Dec", or "2 Dec 2025" when it's not this year
export function shortDate(iso, now = Date.now()) {
  const d = new Date(iso);
  const sameYear = d.getFullYear() === new Date(now).getFullYear();
  return d.toLocaleDateString('en-GB', { day: 'numeric', month: 'short', ...(sameYear ? {} : { year: 'numeric' }) });
}

// "Sun 14 Dec, 11:59 PM IST"
export function longWhen(iso, now = Date.now()) {
  const d = new Date(iso);
  const weekday = d.toLocaleDateString('en-GB', { weekday: 'short' });
  return `${weekday} ${shortDate(iso, now)}, ${timeOf(d)} ${zoneName(d)}`.trim();
}

const plural = (n, word) => `${n} ${word}${n === 1 ? '' : 's'}`;

// "7 days", "24 hours", "3 hours", "2 days and 4 hours"
export function lengthInWords(ms) {
  const hours = Math.round(ms / 3_600_000);
  if (hours < 1) return 'under an hour';
  if (hours < 48) return plural(hours, 'hour');
  const days = Math.floor(hours / 24);
  const rest = hours % 24;
  return rest === 0 || days >= 7 ? plural(Math.round(hours / 24), 'day') : `${plural(days, 'day')} and ${plural(rest, 'hour')}`;
}

// How far off, roughly: "in 3 days", "in 5 hours", "in 20 minutes"
function inWords(ms) {
  const mins = Math.max(1, Math.round(ms / 60_000));
  if (mins < 60) return `in ${plural(mins, 'minute')}`;
  const hours = Math.round(mins / 60);
  if (hours < 24) return `in ${plural(hours, 'hour')}`;
  return `in ${plural(Math.round(hours / 24), 'day')}`;
}

// The list's When column: { main, sub }
//   live       "Ends in 3 days" / "No end date"        "Since 3 Dec" / "3 Dec – 14 Dec"
//   scheduled  "Starts in 2 days"                       "12 Dec – 19 Dec"
//   ended      "Ended 2 Dec"                            "25 Nov – 2 Dec"
//   off        "Turned off"                             (its dates)
export function whenOf(c, now = Date.now()) {
  const status = statusOf(c, now);
  const start = Date.parse(c.startsAt);
  const end = c.endsAt ? Date.parse(c.endsAt) : null;
  const range = end ? `${shortDate(c.startsAt, now)} – ${shortDate(c.endsAt, now)}` : `From ${shortDate(c.startsAt, now)}, no end date`;
  if (status === 'off') return { main: 'Turned off', sub: range };
  if (status === 'scheduled') return { main: `Starts ${inWords(start - now)}`, sub: range };
  if (status === 'ended') return { main: `Ended ${shortDate(c.endsAt, now)}`, sub: range };
  if (!end) return { main: 'No end date', sub: `Since ${shortDate(c.startsAt, now)}` };
  return { main: `Ends ${inWords(end - now)}`, sub: range };
}

// A code to suggest: SAVE30 (30%), FLAT500 (₹500), or SAVE30B… when that's taken
export function suggestCode(value, kind = 'percent') {
  const n = Math.max(1, Math.round(Number(value) || 0));
  const base =
    !(Number(value) > 0) ? 'WELCOME' : kind === 'amount' ? `FLAT${n}` : n >= 100 ? 'FREE' : `SAVE${n}`;
  if (!codeTaken(base)) return base;
  for (const letter of 'ABCDEFGHJKLMNPQRSTUVWXYZ') if (!codeTaken(`${base}${letter}`)) return `${base}${letter}`;
  return `${base}${Math.random().toString(36).slice(2, 5).toUpperCase()}`;
}
