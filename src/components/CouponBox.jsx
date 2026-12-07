import { useEffect, useState } from 'react';
import { ChevronDown } from 'lucide-react';
import { checkCoupon, cleanCode, couponFromAddress } from '../data/coupons';
import { couponOffLabel } from '../data/contractPricing';

// ------------------------------------------------------------
// "Have a coupon?" at every checkout that sells a paid contract: a
// contract's own (and a course's), a 1:1 call's, a paid webinar's sign-up
// page. Closed until they need it.
//
//   Have a coupon?                                ⌄
//   [ SAVE30            ] [Apply]
//   SAVE20 ended on 2 Dec.                         (exactly what's wrong)
//
//   SAVE30 applied, 30% off                  Remove   (or ₹500 off, $6 off)
//
// The codes are the coach's, from the Coupons tab (data/coupons.js).
// A link with ?coupon=SAVE30 applies it as the page opens; when that
// code doesn't work here, the box opens with it and says why.
//
// contractId: the contract being bought (null for a 1:1 call with no
//   contract of its own: then only coupons for all contracts work)
// currency: what they're paying in, so a fixed coupon reads "$6 off" abroad
// coupon: { code, percent } or { code, amountInr } once applied, or null
// onChange(coupon | null)
// ------------------------------------------------------------
export default function CouponBox({ contractId, currency = 'INR', coupon, onChange }) {
  const [open, setOpen] = useState(false);
  const [typed, setTyped] = useState('');
  const [error, setError] = useState(null);

  // From the link, once
  useEffect(() => {
    const code = couponFromAddress();
    if (!code) return;
    const found = checkCoupon(code, contractId);
    if (found.coupon) onChange(found.coupon);
    else {
      setTyped(code);
      setError(found.error);
      setOpen(true);
    }
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const apply = () => {
    const found = checkCoupon(typed, contractId);
    if (found.error) return setError(found.error);
    setError(null);
    onChange(found.coupon);
  };

  if (coupon) {
    return (
      <div className="co__box co__box--tight">
        <div className="co__coupon-applied">
          <span>
            <strong>{coupon.code}</strong> applied, {couponOffLabel(coupon, currency)}
          </span>
          <button
            type="button"
            className="co__link"
            onClick={() => {
              onChange(null);
              setTyped('');
            }}
          >
            Remove
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="co__box co__box--tight">
      <button type="button" className="co__coupon-toggle" aria-expanded={open} aria-controls="co-coupon" onClick={() => setOpen((v) => !v)}>
        Have a coupon?
        <ChevronDown size={18} aria-hidden="true" />
      </button>
      {open && (
        <div id="co-coupon" className="co__coupon">
          <div className="co__coupon-row">
            <input
              className="co-input"
              aria-label="Coupon code"
              autoComplete="off"
              spellCheck={false}
              value={typed}
              onChange={(e) => {
                setTyped(cleanCode(e.target.value));
                setError(null);
              }}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault();
                  apply();
                }
              }}
              aria-invalid={error ? true : undefined}
              aria-describedby={error ? 'co-coupon-error' : undefined}
            />
            <button type="button" className="co__coupon-apply" onClick={apply}>
              Apply
            </button>
          </div>
          {error && (
            <p className="co-field__error" id="co-coupon-error" role="alert">
              {error}
            </p>
          )}
        </div>
      )}
    </div>
  );
}
