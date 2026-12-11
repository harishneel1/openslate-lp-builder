import { useEffect, useMemo, useState } from 'react';
import { ArrowLeft, BookOpen, ChevronDown, Heart, MessageSquare } from 'lucide-react';
import { coursesOf, customerById, moneyOf, onCustomersChange, spentOf } from '../data/customers';
import { revokeAccess } from '../data/revokedAccess';
import { removeOne } from '../data/webinarSignups';
import { useMember } from '../data/team';
import { onStudentChange, studentFor } from '../data/students';
import { onPostsChange, postsBy } from '../data/feedPosts';
import { setBlocked } from '../data/feed';
import { moneyIn, refundOrder, refundableOf } from '../data/earnings';
import { loadSaved } from '../utils/storage';
import { whatsappHref } from '../utils/whatsapp';
import { initials } from '../utils/initials';
import { tintClass } from '../utils/tint';
import ConfirmDialog from '../components/ConfirmDialog';
import { useMoney } from './SalesShared';
import RefundAmount, { useRefundAmount } from './RefundAmount';
import { BlockedBadge, CountryPill, CopyLine, StatusBadge, isBlockedIn, useBlockedKeys } from './CustomerParts';
import './OfferingsHome.css'; // the page frame, panels and buttons, as on Cloud Storage
import './CloudStoragePage.css';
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
//     1:1 Mentorship          ₹4,999   ● Active    [Remove access]
//     Joined 6 Dec · 2 answers ▾
//       What would you like help with?
//       Planning a new home layout…
//     Free masterclass        Free     ● Active    [Remove access]
//     Starter kit             ₹499     ● Removed
//     Joined 2 Dec · Removed 5 Dec · Refunded ₹499
//   Feed
//     Can post and comment             [Block from posting & commenting]
//   Posts 5                    (only when they've posted in the Feed)
//     [pic] Finished the first module today…
//           8 Dec · ♡ 24 · 💬 5
//     Show all 5
//   Courses they can open      (only when there are any)
//
// Feed: blocked from posting and commenting, or not (data/feed.js), the
// same block as on their card in the Feed. Block asks first; Unblock
// happens at once. Blocked: "Blocked" in red over "Can't post or
// comment" here, and "Can't post or comment" as a badge beside their
// status at the top. The owner's alone: a team member sees the state,
// with no button.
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
// Two states: Active and Removed, however it ended. A refund is a detail
// under the line, never a status.
// Remove access, the one action: takes that contract away
// (revokedAccess.js), and takes them out of a webinar's people too. No
// email. Its courses close. A paid line that Sales can still refund asks
// "Also refund them": ticked, it opens the same refund picker as Sales
// (RefundAmount.jsx: full or part of it). The owner's alone, as
// everywhere. There's no undo: they join again through the contract's link.
//
// id: the customer's id from customersOf(); onBack(): to the list
// ------------------------------------------------------------

const dayOf = (ms) =>
  ms ? new Date(ms).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' }) : '';

const KIND = { call: '1:1 call', webinar: 'Webinar' };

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
  const [removing, setRemoving] = useState(null); // a contract line
  const [blocking, setBlocking] = useState(false); // asking before Block
  const blockedKeys = useBlockedKeys();
  const member = useMember();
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
  const blocked = isBlockedIn(blockedKeys, p);
  const coach = { kind: 'creator', id: 'creator' };
  const block = () => {
    setBlocking(false);
    setBlocked(p, true, coach);
  };

  // minor: also refund the line's order this much (full or part, in its
  // currency's minor units), or null for no refund
  const remove = (minor) => {
    const l = removing;
    const order = minor ? l.refund : null;
    revokeAccess(l.contractId, p);
    // A webinar's people show them as removed too (and its refund is kept there)
    l.ends
      .filter((j) => j.source === 'webinar' && !j.ended)
      .forEach((j) => removeOne(j.webinarId, j.ref, { refund: order?.id === `sale-${j.ref}` ? minor / 100 : false }));
    if (order && order.source !== 'signup') refundOrder(order.id, minor, { webinars });
    setRemoving(null);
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
              {blocked && <BlockedBadge />}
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
              onRemove={() => setRemoving(l)}
            />
          ))}
        </ul>
      </section>

      <section className="oh__panel" aria-labelledby="cup-feed">
        <div className="oh__panel-head">
          <h2 className="oh__panel-title" id="cup-feed">
            Feed
          </h2>
        </div>
        <div className={`cup__feed ${blocked ? 'cup__feed--blocked' : ''}`}>
          <div>
            <p className="cup__feed-state">{blocked ? 'Blocked' : 'Can post and comment'}</p>
            {blocked && <p className="cup__feed-sub">Can’t post or comment. They can still see posts, react and message you.</p>}
          </div>
          {!member &&
            (blocked ? (
              <button type="button" className="cup__act" onClick={() => setBlocked(p, false, coach)}>
                Unblock
              </button>
            ) : (
              <button type="button" className="cup__act cup__act--danger" onClick={() => setBlocking(true)}>
                Block from posting &amp; commenting
              </button>
            ))}
        </div>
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

      {blocking && (
        <ConfirmDialog
          title={`Block ${first || name} from posting and commenting?`}
          confirmLabel="Block"
          danger
          onCancel={() => setBlocking(false)}
          onConfirm={block}
        >
          {first || name} won’t be able to post or comment, even on their own posts. {first || name} can still see posts, react and
          message you.
        </ConfirmDialog>
      )}

      {removing && (
        <RemoveAccessDialog
          key={removing.contractId}
          line={removing}
          order={member ? null : removing.refund}
          balance={total}
          onCancel={() => setRemoving(null)}
          onRemove={remove}
        />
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

// The Sales order Remove access can also refund: the line's newest paid
// sign-up that still gives access, if Sales can still refund it. Or null.
function refundOf(line, orders) {
  const j = line.ends.find((x) => !x.ended && x.paid > 0);
  if (!j) return null;
  const order = orders.find((o) => o.id === `sale-${j.ref}`);
  return order && refundableOf(order) > 0 ? order : null;
}

// Remove access to Mentorship?
//   They'll need to join again to get access.
//   ☐ Also refund them               (a paid line Sales can refund)
//      [ Full refund | Part of it ]  (once ticked: RefundAmount.jsx,
//      ₹ [ 200 ]                      the same picker as Sales' refund)
//      ₹200 comes out of your balance.
//      They usually get it back in 5 to 7 working days.
//                 [Go back] [Remove access]  →  [Remove and refund ₹200]
// order: what Also refund refunds, or null for no refund on offer
// onRemove(minor): minor is the refund (in the order's currency's minor
//   units), or null for no refund
// "Remove and refund ₹200", or without the amount while it's wrong
const refundLabel = (refund, order) =>
  refund.problem ? 'Remove and refund' : `Remove and refund ${moneyIn(refund.minor, order.currency)}`;

function RemoveAccessDialog({ line, order, balance, onCancel, onRemove }) {
  const [also, setAlso] = useState(false);
  const refund = useRefundAmount(order, balance);
  const refunding = Boolean(order) && also;
  const confirm = () => {
    if (!refunding) onRemove(null);
    else if (refund.check()) onRemove(refund.minor);
  };

  return (
    <ConfirmDialog
      title={`Remove access to ${line.title}?`}
      confirmLabel={refunding ? refundLabel(refund, order) : 'Remove access'}
      cancelLabel="Go back"
      danger
      stayOpen
      confirmDisabled={refunding && Boolean(refund.problem)}
      onCancel={onCancel}
      onConfirm={confirm}
    >
      <p>They’ll need to join again to get access.</p>
      {order && (
        <label className="cup__refund-check">
          <input type="checkbox" checked={also} onChange={(e) => setAlso(e.target.checked)} />
          Also refund them
        </label>
      )}
      {refunding && (
        <div className="cup__refund-amount">
          <RefundAmount refund={refund} onEnter={confirm} hideAccess />
        </div>
      )}
    </ConfirmDialog>
  );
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

function ContractLine({ line: l, answersOpen, onAnswers, onRemove }) {
  const n = l.answers.length;
  const qaId = `cup-qa-${l.contractId}`;
  const sub = [
    KIND[l.kind],
    `Joined ${dayOf(l.firstAt)}`,
    l.ended && l.endedAt && `Removed ${dayOf(l.endedAt)}`,
    l.refunded > 0 && `Refunded ${moneyOf(l.refunded, l.currency)}`,
  ]
    .filter(Boolean)
    .join(' · ');

  return (
    <li className={`cup__line ${l.ended ? 'cup__line--ended' : ''}`}>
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

      <p className="cup__line-paid">{l.paid > 0 ? moneyOf(l.paid, l.currency) : 'Free'}</p>

      <div className="cup__line-status">
        <StatusBadge status={l.ended ? 'removed' : 'active'} />
      </div>

      <div className="cup__line-action">
        {!l.ended && (
          <button type="button" className="cup__act cup__act--danger" onClick={onRemove}>
            Remove access
          </button>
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
