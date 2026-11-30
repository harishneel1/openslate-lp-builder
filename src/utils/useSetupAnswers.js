import { useEffect, useState } from 'react';
import { SETUP_CHANGED_EVENT, SETUP_STORAGE_KEY } from '../data/myPage';
import { loadAnswers } from '../data/myProfile';

// ------------------------------------------------------------
// The setup answers: their page (link, name, bio) and their calls.
// Shared by My offerings (MyPageSetup.jsx) and the 1:1 calls tab
// (CallsPage.jsx), which both change them. Only one of the two is on
// screen at a time, and each reads the answers fresh when it opens.
// Every change is saved in this browser straight away, and the sidebar
// card hears about it (SETUP_CHANGED_EVENT).
//
// A call can also change from its contract, in another tab (the call
// editor's "Edit contract" opens one; callContracts.js). Those answers
// are read in again here, so this screen never saves over them.
// ------------------------------------------------------------
export function useSetupAnswers() {
  const [answers, setAnswers] = useState(loadAnswers);

  useEffect(() => {
    try {
      const next = JSON.stringify(answers);
      if (localStorage.getItem(SETUP_STORAGE_KEY) === next) return; // already saved (read in from another tab)
      localStorage.setItem(SETUP_STORAGE_KEY, next);
      window.dispatchEvent(new Event(SETUP_CHANGED_EVENT));
    } catch {
      // Storage full or blocked: answers still work for this visit
    }
  }, [answers]);

  // Saved in another tab: take those
  useEffect(() => {
    const fromOtherTab = (e) => {
      if (e.key === SETUP_STORAGE_KEY) setAnswers(loadAnswers());
    };
    window.addEventListener('storage', fromOtherTab);
    return () => window.removeEventListener('storage', fromOtherTab);
  }, []);

  return [answers, setAnswers];
}
