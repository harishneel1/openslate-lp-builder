import { useEffect, useState } from 'react';
import { DASHBOARD_URL } from '../data/coachLogin';
import { Check, Copy, Pencil, Plus, Search, Trash2 } from 'lucide-react';
import Drawer from '../components/Drawer';
import ConfirmDialog from '../components/ConfirmDialog';
import RowMenu from '../components/RowMenu';
import { useToast } from '../components/Toast';
import { copyText } from '../utils/copyText';
import { initials } from '../utils/initials';
import { showPhone } from '../data/students';
import {
  EMAIL,
  NAME_MAX,
  OWNER,
  ROLES,
  deleteMember,
  emailOnTeam,
  hasSampleTeam,
  phoneOnTeam,
  roleLabel,
  signInMember,
  validPhone,
  loadTeam,
  onTeamChange,
  saveMember,
  teamDemo,
} from '../data/team';
import './CouponsPage.css'; // the drawer's fields, pills and buttons, as a coupon's
import './TeamSettings.css';

// ------------------------------------------------------------
// Settings → Team: the people the coach lets into their dashboard
// (data/team.js). Only the owner sees this page.
//
//   Team 5                                          [+ Add member]
//   [Search name, email or phone]            (from 10 people on)
//   Member              Contact                         Added
//   (HN) Harish Neel    harish.neel@gmail.com ⧉
//        Owner          +91 98765 43210 ⧉
//   (RK) Ramakoti       ramakoti@example.com ⧉          28 Oct   ⋯
//        Admin          +91 99592 18528 ⧉
//
// The owner (the coach) is always first, in an orange Owner badge, with
// no ⋯: they can't be edited or deleted here. Everyone else shows their
// role (Admin, grey). No invite: once added, they just sign in with
// their number (data/team.js). ⋯: Edit, Delete.
// Add member and Edit open the same drawer: name, mobile number (+91
// only), role, and email (optional). A fixed note under them says what
// happens to someone who's already a student.
// ------------------------------------------------------------

const SEARCH_FROM = 10;
const THIS_YEAR = new Date().getFullYear();
const dayOf = (ms) =>
  new Date(ms).toLocaleDateString('en-GB', {
    day: 'numeric',
    month: 'short',
    ...(new Date(ms).getFullYear() === THIS_YEAR ? {} : { year: 'numeric' }),
  });

function useTeam() {
  const [list, setList] = useState(loadTeam);
  useEffect(() => onTeamChange(() => setList(loadTeam())), []);
  return list;
}

export default function TeamSettings() {
  const team = useTeam();
  const [query, setQuery] = useState('');
  const [editing, setEditing] = useState(null); // a member, 'new', or null
  const [deleting, setDeleting] = useState(null);
  const [menu, setMenu] = useState(null); // whose ⋯ is open
  const [toast, tell] = useToast();

  const q = query.trim().toLowerCase();
  // The owner first, then the team
  const everyone = [{ ...OWNER, id: 'owner', owner: true }, ...team];
  const searching = everyone.length >= SEARCH_FROM;
  const shown = searching && q
    ? everyone.filter(
        (m) =>
          m.name.toLowerCase().includes(q) ||
          (m.email ?? '').includes(q) ||
          (/\d/.test(q) && m.phone.replace(/\D/g, '').includes(q.replace(/\D/g, ''))),
      )
    : everyone;

  const onSaved = (member, isNew) => {
    setEditing(null);
    tell(isNew ? `${member.name} added. They can sign in with ${showPhone(member.phone)}` : 'Changes saved');
  };

  const confirmDelete = () => {
    const who = deleting;
    setDeleting(null);
    if (deleteMember(who.id)) tell(`${who.name} deleted`);
    else tell('We couldn’t delete them just now. Try again.', 'error');
  };

  return (
    <>
      <div className="oh__panel-head oh__panel-head--split team__head">
        <h2 className="oh__panel-title">
          Team <span className="oh__count">{everyone.length}</span>
        </h2>
        <button type="button" className="team__add" onClick={() => setEditing('new')}>
          <Plus size={16} strokeWidth={2.5} aria-hidden="true" /> Add member
        </button>
      </div>

      {searching && (
        <div className="team__tools">
          <label className="team__search">
            <Search size={16} aria-hidden="true" />
            <span className="oh__sr-only">Search team</span>
            <input
              type="search"
              value={query}
              placeholder="Search name, email or phone"
              onChange={(e) => setQuery(e.target.value)}
              onKeyDown={(e) => e.key === 'Escape' && setQuery('')}
            />
          </label>
        </div>
      )}

      {shown.length === 0 ? (
        <div className="team__empty">
          <h3 className="team__empty-title">No one matches “{query.trim()}”</h3>
        </div>
      ) : (
        <>
          <div className="team-row team__cols" aria-hidden="true">
            <span>Member</span>
            <span>Contact</span>
            <span>Added</span>
            <span />
          </div>
          <ul className="team__list">
            {shown.map((m) => (
              <MemberRow
                key={m.id}
                member={m}
                menuOpen={menu === m.id}
                onMenu={(open) => setMenu(open ? m.id : null)}
                onEdit={() => {
                  setMenu(null);
                  setEditing(m);
                }}
                onDelete={() => {
                  setMenu(null);
                  setDeleting(m);
                }}
              />
            ))}
          </ul>
        </>
      )}

      {editing && (
        <MemberDrawer member={editing === 'new' ? null : editing} onClose={() => setEditing(null)} onSaved={onSaved} />
      )}

      {deleting && (
        <ConfirmDialog
          title={`Delete ${deleting.name}?`}
          confirmLabel="Delete"
          danger
          onCancel={() => setDeleting(null)}
          onConfirm={confirmDelete}
        >
          <p>They lose access right away. Their messages in rooms stay.</p>
        </ConfirmDialog>
      )}

      {toast}
    </>
  );
}

// ---------- One member ----------
function MemberRow({ member: m, menuOpen, onMenu, onEdit, onDelete }) {
  return (
    <li className="team-row">
      <div className="team-row__who">
        <span className="team-row__face" aria-hidden="true">
          {initials(m.name) || '?'}
        </span>
        <span className="team-row__name-wrap">
          <span className="team-row__name">{m.name}</span>
          <span className={`team-row__role ${m.owner ? 'team-row__role--owner' : ''}`}>{roleLabel(m)}</span>
        </span>
      </div>

      <div className="team-row__contact">
        <span className="oh__sr-only">Contact: </span>
        {m.phone && <CopyLine text={showPhone(m.phone)} what="phone number" />}
        {m.email && <CopyLine text={m.email} what="email" />}
      </div>

      <p className="team-row__added">
        {!m.owner && (
          <>
            <span className="oh__sr-only">Added </span>
            {dayOf(m.createdAt)}
          </>
        )}
      </p>

      {m.owner ? (
        <span />
      ) : (
        <RowMenu
          title={m.name}
          open={menuOpen}
          onOpenChange={onMenu}
          items={[
            { label: 'Edit', icon: Pencil, onSelect: onEdit },
            { label: 'Delete', icon: Trash2, danger: true, onSelect: onDelete },
          ]}
        />
      )}
    </li>
  );
}

// An email or phone number, with a button that copies it; a tick once copied
function CopyLine({ text, what }) {
  const [copied, setCopied] = useState(false);
  useEffect(() => {
    if (!copied) return undefined;
    const t = setTimeout(() => setCopied(false), 1500);
    return () => clearTimeout(t);
  }, [copied]);

  return (
    <span className="team-line">
      <span className="team-line__text">{text}</span>
      <button
        type="button"
        className={`team-line__copy ${copied ? 'team-line__copy--done' : ''}`}
        onClick={async () => setCopied(await copyText(text))}
        aria-label={copied ? 'Copied' : `Copy ${what}`}
      >
        {copied ? <Check size={14} strokeWidth={2.75} aria-hidden="true" /> : <Copy size={14} aria-hidden="true" />}
      </button>
    </span>
  );
}

// ---------- Add member, Edit ----------
// Name, mobile number (+91 only) and role are needed; email is optional,
// for signing in with an OTP to it instead. No invite is sent.
const nationalOf = (phone) => String(phone ?? '').replace(/\D/g, '').slice(-10);

function MemberDrawer({ member, onClose, onSaved }) {
  const isNew = !member;
  const [f, setF] = useState(() => ({
    name: member?.name ?? '',
    phone: member ? showPhone(member.phone).replace(/^\+91 /, '') : '',
    email: member?.email ?? '',
    role: member?.role ?? ROLES[0].id,
  }));
  const [errors, setErrors] = useState({});
  const set = (k, v) => {
    setF((o) => ({ ...o, [k]: v }));
    setErrors((e) => ({ ...e, [k]: null, form: null }));
  };

  const email = f.email.trim();
  const phoneOk = validPhone(f.phone);
  const emailOk = EMAIL.test(email);

  const save = () => {
    const found = {};
    if (!f.name.trim()) found.name = 'Enter their name.';
    if (!phoneOk) found.phone = 'Enter a 10-digit Indian mobile number.';
    else if (nationalOf(f.phone) === nationalOf(OWNER.phone)) found.phone = 'That’s your own number.';
    else if (phoneOnTeam(f.phone, member?.id)) found.phone = 'Already on your team.';
    if (!email) {
      found.email = 'Enter their email.';
    } else if (!emailOk) found.email = 'Enter a valid email.';
    else if (email.toLowerCase() === OWNER.email) found.email = 'That’s your own email.';
    else if (emailOnTeam(email, member?.id)) found.email = 'Already on your team.';


    setErrors(found);

    const first = Object.keys(found)[0];
    if (first) {
      document.getElementById(`team-${first}`)?.focus();
      return;
    }
    const saved = saveMember({ id: member?.id ?? null, name: f.name, phone: f.phone, email, role: f.role });
    if (!saved) {
      setErrors({ form: 'We couldn’t save it just now. Try again.' });
      return;
    }
    onSaved(saved, isNew);
  };

  return (
    <Drawer
      className="cpn-drawer team-drawer"
      title={isNew ? 'Add member' : `Edit ${member.name}`}
      onClose={onClose}
      footer={
        <div className="cpn-drawer__foot">
          {errors.form && (
            <p className="cpn-field__error" role="alert">
              {errors.form}
            </p>
          )}
          <button type="button" className="ct-btn ct-btn--quiet" onClick={onClose}>
            Cancel
          </button>
          <button type="button" className="ct-btn ct-btn--primary" onClick={save}>
            {isNew ? 'Add member' : 'Save changes'}
          </button>
        </div>
      }
    >
      <div className="cpn-form">
        <Field id="name" label="Name" error={errors.name}>
          <input
            id="team-name"
            className="cpn-input"
            value={f.name}
            maxLength={NAME_MAX}
            autoComplete="off"
            onChange={(e) => set('name', e.target.value)}
            aria-invalid={Boolean(errors.name)}
          />
        </Field>

        <Field id="phone" label="Mobile number" error={errors.phone}>
          {/* One box, +91 inside it, as the sign-in's */}
          <label className="cpn-input team-phone">
            <span className="team-phone__code">+91</span>
            <input
              id="team-phone"
              type="tel"
              inputMode="numeric"
              maxLength={14}
              value={f.phone}
              placeholder="98765 43210"
              autoComplete="off"
              onChange={(e) => set('phone', e.target.value.replace(/[^\d ]/g, ''))}
              aria-invalid={Boolean(errors.phone)}
            />
          </label>
        </Field>

        <Field id="role" label="Role">
          <select id="team-role" className="cpn-input" value={f.role} onChange={(e) => set('role', e.target.value)}>
            {ROLES.map((r) => (
              <option key={r.id} value={r.id}>
                {r.label}
              </option>
            ))}
          </select>
          <p className="team-drawer__hint">{ROLES.find((r) => r.id === f.role)?.note}</p>
        </Field>

        <Field id="email" label="Email" error={errors.email}>
          <input
            id="team-email"
            className="cpn-input"
            type="email"
            value={f.email}
            placeholder="name@example.com"
            autoComplete="off"
            onChange={(e) => set('email', e.target.value)}
            aria-invalid={Boolean(errors.email)}
          />
        </Field>

        {/* Always shown, rather than looking the person up */}
        <p className="team-drawer__note">
         Already your student? Their student account becomes an admin account.
        </p>
      </div>
    </Drawer>
  );
}

function Field({ id, label, error, children }) {
  return (
    <div className="cpn-field">
      <label className="cpn-field__label" htmlFor={`team-${id}`}>
        {label}
      </label>
      {children}
      {error && (
        <p className="cpn-field__error" role="alert">
          {error}
        </p>
      )}
    </div>
  );
}

// ---------- Prototype controls: not part of the product ----------
export function TeamControlRows() {
  const team = useTeam();
  const samples = hasSampleTeam();
  return (
    <>
    <div className="proto__row">
      <span className="proto__label">Team</span>
      <div className="proto__controls">
        <button type="button" className="proto__btn" disabled={samples} onClick={teamDemo.addSamples}>
          Add sample members
        </button>
        <button type="button" className="proto__btn" disabled={team.length === 0} onClick={teamDemo.clear}>
          Clear team
        </button>
      </div>
    </div>
    {team.length > 0 && (
      <div className="proto__row">
        <span className="proto__label">Sign in as</span>
        <div className="proto__controls">
          {team.map((m) => (
            <button
              key={m.id}
              type="button"
              className="proto__btn"
              onClick={() => signInMember(m.id) && window.location.assign(DASHBOARD_URL)}
            >
              {m.name}
            </button>
          ))}
          <p className="proto__note">
            A shortcut for signing in with their number on the academy sign-in (/web/courses), which does the same.
          </p>
        </div>
      </div>
    )}
    </>
  );
}
