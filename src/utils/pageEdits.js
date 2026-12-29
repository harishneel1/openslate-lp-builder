import { ownContract, webinarContractFields, withSeriesIds, withSharedChanges } from '../data/webinar';
import { saveWebinarContract } from '../data/mockServices';
import { loadSaved, saveProgress } from './storage';

// ------------------------------------------------------------
// Saving what was changed on the landing page itself (edit mode in
// PreviewPage.jsx).
//
// The page is open in its own tab, while the dashboard may be open in
// another with its own copy of every webinar. So a save here:
//   1. puts only the answers that changed into the latest save, and into the
//      webinar's other sessions still to come (withSharedChanges)
//   2. brings their sign-up pages (contracts) up to date
//   3. leaves a note in localStorage. The dashboard hears it (the browser's
//      storage event) and takes the change in, so it never saves its older
//      copy over it (App.jsx).
// ------------------------------------------------------------

export const PAGE_EDIT_KEY = 'pagebuilder:page-edit';

const same = (a, b) => JSON.stringify(a ?? null) === JSON.stringify(b ?? null);

// before: the answers when the screen opened. after: as they are now.
// themeId: a new theme (data/themes.js), or left out to keep the one it has.
// Returns false if it couldn't be saved.
export function savePageEdit(funnelId, before, after, themeId = null) {
  const saved = loadSaved();
  const funnels = withSeriesIds(Array.isArray(saved.funnels) ? saved.funnels.filter((f) => f && typeof f === 'object') : []);
  const old = funnels.find((f) => f.id === funnelId);
  if (!old) return false;

  const answers = { ...(old.answers ?? {}) };
  new Set([...Object.keys(before), ...Object.keys(after)]).forEach((key) => {
    if (same(before[key], after[key])) return;
    if (key in after) answers[key] = after[key];
    else delete answers[key];
  });

  const next = withSharedChanges(funnels, old, { ...old, answers, themeId: themeId ?? old.themeId, updatedAt: Date.now() });
  if (!saveProgress({ ...saved, funnels: next })) return false;

  next.forEach((f) => {
    const contract = !funnels.includes(f) && f.donePages?.includes('registration') ? ownContract(f) : null;
    if (!contract) return;
    saveWebinarContract({
      webinarId: f.id,
      contractId: contract.id,
      fields: webinarContractFields(f.answers),
      startDate: f.answers.date,
    });
  });

  try {
    // A fresh value each time, so every save fires the event
    localStorage.setItem(PAGE_EDIT_KEY, `${funnelId}|${Date.now()}`);
  } catch {
    // The change itself is saved
  }
  return true;
}

// In the dashboard, once it hears the note: its webinars, with the answers
// and theme of any that were saved more recently on their page
export function takePageEdits(funnels) {
  const saved = loadSaved().funnels;
  const byId = new Map((Array.isArray(saved) ? saved : []).filter((f) => f?.id).map((f) => [f.id, f]));
  return funnels.map((f) => {
    const newer = byId.get(f.id);
    return newer && newer.updatedAt > f.updatedAt 
      ? { ...f, answers: newer.answers, themeId: newer.themeId, updatedAt: newer.updatedAt }
      : f;
  });
}
