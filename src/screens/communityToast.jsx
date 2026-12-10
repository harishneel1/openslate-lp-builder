import { useEffect } from 'react';
import { useToast } from '../components/Toast';

// ------------------------------------------------------------
// The app's toast (components/Toast.jsx) for the Feed and Messages: one
// at the bottom of the Community page (CommunityPage.jsx), however deep
// the action was. Anything there says what it did with say():
//
//   say('Post deleted');                   // green tick
//   say('That didn’t save. Try again.', 'error');
//
// A new one replaces the one showing.
// ------------------------------------------------------------
const SAID = 'community-toast';

export function say(text, tone = 'ok') {
  window.dispatchEvent(new CustomEvent(SAID, { detail: { text, tone } }));
}

// Says it when it worked, or that it didn't save
export const sayIf = (ok, text) => (ok ? say(text) : say('That didn’t save. Try again.', 'error'));

export default function CommunityToast() {
  const [toast, tell] = useToast();
  useEffect(() => {
    const show = (e) => tell(e.detail.text, e.detail.tone);
    window.addEventListener(SAID, show);
    return () => window.removeEventListener(SAID, show);
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  return toast;
}
