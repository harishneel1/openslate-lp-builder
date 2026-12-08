// ------------------------------------------------------------
// Contracts and Coupons, as two tabs of one page. Coupons only ever take
// money off a contract, so they live here rather than in the sidebar.
// Each tab is its own screen ('services' → ContractsPage, 'coupons' →
// CouponsPage), so the tab shown is remembered like any other page and
// the sidebar keeps Contracts lit on both. Arrow keys move between tabs.
//
// on: 'services' or 'coupons'
// onChange(id): open that tab
// ------------------------------------------------------------

const TABS = [
  { id: 'services', label: 'Contracts' },
  { id: 'coupons', label: 'Coupons' },
];

export default function ContractTabs({ on, onChange }) {
  const onKey = (e) => {
    if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return;
    const at = TABS.findIndex((t) => t.id === on);
    const next = TABS[(at + (e.key === 'ArrowRight' ? 1 : TABS.length - 1)) % TABS.length].id;
    onChange(next);
    requestAnimationFrame(() => document.getElementById(`ct-tab-${next}`)?.focus());
  };

  return (
    <div className="ct__tabs" role="tablist" aria-label="Contracts" onKeyDown={onKey}>
      {TABS.map((t) => (
        <button
          key={t.id}
          type="button"
          role="tab"
          id={`ct-tab-${t.id}`}
          aria-selected={on === t.id}
          tabIndex={on === t.id ? 0 : -1}
          className="ct__tab"
          onClick={() => on !== t.id && onChange(t.id)}
        >
          {t.label}
        </button>
      ))}
    </div>
  );
}
