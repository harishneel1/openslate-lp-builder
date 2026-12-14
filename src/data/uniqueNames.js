import { useEffect, useState } from 'react';
import { getAllServices } from './mockServices';
import { MY_CALL_ID, addedCallsOf, loadAnswers } from './myProfile';
import { loadCourses } from './courses';
import { loadBatches } from './batches';
import { seriesIdOf } from './webinar';
import { loadSaved } from '../utils/storage';

// ------------------------------------------------------------
// Unique names for products and contracts.
//
// Products: no two 1:1 calls, courses, webinars or live classes share a
// name with another of their own kind (a 1:1 and a course may). Names
// match when they're the same after trimming, collapsing spaces and
// lowercasing (nameKey). Placeholder names ("Untitled webinar"…) never
// count. Every run of one webinar shares its headline, so a webinar
// series is one name. Keeping the name an item was saved with is never
// blocked (the screens only check a changed name), because older saves
// may already hold duplicates.
//
// Contracts: a contract a product made for itself (a 1:1 call's, a
// webinar's, a course's own) keeps the product's plain name as its title.
// Coach screens show it with the product's type after it (contractLabel):
//   Discovery Call (1:1)
//   Yoga Basics (Course)
//   Morning Yoga (Webinar · 18 Dec 2026)
//   Morning Yoga (Webinar · 18 Dec 2026, 6:30 PM)  another run that day
// The part in brackets is never saved, so students (checkout, invoices,
// emails, WhatsApp) see the plain title, and renaming or moving the
// product changes it straight away.
// Standalone contracts (made on the Contracts page) are unique across the
// whole list, compared as coach screens show each one (contractNameTaken).
//
// Only screens, components and the coupons, feed, customers,
// classStudents and myPageQuestions data files import this. mockServices,
// courses, webinar, batches, myProfile and callDetails must not (cycles).
//
// nameKey(text) → what names are compared by
// isPlaceholder(text) → true for a default name that never counts
// productNameTaken(kind, name, { exceptId, funnels }) → true when taken
//   kind: 'call' | 'course' | 'webinar' | 'class'
//   exceptId: the item being edited (for a webinar, any of its runs)
//   funnels: the app's webinars in memory (default: the saved ones)
// contractKind(contract) → 'call' | 'webinar' | 'course' | null (standalone)
// contractSuffix(contract) → '1:1', 'Course', 'Webinar · 18 Dec 2026'… or ''
// contractLabel(contract) → its name as coach screens show it
// contractNameTaken(name, exceptId) → true when another contract shows as it
// numbered(name, isTaken) → name, else 'name 2', 'name 3'…
// useShownAfterPause(value, delay) → true once value has stayed true delay ms
// ------------------------------------------------------------

export const TAKEN_MESSAGE = 'This name is already taken.';

const PLACEHOLDERS = ['', '1:1 call', 'Your call', 'Webinar', 'Untitled webinar', 'Untitled funnel', 'Course', 'Contract'];

// '  Discovery   CALL ' → 'discovery call'
export const nameKey = (text) => String(text ?? '').trim().replace(/\s+/g, ' ').toLowerCase();

const PLACEHOLDER_KEYS = new Set(PLACEHOLDERS.map(nameKey));
export const isPlaceholder = (text) => PLACEHOLDER_KEYS.has(nameKey(text));

// The suffix each product's own contract shows with
const KIND_SUFFIX = { call: '1:1', course: 'Course' };

const savedFunnels = () => {
  const funnels = loadSaved().funnels;
  return Array.isArray(funnels) ? funnels : [];
};

const webinarsIn = (funnels) =>
  (Array.isArray(funnels) ? funnels : []).filter((f) => f && typeof f.id === 'string' && f.type === 'webinar');

// Every product of one kind: [{ id, name }]. A webinar's id is its series.
function productsOf(kind, funnels) {
  if (kind === 'call') {
    const answers = loadAnswers();
    return [
      ...(answers.callTitle ? [{ id: MY_CALL_ID, name: answers.callTitle }] : []),
      ...addedCallsOf(answers).map((c) => ({ id: c.id, name: c.callTitle })),
    ];
  }
  if (kind === 'course') return loadCourses().map((c) => ({ id: c.id, name: c.title }));
  if (kind === 'class') return loadBatches().map((b) => ({ id: b.id, name: b.title }));
  if (kind === 'webinar') {
    const all = webinarsIn(funnels);
    return all.map((w) => ({ id: seriesIdOf(w, all), name: w.answers?.headline }));
  }
  return [];
}

export function productNameTaken(kind, name, { exceptId = null, funnels = savedFunnels() } = {}) {
  if (isPlaceholder(name)) return false;
  const key = nameKey(name);
  // A webinar's run stands for its whole series
  let except = exceptId;
  if (kind === 'webinar' && exceptId) {
    const all = webinarsIn(funnels);
    const run = all.find((w) => w.id === exceptId);
    except = run ? seriesIdOf(run, all) : exceptId;
  }
  const taken = productsOf(kind, funnels).some((p) => p.id !== except && nameKey(p.name) === key);
  if (taken) return true;
  // "Discovery Call" is taken when a standalone contract is called "Discovery Call (1:1)"
  const suffix = KIND_SUFFIX[kind];
  if (!suffix) return false;
  const shown = nameKey(`${name} (${suffix})`);
  return getAllServices().some((c) => contractKind(c) === null && nameKey(c.title) === shown);
}

// The webinar run that made this contract, while it still exists, or null
function webinarOf(contract, funnels = savedFunnels()) {
  if (!contract?.webinarId) return null;
  return webinarsIn(funnels).find((w) => w.id === contract.webinarId) ?? null;
}

export function contractKind(contract) {
  if (!contract) return null;
  if (contract.callId) return 'call';
  if (webinarOf(contract)) return 'webinar';
  if (contract.id && loadCourses().some((c) => c.buyContractMade && c.buyContractId === contract.id)) return 'course';
  return null;
}

// '2026-12-18' → '18 Dec 2026', or '' when it isn't a date
function dayLabel(date) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(String(date ?? ''))) return '';
  const d = new Date(`${date}T00:00:00`);
  if (Number.isNaN(d.getTime())) return '';
  return d.toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });
}

// '18:30' → '6:30 PM'
function timeLabel(time) {
  const [h, m] = String(time ?? '19:00').split(':').map(Number);
  if (!Number.isFinite(h) || !Number.isFinite(m)) return '';
  return `${h % 12 || 12}:${String(m).padStart(2, '0')} ${h >= 12 ? 'PM' : 'AM'}`;
}

// 'Webinar · 18 Dec 2026', with the time when another run of the same
// webinar is on the same day
function webinarSuffix(run, funnels) {
  const day = dayLabel(run.answers?.date);
  if (!day) return 'Webinar';
  const all = webinarsIn(funnels);
  const series = seriesIdOf(run, all);
  const sameDay = all.some(
    (w) => w.id !== run.id && seriesIdOf(w, all) === series && w.answers?.date === run.answers?.date,
  );
  return sameDay ? `Webinar · ${day}, ${timeLabel(run.answers?.time)}` : `Webinar · ${day}`;
}

export function contractSuffix(contract) {
  const kind = contractKind(contract);
  if (kind === 'webinar') {
    const funnels = savedFunnels();
    return webinarSuffix(webinarOf(contract, funnels), funnels);
  }
  return KIND_SUFFIX[kind] ?? '';
}

export function contractLabel(contract) {
  const title = String(contract?.title ?? '').trim();
  const suffix = contractSuffix(contract);
  return suffix ? `${title} (${suffix})` : title;
}

export function contractNameTaken(name, exceptId = null) {
  if (isPlaceholder(name)) return false;
  const key = nameKey(name);
  return getAllServices().some((c) => c.id !== exceptId && nameKey(contractLabel(c)) === key);
}

export function numbered(name, isTaken) {
  if (!isTaken(name)) return name;
  for (let n = 2; ; n += 1) {
    const next = `${name} ${n}`;
    if (!isTaken(next)) return next;
  }
}

// For the taken message: the button is disabled at once, but the message
// waits until they stop typing for a moment
export function useShownAfterPause(value, delay = 400) {
  const [shown, setShown] = useState(false);
  useEffect(() => {
    if (!value) return undefined;
    const timer = setTimeout(() => setShown(true), delay);
    return () => {
      clearTimeout(timer);
      setShown(false);
    };
  }, [value, delay]);
  return Boolean(value) && shown;
}
