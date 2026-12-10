import { useEffect, useState } from 'react';
import { INDIAN_MOBILE, fullPhone } from './students';
import { mockAccount } from './myPage';

// ------------------------------------------------------------
// Team: the people a coach lets into their dashboard (Settings → Team,
// TeamSettings.jsx).
//
// UI only. The real sign-in and access checks are built by the
// devs on the server; this keeps just enough in the browser to click
// through the screens. One record each:
//   { id: 'tm_…', name, phone ('+91 9876543210'), email ('' if none),
//     role: 'admin', status: 'added' | 'active' (signed in at least once),
//     createdAt (ms) }
//
// Two roles. Owner: the coach, one per academy, always first on the Team
// page and never edited or deleted there. Admin: everyone else, who can
// do everything the coach can, except
// Settings (Payment details, WhatsApp, White label, Team), which stays the
// owner's alone: it holds the bank account payouts go to, and who's on
// the team. (Other roles can come later without changing these records.)
//
// Only the owner adds, edits or deletes members. No invite: the owner adds
// a name, an Indian (+91) mobile number and a role, and that's it. The
// next time someone signs in on the academy's normal sign-in
// (StudentSignIn.jsx) with that number, they get the role and the
// dashboard opens as them. Email is optional: if given, an OTP to it
// works too. Each number and email can be on the team once. Someone who's
// already a student: their student account becomes an admin account when
// they sign in (done on the server; the drawer says so in a fixed note).
// Delete removes them fully and signs them out; what they made, and their
// messages in rooms, stay. Changing a member's number or email signs out
// whoever was signed in as them.
//
// loadTeam() → everyone, newest first
// saveMember({ id?, name, phone, email?, role? }) → the member,
//   or null when it couldn't save
// deleteMember(id) → true when it saved
// onTeamChange(fn) → the stop function (the team, or who's signed in)
//
// Signing in: memberFor({ phone } or { email }) → the member with that
// number or email, or null. The sign-in calls it after the OTP; a match
// goes to signInMember(id), which opens the dashboard as them.
// Old invite links (/web/team/join/<id>) open the normal sign-in.
// getMember(id)
// currentMember() → the member signed in on this browser, or null (the owner)
// useMember() → the same, kept up to date: what hides Settings and the
//   KYC banner from members
// signInMember(id) → the member, or null; signOutMember()
// OWNER → the coach: { name, email, phone }
// emailOnTeam(email, exceptId), phoneOnTeam(phone, exceptId): the owner's
//   count too, so they can't add themselves
// ROLES → the roles a member can have; roleLabel(member)
// validPhone(text)
// ------------------------------------------------------------

const KEY = 'pagebuilder:team';
const SESSION_KEY = 'pagebuilder:team-session';
const EVENT = 'team-changed';

export const NAME_MAX = 40;
export const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const lower = (s) => String(s ?? '').trim().toLowerCase();

export function loadTeam() {
  try {
    const list = JSON.parse(localStorage.getItem(KEY) ?? '[]');
    return Array.isArray(list)
      ? list
          .filter((m) => m && typeof m.id === 'string' && typeof m.phone === 'string')
          .map((m) => ({ role: 'admin', email: '', ...m }))
          .sort((a, b) => b.createdAt - a.createdAt)
      : [];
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
  window.dispatchEvent(new Event(EVENT));
  return true;
}

export function onTeamChange(fn) {
  const onStorage = (e) => (e.key === KEY || e.key === SESSION_KEY) && fn();
  window.addEventListener(EVENT, fn);
  window.addEventListener('storage', onStorage);
  return () => {
    window.removeEventListener(EVENT, fn);
    window.removeEventListener('storage', onStorage);
  };
}

// UI only: the real one is the account's own sign-in phone and email
const nameParts = mockAccount.name.toLowerCase().split(/\s+/).filter(Boolean);
export const OWNER = { name: mockAccount.name, email: `${nameParts.join('.')}@gmail.com`, phone: '+91 9876543210' };

// Admin: everything except Settings. More can come later.
export const ROLES = [{ id: 'admin', label: 'Admin', note: 'Can use everything in your dashboard except Settings.' }];
export const roleLabel = (m) => (m.owner ? 'Owner' : ROLES.find((r) => r.id === m.role)?.label ?? 'Admin');

export const emailOnTeam = (email, exceptId = null) =>
  Boolean(lower(email)) &&
  (lower(email) === OWNER.email || loadTeam().some((m) => m.id !== exceptId && lower(m.email) === lower(email)));

const national = (phone) => String(phone ?? '').replace(/\D/g, '').slice(-10);
// What they typed is a 10-digit Indian mobile number (spaces and +91 allowed)
export const validPhone = (text) => INDIAN_MOBILE.test(String(text ?? '').replace(/\D/g, '').replace(/^91(?=\d{10}$)/, ''));
export const phoneOnTeam = (phone, exceptId = null) =>
  national(phone) === national(OWNER.phone) || loadTeam().some((m) => m.id !== exceptId && national(m.phone) === national(phone));

export function saveMember({ id = null, name, email, phone, role = 'admin' }) {
  const list = loadTeam();
  const fields = {
    name: String(name ?? '').trim().slice(0, NAME_MAX),
    email: lower(email),
    phone: fullPhone(national(phone)),
    role: ROLES.some((r) => r.id === role) ? role : 'admin',
  };
  // Email is required: refuse to save without a valid one
  if (!EMAIL.test(fields.email)) return null;
  const now = Date.now();
  const old = id ? list.find((m) => m.id === id) : null;
  // A new number or email: whoever was signed in as them is signed out
  const moved = old && (old.phone !== fields.phone || old.email !== fields.email);
  const member = old
    ? { ...old, ...fields, ...(moved ? { status: 'added' } : {}) }
    : { id: `tm_${now.toString(36)}${Math.random().toString(36).slice(2, 6)}`, ...fields, status: 'added', createdAt: now };
  const next = old ? list.map((m) => (m.id === id ? member : m)) : [member, ...list];
  if (!saveAll(next)) return null;
  if (moved && sessionId() === id) signOutMember();
  return member;
}

export function deleteMember(id) {
  if (!saveAll(loadTeam().filter((m) => m.id !== id))) return false;
  if (sessionId() === id) signOutMember();
  return true;
}

export const getMember = (id) => loadTeam().find((m) => m.id === id) ?? null;

// Who signs in with this number or email: a member, or null
export function memberFor({ phone, email } = {}) {
  if (phone) return loadTeam().find((m) => national(m.phone) === national(phone)) ?? null;
  const e = lower(email);
  return e ? loadTeam().find((m) => lower(m.email) === e) ?? null : null;
}

// Old invite links: they now open the normal sign-in
export const JOIN_PATH = '/web/team/join/';

// /web/team/join/<id> → the id, or null
export function readJoinPath(pathname) {
  return pathname.startsWith(JOIN_PATH) ? decodeURIComponent(pathname.slice(JOIN_PATH.length).split('/')[0]) || null : null;
}

function sessionId() {
  try {
    return localStorage.getItem(SESSION_KEY);
  } catch {
    return null;
  }
}

export const currentMember = () => getMember(sessionId());

// Who a message is by (Messages): a signed-in admin posts as themselves,
// with their own name; anyone else as they are
export function posterOf(who) {
  const member = who?.kind === 'creator' ? currentMember() : null;
  return member ? { kind: 'team', id: member.id, name: member.name, photo: null } : who;
}

export function useMember() {
  const [member, setMember] = useState(currentMember);
  useEffect(() => onTeamChange(() => setMember(currentMember())), []);
  return member;
}

export function signInMember(id) {
  const member = getMember(id);
  if (!member) return null;
  const active = { ...member, status: 'active' };
  if (!saveAll(loadTeam().map((m) => (m.id === id ? active : m)))) return null;
  try {
    localStorage.setItem(SESSION_KEY, id);
  } catch {
    return null;
  }
  window.dispatchEvent(new Event(EVENT));
  return active;
}

export function signOutMember() {
  try {
    localStorage.removeItem(SESSION_KEY);
  } catch {
    // nothing to undo
  }
  window.dispatchEvent(new Event(EVENT));
}

// ---------- Prototype controls: not part of the product ----------
const day = 86_400_000;
const SAMPLES = [
  { name: 'Ramakoti', email: 'ramakoti@example.com', phone: '+91 9959218528', status: 'active', ago: 41 },
  { name: 'Tarun', email: 'tarun@example.com', phone: '+91 9487022599', status: 'active', ago: 50 },
  { name: 'Lucky Kannan', email: 'lucky@example.com', phone: '+91 9080523326', status: 'active', ago: 67 },
];

export const hasSampleTeam = () => loadTeam().some((m) => m.sample);

export const teamDemo = {
  addSamples() {
    const now = Date.now();
    const kept = loadTeam().filter((m) => !SAMPLES.some((s) => national(s.phone) === national(m.phone)));
    const made = SAMPLES.map(({ ago, ...s }, i) => ({
      ...s,
      id: `tm_sample${i}`,
      role: 'admin',
      sample: true,
      createdAt: now - ago * day,
    }));
    saveAll([...kept, ...made]);
  },
  clear: () => {
    saveAll([]);
    signOutMember();
  },
};
