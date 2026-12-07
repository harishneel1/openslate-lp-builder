// ------------------------------------------------------------
// A contract's prices: up to one each in INR, USD and EUR. Visitors see
// the one for where they are:
//   India → INR    Europe → EUR    everywhere else → USD
// and the main price (the first one) when there's none in their currency.
//
//   prices: [{ currency, price, discount }]
//     price     the selling price, a whole number
//     discount  what they pay instead, lower than price; null = no discount
//   gst: { enabled, included }  INR prices only, always 18%
//     included false: 18% is added on top at checkout
//     included true:  the price already has it in
// ------------------------------------------------------------

export const CURRENCIES = [
  { id: 'INR', symbol: '₹', name: 'Indian rupee', locale: 'en-IN', region: 'India' },
  { id: 'USD', symbol: '$', name: 'US dollar', locale: 'en-US', region: 'Everywhere else' },
  { id: 'EUR', symbol: '€', name: 'Euro', locale: 'en-IE', region: 'Europe' },
];

export const GST_RATE = 0.18;
export const GST_PERCENT = '18%';

// Where a visitor is, and the currency they're shown
export const REGIONS = [
  { id: 'IN', label: 'India', currency: 'INR' },
  { id: 'EU', label: 'Europe', currency: 'EUR' },
  { id: 'ELSE', label: 'Elsewhere', currency: 'USD' },
];

export const currencyOf = (id) => CURRENCIES.find((c) => c.id === id) ?? CURRENCIES[0];

// "₹1,499", "$49", "€45"
export function formatMoney(amount, currency = 'INR') {
  const c = currencyOf(currency);
  const n = Math.round(Number(amount) || 0);
  return `${c.symbol}${n.toLocaleString(c.locale)}`;
}

// Rupees per unit of each currency, for the prototype: what a USD or EUR
// payment comes to in the coach's rupee balance (Sales, earnings.js).
// The payment gateway gives the real rate on each payment.
export const RATE_TO_INR = { INR: 1, USD: 84.2, EUR: 91.4 };

// What someone paid, short, in its own currency: '₹999', '$19', '₹942.82'
// (paise or cents only when there are some). Older records have no
// currency: rupees.
export function formatAmount(amount, currency = 'INR') {
  const c = currencyOf(currency || 'INR');
  const n = Math.round((Number(amount) || 0) * 100) / 100;
  const cents = Number.isInteger(n) ? 0 : 2;
  return `${c.symbol}${n.toLocaleString(c.locale, { minimumFractionDigits: cents, maximumFractionDigits: cents })}`;
}

// Amounts in more than one currency, one each: '₹2,997 + $38'.
// totals: { INR: 2997, USD: 38 }. Nothing: '₹0'.
export function formatTotals(totals) {
  const parts = CURRENCIES.filter((c) => (totals?.[c.id] ?? 0) > 0).map((c) => formatAmount(totals[c.id], c.id));
  return parts.length > 0 ? parts.join(' + ') : formatAmount(0);
}

// What a booking or order was paid, exactly, in its currency: "₹2,950.00", "$49.00"
// (older bookings have no currency: rupees)
export function formatPaid(amount, currency = 'INR') {
  const c = currencyOf(currency || 'INR');
  const n = Number(amount) || 0;
  return `${c.symbol}${n.toLocaleString(c.locale, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}

// What people pay for one price: the discount when there is one
export const payAmount = (p) => (p && p.discount != null && p.discount > 0 ? p.discount : (p?.price ?? 0));

// The price a visitor from this region sees (REGIONS id), or the main one
export function priceFor(prices, regionId) {
  if (!Array.isArray(prices) || prices.length === 0) return null;
  const currency = REGIONS.find((r) => r.id === regionId)?.currency;
  return prices.find((p) => p.currency === currency) ?? prices[0];
}

// GST on one price, if it applies: { amount, included } or null
export function gstOn(price, gst) {
  if (!price || price.currency !== 'INR' || !gst?.enabled) return null;
  const pay = payAmount(price);
  const amount = gst.included ? pay - pay / (1 + GST_RATE) : pay * GST_RATE;
  return { amount: Math.round(amount), included: Boolean(gst.included) };
}
// ------------------------------------------------------------
// A coupon's money (the Coupons tab: data/coupons.js). An applied coupon
// is { code, percent } or { code, amountInr }: a percentage, or a fixed
// amount set in rupees. People paying in dollars or euros get the same
// amount in their currency, at RATE_TO_INR, in whole dollars or euros
// (never less than 1).
// ------------------------------------------------------------

const round2 = (n) => Math.round(n * 100) / 100;

// A fixed coupon's amount in a currency: ₹500 → $6, €5
export function couponOffIn(amountInr, currency = 'INR') {
  const rupees = Math.max(0, Math.round(Number(amountInr) || 0));
  if (currency === 'INR' || !RATE_TO_INR[currency]) return rupees;
  return Math.max(1, Math.round(rupees / RATE_TO_INR[currency]));
}

// How much a coupon takes off an amount in a currency. Never more than the
// amount: a fixed coupon bigger than the price makes it free.
// coupon: { percent } or { amountInr }, or a plain number (a percentage)
export function couponDiscount(coupon, amount, currency = 'INR') {
  const n = Number(amount) || 0;
  if (!coupon) return 0;
  if (typeof coupon === 'number') return round2((n * coupon) / 100);
  if (coupon.amountInr != null) return Math.min(n, couponOffIn(coupon.amountInr, currency));
  return round2((n * (Number(coupon.percent) || 0)) / 100);
}

// "30% off", or a fixed one in the currency asked for: "₹500 off", "$6 off"
export function couponOffLabel(coupon, currency = 'INR') {
  if (!coupon) return '';
  if (coupon.amountInr != null) return `${formatMoney(couponOffIn(coupon.amountInr, currency), currency)} off`;
  return `${coupon.percent}% off`;
}
