import { loadBookings } from './bookingsStore';
import { isRemoved, peopleOf } from './webinarSignups';
import {
  addSampleSignups,
  allContractSignups,
  clearSampleSignups,
  hasSampleSignups,
  isRefunded,
} from './contractSignupsStore';
import { getAllServices } from './mockServices';
import { isPublished, linkedContracts, loadCourses } from './courses';
import { holds } from './courseAccess';
import { isRevoked, onRevokesChange, revokedAt } from './revokedAccess';
import { onEarningsChange, refundedOfSale } from './earnings';
import { addSamplePosts, clearSamplePosts } from './feedPosts';
import { studentById } from './students';
import { contractLabel } from './uniqueNames';

// ------------------------------------------------------------
// Customers: everyone who has bought or joined any of the coach's
// contracts, free or paid, one each (CustomersPage.jsx). The same sources
// a live class's students come from (classStudents.js), across every
// contract:
//
//   a 1:1 call's contract   everyone who booked that call (bookingsStore.js)
//   a webinar's contract    everyone who registered (webinarSignups.js)
//   any other contract      everyone who signed up on its checkout page
//                           (contractSignupsStore.js)
//   (sample customers, from Prototype controls, are checkout sign-ups too)
//
// Two states only. Active: at least one sign-up still gives them access.
// Removed: none does, however it ended (a refund, a cancelled booking,
// taken out of a webinar, or Remove access on their page). They still
// show: they came into the system. A refund is a detail, never a status.
// There's no undo: they join again through the link.
//
// One person, matched by email, else the last 10 digits of their phone.
// In the real product the server works this out.
//
// customersOf() → [{ id, name, email, phone ('+91 98765 43210' or ''),
//   joins: [{ contractId, title, kind ('call' | 'webinar' | null),
//     source ('booking' | 'webinar' | 'checkout'), ref (that
//     record's id; Sales' order for it is `sale-${ref}`), webinarId (a
//     webinar's), at (ms), paid, currency, refunded,
//     answers: [{ question, answer }], ended (true once it gives no
//     access), endedAt }], newest first; paid and refunded in the
//     currency's main unit.
//   status: 'active' | 'removed',
//   country: { code: 'IN', name: 'India', short: 'India' } | null, from their
//     phone's country code (null with no phone or one we don't know),
//   firstAt, lastAt (ms), sample }], newest sign-up first
// customerById(id) → one of customersOf(), or null
// customerOf(chatPerson) → the customer someone in Messages is, or null:
//   a room's people carry a customer's id ('e:…', 'p:…'); a student who
//   wrote is found by their account's emails and phones; the sample rooms'
//   people are the sample customers of the same first name
// coursesOf(person) → the published courses they can open now
// spentOf(person) → what they paid, less refunds, per currency (never
//   converted): [{ currency, amount }], rupees first; [] for nothing
// moneyOf(amount, currency) → '₹4,999', '$49'
// customersCsv(list) → a CSV file's text (Excel-ready), for the selected customers
// addSampleCustomers(), clearSampleCustomers(), hasSampleCustomers(): with
//   a few sample Feed posts (feedPosts.js)
// onCustomersChange(fn) → runs fn when any source changes; returns the
//   function that stops it
// ------------------------------------------------------------

const OLD_SAMPLE_KEY = 'pagebuilder:sample-customers';

const lower = (v) => String(v ?? '').trim().toLowerCase();
const last10 = (v) => String(v?.number ?? v ?? '').replace(/\D/g, '').slice(-10);
const phoneText = (v) => (v && typeof v === 'object' ? `${v.code ?? ''} ${v.number ?? ''}`.trim() : String(v ?? '').trim());
const toMs = (v) => (Number.isFinite(v) ? v : Date.parse(v) || 0);
const currencyOf = (c) => (c === 'USD' || c === 'EUR' ? c : 'INR');
const num = (v) => Math.max(0, Number(v) || 0);

// ---------- Samples ----------
// Made as checkout sign-ups (contractSignupsStore.js, marked sample), so
// each paid one has a real order behind it: Refund works on their page,
// and their payments show in Sales.

const SAMPLE_PEOPLE = [
  ['Priya Sharma', '+91 98765 43210'],
  ['Arjun Mehta', '+91 99887 11223'],
  ['Lakshmi Iyer', '+91 90031 55678'],
  ['Rahul Verma', ''],
  ['Ananya Rao', '+91 97412 88001'],
  ['Vikram Nair', '+971 50 123 4567'],
  ['Meera Pillai', '+91 95000 31862'],
  ['Karthik Reddy', '+44 7700 900123'],
  ['Sneha Kulkarni', '+91 98200 44512'],
  ['Daniel Brooks', '+1 415 555 0142'],
];

const SAMPLE_ANSWERS = [
  { question: 'What would you like help with?', answer: 'Planning a new home layout before we start building.' },
  { question: 'How did you hear about us?', answer: 'Instagram' },
];

// Made-up contracts for samples when the coach has none yet
const SAMPLE_CONTRACTS = [
  { id: 'sample-mentorship', title: '1:1 Mentorship', price: 4999 },
  { id: 'sample-masterclass', title: 'Free masterclass', price: 0 },
  { id: 'sample-starter', title: 'Starter kit', price: 499 },
];

// Ten people across the coach's contracts: two on more than one, one
// with no phone, one refunded in full, one in part, one who paid in
// rupees and dollars
export function addSampleCustomers(now = Date.now()) {
  const own = getAllServices();
  const contracts = own.length > 0 ? own : SAMPLE_CONTRACTS;
  const pick = (i) => contracts[i % contracts.length];
  const made = SAMPLE_PEOPLE.flatMap(([name, phone], i) => {
    const first = name.split(' ')[0].toLowerCase();
    const email = i === 9 ? 'dan.brooks@example.com' : `${first}@example.com`;
    const count = i === 0 ? 3 : i === 4 || i === 9 ? 2 : 1;
    return Array.from({ length: count }, (_, k) => {
      // Daniel, in the US, also paid for one in dollars
      const dollars = i === 9 && k === 1;
      const c = dollars ? contracts.find((x) => num(x.price) > 0 && x !== pick(i)) ?? pick(i + k) : pick(i + k);
      const price = dollars ? 49 : num(c.price);
      const free = price === 0;
      const back = free ? 0 : i === 6 ? price : i === 8 ? Math.round(price / 2) : 0;
      return {
        contractId: c.id,
        contractTitle: c.title,
        name,
        email,
        phone,
        answers: k === 0 && i % 3 === 0 ? SAMPLE_ANSWERS : [],
        currency: dollars ? 'USD' : currencyOf(c.currency),
        price,
        coupon: null,
        discount: 0,
        gst: null,
        total: price,
        free,
        gstDetails: null,
        createdAt: new Date(now - (i * 3 + k * 11 + 1) * 26 * 3_600_000).toISOString(),
        ...(back > 0 ? { refundedAt: now - (i * 2 + 1) * 26 * 3_600_000, refunded: back } : {}),
      };
    });
  });
  // Samples from before they were sign-ups
  try {
    localStorage.removeItem(OLD_SAMPLE_KEY);
  } catch {
    // fine
  }
  // A few of them have posted in the Feed (feedPosts.js)
  addSamplePosts(SAMPLE_PEOPLE.map(([name, phone]) => ({ name, phone, email: made.find((r) => r.name === name)?.email })));
  return addSampleSignups(made);
}

export const hasSampleCustomers = hasSampleSignups;
export function clearSampleCustomers() {
  clearSamplePosts();
  return clearSampleSignups();
}

// ---------- Every sign-up, on any contract ----------

function joinsOf(contracts) {
  const byCall = new Map();
  contracts.forEach((c) => c.callId && byCall.set(c.callId, c));
  const known = new Map(contracts.map((c) => [c.id, c]));
  const out = [];

  loadBookings().forEach((b) => {
    const c = byCall.get(b.serviceId);
    if (!c) return;
    out.push({
      who: b.guest ?? {},
      contractId: c.id,
      title: contractLabel(c),
      at: toMs(b.createdAt ?? b.start),
      kind: 'call',
      source: 'booking',
      ref: b.id,
      paid: num(b.paid),
      currency: currencyOf(b.currency),
      refunded: refundedOfSale(`sale-${b.id}`) / 100,
      ended: b.status === 'cancelled',
      endedAt: b.status === 'cancelled' ? toMs(b.cancelledAt) || null : null,
      answers: answersOf(b.answers, b.topic ? [{ question: 'What they’d like to talk about', answer: b.topic }] : []),
    });
  });

  contracts.forEach((c) => {
    if (!c.webinarId) return;
    peopleOf(c.webinarId).forEach((p) => {
      const refunded = num(p.refunded);
      out.push({
        who: p,
        contractId: c.id,
        title: contractLabel(c),
        at: toMs(p.registeredAt),
        kind: 'webinar',
        source: 'webinar',
        ref: p.id,
        webinarId: c.webinarId,
        paid: num(p.amount),
        currency: currencyOf(p.currency),
        refunded,
        ended: isRemoved(p) || (Number.isFinite(p.refundedAt) && refunded > 0),
        endedAt: Number.isFinite(p.removedAt) ? p.removedAt : Number.isFinite(p.refundedAt) ? p.refundedAt : null,
        answers: answersOf(p.answers),
      });
    });
  });

  allContractSignups().forEach((r) => {
    const c = known.get(r.contractId);
    out.push({
      who: r,
      contractId: r.contractId,
      title: c ? contractLabel(c) : (r.contractTitle ?? 'Deleted contract'),
      at: toMs(r.createdAt),
      kind: null,
      source: 'checkout',
      ref: r.id,
      paid: r.free ? 0 : num(r.total),
      currency: currencyOf(r.currency),
      refunded: num(r.refunded),
      ended: isRefunded(r),
      endedAt: isRefunded(r) ? r.refundedAt : null,
      answers: answersOf(r.answers),
    });
  });

  return out;
}

// Answered questions only, as text: [{ question, answer }]
function answersOf(list, fallback = []) {
  const out = (Array.isArray(list) ? list : [])
    .map((a) => ({ question: String(a?.question ?? '').trim(), answer: answerText(a?.answer) }))
    .filter((a) => a.question && a.answer);
  return out.length ? out : fallback;
}

// A phone answer is { code, number }, a multi-choice one a list
function answerText(v) {
  if (Array.isArray(v)) return v.filter(Boolean).join(', ');
  if (v && typeof v === 'object') return `${v.code ?? ''} ${v.number ?? ''}`.trim();
  return String(v ?? '').trim();
}

// ---------- Where they are, from their phone ----------

// Country calling codes → [ISO code, name, short name for the row's pill
// (when the name is long)]. +1 is shared by the US and Canada; it shows
// as the US, which most of them are.
const COUNTRIES = {
  1: ['US', 'United States', 'USA'],
  7: ['RU', 'Russia'],
  27: ['ZA', 'South Africa'],
  31: ['NL', 'Netherlands'],
  33: ['FR', 'France'],
  34: ['ES', 'Spain'],
  39: ['IT', 'Italy'],
  41: ['CH', 'Switzerland'],
  44: ['GB', 'United Kingdom', 'UK'],
  49: ['DE', 'Germany'],
  60: ['MY', 'Malaysia'],
  61: ['AU', 'Australia'],
  62: ['ID', 'Indonesia'],
  63: ['PH', 'Philippines'],
  64: ['NZ', 'New Zealand'],
  65: ['SG', 'Singapore'],
  66: ['TH', 'Thailand'],
  81: ['JP', 'Japan'],
  86: ['CN', 'China'],
  91: ['IN', 'India'],
  92: ['PK', 'Pakistan'],
  94: ['LK', 'Sri Lanka'],
  353: ['IE', 'Ireland'],
  880: ['BD', 'Bangladesh'],
  960: ['MV', 'Maldives'],
  965: ['KW', 'Kuwait'],
  966: ['SA', 'Saudi Arabia'],
  968: ['OM', 'Oman'],
  971: ['AE', 'UAE'],
  973: ['BH', 'Bahrain'],
  974: ['QA', 'Qatar'],
  977: ['NP', 'Nepal'],
};

// '+91 98765 43210' → India. Only a number that starts with + says where.
export function countryOf(phone) {
  const m = /^\+\s*(\d{1,3})/.exec(String(phone ?? '').trim());
  if (!m) return null;
  const digits = m[1];
  for (let len = Math.min(3, digits.length); len >= 1; len -= 1) {
    const hit = COUNTRIES[digits.slice(0, len)];
    if (hit) return { code: hit[0], name: hit[1], short: hit[2] ?? hit[1] };
  }
  return null;
}

// ---------- One list, one row a person ----------

export function customersOf() {
  const people = new Map();
  const add = (who, join, sample = false) => {
    const email = lower(who.email);
    const phone = last10(who.phone);
    const key = email ? `e:${email}` : phone.length === 10 ? `p:${phone}` : null;
    if (!key) return;
    let p = people.get(key);
    if (!p) {
      p = { id: key, name: '', email: '', phone: '', joins: [], sample };
      people.set(key, p);
    }
    // Their newest details win, as they gave them last
    const newest = p.joins.every((j) => j.at <= join.at);
    if (who.name && (newest || !p.name)) p.name = String(who.name).trim();
    if (who.email && (newest || !p.email)) p.email = String(who.email).trim();
    if (who.phone && (newest || !p.phone)) p.phone = phoneText(who.phone);
    p.joins.push(join);
  };

  joinsOf(getAllServices()).forEach(({ who, ...join }) => add(who, join, Boolean(who.sample)));

  return [...people.values()]
    .map((p) => {
      // Access the coach removed from their page, on sign-ups from before it
      const joins = p.joins
        .map((j) => {
          if (j.ended || !isRevoked(j.contractId, p, j.at)) return j;
          return { ...j, ended: true, endedAt: revokedAt(j.contractId, p) };
        })
        .sort((a, b) => b.at - a.at);
      return {
        ...p,
        joins,
        status: joins.some((j) => !j.ended) ? 'active' : 'removed',
        country: countryOf(p.phone),
        firstAt: joins[joins.length - 1].at,
        lastAt: joins[0].at,
      };
    })
    .sort((a, b) => b.lastAt - a.lastAt);
}

export const customerById = (id) => customersOf().find((p) => p.id === id) ?? null;

export function customerOf(person) {
  if (!person || person.kind !== 'student') return null;
  const id = String(person.id ?? '');
  if (/^[ep]:/.test(id)) return customerById(id);
  // Prototype only: the sample rooms' made-up people ('sample-priya') are
  // the sample customers of the same first name (priya@example.com)
  if (id.startsWith('sample-')) {
    const sample = customerById(`e:${id.slice(7)}@example.com`);
    return sample?.sample ? sample : null;
  }
  const s = studentById(id);
  if (!s) return null;
  const keys = new Set([
    ...(s.emails ?? [s.email]).map(lower).filter(Boolean).map((e) => `e:${e}`),
    ...(s.phones ?? [s.phone]).map(last10).filter((p) => p.length === 10).map((p) => `p:${p}`),
  ]);
  return customersOf().find((p) => keys.has(p.id)) ?? null;
}

// The published courses they can open now, through any contract they hold
export function coursesOf(person) {
  const who = {
    emails: new Set([lower(person.email)].filter(Boolean)),
    phones: new Set([last10(person.phone)].filter((x) => x.length === 10)),
  };
  return loadCourses().filter((c) => isPublished(c) && linkedContracts(c).some((contract) => holds(contract, who)));
}

// Contracts that have anyone on them, for the filter: [{ id, title }]
export function contractsWithCustomers(list) {
  const seen = new Map();
  list.forEach((p) => p.joins.forEach((j) => !seen.has(j.contractId) && seen.set(j.contractId, j.title)));
  return [...seen].map(([id, title]) => ({ id, title })).sort((a, b) => a.title.localeCompare(b.title));
}

// ---------- Export ----------

const SYMBOL = { INR: '₹', USD: '$', EUR: '€' };

// '₹4,999', '$49.50'
// ₹499, or ₹299.50 with paise (two digits, as Sales shows it)
export const moneyOf = (amount, currency = 'INR') => {
  const n = Number(amount);
  const whole = Math.abs(n * 100 - Math.round(n) * 100) < 0.5;
  return `${SYMBOL[currency] ?? ''}${n.toLocaleString(currency === 'INR' ? 'en-IN' : 'en-US', {
    minimumFractionDigits: whole ? 0 : 2,
    maximumFractionDigits: 2,
  })}`;
};

// Rupees first, then dollars, then euros
const CURRENCY_ORDER = ['INR', 'USD', 'EUR'];

// What they paid, less refunds, in each currency they paid in, never
// converted: [{ currency: 'INR', amount: 1499 }, { currency: 'USD', amount: 49 }],
// or [] when nothing is kept
export function spentOf(person) {
  const sums = {};
  person.joins.forEach((j) => {
    const kept = Math.max(0, j.paid - j.refunded);
    if (kept > 0) sums[j.currency] = (sums[j.currency] ?? 0) + kept;
  });
  return CURRENCY_ORDER.filter((c) => sums[c] > 0).map((currency) => ({ currency, amount: sums[currency] }));
}

// Active: something still gives them access. Removed: nothing does.
export const STATUS_LABELS = { active: 'Active', removed: 'Removed' };

export const isActive = (person) => person.status === 'active';

// One row per customer, as a CSV file Excel opens. The first character
// (a byte-order mark) makes Excel read non-English names.
export function customersCsv(list) {
  const cell = (v) => {
    const text = String(v ?? '');
    return /[",\n]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
  };
  const when = (ms) => (ms ? new Date(ms).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' }) : '');
  // A Spent column for each currency anyone in the file paid in, as plain
  // numbers so Excel can add them up
  const spent = list.map(spentOf);
  const used = CURRENCY_ORDER.filter((c) => spent.some((parts) => parts.some((s) => s.currency === c)));
  const currencies = used.length ? used : ['INR'];
  const head = ['Name', 'Email', 'Phone', 'Country', 'Contracts', ...currencies.map((c) => `Spent (${c})`), 'Status', 'First joined', 'Last joined'];
  const rows = list.map((p, i) => [
    p.name,
    p.email,
    p.phone,
    p.country?.name ?? '',
    [...new Set(p.joins.map((j) => j.title))].join('; '),
    ...currencies.map((c) => spent[i].find((s) => s.currency === c)?.amount ?? 0),
    STATUS_LABELS[p.status],
    when(p.firstAt),
    when(p.lastAt),
  ]);
  return `﻿${[head, ...rows].map((r) => r.map(cell).join(',')).join('\r\n')}`;
}

// ---------- Changes ----------

export function onCustomersChange(fn) {
  // Earnings covers bookings, webinar sign-ups, checkout sign-ups and refunds
  const stops = [onEarningsChange(fn), onRevokesChange(fn)];
  return () => stops.forEach((stop) => stop());
}
