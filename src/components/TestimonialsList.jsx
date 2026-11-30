import { useState } from 'react';
import { Check, Pencil, Plus, Trash2 } from 'lucide-react';
import { TESTIMONIALS_MAX, TESTIMONIAL_NAME_MAX, TESTIMONIAL_TEXT_MAX, testimonialsOf } from '../data/courses';
import { LINKEDIN_MAX, TESTIMONIAL_FROM_MAX, readLinkedIn } from '../data/courseExtras';
import { initials } from '../utils/initials';
import { ItemPicture } from './ItemsInput';
import Drawer from './Drawer';
import './TestimonialsList.css';

// ------------------------------------------------------------
// The storefront's testimonials, as a short list: one row each, and the
// full form only for the one being edited, in a side panel. Used by
// TrustInput.jsx (setup's testimonials screen and Edit profile). A
// course's landing page keeps its own all-open editor (CourseTestimonials.jsx).
//
//   (PR) Priya R. · Software Engineer, Pune               [✎ Edit] [🗑]
//        "One call with her and I finally knew what…"
//   (AK) Arjun K.                                          [✎ Edit] [🗑]
//        "Clear, practical, and kind."
//   + Add testimonial
//
//   Side panel: photo, Name, Who they are, What they said, LinkedIn,
//   then Cancel / Done (Add, for a new one). Done needs what they said.
//
// Up to 6. The fields and their limits are the same as a course's.
// data-field on each field: which part is focused, for the example page
// beside setup to highlight (TrustInput.jsx).
//
// answers: holds testimonials; onSave({ testimonials }): the whole list
// textPlaceholder: the "What they said" example
// ------------------------------------------------------------

let seed = 0;
const blank = () => ({
  id: `tst-new-${Date.now().toString(36)}-${(seed += 1)}`,
  name: '',
  from: '',
  text: '',
  photo: '',
  source: '',
  linkedin: '',
});

// What a testimonial saves as: words trimmed, the LinkedIn link only when it's one
const toSaved = (r) => ({
  id: r.id,
  name: r.name.trim(),
  from: r.from.trim(),
  text: r.text.trim(),
  photo: r.photo,
  source: r.source,
  linkedin: readLinkedIn(r.linkedin) ?? '',
});

export default function TestimonialsList({ answers, onSave, textPlaceholder }) {
  const saved = testimonialsOf(answers);
  // The one open in the side panel: { draft, isNew }, or null
  const [editing, setEditing] = useState(null);

  const openNew = () => setEditing({ draft: blank(), isNew: true });
  const openEdit = (t) => setEditing({ draft: { ...blank(), ...t, linkedin: t.linkedin ?? '' }, isNew: false });
  const close = () => setEditing(null);

  const done = () => {
    const row = toSaved(editing.draft);
    const list = editing.isNew ? [...saved, row] : saved.map((t) => (t.id === row.id ? row : t));
    onSave({ testimonials: list });
    close();
  };

  const remove = (id) => onSave({ testimonials: saved.filter((t) => t.id !== id) });

  return (
    <section className="tsl" aria-label="Testimonials">
      {saved.length === 0 ? (
        <p className="tsl__empty">No testimonials yet. Add what past clients have said, in their own words.</p>
      ) : (
        <ul className="tsl__list">
          {saved.map((t) => {
            const who = t.name || 'No name';
            return (
              <li key={t.id} className="tsl__row">
                <button type="button" className="tsl__open" onClick={() => openEdit(t)} aria-label={`Edit testimonial from ${who}`}>
                  <span className="tsl__avatar" aria-hidden="true">
                    {t.photo ? <img src={t.photo} alt="" /> : initials(t.name) || '?'}
                  </span>
                  <span className="tsl__text">
                    <span className="tsl__who">
                      <span className="tsl__name">{who}</span>
                      {t.from && <span className="tsl__from"> · {t.from}</span>}
                    </span>
                    <span className="tsl__quote">“{t.text}”</span>
                  </span>
                </button>
                <span className="tsl__actions">
                  <button type="button" className="tsl__btn" onClick={() => openEdit(t)} aria-label={`Edit testimonial from ${who}`}>
                    <Pencil size={15} aria-hidden="true" /> Edit
                  </button>
                  <button
                    type="button"
                    className="tsl__btn tsl__btn--icon"
                    onClick={() => remove(t.id)}
                    aria-label={`Remove testimonial from ${who}`}
                    title="Remove"
                  >
                    <Trash2 size={15} aria-hidden="true" />
                  </button>
                </span>
              </li>
            );
          })}
        </ul>
      )}

      {saved.length < TESTIMONIALS_MAX && (
        <button type="button" className="tsl__add" onClick={openNew}>
          <Plus size={16} aria-hidden="true" /> Add testimonial
        </button>
      )}

      {editing && (
        <TestimonialPanel
          draft={editing.draft}
          isNew={editing.isNew}
          textPlaceholder={textPlaceholder}
          onChange={(patch) => setEditing((e) => ({ ...e, draft: { ...e.draft, ...patch } }))}
          onCancel={close}
          onDone={done}
        />
      )}
    </section>
  );
}

// The side panel: one testimonial's fields
function TestimonialPanel({ draft, isNew, textPlaceholder, onChange, onCancel, onDone }) {
  const linkedin = draft.linkedin.trim();
  const linkOk = linkedin ? Boolean(readLinkedIn(linkedin)) : null;
  const canSave = draft.text.trim() !== '';

  const footer = (
    <>
      <span className="tsl__need">{canSave ? '' : 'Add what they said to save it.'}</span>
      <span className="tsl__foot-btns">
        <button type="button" className="tsl__foot-btn" onClick={onCancel}>
          Cancel
        </button>
        <button type="button" className="tsl__foot-btn tsl__foot-btn--primary" onClick={onDone} disabled={!canSave}>
          {isNew ? 'Add' : 'Done'}
        </button>
      </span>
    </>
  );

  return (
    <Drawer
      className="tsl-panel"
      title={isNew ? 'Add a testimonial' : 'Edit testimonial'}
      sub="Copy a real review from Google, WhatsApp, LinkedIn or Instagram."
      onClose={onCancel}
      footer={footer}
    >
      <div className="tsl-panel__body">
        <div className="tsl-panel__person">
          <span data-field="photo">
            <ItemPicture name={draft.name} photo={draft.photo} source={draft.source} onChange={(patch) => onChange(patch)} />
          </span>
          <label className="tsl-panel__field" data-field="name">
            <span className="tsl-panel__label">Name</span>
            <input
              className="tsl-panel__input"
              value={draft.name}
              maxLength={TESTIMONIAL_NAME_MAX}
              placeholder="Priya R."
              autoComplete="off"
              autoFocus
              onChange={(e) => onChange({ name: e.target.value })}
            />
          </label>
        </div>

        <label className="tsl-panel__field" data-field="from">
          <span className="tsl-panel__label">
            Who they are <span className="tsl-panel__optional">(optional)</span>
          </span>
          <input
            className="tsl-panel__input"
            value={draft.from}
            maxLength={TESTIMONIAL_FROM_MAX}
            placeholder="Software Engineer, Pune"
            autoComplete="off"
            onChange={(e) => onChange({ from: e.target.value })}
          />
        </label>

        <label className="tsl-panel__field" data-field="text">
          <span className="tsl-panel__label">What they said</span>
          <textarea
            className="tsl-panel__input tsl-panel__textarea"
            rows={5}
            value={draft.text}
            maxLength={TESTIMONIAL_TEXT_MAX}
            placeholder={textPlaceholder}
            onChange={(e) => onChange({ text: e.target.value })}
          />
        </label>

        <label className="tsl-panel__field" data-field="linkedin">
          <span className="tsl-panel__label">
            LinkedIn profile <span className="tsl-panel__optional">(optional)</span>
          </span>
          <input
            className="tsl-panel__input"
            type="url"
            inputMode="url"
            value={draft.linkedin}
            maxLength={LINKEDIN_MAX}
            placeholder="linkedin.com/in/priya-r"
            autoComplete="off"
            aria-invalid={linkOk === false || undefined}
            onChange={(e) => onChange({ linkedin: e.target.value })}
          />
          <span className={linkOk ? 'tsl-panel__ok' : 'tsl-panel__error'} aria-live="polite">
            {linkOk === true && (
              <>
                <Check size={14} strokeWidth={3} aria-hidden="true" /> A View LinkedIn button shows on their testimonial.
              </>
            )}
            {linkOk === false && 'Paste a LinkedIn profile link, like linkedin.com/in/priya-r. It isn’t saved until it is one.'}
          </span>
        </label>
      </div>
    </Drawer>
  );
}
