import { useEffect, useId, useMemo, useRef, useState } from 'react';
import { Check, ChevronDown, Contact, Copy, Download, FlaskConical, Search } from 'lucide-react';
// Only the flags customers.js can name are bundled
import {
  AE, AU, BD, BH, CH, CN, DE, ES, FR, GB, ID, IE, IN, IT, JP, KW,
  LK, MV, MY, NL, NP, NZ, OM, PH, PK, QA, RU, SA, SG, TH, US, ZA,
} from 'country-flag-icons/react/3x2';
import {
  addSampleCustomers,
  clearSampleCustomers,
  contractsWithCustomers,
  customersCsv,
  customersOf,
  hasSampleCustomers,
  isActive,
  STATUS_LABELS,
  onCustomersChange,
} from '../data/customers';
import { copyText } from '../utils/copyText';
import './OfferingsHome.css'; // the page frame, panels and buttons, as on Cloud Storage
import './CallsPage.css'; // the empty state
import './CloudStoragePage.css'; // the meter, search, select and filter chips
import '../components/PrototypeControls.css'; // the Prototype controls panel, as on a batch's page
import './CustomersPage.css';

// ------------------------------------------------------------
// Customers: everyone who has bought or joined any contract, free or
// paid, one row each (data/customers.js). Laid out like Cloud Storage.
//
//   Customers                                        [⤓ Download CSV]
//   ┌─────────────────────────────┬─────────────────────────────┐
//   │ 248 customers               │ 6 countries                 │
//   │ ██████████████████████▌     │ ███████████████▌▌▌▌         │
//   │ ● Active 238 ● Refunded 10  │ ● India 210 ● US 24 ● Other │
//   └─────────────────────────────┴─────────────────────────────┘
//   ┌──────────────────────────────────────────────────────────────┐
//   │ All customers 248          [Search          ] [All contracts ▾]│
//   │ (All 248) (Active 238) (Refunded 10)                         │
//   │ Customer              Contact               Contracts    Status │
//   │ Priya Sharma          priya@example.com ⧉   Mentorship +2 Active │
//   │ [▭ INDIA]             +91 98765 43210 ⧉                         │
//   └──────────────────────────────────────────────────────────────┘
//
// At the top, one card in two matching halves: how many customers, split
// Active and Refunded; and how many countries, split by where they are
// (their phone's country code: the top three countries, the rest as
// Other, which includes people with no phone). The countries half shows
// once anyone has a phone we can place.
// Active: at least one sign-up that hasn't been refunded, cancelled or
// removed. Refunded: all of them have (cancelled and removed count here
// too). Each row says which; Refunded rows are quieter.
// Under each name, a grey pill with their country's flag and short name.
// Email and phone each have a copy button; it turns into a tick once copied.
// Newest sign-up first. Contracts shows their latest; +N opens a card
// with every contract and when they joined it.
// Download CSV: the list as it's searched and filtered, with country and
// what they spent (only in the file).
// Rows don't open anything yet: the customer's own page comes next.
// ------------------------------------------------------------

function useCustomers() {
  const [list, setList] = useState(customersOf);
  useEffect(() => onCustomersChange(() => setList(customersOf())), []);
  return list;
}

const THIS_YEAR = new Date().getFullYear();

// '12 Nov', or '12 Nov 2025' in another year
const dayOf = (ms) =>
  new Date(ms).toLocaleDateString('en-GB', {
    day: 'numeric',
    month: 'short',
    ...(new Date(ms).getFullYear() === THIS_YEAR ? {} : { year: 'numeric' }),
  });

const count = (n) => n.toLocaleString('en-IN');

const FILTERS = [
  { id: 'all', label: 'All', test: () => true },
  { id: 'active', label: 'Active', test: isActive },
  { id: 'refunded', label: 'Refunded', test: (p) => !isActive(p) },
];

// The top three countries, then everyone else as Other
// Not green or red: those mean Active and Refunded on the other half
const COUNTRY_TINTS = ['video', 'document', 'violet'];
function countriesOf(list) {
  const by = new Map();
  list.forEach((p) => {
    if (!p.country) return;
    const c = by.get(p.country.code) ?? { ...p.country, n: 0 };
    c.n += 1;
    by.set(p.country.code, c);
  });
  const top = [...by.values()].sort((a, b) => b.n - a.n).slice(0, 3);
  const other = list.length - top.reduce((sum, c) => sum + c.n, 0);
  return [
    ...top.map((c, i) => ({ id: c.code, label: c.name, n: c.n, tint: COUNTRY_TINTS[i] })),
    ...(other > 0 ? [{ id: 'other', label: 'Other', n: other, tint: 'other' }] : []),
  ];
}

export default function CustomersPage() {
  const customers = useCustomers();
  const [query, setQuery] = useState('');
  const [contract, setContract] = useState('');
  const [filter, setFilter] = useState('all');

  useEffect(() => {
    document.title = 'Customers';
  }, []);

  const contracts = useMemo(() => contractsWithCustomers(customers), [customers]);
  // A contract that's no longer on anyone drops out of the filter
  const contractOn = contracts.some((c) => c.id === contract) ? contract : '';

  // Search and contract first; the chips count what's left
  const matching = useMemo(() => {
    const words = query.trim().toLowerCase();
    const digits = words.replace(/\D/g, '');
    return customers.filter((p) => {
      if (contractOn && !p.joins.some((j) => j.contractId === contractOn)) return false;
      if (!words) return true;
      if (`${p.name} ${p.email} ${p.country?.name ?? ''}`.toLowerCase().includes(words)) return true;
      return digits.length >= 3 && p.phone.replace(/\D/g, '').includes(digits);
    });
  }, [customers, query, contractOn]);

  const counts = useMemo(
    () => Object.fromEntries(FILTERS.map((f) => [f.id, matching.filter(f.test).length])),
    [matching],
  );
  const shown = useMemo(() => matching.filter(FILTERS.find((f) => f.id === filter).test), [matching, filter]);

  const download = () => {
    const blob = new Blob([customersCsv(shown)], { type: 'text/csv;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'customers.csv';
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  const showAll = () => {
    setQuery('');
    setContract('');
    setFilter('all');
  };

  return (
    <div className="oh cs cus">
      <div className="cs__top">
        <h1 className="oh__title">Customers</h1>
        {customers.length > 0 && (
          <div className="cs__top-actions">
            <button type="button" className="oh__edit" onClick={download} disabled={shown.length === 0}>
              <Download size={16} aria-hidden="true" /> Download CSV
            </button>
          </div>
        )}
      </div>

      {customers.length > 0 && <Summary customers={customers} />}

      <section className="oh__panel" aria-labelledby="cus-list-title">
        {customers.length > 0 && (
          <div className="oh__panel-head cs__head">
            <div className="cs__head-row">
              <h2 className="oh__panel-title" id="cus-list-title">
                All customers <span className="oh__count">{count(customers.length)}</span>
              </h2>
              <div className="cs__tools">
                <label className="cs__search">
                  <Search size={16} aria-hidden="true" />
                  <span className="oh__sr-only">Search customers</span>
                  <input
                    type="search"
                    value={query}
                    placeholder="Search name, email or phone"
                    onChange={(e) => setQuery(e.target.value)}
                    onKeyDown={(e) => e.key === 'Escape' && setQuery('')}
                  />
                </label>
                {contracts.length > 1 && (
                  <label className="cs__sort">
                    <span className="oh__sr-only">Contract</span>
                    <select value={contractOn} onChange={(e) => setContract(e.target.value)}>
                      <option value="">All contracts</option>
                      {contracts.map((c) => (
                        <option key={c.id} value={c.id}>
                          {c.title}
                        </option>
                      ))}
                    </select>
                  </label>
                )}
              </div>
            </div>

            <div className="cs__filters" role="group" aria-label="Show">
              {FILTERS.map((f) => (
                <button
                  key={f.id}
                  type="button"
                  className={`cs__chip ${filter === f.id ? 'cs__chip--on' : ''}`}
                  aria-pressed={filter === f.id}
                  onClick={() => setFilter(f.id)}
                >
                  {f.id !== 'all' && <span className={`cs__chip-dot cus-dot--${f.id}`} aria-hidden="true" />}
                  {f.label} <span className="cs__chip-count">{count(counts[f.id])}</span>
                </button>
              ))}
            </div>
          </div>
        )}

        {customers.length === 0 ? (
          <div className="oh__panel-body">
            <div className="calls__empty">
              <span className="calls__empty-icon" aria-hidden="true">
                <Contact size={22} />
              </span>
              <h3 className="calls__empty-title" id="cus-list-title">
                No customers yet
              </h3>
            </div>
          </div>
        ) : shown.length === 0 ? (
          <div className="oh__panel-body">
            <div className="calls__empty">
              <h3 className="calls__empty-title">
                {query.trim() ? `No customers match “${query.trim()}”` : 'No one here'}
              </h3>
              <button type="button" className="oh__edit" onClick={showAll}>
                Show all customers
              </button>
            </div>
          </div>
        ) : (
          <>
          <div className="cus__cols" aria-hidden="true">
            <span className="cus__cols-who">Customer</span>
            <span>Contact</span>
            <span>Contracts</span>
            <span>Status</span>
          </div>
          <ul className="cus__list">
            {shown.map((p) => (
              <CustomerRow key={p.id} person={p} />
            ))}
          </ul>
          </>
        )}
      </section>

      <CustomerTestControls />
    </div>
  );
}

// ---------- How many, and where ----------
function Summary({ customers }) {
  const active = customers.filter(isActive).length;
  const refunded = customers.length - active;
  const places = countriesOf(customers);
  const countries = new Set(customers.map((p) => p.country?.code).filter(Boolean)).size;

  return (
    <section className={`oh__panel cus-sum ${countries > 0 ? '' : 'cus-sum--one'}`} aria-label="Summary">
      <Split
        big={count(customers.length)}
        unit={customers.length === 1 ? 'customer' : 'customers'}
        total={customers.length}
        parts={[
          { id: 'active', label: 'Active', n: active, tint: 'cus-dot--active' },
          { id: 'refunded', label: 'Refunded', n: refunded, tint: 'cus-dot--refunded' },
        ]}
      />
      {countries > 0 && (
        <Split
          big={count(countries)}
          unit={countries === 1 ? 'country' : 'countries'}
          total={customers.length}
          parts={places.map((c) => ({ ...c, tint: `cs-kind--${c.tint}` }))}
        />
      )}
    </section>
  );
}

// One half: a number, a bar split into parts, and a key. Parts with
// nobody stay in the key (as 0) but take no room on the bar.
function Split({ big, unit, total, parts }) {
  const pct = (n) => (n > 0 ? Math.max(1, (n / total) * 100) : 0);
  return (
    <div className="cus-split">
      <p className="cus-split__head">
        <span className="cus-split__big">{big}</span> {unit}
      </p>
      <div className="cs-meter__bar cus-split__bar" role="img" aria-label={parts.map((p) => `${p.label} ${p.n}`).join(', ')}>
        {parts
          .filter((p) => p.n > 0)
          .map((p) => (
            <span key={p.id} className={`cs-meter__seg ${p.tint}`} style={{ width: `${pct(p.n)}%` }} />
          ))}
      </div>
      <ul className="cs-meter__key cus-split__key">
        {parts.map((p) => (
          <li key={p.id}>
            <span className={`cs-meter__swatch ${p.tint}`} aria-hidden="true" />
            {p.label} <strong>{count(p.n)}</strong>
          </li>
        ))}
      </ul>
    </div>
  );
}

// ---------- One customer ----------
function CustomerRow({ person: p }) {
  // One line per contract, with when they first joined it, newest first
  const byContract = new Map();
  [...p.joins].reverse().forEach((j) => !byContract.has(j.contractId) && byContract.set(j.contractId, j));
  const contracts = [...byContract.values()].sort((a, b) => b.at - a.at);
  const [latest] = contracts;
  const name = p.name || p.email || p.phone;
  const cardId = useId();

  return (
    <li className={`cus-row ${isActive(p) ? '' : 'cus-row--inactive'}`}>
      <div className="cus-row__who">
        <h3 className="cus-row__name">{name}</h3>
        {p.country && <CountryPill country={p.country} />}
      </div>

      <div className="cus-row__contact">
        <span className="oh__sr-only">Contact: </span>
        {p.email && <CopyLine text={p.email} what="email" />}
        {p.phone && <CopyLine text={p.phone} what="phone number" phone />}
      </div>

      <div className="cus-row__contracts">
        <span className="oh__sr-only">Contracts: </span>
        <span className="cus-row__latest">{latest.title}</span>
        {contracts.length > 1 && (
          <span className="cus-more">
            <button type="button" className="cus-more__button" aria-label={`All ${contracts.length} contracts`} aria-describedby={cardId}>
              +{contracts.length - 1}
            </button>
            <span className="tip cus-more__card" role="tooltip" id={cardId}>
              {contracts.map((c) => (
                <span key={c.contractId} className="cus-more__item">
                  <span className="cus-more__title">{c.title}</span>
                  <span className="cus-more__when">{dayOf(c.at)}</span>
                </span>
              ))}
            </span>
          </span>
        )}
      </div>

      <p className="cus-row__status">
        <span className="oh__sr-only">Status: </span>
        <span className={`cus-badge cus-badge--${isActive(p) ? 'active' : 'refunded'}`}>{STATUS_LABELS[p.status]}</span>
      </p>
    </li>
  );
}

// ---------- Country, and copying ----------
const FLAGS = { AE, AU, BD, BH, CH, CN, DE, ES, FR, GB, ID, IE, IN, IT, JP, KW, LK, MV, MY, NL, NP, NZ, OM, PH, PK, QA, RU, SA, SG, TH, US, ZA };

function CountryPill({ country }) {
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
function CopyLine({ text, what, phone = false }) {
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

// ---------- Prototype controls: not part of the product ----------
// The same panel as on a batch's page (PrototypeControls.css)
const OPEN_KEY = 'pagebuilder:customers-controls-open';

function CustomerTestControls() {
  const [open, setOpen] = useState(() => {
    try {
      return sessionStorage.getItem(OPEN_KEY) === '1';
    } catch {
      return false;
    }
  });
  const toggle = () =>
    setOpen((o) => {
      try {
        sessionStorage.setItem(OPEN_KEY, o ? '0' : '1');
      } catch {
        // fine: it just won't be remembered
      }
      return !o;
    });
  const samples = hasSampleCustomers();

  return (
    <section className={`proto cus-proto ${open ? 'proto--open' : ''}`} aria-label="Prototype controls">
      <button type="button" className="proto__head" aria-expanded={open} onClick={toggle}>
        <FlaskConical size={16} aria-hidden="true" />
        <span className="proto__title">Prototype controls</span>
        <span className="proto__tag">For testing, not part of the product</span>
        <ChevronDown size={16} className="proto__chevron" aria-hidden="true" />
      </button>

      {open && (
        <div className="proto__body">
          <div className="proto__row">
            <span className="proto__label">Sample customers</span>
            <div className="proto__controls">
              <button type="button" className="proto__btn" disabled={samples} onClick={() => addSampleCustomers()}>
                Add sample customers
              </button>
              <button type="button" className="proto__btn" disabled={!samples} onClick={clearSampleCustomers}>
                Clear samples
              </button>
              <p className="proto__note">
                10 people across your contracts: two on more than one, one with no phone, one refunded, one cancelled.
              </p>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
