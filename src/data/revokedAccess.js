// ------------------------------------------------------------
// Access a coach took away by hand, from a customer's page
// (CustomerPage.jsx): one record per person and contract. No refund and
// no email; the person just stops holding that contract, so its courses
// close (courseAccess.js) and they show as Revoked on Customers.
// Giving it back removes the record.
//
// Kept in this browser for the mock; in the real product the server
// keeps it and checks it wherever access is checked.
//
//   { contractId, email (lower-case, or ''), phone (last 10 digits, or ''), at (ms) }
//
// revokeAccess(contractId, { email, phone }) → true if it saved
// restoreAccess(contractId, { email, phone }) → true if it saved
// isRevoked(contractId, { email, phone }) → true when that person's
//   access to it was taken away (matched by email, else phone)
// revokedAt(contractId, { email, phone }) → when, or null
// onRevokesChange(fn) → runs fn when one is added or removed (here or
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

export function revokeAccess(contractId, who, at = Date.now()) {
  const list = load();
  if (find(list, contractId, who)) return true;
  return save([...list, { contractId, email: lower(who.email), phone: last10(who.phone), at }]);
}

export function restoreAccess(contractId, who) {
  const list = load();
  const hit = find(list, contractId, who);
  return hit ? save(list.filter((r) => r !== hit)) : true;
}

export const revokedAt = (contractId, who) => find(load(), contractId, who)?.at ?? null;
export const isRevoked = (contractId, who) => revokedAt(contractId, who) !== null;

export function onRevokesChange(fn) {
  const fromOtherTab = (e) => (e.key === KEY || e.key === null) && fn();
  window.addEventListener(CHANGED, fn);
  window.addEventListener('storage', fromOtherTab);
  return () => {
    window.removeEventListener(CHANGED, fn);
    window.removeEventListener('storage', fromOtherTab);
  };
}
