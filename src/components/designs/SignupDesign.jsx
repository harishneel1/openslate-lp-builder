import { useState } from 'react';
import { Clock, Globe, Lock } from 'lucide-react';
import { lengthLabel, webinarPrice, webinarWhen } from '../../data/webinar';
import { mockAccount } from '../../data/myPage';
import { COUNTRY_CODES } from '../../data/checkoutRules';
import { initials } from '../../utils/initials';
import { linkedContractMoney, moneyExact } from '../../data/contractCheckout';
import { contractOf } from '../../data/mockServices';
import { formatMoney } from '../../data/contractPricing';
import { answersFor, checkAnswers, emptyAnswer } from '../../data/callQuestions';
import { QuestionField } from '../../screens/CheckoutPage';
import { useStudentBrand } from '../../data/branding';
import { recordCouponUse } from '../../data/coupons';
import CouponBox from '../CouponBox';
import '../../styles/storeTheme.css';
import '../../screens/CheckoutPage.css'; // the same look as every OpenSlate checkout
import './SignupDesign.css';

// ------------------------------------------------------------
// A webinar's sign-up page (its contract), as people will see it: what
// they're signing up for on the left, their details and the button on
// the right. The same layout and look as the 1:1 call checkout
// (CheckoutPage.jsx), filled from the webinar's answers.
//
// Shown in the preview tab (?preview=<id>&page=signup), and as a card
// thumbnail. Without onRegister it's a preview: the fields can be typed
// in, but nobody can sign up or pay from it.
//
// onRegister({ name, email, phone, answers, amount, currency }): given on
// a published webinar's link that hasn't ended. Then the form works: it
// checks the details and hands them over (PreviewPage saves them to
// People). A paid webinar's payment is pretended for now: Pay registers
// them as paid.
//
// contract: the webinar's own contract (ownContract in webinar.js), or
// null (a thumbnail, or an older webinar). Its headline, the line under
// it and its INR price are the webinar's answers; what's only on the
// contract shows here too: its cover, its checkout form's questions, its
// GST, and its USD / EUR prices for people abroad (&region=IN, EU or ELSE
// to see another country's). Without one: rupees, no GST, no questions,
// as before.
// ------------------------------------------------------------

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

// The details as typed → an error per field, or {} when they're fine
function checkDetails({ name, email, phone }) {
  const errors = {};
  if (!name.trim()) errors.name = 'Enter your name.';
  if (!EMAIL.test(email.trim())) errors.email = 'Enter an email like name@gmail.com.';
  const digits = phone.replace(/\D/g, '');
  if (digits.length < 7 || digits.length > 15) errors.phone = 'Enter your phone number.';
  return errors;
}

export default function SignupDesign({ answers, contract: rawContract = null, onRegister = null }) {
  const brand = useStudentBrand();
  const live = Boolean(onRegister);
  const [form, setForm] = useState({ name: '', email: '', code: COUNTRY_CODES[0]?.code ?? '+91', phone: '' });
  const [errors, setErrors] = useState({});
  const [replies, setReplies] = useState({}); // answers to the contract's questions, by question id
  const contract = rawContract ? contractOf(rawContract) : null;
  const questions = contract?.questions ?? [];
  const [coupon, setCoupon] = useState(null); // { code, percent }, from the Coupons tab (CouponBox)
  const deal = contract
    ? linkedContractMoney(
        contract.id,
        typeof window !== 'undefined' ? new URLSearchParams(window.location.search).get('region') : null,
        coupon ?? 0,
      )
    : null;
  // A 100% coupon: nothing to pay, so it registers them like a free webinar
  const nothingToPay = Boolean(deal && !deal.free && deal.total === 0);
  const reply = (id) => (value) => {
    setReplies((r) => ({ ...r, [id]: value }));
    if (errors[`q-${id}`]) setErrors((x) => ({ ...x, [`q-${id}`]: undefined }));
  };
  const [sending, setSending] = useState(false);
  const set = (field) => (e) => {
    setForm((f) => ({ ...f, [field]: e.target.value }));
    if (errors[field]) setErrors((x) => ({ ...x, [field]: undefined }));
  };

  const submit = (e) => {
    e.preventDefault();
    if (!live || sending) return;
    const answerErrors = Object.fromEntries(Object.entries(checkAnswers(questions, replies)).map(([id, e]) => [`q-${id}`, e]));
    const found = { ...checkDetails(form), ...answerErrors };
    setErrors(found);
    if (Object.keys(found).length > 0) {
      const first = Object.keys(found)[0];
      document.getElementById(first.startsWith('q-') ? first : `su-${first}`)?.focus();
      return;
    }
    setSending(true);
    const ok = onRegister({
      name: form.name.trim(),
      email: form.email.trim(),
      phone: `${form.code} ${form.phone.trim()}`,
      answers: answersFor(questions, replies),
      // From its contract when it has one (its currency and GST); else rupees
      ...(deal ? { amount: deal.free ? 0 : deal.total, currency: deal.currency } : {}),
    });
    if (ok === false) {
      setSending(false);
      setErrors({ form: 'We couldn’t save your details. Please try again.' });
    } else if (coupon) {
      recordCouponUse(coupon.code);
    }
  };

  // Ties an input to its hint and error, for screen readers
  const describe = (id, hint) => ({
    'aria-invalid': errors[id] ? true : undefined,
    'aria-describedby': [hint && `su-${id}-hint`, errors[id] && `su-${id}-error`].filter(Boolean).join(' ') || undefined,
  });
  const title = String(answers.headline ?? '').trim() || 'Webinar';
  const about = String(answers.subheadline ?? '').trim();
  const when = webinarWhen(answers);
  const length = lengthLabel(answers);
  const language = String(answers.language ?? '').trim();
  const answerPrice = webinarPrice(answers);
  const price = deal
    ? deal.free
      ? { isFree: true, label: 'Free', was: null }
      : {
          isFree: false,
          label: formatMoney(deal.amount, deal.currency),
          was: deal.compare ? formatMoney(deal.compare, deal.currency) : null,
        }
    : answerPrice;
  const total = deal && !deal.free ? moneyExact(deal.total, deal.currency) : price.label;
  const button = price.isFree || nothingToPay ? 'Register for free' : `Pay ${total}`;

  return (
    <div className="co store-theme signup-design">
      <div className="co__layout">
        {/* ================= Left: what they're signing up for ================= */}
        <section className="co__what" aria-label="The webinar">
          <h1 className="co__title">{title}</h1>
          <p className="co__by">
            {/* Their logo once branding's saved, else their initials */}
            <span className="co__photo" aria-hidden="true">
              {brand.logo ? <img src={brand.logo} alt="" /> : initials(mockAccount.name)}
            </span>
            with {mockAccount.name}
          </p>
          <p className={price.isFree ? 'co__price co__price--free' : 'co__price'}>
            {price.label}
            {price.was && (
              <s className="co__price-was">
                <span className="sr-only">was </span>
                {price.was}
              </s>
            )}
          </p>

          {/* The contract's cover, between the price and the session, as on a call's checkout */}
          {contract?.cover && <img className="co__image" src={contract.cover} alt="" />}

          {when && (
            <div className="co__session">
              <div className="co__session-head">
                <h2 className="co__session-label">Live webinar</h2>
              </div>
              <div className="co__session-body">
                <span className="co__cal" aria-hidden="true">
                  <span className="co__cal-month">{when.month}</span>
                  <span className="co__cal-day">{when.day}</span>
                </span>
                <div className="co__session-text">
                  <p className="co__session-day">{when.line.split(', ')[0]}</p>
                  <p className="co__session-time">{when.line.split(', ')[1]}</p>
                  <ul className="co__facts">
                    {length && (
                      <li>
                        <Clock size={14} aria-hidden="true" /> {length}
                      </li>
                    )}
                    {language && (
                      <li>
                        <Globe size={14} aria-hidden="true" /> {language}
                      </li>
                    )}
                  </ul>
                </div>
              </div>
            </div>
          )}

          {about && <p className="co__desc">{about}</p>}
        </section>

        {/* ================= Right: their details ================= */}
        <form className="co__pay" onSubmit={submit} noValidate aria-labelledby="su-details">
          <div className="co__box">
            <h2 id="su-details" className="co__box-title">
              Your details
            </h2>
            <SignupField id="su-name" label="Name" error={errors.name}>
              <input
                id="su-name"
                className="co-input"
                type="text"
                autoComplete={live ? 'name' : 'off'}
                value={form.name}
                onChange={set('name')}
                {...describe('name')}
              />
            </SignupField>
            <SignupField id="su-email" label="Email" hint="We'll send the joining link here." error={errors.email}>
              <input
                id="su-email"
                className="co-input"
                type="email"
                autoComplete={live ? 'email' : 'off'}
                value={form.email}
                onChange={set('email')}
                {...describe('email', true)}
              />
            </SignupField>
            <SignupField id="su-phone" label="Phone number" error={errors.phone}>
              <div className="co-phone">
                <select className="co-input co-select co-phone__code" aria-label="Country code" value={form.code} onChange={set('code')}>
                  {COUNTRY_CODES.map((c) => (
                    <option key={c.code} value={c.code} title={c.name}>
                      {c.code}
                    </option>
                  ))}
                </select>
                <input
                  id="su-phone"
                  className="co-input"
                  type="tel"
                  autoComplete={live ? 'tel-national' : 'off'}
                  inputMode="tel"
                  value={form.phone}
                  onChange={set('phone')}
                  {...describe('phone')}
                />
              </div>
            </SignupField>

            {/* The contract's checkout form: its own questions, after their details */}
            {questions.map((q) => (
              <QuestionField key={q.id} q={q} value={replies[q.id] ?? emptyAnswer(q)} error={errors[`q-${q.id}`]} onChange={reply(q.id)} />
            ))}
          </div>

          {/* Coupon: only on a paid webinar with a contract (its price comes from there) */}
          {deal && !deal.free && <CouponBox contractId={contract.id} currency={deal.currency} coupon={coupon} onChange={setCoupon} />}

          <div className="co__box">
            <h2 className="co__box-title">Summary</h2>
            <dl className="co__lines">
              <div className="co__line">
                <dt>
                  {title}
                  {when && <span className="co__line-sub">{when.line}</span>}
                </dt>
                <dd>
                  {price.label}
                  {price.was && (
                    <s className="co__line-was">
                      <span className="sr-only">was </span>
                      {price.was}
                    </s>
                  )}
                </dd>
              </div>
              {deal?.discount > 0 && coupon && (
                <div className="co__line co__line--save">
                  <dt>Coupon {coupon.code}</dt>
                  <dd>−{moneyExact(deal.discount, deal.currency)}</dd>
                </div>
              )}
              {deal?.gst && (
                <div className="co__line">
                  <dt>{deal.gst.included ? 'Includes GST (18%)' : 'GST (18%)'}</dt>
                  <dd>{moneyExact(deal.gst.amount, deal.currency)}</dd>
                </div>
              )}
              <div className="co__line co__line--total">
                <dt>Total</dt>
                <dd>{total}</dd>
              </div>
            </dl>

            {/* A preview: the button shows, but does nothing */}
            <button type="submit" className="co__pay-btn" disabled={!live || sending}>
              {button}
            </button>
            {errors.form && (
              <p className="co-field__error" role="alert">
                {errors.form}
              </p>
            )}
            {!live && <p className="signup-design__note">This is a preview, so nobody can sign up from it.</p>}
            {!price.isFree && !nothingToPay && (
              <p className="co__secure">
                <Lock size={13} aria-hidden="true" /> Secure payment by Razorpay
              </p>
            )}
          </div>
        </form>
      </div>
    </div>
  );
}

function SignupField({ id, label, hint, error, children }) {
  return (
    <div className="co-field">
      <label className="co-field__label" htmlFor={id}>
        {label}
        <span className="co-field__req" aria-hidden="true">
          {' '}*
        </span>
      </label>
      {hint && (
        <p className="co-field__hint" id={`${id}-hint`}>
          {hint}
        </p>
      )}
      {children}
      {error && (
        <p className="co-field__error" id={`${id}-error`} role="alert">
          {error}
        </p>
      )}
    </div>
  );
}