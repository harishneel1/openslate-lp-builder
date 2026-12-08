import { useEffect, useMemo, useRef, useState } from 'react';
import { Check, Copy, Link2, MoreHorizontal, Pencil, Plus, Power, Search, TicketPercent, Trash2, X } from 'lucide-react';
import {
  STATUS_LABELS,
  contractsLabel,
  discountLabel,
  deleteCoupon,
  loadCoupons,
  onCouponsChange,
  paidContracts,
  setCouponOff,
  statusOf,
  whenOf,
  withCoupon,
} from '../data/coupons';
import { getService } from '../data/mockServices';
import { livePageOf } from '../data/contractCheckout';
import { copyText } from '../utils/copyText';
import ConfirmDialog from '../components/ConfirmDialog';
import CouponDrawer from './CouponDrawer';
import './ContractsPage.css'; // the same frame, buttons, filters, rows and ⋯ menu as Contracts
import './CouponsPage.css';

// ------------------------------------------------------------
// Coupons: codes people type at checkout for a percentage or fixed amount off a paid
// contract (data/coupons.js). Laid out like Contracts.
//
//   Coupons                                         [+ New coupon]
//   Codes people type at checkout to get money off.
//   ┌──────────────────────────────────────────────────────────────┐
//   │ [Search by code              ]        All 3  Live 2  Not live 1 │
//   │ Code          Discount  Works on           When          Used   │
//   │ FRIEND20 ⧉    20% off   All paid contracts ● Live         6  [Edit] [⋯]
//   │                                            Ends in 5 days         │
//   │ DIWALI30 ⧉    30% off   All paid contracts ● Ended 28 Oct 21 [Edit] [⋯]
//   └──────────────────────────────────────────────────────────────┘
//
// Status comes from the dates (Live, Scheduled, Ended), or Off when it was
// turned off by hand. When says it relative to now ("Ends in 3 days"); the
// exact dates show on hover. Live coupons first, then scheduled, then the rest;
// newest first within each.
//
// One visible action per row (Edit); the rest live in ⋯:
//   Copy code
//   Copy checkout link   only for a coupon on one contract: that contract's
//                        link with ?coupon=CODE, which applies it as it opens
//   Turn off / Turn on
//   Delete               only while nobody has used it (after that, Turn off)
// ------------------------------------------------------------

const FILTERS = [
  { id: 'all', label: 'All', test: () => true },
  { id: 'live', label: 'Live', test: (s) => s === 'live' },
  { id: 'not-live', label: 'Not live', test: (s) => s !== 'live' },
];

const ORDER = { live: 0, scheduled: 1, ended: 2, off: 3 };

function useCoupons() {
  const [list, setList] = useState(loadCoupons);
  useEffect(() => onCouponsChange(() => setList(loadCoupons())), []);
  return list;
}

// Re-renders every minute, so "Ends in 5 minutes" and the statuses move on
function useNow() {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), 60_000);
    return () => clearInterval(id);
  }, []);
  return now;
}

export default function CouponsPage({ tabs = null }) {
  const coupons = useCoupons();
  const tick = useNow();
  // Read again whenever the coupons change too, so one made just now shows as Live
  const now = useMemo(() => Date.now(), [tick, coupons]); // eslint-disable-line react-hooks/exhaustive-deps
  const contracts = useMemo(() => paidContracts(), [coupons]); // eslint-disable-line react-hooks/exhaustive-deps
  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState('all');
  const [menuFor, setMenuFor] = useState(null);
  const [editing, setEditing] = useState(null); // { coupon } or { coupon: null } for a new one
  const [deleting, setDeleting] = useState(null);
  const [notice, setNotice] = useState(null);

  useEffect(() => {
    document.title = 'Coupons';
  }, []);

  const noticeTimer = useRef(null);
  const tell = (text, tone = 'ok') => {
    clearTimeout(noticeTimer.current);
    setNotice({ text, tone });
    noticeTimer.current = setTimeout(() => setNotice(null), 3200);
  };
  useEffect(() => () => clearTimeout(noticeTimer.current), []);

  const rows = useMemo(
    () =>
      coupons
        .map((c) => ({ ...c, status: statusOf(c, now) }))
        .sort((a, b) => ORDER[a.status] - ORDER[b.status] || String(b.createdAt).localeCompare(String(a.createdAt))),
    [coupons, now],
  );

  const counts = useMemo(
    () => Object.fromEntries(FILTERS.map((f) => [f.id, rows.filter((r) => f.test(r.status)).length])),
    [rows],
  );

  const shown = useMemo(() => {
    const words = query.trim().toUpperCase();
    const test = FILTERS.find((f) => f.id === filter)?.test ?? (() => true);
    return rows.filter((r) => test(r.status) && (!words || r.code.includes(words)));
  }, [rows, query, filter]);

  // ---------- Actions ----------
  const copyCode = async (c) => {
    setMenuFor(null);
    const ok = await copyText(c.code);
    tell(ok ? `${c.code} copied` : 'We couldn’t copy it. Select the code and copy it instead.', ok ? 'ok' : 'error');
  };

  // Only for a coupon on exactly one contract
  const linkOf = (c) => {
    if (c.contracts === 'all' || c.contracts.length !== 1) return null;
    const contract = getService(c.contracts[0]);
    return contract ? withCoupon(livePageOf(contract).share, c.code) : null;
  };
  const copyLink = async (c) => {
    setMenuFor(null);
    const ok = await copyText(linkOf(c));
    tell(ok ? 'Link copied' : 'We couldn’t copy the link just now.', ok ? 'ok' : 'error');
  };

  const toggleOff = (c) => {
    setMenuFor(null);
    const off = c.status !== 'off';
    if (!setCouponOff(c.id, off)) return tell('We couldn’t change it just now. Try again.', 'error');
    tell(off ? `${c.code} turned off` : `${c.code} turned back on`);
  };

  const confirmDelete = () => {
    const c = deleting;
    setDeleting(null);
    if (!deleteCoupon(c.id)) return tell('We couldn’t delete it. Coupons that have been used can only be turned off.', 'error');
    tell(`${c.code} deleted`);
  };

  return (
    <div className="ct cpn">
      <header className="ct__head">
        <div className="ct__head-text">
          <h1 className="ct__title">{tabs ? 'Contracts' : 'Coupons'}</h1>
          <p className="ct__sub">Codes people type at checkout to get money off any of your paid contracts.</p>
        </div>
        {coupons.length > 0 && <NewButton onClick={() => setEditing({ coupon: null })} />}
      </header>

      {tabs}

      {coupons.length === 0 ? (
        <section className="ct__panel ct__empty">
          <span className="ct__empty-icon" aria-hidden="true">
            <TicketPercent size={26} />
          </span>
          <h2 className="ct__empty-title">No coupons yet</h2>
          <p className="ct__empty-text">Make a code people can type at checkout to get money off.</p>
          <NewButton onClick={() => setEditing({ coupon: null })} />
        </section>
      ) : (
        <section className="ct__panel" aria-labelledby="cpn-list-title">
          <h2 className="sr-only" id="cpn-list-title">
            Your coupons
          </h2>

          <div className="ct__tools">
            <label className="ct__search">
              <Search size={18} aria-hidden="true" />
              <span className="sr-only">Search coupons</span>
              <input type="search" value={query} placeholder="Search by code" onChange={(e) => setQuery(e.target.value)} />
            </label>
            <div className="ct__filters" role="group" aria-label="Show">
              {FILTERS.map((f) => (
                <button
                  key={f.id}
                  type="button"
                  className={`ct__filter ${filter === f.id ? 'ct__filter--on' : ''}`}
                  aria-pressed={filter === f.id}
                  onClick={() => setFilter(f.id)}
                >
                  {f.label}
                  <span className="ct__filter-count">{counts[f.id]}</span>
                </button>
              ))}
            </div>
          </div>

          {shown.length === 0 ? (
            <div className="ct__none">
              <p>{query.trim() ? `No coupons match “${query.trim()}”.` : filter === 'live' ? 'No coupons are live right now.' : 'Every coupon is live.'}</p>
              <button
                type="button"
                className="ct-btn ct-btn--quiet"
                onClick={() => {
                  setQuery('');
                  setFilter('all');
                }}
              >
                Show all coupons
              </button>
            </div>
          ) : (
            <>
              <div className="ct__cols cpn__cols" aria-hidden="true">
                <span>Code</span>
                <span>Discount</span>
                <span>Works on</span>
                <span>When</span>
                <span>Used</span>
                <span />
              </div>
              <ul className="ct__list">
                {shown.map((c) => (
                  <CouponRow
                    key={c.id}
                    coupon={c}
                    now={now}
                    worksOn={contractsLabel(c, contracts)}
                    hasLink={Boolean(linkOf(c))}
                    menuOpen={menuFor === c.id}
                    onMenu={(open) => setMenuFor(open ? c.id : null)}
                    onEdit={() => {
                      setMenuFor(null);
                      setEditing({ coupon: c });
                    }}
                    onCopyCode={() => copyCode(c)}
                    onCopyLink={() => copyLink(c)}
                    onToggleOff={() => toggleOff(c)}
                    onDelete={() => {
                      setMenuFor(null);
                      setDeleting(c);
                    }}
                  />
                ))}
              </ul>
            </>
          )}
        </section>
      )}

      {editing && (
        <CouponDrawer
          key={editing.coupon?.id ?? 'new'}
          coupon={editing.coupon}
          onClose={() => setEditing(null)}
          onSaved={(saved, isNew) => {
            setEditing(null);
            setFilter('all');
            tell(isNew ? `${saved.code} created` : `${saved.code} saved`);
          }}
        />
      )}

      {deleting && (
        <ConfirmDialog
          title={`Delete ${deleting.code}?`}
          confirmLabel="Delete coupon"
          danger
          onCancel={() => setDeleting(null)}
          onConfirm={confirmDelete}
        >
          <p>People with this code won’t be able to use it.</p>
        </ConfirmDialog>
      )}

      <div className="ct__notice-wrap" aria-live="polite">
        {notice && (
          <p className={`ct__notice ${notice.tone === 'error' ? 'ct__notice--error' : ''}`}>
            {notice.tone === 'error' ? <X size={16} aria-hidden="true" /> : <Check size={16} strokeWidth={3} aria-hidden="true" />}
            {notice.text}
          </p>
        )}
      </div>
    </div>
  );
}

function NewButton({ onClick }) {
  return (
    <button type="button" className="ct-btn ct-btn--primary" onClick={onClick}>
      <Plus size={18} aria-hidden="true" />
      New coupon
    </button>
  );
}

function CouponRow({ coupon: c, now, worksOn, hasLink, menuOpen, onMenu, onEdit, onCopyCode, onCopyLink, onToggleOff, onDelete }) {
  const when = whenOf(c, now);
  const dim = c.status === 'ended' || c.status === 'off';
  return (
    <li className={`ct-row cpn-row ${menuOpen ? 'ct-row--menu' : ''} ${dim ? 'cpn-row--dim' : ''}`}>
      <div className="cpn-row__code">
        <button type="button" className="ct-row__title cpn-row__code-text" onClick={onEdit}>
          {c.code}
        </button>
        <button type="button" className="cpn-row__copy" onClick={onCopyCode} aria-label={`Copy ${c.code}`} data-tip="Copy code">
          <Copy size={15} aria-hidden="true" />
        </button>
      </div>

      <div className="cpn-row__percent">
        <span className="sr-only">Discount: </span>
        {discountLabel(c)}
      </div>

      <div className="cpn-row__works" title={worksOn}>
        <span className="sr-only">Works on: </span>
        {worksOn}
      </div>

      <div className="cpn-row__when" title={when.sub}>
        <span className={`cpn-status cpn-status--${c.status}`}>{STATUS_LABELS[c.status]}</span>
        <span className="cpn-row__when-main">{when.main}</span>
      </div>

      <div className="cpn-row__used">
        <span className="cpn-row__used-short">
          <span className="sr-only">Used: </span>
          {c.uses.toLocaleString('en-IN')}
        </span>
        <span className="cpn-row__used-long">{c.uses > 0 ? `Used ${c.uses.toLocaleString('en-IN')} ${c.uses === 1 ? 'time' : 'times'}` : 'Not used yet'}</span>
      </div>

      <div className="ct-row__actions cpn-row__actions">
        <button type="button" className="ct-btn ct-btn--quiet ct-btn--small" onClick={onEdit}>
          <Pencil size={15} aria-hidden="true" />
          Edit
          <span className="sr-only"> {c.code}</span>
        </button>
        <RowMenu
          title={c.code}
          open={menuOpen}
          onOpenChange={onMenu}
          items={[
            { label: 'Copy code', icon: Copy, onClick: onCopyCode },
            hasLink && { label: 'Copy checkout link', icon: Link2, onClick: onCopyLink },
            { label: c.status === 'off' ? 'Turn on' : 'Turn off', icon: Power, onClick: onToggleOff },
            c.uses === 0 && { divider: true },
            c.uses === 0 && { label: 'Delete', icon: Trash2, onClick: onDelete, danger: true },
          ].filter(Boolean)}
        />
      </div>
    </li>
  );
}

// ⋯, as on Contracts: closes on a click outside or Escape; arrows move between items
function RowMenu({ title, open, onOpenChange, items }) {
  const wrap = useRef(null);
  const button = useRef(null);
  const menuId = useRef(`cpn-menu-${Math.random().toString(36).slice(2)}`).current;

  useEffect(() => {
    if (!open) return undefined;
    const onDown = (e) => {
      if (!wrap.current?.contains(e.target)) onOpenChange(false);
    };
    const onKey = (e) => {
      if (e.key === 'Escape') {
        onOpenChange(false);
        button.current?.focus();
      }
    };
    document.addEventListener('mousedown', onDown);
    document.addEventListener('keydown', onKey);
    wrap.current?.querySelector('[role="menuitem"]')?.focus();
    return () => {
      document.removeEventListener('mousedown', onDown);
      document.removeEventListener('keydown', onKey);
    };
  }, [open]); // eslint-disable-line react-hooks/exhaustive-deps

  const onMenuKey = (e) => {
    if (e.key !== 'ArrowDown' && e.key !== 'ArrowUp') return;
    e.preventDefault();
    const list = [...wrap.current.querySelectorAll('[role="menuitem"]')];
    const at = list.indexOf(document.activeElement);
    list[(at + (e.key === 'ArrowDown' ? 1 : -1) + list.length) % list.length]?.focus();
  };

  return (
    <div className="ct-menu" ref={wrap}>
      <button
        ref={button}
        type="button"
        className="ct-menu__button"
        aria-haspopup="menu"
        aria-expanded={open}
        aria-controls={open ? menuId : undefined}
        onClick={() => onOpenChange(!open)}
      >
        <MoreHorizontal size={18} aria-hidden="true" />
        <span className="sr-only">More for {title}</span>
      </button>
      {open && (
        <div className="ct-menu__list" id={menuId} role="menu" aria-label={`More for ${title}`} onKeyDown={onMenuKey}>
          {items.map((item, i) =>
            item.divider ? (
              <div key={`d${i}`} className="ct-menu__divider" role="separator" />
            ) : (
              <button
                key={item.label}
                type="button"
                role="menuitem"
                className={`ct-menu__item ${item.danger ? 'ct-menu__item--danger' : ''}`}
                onClick={item.onClick}
              >
                <item.icon size={16} aria-hidden="true" />
                {item.label}
              </button>
            ),
          )}
        </div>
      )}
    </div>
  );
}
