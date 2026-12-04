import { useLayoutEffect, useRef, useState } from 'react';
import { Bold, X } from 'lucide-react';
import { boldRanges, keepBold, toggleBold, withBold, wordRange } from '../utils/highlight';
import './BoldTextarea.css';

// A one-line-at-a-time textarea where they can make words bold, like the
// key words in each problem on Sudharsan's page ("start waking at 3 am").
// Select words: a small "Bold" button pops up above them (Cmd/Ctrl+B
// works too). Selecting bold words offers "Remove bold".
//
// The words show bold right in the box. How: the textarea's own text is
// clear, and a copy underneath (the mirror) draws it, with the bold words
// thickened by an outline. That keeps every letter exactly as wide as in
// the textarea, so the cursor and selection still line up.
//
// value: the text. phrases: its bold words (['waking at 3 am', …]).
// onChange(text, phrases): an edit; phrases no longer in the text are dropped.

const MIRROR_STYLES = [
  'boxSizing', 'width', 'fontFamily', 'fontSize', 'fontWeight', 'fontStyle', 'lineHeight',
  'letterSpacing', 'wordSpacing', 'textTransform', 'paddingTop', 'paddingRight', 'paddingBottom',
  'paddingLeft', 'borderTopWidth', 'borderRightWidth', 'borderBottomWidth', 'borderLeftWidth',
];
const copyStyles = (from, to) => {
  const cs = getComputedStyle(from);
  MIRROR_STYLES.forEach((k) => {
    to.style[k] = cs[k];
  });
};

// Where the selected words start inside the textarea, in px from its top-left
function caretPoint(textarea, index, end) {
  const probe = document.createElement('div');
  copyStyles(textarea, probe);
  Object.assign(probe.style, {
    position: 'absolute', visibility: 'hidden', whiteSpace: 'pre-wrap', overflowWrap: 'break-word',
    borderStyle: 'solid', top: '0', left: '-9999px',
  });
  probe.textContent = textarea.value.slice(0, index);
  const mark = document.createElement('span');
  mark.textContent = textarea.value.slice(index, end);
  probe.appendChild(mark);
  probe.appendChild(document.createTextNode(textarea.value.slice(end)));
  document.body.appendChild(probe);
  const point = { top: mark.offsetTop - textarea.scrollTop, left: mark.offsetLeft };
  document.body.removeChild(probe);
  return point;
}

export default function BoldTextarea({ value, phrases, onChange, boxRef, className = '', onKeyDown, ...rest }) {
  const textareaRef = useRef(null);
  const mirrorRef = useRef(null);
  const [tool, setTool] = useState(null); // { top, left, range, remove } while words are selected
  const text = String(value ?? '');

  // Keep the mirror's font, padding and size in step with the box
  useLayoutEffect(() => {
    const box = textareaRef.current;
    const mirror = mirrorRef.current;
    if (!box || !mirror) return undefined;
    const sync = () => {
      copyStyles(box, mirror);
      mirror.style.height = `${box.offsetHeight}px`;
      mirror.scrollTop = box.scrollTop;
    };
    sync();
    const ro = new ResizeObserver(sync);
    ro.observe(box);
    return () => ro.disconnect();
  }, []);

  const overlapsBold = (range) =>
    boldRanges(text, phrases).some((r) => range.start < r.end && range.end > r.start);

  // Selected words → where the floating button goes, and what it does
  const readSelection = () => {
    const box = textareaRef.current;
    if (!box || document.activeElement !== box) return setTool(null);
    const range = wordRange(box.value, box.selectionStart, box.selectionEnd);
    if (!range) return setTool(null);
    const at = caretPoint(box, range.start, range.end);
    setTool({
      top: Math.max(at.top - 40, -44),
      left: Math.min(Math.max(at.left - 8, 0), box.clientWidth - 140),
      range,
      remove: overlapsBold(range),
    });
  };

  const apply = (range) => {
    onChange(text, toggleBold(text, phrases, range).phrases);
    setTool(null);
  };

  return (
    <div className="bta">
      <div ref={mirrorRef} className="bta__mirror" aria-hidden="true">
        {withBold(text, phrases, 'bta__bold')}
        {'​'}
      </div>
      <textarea
        {...rest}
        ref={(el) => {
          textareaRef.current = el;
          boxRef?.(el);
        }}
        className={`${className} bta__input`}
        value={text}
        onChange={(e) => {
          const next = e.target.value.replace(/\n/g, ' ');
          onChange(next, keepBold(next, phrases));
          setTool(null);
        }}
        onSelect={readSelection}
        onBlur={() => setTool(null)}
        onScroll={(e) => {
          if (mirrorRef.current) mirrorRef.current.scrollTop = e.target.scrollTop;
          setTool(null);
        }}
        onKeyDown={(e) => {
          // Cmd+B / Ctrl+B, like bold in Docs or WhatsApp
          if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'b') {
            e.preventDefault();
            const box = e.currentTarget;
            const range = wordRange(box.value, box.selectionStart, box.selectionEnd);
            if (range) apply(range);
            return;
          }
          onKeyDown?.(e);
        }}
      />
      {tool && (
        <button
          type="button"
          className="bta__tool"
          style={{ top: tool.top, left: tool.left }}
          // Keeps the selection: the box doesn't lose focus on press
          onMouseDown={(e) => e.preventDefault()}
          onClick={() => apply(tool.range)}
        >
          {tool.remove ? <X size={14} /> : <Bold size={14} strokeWidth={3} />}
          {tool.remove ? 'Remove bold' : 'Bold'}
        </button>
      )}
    </div>
  );
}
