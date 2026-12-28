import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { ArrowDown, ArrowUp, GripVertical, Lock } from 'lucide-react';
import ConfirmDialog from './ConfirmDialog';
import useCardDrag from '../utils/useCardDrag';
import './ReorderDialog.css';

// ------------------------------------------------------------
// "Reorder" in the landing page's edit mode (PreviewPage.jsx): the page as
// blocks, top to bottom. Which blocks can move is in data/pageOrder.js.
//
//   ┌ Top of the page                    🔒 ┐
//   ┌ Does this sound familiar?          🔒 │  grey: fixed. Touching ones
//   │ It’s not your fault                   │  always stay together
//   └ What they’ll learn                    ┘
//   ┌ ⠿ Speaker   Meera Joshi          ↑  ↓ ┐  white: drag it, or ↑ ↓
//   ┌ ⠿ Reviews   6 reviews            ↑  ↓ ┐
//   ┌ Bonuses                            🔒 │
//   │ FAQs                                  │
//   └ Final sign-up button                  ┘
//                      [Cancel] [Save order]
//
// Sections that aren't on the page (nothing in them) aren't listed.
// Nothing changes on the page until Save order.
//
// page: the page JSON (buildPageJson)
// onSave(order, movedId): the new order, and the block moved last (or null)
// error: why the last save didn't work, or null
// ------------------------------------------------------------
const plural = (n, word) => `${n} ${word}${n === 1 ? '' : 's'}`;

// The blocks between the top and the ending. rows: what each fixed one holds
function blocksOf(page) {
  const { pain, turn, pillars, instructor, testimonials } = page;
  const story = [
    pain.items.length && 'Does this sound familiar?',
    turn.lines.length && 'It’s not your fault',
    pillars.items.length && 'What they’ll learn',
  ].filter(Boolean);
  const reviews = testimonials.items.length + testimonials.videos.length + testimonials.pictures.length;
  return {
    story: story.length ? { rows: story } : null,
    hostDetails:
      instructor.name || instructor.paragraphs.length ? { name: 'Speaker', detail: instructor.name, canMove: true } : null,
    testimonials: reviews ? { name: 'Reviews', detail: plural(reviews, 'review'), canMove: true } : null,
  };
}

// Fixed: one or more sections that stay together
function FixedBlock({ rows }) {
  return (
    <div className="reorder__fixed">
      <ul className="reorder__rows">
        {rows.map((row) => (
          <li key={row}>{row}</li>
        ))}
      </ul>
      <Lock size={15} role="img" aria-label="Stays in place" />
    </div>
  );
}

export default function ReorderDialog({ page, error = null, onCancel, onSave }) {
  const [order, setOrder] = useState(page.order);
  const [movedId, setMovedId] = useState(null);
  const [glowId, setGlowId] = useState(null); // just moved: it glows for a moment
  const [announce, setAnnounce] = useState(''); // for screen readers
  const [settle, setSettle] = useState(null); // { id, offset }: glide the dropped block into its place
  const listRef = useRef(null);
  const refocus = useRef(null); // { id, dir }: the arrow just pressed, to keep focus on it

  const blocks = blocksOf(page);
  const shown = order.filter((id) => blocks[id]);
  const ending = [page.bonuses.items.length && 'Bonuses', page.faq.items.length && 'FAQs', 'Final sign-up button'].filter(Boolean);

  const move = (from, to) => {
    if (to < 0 || to >= shown.length || from === to) return;
    const id = shown[from];
    const next = [...shown];
    next.splice(from, 1);
    next.splice(to, 0, id);
    // Ones that aren't on the page keep their place in the saved order
    setOrder(order.map((old) => (blocks[old] ? next.shift() : old)));
    setMovedId(id);
    setGlowId(id);
    setAnnounce(`${blocks[id].name} moved ${to < from ? 'up' : 'down'}`);
  };

  const { drag, rowProps, styleFor, slot } = useCardDrag(
    listRef,
    ({ from, to, offset }) => {
      const id = shown[from];
      move(from, to);
      setSettle({ id, offset });
    },
    ':scope > [data-block]',
  );

  const step = (i, dir) => {
    refocus.current = { id: shown[i], dir };
    move(i, dir === 'up' ? i - 1 : i + 1);
  };

  useLayoutEffect(() => {
    if (!settle) return;
    const el = listRef.current?.querySelector(`[data-block="${settle.id}"]`);
    if (el && settle.offset && !window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) {
      el.animate([{ transform: `translateY(${settle.offset}px)` }, { transform: 'none' }], {
        duration: 200,
        easing: 'ease-out',
      });
    }
    setSettle(null);
  }, [settle]);

  // Stay on the arrow just pressed, or the other one if the block is now at the end
  useEffect(() => {
    if (!refocus.current) return;
    const { id, dir } = refocus.current;
    const arrow = (d) => listRef.current?.querySelector(`[data-arrow="${id}-${d}"]`);
    const target = arrow(dir);
    (target && !target.disabled ? target : arrow(dir === 'up' ? 'down' : 'up'))?.focus();
    refocus.current = null;
  }, [order]);

  useEffect(() => {
    if (!glowId) return undefined;
    const timer = setTimeout(() => setGlowId(null), 900);
    return () => clearTimeout(timer);
  }, [glowId, order]);

  // Escape while dragging only puts the block back; it doesn't close the pop-up
  const dragging = Boolean(drag);
  useEffect(() => {
    if (!dragging) return undefined;
    const keepOpen = (e) => e.key === 'Escape' && e.preventDefault();
    document.addEventListener('keydown', keepOpen, true);
    return () => document.removeEventListener('keydown', keepOpen, true);
  }, [dragging]);

  return (
    <ConfirmDialog
      title="Reorder your page"
      confirmLabel="Save order"
      stayOpen
      onCancel={onCancel}
      onConfirm={() => onSave(order, movedId)}
    >
      <p>Drag the white blocks, or use the arrows. The grey ones stay as they are.</p>

      <div className="reorder">
        <FixedBlock rows={['Top of the page']} />

        <ol className={`reorder__list ${drag ? 'reorder__list--dragging' : ''}`} ref={listRef}>
          {shown.map((id, i) => {
            const block = blocks[id];
            const { name, detail, rows, canMove } = block;
            if (!canMove) {
              return (
                <li key={id} data-block={id} className="reorder__item" style={styleFor(i)}>
                  <FixedBlock rows={rows} />
                </li>
              );
            }
            const canDrag = shown.length > 1;
            return (
              <li
                key={id}
                data-block={id}
                style={styleFor(i)}
                className={[
                  'reorder__item reorder__block',
                  canDrag && 'reorder__block--grab',
                  drag?.from === i && 'reorder__block--lifted',
                  glowId === id && 'reorder__block--moved',
                ]
                  .filter(Boolean)
                  .join(' ')}
                {...(canDrag ? rowProps(i) : {})}
              >
                <GripVertical className="reorder__grip" size={18} aria-hidden="true" />
                <span className="reorder__name">{name}</span>
                <span className="reorder__detail">{detail}</span>
                <button
                  type="button"
                  className="reorder__arrow"
                  data-arrow={`${id}-up`}
                  aria-label={`Move ${name} up`}
                  disabled={i === 0}
                  onClick={() => step(i, 'up')}
                >
                  <ArrowUp size={17} aria-hidden="true" />
                </button>
                <button
                  type="button"
                  className="reorder__arrow"
                  data-arrow={`${id}-down`}
                  aria-label={`Move ${name} down`}
                  disabled={i === shown.length - 1}
                  onClick={() => step(i, 'down')}
                >
                  <ArrowDown size={17} aria-hidden="true" />
                </button>
              </li>
            );
          })}
          {/* Where the dragged block will land */}
          {slot && <li className="reorder__slot" aria-hidden="true" style={slot} />}
        </ol>

        <FixedBlock rows={ending} />
      </div>

      {error && (
        <p className="reorder__error" role="alert">
          {error}
        </p>
      )}
      <span className="reorder__sr-only" aria-live="polite">
        {announce}
      </span>
    </ConfirmDialog>
  );
}
