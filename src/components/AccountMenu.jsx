import { useLayoutEffect, useState } from 'react';
import { CircleArrowUp, CreditCard, LogOut, Settings } from 'lucide-react';
import { usePanel } from './DatePicker';
import { logOut } from '../data/coachLogin';
import { useCoachAccount } from '../data/coachAccount';
import { useMember } from '../data/team';
import { PLANS_HREF } from '../data/cloudStorage';
import { PLAN_INFO, TOP_PLAN, usePlan } from '../data/plan';
import { OPEN_SETTINGS_EVENT } from '../data/whatsappConnection';
import { initials } from '../utils/initials';
import './AccountMenu.css';

// ------------------------------------------------------------
// Who's signed in, at the foot of the sidebar (AppLayout.jsx). Collapsed
// it's their initial; opened, their name too.
//
// A click opens a small menu above it. The owner's has their plan, the way
// to the pricing page and Settings too (its one way in), and their row is
// lit while Settings is open:
//
//         ┌──────────────────┐
//         │ Harish Neel      │
//         │ Basic plan       │  (the owner only, down to Settings)
//         │ ⬆ Upgrade plan   │  the pricing page (PlansPage.jsx)
//         │ ⚙ Settings       │
//         │ ⇥ Sign out       │
//         └──────────────────┘
//   (H) Harish Neel
//
// On the top plan there's nothing to upgrade to: it's Manage plan, which
// opens Settings → Plan & billing.
//
// Sign out really signs them out, owner or team member alike: the log in
// opens, saying so (CoachLogin.jsx). A team member (data/team.js) has no
// Settings: it's the owner's alone. The menu is fixed
// to the screen, beside the avatar, so the sidebar's scrolling can't clip
// it. Closes on a click outside, Escape (back to the avatar) or a pick.
//
// activeNav: App's open page, to light the row on Settings
// onNavigate(id): App's sidebar navigation
// ------------------------------------------------------------

// The first item takes focus as the menu opens; React's autoFocus skips links
const focusNow = (el) => el?.focus();

export default function AccountMenu({ name: ownerName = 'Harish Neel', initial: ownerInitial = 'H', activeNav, onNavigate }) {
  const member = useMember();
  // The owner's own name from their account (Settings → Account), as signed up
  const account = useCoachAccount();
  const name = member?.name ?? (account.name || ownerName);
  const initial = member
    ? initials(member.name).charAt(0) || '?'
    : (account.name && initials(account.name).charAt(0)) || ownerInitial;
  const plan = usePlan();
  const { open, setOpen, close, wrapRef, triggerRef, onPanelKeyDown } = usePanel();
  const [place, setPlace] = useState(null); // where the menu sits: { left, bottom }

  useLayoutEffect(() => {
    if (!open) return;
    const r = triggerRef.current.getBoundingClientRect();
    setPlace({ left: r.left, bottom: window.innerHeight - r.top + 8 });
  }, [open, triggerRef]);

  const face = (
    <>
      <span className="acct__avatar" aria-hidden="true">
        {initial}
      </span>
      <span className="acct__who sidebar__label">{name}</span>
    </>
  );

  // The owner's row is lit while Settings is open
  const on = !member && activeNav === 'settings';

  return (
    <div className="acct" ref={wrapRef}>
      <button
        type="button"
        ref={triggerRef}
        className={`acct__trigger ${on ? 'acct__trigger--on' : ''}`}
        aria-haspopup="menu"
        aria-expanded={open}
        aria-label={`${name}: your account`}
        onClick={() => (open ? close() : setOpen(true))}
      >
        {face}
      </button>
      {open && place && (
        <div
          className="acct__menu"
          role="menu"
          aria-label="Your account"
          onKeyDown={onPanelKeyDown}
          style={{ left: place.left, bottom: place.bottom }}
        >
          <div className="acct__name acct__name--plan">
            {name}
            {!member && <span className={`acct__plan acct__plan--${plan.id}`}>{PLAN_INFO[plan.id].name} plan</span>}
          </div>
          {!member &&
            (plan.id === TOP_PLAN ? (
              <button
                type="button"
                role="menuitem"
                className="acct__item"
                autoFocus
                onClick={() => {
                  close(false);
                  window.dispatchEvent(new CustomEvent(OPEN_SETTINGS_EVENT, { detail: { page: 'plan' } }));
                }}
              >
                <CreditCard size={16} aria-hidden="true" />
                Manage plan
              </button>
            ) : (
              <a href={PLANS_HREF} role="menuitem" className="acct__item" ref={focusNow}>
                <CircleArrowUp size={16} aria-hidden="true" />
                Upgrade plan
              </a>
            ))}
          {!member && (
            <button
              type="button"
              role="menuitem"
              className="acct__item"
              onClick={() => {
                close(false);
                onNavigate('settings');
              }}
            >
              <Settings size={16} aria-hidden="true" />
              Settings
            </button>
          )}
          <button
            type="button"
            role="menuitem"
            className="acct__item"
            autoFocus={Boolean(member)}
            onClick={() => {
              close(false);
              logOut(); // owner or team member alike: back to the log in
            }}
          >
            <LogOut size={16} aria-hidden="true" />
            Sign out
          </button>
        </div>
      )}
    </div>
  );
}