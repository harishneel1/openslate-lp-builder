import { useEffect, useRef, useState } from 'react';

// ------------------------------------------------------------
// Cards: drag to reorder, with the card under the pointer.
// Pressing on a card's header row (not its buttons, other than the handle)
// picks the card up. While it's held:
//   - it moves with the pointer (styleFor: translateY), lifted above the rest
//   - the cards it passes slide out of its way, by its height
//   - slot: a dashed outline where it will land
// Letting go calls onDrop({ from, to, offset }): the list moves it, and
// offset is how far it was from its new place, to glide it in. Escape, or
// a lost pointer, drops it where it started.
// Positions are taken once, when it's picked up, in page pixels (so
// scrolling while dragging doesn't throw them off).
// ------------------------------------------------------------
// itemSelector: the list's items (question cards by default; others pass their own).
// Pressing starts a drag from the element given rowProps: a whole header row
// (its buttons still click, except the handle), or just a handle.
export default function useCardDrag(listRef, onDrop, itemSelector = ':scope > [data-qid]') {
  const [drag, setDrag] = useState(null); // { from, over, dy }
  const start = useRef(null); // { y, from, boxes: [{ top, height }], gap, listTop }

  const items = () => [...(listRef.current?.querySelectorAll(itemSelector) ?? [])];

  // Where the held card's middle is now → the place it would go
  const placeFor = (dy) => {
    if (!start.current) return 0;
    const { from, boxes } = start.current;
    const middle = boxes[from].top + boxes[from].height / 2 + dy;
    let to = from;
    boxes.forEach((b, i) => {
      if (i < from && middle < b.top + b.height / 2) to = Math.min(to, i);
      if (i > from && middle > b.top + b.height / 2) to = Math.max(to, i);
    });
    return to;
  };

  const finish = (commit) => {
    const s = start.current;
    if (!s || !drag) return;
    const { from, boxes } = s;
    const to = commit ? drag.over : from;
    // Where the card is now, against the top of its new place
    const landing = to === from ? boxes[from].top : to > from ? boxes[to].top + boxes[to].height - boxes[from].height : boxes[to].top;
    const offset = boxes[from].top + drag.dy - landing;
    start.current = null;
    setDrag(null);
    onDrop({ from, to, offset });
  };

  // Escape puts it back
  useEffect(() => {
    if (!drag) return undefined;
    const onKey = (e) => {
      if (e.key === 'Escape') finish(false);
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }); // eslint-disable-line react-hooks/exhaustive-deps

  const rowProps = (index) => ({
    onPointerDown: (e) => {
      if (e.button !== 0) return;
      const button = e.target.closest?.('button');
      // ↑ ↓ and delete still click (unless the press is on the element that drags: a handle)
      if (button && button !== e.currentTarget && !button.hasAttribute('data-handle')) return;
      const els = items();
      if (els.length < 2) return;
      e.preventDefault();
      e.currentTarget.setPointerCapture?.(e.pointerId);
      const boxes = els.map((el) => {
        const r = el.getBoundingClientRect();
        return { top: r.top + window.scrollY, height: r.height };
      });
      const gap = boxes.length > 1 ? boxes[1].top - (boxes[0].top + boxes[0].height) : 16;
      const listTop = listRef.current.getBoundingClientRect().top + window.scrollY;
      start.current = { y: e.pageY, from: index, boxes, gap, listTop };
      setDrag({ from: index, over: index, dy: 0 });
    },
    onPointerMove: (e) => {
      if (!start.current) return;
      // Worked out now, while the drag is surely on: React runs the updater
      // later, and a quick let-go in between would have cleared start.current
      const dy = e.pageY - start.current.y;
      const over = placeFor(dy);
      setDrag((d) => (d ? { ...d, dy, over } : d));
    },
    onPointerUp: () => finish(true),
    onPointerCancel: () => finish(false),
  });

  // Each card's move while one is held
  const styleFor = (i) => {
    if (!drag || !start.current) return undefined;
    const { from, over, dy } = drag;
    if (i === from) return { transform: `translateY(${dy}px)` };
    const shift = start.current.boxes[from].height + start.current.gap;
    if (from < over && i > from && i <= over) return { transform: `translateY(${-shift}px)` };
    if (over < from && i >= over && i < from) return { transform: `translateY(${shift}px)` };
    return { transform: 'none' };
  };

  // The dashed slot: where the held card's top will be, inside the list
  let slot = null;
  if (drag && start.current) {
    const { from, over } = drag;
    const { boxes, listTop } = start.current;
    const top = over === from ? boxes[from].top : over > from ? boxes[over].top + boxes[over].height - boxes[from].height : boxes[over].top;
    slot = { top: top - listTop, height: boxes[from].height };
  }

  return { drag, rowProps, styleFor, slot };
}
