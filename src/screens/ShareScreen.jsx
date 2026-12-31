import { useEffect, useRef } from 'react';
import { MonitorUp } from 'lucide-react';
import './ShareScreen.css';

// ------------------------------------------------------------
// Sharing the screen in a 1:1 call or a group class: the coach's (ZoomMeetingPage) or the
// guest's (JoinMeetingPage), with useScreenShare in utils/callDevices.js. Share in the toolbar opens the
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
//
// The other person sees TheirScreen in the same place: who's sharing. The
// picture itself comes from Zoom, once it's connected.
//
// One person shares at a time, as in Zoom: the coach's Share takes over
// from the guest's; the guest waits for the coach to stop.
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
          <p>Go to whatever you want to show. Your meeting stays open here.</p>
        </div>
      ) : (
        <video ref={ref} className="shs__video" autoPlay muted playsInline aria-label="What you’re sharing" />
      )}
    </div>
  );
}

export function TheirScreen({ name }) {
  return (
    <div className="shs__screen">
      <div className="shs__whole">
        <MonitorUp size={40} aria-hidden="true" />
        <p className="shs__whole-title" role="status">
          {name} is sharing their screen
        </p>
        <p>Prototype: what they share shows here once Zoom is connected.</p>
      </div>
    </div>
  );
}

// The computer itself won't let the browser record the screen
export function ShareBlocked() {
  return (
    <p className="zm__notice" role="status">
      Your computer isn’t letting this browser share the screen. Allow it in your computer’s privacy settings, under screen
      recording, then click Share again.
    </p>
  );
}
