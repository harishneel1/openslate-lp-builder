import { useEffect, useRef, useState } from 'react';
import { Check, X } from 'lucide-react';
import './Toast.css';

// ------------------------------------------------------------
// The dark note at the bottom of the screen after an action
// ("✓ Card text saved"), shared so every page shows the same one.
// It's the look Courses and Contracts already use (crs__notice,
// ct__notice), which can move onto this over time.
//
//   const [toast, tell] = useToast();
//   tell('Card text saved');            // green tick
//   tell('We couldn’t save it', 'error'); // red cross
//   ...
//   {toast}   // anywhere in the page; it's pinned to the screen
//
// It fades after SHOW_MS; a new message replaces the one showing.
// ------------------------------------------------------------
const SHOW_MS = 3200;

export function useToast() {
  const [notice, setNotice] = useState(null); // { text, tone, n }
  const timer = useRef(null);
  useEffect(() => () => clearTimeout(timer.current), []);

  const tell = (text, tone = 'ok') => {
    clearTimeout(timer.current);
    setNotice({ text, tone, n: Date.now() });
    timer.current = setTimeout(() => setNotice(null), SHOW_MS);
  };

  return [<Toast key="toast" notice={notice} />, tell];
}

export default function Toast({ notice }) {
  return (
    <div className="toast-wrap" aria-live="polite">
      {notice && (
        <p key={notice.n} className={`toast ${notice.tone === 'error' ? 'toast--error' : ''}`}>
          {notice.tone === 'error' ? (
            <X size={16} aria-hidden="true" />
          ) : (
            <Check size={16} strokeWidth={3} aria-hidden="true" />
          )}
          {notice.text}
        </p>
      )}
    </div>
  );
}
