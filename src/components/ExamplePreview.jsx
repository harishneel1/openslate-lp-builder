import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { Info } from 'lucide-react';
import { referenceImage, referenceAnnotations, EXAMPLE_FOCUS_EVENT } from '../data/referenceAnnotations';
import { lastUrgency, seatPlan, seatsAfter, SAMPLE_NAMES, URGENCY_EVENT, DEFAULT_SEAT_LIMIT } from '../data/urgency';
import useSignupLoop from '../utils/useSignupLoop';
import './ExamplePreview.css';

// ---------- Layout (pixels) ----------
const PAD = 10;            // space between the content and the dashed box
const LABEL_H = 30;        // height of the "This is your headline" pill
const LABEL_GAP = 26;      // room for the arrow between the pill and the box
const TIP_W = 260;         // width of the teaching bubble
const TIP_H = 84;          // its rough height (2–3 lines), for fitting only
const TIP_GAP = 34;        // room for the arrow between the box and the bubble
const EDGE = 12;           // keep bubbles this far from the panel edges

const ABOVE = LABEL_H + LABEL_GAP;  // everything that sits above the box

const clamp = (v, min, max) => Math.max(min, Math.min(v, max));

// Right-hand panel on the landing questions: a finished example page,
// scrolled to the part this question fills in. That part gets a dashed
// box, a pill naming it, and a bubble saying why it matters.
// Returns null when the question has no annotation.
export default function ExamplePreview({ questionId }) {
  // A screen with several boxes (headline + subheadline) can highlight just
  // the one being typed in: its inputs send EXAMPLE_FOCUS_EVENT with a field
  // id, and the annotation's parts[fieldId] is shown instead of the whole.
  const [focused, setFocused] = useState(null);
  useEffect(() => {
    setFocused(null);
    const onFocus = (e) => setFocused(e.detail?.fieldId ?? null);
    window.addEventListener(EXAMPLE_FOCUS_EVENT, onFocus);
    return () => window.removeEventListener(EXAMPLE_FOCUS_EVENT, onFocus);
  }, [questionId]);
  const whole = referenceAnnotations[questionId];
  // Before anything's focused: the part named by defaultPart (the box that
  // starts with the cursor), or the whole section
  const part = whole?.parts?.[focused] ?? whole?.parts?.[whole?.defaultPart] ?? null;
  const note = part ? { ...whole, ...part } : whole;
  const markKey = `${questionId}-${part ? focused ?? 'default' : 'all'}`;
  const viewportRef = useRef(null);
  const [size, setSize] = useState({ w: 0, h: 0 });
  const demo = useUrgencyDemo(questionId === 'urgency');
  const noMarks = questionId === 'urgency' && !demo.settings.showSeats;

  // Everything is worked out in pixels, so track the panel's size
  useLayoutEffect(() => {
    const el = viewportRef.current;
    if (!el) return;
    const measure = () => setSize({ w: el.clientWidth, h: el.clientHeight });
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  if (!note) return null;

  const { w, h } = size;
  const stageH = (w * referenceImage.height) / referenceImage.width;

  // The dashed box: the measured area plus a little breathing room
  const box = {
    left: Math.max(2, (note.box.x / 100) * w - PAD),
    top: (note.box.y / 100) * stageH - PAD,
    width: (note.box.w / 100) * w + PAD * 2,
    height: (note.box.h / 100) * stageH + PAD * 2,
  };
  // A box at the very top of the page (the top bar) starts at the frame's edge
  if (box.top < 2) {
    box.height -= 2 - box.top;
    box.top = 2;
  }
  box.width = Math.min(box.width, w - 2 - box.left);
  const boxRight = box.left + box.width;
  const boxBottom = box.top + box.height;

  // Where the bubble's top goes: just under the box, or further down when
  // the annotation says (tipY: hero parts, so the bubble sits below the
  // hero instead of covering it)
  // labelBelow (the top bar): the pill goes under the box, the bubble under the pill
  const below_ = note.labelBelow;
  const tipTop = below_
    ? boxBottom + LABEL_GAP + LABEL_H + 18
    : note.tipY != null ? Math.max(boxBottom + TIP_GAP, (note.tipY / 100) * stageH) : boxBottom + TIP_GAP;
  const below = tipTop - boxBottom + TIP_H; // everything under the box

  // Short boxes: pill above, bubble below, all three centred in the panel.
  // Tall boxes (long lists): pill above, box starts near the top, and the
  // bubble sits over the bottom of the panel, inside the box.
  const fits = ABOVE + box.height + below + EDGE * 2 <= h;
  const blockTop = box.top - ABOVE;
  const offset = fits
    ? blockTop - (h - (ABOVE + box.height + below)) / 2
    : blockTop - EDGE;
  const scroll = clamp(offset, 0, Math.max(0, stageH - h));

  // Pill: above the box, lined up with its left edge
  const label = below_
    ? { left: clamp(boxRight - 220, EDGE, w - EDGE - 220), top: boxBottom + LABEL_GAP }
    : { left: clamp(box.left, EDGE, w - EDGE - 200), top: box.top - ABOVE };

  // Bubble: below the box, lined up with its right edge
  const tipLeft = clamp(boxRight - TIP_W, EDGE, w - EDGE - TIP_W);
  // A hero part on a short screen: the hero is too tall for the bubble to
  // fit below it, and inside the frame it would cover the hero again. It
  // goes under the frame instead, with no arrow.
  const outside = note.tipY != null && !fits;
  const tip = fits
    ? { left: tipLeft, top: tipTop }
    : { left: tipLeft, top: scroll + h - EDGE, inside: true }; // anchored by its bottom

  // Arrows: gentle curves from each bubble to the box edge
  const labelFrom = below_ ? { x: label.left + 150, y: label.top - 2 } : { x: label.left + 22, y: label.top + LABEL_H + 2 };
  const labelTo = below_ ? { x: label.left + 130, y: boxBottom + 4 } : { x: label.left + 46, y: box.top - 4 };
  const tipFrom = { x: tip.left + TIP_W - 48, y: tip.top - 2 };
  const tipTo = { x: tip.left + TIP_W - 84, y: boxBottom + 4 };
  const curve = (a, b, bend) =>
    `M ${a.x} ${a.y} Q ${(a.x + b.x) / 2 + bend} ${(a.y + b.y) / 2} ${b.x} ${b.y}`;

  return (
    <div className="ex">
      <p className="ex__caption">Example of a finished page</p>
      <p className="ex__note">
        <Info size={14} /> Your answer goes in the highlighted spot. You'll pick your own design later.
      </p>

      <div className={`ex__frame ${outside ? 'ex__frame--short' : ''}`}>
        <div className="ex__browserbar" aria-hidden="true">
          <span className="ex__dots"><span /><span /><span /></span>
        </div>

        <div className="ex__viewport" ref={viewportRef}>
          {w > 0 && (
            <div className="ex__stage" style={{ height: stageH, transform: `translateY(${-scroll}px)` }}>
              <img
                className="ex__image"
                src={referenceImage.src}
                alt="An example webinar landing page"
                draggable="false"
                onLoad={(e) => {
                  // The boxes were measured on one exact screenshot; warn if this isn't it
                  const { naturalWidth: nw, naturalHeight: nh } = e.currentTarget;
                  const expected = referenceImage.height / referenceImage.width;
                  if (Math.abs(nh / nw - expected) > 0.01) {
                    console.warn(
                      `Example image is ${nw}×${nh}, but the boxes were measured on ` +
                        `${referenceImage.width}×${referenceImage.height}. Highlights will be in the wrong place.`
                    );
                  }
                }}
              />

              {/* Create urgency: the seat count on the bar, ticking with the pop-ups */}
              {questionId === 'urgency' && <UrgencyBar w={w} demo={demo} />}

              {/* Gently dims the rest of the page; slides between questions.
                  Create urgency with seats off: nothing to point at on the
                  bar, so no box (the pop-ups show on their own) */}
              {!noMarks && <div className="ex__spot" style={box} />}

              {/* Box, arrows and bubbles fade in once the page has moved */}
              {!noMarks && <div className="ex__marks" key={markKey}>
                <svg className="ex__svg" width={w} height={stageH} aria-hidden="true">
                  <defs>
                    <marker
                      id="ex-arrowhead"
                      viewBox="0 0 10 10"
                      refX="7"
                      refY="5"
                      markerWidth="7"
                      markerHeight="7"
                      orient="auto-start-reverse"
                    >
                      <path d="M 1 1 L 8 5 L 1 9" className="ex__arrowhead" />
                    </marker>
                  </defs>
                  <rect
                    className="ex__box"
                    x={box.left}
                    y={box.top}
                    width={box.width}
                    height={box.height}
                    rx="12"
                  />
                  <path className="ex__arrow" d={curve(labelFrom, labelTo, 14)} markerEnd="url(#ex-arrowhead)" />
                  {!tip.inside && !outside && !below_ && (
                    <path className="ex__arrow" d={curve(tipFrom, tipTo, -18)} markerEnd="url(#ex-arrowhead)" />
                  )}
                </svg>

                <p className="ex__label" style={{ left: label.left, top: label.top }}>
                  {note.label}
                </p>
                {!outside && (
                  <p
                    className={`ex__tip ${tip.inside ? 'ex__tip--inside' : ''}`}
                    style={{ left: tip.left, top: tip.top, width: TIP_W }}
                  >
                    {note.tip}
                  </p>
                )}
              </div>}
            </div>
          )}
          {questionId === 'urgency' && <UrgencyToast demo={demo} />}
        </div>
      </div>

      {outside && (
        <p className="ex__tip ex__tip--below" key={markKey}>
          {note.tip}
        </p>
      )}
    </div>
  );
}

// ---------- Create urgency: a live demo on the example ----------
// While they're on the Create urgency step, a pop-up slides in at the
// bottom left every ~3 seconds with a new name, and the seat count on the
// bar goes up with it: 80 → 81 → 82 of 100 while the pop-ups say
// 20 → 19 → 18 seats left. Then it starts over. It follows the step's
// switches (sent with URGENCY_EVENT): seats off clears the count, pop-ups
// off stops the pop-ups. Sample numbers, like the step says.
const DEMO = { firstDelay: 900, visibleFor: 2200, pause: 800, rounds: 6 };

function useUrgencyDemo(active) {
  const [settings, setSettings] = useState(
    () => lastUrgency() ?? { showSeats: true, showPopups: true, seatLimit: DEFAULT_SEAT_LIMIT }
  );
  useEffect(() => {
    if (!active) return undefined;
    const last = lastUrgency();
    if (last) setSettings(last);
    const on = (e) => setSettings(e.detail);
    window.addEventListener(URGENCY_EVENT, on);
    return () => window.removeEventListener(URGENCY_EVENT, on);
  }, [active]);

  const plan = seatPlan(settings.seatLimit || DEFAULT_SEAT_LIMIT);
  const total = settings.showSeats ? Math.min(plan.popups, DEMO.rounds) : DEMO.rounds;
  const loop = useSignupLoop({
    enabled: active && settings.showPopups,
    total,
    firstDelay: DEMO.firstDelay,
    visibleFor: DEMO.visibleFor,
    pause: DEMO.pause,
    restart: true,
  });
  const seats = { ...seatsAfter(plan, loop.count), total: plan.total };
  const name = SAMPLE_NAMES[Math.max(0, loop.count - 1) % SAMPLE_NAMES.length];
  return { settings, seats, name, shown: loop.shown, count: loop.count };
}

// Drawn over the screenshot's own "62 seats claimed of 150", in the bar's colours.
// Measured on the 1501px-wide screenshot: the bar is 57px tall.
const BAR = { width: 1501, height: 57, seatsLeft: 1225, padRight: 31, font: 17 };

function UrgencyBar({ w, demo }) {
  const k = w / BAR.width;
  const { settings, seats } = demo;
  return (
    <div
      className="ex__seats"
      aria-hidden="true"
      style={{
        left: BAR.seatsLeft * k,
        height: BAR.height * k,
        paddingRight: BAR.padRight * k,
        fontSize: BAR.font * k,
      }}
    >
      {settings.showSeats && (
        <span key={seats.claimed} className="ex__seats-text">
          <strong>{seats.claimed}</strong> seats claimed of <strong>{seats.total}</strong>
        </span>
      )}
    </div>
  );
}

function UrgencyToast({ demo }) {
  const { settings, seats, name, shown, count } = demo;
  if (!settings.showPopups || count === 0) return null;
  return (
    <div className={`ex__toast ${shown ? 'ex__toast--shown' : ''}`} aria-hidden="true">
      <span className="ex__toast-avatar">{name.charAt(0)}</span>
      <span className="ex__toast-body">
        <span className="ex__toast-line">
          <strong>{name}</strong> just signed up
        </span>
        <span className="ex__toast-sub">{settings.showSeats ? `${seats.left} seats left` : 'just now'}</span>
      </span>
    </div>
  );
}
