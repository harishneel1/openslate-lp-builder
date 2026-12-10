// ------------------------------------------------------------
// Access a coach removed by hand, from a customer's page
// (CustomerPage.jsx): one record per person and contract. No email; the
// person just stops holding that contract, so its courses close
// (courseAccess.js) and it shows as Removed on Customers. Any refund is
// separate (CustomerPage.jsx asks Sales for it).
// There's no undo: to get access again they join again through the
// contract's link. A removal covers only sign-ups from before it, so a
// new sign-up holds the contract as usual.
//
// Kept in this browser for the mock; in the real product the server
// keeps it and checks it wherever access is checked.
//
//   { contractId, email (lower-case, or ''), phone (last 10 digits, or ''), at (ms) }
//
// revokeAccess(contractId, { email, phone }) → true if it saved
// isRevoked(contractId, { email, phone }, joinedAt?) → true when that
//   person's access to it was removed (matched by email, else phone)
//   after a sign-up made at joinedAt (ms; missing: any sign-up)
// revokedAt(contractId, { email, phone }) → when, or null
// onRevokesChange(fn) → runs fn when one is added (here or
//   in another tab); returns the function that stops it
// ------------------------------------------------------------

const KEY = 'pagebuilder:revoked-access';
const CHANGED = 'revoked-access-changed';

const lower = (v) => String(v ?? '').trim().toLowerCase();
const last10 = (v) => String(v?.number ?? v ?? '').replace(/\D/g, '').slice(-10);

function load() {
  try {
    const list = JSON.parse(localStorage.getItem(KEY) ?? '[]');
    return Array.isArray(list) ? list.filter((r) => r && r.contractId) : [];
  } catch {
    return [];
  }
}

function save(list) {
  try {
    localStorage.setItem(KEY, JSON.stringify(list));
  } catch {
    return false;
  }
  window.dispatchEvent(new Event(CHANGED));
  return true;
}

// Same person: the same email, or (with no email on either) the same number
function samePerson(r, email, phone) {
  if (email && r.email) return r.email === email;
  return Boolean(phone.length === 10 && r.phone === phone);
}

function find(list, contractId, who) {
  const email = lower(who.email);
  const phone = last10(who.phone);
  return list.find((r) => r.contractId === contractId && samePerson(r, email, phone)) ?? null;
}

// Removing again (after they joined again) moves the record to now
export function revokeAccess(contractId, who, at = Date.now()) {
  const list = load();
  const hit = find(list, contractId, who);
  const record = { contractId, email: lower(who.email), phone: last10(who.phone), at };
  return save(hit ? list.map((r) => (r === hit ? record : r)) : [...list, record]);
}

export const revokedAt = (contractId, who) => find(load(), contractId, who)?.at ?? null;

export function isRevoked(contractId, who, joinedAt = null) {
  const at = revokedAt(contractId, who);
  if (at === null) return false;
  return !Number.isFinite(joinedAt) || joinedAt <= at;
}

export function onRevokesChange(fn) {
  const fromOtherTab = (e) => (e.key === KEY || e.key === null) && fn();
  window.addEventListener(CHANGED, fn);
  window.addEventListener('storage', fromOtherTab);
  return () => {
    window.removeEventListener(CHANGED, fn);
    window.removeEventListener('storage', fromOtherTab);
  };
}
