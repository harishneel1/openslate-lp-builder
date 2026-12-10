import { useEffect, useRef, useState } from 'react';
import { CURRENCIES, amountInput, money, parseAmount, refundCost, refundProblem, refundableOf } from '../data/earnings';
import { Segmented } from './SalesShared';
import './SalesPage.css'; // the switch, the ₹ box and the notes, as in Sales

// ------------------------------------------------------------
// How much to refund: the one refund amount picker, used everywhere a
// coach refunds one payment.
//
//   [ Full refund | Part of it ]
//   Amount
//   ₹ [ 200 ]                            (Part of it only)
//   You can refund up to ₹499.           (when the amount is wrong)
//   ₹200 comes out of your balance.
//   ┌ Priya loses access to the course straight away… ┐  (a course's payment)
//   They usually get it back in 5 to 7 working days.
//
// Used by:
//   - Sales › Transactions › Issue refund, and a course's Students tab
//     Refund (RefundDialog in TransactionsTab.jsx)
//   - Remove access on a customer's page (CustomerPage.jsx)
//   - Remove on a webinar's people list (WebinarDetails.jsx)
//
// const refund = useRefundAmount(order, balance)
//   refund.minor: the amount, in the payment's currency's minor units
//   refund.problem: what's wrong with it, or null when it's fine
//   refund.check(): shows the problem (after a confirm click); true if fine
// <RefundAmount refund={refund} onEnter={confirm} hideAccess />
//   onEnter: Enter in the amount box; hideAccess: leave out the course
//   note (Remove access already takes the course away)
// order: from ordersOf (earnings.js); balance: the coach's whole balance
// ------------------------------------------------------------

// order can be null (nothing to refund): then minor is 0 and problem null,
// so a pop-up can call this before it knows there's a refund on offer
export function useRefundAmount(order, balance) {
  const left = order ? refundableOf(order) : 0;
  const [mode, setMode] = useState('full');
  const [text, setText] = useState(() => amountInput(left));
  const [touched, setTouched] = useState(false);
  const minor = mode === 'full' ? left : parseAmount(text);
  const problem = order ? refundProblem(order, minor, balance) : null;
  const check = () => {
    setTouched(true);
    return !problem;
  };
  return { order, left, mode, setMode, text, setText, touched, setTouched, minor, problem, check };
}

export default function RefundAmount({ refund, onEnter, hideAccess = false }) {
  const { order, mode, setMode, text, setText, touched, setTouched, minor, problem } = refund;
  const input = useRef(null);
  const course = order.offeringKind === 'course';
  const symbol = CURRENCIES[order.currency]?.symbol ?? '₹';

  // Part of it: straight into the amount box
  useEffect(() => {
    if (mode !== 'part') return undefined;
    const id = requestAnimationFrame(() => {
      input.current?.focus();
      input.current?.select();
    });
    return () => cancelAnimationFrame(id);
  }, [mode]);

  return (
    <div className="wd-dlg">
      <Segmented
        options={[
          { id: 'full', label: order.refundedMinor > 0 ? 'The rest' : 'Full refund' },
          { id: 'part', label: 'Part of it' },
        ]}
        value={mode}
        onChange={setMode}
        label="How much"
      />

      {mode === 'part' && (
        <>
          <label className="wd-dlg__label tx-refund__label" htmlFor="tx-refund-amount">
            Amount
          </label>
          <div className={`wd-dlg__box ${touched && problem ? 'wd-dlg__box--error' : ''}`}>
            <span aria-hidden="true">{symbol}</span>
            <input
              ref={input}
              id="tx-refund-amount"
              inputMode="decimal"
              autoComplete="off"
              value={text}
              aria-invalid={(touched && Boolean(problem)) || undefined}
              aria-describedby="tx-refund-error"
              onChange={(e) => {
                setText(e.target.value);
                setTouched(true);
              }}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault();
                  onEnter?.();
                }
              }}
            />
          </div>
        </>
      )}

      <p className="wd-dlg__error" id="tx-refund-error" role="alert">
        {(touched || mode === 'full') && problem}
      </p>

      {!problem && <p className="tx-refund__cost">{money(refundCost(order, minor))} comes out of your balance.</p>}
      {course && !hideAccess && (
        <p className="tx-refund__access">
          {order.name ? order.name.split(/\s+/)[0] : 'They'} lose{order.name ? 's' : ''} access to the course straight away,
          for a full or a part refund. This can’t be undone.
        </p>
      )}
      <p className="wd-dlg__note">They usually get it back in 5 to 7 working days.</p>
    </div>
  );
}
