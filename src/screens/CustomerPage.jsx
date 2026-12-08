import { useEffect, useMemo, useState } from 'react';
import { ArrowLeft, BookOpen, Ban, ChevronDown, Heart, MessageSquare } from 'lucide-react';
import { coursesOf, customerById, moneyOf, onCustomersChange, spentOf } from '../data/customers';
import { restoreAccess, revokeAccess } from '../data/revokedAccess';
import { onStudentChange, studentFor } from '../data/students';
import { onPostsChange, postsBy } from '../data/feedPosts';
import { refundOrder, refundableOf } from '../data/earnings';
import { loadSaved } from '../utils/storage';
import { whatsappHref } from '../utils/whatsapp';
import { initials } from '../utils/initials';
import { tintClass } from '../utils/tint';
import ConfirmDialog from '../components/ConfirmDialog';
import RowMenu from '../components/RowMenu';
import { RefundDialog } from './TransactionsTab';
import { useMoney } from './SalesShared';
import { CountryPill, CopyLine, StatusBadge } from './CustomerParts';
import './OfferingsHome.css'; // the page frame, panels and buttons, as on Cloud Storage
import './CloudStoragePage.css';
import './SalesPage.css'; // the refund pop-up, as in Sales
import './CustomersPage.css'; // the pill, copy lines and badges, shared with the list
import './CustomerPage.css';

// ------------------------------------------------------------
// One customer: opened from their row on Customers (CustomersPage.jsx).
//
//   ← All customers
//   (photo) Priya Sharma  ● Active                [WhatsApp] [Gmail]
//           [▭ INDIA]  Customer since 12 Nov 2026
//           Their bio, as they wrote it on My account
//   ┌────────────────┬────────────────┬──────────┬───────────────┐
//   │ EMAIL          │ PHONE          │ SPENT    │ CONTRACTS     │
//   │ priya@… ⧉      │ +91 98765… ⧉   │ ₹5,498   │ 3             │
//   │                │                │ $49      │               │
//   └────────────────┴────────────────┴──────────┴───────────────┘
//   Contracts 3
//     1:1 Mentorship          ₹4,999   ● Active    [Refund] [⋯]
//     Joined 6 Dec · 2 answers ▾                      ⋯ Revoke access
//       What would you like help with?
//       Planning a new home layout…
//     Free masterclass        Free     ● Active    [Revoke access]
//     Starter kit             ₹499     ● Revoked   [Give access back]
//   Posts 5                    (only when they've posted in the Feed)
//     [pic] Finished the first module today…
//           8 Dec · ♡ 24 · 💬 5
//     Show all 5
//   Courses they can open      (only when there are any)
//
// Answers: what they answered in the contract's questions at checkout.
// N answers under the line opens them right there; again closes them.
// Posts: what they've posted in the Feed (feedPosts.js), newest 3 first;
// Show all opens the rest. Each opens in the Feed once posts have pages.
// WhatsApp (green, as on a webinar's people) opens a chat with them;
// Gmail opens a new Gmail message to them, in a new tab.
// Spent: what they kept paid in each currency, never converted, one
// under the other, rupees first.
// Photo and bio: from their student account (students.js), matched by
// email or phone; they set both on My account. No photo: their initials.
// No bio: nothing.
// Refund: a paid checkout sign-up that Sales can still refund opens
// Sales' own pop-up (full or part); the refund takes its access away
// too. Then Revoke access moves into ⋯. A 1:1 call's or webinar's payment
// is refunded where it's cancelled or removed, so those lines have
// Revoke access only.
// Revoke access takes one contract away by hand (revokedAccess.js): no
// refund and no email. Its courses close, and once nothing is left they
// show as Revoked on the list. Give access back undoes it.
// A contract that ended any other way (refunded, cancelled, removed) has
// no action here: that's done where it was sold.
//
// id: the customer's id from customersOf(); onBack(): to the list
// ------------------------------------------------------------

const dayOf = (ms) =>
  ms ? new Date(ms).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' }) : '';

const KIND = { call: '1:1 call', webinar: 'Webinar' };

const ENDED = {
  refunded: { status: 'refunded', label: 'Refunded' },
  cancelled: { status: 'cancelled', label: 'Cancelled' },
  revoked: { status: 'revoked', label: 'Revoked' },
};

// Their student account, kept up to date as they change it
function useStudent(person) {
  const email = person?.email;
  const phone = person?.phone;
  const [student, setStudent] = useState(() => (person ? studentFor({ email, phone }) : null));
  useEffect(() => {
    const read = () => setStudent(email || phone ? studentFor({ email, phone }) : null);
    read();
    return onStudentChange(read);
  }, [email, phone]);
  return student;
}

// Their Feed posts, kept up to date
function usePosts(person) {
  const email = person?.email;
  const phone = person?.phone;
  const [posts, setPosts] = useState(() => (person ? postsBy({ email, phone }) : []));
  useEffect(() => {
    const read = () => setPosts(postsBy({ email, phone }));
    read();
    return onPostsChange(read);
  }, [email, phone]);
  return posts;
}

function useCustomer(id) {
  const [person, setPerson] = useState(() => customerById(id));
  useEffect(() => {
    setPerson(customerById(id));
    return onCustomersChange(() => setPerson(customerById(id)));
  }, [id]);
  return person;
}

export default function CustomerPage({ id, onBack }) {
  const p = useCustomer(id);
  const student = useStudent(p);
  const posts = usePosts(p);
  const [allPosts, setAllPosts] = useState(false);
  const [openAnswers, setOpenAnswers] = useState(() => new Set()); // contract ids
  const [revoking, setRevoking] = useState(null); // a contract line
  const [refunding, setRefunding] = useState(null); // an order from Sales
  const [menuFor, setMenuFor] = useState(null); // whose ⋯ is open (a contract id)
  const webinars = useMemo(() => {
    const { funnels } = loadSaved();
    return (Array.isArray(funnels) ? funnels : []).filter((f) => f?.type === 'webinar');
  }, []);
  const { orders, total } = useMoney(webinars);

  useEffect(() => {
    if (p) document.title = `${p.name || 'Customer'} · Customers`;
  }, [p]);

  const back = (
    <button type="button" className="cup__back" onClick={onBack}>
      <ArrowLeft size={16} aria-hidden="true" /> All customers
    </button>
  );

  if (!p) {
    return (
      <div className="oh cs cus cup">
        {back}
        <section className="oh__panel cup__gone">
          <h1 className="cup__gone-title">This customer isn’t here any more</h1>
        </section>
      </div>
    );
  }

  const name = p.name || p.email || p.phone;
  const first = (p.name || '').split(/\s+/)[0];
  const lines = linesOf(p).map((l) => ({ ...l, refund: refundOf(l, orders) }));
  const photo = student?.photo || null;
  const bio = student?.bio || '';
  const courses = coursesOf(p);
  const shownPosts = allPosts ? posts : posts.slice(0, 3);
  const toggleAnswers = (contractId) =>
    setOpenAnswers((was) => {
      const next = new Set(was);
      if (!next.delete(contractId)) next.add(contractId);
      return next;
    });
  const chat = p.phone ? whatsappHref(p.phone, first ? `Hi ${first}, ` : '') : null;
  const spent = spentOf(p);

  const revoke = () => {
    revokeAccess(revoking.contractId, p);
    setRevoking(null);
  };

  return (
    <div className="oh cs cus cup">
      {back}

      <header className="cup__head">
        <div className="cup__who">
          {photo ? (
            <img className="cup__photo" src={photo} alt="" />
          ) : (
            <span className={`cup__photo cup__photo--initials ${tintClass(p.id)}`} aria-hidden="true">
              {initials(p.name) || name.charAt(0).toUpperCase()}
            </span>
          )}
          <div className="cup__who-text">
            <div className="cup__title-row">
              <h1 className="oh__title cup__name">{name}</h1>
              <StatusBadge status={p.status} />
            </div>
            <div className="cup__meta">
              {p.country && <CountryPill country={p.country} />}
              <span>Customer since {dayOf(p.firstAt)}</span>
            </div>
            {bio && <p className="cup__bio">{bio}</p>}
          </div>
        </div>
        <div className="cup__reach">
          {chat && (
            <a className="oh__edit cup__wa" href={chat} target="_blank" rel="noopener noreferrer">
              <WhatsAppIcon /> WhatsApp
            </a>
          )}
          {p.email && (
            <a
              className="oh__edit"
              href={`https://mail.google.com/mail/?view=cm&fs=1&to=${encodeURIComponent(p.email)}`}
              target="_blank"
              rel="noopener noreferrer"
            >
              <GmailIcon /> Gmail
            </a>
          )}
        </div>
      </header>

      <section className="oh__panel cup__facts" aria-label="Details">
        <Fact label="Email">{p.email ? <CopyLine text={p.email} what="email" /> : <span className="cup__none">None</span>}</Fact>
        <Fact label="Phone">
          {p.phone ? <CopyLine text={p.phone} what="phone number" phone /> : <span className="cup__none">None</span>}
        </Fact>
        <Fact label="Spent">
          {spent.length > 0 ? (
            spent.map((x) => (
              <span key={x.currency} className="cup__big">
                {moneyOf(x.amount, x.currency)}
              </span>
            ))
          ) : (
            <span className="cup__big">{p.joins.some((j) => j.paid > 0) ? moneyOf(0) : 'Free'}</span>
          )}
        </Fact>
        <Fact label="Contracts">
          <span className="cup__big">{lines.length}</span>
        </Fact>
      </section>

      <section className="oh__panel" aria-labelledby="cup-contracts">
        <div className="oh__panel-head">
          <h2 className="oh__panel-title" id="cup-contracts">
            Contracts <span className="oh__count">{lines.length}</span>
          </h2>
        </div>
        <ul className="cup__list">
          {lines.map((l) => (
            <ContractLine
              key={l.contractId}
              line={l}
              answersOpen={openAnswers.has(l.contractId)}
              onAnswers={() => toggleAnswers(l.contractId)}
              menuOpen={menuFor === l.contractId}
              onMenu={(open) => setMenuFor(open ? l.contractId : null)}
              onRefund={() => setRefunding(l.refund)}
              onRevoke={() => {
                setMenuFor(null);
                setRevoking(l);
              }}
              onRestore={() => restoreAccess(l.contractId, p)}
            />
          ))}
        </ul>
      </section>

      {posts.length > 0 && (
        <section className="oh__panel" aria-labelledby="cup-posts">
          <div className="oh__panel-head">
            <h2 className="oh__panel-title" id="cup-posts">
              Posts <span className="oh__count">{posts.length}</span>
            </h2>
          </div>
          <ul className="cup__list">
            {shownPosts.map((post) => (
              <Post key={post.id} post={post} />
            ))}
          </ul>
          {posts.length > 3 && (
            <button type="button" className="cup__more" aria-expanded={allPosts} onClick={() => setAllPosts((o) => !o)}>
              {allPosts ? 'Show fewer' : `Show all ${posts.length}`}
            </button>
          )}
        </section>
      )}

      {courses.length > 0 && (
        <section className="oh__panel" aria-labelledby="cup-courses">
          <div className="oh__panel-head">
            <h2 className="oh__panel-title" id="cup-courses">
              Courses they can open <span className="oh__count">{courses.length}</span>
            </h2>
          </div>
          <ul className="cup__list">
            {courses.map((c) => (
              <li key={c.id} className="cup__course">
                <span className="cup__course-icon" aria-hidden="true">
                  <BookOpen size={16} />
                </span>
                {c.title || 'Untitled course'}
              </li>
            ))}
          </ul>
        </section>
      )}

      {refunding && (
        <RefundDialog
          order={refunding}
          balance={total}
          onCancel={() => setRefunding(null)}
          onConfirm={(minor) => {
            refundOrder(refunding.id, minor, { webinars });
            setRefunding(null);
          }}
        />
      )}

      {revoking && (
        <ConfirmDialog
          title={`Revoke access to ${revoking.title}?`}
          confirmLabel="Revoke access"
          danger
          onCancel={() => setRevoking(null)}
          onConfirm={revoke}
        >
          <p>
            {first || 'They'} won’t be able to open anything this contract gives, including its courses. There’s no refund
            and no email.
          </p>
        </ConfirmDialog>
      )}
    </div>
  );
}

// WhatsApp's mark as a line icon (Tabler's brand-whatsapp, MIT), as in
// BookingDrawer.jsx
function WhatsAppIcon({ size = 17 }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="M3 21l1.65-3.8a9 9 0 1 1 3.4 2.9l-5.05 .9" />
      <path d="M9 10a.5 .5 0 0 0 1 0V9a.5 .5 0 0 0-1 0v1a5 5 0 0 0 5 5h1a.5 .5 0 0 0 0-1h-1a.5 .5 0 0 0 0 1" />
    </svg>
  );
}

// Gmail's mark, in its own colours
function GmailIcon({ size = 17 }) {
  return (
    <svg width={size} height={Math.round(size * 0.75)} viewBox="52 42 88 66" aria-hidden="true">
      <path fill="#4285f4" d="M58 108h14V74L52 59v43c0 3.32 2.69 6 6 6" />
      <path fill="#34a853" d="M120 108h14c3.32 0 6-2.69 6-6V59l-20 15" />
      <path fill="#fbbc04" d="M120 48v26l20-15v-8c0-7.42-8.47-11.65-14.4-7.2" />
      <path fill="#ea4335" d="M72 74V48l24 18 24-18v26L96 92" />
      <path fill="#c5221f" d="M52 51v8l20 15V48l-5.6-4.2c-5.94-4.45-14.4-.22-14.4 7.2" />
    </svg>
  );
}

function Fact({ label, children }) {
  return (
    <div className="cup__fact">
      <p className="cup__fact-label">{label}</p>
      <div className="cup__fact-value">{children}</div>
    </div>
  );
}

// One line per contract, newest first. Several sign-ups on one contract
// (two bookings of the same call) add up: what they paid, and the line
// is live while any of them is.
function linesOf(person) {
  const by = new Map();
  person.joins.forEach((j) => {
    const line = by.get(j.contractId);
    if (!line) {
      by.set(j.contractId, { ...j, firstAt: j.at, answers: [...j.answers ?? []], live: !j.ended, ends: [j] });
      return;
    }
    line.firstAt = Math.min(line.firstAt, j.at);
    if (line.currency === j.currency) {
      line.paid += j.paid;
      line.refunded += j.refunded;
    }
    if (!line.answers.length && j.answers?.length) line.answers = [...j.answers];
    line.live = line.live || !j.ended;
    line.ends.push(j);
  });
  return [...by.values()].map((l) => ({
    ...l,
    // Live wins; otherwise what ended the newest one
    ended: l.live ? null : l.ends[0].ended,
    endedAt: l.live ? null : l.ends[0].endedAt,
  }));
}

// The Sales order a line's Refund refunds: its newest paid checkout
// sign-up that's still live, if Sales can still refund it. Or null.
function refundOf(line, orders) {
  const j = line.ends.find((x) => x.source === 'checkout' && !x.ended && x.paid > 0);
  if (!j) return null;
  const order = orders.find((o) => o.id === `sale-${j.ref}`);
  return order && refundableOf(order) > 0 ? order : null;
}

// One Feed post: a picture if it has one, its first lines, when, and how
// people took to it
function Post({ post }) {
  const body = (
    <>
      {post.photo && <img className="cup__post-photo" src={post.photo} alt="" />}
      <div className="cup__post-text">
        <p className="cup__post-body">{post.text}</p>
        <p className="cup__post-meta">
          <span>{dayOf(post.at)}</span>
          <span className="cup__post-stat">
            <Heart size={13} aria-hidden="true" /> {post.likes}
            <span className="oh__sr-only"> likes</span>
          </span>
          <span className="cup__post-stat">
            <MessageSquare size={13} aria-hidden="true" /> {post.comments}
            <span className="oh__sr-only"> comments</span>
          </span>
        </p>
      </div>
    </>
  );
  return (
    <li className="cup__post">
      {post.href ? (
        <a className="cup__post-in cup__post-in--link" href={post.href}>
          {body}
        </a>
      ) : (
        <div className="cup__post-in">{body}</div>
      )}
    </li>
  );
}

function ContractLine({ line: l, answersOpen, onAnswers, menuOpen, onMenu, onRefund, onRevoke, onRestore }) {
  const ended = l.ended ? ENDED[l.ended] : null;
  const n = l.answers.length;
  const qaId = `cup-qa-${l.contractId}`;
  const sub = [KIND[l.kind], `Joined ${dayOf(l.firstAt)}`, ended && l.endedAt && `${ended.label} ${dayOf(l.endedAt)}`]
    .filter(Boolean)
    .join(' · ');

  return (
    <li className={`cup__line ${ended ? 'cup__line--ended' : ''}`}>
      <div className="cup__line-text">
        <p className="cup__line-title">{l.title}</p>
        <p className="cup__line-sub">
          {sub}
          {n > 0 && (
            <>
              {' · '}
              <button
                type="button"
                className={`cup__answers-toggle ${answersOpen ? 'cup__answers-toggle--open' : ''}`}
                aria-expanded={answersOpen}
                aria-controls={qaId}
                onClick={onAnswers}
              >
                {n === 1 ? '1 answer' : `${n} answers`}
                <ChevronDown size={14} aria-hidden="true" />
              </button>
            </>
          )}
        </p>
      </div>

      <p className="cup__line-paid">
        {l.paid > 0 ? (
          <>
            {moneyOf(l.paid, l.currency)}
            {l.refunded > 0 && <span className="cup__line-refund">{moneyOf(l.refunded, l.currency)} refunded</span>}
          </>
        ) : (
          'Free'
        )}
      </p>

      <div className="cup__line-status">
        <StatusBadge status={ended?.status ?? 'active'} label={ended?.label} />
      </div>

      <div className="cup__line-action">
        {!ended && l.refund ? (
          <>
            <button type="button" className="cup__act" onClick={onRefund}>
              Refund
            </button>
            <RowMenu
              title={`More for ${l.title}`}
              open={menuOpen}
              onOpenChange={onMenu}
              items={[{ label: 'Revoke access', icon: Ban, danger: true, onSelect: onRevoke }]}
            />
          </>
        ) : !ended ? (
          <button type="button" className="cup__act cup__act--danger" onClick={onRevoke}>
            Revoke access
          </button>
        ) : (
          l.ended === 'revoked' && (
            <button type="button" className="cup__act" onClick={onRestore}>
              Give access back
            </button>
          )
        )}
      </div>

      {n > 0 && answersOpen && (
        <dl className="cup__qa cup__line-qa" id={qaId}>
          {l.answers.map((a, i) => (
            <div key={i} className="cup__qa-item">
              <dt>{a.question}</dt>
              <dd>{a.answer}</dd>
            </div>
          ))}
        </dl>
      )}
    </li>
  );
}
