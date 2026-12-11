import { useLayoutEffect, useState } from 'react';
import { LifeBuoy, LogOut, Settings } from 'lucide-react';
import { usePanel } from './DatePicker';
import { SUPPORT_EMAIL } from '../data/metaSignup';
import { signOutCoach } from '../data/coachAccount';
import { signOutMember, useMember } from '../data/team';
import { initials } from '../utils/initials';
import './AccountMenu.css';

// ------------------------------------------------------------
// Who's signed in, at the foot of the sidebar (AppLayout.jsx). Collapsed
// it's their initial; opened, their name too.
//
// A click opens a small menu above it. The owner's has Settings too (its
// one way in), and their row is lit while Settings is open:
//
//         ┌──────────────────┐
//         │ Harish Neel      │
//         │ ⚙ Settings       │  (the owner only)
//         │ ◎ Get help       │
//         │ ⇥ Sign out       │
//         └──────────────────┘
//   (H) Harish Neel
//
// The owner's Sign out really signs them out: the log in opens, saying
// so (CoachLogin.jsx). A team member (data/team.js) has no Settings: it's
// the owner's alone. Their Sign out goes back to the owner in the
// prototype (or to the log in, if the owner's signed out). The menu is fixed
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
          <p className="acct__name">{name}</p>
          {!member && (
            <button
              type="button"
              role="menuitem"
              className="acct__item"
              autoFocus
              onClick={() => {
                close(false);
                onNavigate('settings');
              }}
            >
              <Settings size={16} aria-hidden="true" />
              Settings
            </button>
          )}
          <a
            role="menuitem"
            className="acct__item"
            href={`mailto:${SUPPORT_EMAIL}`}
            autoFocus={Boolean(member)}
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
              if (member) {
                signOutMember();
                return;
              }
              // The owner: really signed out, back to the log in
              signOutCoach();
              window.location.assign('/login?signed-out=1');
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