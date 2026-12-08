import { useLayoutEffect, useState } from 'react';
import { LifeBuoy, LogOut } from 'lucide-react';
import { usePanel } from './DatePicker';
import { SUPPORT_EMAIL } from '../data/metaSignup';
import { signOutMember, useMember } from '../data/team';
import { initials } from '../utils/initials';
import './AccountMenu.css';

// ------------------------------------------------------------
// Who's signed in, at the foot of the sidebar (AppLayout.jsx). Collapsed
// it's their initial; opened, their name too.
//
// The owner: a click opens Settings, so Settings has one way in, not two.
// (Get help is at the foot of Settings' menu.) Lit while Settings is open.
//
// A team member (data/team.js) has no Settings: it's the owner's alone.
// Their click opens a small menu above it instead:
//
//         ┌──────────────────┐
//         │ Priya Shah       │
//         │ ◎ Get help       │
//         │ ⇥ Sign out       │
//         └──────────────────┘
//   (P) Priya Shah
//
// (In the prototype, Sign out goes back to the owner.) The menu is fixed
// to the screen, beside the avatar, so the sidebar's scrolling can't clip
// it. Closes on a click outside, Escape (back to the avatar) or a pick.
//
// activeNav: App's open page, to light the row on Settings
// onNavigate(id): App's sidebar navigation
// ------------------------------------------------------------

export default function AccountMenu({ name: ownerName = 'Harish Neel', initial: ownerInitial = 'H', activeNav, onNavigate }) {
  const member = useMember();
  const name = member?.name ?? ownerName;
  const initial = member ? initials(member.name).charAt(0) || '?' : ownerInitial;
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

  // The owner: straight to Settings
  if (!member) {
    const on = activeNav === 'settings';
    return (
      <div className="acct">
        <button
          type="button"
          className={`acct__trigger ${on ? 'acct__trigger--on' : ''}`}
          aria-label={`${name}: Settings`}
          aria-current={on ? 'page' : undefined}
          title="Settings"
          onClick={() => onNavigate('settings')}
        >
          {face}
        </button>
      </div>
    );
  }

  return (
    <div className="acct" ref={wrapRef}>
      <button
        type="button"
        ref={triggerRef}
        className="acct__trigger"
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
          <p className="acct__name">{name}</p>
          <a
            role="menuitem"
            className="acct__item"
            href={`mailto:${SUPPORT_EMAIL}`}
            autoFocus
            onClick={() => close(false)}
          >
            <LifeBuoy size={16} aria-hidden="true" />
            Get help
          </a>
          <button
            type="button"
            role="menuitem"
            className="acct__item"
            onClick={() => {
              close(false);
              signOutMember();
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