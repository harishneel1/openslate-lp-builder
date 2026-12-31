import { ArrowRight, Link2, Lock } from 'lucide-react';
import './LinkCompare.css';

// ------------------------------------------------------------
// What a student types to reach the academy, today and with white label:
// the reason most coaches would want it. On a dark box, on Settings →
// White label (WhiteLabelGate.jsx) and the pricing page (PlansPage.jsx).
//
//   Your students’ link today               With white label
//   [∞ app.openslate.ai/login?space=ac_…] → [🔒 academy.yourbrand.com]
//
// Both are examples: the account ID is made up.
// ------------------------------------------------------------
export default function LinkCompare() {
  return (
    <div className="lcmp">
      <div className="lcmp__side">
        <p className="lcmp__label">Your students’ link today</p>
        <p className="lcmp__bar">
          <Link2 size={15} aria-hidden="true" />
          <span>
            app.openslate.ai/login
            <wbr />
            ?space=ac_7f3kq82m
          </span>
        </p>
      </div>
      <ArrowRight size={18} className="lcmp__arrow" aria-hidden="true" />
      <div className="lcmp__side">
        <p className="lcmp__label">With white label</p>
        <p className="lcmp__bar lcmp__bar--own">
          <Lock size={14} aria-hidden="true" />
          <span>
            academy.
            <wbr />
            yourbrand.com
          </span>
        </p>
      </div>
    </div>
  );
}
