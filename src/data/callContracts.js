import { tiedProducts } from './tiedProducts';
import { getMyProfile, loadAnswers, saveCallChanges } from './myProfile';

// ------------------------------------------------------------
// A 1:1 call's contract: one record, edited from either side.
//
// What the call and its contract share is kept on the call, and shows
// in both places. Changed on the contract screen, it's saved to the call;
// changed on the call, the contract shows it:
//   title        ↔ callTitle
//   description  ↔ callAbout (paragraphs, a blank line between)
//   INR price    ↔ callPrice (what people pay) and callComparePrice (the
//                  regular price, crossed out): the contract's selling
//                  price is the regular price, its discounted price what
//                  they pay. No regular price: the selling price is what
//                  they pay, with no discount.
//   free / paid  ↔ callPricing
//   questions    ↔ callQuestions
//
// What only the contract has stays on the contract, set on the contract
// screen, and the call's checkout uses it (CheckoutPage.jsx):
//   cover, GST, and USD / EUR prices (people abroad pay those)
// A call's contract has no success page: after booking, people see the
// call's own confirmation page, with their meeting link.
//
// GST: a call's checkout always added 18% on top. A call's contract
// that's never had GST set keeps doing that (CALL_GST), until it's
// changed on the contract screen.
//
// Which contracts: the ones exactly one product uses, when that product
// is a call (tiedProducts.js). One shared by several products (only older
// saves can have that) can't follow two of them, so it's left as it was.
// Deleting a call deletes its contract too (CallsPage.jsx).
//
// In the real product both sides are one record on the server.
//
// callContracts() → { [contractId]: call } (call: as in getMyProfile's services)
// contractIdOfCall(callId) → its contract's id, or null
// asCallContract(contract, call) → the contract with the call's values, and
//   callId / callName saying which call it follows
// callChangesFrom(fields) → the call's answers for the shared fields
//   (fields: as the contract screen saves them)
// saveToCall(callId, fields) → saves the shared fields to the call; true if it saved
// ------------------------------------------------------------

// What a call's checkout did before GST could be set: 18% on top
export const CALL_GST = { enabled: true, included: false };

export function callContracts() {
  const tied = tiedProducts();
  const calls = getMyProfile(loadAnswers()).services;
  const owned = {};
  Object.entries(tied).forEach(([contractId, products]) => {
    if (products.length !== 1 || products[0].kind !== 'call') return;
    const call = calls.find((c) => c.id === products[0].id);
    if (call) owned[contractId] = call;
  });
  return owned;
}

export function contractIdOfCall(callId) {
  const found = Object.entries(callContracts()).find(([, call]) => call.id === callId);
  return found ? found[0] : null;
}

// The call's price as the contract's INR price: the regular price
// (crossed out) as the selling price, and what people pay as the
// discounted price (contractPricing.js). No regular price: just what they pay.
function callPrice(call) {
  const pays = Math.max(0, Math.round(Number(call.price) || 0));
  if (pays === 0) return null;
  const regular = Math.round(Number(call.comparePrice) || 0);
  return regular > pays
    ? { currency: 'INR', price: regular, discount: pays }
    : { currency: 'INR', price: pays, discount: null };
}

export function asCallContract(contract, call) {
  const inr = callPrice(call);
  // INR first, from the call; the contract's own USD / EUR after it.
  // A free call is free everywhere (its other prices stay saved, for when it's paid again).
  const others = (Array.isArray(contract.prices) ? contract.prices : []).filter((p) => p.currency !== 'INR' && p.price > 0);
  const prices = inr ? [inr, ...others] : [];
  const name = String(call.title ?? '').trim() || '1:1 call';
  return {
    ...contract,
    title: name,
    description: (Array.isArray(call.about) ? call.about : []).join('\n\n'),
    type: inr ? 'onetime' : 'free',
    price: inr ? (inr.discount ?? inr.price) : 0,
    currency: 'INR',
    prices,
    gst: contract.gst && typeof contract.gst === 'object' ? contract.gst : CALL_GST,
    questions: Array.isArray(call.questions) ? call.questions : [],
    callId: call.id,
    callName: name,
  };
}

// The contract screen's fields → the call's answers they belong to
export function callChangesFrom({ title, description, type, prices, questions }) {
  const inr = (Array.isArray(prices) ? prices : []).find((p) => p.currency === 'INR');
  const free = type === 'free' || !inr || !(Number(inr.price) > 0);
  const discounted = !free && inr.discount != null && Number(inr.discount) > 0;
  return {
    callTitle: String(title ?? '').trim(),
    callAbout: String(description ?? '').trim(),
    callPricing: free ? 'free' : 'paid',
    // Free keeps the price they had, for when it's paid again (as the call editor does)
    ...(free
      ? {}
      : {
          callPrice: discounted ? Math.round(Number(inr.discount)) : Math.round(Number(inr.price)),
          callComparePrice: discounted ? Math.round(Number(inr.price)) : null,
        }),
    callQuestions: Array.isArray(questions) ? questions : [],
  };
}

export const saveToCall = (callId, fields) => saveCallChanges(callId, callChangesFrom(fields));
