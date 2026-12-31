import { useEffect, useRef, useState } from 'react';
import { Check, ChevronRight, Landmark, UserRound, X } from 'lucide-react';
import { useCoachAccount } from '../data/coachAccount';
import { rupees } from '../data/plan';
import './RazorpayMock.css';

// ------------------------------------------------------------
// A stand-in for Razorpay's payment pop-up, over the page that asks for
// the payment (PlansPage.jsx). In the real product this file goes:
// Razorpay's own script opens the pop-up and tells our server when it's paid.
//
//   ┌ blue ─────────────┬─────────────────────────────────┐
//   │ (o) OpenSlate     │        Payment Options        ✕ │
//   │ Price Summary     │ UPI      │  UPI QR              │
//   │ ₹5,900            │ Cards    │  [▦]                 │
//   │ what's charged    │ EMandate │  [Pay ₹5,900]        │
//   │ Using as +91 …    │          │                      │
//   └───────────────────┴─────────────────────────────────┘
//
// Pay → processing → a tick, then it closes itself (onPaid), or the
// failed screen with Try again. ✕ and Escape close it, except while a
// payment is processing.
//
// Nothing here can take a payment, on purpose: there's no field to type
// in, the card and the bank account are samples, and the QR code is only
// a pattern. A line on it says so. Keep it that way.
//
// amount: what's charged now, in whole rupees, GST included
// about: the sentence under it (what's charged, and when)
// fails: the next payment fails (the pricing page's prototype controls)
// onPaid(): paid, and the tick has been shown. onClose(): closed without paying
// ------------------------------------------------------------

const PROCESSING_MS = 2000;
const DONE_MS = 1500;

const WAYS = [
  { id: 'upi', label: 'UPI', hint: 'Any UPI app' },
  { id: 'cards', label: 'Cards', hint: 'Credit or debit' },
  { id: 'emandate', label: 'EMandate', hint: 'Bank account' },
];

export default function RazorpayMock({ amount, about, fails = false, onPaid, onClose }) {
  const ref = useRef(null);
  const account = useCoachAccount();
  const [way, setWay] = useState('upi');
  const [step, setStep] = useState('choose'); // 'choose' | 'processing' | 'done' | 'failed'

  useEffect(() => {
    const dialog = ref.current;
    if (dialog && !dialog.open) dialog.showModal();
    return () => dialog?.open && dialog.close();
  }, []);

  useEffect(() => {
    if (step !== 'processing') return undefined;
    const t = setTimeout(() => setStep(fails ? 'failed' : 'done'), PROCESSING_MS);
    return () => clearTimeout(t);
  }, [step, fails]);

  // The latest onPaid, so a new one from the page doesn't restart the wait
  const paid = useRef(onPaid);
  useEffect(() => {
    paid.current = onPaid;
  });
  useEffect(() => {
    if (step !== 'done') return undefined;
    const t = setTimeout(() => paid.current(), DONE_MS);
    return () => clearTimeout(t);
  }, [step]);

  // Once it's paid, closing early still counts as paid
  const leave = () => {
    if (step === 'done') onPaid();
    else if (step !== 'processing') onClose();
  };

  return (
    <dialog
      ref={ref}
      className="rzp"
      aria-labelledby="rzp-title"
      onCancel={(e) => {
        e.preventDefault();
        leave();
      }}
    >
      <div className="rzp__side">
        <p className="rzp__who">
          <span className="rzp__logo">
            <svg width="30" height="30" viewBox="0 0 34 34" aria-hidden="true">
              <circle cx="15" cy="18" r="7" fill="none" stroke="#141414" strokeWidth="3.2" />
              <circle cx="24.5" cy="9.5" r="3.6" fill="#c2560c" />
            </svg>
          </span>
          OpenSlate
        </p>
        <div className="rzp__summary">
          <div className="rzp__price">
            <p>Price Summary</p>
            <p className="rzp__amount">{rupees(amount)}</p>
          </div>
          <p className="rzp__about">{about}</p>
        </div>
        <p className="rzp__using">
          <UserRound size={18} aria-hidden="true" />
          Using as {account.phone}
          <ChevronRight size={16} aria-hidden="true" />
        </p>
        <p className="rzp__secured">
          Secured by <strong>Razorpay</strong>
        </p>
      </div>

      <div className="rzp__main">
        <div className="rzp__head">
          <h2 id="rzp-title">Payment Options</h2>
          {step !== 'processing' && (
            <button type="button" className="rzp__close" aria-label="Close" onClick={leave}>
              <X size={20} aria-hidden="true" />
            </button>
          )}
        </div>

        {step === 'choose' ? (
          <div className="rzp__body">
            <div className="rzp__ways" role="group" aria-label="Ways to pay">
              {WAYS.map(({ id, label, hint }) => (
                <button
                  key={id}
                  type="button"
                  className={`rzp__way${way === id ? ' rzp__way--on' : ''}`}
                  aria-pressed={way === id}
                  onClick={() => setWay(id)}
                >
                  {label} <span>{hint}</span>
                </button>
              ))}
            </div>
            <div className="rzp__pane">
              {way === 'upi' ? <UpiPane /> : way === 'cards' ? <CardPane name={account.name} /> : <BankPane name={account.name} />}
              <button type="button" className="rzp__pay" onClick={() => setStep('processing')}>
                Pay {rupees(amount)}
              </button>
            </div>
          </div>
        ) : (
          <div className="rzp__result" role="status">
            {step === 'processing' ? (
              <>
                <span className="rzp__spinner" aria-hidden="true" />
                <p className="rzp__result-title">Processing your payment</p>
                <p>This takes a few seconds. Please don’t close this page.</p>
              </>
            ) : step === 'done' ? (
              <>
                <span className="rzp__mark rzp__mark--done">
                  <Check size={36} strokeWidth={3} aria-hidden="true" />
                </span>
                <p className="rzp__result-title">Payment successful</p>
                <p>{rupees(amount)} paid to OpenSlate</p>
              </>
            ) : (
              <>
                <span className="rzp__mark rzp__mark--failed">
                  <X size={36} strokeWidth={3} aria-hidden="true" />
                </span>
                <p className="rzp__result-title">Payment failed</p>
                <p>Your bank didn’t approve it, and your plan hasn’t changed.</p>
                <button type="button" className="rzp__pay rzp__again" onClick={() => setStep('choose')}>
                  Try again
                </button>
              </>
            )}
          </div>
        )}
        <p className="rzp__proto">Prototype, no money is taken</p>
      </div>
    </dialog>
  );
}

// ---------- UPI ----------
// The code's blurred until Show QR, as Razorpay's is
function UpiPane() {
  const [shown, setShown] = useState(false);
  return (
    <>
      <h3 className="rzp__pane-title">UPI QR</h3>
      <div className="rzp__box rzp__qr-box">
        <div className="rzp__qr">
          <FakeQr blurred={!shown} />
          {!shown && (
            <button type="button" className="rzp__show" onClick={() => setShown(true)}>
              Show QR
            </button>
          )}
        </div>
        <p>
          Scan the QR using any UPI app
          <span>Google Pay, PhonePe, Paytm and others</span>
        </p>
      </div>
    </>
  );
}

// Looks like a QR code and isn't one: the three corners, then a made-up
// pattern (the same each time), so nothing can scan it
const QR_SIZE = 25;
const inCorner = (x, y) => (x < 8 && y < 8) || (x >= QR_SIZE - 8 && y < 8) || (x < 8 && y >= QR_SIZE - 8);
const QR_DOTS = Array.from({ length: QR_SIZE * QR_SIZE }, (_, i) => [i % QR_SIZE, Math.floor(i / QR_SIZE)]).filter(
  ([x, y]) => !inCorner(x, y) && (x * 7 + y * 13 + x * y * 3 + ((x ^ y) % 5)) % 9 < 4,
);
function FakeQr({ blurred }) {
  return (
    <svg
      className={blurred ? 'rzp__code rzp__code--blur' : 'rzp__code'}
      viewBox={`-1 -1 ${QR_SIZE + 2} ${QR_SIZE + 2}`}
      shapeRendering="crispEdges"
      role="img"
      aria-label="Sample QR code"
    >
      {QR_DOTS.map(([x, y]) => (
        <rect key={`${x}-${y}`} x={x} y={y} width="1" height="1" />
      ))}
      {[
        [0, 0],
        [QR_SIZE - 7, 0],
        [0, QR_SIZE - 7],
      ].map(([x, y]) => (
        <g key={`${x}-${y}`}>
          <path d={`M${x} ${y}h7v7h-7z M${x + 1} ${y + 1}v5h5v-5z`} fillRule="evenodd" />
          <rect x={x + 2} y={y + 2} width="3" height="3" />
        </g>
      ))}
    </svg>
  );
}

// ---------- Cards and EMandate: a sample of each, nothing to type ----------
function CardPane({ name }) {
  return (
    <>
      <h3 className="rzp__pane-title">Sample card</h3>
      <dl className="rzp__box rzp__facts">
        <div>
          <dt>Card number</dt>
          <dd>4111 1111 1111 1111</dd>
        </div>
        <div>
          <dt>Name on card</dt>
          <dd>{name}</dd>
        </div>
        <div>
          <dt>Expiry</dt>
          <dd>12 / 30</dd>
        </div>
        <div>
          <dt>CVV</dt>
          <dd>•••</dd>
        </div>
      </dl>
    </>
  );
}

function BankPane({ name }) {
  return (
    <>
      <h3 className="rzp__pane-title">Sample bank account</h3>
      <div className="rzp__box rzp__bank">
        <Landmark size={22} aria-hidden="true" />
        <p>
          Sample Bank, account ending 4321
          <span>{name}</span>
        </p>
      </div>
    </>
  );
}
