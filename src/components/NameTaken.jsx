import { TAKEN_MESSAGE } from '../data/uniqueNames';
import './NameTaken.css';

// ------------------------------------------------------------
// "This name is already taken." in red under a name field (data/uniqueNames.js).
// Give the field NAME_TAKEN_CLASS too, for its red border, and point its
// aria-describedby at id while the message shows.
// id: the message's id
// show: false renders nothing (pass useShownAfterPause's answer, so it
//   waits until typing stops)
// ------------------------------------------------------------
export const NAME_TAKEN_CLASS = 'name-taken-input';

export default function NameTaken({ id, show }) {
  if (!show) return null;
  return (
    <p id={id} className="name-taken" role="alert">
      {TAKEN_MESSAGE}
    </p>
  );
}
