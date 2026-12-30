import { useEffect, useState } from 'react';
import { Download, Hourglass, Lock, Pause, Play, Trash2, VideoOff } from 'lucide-react';

import { formatBytes, sizeOfRecording } from '../data/cloudStorage';
import { coachZone, exactDay } from '../data/buildBookingsJson';
import { zoned } from '../utils/slots';
import './RecordingPanel.css';

// ------------------------------------------------------------
// A session's Zoom recording: the Recording tab of its side panel
// (SessionDrawer in WebinarDetails.jsx). Only the coach sees it.
// A 1:1 call's recording uses it too, in the call's box on its booking's
// side panel (BookingDrawer.jsx), with noun 'call' and compact.
//
// Ready:
//   ┌───────────────────────────────────────────┐
//   │ Fix the Vasthu mistakes…   (No video yet) │  a sample player: the
//   │                  ( ▶ )                    │  prototype has no file
//   │ Sat 7 Nov                                 │
//   └───────────────────────────────────────────┘
//   [❚❚]  12:04 / 58:30  ━━━━━━━━○────────────────
//   Recorded on Sat 7 Nov at 7:02 pm · 58 min · 487 MB   [Download]
//   🔒 Only you can see this recording. It's kept in your Cloud Storage.
//
// Until then, a short message in the panel's empty-state style:
//   not ready yet  before the session, or while Zoom gets it ready (hours,
//                  sometimes days): check back later
//   recording now  they're in the meeting
//   paused         they're in the meeting, with the recording paused
//   not recorded   the session ended and nobody joined from OpenSlate
//   turned off     they joined with "Record this session" unticked, or
//                  started a call without recording
//   deleted        the coach deleted it from Cloud Storage: when, and the
//                  space it freed
//
// recording: from recordingOf (data/recordings.js)
// ended:     the session is over
// cancelled: the session was cancelled (there's no recording)
// title:     the webinar's name (or the call's); day: 'Sat 7 Nov' (or null)
// noun:      'session' (a webinar's) or 'call' (a 1:1 booking's), for its words
// compact:   smaller, left-aligned messages, to sit inside a box
// ------------------------------------------------------------

// 3_510_000 → '58:30', 3_930_000 → '1:05:30'
function clock(ms) {
  const total = Math.max(0, Math.floor(ms / 1000));
  const h = Math.floor(total / 3600);
  const m = Math.floor((total % 3600) / 60);
  const s = String(total % 60).padStart(2, '0');
  return h > 0 ? `${h}:${String(m).padStart(2, '0')}:${s}` : `${m}:${s}`;
}

// '58 min', '1 hr 5 min', 'under a minute'
function lengthOf(ms) {
  const mins = Math.round(ms / 60_000);
  if (mins < 1) return 'under a minute';
  const h = Math.floor(mins / 60);
  const m = mins % 60;
  if (!h) return `${m} min`;
  return m ? `${h} hr ${m} min` : `${h} hr`;
}

// '7:02 pm', on the coach's own clock
const timeOf = (ms) => new Date(ms).toLocaleTimeString('en-IN', { hour: 'numeric', minute: '2-digit' }).toLowerCase();

export default function RecordingPanel({ recording, ended = true, cancelled = false, title, day, noun = 'session', compact = false }) {
  const { status } = recording;
  const isCall = noun === 'call';
  const Message = compact ? CompactMessage : FullMessage;

  if (status === 'deleted') {
    const day = exactDay(zoned(recording.deletedAt, coachZone()).date);
    return (
      <Message
        icon={<Trash2 size={22} />}
        tone="quiet"
        title="You deleted this recording"
        text={`You deleted it from Cloud Storage on ${day}, which freed up ${formatBytes(sizeOfRecording(recording.duration))}. It can't be brought back.`}
      />
    );
  }

  if (cancelled && status === 'none') {
    return (
      <Message
        icon={<VideoOff size={22} />}
        tone="quiet"
        title={`This ${noun} was cancelled`}
        text="It didn’t go ahead, so there’s no recording."
      />
    );
  }

  // They joined with recording turned off: say it was their choice, so it
  // never reads as something that went wrong
  if (status === 'off' && recording.full) {
    return (
      <Message
        icon={<VideoOff size={22} />}
        tone="quiet"
        title="Not recorded: your storage was full"
        text={
          ended
            ? `Your storage was full when you joined, so this ${noun} wasn’t recorded.`
            : `Your storage was full when you joined, so this ${noun} isn’t being recorded.`
        }
      />
    );
  }

  if (status === 'off') {
    return (
      <Message
        icon={<VideoOff size={22} />}
        tone="quiet"
        title={`You chose not to record this ${noun}`}
        text={
          ended
            ? isCall
              ? 'You started it without recording, so there’s no recording.'
              : `You unticked Record this ${noun} when you joined, so there’s no recording.`
            : isCall
              ? 'You started it without recording. To record the rest, go to the call and click Record.'
              : `You unticked Record this ${noun} when you joined. To record it, leave the meeting, join again and keep Record this ${noun} ticked.`
        }
      />
    );
  }

  // Not ready yet: before the session, or while Zoom gets it ready
  if ((status === 'none' && !ended) || status === 'processing') {
    return (
      <Message
        icon={<Hourglass size={22} />}
        title="Your recording isn't ready yet"
        text={
          status === 'processing'
            ? `Zoom can take a few hours, sometimes a few days, to get it ready after the ${noun}. Check back here later.`
            : isCall
              ? 'Open the call with Join call and choose Start and record. Once it’s over, Zoom can take a few hours or days to get the recording ready, so check back here later.'
              : `When you join with Join meeting, Record this ${noun} is ticked, so it records unless you untick it. Once it’s over, Zoom can take a few hours or days to get the recording ready, so check back here later.`
        }
      />
    );
  }

  if (status === 'recording') {
    return (
      <Message
        icon={<span className="rec-panel__live-dot" />}
        tone="live"
        title="Recording now"
        text={`Zoom has been recording since ${timeOf(recording.startedAt)}. It'll show here once you end the meeting and Zoom has processed it.`}
      />
    );
  }

  if (status === 'paused') {
    return (
      <Message
        icon={<Pause size={22} fill="currentColor" />}
        tone="paused"
        title="Recording paused"
        text={`You paused the recording at ${timeOf(recording.pausedAt)}. Resume it from the meeting and it carries on in the same recording. Paused time isn't recorded.`}
      />
    );
  }

  if (status === 'none') {
    return (
      <Message
        icon={<VideoOff size={22} />}
        tone="quiet"
        title={`This ${noun} wasn't recorded`}
        text={
          isCall
            ? 'You didn’t join it with Join call, so nothing was recorded. Next time, join from here and choose Start and record, and the recording will show up here.'
            : 'Nobody joined with Join meeting, so nothing was recorded. Next time, join from here and keep Record this session ticked, and the recording will show up in this tab.'
        }
      />
    );
  }

  return <Ready recording={recording} title={title} day={day} />;
}

function FullMessage({ icon, title, text, tone = '' }) {
  return (
    <div className="calls__empty rec-panel__message">
      <span className={`calls__empty-icon ${tone ? `rec-panel__icon--${tone}` : ''}`} aria-hidden="true">
        {icon}
      </span>
      <h3 className="calls__empty-title">{title}</h3>
      <p className="calls__empty-text">{text}</p>
    </div>
  );
}

function Ready({ recording, title, day }) {
  const [note, setNote] = useState(false); // "no file in the prototype", after Download
  const recordedOn = [day ? `Recorded on ${day}` : 'Recorded', `at ${timeOf(recording.startedAt)}`].join(' ');
  const length = lengthOf(recording.duration);
  // The length recorded, paused time left out. How many parts it came in
  // (rejoins, pauses) isn't said: it's one recording to the coach.

  return (
    <div className="rec-panel">
      <SamplePlayer duration={recording.duration} title={title} day={day} />

      <div className="rec-panel__info">
        <p className="rec-panel__meta">
          {recordedOn} · {length} · {formatBytes(sizeOfRecording(recording.duration))}
        </p>
        <button type="button" className="oh__edit" onClick={() => setNote(true)}>
          <Download size={15} aria-hidden="true" /> Download
        </button>
      </div>

      <p className="rec-panel__private">
        <Lock size={14} aria-hidden="true" />
        Only you can see this recording. It's kept in your Cloud Storage.
      </p>

      <p className="rec-panel__note" aria-live="polite">
        {note && "There's no video file in the prototype yet, so nothing downloads."}
      </p>
    </div>
  );
}

// Inside a box (a call's, on its booking): icon beside the words, left-aligned
function CompactMessage({ icon, title, text, tone = '' }) {
  return (
    <div className="rec-panel__compact">
      <span className={`rec-panel__compact-icon ${tone ? `rec-panel__icon--${tone}` : ''}`} aria-hidden="true">
        {icon}
      </span>
      <div>
        <p className="rec-panel__compact-title">{title}</p>
        <p className="rec-panel__compact-text">{text}</p>
      </div>
    </div>
  );
}

// ---------- A stand-in for the video ----------
// Play, pause and the scrubber all work and the time moves as it would;
// there's just no picture. The scrubber is a native range input, so it
// works from the keyboard and reads out for screen readers.
function SamplePlayer({ duration, title, day }) {
  const [playing, setPlaying] = useState(false);
  const [at, setAt] = useState(0); // ms in

  useEffect(() => {
    if (!playing) return undefined;
    const id = setInterval(() => setAt((a) => Math.min(duration, a + 1000)), 1000);
    return () => clearInterval(id);
  }, [playing, duration]);

  // Stops at the end
  useEffect(() => {
    if (at >= duration) setPlaying(false);
  }, [at, duration]);

  const toggle = () => {
    if (!playing && at >= duration) setAt(0); // play again from the start
    setPlaying((p) => !p);
  };

  const Icon = playing ? Pause : Play;
  const label = playing ? 'Pause' : 'Play';

  return (
    <div className="rec-player">
      <div className={`rec-player__frame ${playing ? 'rec-player__frame--playing' : ''}`}>
        <span className="rec-player__sample">No video in the prototype</span>
        <button type="button" className="rec-player__big" onClick={toggle} aria-label={`${label} recording`}>
          <Icon size={26} fill="currentColor" aria-hidden="true" />
        </button>
        <span className="rec-player__caption">
          <span className="rec-player__title">{title}</span>
          {day && <span className="rec-player__day">{day}</span>}
        </span>
      </div>

      <div className="rec-player__bar">
        <button type="button" className="rec-player__small" onClick={toggle} aria-label={`${label} recording`}>
          <Icon size={16} fill="currentColor" aria-hidden="true" />
        </button>
        <span className="rec-player__time">
          {clock(at)} / {clock(duration)}
        </span>
        <input
          type="range"
          className="rec-player__seek"
          min={0}
          max={Math.max(1000, duration)}
          step={1000}
          value={at}
          onChange={(e) => setAt(Number(e.target.value))}
          aria-label="Position in the recording"
          aria-valuetext={`${clock(at)} of ${clock(duration)}`}
          style={{ '--seek': `${duration ? (at / duration) * 100 : 0}%` }}
        />
      </div>
    </div>
  );
}