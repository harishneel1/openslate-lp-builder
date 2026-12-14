import { useEffect, useMemo, useRef, useState } from 'react';
import { ArrowRight, Check, Copy, ExternalLink, Link2, Pencil, Plus } from 'lucide-react';
import Drawer from '../components/Drawer';
import ProfileExample from '../components/ProfileExample';
import { useToast } from '../components/Toast';
import { PAGE_DOMAIN, accountHandle, pageUrl } from '../data/myPage';
import { SHORT_DESCRIPTION_MAX, STOREFRONT_SOURCES } from '../data/storefrontItems';
import { getService, servicePrice } from '../data/mockServices';
import { contractLabel } from '../data/uniqueNames';
import { initials } from '../utils/initials';
import './OfferingsHome.css';

// Copies text, with a fallback where the Clipboard API isn't allowed
async function copyText(text) {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    const area = document.createElement('textarea');
    area.value = text;
    area.setAttribute('readonly', '');
    area.style.position = 'fixed';
    area.style.opacity = '0';
    document.body.appendChild(area);
    area.select();
    let ok = false;
    try {
      ok = document.execCommand('copy');
    } catch {
      ok = false;
    }
    area.remove();
    return ok;
  }
}

// Copy, with its "Copied" or "Couldn't copy" state. "Copied" fades after a
// moment; a failure stays until they try again, so there's time to select
// the link by hand. Also used by the 1:1 calls tab (CallsPage.jsx).
export function useCopy() {
  const [state, setState] = useState('idle'); // 'idle' | 'copied' | 'failed'
  const timer = useRef(null);
  useEffect(() => () => clearTimeout(timer.current), []);

  async function copy(text) {
    clearTimeout(timer.current);
    const ok = await copyText(text);
    setState(ok ? 'copied' : 'failed');
    if (ok) timer.current = setTimeout(() => setState('idle'), 2500);
  }

  return [state, copy];
}

// One thing they've made, as a full-width row: what it is on the left,
// its switch and actions on the right. While it's on, the line on its
// storefront card shows underneath, with a button to edit it. Edit opens a
// side panel with the text box and a live preview of the card, the line
// highlighted (CardTextPanel). No fold, nothing hidden.
//
//   Discovery call                      [● On ] [Copy link] [Edit] [↗]
//   Card text: "A short call to get to know each other…"   [✎ Edit card text]
//
// Empty, the line says so: [+ Add card text]
// Off, it isn't on the storefront, but its own link still works.
// url: its own link (a call's booking page, a course's landing page)
// blocked: why it can't be toggled on yet (a class with no contract), or null
// picker: a choice edited with the card text while it's on, or null:
//   { label, options: [{ id, label }], value, note }, with onPick(value)
// onSaved(): the card text panel's Save was pressed (the page shows a toast)
function OfferingRow({ offering, url, on, line, onSetOn, onLine, onEdit, blocked = null, notice = null, picker = null, onPick, onSaved }) {
  const [copy, copyLink] = useCopy();
  const [editing, setEditing] = useState(false);
  const empty = line.trim() === '';
  const pickedLabel = picker?.options.find((o) => o.id === picker.value)?.label ?? '';

  return (
    <li className={`oh-row ${on ? '' : 'oh-row--off'}`}>
      <div className="oh-row__main">
        <div className="oh-row__text">
          {/* Just its name: kept clean and simple */}
          <h3 className="oh-row__name">{offering.title}</h3>
        </div>

        <div className="oh-row__actions">
          {/* On the storefront, or not: a switch, as it flips straight away */}
          <button
            type="button"
            role="switch"
            aria-checked={on}
            aria-label={`Show ${offering.title} on your storefront`}
            className="oh-switch oh-switch--short"
            disabled={Boolean(blocked)}
            data-tip={on ? 'Toggle off to hide it from your storefront' : 'Toggle on to show it on your storefront'}
            onClick={() => onSetOn(!on)}
          >
            <span className="oh-switch__track" aria-hidden="true">
              <span className="oh-switch__thumb" />
            </span>
            <span className="oh-switch__label" aria-hidden="true">
              {on ? 'On' : 'Off'}
            </span>
          </button>
          {url && (
          <button type="button" className="oh-card__copy" onClick={() => copyLink(url)} aria-label={`Copy link to ${offering.title}`}>
            {copy === 'copied' ? <Check size={16} strokeWidth={3} aria-hidden="true" /> : <Link2 size={16} aria-hidden="true" />}
            {copy === 'copied' ? 'Copied' : 'Copy link'}
          </button>
          )}
          <button type="button" className="oh__edit oh-card__edit" onClick={() => onEdit(offering.id)} aria-label={`Edit ${offering.title}`}>
            <Pencil size={15} aria-hidden="true" /> Edit
          </button>
          {url && (
          <a
            className="oh__edit oh-card__preview"
            href={url}
            target="_blank"
            rel="noopener"
            aria-label={`Preview ${offering.title} (opens in a new tab)`}
            data-tip="Preview"
            data-tip-align="end"
          >
            <ExternalLink size={16} aria-hidden="true" />
          </a>
          )}
        </div>
      </div>

      {/* Can't be toggled on yet: says what to do first */}
      {blocked && <p className="oh-row__blocked">{blocked}</p>}

      {/* On, but not showing right now (a webinar with no session to come) */}
      {on && notice && <p className="oh-row__blocked">{notice}</p>}

      {/* Only for what's on the storefront: the line on its card, always in view */}
      {on && (
        <div className="oh-row__card">
          {empty ? (
            <p className="oh-row__card-text oh-row__card-text--empty">No card text yet, so its card looks bare.</p>
          ) : (
            <p className="oh-row__card-text">
              <span className="oh-row__card-label">Card text:</span> “{line}”
            </p>
          )}
          {picker && (
            <p className="oh-row__card-text">
              <span className="oh-row__card-label">{picker.label}:</span> {pickedLabel}
            </p>
          )}
          <button type="button" className="oh-row__card-edit" onClick={() => setEditing(true)}>
            {empty ? <Plus size={15} aria-hidden="true" /> : <Pencil size={14} aria-hidden="true" />}
            {empty ? 'Add card text' : 'Edit card text'}
          </button>
        </div>
      )}

      {editing && (
        <CardTextPanel
          offering={offering}
          line={line}
          picker={picker}
          onCancel={() => setEditing(false)}
          onSave={(text, pick) => {
            if (text !== line) onLine(text);
            if (picker && pick !== picker.value) onPick(pick);
            setEditing(false);
            onSaved?.();
          }}
        />
      )}

      <span className="oh__sr-only" aria-live="polite">
        {copy === 'copied' && `Link to ${offering.title} copied`}
      </span>
      {copy === 'failed' && (
        <p className="oh__copy-error oh-row__error" role="alert">
          Couldn’t copy. Select the link and copy it yourself: <span className="oh-card__url">{url}</span>
        </p>
      )}
    </li>
  );
}

// ------------------------------------------------------------
// Editing the line on one offering's storefront card, in a wide side panel:
// the text box on the left, and on the right their own storefront in the
// same browser frame as setup (ProfileExample.jsx), with this card boxed
// and named and the rest of the page dimmed. What they type shows on that
// card straight away (sent to the page: ProfilePage.jsx), before Save.
// A live class's picker ("Join button takes people to") is here too.
// Nothing saves until Save; Cancel, Escape or ✕ leaves it as it was.
//
//   ┌ Card text: Discovery call                                          ✕ ┐
//   │ Card text            │ ┌ ● ● ●  localhost:5173/harishneel ─────────┐ │
//   │ [A short call to…]   │ │ (photo)   │ ┌╌╌╌╌╌╌╌╌╌╌╌┐  ┌───────────┐  │ │
//   │ Shows under… 88/200  │ │ Name      │ ┆ Discovery ┆  │ Course    │  │ │
//   │                      │ │ bio       │ └╌╌╌╌╌╌╌╌╌╌╌┘  └───────────┘  │ │
//   ├──────────────────────┴─────────────────────────────────────────────┤
//   │                                                   [Cancel]  [Save] │
//   └────────────────────────────────────────────────────────────────────┘
// ------------------------------------------------------------
const PREVIEW_SRC = `${window.location.pathname}?mock=profile&source=mine`;

function CardTextPanel({ offering, line, picker, onCancel, onSave }) {
  const [text, setText] = useState(line);
  const [pick, setPick] = useState(picker?.value ?? null);
  const previewRef = useRef(null);

  // Their storefront, with this card boxed and named (ProfileExample's marks)
  const preview = useMemo(
    () => ({
      src: PREVIEW_SRC,
      link: `${PAGE_DOMAIN}/${accountHandle()}`,
      caption: 'Your storefront',
      annotations: {
        card: {
          target: `.pf__services > li[data-id="${CSS.escape(String(offering.id))}"]`,
          label: 'Your card text shows here',
        },
      },
    }),
    [offering.id],
  );

  // What they type, onto that card on the page (before it's saved). Sent
  // again whenever the page says it's ready (it loads after the panel opens).
  const latest = useRef(text);
  latest.current = text;
  const send = () =>
    previewRef.current
      ?.querySelector('iframe')
      ?.contentWindow?.postMessage(
        { type: 'storefront-card-text', id: offering.id, text: latest.current.trim() },
        window.location.origin,
      );
  useEffect(send, [text]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    const onReady = (e) => {
      if (e.origin === window.location.origin && e.data?.type === 'storefront-preview-ready') send();
    };
    window.addEventListener('message', onReady);
    return () => window.removeEventListener('message', onReady);
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  const boxId = `oh-card-text-${offering.id}`;
  const empty = text.trim() === '';

  const footer = (
    <span className="oh-cardp__foot">
      <button type="button" className="oh__btn" onClick={onCancel}>
        Cancel
      </button>
      <button type="button" className="oh__btn oh__btn--primary" onClick={() => onSave(text, pick)}>
        Save
      </button>
    </span>
  );

  return (
    <Drawer
      className="oh-cardp"
      title={`Card text: ${offering.title}`}
      sub="A line or two under its name on your storefront, so people know what they get."
      onClose={onCancel}
      footer={footer}
    >
      <div className="oh-cardp__body">
        <div className="oh-cardp__form">
          <label className="oh-row__line-label" htmlFor={boxId}>
            Card text
          </label>
          <textarea
            id={boxId}
            className={`oh-field oh-row__line-box ${empty ? 'oh-field--error' : ''}`}
            rows={4}
            maxLength={SHORT_DESCRIPTION_MAX}
            value={text}
            autoFocus
            placeholder="A line or two on what happens in it"
            aria-invalid={empty || undefined}
            onChange={(e) => setText(e.target.value)}
          />
          <span className="oh-row__line-under">
            <span className={empty ? 'oh-row__line-error' : ''}>
              {empty ? 'Add a line, so its card isn’t bare.' : 'Shows under its name on your storefront.'}
            </span>
            <span>
              {text.length}/{SHORT_DESCRIPTION_MAX}
            </span>
          </span>

          {/* A live class: which of its contracts the card sells */}
          {picker && (
            <>
              <label className="oh-row__line-label oh-row__pick-label" htmlFor={`oh-pick-${offering.id}`}>
                {picker.label}
              </label>
              <select
                id={`oh-pick-${offering.id}`}
                className="oh-field oh-select oh-row__pick"
                value={pick ?? ''}
                onChange={(e) => setPick(e.target.value)}
              >
                {picker.options.map((o) => {
                  // A contract shows as coach screens show it: "Yoga Basics (Course) · ₹499"
                  const contract = getService(o.id);
                  return (
                    <option key={o.id} value={o.id}>
                      {contract ? `${contractLabel(contract)} · ${servicePrice(contract)}` : o.label}
                    </option>
                  );
                })}
              </select>
              {picker.note && (
                <span className="oh-row__line-under">
                  <span>{picker.note}</span>
                </span>
              )}
            </>
          )}
        </div>

        {/* Their storefront, this card boxed; not clickable */}
        <div className="oh-cardp__preview" ref={previewRef} aria-hidden="true">
          <ProfileExample page={preview} questionId="card" pageWidth={1180} />
        </div>
      </div>
    </Drawer>
  );
}

// ------------------------------------------------------------
// The storefront page, once setup is done, as cards with the same frame:
//
//   Your page   ┌ (photo) Name, one line of bio          [Edit profile] ┐
//               └ Your storefront link  harishneel.page  [Copy link] [↗] ┘
//   Offerings   [1:1 calls · 2 of 3 on] [Courses · 1 of 2 on]   (a tab per type)
//               the chosen type's list: each with an On/Off switch and,
//               when on, the short description on its card
//
// Nothing is made here: calls are made in 1:1 calls, courses in Courses
// (only published ones are listed), and they show up here switched off.
// A tab per type (STOREFRONT_SOURCES), so webinars can join the same way,
// and nobody scrolls past one type to find the next. Each tab has its own
// note and "Go to …" button, and says so when there's nothing yet.
//
// onEditProfile: opens the profile editor (photo, name, bio, link)
// onEditOffering(id): opens the editor for one offering
// onSetOn(source, item, on): switch one on or off
// onSetLine(source, id, text): its short description changed
// onSetPick(source, id, value): its picker changed (a live class's contract)
// onGoToTab(tab): opens a sidebar tab ('calls', 'courses')
// onOpenItem(kind, id): Edit on anything not edited here (a course, live
//   class or webinar) opens that item in its own tab
// ------------------------------------------------------------
export default function OfferingsHome({ answers, onEditProfile, onEditOffering, onSetOn, onSetLine, onSetPick, onGoToTab, onOpenItem }) {
  const link = `${PAGE_DOMAIN}/${answers.handle}`;
  const url = pageUrl(answers.handle);

  const [copy, copyLink] = useCopy();
  const [toast, tell] = useToast(); // "✓ Card text saved", after Save in the card text panel

  // The type showing in Offerings (a tab each)
  const [tab, setTab] = useState(STOREFRONT_SOURCES[0].kind);
  const current = STOREFRONT_SOURCES.find((src) => src.kind === tab) ?? STOREFRONT_SOURCES[0];

  // What's on goes first. The order is set when a tab opens and then held,
  // so a row doesn't jump away the moment its switch is flipped.
  const isShown = (source, item) => source.isOn(answers, item.id) && !source.blockedOf?.(answers, item);
  const onFirstIds = (source) => {
    const items = source.items(answers);
    return [...items.filter((i) => isShown(source, i)), ...items.filter((i) => !isShown(source, i))].map((i) => i.id);
  };
  const [order, setOrder] = useState(() => ({ kind: tab, ids: onFirstIds(current) }));
  const openTab = (source) => {
    setTab(source.kind);
    setOrder({ kind: source.kind, ids: onFirstIds(source) });
  };
  const rank = (id) => {
    const i = order.kind === current.kind ? order.ids.indexOf(id) : -1;
    return i === -1 ? Infinity : i;
  };
  const currentItems = current
    .items(answers)
    .map((item, i) => ({ item, i }))
    .sort((a, b) => rank(a.item.id) - rank(b.item.id) || a.i - b.i)
    .map(({ item }) => item);

  // Arrow keys move between the tabs, as tabs do
  const moveTab = (e) => {
    const step = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0;
    if (!step) return;
    const i = STOREFRONT_SOURCES.findIndex((src) => src.kind === tab);
    const next = STOREFRONT_SOURCES[(i + step + STOREFRONT_SOURCES.length) % STOREFRONT_SOURCES.length];
    openTab(next);
    document.getElementById(`oh-tab-${next.kind}`)?.focus();
  };

  return (
    <div className="oh">
      <h1 className="oh__title">Your storefront</h1>

      {/* ---------- Your page: who they are, and their link ---------- */}
      <section className="oh__panel oh__me" aria-labelledby="oh-name">
        <div className="oh__me-head">
          <span className="oh__avatar" aria-hidden="true">
            {answers.photo ? <img src={answers.photo} alt="" /> : initials(answers.name)}
          </span>
          <div className="oh__me-text">
            <h2 className="oh__name" id="oh-name">
              {answers.name}
            </h2>
            {answers.bio && <p className="oh__bio">{answers.bio}</p>}
          </div>
          <button type="button" className="oh__btn oh__edit-profile" onClick={onEditProfile}>
            <Pencil size={15} aria-hidden="true" /> Edit profile
          </button>
        </div>

        {/* Label, value, actions */}
        <div className="oh__row">
          <span className="oh__row-label">Your storefront link</span>
          <span className="oh__row-value oh__url" title={url}>
            {link}
          </span>
          <div className="oh__row-actions">
            <button type="button" className="oh__btn oh__copy" onClick={() => copyLink(url)}>
              {copy === 'copied' ? <Check size={15} strokeWidth={3} aria-hidden="true" /> : <Copy size={15} aria-hidden="true" />}
              {copy === 'copied' ? 'Copied' : 'Copy link'}
            </button>
            <a
              className="oh__btn oh__open"
              href={url}
              target="_blank"
              rel="noopener"
              aria-label="Open your page (opens in a new tab)"
              data-tip="Open your page"
              data-tip-align="end"
            >
              <ExternalLink size={15} aria-hidden="true" />
            </a>
          </div>
          <span className="oh__sr-only" aria-live="polite">
            {copy === 'copied' && 'Link copied'}
          </span>
          {copy === 'failed' && (
            <p className="oh__copy-error" role="alert">
              Couldn’t copy. Select the link and copy it yourself.
            </p>
          )}
        </div>

        {/* Track record ("social proof") off: the one nudge, as on a course's page. It's in Edit profile. */}
        {!answers.trackRecord?.on && (
          <div className="oh__nudge">
            <p className="oh__nudge-text">
              <strong>Your social proof isn’t shown.</strong> It’s recommended: your rating and how many people you’ve helped
              make people more likely to book.
            </p>
            <button type="button" className="oh__btn" onClick={onEditProfile}>
              Add it
            </button>
          </div>
        )}
      </section>

      {/* ---------- Offerings: one card, a tab per type ---------- */}
      <section className="oh__panel" aria-labelledby="oh-offerings">
        <div className="oh__panel-head oh__panel-head--tabs">
          <h2 className="oh__panel-title" id="oh-offerings">
            Offerings
          </h2>
          <p className="oh__panel-sub">Toggle on what you want on your storefront, and add a short description for each.</p>
        </div>

        <div className="oh-tabs" role="tablist" aria-label="Kinds of offering">
          {STOREFRONT_SOURCES.map((source) => {
            const selected = source.kind === tab;
            return (
              <button
                key={source.kind}
                type="button"
                role="tab"
                id={`oh-tab-${source.kind}`}
                aria-selected={selected}
                aria-controls={`oh-pane-${source.kind}`}
                tabIndex={selected ? 0 : -1}
                className={`oh-tab ${selected ? 'oh-tab--on' : ''}`}
                onClick={() => openTab(source)}
                onKeyDown={moveTab}
              >
                {source.label}
              </button>
            );
          })}
        </div>

        {/* The chosen type's list */}
        <div
          className="oh__panel-body"
          role="tabpanel"
          id={`oh-pane-${current.kind}`}
          aria-labelledby={`oh-tab-${current.kind}`}
        >
          {/* With nothing listed, the empty note below already says it */}
          {currentItems.length > 0 && current.note && <p className="oh-pane__note">{current.note}</p>}

          {currentItems.length === 0 ? (
            <div className="oh__none">
              <p className="oh__none-title">Nothing here yet</p>
              <p className="oh__none-text">{current.empty}</p>
              {onGoToTab && (
                <button type="button" className="oh__btn oh__none-go" onClick={() => onGoToTab(current.tab)}>
                  Go to {current.tabLabel} <ArrowRight size={15} aria-hidden="true" />
                </button>
              )}
            </div>
          ) : (
            <ul className="oh__rows">
              {currentItems.map((item) => (
                <OfferingRow
                  key={item.id}
                  offering={item}
                  url={current.urlOf(answers, item.id)}
                  on={isShown(current, item)}
                  blocked={current.blockedOf?.(answers, item) ?? null}
                  notice={current.noticeOf?.(answers, item) ?? null}
                  picker={current.pickerOf?.(answers, item) ?? null}
                  onPick={(value) => onSetPick(current, item.id, value)}
                  line={current.lineOf(answers, item)}
                  onSetOn={(on) => onSetOn(current, item, on)}
                  onLine={(text) => onSetLine(current, item.id, text)}
                  onSaved={() => tell(`Card text saved for “${item.title}”`)}
                  // Opens the item's own page in its tab (a call's page, a course, …)
                  onEdit={
                    current.editsHere
                      ? onEditOffering
                      : (id) =>
                          onOpenItem
                            ? onOpenItem(current.kind, current.editIdOf?.(answers, id) ?? id)
                            : onGoToTab?.(current.tab)
                  }
                />
              ))}
            </ul>
          )}
        </div>
      </section>

      {toast}
    </div>
  );
}
