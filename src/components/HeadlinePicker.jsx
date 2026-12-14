import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { ArrowUp, Check, Highlighter, RefreshCw, RotateCcw, Sparkles, X } from 'lucide-react';
import { highlightRange, withHighlight, wordRange } from '../utils/highlight';
import { getHeadlinePairs } from '../data/mockSuggestions';
import { EXAMPLE_FOCUS_EVENT } from '../data/referenceAnnotations';
import { useShownAfterPause } from '../data/uniqueNames';
import NameTaken, { NAME_TAKEN_CLASS } from './NameTaken';
import './QuestionInput.css';   // reuses .qinput__text, .qinput__blank, .qinput__label
import './SuggestionPicker.css'; // reuses the suggestion panel, cards and links
import './HeadlinePicker.css';

const isFilled = (v) => String(v ?? '').trim() !== '';
const COUNT_FROM_END = 20; // only show the character count this close to the limit


// Two boxes on one screen, with AI pairs below. Picking a pair fills both boxes.
// Used for the headline + the line under it, and for the turnaround.
// Each box saves under its own field id. A pair's keys are those ids,
// e.g. { headline, subheadline } or { turnText, turnLast }.
// Optional on the question:
//   getPairs(answers, round)  where the pairs come from (default: headlines)
//   loadingLabel              shown while they're written
//   prefill(answers)          values for empty boxes on arrival (e.g. older saves)
//   nameTaken(answers)        true when the first box's text is another
//                             webinar's headline: it shows red, with "This
//                             name is already taken." under it (App.jsx's
//                             withHeadlineCheck; data/uniqueNames.js)
// A field with highlight: true lets them mark one phrase (select words,
// then tap Highlight or press Cmd/Ctrl+B). It's saved on its own under
// `${field.id}Highlight` (headline → headlineHighlight), and a pair can
// bring one with it, so suggestions arrive already highlighted.

// The styles a mirror needs to wrap text exactly like the textarea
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

// Where the selected words start inside the textarea, in px from its
// top-left. The whole text goes in the probe, so it wraps like the box.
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

// A textarea with one highlighted phrase drawn behind its text.
// The mirror underneath wraps the same text the same way; the textarea on
// top has a clear background, so the marker shows through.
function HighlightTextarea({ value, phrase, onPhrase, textareaRef, className, ...rest }) {
  const mirrorRef = useRef(null);
  const [tool, setTool] = useState(null); // { top, left, range, remove } while words are selected

  // Keep the mirror's font, padding and width in step with the box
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
  }, [textareaRef]);

  const current = highlightRange(value, phrase);

  // Selected words → where to show the floating button, and what it does
  const readSelection = () => {
    const box = textareaRef.current;
    if (!box || document.activeElement !== box) return setTool(null);
    const range = wordRange(box.value, box.selectionStart, box.selectionEnd);
    if (!range) return setTool(null);
    const overlaps = current && range.start < current.end && range.end > current.start;
    const at = caretPoint(box, range.start, range.end);
    setTool({
      top: Math.max(at.top - 40, -44),
      left: Math.min(Math.max(at.left - 8, 0), box.clientWidth - 170),
      range,
      remove: Boolean(overlaps),
    });
  };

  const apply = (t = tool) => {
    if (!t) return;
    onPhrase(t.remove ? '' : value.slice(t.range.start, t.range.end));
    setTool(null);
  };

  return (
    <div className="hpick__hl">
      <div ref={mirrorRef} className="hpick__mirror" aria-hidden="true">
        {withHighlight(value, phrase, 'hpick__mark')}
        {'\u200b'}
      </div>
      <textarea
        {...rest}
        ref={textareaRef}
        className={`${className} hpick__hl-input`}
        value={value}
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
            if (!range) return;
            const overlaps = current && range.start < current.end && range.end > current.start;
            apply({ range, remove: Boolean(overlaps) });
            return;
          }
          rest.onKeyDown?.(e);
        }}
      />
      {tool && (
        <button
          type="button"
          className="hpick__tool"
          style={{ top: tool.top, left: tool.left }}
          // Keeps the selection: the box doesn't lose focus on press
          onMouseDown={(e) => e.preventDefault()}
          onClick={() => apply()}
        >
          {tool.remove ? <X size={14} /> : <Highlighter size={14} />}
          {tool.remove ? 'Remove highlight' : 'Highlight'}
        </button>
      )}
    </div>
  );
}

export default function HeadlinePicker({ question, answers, onChange, onSubmit }) {
  const [titleField, subField] = question.fields;
  const getPairs = question.getPairs ?? getHeadlinePairs;
  const nameTaken = Boolean(question.nameTaken?.(answers));
  const showTaken = useShownAfterPause(nameTaken);
  // Where a field's highlighted phrase is saved, if it has one
  const hlKey = (f) => (f.highlight ? `${f.id}Highlight` : null);
  const hlKeys = [titleField, subField].map(hlKey).filter(Boolean);
  const current = {
    [titleField.id]: answers[titleField.id] ?? '',
    [subField.id]: answers[subField.id] ?? '',
    ...Object.fromEntries(hlKeys.map((k) => [k, answers[k] ?? ''])),
  };
  // Saves a pair (or their own draft): both texts and any highlights
  const fillFrom = (o) => {
    onChange(o[titleField.id], titleField.id);
    onChange(o[subField.id], subField.id);
    hlKeys.forEach((k) => onChange(o[k] ?? '', k));
  };

  const [options, setOptions] = useState([]);
  const [round, setRound] = useState(0);
  const [status, setStatus] = useState('loading'); // 'loading' | 'ready' | 'error'
  const [ownDraft, setOwnDraft] = useState(null);  // last pair they typed themselves
  const titleRef = useRef(null);
  const subRef = useRef(null);

  const matches = (o) =>
    o[titleField.id] === current[titleField.id] && o[subField.id] === current[subField.id];

  // Fill empty boxes from prefill (once, on arrival)
  useEffect(() => {
    if (!question.prefill) return;
    const values = question.prefill(answers);
    [titleField, subField].forEach((f) => {
      if (!isFilled(answers[f.id]) && isFilled(values[f.id])) onChange(values[f.id], f.id);
    });
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  // First set on arrival; a fresh set each time they press "Write 3 new ones"
  useEffect(() => {
    let cancelled = false;
    setStatus('loading');

    getPairs(answers, round)
      .then(({ options: pairs }) => {
        if (cancelled) return;
        // Our pick goes first, like on the other suggestion screens
        setOptions([...pairs].sort((a, b) => Number(!!b.pick) - Number(!!a.pick)));
        setStatus('ready');

        // Coming back with their own text: remember it as their draft
        const hasText = isFilled(current[titleField.id]) || isFilled(current[subField.id]);
        if (round === 0 && hasText && !pairs.some(matches)) setOwnDraft(current);
      })
      .catch(() => {
        if (cancelled) return;
        // Keep the old set if a refresh fails; with nothing at all, just the boxes
        setStatus(options.length ? 'ready' : 'error');
      });

    return () => {
      cancelled = true;
    };
  }, [round]); // eslint-disable-line react-hooks/exhaustive-deps

  const handleType = (field) => (e) => {
    const text = e.target.value.replace(/\n/g, ' ');
    const draft = { ...current, [field.id]: text };
    onChange(text, field.id);
    // Typed the highlighted words away: the highlight goes with them
    const k = hlKey(field);
    if (k && current[k] && !highlightRange(text, current[k])) {
      onChange('', k);
      draft[k] = '';
    }
    setOwnDraft(draft);
  };

  const setPhrase = (field) => (phrase) => {
    onChange(phrase, hlKey(field));
    setOwnDraft({ ...current, [hlKey(field)]: phrase });
  };

  // Fill both boxes, then put the cursor at the end of the headline
  // so it's obvious the text now lives in the boxes and can be edited
  const usePair = (o) => {
    fillFrom(o);
    requestAnimationFrame(() => {
      const box = titleRef.current;
      if (!box) return;
      box.focus();
      box.setSelectionRange(o[titleField.id].length, o[titleField.id].length);
    });
  };

  const bringBack = () => fillFrom(ownDraft);

  const loading = status === 'loading';
  const canRestore =
    ownDraft &&
    (isFilled(ownDraft[titleField.id]) || isFilled(ownDraft[subField.id])) &&
    (ownDraft[titleField.id] !== current[titleField.id] ||
      ownDraft[subField.id] !== current[subField.id]);

  const renderBox = (field, ref, onEnter, isTitle) => {
    const value = current[field.id];
    const showCount = field.maxLength && value.length >= field.maxLength - COUNT_FROM_END;
    const k = hlKey(field);
    const taken = isTitle && nameTaken;
    const boxProps = {
      autoFocus: isTitle,
      rows: 2,
      className: `qinput__text qinput__blank spick__textarea ${isTitle ? 'hpick__title' : 'hpick__sub'} ${taken ? NAME_TAKEN_CLASS : ''}`,
      'aria-invalid': taken || undefined,
      'aria-describedby': taken && showTaken ? 'hpick-taken' : undefined,
      maxLength: field.maxLength,
      placeholder: field.placeholder,
      onChange: handleType(field),
      // Tells the example panel which box to highlight
      onFocus: () => window.dispatchEvent(new CustomEvent(EXAMPLE_FOCUS_EVENT, { detail: { fieldId: field.id } })),
      onKeyDown: (e) => {
        if (e.key === 'Enter') {
          e.preventDefault();
          onEnter();
        }
      },
    };
    const phrase = k && highlightRange(value, current[k]) ? current[k] : '';
    return (
      <div className="qinput__field hpick__field">
        <label className="qinput__label" htmlFor={`hpick-${field.id}`}>{field.label}</label>
        {k ? (
          <HighlightTextarea
            {...boxProps}
            id={`hpick-${field.id}`}
            value={value}
            phrase={phrase}
            onPhrase={setPhrase(field)}
            textareaRef={ref}
          />
        ) : (
          <textarea {...boxProps} id={`hpick-${field.id}`} ref={ref} value={value} />
        )}
        {isTitle && <NameTaken id="hpick-taken" show={showTaken} />}
        {(k || showCount) && (
          <div className="hpick__under">
            {/* What's highlighted, or how to highlight */}
            {k ? (
              phrase ? (
                <span className="hpick__hint">
                  Highlighted:
                  {/* A tag with a ✕, like a filter tag: the ✕ removes the highlight */}
                  <span className="hpick__tag">
                    <Highlighter size={13} aria-hidden="true" />
                    <span className="hpick__tag-text">{phrase}</span>
                    <button
                      type="button"
                      className="hpick__tag-x"
                      aria-label="Remove highlight"
                      title="Remove highlight"
                      onClick={() => setPhrase(field)('')}
                    >
                      <X size={12} strokeWidth={2.5} />
                    </button>
                  </span>
                </span>
              ) : (
                <span className="hpick__hint">Tip: select words to highlight them.</span>
              )
            ) : (
              <span />
            )}
            {showCount && (
              <span className="spick__count hpick__count">
                {value.length}/{field.maxLength}
              </span>
            )}
          </div>
        )}
      </div>
    );
  };

  return (
    <div className="spick hpick">
      {/* ---------- The answer: both lines together ---------- */}
      <div className="hpick__boxes">
        {/* Enter in the headline moves to the line under it; Enter there moves on */}
        {renderBox(titleField, titleRef, () => subRef.current?.focus(), true)}
        {renderBox(subField, subRef, onSubmit, false)}
      </div>

      <div className="spick__under">
        {canRestore ? (
          <button type="button" className="spick__link" onClick={bringBack}>
            <RotateCcw size={14} /> Bring back my text
          </button>
        ) : (
          <span />
        )}
      </div>

      {/* ---------- Suggestions: pairs, in one panel ---------- */}
      {status === 'error' ? (
        <p className="spick__note">We couldn't write suggestions right now. You can write your own above.</p>
      ) : (
        <section className="spick__panel" aria-label="Suggestions" aria-busy={loading}>
          <p className="spick__heading">
            <Sparkles size={16} />
            {loading
              ? question.loadingLabel ?? 'Writing headlines from your answers…'
              : 'OpenSlate AI Suggestions!'}
          </p>

          <div className="spick__cards">
            {loading
              ? [0, 1, 2].map((i) => (
                  <div key={`skeleton-${i}`} className="spick__skeleton hpick__skeleton">
                    <div className="spick__bar" />
                    <div className="spick__bar spick__bar--short" />
                  </div>
                ))
              : options.map((o, i) => {
                  const isSelected = matches(o);
                  return (
                    <button
                      key={`${round}-${i}`}
                      type="button"
                      aria-pressed={isSelected}
                      className={`spick__card hpick__card ${isSelected ? 'spick__card--selected' : ''}`}
                      onClick={() => usePair(o)}
                    >
                      {/* Styled like the top of their page: big line, then the line under it */}
                      <span className="hpick__pair">
                        <span className="hpick__headline">
                          {withHighlight(o[titleField.id], hlKey(titleField) && o[hlKey(titleField)], 'hpick__mark')}
                        </span>
                        <span className="hpick__subheadline">{o[subField.id]}</span>
                      </span>

                      <span className="spick__footer">
                        <span className="spick__tags">
                          {o.pick && <span className="spick__badge">Our pick</span>}

                        </span>

                        {/* Looks like a button; the whole card is the real button */}
                        <span className="spick__use" aria-hidden="true">
                          {isSelected ? (
                            <>
                              <Check size={14} strokeWidth={3} /> Using this
                            </>
                          ) : (
                            <>
                              Use this <ArrowUp size={14} strokeWidth={2.5} />
                            </>
                          )}
                        </span>
                      </span>
                    </button>
                  );
                })}
          </div>

          {!loading && (
            <button
              type="button"
              className="spick__link spick__more"
              onClick={() => setRound((r) => r + 1)}
            >
              <RefreshCw size={14} /> Write 3 new ones
            </button>
          )}
        </section>
      )}
    </div>
  );
}