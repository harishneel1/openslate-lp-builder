import { useEffect } from 'react';
import { Printer } from 'lucide-react';
import BrandMark from '../components/BrandMark';
import { showDate } from '../data/coachAccount';
import { COMPANY } from '../data/company';
import { amountInWords } from '../data/earnings';
import { usePlan } from '../data/plan';
import { planInvoice } from '../data/planInvoice';
import './InvoicePage.css'; // the same sheet as the coach's own invoices
import './PlanInvoicePage.css';

// ------------------------------------------------------------
// Our invoice to the coach for one plan payment: what Download in Settings
// → Plan & billing opens in a new tab (/?mock=plan-invoice&id=<id>). The
// same look as the invoices their students get (InvoicePage.jsx), but from
// our company (data/company.js) to them (data/planInvoice.js).
//
//   [OS]  OpenSlate                                  TAX INVOICE
//         NucleusHQ Tech (India) Private Limited     OS/26-27/387360
//         35-1, 35-2, K G Layout, … 641038           26 Dec 2026
//         GSTIN …, CIN …
//   ─────────────────────────────────────────────────────────────
//   Billed to                        Payment
//   Harish Neel                      Paid in full
//   7/4, 6th street, … 600024        Place of supply: Tamil Nadu
//   ┌────────────────────────────────────────────────────────────┐
//   │ Description                          SAC      Amount (INR) │
//   │ Pro plan, 1 month                    997331       5,000.00 │
//   │ 26 Dec 2026 to 25 Jan 2027                                 │
//   └────────────────────────────────────────────────────────────┘
//                                       CGST 9%           450.00
//                                       SGST 9%           450.00
//                                       Total paid     ₹5,900.00
//   Five Thousand Nine Hundred Rupees Only
//
// The PDF is the browser's print (Save as PDF), named after the invoice.
// The real product makes it on the server from this same layout.
// ------------------------------------------------------------

// 500000 → '5,000.00'
const plain = (minor) =>
  (minor / 100).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 });

export default function PlanInvoicePage({ invoiceId }) {
  const inv = planInvoice(usePlan(), invoiceId);

  // The PDF's file name. No slashes: a file can't have them.
  const title = inv ? `OpenSlate invoice ${inv.no.replaceAll('/', '-')}` : null;
  useEffect(() => {
    if (!title) return undefined;
    const before = document.title;
    document.title = title;
    return () => {
      document.title = before;
    };
  }, [title]);

  if (!inv) {
    return (
      <main className="inv-page">
        <div className="inv inv--missing">
          <h1 className="inv-missing__title">This invoice can’t be found</h1>
          <p className="inv-missing__text">Open it again from Settings → Plan & billing.</p>
        </div>
      </main>
    );
  }

  const { buyer } = inv;
  return (
    <main className="inv-page">
      <div className="inv-bar">
        <button type="button" className="inv-bar__btn" onClick={() => window.print()}>
          <Printer size={16} aria-hidden="true" /> Save as PDF
        </button>
        <p className="inv-bar__hint">In the print window, choose “Save as PDF”.</p>
      </div>

      <article className="inv inv--plan" aria-label={`Invoice ${inv.no}`}>
        <header className="inv__head">
          <div className="inv__from">
            <BrandMark brand={{ saved: false }} size={52} />
            <div>
              <p className="inv__business">{COMPANY.brand}</p>
              <p className="inv__strong">{COMPANY.legalName}</p>
              <p className="inv__muted">{COMPANY.address}</p>
              <p className="inv__muted">GSTIN {COMPANY.gstin}</p>
              <p className="inv__muted">CIN {COMPANY.cin}</p>
            </div>
          </div>
          <div className="inv__title-block">
            <h1 className="inv__title">Tax invoice</h1>
            <dl className="inv__meta">
              <div>
                <dt>Invoice no</dt>
                <dd>{inv.no}</dd>
              </div>
              <div>
                <dt>Date</dt>
                <dd>{showDate(inv.date)}</dd>
              </div>
            </dl>
          </div>
        </header>

        <section className="inv__parties">
          <div>
            <h2 className="inv__label">Billed to</h2>
            <p className="inv__strong">{buyer.name}</p>
            {buyer.address && <p>{buyer.address}</p>}
            {buyer.gstin && <p>GSTIN {buyer.gstin}</p>}
            <p>{buyer.email}</p>
          </div>
          <div>
            <h2 className="inv__label">Payment</h2>
            <p className="inv__strong">Paid in full</p>
            <p>Place of supply: {buyer.state}</p>
            <p>Tax payable on reverse charge: No</p>
          </div>
        </section>

        <table className="inv__table">
          <thead>
            <tr>
              <th scope="col">Description</th>
              <th scope="col" className="inv__num">
                SAC
              </th>
              <th scope="col" className="inv__num">
                Amount (INR)
              </th>
            </tr>
          </thead>
          <tbody>
            <tr>
              <td>
                {inv.what}
                {inv.from && (
                  <span className="inv__coupon">
                    {showDate(inv.from)} to {showDate(inv.to)}
                  </span>
                )}
              </td>
              <td className="inv__num">{COMPANY.sac}</td>
              <td className="inv__num">{plain(inv.beforeMinor)}</td>
            </tr>
          </tbody>
        </table>

        <dl className="inv__totals">
          {inv.taxes.map((tax) => (
            <div key={tax.label}>
              <dt>{tax.label}</dt>
              <dd>{plain(tax.minor)}</dd>
            </div>
          ))}
          <div className="inv__total">
            <dt>Total paid</dt>
            <dd>₹{plain(inv.totalMinor)}</dd>
          </div>
        </dl>
        <p className="inv__words">{amountInWords(inv.totalMinor)}</p>

        <footer className="inv__foot">
          <p className="inv__muted">This is a computer-generated invoice and needs no signature.</p>
          <div className="inv__sign">
            <p className="inv__strong">For {COMPANY.legalName}</p>
            <p className="inv__muted">Authorised signatory</p>
          </div>
          <p className="inv__eoe">E. &amp; O.E.</p>
        </footer>
      </article>
    </main>
  );
}
