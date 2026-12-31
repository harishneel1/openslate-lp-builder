import './SaleExample.css';

// ------------------------------------------------------------
// Why Pro pays for itself, on one high-ticket sale. On the pricing page's
// Pro card (PlansPage.jsx), and on Settings → Plan & billing for a coach
// on Basic (PlanSettings.jsx).
// ------------------------------------------------------------
export default function SaleExample() {
  return (
    <div className="sale-ex">
      <p className="sale-ex__title">Our commission on a ₹40,000 sale</p>
      <p className="sale-ex__row">
        <span>On Basic plan</span> <span>₹4,000</span>
      </p>
      <p className="sale-ex__row sale-ex__row--pro">
        <span>On Pro plan</span> <span>₹0</span>
      </p>
    </div>
  );
}
