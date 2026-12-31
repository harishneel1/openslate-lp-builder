import { useEffect, useState } from 'react';
import { CircleAlert } from 'lucide-react';
import ConfirmDialog from './ConfirmDialog';
import RazorpayMock from './RazorpayMock';
import { forgetDuePopup, markDuePopupSeen, seenDuePopup } from '../data/paymentDue';
import { payMissed } from '../data/plan';
import './PaymentDue.css';

// ------------------------------------------------------------
// The coach's monthly payment didn't go through (data/plan.js): a pop-up
// each time they log in, and a strip under the top bar that can't be
// closed. Everything else on their dashboard works as usual.
//
//   7 days to pay ('due')
//     [!] Payment due. Make the payment by 7 Jan to keep your academy
//         open for students.                           [Make payment]
//   After that ('closed'): students only see AcademyClosedPage
//     [!] Your academy is closed to students. Make the payment to
//         open it again.                               [Make payment]
//
// Both buttons open the payment (RazorpayMock.jsx) right here, over the
// page they're on. Paid: the pop-up and
// strip go, and students are back in straight away. The amount only shows
// there, on purpose: the pop-up and strip never mention it.
// Only for the coach: AppLayout leaves it out for their team.
//
// due: paymentDue's (data/paymentDue.js)
// ------------------------------------------------------------
export default function PaymentDue({ due }) {
  const { state, amount, planName, day } = due;
  const closed = state === 'closed';
  const [seen, setSeen] = useState(() => seenDuePopup(state));
  const [paying, setPaying] = useState(false);

  const later = () => {
    markDuePopupSeen(state);
    setSeen(true);
  };
  const pay = () => {
    later();
    setPaying(true);
  };

  return (
    <>
      <div className="paydue" role="region" aria-label="Payment due">
        <CircleAlert size={20} className="paydue__icon" aria-hidden="true" />
        <p className="paydue__text">
          {closed ? (
            <>
              <strong>Your academy is closed to students.</strong> Make the payment to open it again.
            </>
          ) : (
            <>
              <strong>Payment due.</strong> Make the payment by {day} to keep your academy open for students.
            </>
          )}
        </p>
        <button type="button" className="paydue__btn" onClick={pay}>
          Make payment
        </button>
      </div>

      {!seen && !paying && (
        <ConfirmDialog
          title={closed ? 'Your students can’t open your academy' : `Your ${planName} payment is due`}
          confirmLabel="Make payment"
          cancelLabel="Later"
          stayOpen
          onCancel={later}
          onConfirm={pay}
        >
          {closed
            ? `Your ${planName} payment is overdue. Make the payment and it opens straight away.`
            : `We couldn’t take your payment. Pay by ${day} so your students don’t lose access.`}
        </ConfirmDialog>
      )}

      {paying && (
        <RazorpayMock
          amount={amount}
          about={`This is your ${planName} plan’s missed monthly payment.`}
          onPaid={() => {
            forgetDuePopup();
            payMissed();
          }}
          onClose={() => setPaying(false)}
        />
      )}
    </>
  );
}

// Checks the time once a minute, so the last day passing shows without a reload
export function useMinute() {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), 60_000);
    return () => clearInterval(id);
  }, []);
  return now;
}
