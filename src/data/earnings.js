import { peopleOf, onSignupsChange } from './webinarSignups';
import { loadBookings, onBookingsChange } from './bookingsStore';
import { allContractSignups, getContractSignup, onContractSignupsChange, refundSignup } from './contractSignupsStore';
import { courseOfContract } from './courses';
import { funnelTypes } from './funnelTypes';
import { webinarWhen } from './webinar';
import { coachZone } from './buildBookingsJson';
import { funnelName } from '../utils/funnelName';
import { onPayoutsChange, payoutState } from './payouts';
import { PLAN_INFO, onPlanChange, planAt } from './plan';
import { initials } from '../utils/initials';
import { addressLine, gstOfSettings, loadInvoiceSettings } from './invoiceSettings';
import { RATE_TO_INR, couponOffLabel } from './contractPricing';

// ------------------------------------------------------------
// Earnings: what the coach gets from each sale, and when it reaches their
// bank (Sales → Payouts, screens/PayoutsTab.jsx).
//
// We never hold the money. People pay into the coach's own Razorpay
// account: Razorpay takes its fee, our commission comes to us, and the
// rest goes to the coach's bank by itself (Razorpay's Control of Funds,
// for technology partners). So there's no balance to keep and nothing to
// withdraw.
//
// Two kinds of entry, newest first:
//   sale    someone paid: +what the coach gets (net)
//   refund  money given back to a buyer: −what they got back. Payouts
//           shows it as the sale's status, not as a line. (How refunds
//           work without a balance is still to be decided.)
//
// All amounts are in paise (whole numbers), so ₹14,174.50 is 1417450.
// Never rupees with decimals: 0.1 + 0.2 isn't 0.3 in JavaScript.
//
// What comes off a sale depends on the plan the coach was on when it was
// made (planAt in data/plan.js), so changing plan never changes old sales:
//   Basic         10%, with the payment gateway's fee inside it
//   Pro, Growth   the gateway's fee alone (GATEWAY_RATE)
// The pages only ever show the final amount: never the rate, what came
// off or what a plan saves. On purpose.
//
// When it reaches the bank (bankTimeOf): BANK_DAYS working days after the
// sale, by 6 pm in India. Bank holidays aren't counted here; in the real
// product Razorpay tells us when each settlement is made. Until KYC is
// verified nothing can be sent: the sale waits, and the days count from
// when it's verified.
//
// Where entries come from:
//   - this browser's real sign-ups and bookings: every paid webinar
//     sign-up (webinarSignups.js) and paid call booking (bookingsStore.js)
//     is a sale, and every refunded sign-up is a refund, so the money
//     matches the webinar and call pages
//   - payments on contracts' own checkout pages (contractSignupsStore.js):
//     a course's Buy button, and any other contract sold on its own page.
//     A course's are named after the course, kind 'course'; the rest are
//     'product'. A refunded one is a refund. So the money matches the
//     course's Students tab.
//   - demo history: about 80 days of sample sales and a refund, made once (seedDemoEarnings) so the page has
//     something real-looking in it. Remove for production.
//   - sample sales made on the page (Prototype controls)
// Call bookings that are cancelled stay sales: cancelling a call doesn't
// refund it (BookingDrawer.jsx). Refunding one by hand is round 2.
//
// Not yet (later rounds): invoices for GST, TDS and TCS, month summaries,
// failed payouts, and our commission on sales in dollars and euros, which
// Razorpay can't split (they're treated like rupee sales here).
//
// Orders (Sales → Transactions, ordersOf): every sale, plus what never
// reaches the ledger: free sign-ups and failed payments. A sale paid in
// USD or EUR keeps what the buyer paid in their currency (paidMinor:
// cents) and the rate it became rupees at; its gross and everything in
// the ledger are rupees. Refunding from a payment (refundOrder) takes the
// whole refund out of the coach's balance: our fee isn't given back.
// A payment on a contract's checkout page is refunded on its sign-up
// itself (refundSignup), once only, so a course refunded from Sales loses
// its student their access, as one refunded on the course does.
// Each paid order has an invoice in the coach's name (invoiceFrom), numbered
// <code>/<year>/<running number> like TagMango's.
//
// Kept in this browser (localStorage) under KEY:
//   { version, seededAt, demo: [entry], demoOrders: [free or failed order],
//     samples: [sale entry], refunds: [refund], settledBefore, hideDemo }
//   refunds:        made from Transactions: { id, saleId, at, minor }, minor
//                   in the payment's own currency (not for checkout
//                   payments: those are kept on the sign-up)
//   settledBefore:  Prototype controls' "Send everything to the bank now":
//                   sales made before it have reached the bank (ms), or null
//   hideDemo:       "Start empty": leave the demo history out
// ------------------------------------------------------------

const KEY = 'pagebuilder:earnings';
const CHANGED_EVENT = 'earnings-changed';

// The payment gateway's fee: 2% and 18% GST on it. Change it here:
// everything follows. (Razorpay's real fee depends on how they paid.)
export const GATEWAY_RATE = 0.0236;

// What comes off a sale made at this moment. Basic's 10% has the
// gateway's fee inside it; the others pay that fee alone.
const cutAt = (ms) => Math.max(PLAN_INFO[planAt(ms)].commissionRate, GATEWAY_RATE);

// How long a sale takes to reach the coach's bank, in working days.
// Check it against our Razorpay account's settlement time.
export const BANK_DAYS = 2;
export const BANK_DAYS_LABEL = `${BANK_DAYS} working days`;

// The coach's business, as their invoices began. What they show now
// comes from Settings → Payment details → Your invoices: use invoiceFrom().
// invoiceCode (the first part of every invoice number) stays from here.
export const BUSINESS = {
  name: 'Harish Neel',
  initials: 'HN',
  address: '7/4, 6th street, 1st cross, Dr. Subbarayan nagar, Kodambakkam, Chennai 600024',
  gstin: null,
  invoiceCode: '6f63', // the first part of every invoice number
};

// What buyers can pay in, and what a unit was worth in rupees (made-up
// rates for the prototype; the payment gateway gives the real one)
// Who an invoice is from (Settings → Payment details → Your invoices):
//   { name, legalName, initials, address, gstin, gstState, note, send,
//     invoiceCode }
// name: the name they chose for invoices. When they've said they're
// registered for GST (Address & invoice), the GSTIN goes on too, and the
// name it's registered to (legalName) when that's different from name; a
// GST invoice's address is the registered one. The prototype works this out when the invoice is
// opened, so old invoices change with it; the real product fixes each
// invoice's details when it's issued.
export function invoiceFrom(now = Date.now()) {
  const s = loadInvoiceSettings();
  const business = gstOfSettings(s);
  const name = s.displayName.trim() || BUSINESS.name;
  const gstin = business?.gstin || null;
  return {
    ...BUSINESS,
    name,
    legalName: business?.name && business.name.toLowerCase() !== name.toLowerCase() ? business.name : null,
    initials: initials(name),
    address: gstin && !s.regSame ? addressLine(s.regAddress, s.regPin) : addressLine(s.address, s.pin),
    gstin,
    gstState: business?.state || null,
    note: s.note.trim(),
    send: s.send,
  };
}

export const CURRENCIES = {
  INR: { symbol: '₹', locale: 'en-IN', rate: RATE_TO_INR.INR, words: ['Rupees', 'Paise'] },
  USD: { symbol: '$', locale: 'en-US', rate: RATE_TO_INR.USD, words: ['US Dollars', 'Cents'] },
  EUR: { symbol: '€', locale: 'en-IE', rate: RATE_TO_INR.EUR, words: ['Euros', 'Cents'] },
};

const HOUR = 3_600_000;
const DAY = 24 * HOUR;
const IST = 5.5 * HOUR; // banks, and the demo, run on India time

// Start of the India day that `ms` falls on
const istDayStart = (ms) => Math.floor((ms + IST) / DAY) * DAY - IST;

// When a sale made (or freed to go) at this moment is in their bank:
// 6 pm in India, BANK_DAYS working days on
export function bankTimeOf(at) {
  let day = istDayStart(at);
  for (let left = BANK_DAYS; left > 0; ) {
    day += DAY;
    const weekday = new Date(day + IST).getUTCDay();
    if (weekday !== 0 && weekday !== 6) left -= 1;
  }
  return day + 18 * HOUR;
}

// ---------- Money ----------

// 1417450 → '₹14,174.50', 1417400 → '₹14,174' (paise only when there are some)
// sign: true → '+₹14,174' and '−₹39,686'
export function money(paise, { sign = false } = {}) {
  const n = Math.round(Number(paise) || 0);
  const abs = Math.abs(n);
  const whole = abs % 100 === 0;
  const text = (abs / 100).toLocaleString('en-IN', {
    minimumFractionDigits: whole ? 0 : 2,
    maximumFractionDigits: 2,
  });
  const prefix = n < 0 ? '−' : sign && n > 0 ? '+' : '';
  return `${prefix}₹${text}`;
}

// What they typed in the amount box → paise, or NaN.
// '14,174.5', '₹ 14174.50', '14174' are all fine; more than two decimals isn't.
export function parseRupees(text) {
  const clean = String(text ?? '').replace(/[₹,\s]/g, '');
  if (!/^\d+(\.\d{0,2})?$/.test(clean)) return NaN;
  return Math.round(Number(clean) * 100);
}

// paise → what goes in the amount box: '14174.5' → '14174.50', '14174'
export const rupeesInput = (paise) => (paise % 100 === 0 ? String(paise / 100) : (paise / 100).toFixed(2));

// An amount in its own currency, from cents/paise: '$158.99', '€19', '₹1,499'
export function moneyIn(minor, currency = 'INR') {
  if (currency === 'INR') return money(minor);
  const c = CURRENCIES[currency] ?? CURRENCIES.USD;
  const n = Math.abs(Math.round(minor));
  const text = (n / 100).toLocaleString(c.locale, {
    minimumFractionDigits: n % 100 === 0 ? 0 : 2,
    maximumFractionDigits: 2,
  });
  return `${minor < 0 ? '−' : ''}${c.symbol}${text}`;
}

// What they typed in an amount box, in any currency → minor units, or NaN
export const parseAmount = parseRupees;
export const amountInput = rupeesInput;

// An amount in words, for the invoice: 'One Thousand Four Hundred Ninety
// Nine Rupees Only', 'One Hundred Fifty Eight US Dollars and Ninety Nine
// Cents Only'. Rupees count in lakhs and crores.
export function amountInWords(minor, currency = 'INR') {
  const ones = ['', 'One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight', 'Nine', 'Ten', 'Eleven', 'Twelve',
    'Thirteen', 'Fourteen', 'Fifteen', 'Sixteen', 'Seventeen', 'Eighteen', 'Nineteen'];
  const tens = ['', '', 'Twenty', 'Thirty', 'Forty', 'Fifty', 'Sixty', 'Seventy', 'Eighty', 'Ninety'];
  const upTo99 = (n) => (n < 20 ? ones[n] : `${tens[Math.floor(n / 10)]}${n % 10 ? ` ${ones[n % 10]}` : ''}`);
  const upTo999 = (n) =>
    [n >= 100 ? `${ones[Math.floor(n / 100)]} Hundred` : '', upTo99(n % 100)].filter(Boolean).join(' ');
  const indian = (n) => {
    const parts = [];
    const crore = Math.floor(n / 1e7);
    const lakh = Math.floor((n % 1e7) / 1e5);
    const thousand = Math.floor((n % 1e5) / 1e3);
    if (crore) parts.push(`${indian(crore)} Crore`);
    if (lakh) parts.push(`${upTo99(lakh)} Lakh`);
    if (thousand) parts.push(`${upTo99(thousand)} Thousand`);
    if (n % 1000) parts.push(upTo999(n % 1000));
    return parts.join(' ');
  };
  const western = (n) => {
    const parts = [];
    const million = Math.floor(n / 1e6);
    const thousand = Math.floor((n % 1e6) / 1e3);
    if (million) parts.push(`${upTo999(million)} Million`);
    if (thousand) parts.push(`${upTo999(thousand)} Thousand`);
    if (n % 1000) parts.push(upTo999(n % 1000));
    return parts.join(' ');
  };
  const c = CURRENCIES[currency] ?? CURRENCIES.INR;
  const whole = Math.floor(Math.abs(minor) / 100);
  const fraction = Math.abs(minor) % 100;
  const words = currency === 'INR' ? indian : western;
  const main = `${whole ? words(whole) : 'Zero'} ${c.words[0]}`;
  return `${main}${fraction ? ` and ${upTo99(fraction)} ${c.words[1]}` : ''} Only`;
}

// ---------- Dates, on the coach's clock ----------

const zone = () => coachZone() || 'Asia/Kolkata';
const fmt = (ms, opts, locale = 'en-GB') => new Intl.DateTimeFormat(locale, { timeZone: zone(), ...opts }).format(ms);

// '2026-11-06'
export const dayKey = (ms) => fmt(ms, { year: 'numeric', month: '2-digit', day: '2-digit' }, 'en-CA');

// 'Mon 9 Nov'
export const shortDay = (ms) => fmt(ms, { weekday: 'short', day: 'numeric', month: 'short' });

// '7:49 am'
export const clockTime = (ms) =>
  fmt(ms, { hour: 'numeric', minute: '2-digit' }, 'en-US').replace(' AM', ' am').replace(' PM', ' pm');

// 'Fri 6 Nov 2026, 7:49 am'
export const fullWhen = (ms) => `${shortDay(ms)} ${fmt(ms, { year: 'numeric' })}, ${clockTime(ms)}`;

// A day's heading in the list: 'Today', 'Yesterday', 'Friday 30 October',
// with the year only when it isn't this year
export function dayHeading(ms, now = Date.now()) {
  const key = dayKey(ms);
  if (key === dayKey(now)) return 'Today';
  if (key === dayKey(now - DAY)) return 'Yesterday';
  const label = fmt(ms, { weekday: 'long', day: 'numeric', month: 'long' });
  return fmt(ms, { year: 'numeric' }) === fmt(now, { year: 'numeric' }) ? label : `${label} ${fmt(ms, { year: 'numeric' })}`;
}

// A day, in words: 'today', 'tomorrow', 'Mon 9 Nov'
function dayWords(ms, now = Date.now()) {
  if (dayKey(ms) === dayKey(now)) return 'today';
  if (dayKey(ms) === dayKey(now + DAY)) return 'tomorrow';
  return shortDay(ms);
}

// ---------- References ----------

// A steady, made-up reference from an id: 'pay_N3X8KQ2LM0ZR4T'
function refFor(prefix, seed, length = 14) {
  let h = 2166136261;
  let out = '';
  const s = String(seed);
  for (let i = 0; out.length < length; i += 1) {
    h ^= s.charCodeAt(i % s.length) + i;
    h = Math.imul(h, 16777619) >>> 0;
    out += '0123456789ABCDEFGHJKLMNPQRSTUVWXYZ'[h % 34];
  }
  return `${prefix}${out}`;
}

// ---------- Entries ----------

// A sale: gross (what they paid), fee (what comes off, by the plan they
// were on then) and amount (what the coach gets)
// currency / paidMinor / rate: what the buyer paid, in their currency
// (cents for USD), and what one unit was in rupees. gross is in rupees.
// listMinor and coupon ({ code, percent }) when a coupon took money off.
function saleEntry({
  id,
  at,
  gross,
  name,
  email = '',
  phone = '',
  offering,
  offeringKind,
  offeringWhen = null,
  source,
  currency = 'INR',
  paidMinor = null,
  rate = 1,
  coupon = null,
  listMinor = null,
  courseId = null,
}) {
  const paid = paidMinor ?? gross;
  const inr = currency === 'INR' ? paid : Math.round(paid * rate);
  const fee = Math.round(inr * cutAt(at));
  gross = inr;
  return {
    currency,
    paidMinor: paid,
    rate: currency === 'INR' ? 1 : rate,
    coupon,
    listMinor: listMinor ?? paid,
    id,
    kind: 'sale',
    at,
    amount: gross - fee,
    gross,
    fee,
    name: String(name ?? '').trim(),
    email,
    phone,
    offering,
    offeringKind, // 'webinar' | 'call' | 'course' | 'product'
    offeringWhen, // 'Sat 7 Nov', the session or call it was for, or null
    source, // 'demo' | 'sample' | 'signup' | 'booking' | 'checkout'
    courseId, // the course a 'course' sale was for, else null
    ref: refFor('pay_', id),
  };
}

// refunded: rupees out of the balance; minor: what the buyer got back,
// in the currency they paid in (the same as refunded for rupees)
function refundEntry({ id, at, refunded, sale, why = null, minor = null }) {
  return {
    id,
    kind: 'refund',
    at,
    amount: -refunded,
    gross: refunded,
    minor: minor ?? refunded,
    currency: sale.currency ?? 'INR',
    name: sale.name,
    email: sale.email,
    offering: sale.offering,
    offeringKind: sale.offeringKind,
    saleId: sale.id,
    why, // 'cancelled' | 'removed' | null
    ref: refFor('rfnd_', id),
  };
}

// ---------- The store ----------

// Bump when the demo history changes shape: older saved histories are made again
const VERSION = 2;

const EMPTY = {
  version: VERSION,
  seededAt: null,
  demo: [],
  demoOrders: [],
  samples: [],
  refunds: [],
  settledBefore: null,
  hideDemo: false,
};

function load() {
  try {
    const saved = JSON.parse(localStorage.getItem(KEY) ?? 'null');
    if (!saved || typeof saved !== 'object') return { ...EMPTY };
    return {
      version: Number.isFinite(saved.version) ? saved.version : 1,
      seededAt: Number.isFinite(saved.seededAt) ? saved.seededAt : null,
      demo: Array.isArray(saved.demo) ? saved.demo : [],
      demoOrders: Array.isArray(saved.demoOrders) ? saved.demoOrders : [],
      refunds: Array.isArray(saved.refunds) ? saved.refunds.filter((r) => r && Number.isFinite(r.minor)) : [],
      samples: Array.isArray(saved.samples) ? saved.samples : [],
      settledBefore: Number.isFinite(saved.settledBefore) ? saved.settledBefore : null,
      hideDemo: saved.hideDemo === true,
    };
  } catch {
    return { ...EMPTY };
  }
}

function save(next) {
  try {
    localStorage.setItem(KEY, JSON.stringify(next));
    window.dispatchEvent(new Event(CHANGED_EVENT));
    return true;
  } catch {
    return false;
  }
}

const update = (change) => save({ ...load(), ...change(load()) });

// Anything that can change the ledger: its own store, sign-ups, bookings,
// checkout payments, KYC, the coach's plan (here or in another tab). Returns the unsubscribe.
export function onEarningsChange(callback) {
  const fromOtherTab = (e) => {
    if (e.key === KEY || e.key === null) callback();
  };
  window.addEventListener(CHANGED_EVENT, callback);
  window.addEventListener('storage', fromOtherTab);
  const offSignups = onSignupsChange(callback);
  const offBookings = onBookingsChange(callback);
  const offPayouts = onPayoutsChange(callback);
  const offCheckout = onContractSignupsChange(callback);
  const offPlan = onPlanChange(callback);
  return () => {
    offPlan();
    offPayouts();
    offCheckout();
    window.removeEventListener(CHANGED_EVENT, callback);
    window.removeEventListener('storage', fromOtherTab);
    offSignups();
    offBookings();
  };
}

// ---------- Checkout payments (contractSignupsStore.js) ----------

// What a checkout sign-up was for: its course's name (kind 'course'), or
// its contract's (kind 'product')
function checkoutOffering(r) {
  const course = courseOfContract(r.contractId);
  return course
    ? { offering: course.title, offeringKind: 'course', courseId: course.id }
    : { offering: r.contractTitle || 'Product', offeringKind: 'product', courseId: null };
}

// An amount in a sign-up's main unit (1499.5) → minor units (149950)
const toMinor = (amount) => Math.round((Number(amount) || 0) * 100);

const currencyOfSignup = (r) => (CURRENCIES[r.currency] ? r.currency : 'INR');

// A sale's id for a checkout sign-up, and back
const checkoutSaleId = (signupId) => `sale-${signupId}`;
const signupIdOfSale = (saleId) => (String(saleId).startsWith('sale-ord_') ? String(saleId).slice(5) : null);

// ---------- Real sales: sign-ups, bookings, checkout payments ----------

function liveEntries(webinars = []) {
  const out = [];
  const webinarType = funnelTypes.find((t) => t.id === 'webinar');
  webinars.forEach((w) => {
    const title = webinarType ? funnelName(w, webinarType) : 'Webinar';
    const when = webinarWhen(w.answers ?? {});
    peopleOf(w.id).forEach((p) => {
      if (!(p.amount > 0) || !Number.isFinite(p.registeredAt)) return;
      // Paid in their own currency (a webinar's contract's USD / EUR
      // price), which becomes rupees at its rate; older sign-ups: rupees
      const currency = currencyOfSignup(p);
      const rate = CURRENCIES[currency].rate;
      const paidMinor = toMinor(p.amount);
      const sale = saleEntry({
        id: `sale-${p.id}`,
        at: p.registeredAt,
        gross: null,
        currency,
        paidMinor,
        rate,
        name: p.name,
        email: p.email,
        phone: p.phone,
        offering: title,
        offeringKind: 'webinar',
        offeringWhen: when ? `${when.weekday} ${when.day} ${when.month}` : null,
        source: 'signup',
      });
      out.push(sale);
      if (Number.isFinite(p.refundedAt) && p.refunded > 0) {
        const minor = Math.min(paidMinor, toMinor(p.refunded));
        out.push(
          refundEntry({
            id: `refund-${p.id}`,
            at: p.refundedAt,
            refunded: currency === 'INR' ? minor : Math.round(minor * rate),
            minor,
            sale,
            why: Number.isFinite(p.removedAt) ? 'removed' : 'cancelled',
          }),
        );
      }
    });
  });
  loadBookings().forEach((b) => {
    const at = Date.parse(b.createdAt);
    if (!(b.paid > 0) || !Number.isFinite(at)) return;
    const start = Date.parse(b.start);
    // Paid in their own currency (the call's contract's USD / EUR price);
    // older bookings: rupees
    const currency = currencyOfSignup(b);
    out.push(
      saleEntry({
        id: `sale-${b.id}`,
        at,
        gross: null,
        currency,
        paidMinor: toMinor(b.paid),
        rate: CURRENCIES[currency].rate,
        name: b.guest?.name,
        email: b.guest?.email ?? '',
        phone: b.guest?.phone ?? '',
        offering: b.title,
        offeringKind: 'call',
        offeringWhen: Number.isFinite(start) ? shortDay(start) : null,
        source: 'booking',
      }),
    );
  });
  // Payments on contracts' own checkout pages: a course's Buy button, or
  // any other contract sold there. A refunded one is a refund too.
  allContractSignups().forEach((r) => {
    const at = Date.parse(r.createdAt);
    const paidMinor = toMinor(r.total);
    if (r.free || !(paidMinor > 0) || !Number.isFinite(at)) return;
    const currency = currencyOfSignup(r);
    const rate = CURRENCIES[currency].rate;
    const listMinor = toMinor(r.price);
    const sale = saleEntry({
      id: checkoutSaleId(r.id),
      at,
      gross: null,
      currency,
      paidMinor,
      rate,
      listMinor: listMinor > paidMinor ? listMinor : paidMinor,
      coupon: r.coupon ?? null,
      name: r.name,
      email: r.email,
      phone: r.phone,
      ...checkoutOffering(r),
      source: 'checkout',
    });
    out.push(sale);
    if (Number.isFinite(r.refundedAt) && Number(r.refunded) > 0) {
      const minor = Math.min(paidMinor, toMinor(r.refunded));
      out.push(
        refundEntry({
          id: `refund-${r.id}`,
          at: r.refundedAt,
          refunded: currency === 'INR' ? minor : Math.round(minor * rate),
          minor,
          sale,
          why: 'removed',
        }),
      );
    }
  });
  return out;
}

// ---------- Payouts: on its way, or in their bank ----------

// Where a sale's money is now:
//   { bankAt: when it's in their bank (ms), or null while it can't be sent,
//     inBank, held: null | 'kyc' (not verified yet) | 'paused' (Razorpay
//     stopped the account) }
// The demo's older sales always count as sent: they're history.
function whereIs(sale, payout, settledBefore, now) {
  const { kyc, ready } = payout;
  const demo = sale.source === 'demo';
  let bankAt = bankTimeOf(demo ? sale.at : Math.max(sale.at, kyc.verifiedAt ?? 0));
  if (settledBefore !== null && sale.at <= settledBefore) bankAt = Math.min(bankAt, settledBefore);
  const stopped = kyc.status === 'rejected' || kyc.status === 'suspended';
  const sentBefore = demo ? bankAt <= now : kyc.status === 'suspended' && bankAt <= (kyc.suspendedAt ?? 0);
  if (!ready && !sentBefore) return { bankAt: null, inBank: false, held: stopped ? 'paused' : 'kyc' };
  return { bankAt, inBank: bankAt <= now, held: null };
}

// Everything the pages show, worked out now:
//   entries: sales and refunds, newest first. A sale also has bankAt,
//            inBank and held (whereIs); refunded, refundedMinor and
//            refundId once some was refunded; and payout: what goes to the
//            bank, less anything refunded before it went.
//   total:   everything they've earned, less refunds (paise): the most a
//            refund can take, for now
export function ledgerOf({ webinars = [], now = Date.now() } = {}) {
  const s = load();
  const payout = payoutState(now);
  // Demo and sample sales are saved; what comes off them is worked out
  // here, so they follow the plan like real ones. (Histories saved before
  // payouts have withdrawals and tax in them too: left out.)
  const saved = [...(s.hideDemo ? [] : s.demo), ...s.samples]
    .filter((e) => e && (e.kind === 'sale' || e.kind === 'refund'))
    .map((e) => {
      if (e.kind !== 'sale') return e;
      const fee = Math.round(e.gross * cutAt(e.at));
      return { ...e, fee, amount: e.gross - fee };
    });
  const base = [...saved, ...liveEntries(webinars)];
  // Refunds made from Transactions, in rupees at the payment's own rate
  const manual = s.refunds
    .map((r) => {
      const sale = base.find((e) => e.id === r.saleId && e.kind === 'sale');
      if (!sale) return null;
      const refunded = sale.currency && sale.currency !== 'INR' ? Math.round(r.minor * sale.rate) : r.minor;
      return refundEntry({ id: r.id, at: r.at, refunded, minor: r.minor, sale });
    })
    .filter(Boolean);

  const entries = [...base, ...manual]
    .filter((e) => Number.isFinite(e.at) && e.at <= now)
    .map((e) => (e.kind === 'sale' ? { ...e, ...whereIs(e, payout, s.settledBefore, now), payout: e.amount } : e));

  // Each sale knows what was refunded of it, and the refund's id
  entries
    .filter((e) => e.kind === 'refund')
    .forEach((r) => {
      const sale = entries.find((e) => e.id === r.saleId);
      if (!sale) return;
      sale.refunded = (sale.refunded ?? 0) + r.gross;
      sale.refundedMinor = (sale.refundedMinor ?? 0) + (r.minor ?? r.gross);
      sale.refundId = r.id;
      if (sale.bankAt === null || r.at < sale.bankAt) sale.payout = Math.max(0, sale.payout - r.gross);
    });

  // Newest first; at the same moment, a refund comes after its sale
  entries.sort((a, b) => b.at - a.at || a.amount - b.amount);
  return { entries, total: entries.reduce((sum, e) => sum + e.amount, 0) };
}

// The two numbers over the payouts (paise): what's still to reach their
// bank, and what has reached it this month
export function payoutTotals(entries, now = Date.now()) {
  const month = dayKey(now).slice(0, 7);
  const sum = (list) => list.reduce((n, e) => n + e.payout, 0);
  const sales = entries.filter((e) => e.kind === 'sale');
  return {
    onItsWay: sum(sales.filter((e) => !e.inBank)),
    thisMonth: sum(sales.filter((e) => e.inBank && dayKey(e.bankAt).slice(0, 7) === month)),
  };
}

// ---------- The list of payouts (Sales → Payouts) ----------

// 'YYYY-MM-DD' for the first day of this month and today, on the coach's clock
export function thisMonth(now = Date.now()) {
  const today = dayKey(now);
  return { from: `${today.slice(0, 8)}01`, to: today };
}

// The quick picks for a list's period. Each ends today, except
// Last month. The financial year starts on 1 April.
export const PERIODS = [
  { id: 'this-month', label: 'This month' },
  { id: 'last-month', label: 'Last month' },
  { id: 'last-3-months', label: 'Last 3 months' },
  { id: 'this-fy', label: 'This financial year' },
];

// The earliest day a period can start (DatePicker's min)
export const STATEMENT_START = '2020-01-01';

const pad2 = (n) => String(n).padStart(2, '0');

// A quick pick → { from, to } ('YYYY-MM-DD', on the coach's clock)
export function periodRange(id, now = Date.now()) {
  const today = dayKey(now);
  const y = Number(today.slice(0, 4));
  const m = Number(today.slice(5, 7)); // 1–12
  const first = (yy, mm) => {
    const d = new Date(Date.UTC(yy, mm - 1, 1));
    return `${d.getUTCFullYear()}-${pad2(d.getUTCMonth() + 1)}-01`;
  };
  switch (id) {
    case 'last-month': {
      const from = first(y, m - 1);
      const last = new Date(Date.UTC(y, m - 1, 0)); // day 0 of this month
      return { from, to: `${last.getUTCFullYear()}-${pad2(last.getUTCMonth() + 1)}-${pad2(last.getUTCDate())}` };
    }
    case 'last-3-months':
      return { from: first(y, m - 2), to: today };
    case 'this-fy':
      return { from: `${m >= 4 ? y : y - 1}-04-01`, to: today };
    default:
      return thisMonth(now);
  }
}

// Which quick pick a range is, or 'custom'
export function periodOf({ from, to }, now = Date.now()) {
  const match = PERIODS.find((p) => {
    const r = periodRange(p.id, now);
    return r.from === from && r.to === to;
  });
  return match ? match.id : 'custom';
}

// A range in words: '1 Nov – 6 Nov 2026', '1 Oct 2026 – 6 Jan 2027',
// '6 Nov 2026' (one day). Earlier day first, whichever way it was picked.
export function rangeLabel({ from, to }) {
  const [a, b] = from <= to ? [from, to] : [to, from];
  const words = (key, withYear) => {
    const [yy, mm, dd] = key.split('-').map(Number);
    const opts = { day: 'numeric', month: 'short', timeZone: 'UTC', ...(withYear ? { year: 'numeric' } : {}) };
    return new Date(Date.UTC(yy, mm - 1, dd)).toLocaleDateString('en-GB', opts);
  };
  if (a === b) return words(a, true);
  return `${words(a, a.slice(0, 4) !== b.slice(0, 4))} – ${words(b, true)}`;
}

// The payouts to show: sales made between two days (inclusive,
// 'YYYY-MM-DD' on the coach's clock), newest or oldest first.
// show: 'all', 'way' (still to reach their bank) or 'bank' (in it). One
// refunded in full before it went is only in 'all'.
export function payoutsOf(entries, { from, to, show = 'all', order = 'newest' }) {
  const lo = from && to && from > to ? to : from;
  const hi = from && to && from > to ? from : to;
  const rows = entries.filter((e) => {
    if (e.kind !== 'sale') return false;
    const key = dayKey(e.at);
    if (lo && key < lo) return false;
    if (hi && key > hi) return false;
    return show === 'all' || (e.payout > 0 && e.inBank === (show === 'bank'));
  });
  return order === 'oldest' ? [...rows].reverse() : rows;
}

// What a payout's line says: { title, detail }
export const describe = (e) => ({ title: `Payment from ${e.name || 'a buyer'}`, detail: e.offering ?? '' });

// The amount on a payout's line: what goes to the bank, or, once it's
// refunded in full, what would have
export const payoutAmount = (e) => (e.payout > 0 ? e.payout : e.amount);

// A payout's status: { text, tone }. tone is its pill's colour: 'done'
// (green), 'wait' (amber: still to come) or 'refund' (amber)
export function statusOf(e, now = Date.now()) {
  if (e.refunded) return { text: e.refunded >= e.gross ? 'Refunded' : 'Part refunded', tone: 'refund' };
  if (e.held) return { text: e.held === 'paused' ? 'Paused' : 'Waiting for your KYC', tone: 'wait' };
  if (e.inBank) return { text: 'In your bank', tone: 'done' };
  const day = dayWords(e.bankAt, now);
  return { text: `In your bank ${day === 'today' || day === 'tomorrow' ? day : `by ${day}`}`, tone: 'wait' };
}

// The payouts as a CSV file Excel opens: one row per line. The first
// character (a byte-order mark) makes Excel read ₹ and non-English names.
// Amounts are plain rupees with two decimals, so they add up in Excel.
export function payoutsCsv(rows, now = Date.now()) {
  const cell = (v) => {
    const text = String(v ?? '');
    return /[",\n]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
  };
  const lines = [
    ['Date', 'Time', 'Description', 'Offering', 'Amount (₹)', 'Status', 'Payment ID'],
    ...rows.map((e) => {
      const { title, detail } = describe(e);
      return [dayKey(e.at), clockTime(e.at), title, detail, (payoutAmount(e) / 100).toFixed(2), statusOf(e, now).text, e.ref];
    }),
  ];
  return `\ufeff${lines.map((r) => r.map(cell).join(',')).join('\r\n')}`;
}

// ---------- Orders (Sales → Transactions) ----------

// Free sign-ups and free call bookings made in this browser, and free
// sign-ups on contracts' checkout pages (a free course, say)
function liveFreeOrders(webinars = []) {
  const out = [];
  const webinarType = funnelTypes.find((t) => t.id === 'webinar');
  webinars.forEach((w) => {
    const title = webinarType ? funnelName(w, webinarType) : 'Webinar';
    peopleOf(w.id).forEach((p) => {
      if (p.amount > 0 || !Number.isFinite(p.registeredAt)) return;
      out.push({
        id: `free-${p.id}`,
        kind: 'free',
        at: p.registeredAt,
        name: p.name,
        email: p.email,
        phone: p.phone,
        offering: title,
        offeringKind: 'webinar',
        currency: 'INR',
        paidMinor: 0,
      });
    });
  });
  loadBookings().forEach((b) => {
    const at = Date.parse(b.createdAt);
    if (b.paid > 0 || !Number.isFinite(at)) return;
    out.push({
      id: `free-${b.id}`,
      kind: 'free',
      at,
      name: b.guest?.name,
      email: b.guest?.email ?? '',
      phone: b.guest?.phone ?? '',
      offering: b.title,
      offeringKind: 'call',
      currency: 'INR',
      paidMinor: 0,
    });
  });
  allContractSignups().forEach((r) => {
    const at = Date.parse(r.createdAt);
    if (!(r.free || !(toMinor(r.total) > 0)) || !Number.isFinite(at)) return;
    out.push({
      id: `free-${r.id}`,
      kind: 'free',
      at,
      name: r.name,
      email: r.email ?? '',
      phone: r.phone ?? '',
      ...checkoutOffering(r),
      currency: 'INR',
      paidMinor: 0,
    });
  });
  return out;
}

// Every order, newest first:
//   { id, kind: 'paid' | 'free' | 'failed', at, name, email, phone,
//     offering, offeringKind, currency, paidMinor (what they paid, in their
//     currency), inr (the same in rupees), listMinor, coupon,
//     refundedMinor, status: 'completed' | 'part-refunded' | 'refunded' |
//     'failed', ref, invoiceNo (paid orders), why (failed: what happened),
//     source, courseId (a course's sale) }
export function ordersOf({ webinars = [], now = Date.now() } = {}) {
  const s = load();
  const { entries } = ledgerOf({ webinars, now });
  const paid = entries
    .filter((e) => e.kind === 'sale')
    .map((e) => {
      const paidMinor = e.paidMinor ?? e.gross;
      const refundedMinor = e.refundedMinor ?? 0;
      return {
        id: e.id,
        kind: 'paid',
        at: e.at,
        name: e.name,
        email: e.email,
        phone: e.phone,
        offering: e.offering,
        offeringKind: e.offeringKind,
        source: e.source ?? null,
        courseId: e.courseId ?? null,
        currency: e.currency ?? 'INR',
        rate: e.rate ?? 1,
        paidMinor,
        listMinor: e.listMinor ?? paidMinor,
        coupon: e.coupon ?? null,
        inr: e.gross,
        refundedMinor,
        status: refundedMinor >= paidMinor ? 'refunded' : refundedMinor > 0 ? 'part-refunded' : 'completed',
        ref: e.ref,
      };
    });

  // Invoice numbers: <code>/<year>/<running number in that year>, in the
  // order the payments came in
  const perYear = {};
  [...paid]
    .sort((a, b) => a.at - b.at)
    .forEach((o) => {
      const year = dayKey(o.at).slice(0, 4);
      perYear[year] = (perYear[year] ?? 0) + 1;
      o.invoiceNo = `${BUSINESS.invoiceCode}/${year}/${String(perYear[year]).padStart(6, '0')}`;
    });

  const other = [...(s.hideDemo ? [] : s.demoOrders), ...liveFreeOrders(webinars)]
    .filter((o) => o && Number.isFinite(o.at) && o.at <= now)
    .map((o) => ({
      coupon: null,
      listMinor: o.paidMinor,
      inr: 0,
      refundedMinor: 0,
      rate: 1,
      ref: null,
      source: null,
      courseId: null,
      ...o,
      status: o.kind === 'failed' ? 'failed' : 'completed',
    }));

  return [...paid, ...other].sort((a, b) => b.at - a.at);
}

export const ORDER_STATUSES = [
  { id: 'completed', label: 'Completed' },
  { id: 'refunded', label: 'Refunded' },
  { id: 'failed', label: 'Failed' },
];

// What each kind of offering is called, for a filter by kind
export const OFFERING_KINDS = [
  { id: 'webinar', label: 'Webinars' },
  { id: 'call', label: '1:1 calls' },
  { id: 'course', label: 'Courses' },
  { id: 'product', label: 'Products' },
];

// What the Status column says
export const orderStatusLabel = (o) =>
  ({ completed: 'Completed', 'part-refunded': 'Part refunded', refunded: 'Refunded', failed: 'Failed' })[o.status] ??
  'Completed';

// The amount, in words on the row: '$158.99', '₹1,499' or 'Free'
export const orderAmount = (o) => (o.kind === 'free' ? 'Free' : moneyIn(o.paidMinor, o.currency));

// Orders between two days and matching the filters, newest first.
// filters: { query, offering ('' for all), kind ('' for all, or an
// OFFERING_KINDS id: 'course' for course sales), status ('' | 'completed'
// | 'refunded' | 'failed'), currency ('' | 'INR' | 'USD' | 'EUR'), free
// (show free sign-ups) }. 'refunded' includes part refunds.
export function filterOrders(orders, { from, to, query = '', offering = '', kind = '', status = '', currency = '', free = false }) {
  const lo = from && to && from > to ? to : from;
  const hi = from && to && from > to ? from : to;
  const needle = query.trim().toLowerCase();
  const digits = needle.replace(/\D/g, '');
  return orders.filter((o) => {
    const key = dayKey(o.at);
    if (lo && key < lo) return false;
    if (hi && key > hi) return false;
    if (!free && o.kind === 'free') return false;
    if (offering && o.offering !== offering) return false;
    if (kind && o.offeringKind !== kind) return false;
    if (status === 'refunded' && !(o.status === 'refunded' || o.status === 'part-refunded')) return false;
    if (status && status !== 'refunded' && o.status !== status) return false;
    if (currency && (o.kind === 'free' || o.currency !== currency)) return false;
    if (needle) {
      const hay = [o.name, o.email].join(' ').toLowerCase();
      const phone = String(o.phone ?? '').replace(/\D/g, '');
      if (!hay.includes(needle) && !(digits.length >= 3 && phone.includes(digits))) return false;
    }
    return true;
  });
}

// The two numbers over the list: what came in (rupees, after refunds)
// and how many payments went through
export function orderTotals(orders) {
  const ok = orders.filter((o) => o.kind === 'paid');
  const sales = ok.reduce((sum, o) => sum + o.inr - Math.round((o.refundedMinor ?? 0) * (o.currency === 'INR' ? 1 : o.rate)), 0);
  return { sales, count: ok.filter((o) => o.status !== 'refunded').length };
}

// Every offering that has orders, for the Offering filter
export const offeringsOf = (orders) => [...new Set(orders.map((o) => o.offering).filter(Boolean))].sort();

// The orders as a CSV file Excel opens
export function ordersCsv(rows) {
  const cell = (v) => {
    const text = String(v ?? '');
    return /[",\n]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
  };
  const lines = [
    ['Date', 'Time', 'Customer', 'Email', 'Phone', 'Offering', 'Currency', 'Amount', 'Amount (₹)', 'Coupon', 'Status', 'Payment ID', 'Invoice no'],
    ...rows.map((o) => [
      dayKey(o.at),
      clockTime(o.at),
      o.name,
      o.email,
      o.phone,
      o.offering,
      o.kind === 'free' ? '' : o.currency,
      o.kind === 'free' ? '0' : (o.paidMinor / 100).toFixed(2),
      o.kind === 'paid' ? (o.inr / 100).toFixed(2) : '',
      o.coupon ? `${o.coupon.code} (${couponOffLabel(o.coupon, o.currency)})` : '',
      o.kind === 'free' ? 'Free' : orderStatusLabel(o),
      o.ref ?? '',
      o.invoiceNo ?? '',
    ]),
  ];
  return `﻿${lines.map((r) => r.map(cell).join(',')).join('\r\n')}`;
}

// ---------- Refunding a payment ----------

// What can still be refunded, in the payment's currency. A checkout
// payment (a course's, say) is refunded once only, so after any refund
// there's nothing left to refund on it.
export const refundableOf = (o) => {
  if (o.kind !== 'paid') return 0;
  if (o.source === 'checkout' && (o.refundedMinor ?? 0) > 0) return 0;
  return Math.max(0, o.paidMinor - (o.refundedMinor ?? 0));
};

// What a refund costs the coach, in rupees
export const refundCost = (o, minor) => (o.currency === 'INR' ? minor : Math.round(minor * o.rate));

// What's wrong with refunding this much, or null when it's fine.
// total: everything they've earned less refunds (ledgerOf), in rupees
export function refundProblem(o, minor, total) {
  if (o.source === 'checkout' && (o.refundedMinor ?? 0) > 0) return 'This payment has already been refunded.';
  const left = refundableOf(o);
  if (!Number.isFinite(minor)) return 'Enter an amount, like 500 or 500.50.';
  if (minor <= 0) return 'Enter an amount to refund.';
  if (minor > left) return `You can refund up to ${moneyIn(left, o.currency)}.`;
  if (refundCost(o, minor) > total)
    return `Your balance is ${money(total)}, less than this refund. It can be refunded once more money comes in.`;
  return null;
}

// Refunds the buyer. Returns the refund's id, or null.
// A checkout payment (a course's Buy button, or another contract's own
// page) is refunded on its sign-up (refundSignup): a course's student
// then loses their access, as a refund on the course's Students tab does.
export function refundOrder(orderId, minor, { webinars = [], now = Date.now() } = {}) {
  const order = ordersOf({ webinars, now }).find((o) => o.id === orderId);
  const { total } = ledgerOf({ webinars, now });
  if (!order || refundProblem(order, minor, total)) return null;
  const signupId = signupIdOfSale(orderId);
  if (signupId && getContractSignup(signupId)) {
    return refundSignup(signupId, minor / 100, { at: now }) ? `refund-${signupId}` : null;
  }
  const id = `rf-${now.toString(36)}${Math.random().toString(36).slice(2, 6)}`;
  const ok = update((st) => ({ refunds: [...st.refunds, { id, saleId: orderId, at: now, minor }] }));
  return ok ? id : null;
}

// What was refunded from Transactions (or a customer's page) on one
// sale, in its currency's minor units: how a 1:1 call's refund reaches
// Customers (customers.js), since a booking doesn't keep one itself
export const refundedOfSale = (saleId) =>
  load().refunds.reduce((sum, r) => (r.saleId === saleId ? sum + r.minor : sum), 0);

// ---------- Demo history (remove for production) ----------

// A steady random sequence, so the demo is the same for everyone
function seeded(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const DEMO_DAYS = 80;

// usd: the price abroad, in dollars (euros are a little less)
const DEMO_OFFERINGS = [
  { title: 'Fix the Vasthu Mistakes That Block Money – Live Webinar', kind: 'webinar', price: 499, usd: 9, weight: 45 },
  { title: 'Money Corner Masterclass', kind: 'webinar', price: 1499, usd: 19, weight: 25 },
  { title: '1:1 Vasthu Consultation for Your Home', kind: 'call', price: 2999, usd: 39, weight: 20 },
  { title: 'Home Energy Reset – 21 Day Program', kind: 'product', price: 4999, usd: 59, weight: 10 },
];

// The free one, for free sign-ups
const DEMO_FREE = { title: 'Vasthu Basics – Free Live Q&A', kind: 'webinar' };

const DEMO_COUPONS = [
  { code: 'WELCOME10', percent: 10 },
  { code: 'FRIEND20', percent: 20 },
];

// What someone pays for an offering: rupees mostly, now and then dollars
// or euros, sometimes with a coupon
function demoPrice(rand, offering) {
  const r = rand();
  const currency = r < 0.08 ? 'USD' : r < 0.11 ? 'EUR' : 'INR';
  const list = currency === 'INR' ? offering.price * 100 : currency === 'USD' ? offering.usd * 100 : (offering.usd - 2) * 100;
  const coupon = rand() < 0.12 ? pick(rand, DEMO_COUPONS) : null;
  const paid = coupon ? Math.round((list * (100 - coupon.percent)) / 100) : list;
  return { currency, listMinor: list, paidMinor: paid, coupon, rate: CURRENCIES[currency].rate };
}

const DEMO_PEOPLE = [
  'Ananya Rao', 'Rohit Mehta', 'Priya Sharma', 'Karthik Subramanian', 'Sneha Iyer', 'Vikram Desai', 'Lakshmi Narayanan',
  'Arjun Nair', 'Divya Menon', 'Suresh Kumar', 'Meena Krishnan', 'Rahul Verma', 'Pooja Gupta', 'Aditya Joshi',
  'Kavya Reddy', 'Nikhil Shetty', 'Shalini Pillai', 'Manoj Patil', 'Revathi Srinivasan', 'Imran Shaikh',
  'Deepa Bhat', 'Sanjay Malhotra', 'Harini Venkatesh', 'Gautam Chopra', 'Nandini Rajan', 'Farhan Ali',
];

const pick = (rand, list) => list[Math.floor(rand() * list.length)];
const pickWeighted = (rand, list) => {
  let r = rand() * list.reduce((sum, x) => sum + x.weight, 0);
  return list.find((x) => (r -= x.weight) < 0) ?? list[list.length - 1];
};
const emailOf = (name) => `${name.toLowerCase().replace(/[^a-z]+/g, '.')}@gmail.com`;
const abroadPhoneOf = (rand) =>
  `${pick(rand, ['+1', '+44', '+971', '+65'])} ${String(Math.floor(rand() * 1e9)).padStart(9, '0').replace(/(\d{3})(\d{3})(\d{3})$/, '$1 $2 $3')}`;
const phoneOf = (rand) => `+91 9${String(Math.floor(rand() * 1e9)).padStart(9, '0').replace(/(\d{4})(\d{5})$/, '$1 $2')}`;

function makeDemo(now) {
  const rand = seeded(20261106);
  const today = istDayStart(now);

  // Sales: 0 to 3 a day, between 9 am and 10 pm, a few in the last days
  // so some are still on their way to the bank
  const sales = [];
  for (let k = DEMO_DAYS; k >= 0; k -= 1) {
    const dayStart = today - k * DAY;
    const r = rand();
    let n = r < 0.3 ? 0 : r < 0.65 ? 1 : r < 0.9 ? 2 : 3;
    if (k <= 2 && n === 0) n = 1;
    for (let i = 0; i < n; i += 1) {
      const at = Math.round(dayStart + (9 + rand() * 13) * HOUR);
      const offering = pickWeighted(rand, DEMO_OFFERINGS);
      const name = pick(rand, DEMO_PEOPLE);
      const price = demoPrice(rand, offering);
      const phone = price.currency === 'INR' ? phoneOf(rand) : abroadPhoneOf(rand);
      if (at > now - 15 * 60_000) continue; // nothing in the future
      sales.push(
        saleEntry({
          id: `demo-sale-${k}-${i}`,
          at,
          gross: null,
          ...price,
          name,
          email: emailOf(name),
          phone,
          offering: offering.title,
          offeringKind: offering.kind,
          source: 'demo',
        }),
      );
    }
  }

  // Free sign-ups and failed payments: orders, but no money moved
  const orders = [];
  for (let k = DEMO_DAYS; k >= 0; k -= 1) {
    const dayStart = today - k * DAY;
    if (rand() < 0.45) {
      const at = Math.round(dayStart + (8 + rand() * 14) * HOUR);
      const name = pick(rand, DEMO_PEOPLE);
      if (at <= now - 15 * 60_000) {
        orders.push({
          id: `demo-free-${k}`,
          kind: 'free',
          at,
          name,
          email: emailOf(name),
          phone: phoneOf(rand),
          offering: DEMO_FREE.title,
          offeringKind: DEMO_FREE.kind,
          currency: 'INR',
          paidMinor: 0,
        });
      }
    }
    if (rand() < 0.07) {
      const at = Math.round(dayStart + (9 + rand() * 13) * HOUR);
      const offering = pickWeighted(rand, DEMO_OFFERINGS);
      const name = pick(rand, DEMO_PEOPLE);
      if (at <= now - 15 * 60_000) {
        orders.push({
          id: `demo-failed-${k}`,
          kind: 'failed',
          at,
          name,
          email: emailOf(name),
          phone: phoneOf(rand),
          offering: offering.title,
          offeringKind: offering.kind,
          currency: 'INR',
          paidMinor: offering.price * 100,
          ref: refFor('pay_', `demo-failed-${k}`),
          why: pick(rand, ['The bank declined the card.', 'The UPI payment timed out.', 'They closed the payment page.']),
        });
      }
    }
  }

  // One refund: the sale closest to three weeks ago, two days later
  const others = [];
  const target = now - 21 * DAY;
  const refunded = sales
    .filter((s) => s.gross >= 1499 * 100 && s.currency === 'INR')
    .sort((a, b) => Math.abs(a.at - target) - Math.abs(b.at - target))[0];
  if (refunded && refunded.at + 2 * DAY < now) {
    others.push(refundEntry({ id: 'demo-refund-1', at: refunded.at + 2 * DAY, refunded: refunded.gross, sale: refunded }));
  }

  return { ledger: [...sales, ...others], orders };
}

// Makes the demo history once, the first time (App.jsx calls it)
// (and again for a history saved before VERSION)
export function seedDemoEarnings(now = Date.now()) {
  const s = load();
  if (s.seededAt !== null && s.version === VERSION) return;
  const demo = makeDemo(now);
  save({ ...EMPTY, hideDemo: s.version === VERSION && s.hideDemo, seededAt: now, demo: demo.ledger, demoOrders: demo.orders });
}

// ---------- Prototype controls (not part of the product) ----------

// A made-up sale, just now
export function addSampleSale(now = Date.now()) {
  const rand = Math.random;
  const offering = pickWeighted(rand, DEMO_OFFERINGS);
  const name = pick(rand, DEMO_PEOPLE);
  const price = demoPrice(rand, offering);
  const sale = saleEntry({
    id: `sample-sale-${now.toString(36)}${Math.random().toString(36).slice(2, 6)}`,
    at: now,
    gross: null,
    ...price,
    name,
    email: emailOf(name),
    phone: price.currency === 'INR' ? phoneOf(rand) : abroadPhoneOf(rand),
    offering: offering.title,
    offeringKind: offering.kind,
    source: 'sample',
  });
  return update((s) => ({ samples: [...s.samples, sale] }));
}

// Every sale so far has reached the bank, skipping the wait
export const settleAllNow = (now = Date.now()) => update(() => ({ settledBefore: now }));

// A new account: no demo history or samples. Real sign-ups and bookings
// still show, since they're real.
export const startEmpty = () => update(() => ({ hideDemo: true, samples: [], refunds: [], settledBefore: null }));

// Back to the demo history, made fresh for today
export function startOver(now = Date.now()) {
  const demo = makeDemo(now);
  return save({ ...EMPTY, seededAt: now, demo: demo.ledger, demoOrders: demo.orders });
}

export const showingDemo = () => !load().hideDemo;