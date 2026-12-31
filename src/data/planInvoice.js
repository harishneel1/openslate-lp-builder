import { coachAccount } from './coachAccount';
import { COMPANY } from './company';
import { addressLine, gstOfSettings, loadInvoiceSettings } from './invoiceSettings';
import { planInvoices } from './plan';

// ------------------------------------------------------------
// One of our invoices to the coach for their plan, worked out for
// PlanInvoicePage.jsx: who it's billed to, its number and its GST.
//
// Billed to: what they've saved in Settings → Payment details → Address &
// invoice, so there's nothing to fill in twice. Registered for GST: the
// registered name and address, with their GSTIN, so they can claim the GST
// back. Otherwise their account's name and that address.
//
// GST is 18% either way. A coach in our own state pays it as CGST 9% +
// SGST 9%; anywhere else in India it's IGST 18%. Their state comes from
// their GSTIN, or from their PIN code when they have none. With no address
// saved, it's counted as our own state.
//
// The prototype works this out when the invoice is opened, so old invoices
// change with their details. The real product must fix each invoice's
// details and number when it's issued.
// ------------------------------------------------------------

// The state a PIN code is in, by its longest matching start. A few border
// districts share a start with the next state: the real product should
// look the whole PIN up.
const PIN_STATES = {
  11: 'Delhi', 12: 'Haryana', 13: 'Haryana', 14: 'Punjab', 15: 'Punjab', 16: 'Chandigarh',
  17: 'Himachal Pradesh', 18: 'Jammu and Kashmir', 19: 'Jammu and Kashmir', 194: 'Ladakh',
  20: 'Uttar Pradesh', 21: 'Uttar Pradesh', 22: 'Uttar Pradesh', 23: 'Uttar Pradesh', 24: 'Uttar Pradesh',
  25: 'Uttar Pradesh', 26: 'Uttar Pradesh', 27: 'Uttar Pradesh', 28: 'Uttar Pradesh',
  248: 'Uttarakhand', 249: 'Uttarakhand', 263: 'Uttarakhand',
  30: 'Rajasthan', 31: 'Rajasthan', 32: 'Rajasthan', 33: 'Rajasthan', 34: 'Rajasthan',
  36: 'Gujarat', 37: 'Gujarat', 38: 'Gujarat', 39: 'Gujarat',
  40: 'Maharashtra', 41: 'Maharashtra', 42: 'Maharashtra', 43: 'Maharashtra', 44: 'Maharashtra', 403: 'Goa',
  45: 'Madhya Pradesh', 46: 'Madhya Pradesh', 47: 'Madhya Pradesh', 48: 'Madhya Pradesh', 49: 'Chhattisgarh',
  50: 'Telangana', 51: 'Andhra Pradesh', 52: 'Andhra Pradesh', 53: 'Andhra Pradesh',
  56: 'Karnataka', 57: 'Karnataka', 58: 'Karnataka', 59: 'Karnataka',
  60: 'Tamil Nadu', 61: 'Tamil Nadu', 62: 'Tamil Nadu', 63: 'Tamil Nadu', 64: 'Tamil Nadu', 6050: 'Puducherry',
  67: 'Kerala', 68: 'Kerala', 69: 'Kerala',
  70: 'West Bengal', 71: 'West Bengal', 72: 'West Bengal', 73: 'West Bengal', 74: 'West Bengal',
  737: 'Sikkim', 744: 'Andaman and Nicobar Islands',
  75: 'Odisha', 76: 'Odisha', 77: 'Odisha', 78: 'Assam',
  790: 'Arunachal Pradesh', 791: 'Arunachal Pradesh', 792: 'Arunachal Pradesh', 793: 'Meghalaya', 794: 'Meghalaya',
  795: 'Manipur', 796: 'Mizoram', 797: 'Nagaland', 798: 'Nagaland', 799: 'Tripura',
  80: 'Bihar', 81: 'Bihar', 82: 'Jharkhand', 83: 'Jharkhand', 84: 'Bihar', 85: 'Bihar',
};
function pinState(pin) {
  for (let n = 4; n >= 2; n -= 1) {
    const state = PIN_STATES[String(pin ?? '').slice(0, n)];
    if (state) return state;
  }
  return '';
}

// 'OS/26-27/394560': the financial year (April to March), then a number
// that only goes up. A stand-in made from the time of the payment. The
// real product must count 1, 2, 3… across all coaches, with no gaps: GST
// needs that, and 16 characters at most.
function invoiceNo(ms) {
  const d = new Date(ms);
  const year = d.getMonth() >= 3 ? d.getFullYear() : d.getFullYear() - 1;
  const minutes = Math.floor((ms - new Date(year, 3, 1).getTime()) / 60_000) + 1;
  const yy = (y) => String(y % 100).padStart(2, '0');
  return `OS/${yy(year)}-${yy(year + 1)}/${String(minutes).padStart(6, '0')}`;
}

function billedTo() {
  const account = coachAccount();
  const s = loadInvoiceSettings();
  const gst = gstOfSettings(s);
  const [address, pin] = gst && !s.regSame ? [s.regAddress, s.regPin] : [s.address, s.pin];
  return {
    name: gst?.name || account.name,
    address: addressLine(address, pin),
    email: account.email,
    gstin: gst?.gstin ?? '',
    state: gst?.state || pinState(pin) || COMPANY.state,
  };
}

// The invoice, or null when there's none with this id:
//   { no, date (ms), what, from, to (ms, or undefined), totalMinor, beforeMinor,
//     taxes: [{ label, minor }], buyer }. Amounts in paise.
export function planInvoice(plan, id) {
  const inv = planInvoices(plan).find((i) => i.id === id);
  if (!inv) return null;
  const buyer = billedTo();
  const totalMinor = inv.total * 100;
  // 9 of every 118 paise, twice, so the two halves always match
  const half = Math.round((totalMinor * 9) / 118);
  return {
    no: invoiceNo(inv.date),
    date: inv.date,
    what: inv.upgradeFrom ? `Upgrade from ${inv.upgradeFrom} plan to ${inv.planName} plan` : `${inv.planName} plan, 1 month`,
    from: inv.from,
    to: inv.to,
    totalMinor,
    beforeMinor: totalMinor - 2 * half,
    taxes:
      buyer.state === COMPANY.state
        ? [{ label: 'CGST 9%', minor: half }, { label: 'SGST 9%', minor: half }]
        : [{ label: 'IGST 18%', minor: 2 * half }],
    buyer,
  };
}
