import { loadBookings, onBookingsChange } from './bookingsStore';
import { isRemoved, onSignupsChange, peopleOf } from './webinarSignups';
import { allContractSignups, isRefunded, onContractSignupsChange } from './contractSignupsStore';
import { getAllServices } from './mockServices';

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
//   sample customers        added from Prototype controls on the page
//
// Someone whose every sign-up has ended (refunded, cancelled or removed)
// still shows: they came into the system. Their status says why.
//
// One person, matched by email, else the last 10 digits of their phone.
// In the real product the server works this out.
//
// customersOf() → [{ id, name, email, phone ('+91 98765 43210' or ''),
//   joins: [{ contractId, title, at (ms), paid, currency, refunded, ended }],
//     newest first; paid and refunded in the currency's main unit
//   status: 'active' | 'refunded' | 'cancelled',
//   country: { code: 'IN', name: 'India', short: 'India' } | null, from their
//     phone's country code (null with no phone or one we don't know),
//   firstAt, lastAt (ms), sample }], newest sign-up first
// customersCsv(list) → a CSV file's text (Excel-ready), for Download CSV
// addSampleCustomers(), clearSampleCustomers(), hasSampleCustomers()
// onCustomersChange(fn) → runs fn when any source changes; returns the
//   function that stops it
// ------------------------------------------------------------

const SAMPLE_KEY = 'pagebuilder:sample-customers';
const SAMPLES_CHANGED = 'sample-customers-changed';

const lower = (v) => String(v ?? '').trim().toLowerCase();
const last10 = (v) => String(v?.number ?? v ?? '').replace(/\D/g, '').slice(-10);
const phoneText = (v) => (v && typeof v === 'object' ? `${v.code ?? ''} ${v.number ?? ''}`.trim() : String(v ?? '').trim());
const toMs = (v) => (Number.isFinite(v) ? v : Date.parse(v) || 0);
const currencyOf = (c) => (c === 'USD' || c === 'EUR' ? c : 'INR');
const num = (v) => Math.max(0, Number(v) || 0);

// ---------- Samples ----------

function readSamples() {
  try {
    const list = JSON.parse(localStorage.getItem(SAMPLE_KEY) ?? '[]');
    return Array.isArray(list) ? list : [];
  } catch {
    return [];
  }
}

function writeSamples(list) {
  try {
    localStorage.setItem(SAMPLE_KEY, JSON.stringify(list));
    window.dispatchEvent(new Event(SAMPLES_CHANGED));
    return true;
  } catch {
    return false;
  }
}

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

// Made-up contracts for samples when the coach has none yet
const SAMPLE_CONTRACTS = [
  { id: 'sample-mentorship', title: '1:1 Mentorship', price: 4999 },
  { id: 'sample-masterclass', title: 'Free masterclass', price: 0 },
  { id: 'sample-starter', title: 'Starter kit', price: 499 },
];

// Ten people across the coach's contracts: two on more than one, one
// with no phone, one refunded, one cancelled
export function addSampleCustomers(now = Date.now()) {
  const own = getAllServices();
  const contracts = own.length > 0 ? own : SAMPLE_CONTRACTS;
  const pick = (i) => contracts[i % contracts.length];
  const made = SAMPLE_PEOPLE.map(([name, phone], i) => {
    const first = name.split(' ')[0].toLowerCase();
    const count = i === 0 ? 3 : i === 4 ? 2 : 1;
    const joins = Array.from({ length: count }, (_, k) => {
      const c = pick(i + k);
      const paid = num(c.price);
      const ended = i === 6 ? 'refunded' : i === 8 ? 'cancelled' : null;
      return {
        contractId: c.id,
        title: c.title,
        at: now - (i * 3 + k * 11 + 1) * 26 * 3_600_000,
        paid,
        currency: currencyOf(c.currency),
        refunded: ended === 'refunded' ? paid : 0,
        ended,
      };
    });
    return {
      id: `cus-sample-${now.toString(36)}${i}`,
      name,
      email: i === 9 ? 'dan.brooks@example.com' : `${first}@example.com`,
      phone,
      joins,
    };
  });
  return writeSamples(made);
}

export const hasSampleCustomers = () => readSamples().length > 0;
export const clearSampleCustomers = () => writeSamples([]);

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
      title: c.title,
      at: toMs(b.createdAt ?? b.start),
      paid: num(b.paid),
      currency: currencyOf(b.currency),
      refunded: 0,
      ended: b.status === 'cancelled' ? 'cancelled' : null,
    });
  });

  contracts.forEach((c) => {
    if (!c.webinarId) return;
    peopleOf(c.webinarId).forEach((p) => {
      const refunded = num(p.refunded);
      out.push({
        who: p,
        contractId: c.id,
        title: c.title,
        at: toMs(p.registeredAt),
        paid: num(p.amount),
        currency: currencyOf(p.currency),
        refunded,
        ended: Number.isFinite(p.refundedAt) && refunded > 0 ? 'refunded' : isRemoved(p) ? 'cancelled' : null,
      });
    });
  });

  allContractSignups().forEach((r) => {
    const c = known.get(r.contractId);
    out.push({
      who: r,
      contractId: r.contractId,
      title: c?.title ?? r.contractTitle ?? 'Deleted contract',
      at: toMs(r.createdAt),
      paid: r.free ? 0 : num(r.total),
      currency: currencyOf(r.currency),
      refunded: num(r.refunded),
      ended: isRefunded(r) ? 'refunded' : null,
    });
  });

  return out;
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

  joinsOf(getAllServices()).forEach(({ who, ...join }) => add(who, join));
  readSamples().forEach((s) => s.joins.forEach((j) => add(s, j, true)));

  return [...people.values()]
    .map((p) => {
      const joins = p.joins.sort((a, b) => b.at - a.at);
      const live = joins.some((j) => !j.ended);
      return {
        ...p,
        joins,
        status: live ? 'active' : joins.some((j) => j.ended === 'refunded') ? 'refunded' : 'cancelled',
        country: countryOf(p.phone),
        firstAt: joins[joins.length - 1].at,
        lastAt: joins[0].at,
      };
    })
    .sort((a, b) => b.lastAt - a.lastAt);
}

// Contracts that have anyone on them, for the filter: [{ id, title }]
export function contractsWithCustomers(list) {
  const seen = new Map();
  list.forEach((p) => p.joins.forEach((j) => !seen.has(j.contractId) && seen.set(j.contractId, j.title)));
  return [...seen].map(([id, title]) => ({ id, title })).sort((a, b) => a.title.localeCompare(b.title));
}

// ---------- Export ----------

const SYMBOL = { INR: '₹', USD: '$', EUR: '€' };

// What they paid, less refunds, per currency: '₹1,499; $49', or '0'
export function spentOf(person) {
  const sums = {};
  person.joins.forEach((j) => {
    const kept = Math.max(0, j.paid - j.refunded);
    if (kept > 0) sums[j.currency] = (sums[j.currency] ?? 0) + kept;
  });
  const parts = Object.entries(sums).map(
    ([c, v]) => `${SYMBOL[c]}${v.toLocaleString(c === 'INR' ? 'en-IN' : 'en-US', { maximumFractionDigits: 2 })}`,
  );
  return parts.length ? parts.join('; ') : '0';
}

// Two on the page: Active, or Refunded for everyone whose sign-ups have
// all ended (refunded, cancelled or removed)
export const STATUS_LABELS = { active: 'Active', refunded: 'Refunded', cancelled: 'Refunded' };

export const isActive = (person) => person.status === 'active';

// One row per customer, as a CSV file Excel opens. The first character
// (a byte-order mark) makes Excel read non-English names.
export function customersCsv(list) {
  const cell = (v) => {
    const text = String(v ?? '');
    return /[",\n]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
  };
  const when = (ms) => (ms ? new Date(ms).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' }) : '');
  const head = ['Name', 'Email', 'Phone', 'Country', 'Contracts', 'Spent', 'Status', 'First joined', 'Last joined'];
  const rows = list.map((p) => [
    p.name,
    p.email,
    p.phone,
    p.country?.name ?? '',
    [...new Set(p.joins.map((j) => j.title))].join('; '),
    spentOf(p),
    STATUS_LABELS[p.status],
    when(p.firstAt),
    when(p.lastAt),
  ]);
  return `﻿${[head, ...rows].map((r) => r.map(cell).join(',')).join('\r\n')}`;
}

// ---------- Changes ----------

export function onCustomersChange(fn) {
  const stops = [onBookingsChange(fn), onSignupsChange(fn), onContractSignupsChange(fn)];
  const onStorage = (e) => e.key === SAMPLE_KEY && fn();
  window.addEventListener(SAMPLES_CHANGED, fn);
  window.addEventListener('storage', onStorage);
  return () => {
    stops.forEach((stop) => stop());
    window.removeEventListener(SAMPLES_CHANGED, fn);
    window.removeEventListener('storage', onStorage);
  };
}
