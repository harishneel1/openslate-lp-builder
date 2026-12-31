import { useEffect, useId, useMemo, useRef, useState } from 'react';
import { ChevronDown, ChevronRight, Contact, Download, FlaskConical, Search } from 'lucide-react';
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
import { pretendStudents, setPretendStudents } from '../data/studentLimit';
import { BlockedBadge, CountryPill, CopyLine, StatusBadge, isBlockedIn, useBlockedKeys } from './CustomerParts';
import CustomerPage from './CustomerPage';
import './OfferingsHome.css'; // the page frame, panels and buttons, as on Cloud Storage
import './CallsPage.css'; // the empty state
import './CloudStoragePage.css'; // the meter, search, select and filter chips
import '../components/PrototypeControls.css'; // the Prototype controls panel, as on a batch's page
import './CustomersPage.css';

// ------------------------------------------------------------
// Customers: everyone who has bought or joined any contract, free or
// paid, one row each (data/customers.js). Laid out like Cloud Storage.
//
//   Customers
//   ┌─────────────────────────────┬─────────────────────────────┐
//   │ 248 customers               │ 6 countries                 │
//   │ ██████████████████████▌     │ ███████████████▌▌▌▌         │
//   │ ● Active 238 ● Removed 10   │ ● India 210 ● US 24 ● Other │
//   └─────────────────────────────┴─────────────────────────────┘
//   ┌──────────────────────────────────────────────────────────────┐
//   │ All customers 248          [Search          ] [All contracts ▾]│
//   │ (All 248) (Active 238) (Removed 10)                          │
//   │ ☐ Customer            Contact               Contracts    Status │
//   │ ☑ Priya Sharma        priya@example.com ⧉   Mentorship +2 Active │
//   │   [▭ INDIA]           +91 98765 43210 ⧉                         │
//   └──────────────────────────────────────────────────────────────┘
//            ┌──────────────────────────────────────────────┐
//            │ 12 customers selected   Clear  [⤓ Download CSV] │
//            └──────────────────────────────────────────────┘
//
// At the top, one card in two matching halves: how many customers, split
// Active and Removed; and how many countries, split by where they are
// (their phone's country code: the top three countries, the rest as
// Other, which includes people with no phone). The countries half shows
// once anyone has a phone we can place.
// Active: at least one sign-up still gives them access. Removed: none
// does, however it ended (data/customers.js). Each row says which;
// Removed rows are quieter.
// Under each name, a grey pill with their country's flag and short name.
// Email and phone each have a copy button; it turns into a tick once copied.
// Newest sign-up first. Contracts shows their latest; +N opens a card
// with every contract and when they joined it.
// Download: tick people on the left (the box in the column names ticks
// everyone the search and filters show, not only what's on screen), and
// a dark bar comes up at the bottom with how many and Download CSV. The
// file has country and what they spent (only in the file). Changing the
// search or filters clears the ticks, so the file never has anyone the
// coach can't see; so does Esc.
// Blocked from posting and commenting in the Feed (the owner does it, on
// their card in the Feed or their page here): a red "Can't post or
// comment" pill under their name, and a chip of the same name after
// Removed, only while anyone is blocked, which shows just them.
// A row opens that customer's page (CustomerPage.jsx); ← All customers
// comes back to the list as it was.
// startId: open on that customer's page (View customer in Messages).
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
  { id: 'removed', label: 'Removed', test: (p) => !isActive(p) },
];

// The top three countries, then everyone else as Other
// Not green or grey: those mean Active and Removed on the other half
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

export default function CustomersPage({ startId = null }) {
  const customers = useCustomers();
  const [query, setQuery] = useState('');
  const [contract, setContract] = useState('');
  const [chosenFilter, setFilter] = useState('all');
  const blockedKeys = useBlockedKeys();
  const isBlocked = (p) => isBlockedIn(blockedKeys, p);
  // The chip shows while anyone at all is blocked
  const anyBlocked = useMemo(() => customers.some((p) => isBlockedIn(blockedKeys, p)), [customers, blockedKeys]);
  const filters = useMemo(
    () => (anyBlocked ? [...FILTERS, { id: 'blocked', label: 'Can’t post or comment', test: (p) => isBlockedIn(blockedKeys, p) }] : FILTERS),
    [anyBlocked, blockedKeys],
  );
  // The last one unblocked: back to All
  const filter = filters.some((f) => f.id === chosenFilter) ? chosenFilter : 'all';
  // The customer whose page is open (CustomerPage.jsx). The list keeps its
  // search and filters underneath, for when they come back.
  const [openId, setOpenId] = useState(startId);
  // Ticked people, by id
  const [picked, setPicked] = useState(() => new Set());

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
    () => Object.fromEntries(filters.map((f) => [f.id, matching.filter(f.test).length])),
    [matching, filters],
  );
  const shown = useMemo(() => matching.filter(filters.find((f) => f.id === filter).test), [matching, filters, filter]);

  // Only who's still shown counts, if someone drops out underneath
  const chosen = useMemo(() => shown.filter((p) => picked.has(p.id)), [shown, picked]);
  const allOn = chosen.length > 0 && chosen.length === shown.length;

  const clearPicks = () => setPicked((was) => (was.size ? new Set() : was));
  const pickAll = () => setPicked(allOn ? new Set() : new Set(shown.map((p) => p.id)));
  const pick = (id) =>
    setPicked((was) => {
      const next = new Set(was);
      if (!next.delete(id)) next.add(id);
      return next;
    });

  // What's shown changes, so the ticks go
  const search = (v) => {
    setQuery(v);
    clearPicks();
  };
  const pickContract = (v) => {
    setContract(v);
    clearPicks();
  };
  const pickFilter = (v) => {
    setFilter(v);
    clearPicks();
  };

  const download = () => {
    const blob = new Blob([customersCsv(chosen)], { type: 'text/csv;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = fileNameOf(contracts.find((c) => c.id === contractOn)?.title);
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  const showAll = () => {
    search('');
    pickContract('');
    pickFilter('all');
  };

  const open = (id) => {
    setOpenId(id);
    window.scrollTo(0, 0);
  };

  if (openId) return <CustomerPage id={openId} onBack={() => setOpenId(null)} />;

  return (
    <div className={`oh cs cus ${chosen.length > 0 ? 'cus--picking' : ''}`}>
      <div className="cs__top">
        <h1 className="oh__title">Customers</h1>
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
                    onChange={(e) => search(e.target.value)}
                    onKeyDown={(e) => e.key === 'Escape' && search('')}
                  />
                </label>
                {contracts.length > 1 && (
                  <label className="cs__sort">
                    <span className="oh__sr-only">Contract</span>
                    <select value={contractOn} onChange={(e) => pickContract(e.target.value)}>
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
              {filters.map((f) => (
                <button
                  key={f.id}
                  type="button"
                  className={`cs__chip ${filter === f.id ? 'cs__chip--on' : ''}`}
                  aria-pressed={filter === f.id}
                  onClick={() => pickFilter(f.id)}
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
          <div className="cus__cols">
            <Check
              on={allOn}
              some={chosen.length > 0 && !allOn}
              label={allOn ? 'Untick everyone' : `Tick all ${count(shown.length)} shown`}
              onChange={pickAll}
            />
            <span className="cus__cols-who" aria-hidden="true">Customer</span>
            <span aria-hidden="true">Contact</span>
            <span aria-hidden="true">Contracts</span>
            <span aria-hidden="true">Status</span>
            <span />
          </div>
          <ul className="cus__list">
            {shown.map((p) => (
              <CustomerRow
                key={p.id}
                person={p}
                on={picked.has(p.id)}
                blocked={isBlocked(p)}
                onPick={() => pick(p.id)}
                onOpen={() => open(p.id)}
              />
            ))}
          </ul>
          </>
        )}
      </section>

      <CustomerTestControls />

      {chosen.length > 0 && <PickedBar n={chosen.length} onClear={clearPicks} onDownload={download} />}
    </div>
  );
}

// 'customers.csv', or 'customers-vastu-masterclass.csv' for one contract
function fileNameOf(contract) {
  const slug = String(contract ?? '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');
  return slug ? `customers-${slug}.csv` : 'customers.csv';
}

// A tick box; some: a dash, for when only some are ticked
function Check({ on, some = false, label, onChange }) {
  const ref = useRef(null);
  useEffect(() => {
    if (ref.current) ref.current.indeterminate = some;
  }, [some]);
  return (
    <label className="cus-check">
      <input ref={ref} type="checkbox" checked={on} onChange={onChange} aria-label={label} />
    </label>
  );
}

// ---------- The bar that comes up once anyone's ticked ----------
function PickedBar({ n, onClear, onDownload }) {
  useEffect(() => {
    const onKey = (e) => e.key === 'Escape' && !e.defaultPrevented && onClear();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClear]);

  return (
    <div className="cus-bar" role="region" aria-label="Selected customers">
      <p className="cus-bar__count" aria-live="polite">
        <strong>{count(n)}</strong> {n === 1 ? 'customer' : 'customers'} selected
      </p>
      <button type="button" className="cus-bar__clear" onClick={onClear}>
        Clear
      </button>
      <button type="button" className="cus-bar__go" onClick={onDownload}>
        <Download size={16} aria-hidden="true" /> Download CSV
      </button>
    </div>
  );
}

// ---------- How many, and where ----------
function Summary({ customers }) {
  const active = customers.filter(isActive).length;
  const removed = customers.length - active;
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
          { id: 'removed', label: 'Removed', n: removed, tint: 'cus-dot--removed' },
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
function CustomerRow({ person: p, on, blocked, onPick, onOpen }) {
  // One line per contract, with when they first joined it, newest first
  const byContract = new Map();
  [...p.joins].reverse().forEach((j) => !byContract.has(j.contractId) && byContract.set(j.contractId, j));
  const contracts = [...byContract.values()].sort((a, b) => b.at - a.at);
  const [latest] = contracts;
  const name = p.name || p.email || p.phone;
  const cardId = useId();

  return (
    <li className={`cus-row ${isActive(p) ? '' : 'cus-row--inactive'} ${on ? 'cus-row--on' : ''}`}>
      <Check on={on} label={`Tick ${name}`} onChange={onPick} />
      <div className="cus-row__who">
        <h3 className="cus-row__name">
          <button type="button" className="cus-row__open" onClick={onOpen}>
            {name}
          </button>
        </h3>
        {(p.country || blocked) && (
          <div className="cus-row__tags">
            {p.country && <CountryPill country={p.country} />}
            {blocked && <BlockedBadge />}
          </div>
        )}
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
        <StatusBadge status={p.status} />
      </p>

      <ChevronRight size={18} className="cus-row__chevron" aria-hidden="true" />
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
  const [pretend, setPretend] = useState(pretendStudents);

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
                10 people who paid or joined through checkout: two on more than one, one with no phone, one refunded, one part refunded, one who paid in two currencies.
              </p>
            </div>
          </div>

          <div className="proto__row">
            <span className="proto__label">Pretend students</span>
            <div className="proto__controls">
              {[null, 160, 199, 200, 250].map((n) => (
                <button
                  key={n ?? 'real'}
                  type="button"
                  className="proto__btn"
                  aria-pressed={pretend === n}
                  onClick={() => {
                    setPretendStudents(n);
                    setPretend(n);
                  }}
                >
                  {n ?? 'Real number'}
                </button>
              ))}
              <p className="proto__note">
                Shows the banner at the top for a coach on Basic. On Pro and Growth it never shows. This list doesn’t change.
              </p>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
