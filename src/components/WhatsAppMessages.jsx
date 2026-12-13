import { Fragment, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { ChevronLeft, ChevronRight, ExternalLink, Eye, MessageCircle, Reply } from 'lucide-react';
import Drawer from './Drawer';
import { MOCK_MESSAGE_REJECTION, messageStatus } from '../data/whatsappConnection';
import {
  AUTO_REPLY,
  BUTTONS,
  MESSAGES,
  WHATSAPP_SWITCHES_EVENT,
  isReply,
  setSwitch,
  switchesOf,
} from '../data/whatsappMessages';
import { messageFor, setChoice, useChoices, useTemplates } from '../data/whatsappTemplates';
import WhatsAppTemplatePicker from './WhatsAppTemplatePicker';
import { initials } from '../utils/initials';
import '../screens/WebinarReminders.css'; // the rows, switch and icon button, as for the emails
import './WhatsAppTab.css';

// ------------------------------------------------------------
// The WhatsApp reminders of one webinar session or call, once a number
// is connected (WhatsAppTab.jsx). Laid out like the email list, with
// Meta's review under each name while it matters:
//
//   WhatsApp reminders
//
//   Message                                          On    View
//   24 hours before                                [●━]     👁
//   Sends call_24h_reminder [Not approved] Change
//
// Its state is a badge on that same line, explained on hover (Meta's
// reason, for one it turned down): Not approved, In review, or Paused.
// An approved message has no badge. A switched-off one is greyed and only
// shows Not approved (switching it on wouldn't send it).
//
// Under each name, the template it sends, and Change: our default, or
// any of the coach's approved templates for this product, picked for this
// webinar session or call (WhatsAppTemplatePicker.jsx). If a picked one is
// deleted, ours goes again and the row says so until they pick again. The
// same when one was picked for a message we no longer send (a call's
// 1 hour before, now 2 hours before): ours goes, and the row says why.
//
//   24 hours before                                 [●━]     👁
//   Sends discovery_call_24h_reminder · Change
//
// View opens the message as a student sees it on WhatsApp, with example
// details, and why Meta said no if it did.
//
// connection: the connected (or lost) number
// kind: 'call' | 'webinar' | 'class'
// offering: whose switches ('call:<id>', 'webinar:<id>' or 'class:<id>')
// offDefaults: messages that start off (a repeating class's 24 hours before)
// offeringName: the call's or webinar's name, for the preview
// links: where the preview's buttons lead: { meetingLink, callId } for a
//        call, { webinarId } for a webinar, { batchId } for a class
// ------------------------------------------------------------
export default function WhatsAppMessages({ connection, kind, offering, offeringName, links, offDefaults }) {
  const switches = useSwitches(offering, kind, offDefaults);
  const own = useTemplates();
  const { picks, fellBack, retired } = useChoices(offering);
  const [viewing, setViewing] = useState(null); // the message open in its preview: its id ('call-24h')
  const [changing, setChanging] = useState(null); // the message whose template is being picked
  const lost = connection.status === 'lost';
  const messages = MESSAGES[kind];

  return (
    <div className="wam">
      <div className="wam__head">
        <h3 className="wa-head__title">WhatsApp reminders</h3>
      </div>

      <div className="rm wam__table" role="table" aria-label="WhatsApp reminders">
        <div className="rm__head" role="row">
          <span role="columnheader">Message</span>
          <span role="columnheader" className="rm__col">
            On
          </span>
          <span role="columnheader" className="rm__col">
            View
          </span>
        </div>

        {messages.map((m) => {
          const on = switches[m.id];
          const sends = messageFor(m.id, picks, own);
          // Theirs is approved already (only approved ones can be picked)
          const status = sends.own ? 'approved' : messageStatus(connection, m.id);
          return (
            <div key={m.id} role="row" className={`rm__row wam__row ${on ? '' : 'rm__row--off'}`}>
              <span role="cell" className="wam__name-cell">
                <span className="rm__name">{m.name}</span>
                <span className="wam__sends">
                  Sends <code className="wam__tpl">{sends.templateName}</code>
                  <StateBadge on={on} lost={lost} status={status} />
                  <button type="button" className="cal-link wam__change" onClick={() => setChanging(m.id)}>
                    Change
                  </button>
                </span>
                {fellBack[m.id] && !sends.own && (
                  <span className="wam__status">
                    {fellBack[m.id]} was deleted, so our default goes instead.
                  </span>
                )}
                {!fellBack[m.id] && retired[m.id] && !sends.own && (
                  <span className="wam__status">
                    {retired[m.id].name} was made for {retired[m.id].was.toLowerCase()}, which we no longer send, so our
                    default goes instead.
                  </span>
                )}
              </span>

              <span role="cell" className="rm__col">
                <button
                  type="button"
                  role="switch"
                  aria-checked={on}
                  aria-label={`Send the WhatsApp reminder ${m.name.toLowerCase()}`}
                  className="rm__switch"
                  onClick={() => setSwitch(offering, m.id, !on)}
                >
                  <span className="rm__switch-thumb" aria-hidden="true" />
                </button>
              </span>

              <span role="cell" className="rm__col">
                <button
                  type="button"
                  className="rm__icon"
                  onClick={() => setViewing(m.id)}
                  aria-label={`See the WhatsApp reminder ${m.name.toLowerCase()}`}
                  data-tip="See message"
                  data-tip-align="end"
                >
                  <Eye size={16} aria-hidden="true" />
                </button>
              </span>
            </div>
          );
        })}
      </div>

      {viewing && (
        <MessagePreview
          message={messageFor(viewing, picks, own)}
          kind={kind}
          connection={connection}
          offeringName={offeringName}
          links={links}
          onClose={() => setViewing(null)}
          onPick={(m) => setViewing(m.momentId ?? m.id)}
        />
      )}

      {changing && (
        <WhatsAppTemplatePicker
          kind={kind}
          momentId={changing}
          current={picks[changing] ?? null}
          own={own}
          connection={connection}
          offeringName={offeringName}
          links={links}
          onClose={() => setChanging(null)}
          onUse={(id) => {
            setChoice(offering, offeringName, changing, id);
            setChanging(null);
          }}
        />
      )}
    </div>
  );
}

// The switches, kept up to date when they change anywhere
export function useSwitches(offering, kind, offDefaults = []) {
  const offKey = offDefaults.join(',');
  const [switches, setSwitches] = useState(() => switchesOf(offering, kind, offDefaults));
  useEffect(() => {
    const refresh = () => setSwitches(switchesOf(offering, kind, offKey ? offKey.split(',') : []));
    refresh();
    window.addEventListener(WHATSAPP_SWITCHES_EVENT, refresh);
    window.addEventListener('storage', refresh);
    return () => {
      window.removeEventListener(WHATSAPP_SWITCHES_EVENT, refresh);
      window.removeEventListener('storage', refresh);
    };
  }, [offering, kind, offKey]);
  return switches;
}

// Beside the template a message sends: its state, as one badge, and why
// on hover or keyboard focus (the app's tooltip, data-tip). Not approved
// shows even when switched off, since switching it on won't send it; the
// rest only matter while it's on. Nothing for an approved one.
const STATES = {
  rejected: { label: 'Not approved', tone: 'bad', tip: MOCK_MESSAGE_REJECTION },
  lost: { label: 'Paused', tone: 'bad', tip: 'WhatsApp stopped letting us send from your number. Reconnect it in Settings.' },
  review: { label: 'In review', tone: 'wait', tip: 'Meta is checking it. Usually a few minutes, up to 24 hours.' },
};

function StateBadge({ on, lost, status }) {
  const id = status === 'rejected' && !lost ? 'rejected' : !on ? null : lost ? 'lost' : status === 'review' ? 'review' : null;
  if (!id) return null;
  const s = STATES[id];
  return (
    <span
      className={`wa-badge wa-badge--${s.tone} wam__state`}
      tabIndex={0}
      data-tip={s.tip}
      data-tip-align="start"
      aria-label={`${s.label}: ${s.tip}`}
    >
      {s.label}
    </span>
  );
}

// ------------------------------------------------------------
// One message, as a phone shows it, explained the way the storefront
// explains its example page: the picture does the talking, and a few
// orange pills point at what matters.
//
//   ┌──────────────────┐
//   │ ● Harish Neel    │
//   │ Hi [Priya], …    │──── Filled in for each booking
//   │  Manage your     │──── Tap to try it
//   │  booking ↗       │
//   │ [ Message      ] │──── Replies come to your WhatsApp
//   └──────────────────┘
//    What your customers receive
//
//   ‹ 24 hours before                     5 minutes before ›
//
// The buttons work: each opens where it really goes, in a new tab. Manage
// your booking opens the booking page in sample mode (ManageBookingPage.jsx),
// so trying Cancel there can't touch a real booking. A hover hint says
// where each goes, for anyone who'd rather not click. A quick reply
// ("Yes, I'll be there") has no link: tapping it does what WhatsApp
// does, and sends its words into the chat as the student's reply.
//
// Too narrow for pills beside the phone (a phone's own screen), the pills
// become a short list under it, with matching numbered dots on the phone.
// The footer flips through this page's messages in the order they go.
// ------------------------------------------------------------
//
// Also used by Settings → WhatsApp → Templates (WhatsAppTemplates.jsx),
// for a sample with no particular webinar or call behind it:
//   links null      the buttons show but go nowhere (no "Tap to try it")
//   showStatus      false: no review line (not connected yet)
//   title           the drawer's title, if not "WhatsApp reminder: …"
export function MessagePreview({
  message,
  kind,
  connection,
  offeringName,
  links,
  onClose,
  onPick,
  showStatus = true,
  title,
}) {
  // One of the coach's own templates (message.own) is approved already
  const status = !showStatus ? null : message.own ? 'approved' : messageStatus(connection, message.id);
  const lost = showStatus && connection.status === 'lost';
  const all = MESSAGES[kind];
  const at = all.findIndex((m) => m.id === (message.momentId ?? message.id));
  const before = all[at - 1] ?? null;
  const after = all[at + 1] ?? null;
  const values = sampleValuesFor(kind, connection, offeringName);

  const notes = [
    { id: 'fill', target: '.wam__fill', label: 'Filled in for each booking' },
    ...(links ? [{ id: 'tap', target: '.wamp__btn', label: 'Tap to try it' }] : []),
    { id: 'reply', target: '.wamp__reply', label: 'Replies come to your WhatsApp' },
  ];

  return (
    <Drawer
      title={title ?? `WhatsApp reminder: ${message.name.toLowerCase()}`}
      sub={message.when}
      onClose={onClose}
      footer={
        <>
          {before ? (
            <button type="button" className="wamp__flip" onClick={() => onPick(before)}>
              <ChevronLeft size={16} aria-hidden="true" /> {before.name}
            </button>
          ) : (
            <span />
          )}
          {after && (
            <button type="button" className="wamp__flip wamp__flip--next" onClick={() => onPick(after)}>
              {after.name} <ChevronRight size={16} aria-hidden="true" />
            </button>
          )}
        </>
      }
    >
      {lost ? (
        <p className="wamp__status wamp__status--bad">Paused: WhatsApp stopped letting us send from your number.</p>
      ) : status === 'review' ? (
        <p className="wamp__status">Meta is checking this message. Usually a few minutes, up to 24 hours.</p>
      ) : status === 'rejected' ? (
        <p className="wamp__status wamp__status--bad">Meta didn’t approve this message. {MOCK_MESSAGE_REJECTION}</p>
      ) : message.own ? (
        <p className="wamp__status">
          Your template <code className="wam__tpl">{message.templateName}</code>, in place of our default.
        </p>
      ) : null}

      <Annotated notes={notes} watch={message.id} caption={<p className="wamp__caption">What your customers receive</p>}>
        <PhoneMessage message={message} kind={kind} sender={connection.name} values={values} links={links} />
      </Annotated>
    </Drawer>
  );
}

// The example booking the previews fill in: Priya, this call or webinar
export const sampleValuesFor = (kind, connection, offeringName) => ({
  first_name: 'Priya',
  host: connection.name,
  call: offeringName,
  webinar: offeringName,
  batch: offeringName,
  class: offeringName,
  schedule: 'Mon–Sat · 6:30–7:30 am',
  next: 'Thu 19 Nov',
  date: 'Thu 12 Nov',
  time: kind === 'call' ? '4:00 pm' : kind === 'class' ? '6:30 am' : '7:00 pm',
});

// The phone, showing one message as the student gets it. Also used by
// Settings → WhatsApp → Templates (WhatsAppTemplates.jsx).
//   sender   the business name at the top of the chat
//   values   the blanks' sample values ({ first_name, call, … })
//   links    where the buttons go (see hrefFor), or null: they show but go nowhere
export function PhoneMessage({ message, kind, sender, values, links }) {
  // A quick reply tapped in the preview: its words, as the student's reply
  const [replied, setReplied] = useState(null);
  useEffect(() => setReplied(null), [message.id]);

  return (
    <PhoneFrame sender={sender} label={`The message on WhatsApp, from ${sender}`}>
      <div className="wamp__bubble">
        <p className="wam__text">
          <Filled body={message.body} values={values} />
          <span className="wa-chat__time">{message.sentAt}</span>
        </p>
        {message.buttons.map((b) => {
          const button = BUTTONS[kind][b];
          // A quick reply: no link. In a live preview, tapping it answers
          if (isReply(kind, b)) {
            return links ? (
              <button
                key={b}
                type="button"
                className="wamp__btn wamp__btn--reply"
                title={button.hint}
                aria-pressed={replied === button.label}
                onClick={() => setReplied(button.label)}
              >
                {button.label}
                <Reply size={13} aria-hidden="true" />
              </button>
            ) : (
              <span key={b} className="wamp__btn" title={button.hint}>
                {button.label}
                <Reply size={13} aria-hidden="true" />
              </span>
            );
          }
          return links ? (
            <a
              key={b}
              className="wamp__btn"
              href={hrefFor(kind, b, links)}
              target="_blank"
              rel="noreferrer"
              // The browser's own hint: the phone's rounded screen would clip ours
              title={button.hint}
            >
              {button.label}
              <ExternalLink size={13} aria-hidden="true" />
            </a>
          ) : (
            // A sample: shows where it'd go, goes nowhere
            <span key={b} className="wamp__btn" title={button.hint}>
              {button.label}
            </span>
          );
        })}
      </div>

      {replied && (
        <p className="wamp__out" aria-live="polite">
          {replied}
          <span className="wa-chat__time">{message.sentAt}</span>
        </p>
      )}
    </PhoneFrame>
  );
}

// The phone itself: the chat's top bar with the business, the chat, and
// WhatsApp's "Message" bar. children: what's in the chat.
//   label   what the phone shows, for screen readers
function PhoneFrame({ sender, label, children }) {
  return (
    <figure className="wamp__phone" aria-label={label}>
      <div className="wamp__screen">
        <div className="wamp__top">
          <ChevronLeft size={18} aria-hidden="true" />
          <span className="wa-chat__face" aria-hidden="true">
            {initials(sender)}
          </span>
          <span className="wa-chat__who">
            <span className="wa-chat__name">{sender}</span>
            <span className="wa-chat__kind">Business account</span>
          </span>
        </div>

        <div className="wamp__chat">{children}</div>

        <div className="wamp__reply" aria-hidden="true">
          <span className="wamp__reply-box">Message</span>
          <span className="wamp__reply-send">
            <MessageCircle size={15} />
          </span>
        </div>
      </div>
    </figure>
  );
}

// The phone, showing the automatic reply in its conversation, so the coach
// sees when it goes out: one of their reminders, the student messaging
// back, and the automatic reply under a small "Automatic reply" label.
// (Settings → WhatsApp: Connection's "View message", and Templates.)
//   values         the sample booking ({ first_name, call, … }), for the reminder
//   contactNumber  the coach's contact number, or null (not added yet):
//                  the reply then says "your contact number" in its place
export function AutoReplyPhone({ sender, values, contactNumber }) {
  const { reminder: which, studentMessage, studentSentAt } = AUTO_REPLY.example;
  const reminder = MESSAGES[which.kind].find((m) => m.id === which.id);
  // The number kept on one line (non-breaking spaces): "+91" alone at a line's end reads badly
  const replyValues = {
    first_name: values.first_name,
    contact_number: contactNumber ? contactNumber.replace(/ /g, '\u00a0') : 'your contact number',
  };

  return (
    <PhoneFrame sender={sender} label={`A student messaging ${sender}, and the automatic reply they get`}>
      {/* The reminder: context only, so its blanks aren't highlighted */}
      <div className="wamp__bubble">
        <p className="wam__text">
          <Filled body={reminder.body} values={values} plain />
          <span className="wa-chat__time">{reminder.sentAt}</span>
        </p>
        {reminder.buttons.map((b) => (
          <span key={b} className="wamp__btn">
            {BUTTONS[which.kind][b].label}
          </span>
        ))}
      </div>

      <p className="wamp__out">
        {studentMessage}
        <span className="wa-chat__time">{studentSentAt}</span>
      </p>

      <p className="wamp__label">Automatic reply</p>
      <div className="wamp__bubble">
        <p className="wam__text">
          <Filled body={AUTO_REPLY.body} values={replyValues} />
          <span className="wa-chat__time">{AUTO_REPLY.sentAt}</span>
        </p>
      </div>
    </PhoneFrame>
  );
}

// Where a button really goes, for the coach to open:
//   manage, change   the booking page, in sample mode (never a real booking)
//   join     a call's, webinar's or class's student join page
//   details  a webinar's thank-you page
//   links: { meetingLink, callId } for a call, { webinarId } for a webinar
function hrefFor(kind, button, links = {}) {
  // Join is the student's way in (JoinMeetingPage), as the message's reader gets it
  if (kind === 'class') return `/join/class/${encodeURIComponent(links.batchId ?? '')}`;
  if (kind === 'call') {
    if (button === 'join') return links.meetingLink;
    return `?mock=manage&booking=sample&service=${encodeURIComponent(links.callId ?? '')}`;
  }
  const id = encodeURIComponent(links.webinarId ?? '');
  return button === 'join' ? `/join/webinar/${id}` : `?preview=${id}&page=thank-you`;
}

// The phone, with an orange pill beside it for each note, on a line to the
// part it's about (found by CSS selector, as the storefront's annotations
// are). Without the room, the pills become a numbered list under it.
//   notes: [{ id, target, label }]; a note whose part isn't there is left out
//   watch: re-measure when this changes (another message)
const PILL_ROOM = 470; // the width the phone and its pills need side by side

function Annotated({ notes, watch, caption, children }) {
  const stage = useRef(null);
  const [marks, setMarks] = useState([]); // [{ id, label, y, n }]
  const [wide, setWide] = useState(true);

  const measureRef = useRef(() => {});

  useLayoutEffect(() => {
    const el = stage.current;
    if (!el) return undefined;
    const measure = () => {
      const box = el.getBoundingClientRect();
      const phone = el.firstElementChild?.getBoundingClientRect();
      setWide(box.width >= PILL_ROOM);
      const found = [];
      for (const note of notes) {
        const part = el.querySelector(note.target);
        if (!part) continue;
        const r = part.getBoundingClientRect();
        // A dot sits on the phone's edge, level with its part, so it covers nothing
        const x = (phone ? phone.right : r.right) - box.left;
        found.push({ ...note, y: r.top - box.top + r.height / 2, x, n: found.length + 1 });
      }
      setMarks(found);
    };
    measureRef.current = measure;
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => ro.disconnect();
  }, [watch]); // eslint-disable-line react-hooks/exhaustive-deps

  // Switching between pills and dots moves the phone (left, or centred)
  // without resizing the stage, so measure again once it has moved
  useLayoutEffect(() => measureRef.current(), [wide]);

  return (
    <>
      <div ref={stage} className={`wamp__stage ${wide ? 'wamp__stage--wide' : ''}`}>
        {children}
        {marks.map((m) =>
          wide ? (
            <span key={m.id} className="wamp__pill" style={{ top: m.y }}>
              {m.label}
            </span>
          ) : (
            <span key={m.id} className="wamp__dot" style={{ top: m.y, left: m.x }} aria-hidden="true">
              {m.n}
            </span>
          ),
        )}
      </div>
      {caption}
      {!wide && marks.length > 0 && (
        <ol className="wamp__notes">
          {marks.map((m) => (
            <li key={m.id}>
              <span className="wamp__dot wamp__dot--inline" aria-hidden="true">
                {m.n}
              </span>
              {m.label}
            </li>
          ))}
        </ol>
      )}
    </>
  );
}

// The message with its blanks filled in and highlighted, in WhatsApp's
// own formatting: *bold* (which can wrap a blank), and new lines
// plain: blanks filled in without the highlight (a message shown only for context)
function Filled({ body, values, plain = false }) {
  const out = [];
  let bold = false;
  body.split(/(\*|\{\w+\}|\n)/g).forEach((part, i) => {
    if (!part) return;
    if (part === '*') {
      bold = !bold;
      return;
    }
    if (part === '\n') {
      out.push(<br key={i} />);
      return;
    }
    const blank = part.match(/^\{(\w+)\}$/);
    let node = blank && plain ? (
      <Fragment key={i}>{values[blank[1]] ?? part}</Fragment>
    ) : blank ? (
      <mark key={i} className="wam__fill">
        {values[blank[1]] ?? part}
      </mark>
    ) : (
      <Fragment key={i}>{part}</Fragment>
    );
    if (bold) node = <strong key={i}>{node}</strong>;
    out.push(node);
  });
  return out;
}