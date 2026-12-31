import { Check, ChevronDown, CircleUserRound, CreditCard, FlaskConical, Globe, Landmark, Lock, Mail, MessageCircle, Users } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import PaymentStep, { PAYMENT_STEPS, PayoutControlRows, currentStep, stepsOf, usePayout } from './PayoutSetup';
import { useInvoiceSettings } from './InvoiceSettings';
import { payoutState } from '../data/payouts';
import { BANK_DAYS_LABEL } from '../data/earnings';
import { loadInvoiceSettings } from '../data/invoiceSettings';
import WhatsAppSettings, { WhatsAppControlRows } from './WhatsAppSettings';
import { useWhatsApp } from '../components/WhatsAppTab';
import { hasNumber, needsContactNumber, verificationPending } from '../data/whatsappConnection';
import CustomDomainSettings, { CustomDomainControlRows } from './CustomDomainSettings';
import { customDomain, useCustomDomain } from '../data/customDomain';
import BrandingSettings, { BrandingControlRows } from './BrandingSettings';
import { branding, useBranding } from '../data/branding';
import WhiteLabelGate, { WhiteLabelControlRow } from './WhiteLabelGate';
import { useWhiteLabel } from '../data/whiteLabel';
import TeamSettings, { TeamControlRows } from './TeamSettings';
import PlanSettings, { PlanControlRows } from './PlanSettings';
import AccountSettings, { AccountControlRows } from './AccountSettings';
import './OfferingsHome.css'; // the page frame and panels
import '../components/PrototypeControls.css';
import './SettingsPage.css';

// ------------------------------------------------------------
// Settings: the coach's account settings, opened from their name at the
// foot of the sidebar (AccountMenu.jsx), and Sales → Payouts (their bank account). A menu on the left, the open page on the right:
//   Payment details (PayoutSetup.jsx), in three steps done in order:
//     Bank account       where their money goes
//     Address & invoice  what their invoices say; needs an address and PIN
//     Verify KYC         PAN and Aadhaar, or their business's documents:
//                        sent with the two above, and verified together
//   WhatsApp (WhatsAppSettings.jsx), in two pages:
//     Connection  the one number every webinar and 1:1 call sends from
//     Templates   the messages it sends, and Meta's review of each
//   White label: locked until they've bought it on a call with our team
//     and typed the code (WhiteLabelGate.jsx). Then three steps done in
//     order, like Payment details:
//     Custom domain  their own web address, academy.yourdomain.com
//                    (CustomDomainSettings.jsx); done once it's live
//     Branding       business name, logo, favicon (BrandingSettings.jsx);
//                    locked until the domain's live, done once saved
//     Custom email   sending from their own address; locked until branding's
//                    saved. Coming soon for now (EmailComingSoon)
//   Plan & billing (PlanSettings.jsx), one page: their plan with us and
//     our invoices to them
//   Account (AccountSettings.jsx), one page: their own name and photo, the
//     phone and email they log in with, and Delete account
//   Team (TeamSettings.jsx), one page: the people they let into their
//     dashboard, as Admin or Restricted to some modules
// Other pages join PAGES.
//
//   Settings
//   ┌───────────────────┐ ┌──────────────────────────────────────────┐
//   │ ▣ Payment details │ │ Bank account ✓  Address & invoice  KYC 🔒│
//   │ ◯ WhatsApp      • │ │──────────────────────────────────────────│
//   │ ◎ White label     │ │ Address & invoice                        │
//   │ ⚇ Team            │ │ …                                        │
//   └───────────────────┘ └──────────────────────────────────────────┘
//   (Prototype controls)
//
// The menu is the sections alone. A section's own pages (its steps,
// or WhatsApp's two pages) are a bar across the top of its panel (PageBar).
// On a phone the menu becomes one row of pills above the page.
//
// onPageChange(page): the page now open ('payments', 'whatsapp-connection', …),
//   so the app can hide the KYC banner on Payment details
// onWithdraw(): go to Sales → Payouts
// startOn: the page to open on: 'payments' (the first step not done yet),
//   one step ('payments-bank', 'payments-address', 'payments-kyc'),
//   'whatsapp' (its Connection), 'whatsapp-connection' or
//   'whatsapp-templates', 'whitelabel' (its first step not done), or one
//   step ('domain', 'branding', 'email'), 'team' or 'plan'; Payment details if
//   left out
// startCreate: { product, moment } to open Templates on a new template for
//   that message (a reminder's "Create a new template")
//
// Until a number is connected, and again while it has no contact number,
// WhatsApp shows a red dot in the menu. Until a number is connected, Templates is locked: greyed, with
// a lock, saying "Connect WhatsApp first" on hover or focus, and for a
// moment on a tap (phones have no hover). Asked to open Templates then,
// Connection opens instead; disconnecting while on Templates goes there too.
//
// Payment details' and White label's steps lock the same way (greyed,
// with a lock, the reason on hover, not clickable) until the one before is
// done, and get a tick once they're done.
// ------------------------------------------------------------

// White label's steps, in order (whiteLabelSteps says which are done and locked)
const WHITE_LABEL_STEPS = [
  { id: 'domain', label: 'Custom domain', short: 'Custom domain' },
  { id: 'branding', label: 'Branding', short: 'Branding' },
  { id: 'email', label: 'Custom email', short: 'Custom email' },
];

// White label's steps: { done, locked } as Payment details' (stepsOf).
// Branding waits for the domain to be live; email for branding to be saved.
function whiteLabelSteps(domainLive, brandSaved) {
  const brandDone = domainLive && brandSaved;
  return {
    done: { domain: domainLive, branding: brandDone, email: false },
    locked: {
      branding: !domainLive && { reason: 'Connect your domain first' },
      email: !brandDone && { reason: domainLive ? 'Save your branding first' : 'Connect your domain first' },
    },
  };
}
// The first of them that isn't done
const firstWhiteLabelStep = (wl) => WHITE_LABEL_STEPS.find((st) => !wl.done[st.id] && !wl.locked[st.id])?.id ?? 'domain';

const PAGES = [
  { id: 'payments', label: 'Payment details', icon: Landmark, children: PAYMENT_STEPS },
  {
    id: 'whatsapp',
    label: 'WhatsApp',
    icon: MessageCircle,
    children: [
      { id: 'whatsapp-connection', label: 'Connection', short: 'WhatsApp connection' },
      { id: 'whatsapp-templates', label: 'Templates', short: 'WhatsApp templates' },
    ],
  },
  { id: 'whitelabel', label: 'White label', icon: Globe, children: WHITE_LABEL_STEPS },
  { id: 'team', label: 'Team', icon: Users },
  { id: 'plan', label: 'Plan & billing', icon: CreditCard },
  { id: 'account', label: 'Account', icon: CircleUserRound },
];

// Every page that can be open, in menu order
const OPENABLE = PAGES.flatMap((p) => (p.children ? p.children : [p]));
// Payment details on its own: its first step that isn't done
const firstPaymentStep = () => currentStep(payoutState(), loadInvoiceSettings());
const openable = (id) => {
  if (id === 'whatsapp') return 'whatsapp-connection';
  if (id === 'whitelabel') return firstWhiteLabelStep(whiteLabelSteps(customDomain().status === 'live', branding().saved));
  return OPENABLE.some((p) => p.id === id) ? id : firstPaymentStep();
};

export default function SettingsPage({ onWithdraw, onPageChange, startOn = 'payments', startCreate = null }) {
  const [chosen, setPage] = useState(() => openable(startOn));
  const hasWhiteLabel = useWhiteLabel().unlocked;
  const wl = whiteLabelSteps(useCustomDomain().status === 'live', useBranding().saved);
  const payout = usePayout();
  const invoices = useInvoiceSettings();
  const steps = stepsOf(payout, invoices);
  const connection = useWhatsApp();
  const connected = hasNumber(connection);
  // WhatsApp's red dot: not connected, Meta turned the business down, or
  // connected without a contact number. (Meta checking the business
  // isn't: there's nothing to do.)
  const attention = !connected
    ? 'not connected'
    : ['fix', 'ineligible'].includes(verificationPending(connection))
      ? 'business not verified'
      : needsContactNumber(connection)
        ? 'contact number needed'
        : null;
  // Templates is locked until a number is connected: Connection instead
  // A Payment details step that's locked (the details were cleared while
  // it was open) gives way to the first step not done
  // (White label's the same: its first step not done)
  const inWl = WHITE_LABEL_STEPS.some((st) => st.id === chosen);
  const lockedNow = Boolean(inWl ? wl.locked[chosen] : steps.locked[chosen]);
  const fallback = inWl ? firstWhiteLabelStep(wl) : currentStep(payout, invoices);
  const page =
    !connected && chosen === 'whatsapp-templates' ? 'whatsapp-connection' : lockedNow ? fallback : chosen;
  // …and stays there, so the steps after it don't move the page on
  useEffect(() => {
    if (lockedNow) setPage(fallback);
  }, [lockedNow, fallback]);
  const onWhatsApp = page.startsWith('whatsapp');
  const onDomain = page === 'domain';
  const onBranding = page === 'branding';
  const onEmail = page === 'email';
  const onWhiteLabel = onDomain || onBranding || onEmail;
  const onTeam = page === 'team';
  const onPlan = page === 'plan';
  const onAccount = page === 'account';

  // Tell the app which page is open (the KYC banner hides on Payment details,
  // all three steps)
  const reported = onWhatsApp || onWhiteLabel || onTeam || onPlan || onAccount ? page : 'payments';
  const open = OPENABLE.find((p) => p.id === page);
  const panelLabel = onWhiteLabel && !hasWhiteLabel ? 'White label' : open?.short ?? open?.label ?? 'Payment details';
  useEffect(() => {
    onPageChange?.(reported);
  }, [reported, onPageChange]);

  return (
    <div className="oh settings">
      <h1 className="oh__title">Settings</h1>

      <div className="settings__layout">
        <SettingsMenu
          page={page}
          onPage={(id) =>
            setPage(id === 'payments' ? firstPaymentStep() : id === 'whitelabel' ? firstWhiteLabelStep(wl) : id)
          }
          attention={attention}
        />

        <section className="oh__panel settings__panel" aria-label={panelLabel}>
          {onWhatsApp ? (
            <PageBar
              label="WhatsApp"
              pages={PAGES.find((p) => p.id === 'whatsapp').children}
              page={page}
              locked={connected ? {} : { 'whatsapp-templates': { reason: LOCKED['whatsapp-templates'] } }}
              onPage={setPage}
            />
          ) : onWhiteLabel && !hasWhiteLabel ? null : onWhiteLabel ? (
            <PageBar label="White label" pages={WHITE_LABEL_STEPS} page={page} done={wl.done} locked={wl.locked} onPage={setPage} />
          ) : !onTeam && !onPlan && !onAccount ? (
            <PageBar label="Payment details" pages={PAYMENT_STEPS} page={page} done={steps.done} locked={steps.locked} onPage={setPage} />
          ) : null}
          {onAccount ? (
            <AccountSettings />
          ) : onPlan ? (
            <PlanSettings />
          ) : onTeam ? (
            <TeamSettings />
          ) : onWhiteLabel && !hasWhiteLabel ? (
            <WhiteLabelGate />
          ) : onEmail ? (
            <EmailComingSoon />
          ) : onBranding ? (
            <BrandingSettings />
          ) : onDomain ? (
            <CustomDomainSettings />
          ) : onWhatsApp ? (
            <WhatsAppSettings
              view={page === 'whatsapp-templates' ? 'templates' : 'connection'}
              onView={(v) => setPage(`whatsapp-${v}`)}
              startCreate={startCreate}
            />
          ) : (
            <>
              <div className="oh__panel-head">
                <h2 className="oh__panel-title">{PAYMENT_STEPS.find((st) => st.id === page)?.label ?? 'Payment details'}</h2>
                <p className="oh__panel-sub">{STEP_SUBS[page]}</p>
              </div>
              <div className="settings__body settings__body--split">
                {/* key: each step opens fresh */}
                <PaymentStep key={page} step={page} onGo={setPage} onWithdraw={onWithdraw} />
                <PayoutHelp />
              </div>
            </>
          )}
        </section>
      </div>

      <SettingsTestControls
        section={onAccount ? 'account' : onPlan ? 'plan' : onTeam ? 'team' : onWhiteLabel ? 'whitelabel' : onWhatsApp ? 'whatsapp' : 'payments'}
      />
    </div>
  );
}

// Under each step's title: what it's for (the bar above says where it sits)
const STEP_SUBS = {
  'payments-bank': 'Where we send your money.',
  'payments-address': 'The name and address on your invoices.',
  'payments-kyc': 'Who you are. Your bank account and address are sent with it, and verified together.',
};

// ---------- The menu on the left ----------
// The sections, nothing under them: a section's own pages are the bar
// across the top of its panel (PageBar). A click on a section opens its
// page: Payment details and White label, their first step not done.
// page: the open page
// attention: why WhatsApp needs a look, or null: 'not connected',
//   'more information needed' (Meta, about the business), or
//   'contact number needed'. While there's one, WhatsApp has a red dot,
//   and screen readers hear why.
const NEEDS_DOT = 'whatsapp'; // the section with the dot

function SettingsMenu({ page, onPage, attention }) {
  return (
    <nav className="smenu" aria-label="Settings">
      <ul className="smenu__list">
        {PAGES.map(({ id, label, icon: Icon, children }) => {
          const on = children ? children.some((c) => c.id === page) : page === id;
          return (
            <li key={id}>
              <button
                type="button"
                className={`smenu__item ${on ? 'smenu__item--on' : ''}`}
                aria-current={on ? 'page' : undefined}
                onClick={() => onPage(id === 'whatsapp' ? children[0].id : id)}
              >
                <Icon size={18} className="smenu__icon" aria-hidden="true" />
                <span className="smenu__label">
                  {label}
                  {attention && id === NEEDS_DOT && <span className="oh__sr-only">, {attention}</span>}
                </span>
                {attention && id === NEEDS_DOT && <span className="smenu__dot" aria-hidden="true" />}
              </button>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}

// ---------- A section's pages, across the top of its panel ----------
// Payment details' and White label's steps, WhatsApp's Connection and
// Templates. Done: a tick. Can't open yet: greyed, with a lock, and why
// (LockedTab).
// pages: the section's pages ({ id, label })
// page: the open one
// done, locked: by page id ({ reason } for a locked one); for WhatsApp,
//   only Templates is ever locked (LOCKED)
// onPage(id): open that page
const LOCKED = { 'whatsapp-templates': 'Connect WhatsApp first' };

function PageBar({ label, pages, page, done = {}, locked = {}, onPage }) {
  return (
    <nav className="sbar" aria-label={label}>
      {pages.map((p) =>
        locked[p.id] && page !== p.id ? (
          <LockedTab key={p.id} label={p.label} reason={locked[p.id].reason} />
        ) : (
          <button
            key={p.id}
            type="button"
            className={`sbar__tab ${page === p.id ? 'sbar__tab--on' : ''}`}
            aria-current={page === p.id ? 'page' : undefined}
            aria-label={done[p.id] ? `${p.label}. Done` : undefined}
            onClick={() => page !== p.id && onPage(p.id)}
          >
            {p.label}
            {done[p.id] && <Check size={15} strokeWidth={2.5} className="sbar__tick" aria-hidden="true" />}
          </button>
        ),
      )}
    </nav>
  );
}

// A page that can't open yet. Hover or focus says why (the app's
// tooltip); a tap shows it for a moment too, since phones have no hover.
// It stays focusable, so keyboards and screen readers hear why.
function LockedTab({ label, reason }) {
  const [shown, setShown] = useState(false);
  const timer = useRef(null);
  useEffect(() => () => clearTimeout(timer.current), []);
  const show = () => {
    setShown(true);
    clearTimeout(timer.current);
    timer.current = setTimeout(() => setShown(false), 2500);
  };

  return (
    <button
      type="button"
      className={`sbar__tab sbar__tab--locked ${shown ? 'sbar__tab--tip' : ''}`}
      aria-disabled="true"
      aria-label={`${label}. ${reason}`}
      data-tip={reason}
      data-tip-align="start"
      onClick={show}
    >
      {label}
      <Lock size={14} aria-hidden="true" />
    </button>
  );
}

// ---------- White label → Custom email: coming soon ----------
function EmailComingSoon() {
  return (
    <>
      <div className="oh__panel-head">
        <h2 className="oh__panel-title">
          Custom email <span className="settings__soon">Coming soon</span>
        </h2>
        <p className="oh__panel-sub">Send emails from your own address, like hello@yourdomain.com.</p>
      </div>
      <div className="settings__body settings__soon-body">
        <Mail size={28} aria-hidden="true" />
        <p>Until then, emails go out from OpenSlate’s address.</p>
      </div>
    </>
  );
}

// ---------- How payouts work, beside the parts ----------
function PayoutHelp() {
  return (
    <aside className="settings__help" aria-labelledby="settings-help-title">
      <h3 className="settings__help-title" id="settings-help-title">
        How payouts work
      </h3>
      <p>Money from each sale goes straight to your bank, usually in {BANK_DAYS_LABEL}.</p>
      <p>
        Three steps: your bank account, your address, then your KYC documents. They’re sent to our payment partner
        together when you submit your KYC, and verified at once. Your documents are used only for this.
      </p>
      <p>Photos or PDFs, up to 5 MB each. Make sure every word on the card can be read.</p>
    </aside>
  );
}

// ---------- Prototype controls: not part of the product ----------
const OPEN_KEY = 'pagebuilder:settings-controls-open';

// section: the open tab, whose controls show
function SettingsTestControls({ section }) {
  const hasWhiteLabel = useWhiteLabel().unlocked;
  const [open, setOpen] = useState(() => {
    try {
      return sessionStorage.getItem(OPEN_KEY) === '1';
    } catch {
      return false;
    }
  });
  const toggle = () =>
    setOpen((o) => {
      try {
        sessionStorage.setItem(OPEN_KEY, o ? '0' : '1');
      } catch {
        // fine: it just won't be remembered
      }
      return !o;
    });
  return (
    <section className={`proto settings__proto ${open ? 'proto--open' : ''}`} aria-label="Prototype controls">
      <button type="button" className="proto__head" aria-expanded={open} onClick={toggle}>
        <FlaskConical size={16} aria-hidden="true" />
        <span className="proto__title">Prototype controls</span>
        <span className="proto__tag">For testing, not part of the product</span>
        <ChevronDown size={16} className="proto__chevron" aria-hidden="true" />
      </button>
      {open && (
        <div className="proto__body">
          {section === 'account' ? (
            <AccountControlRows />
          ) : section === 'plan' ? (
            <PlanControlRows />
          ) : section === 'team' ? (
            <TeamControlRows />
          ) : section === 'whitelabel' ? (
            <>
              <WhiteLabelControlRow />
              {hasWhiteLabel && (
                <>
                  <CustomDomainControlRows />
                  <BrandingControlRows />
                </>
              )}
            </>
          ) : section === 'whatsapp' ? (
            <WhatsAppControlRows />
          ) : (
            <PayoutControlRows />
          )}
        </div>
      )}
    </section>
  );
}