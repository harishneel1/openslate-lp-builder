import { useEffect, useId, useMemo, useState } from 'react';
import { ChevronDown, Contact, Download, FlaskConical, Search } from 'lucide-react';
import {
  addSampleCustomers,
  clearSampleCustomers,
  contractsWithCustomers,
  customersCsv,
  customersOf,
  hasSampleCustomers,
  isActive,
  onCustomersChange,
} from '../data/customers';
import { initials } from '../utils/initials';
import { tintClass } from '../utils/tint';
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
//   ┌──────────────────────────────────────────────────────────────┐
//   │ 248 customers                     238 active · 10 inactive   │
//   │ ████████████████████████████▌▌▌▌                             │
//   │ ● India 210  ● United States 24  ● UAE 8  ● Other 6          │
//   └──────────────────────────────────────────────────────────────┘
//   ┌──────────────────────────────────────────────────────────────┐
//   │ All customers 248          [Search          ] [All contracts ▾]│
//   │ (All 248) (Active 238) (Inactive 10)                         │
//   │ Customer              Contact             Contracts   Last sign-up │
//   │ (PS) Priya Sharma     priya@example.com   Mentorship +2   2 days ago
//   │      🇮🇳 India         +91 98765 43210                         │
//   └──────────────────────────────────────────────────────────────┘
//
// The meter: how many, how many still have something, and where they
// are (their phone's country code: the top three countries, the rest
// as Other, which includes people with no phone).
// Active: at least one sign-up that hasn't been refunded, cancelled or
// removed. Inactive: all of them have. Inactive rows are quieter; the
// reason is only in the CSV.
// Newest sign-up first. Contracts shows their latest; +N opens a card
// with every contract and when they joined it. Last sign-up is their
// newest, relative, with the date on hover (it's the contract shown).
// Download CSV: the list as it's searched and filtered, with country and
// what they spent (only in the file).
// Rows don't open anything yet: the customer's own page comes next.
// ------------------------------------------------------------

function useCustomers() {
  const [list, setList] = useState(customersOf);
  useEffect(() => onCustomersChange(() => setList(customersOf())), []);
  return list;
}

const DAY = 86_400_000;
const THIS_YEAR = new Date().getFullYear();

// '12 Nov', or '12 Nov 2025' in another year
const dayOf = (ms) =>
  new Date(ms).toLocaleDateString('en-GB', {
    day: 'numeric',
    month: 'short',
    ...(new Date(ms).getFullYear() === THIS_YEAR ? {} : { year: 'numeric' }),
  });

// 'Mon, 7 Dec 2026', for hover
const fullDayOf = (ms) =>
  new Date(ms).toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' });

// 'Today', 'Yesterday', '3 days ago', '2 weeks ago', then '12 Nov'
function agoOf(ms, now = Date.now()) {
  const start = (t) => new Date(t).setHours(0, 0, 0, 0);
  const days = Math.round((start(now) - start(ms)) / DAY);
  if (days <= 0) return 'Today';
  if (days === 1) return 'Yesterday';
  if (days < 7) return `${days} days ago`;
  if (days < 28) return `${Math.floor(days / 7)} ${days < 14 ? 'week' : 'weeks'} ago`;
  return dayOf(ms);
}

const count = (n) => n.toLocaleString('en-IN');

const FILTERS = [
  { id: 'all', label: 'All', test: () => true },
  { id: 'active', label: 'Active', test: isActive },
  { id: 'inactive', label: 'Inactive', test: (p) => !isActive(p) },
];

// The top three countries, then everyone else as Other
const COUNTRY_TINTS = ['video', 'document', 'image'];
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
            <span className="cus__cols-last">Last sign-up</span>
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
  const inactive = customers.length - active;
  const places = countriesOf(customers);
  const pct = (n) => (n > 0 ? Math.max(0.8, (n / customers.length) * 100) : 0);

  return (
    <section className="oh__panel cs-meter cus-sum" aria-labelledby="cus-sum-title">
      <div className="cs-meter__top">
        <h2 className="cs-meter__used" id="cus-sum-title">
          <span className="cs-meter__big">{count(customers.length)}</span> {customers.length === 1 ? 'customer' : 'customers'}
        </h2>
        <p className="cus-sum__split">
          <span>
            <strong>{count(active)}</strong> active
          </span>
          {inactive > 0 && (
            <span>
              <strong>{count(inactive)}</strong> inactive
            </span>
          )}
        </p>
      </div>

      <div className="cs-meter__bar" role="img" aria-label={places.map((c) => `${c.label} ${c.n}`).join(', ')}>
        {places.map((c) => (
          <span key={c.id} className={`cs-meter__seg cs-kind--${c.tint}`} style={{ width: `${pct(c.n)}%` }} />
        ))}
      </div>

      <ul className="cs-meter__key">
        {places.map((c) => (
          <li key={c.id}>
            <span className={`cs-meter__swatch cs-kind--${c.tint}`} aria-hidden="true" />
            {c.label} <strong>{count(c.n)}</strong>
          </li>
        ))}
      </ul>
    </section>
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
      <span className={`cus-face ${tintClass(p.id)}`} aria-hidden="true">
        {initials(p.name) || name.charAt(0).toUpperCase()}
      </span>

      <div className="cus-row__who">
        <h3 className="cus-row__name">{name}</h3>
        {p.country && (
          <p className="cus-row__place">
            <span className="cus-row__flag" aria-hidden="true">
              {p.country.flag}
            </span>
            {p.country.name}
          </p>
        )}
      </div>

      <div className="cus-row__contact">
        <span className="oh__sr-only">Contact: </span>
        {p.email && <span className="cus-row__line">{p.email}</span>}
        {p.phone && <span className="cus-row__line cus-row__phone">{p.phone}</span>}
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

      <p className="cus-row__last">
        <span className="oh__sr-only">Last sign-up: </span>
        <span data-tip={fullDayOf(p.lastAt)} data-tip-align="end" tabIndex={0}>
          {agoOf(p.lastAt)}
        </span>
      </p>
    </li>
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
