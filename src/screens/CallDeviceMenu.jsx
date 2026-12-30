import { useEffect, useRef, useState } from 'react';
import { Check, ChevronUp } from 'lucide-react';
import './CallDeviceMenu.css';

// ------------------------------------------------------------
// Zoom's small ▲ beside Audio and Video in a 1:1 call, and the menu it
// opens: pick another microphone, speaker or camera without leaving.
//
//   ┌──────────────────────────────────────────┐
//   │ Select a microphone                      │
//   │ ✓ Same as system (MacBook Pro Microphone)│
//   │   Harish's iPhone Microphone             │
//   │ ──────────────────────────────────────── │
//   │ Select a speaker                         │
//   │ ✓ MacBook Pro Speakers                   │
//   └──────────────────────────────────────────┘
//   [Audio][▲]  [Video][▲]
//
// Esc or a click anywhere else closes it; the up and down keys move
// through it.
//
// label:    what the ▲ is called: 'Audio options'
// sections: [{ title, items: [{ id, label }], value, empty, onPick(id) }]
//           value not in items: the first is ticked (the browser's default)
//           empty: said when there are none
// onOpen(): the menu's opening (to read the devices again)
// children: the toolbar button it sits beside
// ------------------------------------------------------------
export default function CallDeviceMenu({ label, sections, onOpen, children }) {
  const [open, setOpen] = useState(false);
  const wrap = useRef(null);
  const trigger = useRef(null);
  const menu = useRef(null);

  const close = () => {
    setOpen(false);
    trigger.current?.focus();
  };

  useEffect(() => {
    if (!open) return undefined;
    menu.current?.querySelector('[aria-checked="true"]')?.focus();
    const onDown = (e) => {
      if (!wrap.current?.contains(e.target)) setOpen(false);
    };
    document.addEventListener('pointerdown', onDown);
    return () => document.removeEventListener('pointerdown', onDown);
  }, [open]);

  const onKeyDown = (e) => {
    if (!open) return;
    if (e.key === 'Escape') close();
    if (e.key !== 'ArrowDown' && e.key !== 'ArrowUp') return;
    e.preventDefault();
    const items = [...menu.current.querySelectorAll('button')];
    const step = e.key === 'ArrowDown' ? 1 : -1;
    items[(items.indexOf(document.activeElement) + step + items.length) % items.length]?.focus();
  };

  return (
    <div className="cdm" ref={wrap} onKeyDown={onKeyDown}>
      {children}
      <button
        type="button"
        className="cdm__open"
        ref={trigger}
        aria-label={label}
        aria-haspopup="menu"
        aria-expanded={open}
        onClick={() => {
          if (!open) onOpen?.();
          setOpen((o) => !o);
        }}
      >
        <ChevronUp size={16} aria-hidden="true" />
      </button>
      {open && (
        <div className="cdm__menu" role="menu" aria-label={label} ref={menu}>
          {sections.map(({ title, items, value, empty, onPick }) => {
            const picked = items.some((d) => d.id === value) ? value : items[0]?.id;
            return (
              <div key={title} className="cdm__section" role="group" aria-label={title}>
                <p className="cdm__title">{title}</p>
                {items.length === 0 && <p className="cdm__empty">{empty}</p>}
                {items.map((d, i) => (
                  <button
                    key={d.id || i}
                    type="button"
                    role="menuitemradio"
                    aria-checked={d.id === picked}
                    className="cdm__item"
                    onClick={() => {
                      onPick(d.id);
                      close();
                    }}
                  >
                    <span className="cdm__tick">{d.id === picked && <Check size={16} aria-hidden="true" />}</span>
                    {d.label}
                  </button>
                ))}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
