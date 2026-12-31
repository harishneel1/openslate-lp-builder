import { useEffect, useMemo, useState } from 'react';
import { AlertTriangle, Banknote, Download, Landmark, Loader2, Wallet } from 'lucide-react';
import ConfirmDialog from '../components/ConfirmDialog';
import { Pager, PeriodChoice, RangeButton, Segmented, Stat, Tile, useMoney } from './SalesShared';
import { usePayout } from './PayoutSetup';
import { useInvoiceSettings } from './InvoiceSettings';
import { hasAddress } from '../data/invoiceSettings';
import {
  clockTime,
  dayKey,
  describe,
  money,
  payoutAmount,
  payoutTotals,
  payoutsCsv,
  payoutsOf,
  rangeLabel,
  statusOf,
  thisMonth,
} from '../data/earnings';
import './OfferingsHome.css'; // panels and buttons
import './SalesPage.css';

// ------------------------------------------------------------
// Sales → Payouts: what the coach gets from each sale, and whether it has
// reached their bank (data/earnings.js works it out). Razorpay sends it
// there by itself: we never hold it, so there's no balance and nothing to
// withdraw.
//
//   ┌──────────────────────────────────────────────────────────────────┐
//   │ On its way to your bank  Reached your bank this month  Your bank account │
//   │ ₹41,848.20               ₹1,12,640.50                  HDFC Bank ••4521 [Change] │
//   └──────────────────────────────────────────────────────────────────┘
//   ┌ Your payouts ────────────────────────────────────────────────────┐
//   │ [All|On its way|In your bank] [Newest first ▾]   [📅 …▾] [⤓ Download statement] │
//   │ Date         Description                 Amount     Status            │
//   │ 31 Dec 2026  Payment from Sneha Iyer     +₹36,000   In your bank by Mon 4 Jan │
//   │ 11:20 am     Vastu Mastery, 1:1 Coaching                              │
//   │                          ‹ 1 2 3 ›                                   │
//   └──────────────────────────────────────────────────────────────────┘
//
//   - One amount on each line: what the coach gets. Nothing here says what
//     came off, at what rate, or what another plan would save. On purpose.
//     (What the buyer paid is in Transactions.)
//   - Status: "In your bank by Mon 4 Jan" amber, "In your bank" green,
//     Refunded amber, "Waiting for your KYC" amber until it's verified.
//   - Until identity and bank account are both verified (data/payouts.js),
//     the card offers what to do instead of Change, with a line under the
//     numbers: no bank account yet (Get started), no KYC yet (Continue),
//     being verified (View), or needs a fix (Fix it, in amber). Each opens
//     Settings → Payment details (onOpenPayouts), the one place they're
//     set up, and so does Change.
//   - The period button (RangeButton) and Download statement work as on
//     Transactions. The download is a CSV Excel opens; it starts with what
//     the table shows.
//   - 20 lines a page. On a phone each line is a small card.
//
// webinars: every webinar session, for real sign-ups' sales
// onOpenPayouts(): go to Settings → Payment details
// ------------------------------------------------------------

const PAGE_SIZE = 20;

const SHOW = [
  { id: 'all', label: 'All' },
  { id: 'way', label: 'On its way' },
  { id: 'bank', label: 'In your bank' },
];

export default function PayoutsTab({ webinars = [], onOpenPayouts }) {
  const { entries, now } = useMoney(webinars);
  return (
    <>
      <Summary entries={entries} now={now} onOpenPayouts={onOpenPayouts} />
      <Payouts entries={entries} now={now} />
    </>
  );
}

// ---------- The three numbers ----------

// What the card says and offers until money can go to their bank: KYC verified
// (data/payouts.js), which verifies the bank account with it. Every one
// opens Settings → Payment details, on the first step not done yet. A fix
// comes first, then what's missing (in Payment details' order: bank
// account, address, KYC), then what's being checked. When Razorpay has
// stopped the account (rejected, suspended) or asks something we can't
// show (unknownFix), the details and Book a call are on Payment details.
function blockerOf({ kyc, bank }, invoices) {
  if (kyc.status === 'rejected' || kyc.status === 'suspended') {
    return {
      tone: 'amber',
      icon: AlertTriangle,
      title: kyc.status === 'rejected' ? 'Razorpay couldn’t approve your account' : 'Razorpay has paused your account',
      text: 'Payouts are paused. See what to do next in Payment details.',
      action: 'View',
      primary: true,
      urgent: true,
    };
  }
  if (kyc.status === 'needs-fix' && kyc.unknownFix) {
    return {
      tone: 'amber',
      icon: AlertTriangle,
      title: 'Razorpay needs something else from you',
      text: 'See what to do next in Payment details.',
      action: 'View',
      primary: true,
      urgent: true,
    };
  }
  if (kyc.status === 'needs-fix') {
    return {
      tone: 'amber',
      icon: AlertTriangle,
      title: 'Your identity documents need a fix',
      text: kyc.problems[0]?.message ?? '',
      action: 'Fix it',
      primary: true,
      urgent: true,
    };
  }
  if (bank.status === 'needs-fix') {
    return {
      tone: 'amber',
      icon: AlertTriangle,
      title: 'Your bank account needs a fix',
      text: bank.problem?.message ?? '',
      action: 'Fix it',
      primary: true,
      urgent: true,
    };
  }
  if (bank.status === 'none') {
    return {
      tone: 'blue',
      icon: Landmark,
      title: 'Add your bank account and verify your KYC to get paid',
      text: 'Three quick steps, then your money goes straight to your bank.',
      action: 'Get started',
      primary: true,
    };
  }
  if (kyc.status === 'none') {
    return {
      tone: 'blue',
      icon: Landmark,
      title: hasAddress(invoices) ? 'Verify your KYC to get paid' : 'Add your address and verify your KYC to get paid',
      text: 'Your bank account is saved. Your money can go there once this is done.',
      action: 'Continue',
      primary: true,
    };
  }
  if (kyc.status === 'checking' || bank.status === 'checking') {
    return {
      tone: 'blue',
      icon: Loader2,
      spin: true,
      title: 'Verifying your KYC and bank account',
      text: 'This usually takes a few hours. Your money goes to your bank once it’s done.',
      action: 'View',
      primary: false,
    };
  }
  return null;
}

function Summary({ entries, now, onOpenPayouts }) {
  const payout = usePayout();
  const invoices = useInvoiceSettings();
  const { onItsWay, thisMonth: reached } = payoutTotals(entries, now);
  const todo = payout.ready ? null : blockerOf(payout, invoices);
  const bank = payout.bank.bank;

  return (
    <section className="oh__panel wd-bal" aria-label="Your money">
      <div className="wd-bal__grid">
        <Stat kind="webinar" icon={Wallet} label={payout.ready ? 'On its way to your bank' : 'Waiting to go to your bank'}>
          {money(onItsWay)}
        </Stat>
        <Stat kind="sale" icon={Banknote} label="Reached your bank this month">
          {money(reached)}
        </Stat>
        <Stat kind="withdrawal" icon={Landmark} label="Your bank account">
          <span className="wd-stat__bank">{bank ? `${bank.bankName} ••${bank.account.slice(-4)}` : 'Not added yet'}</span>
        </Stat>
        <div className="wd-bal__action">
          <button
            type="button"
            className={`${todo?.primary ? 'oh__add' : 'oh__edit'} wd-bal__btn`}
            aria-label={todo ? undefined : 'Change your bank account'}
            onClick={onOpenPayouts}
          >
            {todo ? todo.action : 'Change'}
          </button>
        </div>
      </div>

      {todo && (
        <div className={`wd-bank wd-bank--${todo.tone}`} role={todo.urgent ? 'alert' : 'status'}>
          <todo.icon size={18} aria-hidden="true" className={todo.spin ? 'wd-bank__spin' : undefined} />
          <div>
            <p className="wd-bank__title">{todo.title}</p>
            <p>{todo.text}</p>
          </div>
        </div>
      )}
    </section>
  );
}

// ---------- The list ----------

// 'YYYY-MM-DD' → '1 Nov 2026'
const dateLabel = (key) => {
  const [y, m, d] = key.split('-').map(Number);
  return new Date(Date.UTC(y, m - 1, d)).toLocaleDateString('en-GB', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    timeZone: 'UTC',
  });
};

function Payouts({ entries, now }) {
  const [show, setShow] = useState('all');
  const [range, setRange] = useState(() => thisMonth(now));
  const [order, setOrder] = useState('newest');
  const [page, setPage] = useState(1);
  const [downloading, setDownloading] = useState(false);

  const rows = useMemo(
    () => payoutsOf(entries, { from: range.from, to: range.to, show, order }),
    [entries, range.from, range.to, show, order],
  );

  const pages = Math.max(1, Math.ceil(rows.length / PAGE_SIZE));
  const at = Math.min(page, pages);
  const shown = rows.slice((at - 1) * PAGE_SIZE, at * PAGE_SIZE);

  // Any change to what's shown starts again from page 1
  useEffect(() => setPage(1), [show, range.from, range.to, order]);

  return (
    <section className="oh__panel" aria-labelledby="wd-st-title">
      <div className="oh__panel-head wd-st__head">
        <h2 className="oh__panel-title" id="wd-st-title">
          Your payouts
        </h2>

        <div className="wd-st__tools">
          <div className="wd-st__group">
            <Segmented options={SHOW} value={show} onChange={setShow} label="Show" />
            <label className="wd-sort">
              <span className="oh__sr-only">Order</span>
              <select value={order} onChange={(e) => setOrder(e.target.value)}>
                <option value="newest">Newest first</option>
                <option value="oldest">Oldest first</option>
              </select>
            </label>
          </div>

          <div className="wd-st__group wd-st__group--end">
            <RangeButton range={range} now={now} onChange={setRange} />
            <button type="button" className="oh__edit wd-st__download" onClick={() => setDownloading(true)}>
              <Download size={15} aria-hidden="true" /> Download statement
            </button>
          </div>
        </div>
      </div>

      {rows.length === 0 ? (
        <div className="oh__panel-body">
          <p className="wd-st__empty">
            {entries.length === 0
              ? 'Nothing here yet. When someone buys from you, what you get shows up here.'
              : show === 'way'
                ? `Nothing from ${rangeLabel(range)} is on its way.`
                : show === 'bank'
                  ? `Nothing from ${rangeLabel(range)} is in your bank yet.`
                  : `No payments in ${rangeLabel(range)}.`}
          </p>
        </div>
      ) : (
        <>
          <div className="wd-table__wrap">
            <table className="wd-table">
              <thead>
                <tr>
                  <th scope="col">Date</th>
                  <th scope="col">Description</th>
                  <th scope="col" className="wd-num">
                    Amount
                  </th>
                  <th scope="col">Status</th>
                </tr>
              </thead>
              <tbody>
                {shown.map((e) => (
                  <Row key={e.id} entry={e} now={now} />
                ))}
              </tbody>
            </table>
          </div>

          <div className="wd-pager">
            <p className="wd-pager__count">
              {pages === 1
                ? `${rows.length} ${rows.length === 1 ? 'payout' : 'payouts'}`
                : `${(at - 1) * PAGE_SIZE + 1}–${Math.min(at * PAGE_SIZE, rows.length)} of ${rows.length} payouts`}
            </p>
            {pages > 1 && <Pager at={at} pages={pages} onPage={setPage} />}
          </div>
        </>
      )}

      {downloading && (
        <DownloadDialog
          entries={entries}
          now={now}
          start={{ range, show }}
          onClose={() => setDownloading(false)}
        />
      )}
    </section>
  );
}

// ---------- Download statement ----------
// Starts with what the table shows; the period and which
// payouts can change. A CSV that Excel opens.
function DownloadDialog({ entries, now, start, onClose }) {
  const [range, setRange] = useState(start.range);
  const [show, setShow] = useState(start.show);
  const rows = useMemo(() => payoutsOf(entries, { ...range, show, order: 'newest' }), [entries, range, show]);

  const download = () => {
    const blob = new Blob([payoutsCsv(rows, now)], { type: 'text/csv;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    const [from, to] = range.from <= range.to ? [range.from, range.to] : [range.to, range.from];
    a.href = url;
    a.download = `payouts-${from}-to-${to}.csv`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    onClose();
  };

  return (
    <ConfirmDialog
      form
      title="Download statement"
      confirmLabel="Download"
      confirmDisabled={rows.length === 0}
      onCancel={onClose}
      onConfirm={download}
    >
      <div className="wd-dl">
        <p className="wd-dl__label" id="wd-dl-period">
          Period
        </p>
        <PeriodChoice range={range} now={now} idPrefix="wd-dl" onPick={(next) => setRange(next)} />

        <p className="wd-dl__label">Include</p>
        <Segmented options={SHOW} value={show} onChange={setShow} label="Include" />

        {rows.length === 0 && (
          <p className="wd-dl__empty" role="status">
            Nothing to download for {rangeLabel(range)}.
          </p>
        )}
      </div>
    </ConfirmDialog>
  );
}

function Row({ entry: e, now }) {
  const { title, detail } = describe(e);
  const status = statusOf(e, now);
  const [y, m, d] = dayKey(e.at).split('-');
  return (
    <tr className="wd-row">
      <td className="wd-row__date" data-label="Date">
        <span>{dateLabel(`${y}-${m}-${d}`)}</span>
        <span className="wd-row__time">{clockTime(e.at)}</span>
      </td>
      <td className="wd-row__desc" data-label="Description">
        <div className="sx-with-tile">
          <Tile kind={e.kind} />
          <div className="sx-with-tile__text">
            <span className="wd-row__title">{title}</span>
            <span className="wd-row__detail">{detail}</span>
          </div>
        </div>
      </td>
      <td className="wd-num wd-row__credit" data-label="Amount">
        {money(payoutAmount(e), { sign: true })}
      </td>
      <td className="wd-row__status" data-label="Status">
        <span className={`sx-pill sx-pill--${status.tone}`}>{status.text}</span>
      </td>
    </tr>
  );
}
