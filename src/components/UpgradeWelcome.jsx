import { useEffect, useRef } from 'react';
import { Check } from 'lucide-react';
import { DASHBOARD_URL } from '../data/coachLogin';
import { showDate } from '../data/coachAccount';
import { PLAN_INFO } from '../data/plan';
import './UpgradeWelcome.css';

// ------------------------------------------------------------
// "You're on Pro": the whole screen, once, right after they've paid for an
// upgrade (PlansPage.jsx). Confetti bursts behind the plan's name, then
// what they've just unlocked ticks in one by one.
//
//                 You’re on
//                   Pro
//      ✓ 0% commission on every sale
//      ✓ Unlimited students
//      ✓ 200 GB cloud storage
//            [Go to dashboard]
//
// Pro in its sunrise colours, Growth dark with gold, as their cards on
// Plan & billing. Escape closes it, back to the pricing page. Anyone who's
// asked their device for less motion gets it all at once, no confetti.
//
// id: the plan they're on now. from: the one they were on
// next: when the next payment is (ms). onClose()
// ------------------------------------------------------------

// What's new, by where they've come from
const UNLOCKED = {
  pro: { basic: ['0% commission on every sale', 'Unlimited students', '200 GB cloud storage'] },
  growth: {
    basic: ['0% commission on every sale', 'Unlimited students', '1 TB cloud storage'],
    pro: ['1 TB cloud storage', '150,000 live video minutes a month', 'Dedicated success manager'],
  },
};

const COLOURS = {
  pro: ['#e0631b', '#e8537a', '#f5b52e', '#ffffff', '#8f3d06'],
  growth: ['#f5c542', '#e8a13a', '#fff1c9', '#c8812b', '#ffffff'],
};

export default function UpgradeWelcome({ id, from, next, onClose }) {
  const ref = useRef(null);
  useEffect(() => {
    const dialog = ref.current;
    if (dialog && !dialog.open) dialog.showModal();
    return () => dialog?.open && dialog.close();
  }, []);

  return (
    <dialog
      ref={ref}
      className={`upw upw--${id}`}
      aria-labelledby="upw-title"
      onCancel={(e) => {
        e.preventDefault();
        onClose();
      }}
    >
      <Confetti colours={COLOURS[id]} />
      <div className="upw__in">
        <h2 className="upw__title" id="upw-title">
          You’re on <span className="upw__plan">{PLAN_INFO[id].name}</span>
        </h2>
        <ul className="upw__list">
          {UNLOCKED[id][from].map((text) => (
            <li key={text}>
              <span className="upw__tick">
                <Check size={16} strokeWidth={3} aria-hidden="true" />
              </span>
              {text}
            </li>
          ))}
        </ul>
        <div className="upw__foot">
          <a className="upw__btn" href={DASHBOARD_URL}>
            Go to dashboard
          </a>
          <p className="upw__next">Your next payment is on {showDate(next)}</p>
        </div>
      </div>
    </dialog>
  );
}

// ---------- Confetti ----------
// One burst from behind the plan's name, falling off the screen, drawn on
// a canvas that never blocks a click
const PIECES = 170;
const LASTS_MS = 4500;

function Confetti({ colours }) {
  const ref = useRef(null);
  useEffect(() => {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return undefined;
    const canvas = ref.current;
    const ctx = canvas.getContext('2d');
    const scale = Math.min(window.devicePixelRatio || 1, 2);
    const width = window.innerWidth;
    const height = window.innerHeight;
    canvas.width = width * scale;
    canvas.height = height * scale;
    ctx.scale(scale, scale);

    // Wide screens throw it further, so it reaches the edges
    const reach = Math.max(520, Math.min(width, 1500));
    const pieces = Array.from({ length: PIECES }, (_, i) => {
      const angle = Math.random() * Math.PI * 2;
      const speed = (0.35 + Math.random() * 1.25) * reach;
      return {
        x: width / 2,
        y: height * 0.34,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed * 0.75 - height * 0.5,
        w: 7 + Math.random() * 6,
        h: 9 + Math.random() * 9,
        round: i % 4 === 0,
        turn: Math.random() * 6,
        spin: (Math.random() - 0.5) * 12,
        colour: colours[i % colours.length],
      };
    });

    let frame;
    let before = null;
    let age = 0;
    const draw = (now) => {
      const dt = Math.min((now - (before ?? now)) / 1000, 0.05);
      before = now;
      age += dt * 1000;
      ctx.clearRect(0, 0, width, height);
      ctx.globalAlpha = Math.min(1, Math.max(0, (LASTS_MS - age) / 900));
      const drag = Math.exp(-1.7 * dt);
      pieces.forEach((p) => {
        p.vx *= drag;
        p.vy = p.vy * drag + 620 * dt;
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.turn += p.spin * dt;
        ctx.save();
        ctx.translate(p.x, p.y);
        ctx.rotate(p.turn);
        ctx.scale(1, Math.cos(p.turn * 1.7)); // tumbles as it falls
        ctx.fillStyle = p.colour;
        if (p.round) {
          ctx.beginPath();
          ctx.arc(0, 0, p.w / 2, 0, Math.PI * 2);
          ctx.fill();
        } else {
          ctx.fillRect(-p.w / 2, -p.h / 2, p.w, p.h);
        }
        ctx.restore();
      });
      if (age < LASTS_MS) frame = requestAnimationFrame(draw);
      else ctx.clearRect(0, 0, width, height);
    };
    frame = requestAnimationFrame(draw);
    return () => cancelAnimationFrame(frame);
  }, [colours]);
  return <canvas ref={ref} className="upw__confetti" aria-hidden="true" />;
}
