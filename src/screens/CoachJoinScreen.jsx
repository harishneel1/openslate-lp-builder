import { useEffect, useEffectEvent, useRef, useState } from 'react';
import { AlertTriangle, ChevronDown, Mic, MicOff, Video, VideoOff, X } from 'lucide-react';
import { mockAccount } from '../data/myPage';
import { FREE_BYTES, PLANS_HREF, assetsOf, formatBytes, onStorageChange, usageOf } from '../data/cloudStorage';
import { openDevice, problemOf, stopAll, useDevices, useMicCheck } from '../utils/callDevices';
import { loadSaved } from '../utils/storage';
import './CoachJoinScreen.css'; // after ZoomMeetingPage.css, whose colours (.zm) it uses

// ------------------------------------------------------------
// The coach's join screen for a 1:1 video call or a group class, laid out like Zoom's own
// preview. Join call on a booking opens it (ZoomMeetingPage, stage
// 'ready'); Start goes into the call. Webinars keep "Ready to join?".
//
//   ┌──────────────────────────────────────────────┐
//   │                camera preview                │
//   │               [Audio] [Video]                │
//   ├──────────────────────────────────────────────┤
//   │ [Microphone ▾]     [Camera ▾]        [Start] │
//   └──────────────────────────────────────────────┘
//   Start opens, just above it:
//                 ┌──────────────────────────────────┐
//                 │ Do you want to record this call? │
//                 │ 4.4 GB of 20 GB used             │
//                 │ [      ● Start and record      ] │
//                 │ [   Start without recording    ] │
//                 └──────────────────────────────────┘
//
// Every call starts from that choice (StartMenu), so recording can't be
// missed, and the camera keeps the room the rest of the time; it's asked every time. Audio starts
// on and video off (their name shows instead), and both carry into the
// call, with the microphone and camera picked here.
//
// The camera and microphone are the browser's own, so this works before
// Zoom is connected. Nothing is sent anywhere. The microphone is only
// checked, then let go. A blocked or missing one is turned off and says
// why; Start still works.
//
// Storage: one line under the question. Amber when almost full; when
// full, only Start without recording is left, and the line says why.
// Once in, NotRecordingBar offers Start recording if it isn't.
// ------------------------------------------------------------

// Why a camera or microphone didn't open, and what to do about it.
// problem: from problemOf (utils/callDevices.js). kind: 'camera' | 'microphone'
export function DeviceProblem({ kind, problem }) {
  const again = kind === 'camera' ? 'turn video on again' : 'turn audio on again';
  if (problem === 'blocked')
    return `Your browser is blocking the ${kind}. Allow it from the icon in the address bar, then ${again}.`;
  if (problem === 'missing')
    return `Unable to detect a ${kind}. Make sure it is powered on and connected to your computer, then ${again}.`;
  return `Your ${kind} couldn’t start. Another app may be using it. Close that app, then ${again}.`;
}

// The coach's own camera, mirrored as Zoom shows it. On while this is on
// the page; taking it off the page turns the camera off.
// onProblem('blocked' | 'missing' | 'busy'); onOpen(the camera's id)
export function LiveCamera({ deviceId = '', onProblem, onOpen }) {
  const ref = useRef(null);
  const failed = useEffectEvent((problem) => onProblem?.(problem));
  const opened = useEffectEvent((id) => onOpen?.(id));

  useEffect(() => {
    let gone = false;
    let stream = null;
    openDevice('camera', deviceId).then(
      (s) => {
        if (gone) return stopAll(s);
        stream = s;
        const [track] = s.getVideoTracks();
        track.onended = () => failed('missing'); // unplugged
        if (ref.current) ref.current.srcObject = s;
        opened(track.getSettings().deviceId ?? '');
      },
      (error) => {
        if (!gone) failed(problemOf(error));
      },
    );
    return () => {
      gone = true;
      if (stream) stopAll(stream);
    };
  }, [deviceId]);

  return <video ref={ref} className="cj__camera" autoPlay muted playsInline aria-label="Your camera" />;
}

// How full their storage is, kept current: they may free up space in
// another tab, then come back here
function readUsage() {
  const { funnels } = loadSaved();
  const webinars = (Array.isArray(funnels) ? funnels : []).filter((f) => f?.type === 'webinar');
  return usageOf(assetsOf({ webinars }));
}

function useStorageUsage() {
  const [usage, setUsage] = useState(readUsage);
  useEffect(() => onStorageChange(() => setUsage(readUsage())), []);
  return usage;
}

// muted, videoOn, micId, cameraId and their setters live in
// ZoomMeetingPage, so the call starts as it was left here.
// onJoin({ record, full }): full says it couldn't record because storage is full
// noun: 'call' or 'class', for its words
export default function CoachJoinScreen({
  noun = 'call',
  name,
  when,
  muted,
  onMuted,
  videoOn,
  onVideoOn,
  micId,
  onMic,
  cameraId,
  onCamera,
  onJoin,
}) {
  const [devices, refresh] = useDevices();
  const [micProblem, setMicProblem] = useState(null);
  const [cameraProblem, setCameraProblem] = useState(null);
  // What the browser opened when nothing was picked, so the lists show it
  const [openMic, setOpenMic] = useState('');
  const [openCamera, setOpenCamera] = useState('');

  const usage = useStorageUsage();

  // Audio on: check the microphone works, then let it go
  useMicCheck({
    on: !muted,
    micId,
    onOpen: (id) => {
      setOpenMic(id);
      setMicProblem(null);
      refresh();
    },
    onProblem: (problem) => {
      setMicProblem(problem);
      onMuted(true);
    },
  });

  return (
    <div className="zm cj">
      <header className="cj__top">
        <span className="zm__brand">
          zoom <span className="zm__mock">Mock</span>
        </span>
        <p className="cj__call">
          <span className="cj__name">{name}</span>
          {when && <span className="cj__when">{when}</span>}
        </p>
      </header>

      <main className="cj__main">
        <section className="cj__preview" aria-label="Camera preview">
          <span className="cj__me">{mockAccount.name}</span>
          {videoOn && (
            <LiveCamera
              deviceId={cameraId}
              onOpen={(id) => {
                setOpenCamera(id);
                setCameraProblem(null);
                refresh();
              }}
              onProblem={(problem) => {
                setCameraProblem(problem);
                onVideoOn(false);
              }}
            />
          )}
          <div className="cj__av">
            <button
              type="button"
              className={muted ? 'cj__av-btn cj__av-btn--off' : 'cj__av-btn'}
              aria-pressed={!muted}
              onClick={() => onMuted(!muted)}
            >
              {muted ? <MicOff size={22} aria-hidden="true" /> : <Mic size={22} aria-hidden="true" />}
              Audio
            </button>
            <button
              type="button"
              className={videoOn ? 'cj__av-btn' : 'cj__av-btn cj__av-btn--off'}
              aria-pressed={videoOn}
              onClick={() => onVideoOn(!videoOn)}
            >
              {videoOn ? <Video size={22} aria-hidden="true" /> : <VideoOff size={22} aria-hidden="true" />}
              Video
            </button>
          </div>
        </section>

        <div className="cj__devices">
          <DevicePicker
            icon={Mic}
            kind="microphone"
            devices={devices.mics}
            loaded={devices.loaded}
            value={micId || openMic}
            onPick={onMic}
          />
          <DevicePicker
            icon={Video}
            kind="camera"
            devices={devices.cameras}
            loaded={devices.loaded}
            value={cameraId || openCamera}
            onPick={onCamera}
          />
          <StartMenu noun={noun} usage={usage} onJoin={onJoin} />
        </div>

        <div role="status">
          {micProblem && <Problem kind="microphone" problem={micProblem} />}
          {cameraProblem && <Problem kind="camera" problem={cameraProblem} />}
        </div>
      </main>
    </div>
  );
}

// Start, and the choice it opens just above it: record or not, with how
// full their storage is. Esc, or a click anywhere else, closes it.
function StartMenu({ noun, usage, onJoin }) {
  const [open, setOpen] = useState(false);
  const wrap = useRef(null);
  const button = useRef(null);
  const full = usage.level === 'full';
  const almost = usage.level === 'almost';

  useEffect(() => {
    if (!open) return undefined;
    const onDown = (e) => {
      if (!wrap.current?.contains(e.target)) setOpen(false);
    };
    const onKey = (e) => {
      if (e.key !== 'Escape') return;
      setOpen(false);
      button.current?.focus();
    };
    document.addEventListener('pointerdown', onDown);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('pointerdown', onDown);
      document.removeEventListener('keydown', onKey);
    };
  }, [open]);

  return (
    <div className="cj__start-wrap" ref={wrap}>
      {open && (
        <div className="cj__choice" role="dialog" aria-labelledby="cj-choice-title">
          <h2 className="cj__choice-title" id="cj-choice-title">
            {full ? `This ${noun} can’t be recorded` : `Do you want to record this ${noun}?`}
          </h2>
          <p className={`cj__storage cj__storage--${usage.level}`}>
            {full
              ? 'Your storage is full.'
              : almost
                ? `Your storage is almost full: ${formatBytes(usage.left)} left.`
                : `${formatBytes(usage.used)} of ${formatBytes(FREE_BYTES)} used`}
            {(full || almost) && (
              <>
                {' '}
                <UpgradeLink />
              </>
            )}
          </p>
          <div className="cj__choice-buttons">
            {!full && (
              <button type="button" className="zm__primary" autoFocus onClick={() => onJoin({ record: true, full })}>
                <span className="cj__rec-dot" aria-hidden="true" />
                Start and record
              </button>
            )}
            <button
              type="button"
              className={full ? 'zm__primary' : 'zm__secondary'}
              autoFocus={full}
              onClick={() => onJoin({ record: false, full })}
            >
              Start without recording
            </button>
          </div>
        </div>
      )}
      <button
        type="button"
        className="zm__primary cj__start"
        ref={button}
        aria-haspopup="dialog"
        aria-expanded={open}
        onClick={() => setOpen((o) => !o)}
      >
        Start
      </button>
    </div>
  );
}

const UpgradeLink = () => (
  <a className="cj__upgrade" href={PLANS_HREF} target="_blank" rel="noopener">
    Upgrade plan
  </a>
);

// In the call, while it isn't recorded: says so, with Start recording, so
// a coach who forgot needn't leave and join again. Closing it leaves the
// top bar's "Not recording" and the toolbar's Record.
export function NotRecordingBar({ noun = 'call', onStart, onClose }) {
  const full = useStorageUsage().level === 'full';
  return (
    <div className="cj__bar" role="status">
      <span className="cj__bar-text">
        <strong>This {noun} isn’t being recorded.</strong>
        {full && ' Your storage is full.'}
      </span>
      {full ? (
        <UpgradeLink />
      ) : (
        <button type="button" className="cj__bar-start" onClick={onStart}>
          <span className="cj__rec-dot" aria-hidden="true" />
          Start recording
        </button>
      )}
      <button type="button" className="zm__icon" onClick={onClose} aria-label="Close">
        <X size={16} aria-hidden="true" />
      </button>
    </div>
  );
}

export function Problem({ kind, problem }) {
  return (
    <p className="cj__problem">
      <AlertTriangle size={16} aria-hidden="true" />
      <span>
        <DeviceProblem kind={kind} problem={problem} />
      </span>
    </p>
  );
}

// kind: 'microphone' | 'camera'
export function DevicePicker({ icon: Icon, kind, devices, loaded, value, onPick }) {
  const none = loaded && devices.length === 0;
  return (
    <label className="cj__device">
      <Icon size={18} aria-hidden="true" />
      <select
        aria-label={kind === 'camera' ? 'Camera' : 'Microphone'}
        value={devices.some((d) => d.id === value) ? value : (devices[0]?.id ?? '')}
        disabled={devices.length === 0}
        onChange={(e) => onPick(e.target.value)}
      >
        {devices.length === 0 && <option value="">{none ? `No ${kind} found` : `Default ${kind}`}</option>}
        {devices.map((d, i) => (
          <option key={d.id || i} value={d.id}>
            {d.label}
          </option>
        ))}
      </select>
      <ChevronDown size={18} className="cj__device-arrow" aria-hidden="true" />
    </label>
  );
}
