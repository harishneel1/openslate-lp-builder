import { useEffect, useRef, useState } from 'react';
import { Ban, Check, Copy } from 'lucide-react';
// Only the flags customers.js can name are bundled
import {
  AE, AU, BD, BH, CH, CN, DE, ES, FR, GB, ID, IE, IN, IT, JP, KW,
  LK, MV, MY, NL, NP, NZ, OM, PH, PK, QA, RU, SA, SG, TH, US, ZA,
} from 'country-flag-icons/react/3x2';
import { copyText } from '../utils/copyText';
import { STATUS_LABELS } from '../data/customers';
import { blockedKeys, onFeedChange } from '../data/feed';

// ------------------------------------------------------------
// Pieces the Customers list and a customer's page share
// (CustomersPage.jsx, CustomerPage.jsx). Styles: CustomersPage.css.
//
// <CountryPill country /> a flag and a short name in a grey pill
// <CopyLine text what phone? /> an email or phone with a copy button
// <StatusBadge status /> Active or Removed
// <BlockedBadge /> "Can't post or comment": blocked in the Feed
// useBlockedKeys() → who's blocked in the Feed (feed.js), kept up to date;
//   isBlockedIn(keys, person) → true when that customer is one of them
// ------------------------------------------------------------

const FLAGS = { AE, AU, BD, BH, CH, CN, DE, ES, FR, GB, ID, IE, IN, IT, JP, KW, LK, MV, MY, NL, NP, NZ, OM, PH, PK, QA, RU, SA, SG, TH, US, ZA };

export function CountryPill({ country }) {
  const Flag = FLAGS[country.code];
  return (
    <p className="cus-pill" title={country.name}>
      {Flag && <Flag className="cus-pill__flag" aria-hidden="true" />}
      <span className="cus-pill__name">{country.short}</span>
    </p>
  );
}

// An email or phone number, with a button that copies it. The tick shows
// for a moment once it's copied.
export function CopyLine({ text, what, phone = false }) {
  const [copied, setCopied] = useState(false);
  const timer = useRef(null);
  useEffect(() => () => clearTimeout(timer.current), []);

  const copy = async () => {
    if (!(await copyText(text))) return;
    setCopied(true);
    clearTimeout(timer.current);
    timer.current = setTimeout(() => setCopied(false), 1500);
  };

  return (
    <span className={`cus-line ${phone ? 'cus-line--phone' : ''}`}>
      <span className="cus-line__text">{text}</span>
      <button
        type="button"
        className={`cus-line__copy ${copied ? 'cus-line__copy--done' : ''}`}
        onClick={copy}
        aria-label={copied ? 'Copied' : `Copy ${what}`}
        data-tip={copied ? 'Copied' : undefined}
      >
        {copied ? <Check size={14} strokeWidth={2.75} aria-hidden="true" /> : <Copy size={14} aria-hidden="true" />}
      </button>
    </span>
  );
}

// Active (green) or Removed (grey). A refund is never a status: it's a
// detail beside it, where it matters.
export function StatusBadge({ status }) {
  const tone = status === 'active' ? 'active' : 'removed';
  return <span className={`cus-badge cus-badge--${tone}`}>{STATUS_LABELS[tone]}</span>;
}

// ---------- Blocked from posting and commenting (data/feed.js) ----------
// Everyone the coach blocked, as keys ('e:<email>', 'p:<last 10 digits>'),
// kept up to date as they're blocked or unblocked here, in the Feed, or
// in another tab
export function useBlockedKeys() {
  const [keys, setKeys] = useState(blockedKeys);
  useEffect(() => onFeedChange(() => setKeys(blockedKeys())), []);
  return keys;
}

const lowerOf = (v) => String(v ?? '').trim().toLowerCase();
const last10 = (v) => String(v ?? '').replace(/\D/g, '').slice(-10);

export function isBlockedIn(keys, p) {
  if (!p || keys.length === 0) return false;
  const phone = last10(p.phone);
  const mine = [p.id, p.email && `e:${lowerOf(p.email)}`, phone.length === 10 && `p:${phone}`];
  return mine.some((k) => k && keys.includes(k));
}

// Red, with ⊘: blocked from posting and commenting in the Feed
export function BlockedBadge() {
  return (
    <span className="cus-blocked">
      <Ban size={13} aria-hidden="true" />
      Can’t post or comment
    </span>
  );
}
