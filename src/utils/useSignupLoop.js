import { useEffect, useRef, useState } from 'react';

// Runs the sign-up pop-ups: one at a time, `total` of them.
// Returns how many have shown so far and whether one is on screen now.
//   firstDelay / visibleFor / pause: timings in ms
//   restart: start over after the last one (the example panel's demo)
//   canShow(): optional; while it's false the next pop-up waits
//              (the page: never cover the hero button)
export default function useSignupLoop({ enabled, total, firstDelay = 2000, visibleFor = 5000, pause = 5000, restart = false, canShow }) {
  const [count, setCount] = useState(0);
  const [shown, setShown] = useState(false);
  const canShowRef = useRef(canShow);
  canShowRef.current = canShow;

  useEffect(() => {
    setCount(0);
    setShown(false);
    if (!enabled || total <= 0) return undefined;
    let timer;
    let n = 0;
    const show = () => {
      if (canShowRef.current && !canShowRef.current()) {
        timer = setTimeout(show, 500);
        return;
      }
      n += 1;
      setCount(n);
      setShown(true);
      timer = setTimeout(() => {
        setShown(false);
        if (n < total) {
          timer = setTimeout(show, pause);
        } else if (restart) {
          timer = setTimeout(() => {
            n = 0;
            setCount(0);
            timer = setTimeout(show, pause);
          }, pause);
        }
      }, visibleFor);
    };
    timer = setTimeout(show, firstDelay);
    return () => clearTimeout(timer);
  }, [enabled, total, firstDelay, visibleFor, pause, restart]);

  return { count, shown, hide: () => setShown(false) };
}
