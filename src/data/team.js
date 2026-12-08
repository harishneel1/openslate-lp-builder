import { useEffect, useState } from 'react';
import { INDIAN_MOBILE, fullPhone } from './students';
import { mockAccount } from './myPage';

// ------------------------------------------------------------
// Team: the people a coach lets into their dashboard (Settings → Team,
// TeamSettings.jsx).
//
// UI only. The real invites, sign-in and access checks are built by the
// devs on the server; this keeps just enough in the browser to click
// through the screens. One record each:
//   { id: 'tm_…', name, email, phone ('+91 9876543210'),
//     status: 'invited' | 'active',
//     invitedAt, createdAt (ms) }
//
// Two roles. Owner: the coach, one per academy, always first on the Team
// page and never edited or deleted there. Admin: everyone else, who can
// do everything the coach can, except
// Settings (Payment details, WhatsApp, White label, Team), which stays the
// owner's alone: it holds the bank account payouts go to, and who's on
// the team. (Other roles can come later without changing these records.)
//
// Only the owner adds, edits or deletes members. Both phone and email are
// needed: they sign in with either, as students do (an OTP to the phone,
// or one to the email), and the invite goes to the email. Each can be on
// the team once. Someone who's already a student: their student account
// becomes an admin account when they accept (done on the server; the
// drawer says so in a fixed note, without looking them up).
// Delete removes them fully; what they made, and their messages in
// rooms, stay.
//
// loadTeam() → everyone, newest first
// saveMember({ id?, name, email, phone }) → the member,
//   or null when it couldn't save. A new one starts Invited.
// deleteMember(id), resendInvite(id) → true when it saved
// onTeamChange(fn) → the stop function (the team, or who's signed in)
//
// Joining: the invite email links to /web/team/join/<id> (TeamJoinPage.jsx,
// inviteLink). They sign in with a code sent to the invited email, which
// makes them Active and opens the dashboard as them. The same link signs
// them in again later. Deleted: the link stops working, and if they're
// signed in, they're signed out.
// getMember(id), inviteLink(member)
// currentMember() → the member signed in on this browser, or null (the owner)
// useMember() → the same, kept up to date: what hides Settings and the
//   KYC banner from members
// signInMember(id) → the member, or null; signOutMember()
// OWNER → the coach: { name, email, phone }
// emailOnTeam(email, exceptId), phoneOnTeam(phone, exceptId): the owner's
//   count too, so they can't invite themselves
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
      ? list.filter((m) => m && typeof m.id === 'string' && typeof m.email === 'string').sort((a, b) => b.createdAt - a.createdAt)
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

export const emailOnTeam = (email, exceptId = null) =>
  lower(email) === OWNER.email || loadTeam().some((m) => m.id !== exceptId && lower(m.email) === lower(email));

const national = (phone) => String(phone ?? '').replace(/\D/g, '').slice(-10);
// What they typed is a 10-digit Indian mobile number (spaces and +91 allowed)
export const validPhone = (text) => INDIAN_MOBILE.test(String(text ?? '').replace(/\D/g, '').replace(/^91(?=\d{10}$)/, ''));
export const phoneOnTeam = (phone, exceptId = null) =>
  national(phone) === national(OWNER.phone) || loadTeam().some((m) => m.id !== exceptId && national(m.phone) === national(phone));

export function saveMember({ id = null, name, email, phone }) {
  const list = loadTeam();
  const fields = {
    name: String(name ?? '').trim().slice(0, NAME_MAX),
    email: lower(email),
    phone: fullPhone(national(phone)),
  };
  const now = Date.now();
  const old = id ? list.find((m) => m.id === id) : null;
  const member = old
    ? { ...old, ...fields }
    : { id: `tm_${now.toString(36)}${Math.random().toString(36).slice(2, 6)}`, ...fields, status: 'invited', invitedAt: now, createdAt: now };
  const next = old ? list.map((m) => (m.id === id ? member : m)) : [member, ...list];
  return saveAll(next) ? member : null;
}

export const deleteMember = (id) => saveAll(loadTeam().filter((m) => m.id !== id));

export const resendInvite = (id) =>
  saveAll(loadTeam().map((m) => (m.id === id ? { ...m, invitedAt: Date.now() } : m)));

export const getMember = (id) => loadTeam().find((m) => m.id === id) ?? null;

export const JOIN_PATH = '/web/team/join/';
export const inviteLink = (member) => `${window.location.origin}${JOIN_PATH}${member.id}`;

// /web/team/join/<id> → the id, or null
export function readJoinPath(pathname) {
  return pathname.startsWith(JOIN_PATH) ? decodeURIComponent(pathname.slice(JOIN_PATH.length).split('/')[0]) || null : null;
}

export function currentMember() {
  try {
    return getMember(localStorage.getItem(SESSION_KEY));
  } catch {
    return null;
  }
}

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
  { name: 'Sachin Mishra', email: 'sachin@example.com', phone: '+91 8928450584', status: 'invited', ago: 2 },
];

export const hasSampleTeam = () => loadTeam().some((m) => m.sample);

export const teamDemo = {
  addSamples() {
    const now = Date.now();
    const kept = loadTeam().filter((m) => !SAMPLES.some((s) => s.email === lower(m.email)));
    const made = SAMPLES.map(({ ago, ...s }, i) => ({
      ...s,
      id: `tm_sample${i}`,
      sample: true,
      invitedAt: now - ago * day,
      createdAt: now - ago * day,
    }));
    saveAll([...kept, ...made]);
  },
  clear: () => saveAll([]),
  acceptAll: () => saveAll(loadTeam().map((m) => ({ ...m, status: 'active' }))),
};
