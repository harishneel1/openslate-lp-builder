import { useEffect, useRef } from 'react';
import { MonitorUp } from 'lucide-react';
import './ShareScreen.css';

// ------------------------------------------------------------
// The coach sharing their screen in a 1:1 call (ZoomMeetingPage;
// useScreenShare in utils/callDevices.js). Share in the toolbar opens the
// browser's own picker; then:
//
//   ┌ You are sharing a window              [Stop share] ┐
//   │ ┌──────────────────────────────┐  ┌──────┐         │
//   │ │        what's shared         │  │  HN  │         │
//   │ │                              │  ├──────┤         │
//   │ │                              │  │  P   │         │
//   │ └──────────────────────────────┘  └──────┘         │
//
// The entire screen isn't shown back to them: it would hold this page,
// showing itself again and again.
// ------------------------------------------------------------

const WHAT = { monitor: 'your entire screen', window: 'a window', browser: 'a browser tab' };

export function SharingBar({ surface, onStop }) {
  return (
    <div className="shs__bar" role="status">
      <span>
        You are sharing <strong>{WHAT[surface] ?? 'your screen'}</strong>
      </span>
      <button type="button" className="shs__stop" onClick={onStop}>
        Stop share
      </button>
    </div>
  );
}

export function SharedScreen({ stream, surface }) {
  const ref = useRef(null);
  const whole = surface === 'monitor';
  useEffect(() => {
    if (ref.current) ref.current.srcObject = stream;
  }, [stream, whole]);

  return (
    <div className="shs__screen">
      {whole ? (
        <div className="shs__whole">
          <MonitorUp size={40} aria-hidden="true" />
          <p className="shs__whole-title">Your entire screen is being shared</p>
          <p>Go to whatever you want to show. This call stays open here.</p>
        </div>
      ) : (
        <video ref={ref} className="shs__video" autoPlay muted playsInline aria-label="What you’re sharing" />
      )}
    </div>
  );
}
