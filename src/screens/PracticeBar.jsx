import { useRef } from 'react';
import './PracticeBar.css'; // after ZoomMeetingPage.css and CallPeople.css, whose look it uses

// ------------------------------------------------------------
// Over the coach's room (ZoomMeetingPage) until they go live. A webinar
// always opens in practice: they're in there alone, and viewers wait on
// "Starting soon" (JoinMeetingPage).
//
//   Practice session. Viewers can’t see or hear you yet.  12 waiting  [Go live]
//
// waiting:  how many viewers have joined and are waiting
// onGoLive: they said yes to "Ready to go live?"
// ------------------------------------------------------------
export default function PracticeBar({ waiting, onGoLive }) {
  const dialog = useRef(null);
  return (
    <div className="pb">
      <p className="pb__text">
        <strong>Practice session.</strong> Viewers can’t see or hear you yet.
      </p>
      {waiting > 0 && (
        <span className="pb__waiting" role="status">
          {waiting} waiting
        </span>
      )}
      <button type="button" className="pb__go" onClick={() => dialog.current.showModal()}>
        Go live
      </button>

      <dialog className="cpl__dialog" ref={dialog} aria-labelledby="pb-title">
        <h2 className="cpl__dialog-title" id="pb-title">
          Ready to go live?
        </h2>
        <p className="cpl__dialog-text">Viewers will be able to see and hear you.</p>
        <div className="cpl__dialog-actions">
          <button type="button" className="zm__secondary" onClick={() => dialog.current.close()}>
            Cancel
          </button>
          <button type="button" className="zm__primary" autoFocus onClick={onGoLive}>
            Go live
          </button>
        </div>
      </dialog>
    </div>
  );
}
