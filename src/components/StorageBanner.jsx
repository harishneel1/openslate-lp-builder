import { useEffect, useState } from 'react';
import { Cloud, X } from 'lucide-react';
import { PLANS_HREF, assetsOf, formatBytes, onStorageChange, usageOf } from '../data/cloudStorage';
import { PLAN_IDS, PLAN_INFO, usePlan } from '../data/plan';
import './StudentBanner.css'; // the same strip

// ------------------------------------------------------------
// A strip under the top bar when their plan's storage runs short.
//
//   80% or more  [☁] Your storage is almost full. You’ve used 17 GB of
//                    the 20 GB in your Basic plan.   [See Pro plan] [×]
//   full         [☁] Your storage is full. Upgrade to the Pro plan to
//                    keep uploading.                      [Upgrade]
//
// The button is always about the next plan up. Growth is the top one, so
// there it opens Cloud Storage instead, to free up space.
// The first can be closed, and stays closed until storage is full (or
// drops under 80% and comes back). The second stays until there's room.
//
// webinars: every webinar session (their recordings count)
// onOpenStorage(): go to Cloud Storage; null when they're already there
// children: what shows here when storage has nothing to say (the student
//   banner), so there's never one on top of the other
// ------------------------------------------------------------

const CLOSED_KEY = 'pagebuilder:storage-banner-closed';
const TICK_MS = 60_000; // a recording turns ready with time, not an event

function loadClosed() {
  try {
    return localStorage.getItem(CLOSED_KEY) === '1';
  } catch {
    return false;
  }
}

function saveClosed(closed) {
  try {
    if (closed) localStorage.setItem(CLOSED_KEY, '1');
    else localStorage.removeItem(CLOSED_KEY);
  } catch {
    // fine: it just comes back after a reload
  }
}

export default function StorageBanner({ webinars = [], onOpenStorage, children = null }) {
  const plan = usePlan();
  const [, setTick] = useState(0);
  useEffect(() => {
    const update = () => setTick((n) => n + 1);
    const stop = onStorageChange(update);
    const id = setInterval(update, TICK_MS);
    return () => {
      stop();
      clearInterval(id);
    };
  }, []);
  const { used, free, level } = usageOf(assetsOf({ webinars }));
  const full = level === 'full';

  const [closed, setClosed] = useState(loadClosed);
  // Under 80% again: the next time they reach it, it shows again
  if (level === 'ok' && closed) setClosed(false);
  useEffect(() => saveClosed(closed), [closed]);

  if (level === 'ok' || (closed && !full)) return children;

  const nextPlan = PLAN_INFO[PLAN_IDS[PLAN_IDS.indexOf(plan.id) + 1]]?.name ?? null;
  return (
    <div className="stubanner" role="region" aria-label="Your storage">
      <span className="stubanner__icon" aria-hidden="true">
        <Cloud size={18} />
      </span>
      <p className="stubanner__text">
        {full ? (
          <>
            <strong>Your storage is full.</strong>{' '}
            {nextPlan ? `Upgrade to the ${nextPlan} plan to keep uploading.` : 'Delete files you don’t need to keep uploading.'}
          </>
        ) : (
          <>
            <strong>Your storage is almost full.</strong> You’ve used {formatBytes(used)} of the {formatBytes(free)} in
            your {PLAN_INFO[plan.id].name} plan.
          </>
        )}
      </p>
      {nextPlan ? (
        <a className="stubanner__btn" href={PLANS_HREF}>
          {full ? 'Upgrade' : `See ${nextPlan} plan`}
        </a>
      ) : (
        onOpenStorage && (
          <button type="button" className="stubanner__btn" onClick={onOpenStorage}>
            Open Cloud Storage
          </button>
        )
      )}
      {!full && (
        <button type="button" className="stubanner__close" aria-label="Close" onClick={() => setClosed(true)}>
          <X size={18} aria-hidden="true" />
        </button>
      )}
    </div>
  );
}
