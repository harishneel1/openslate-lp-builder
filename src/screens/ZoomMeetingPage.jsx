import { useEffect, useEffectEvent, useState } from 'react';
import { AlertTriangle, ArrowRight, Check, ChevronUp, Circle, Lock, MessageSquare, Mic, MicOff, MonitorUp, Pause, ShieldCheck, Users, Video, VideoOff, X } from 'lucide-react';
import { mockAccount } from '../data/myPage';
import {
  HEARTBEAT_MS,
  endSegment,
  heartbeat,
  pauseRecording,
  recordChoiceOf,
  resumeRecording,
  setRecordChoice,
  startSegment,
} from '../data/recordings';
import {
  FREE_BYTES,
  PLANS_HREF,
  RECORDING_BYTES_PER_HOUR,
  assetsOf,
  formatBytes,
  usageOf,
} from '../data/cloudStorage';
import { zoomMeetingId } from '../data/webinar';
import { callJoinLink, callMeetingId } from '../data/callMeetings';
import { readMeeting } from '../data/meetings';
import { classStudentHref } from '../data/batches';
import { chatWhoOf, clearChat, setChatWho } from '../data/meetingChat';
import MeetingChat, { useChatUnread } from './MeetingChat';
import CoachJoinScreen, { DeviceProblem, LiveCamera, NotRecordingBar } from './CoachJoinScreen';
import CallDeviceMenu from './CallDeviceMenu';
import { CopyInvite, GuestActions, PeoplePanel } from './CallPeople';
import HostTools from './HostTools';
import VideoStage from './VideoStage';
import { ShareBlocked, SharedScreen, SharingBar, TheirScreen } from './ShareScreen';
import {
  HEARTBEAT_MS as PRESENCE_BEAT,
  admit,
  admitAll,
  endForAll,
  fillRoom,
  hostHere,
  hostLeft,
  letTalk,
  muteGuest,
  onPresenceChange,
  presenceOf,
  removeGuest,
  setAllow,
} from '../data/meetingPresence';
import { initials } from '../utils/initials';
import { canShareScreen, useDevices, useMicCheck, useScreenShare } from '../utils/callDevices';
import { loadSaved } from '../utils/storage';
import './ZoomMeetingPage.css';
import './JoinMeetingPage.css'; // Zoom's preview look, shared with the students' join page

// ------------------------------------------------------------
// A stand-in for the webinar's Zoom meeting, at ?mock=zoom&webinar=<id>
// (see main.jsx). The real product starts the coach's Zoom meeting
// through the Zoom connection; this is the room that opens in its place,
// from the meeting button on the Webinars tab and the overview's Start.
//
//   ┌ Zoom  Fix the Vasthu mistakes…        Meeting ID 845 2193 0761 · ● Live 12:04 ┐
//   │ (before it starts) Starts at 7:00 pm IST. People who signed up get in…         │
//   │                ┌──────────────────────┐                     ┌ Participants ┐  │
//   │                │          HN          │                     │ Harish (Host)│  │
//   │                └ Harish Neel (Host, me) ┘                   └──────────────┘  │
//   └ [Mute] [Start video]            [Participants 1]                    [End]   ┘
//
// Looks like Zoom on purpose (its dark room and blue), not like our app:
// this is where the coach thinks they've gone. Mute, video and the
// participants list work; End leaves, with Rejoin to come back.
//
// Before a webinar's room, "Ready to join?" (JoinScreen): whether to
// record, ticked by default, with how much of their free storage they've
// used and what an hour of recording takes. It's asked every time they
// join (Rejoin too), starting from what they chose last time for this
// session, so leaving and coming back never quietly changes it.
//
//   ┌──────────────── Ready to join? ────────────────┐
//   │ Fix the Vasthu mistakes…                       │
//   │ Sat 7 Nov, 7:00 pm IST                         │
//   │ ┌────────────────────────────────────────────┐ │
//   │ │ [✓] Record this session                    │ │
//   │ │     Recordings use your free storage.      │ │
//   │ │     ▓▓▓░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░    │ │
//   │ │     4.4 GB of 20 GB used · about 500 MB…   │ │
//   │ └────────────────────────────────────────────┘ │
//   │                [Join meeting]                  │
//   └────────────────────────────────────────────────┘
//
// Ticked: recording starts when they're in the room and stops when they
// End (or close the tab), and the red "Recording" in the top bar says
// so. Unticked: nothing is recorded, and the top bar says "Not
// recording", so they always know which. The recording then shows on the
// session's Recording tab and in Cloud Storage (data/recordings.js).
//
// While recording, Pause recording in the toolbar stops it for a while
// and Resume recording carries on, in the same recording: paused time is
// left out of it, and of its size. The top bar's red "Recording" turns
// to an amber "Recording paused" meanwhile. End while paused just leaves;
// Rejoin starts unpaused (asked on "Ready to join?" as always).
//
// When their storage is almost full (80%+), "Ready to join?" says how
// much is left. When it's full, it says just that, and the box is
// unticked and locked: the session can't be recorded, but Join meeting
// still works, so a full account never stops a live session. Upgrade
// plan opens the plans page in a new tab (PLANS_HREF). A recording
// under way is never stopped for being over: it's kept
// (data/cloudStorage.js).
//
// A cancelled session's meeting is closed (in the real product, the Zoom
// meeting is deleted): the room says so, nobody gets in, and nothing is
// recorded.
//
// A batch's class (Live classes) opens here too, from Start class on the
// batch's page: the same room, for the class on now or the next one.
// Batches have one meeting for all their classes, and each class its own
// recording (data/classRecordings.js).
//
// A 1:1 video call opens here too, from Join call on its booking (the
// Bookings page, its side panel, or the call's own page): the booking's
// own Zoom meeting (data/callMeetings.js). It has its own join screen,
// laid out like Zoom's preview (CoachJoinScreen): the coach's real camera,
// microphone and camera pickers, then Start and record or Start without
// recording. What they choose there carries into the room, where a bar
// offers Start recording while it isn't. Its recording is kept
// under the booking's id (data/recordings.js), as a session's is under
// the webinar's. Only the coach sees it; the guest never gets it from us.
// A cancelled booking's meeting is closed, as a cancelled session's is.
//
// Calls and classes are the same room: CoachJoinScreen, VideoStage (the
// tiles), Participants (CallPeople), Chat, sharing (ShareScreen) and Host
// tools (HostTools). In a class, members join muted and only the coach
// shares at first.
//
// webinarId: the saved webinar's id; or batchId: the batch's; or
// bookingId: the 1:1 booking's
// ------------------------------------------------------------

// 754 s → '12:34', 3_754 s → '1:02:34'
function elapsed(ms) {
  const total = Math.max(0, Math.floor(ms / 1000));
  const h = Math.floor(total / 3600);
  const m = Math.floor((total % 3600) / 60);
  const s = String(total % 60).padStart(2, '0');
  return h > 0 ? `${h}:${String(m).padStart(2, '0')}:${s}` : `${m}:${s}`;
}

// Where the session is, for the top bar: { live, text }
function sessionLine(meeting, now) {
  const { start, end } = meeting;
  if (start === null) return { live: false, text: 'No date set' };
  if (now >= start && now < end) return { live: true, text: `Live ${elapsed(now - start)}` };
  if (now >= end) return { live: false, text: { batch: 'Class over', call: 'Call over' }[meeting.kind] ?? 'Session over' };
  const mins = Math.ceil((start - now) / 60_000);
  if (mins <= 60) return { live: false, text: `Starts in ${mins} min` };
  return { live: false, text: `Starts ${meeting.whenLine ?? 'later'}` };
}

// How full their storage is right now
function readUsage() {
  const { funnels } = loadSaved();
  const webinars = (Array.isArray(funnels) ? funnels : []).filter((f) => f?.type === 'webinar');
  return usageOf(assetsOf({ webinars }));
}

// Tabs opened from the Webinars tab can close themselves; a typed address goes back there
function closeTab() {
  window.close();
  setTimeout(() => window.location.assign(window.location.pathname), 150);
}

// A new meeting in a room starts with an empty chat, open to everyone
function freshChat(key) {
  clearChat(key);
  setChatWho(key, 'everyone');
}

// Prototype only: &people=11 at the end of a call's or class's address
// fills the room with 11 pretend members
const pretendPeople = Math.min(60, Math.max(0, Number(new URLSearchParams(window.location.search).get('people')) || 0));

export default function ZoomMeetingPage({ webinarId, batchId = null, bookingId = null }) {
  const [webinar] = useState(() => readMeeting(webinarId, batchId, bookingId));
  const isClass = webinar?.kind === 'batch';
  const isCall = webinar?.kind === 'call';
  // 1:1 calls and group classes are the same room; webinars have their own
  const isRoom = isCall || isClass;
  // What's recorded, and the id its recording is kept under (recordings.js)
  const noun = isCall ? 'call' : isClass ? 'class' : 'session';
  const recId = webinar?.recId ?? null;
  const [now, setNow] = useState(() => Date.now());
  // A call starts with audio on, as Zoom's preview does. Video always starts off
  const [muted, setMuted] = useState(!isRoom);
  const [videoOn, setVideoOn] = useState(false);
  // A call's microphone and camera, picked on its join screen ('' = the default)
  const [micId, setMicId] = useState('');
  const [cameraId, setCameraId] = useState('');
  const [speakerId, setSpeakerId] = useState('');
  // In the room: what won't open, and what did when nothing was picked (the menus tick it)
  const [cameraProblem, setCameraProblem] = useState(null);
  const [micProblem, setMicProblem] = useState(null);
  const [openMic, setOpenMic] = useState('');
  const [openCamera, setOpenCamera] = useState('');
  const [devices, refreshDevices] = useDevices();
  // The coach's screen, shared in a call
  const share = useScreenShare();
  const sharing = Boolean(share.stream);
  // The side panel: 'people' (Participants), 'chat', 'tools' (Host tools) or none, one at a time as in Zoom
  const [panel, setPanel] = useState(null);
  const listOpen = panel === 'people';
  const chatOpen = panel === 'chat';
  const toolsOpen = panel === 'tools';
  const togglePanel = (name) => setPanel((p) => (p === name ? null : name));
  // End: Zoom's two choices; endedAll says which they took
  const [endOpen, setEndOpen] = useState(false);
  const [endedAll, setEndedAll] = useState(false);
  // Starts on the join screen (a webinar's "Ready to join?"). 'ready' | 'room' | 'left'
  const [stage, setStage] = useState('ready');
  const left = stage === 'left';
  // Record this session (or call): what they chose last time here, ticked the first time
  const [record, setRecord] = useState(() => recordChoiceOf(recId) ?? true);
  // Whether this time in the room records: their choice, unless storage
  // was full when they joined. Set on Join meeting.
  const [recOn, setRecOn] = useState(false);
  const recording = recOn;
  // Recording paused from the toolbar; never paused on joining
  const [paused, setPaused] = useState(false);
  // A call's "This call isn't being recorded" bar, until they close it
  const [barOpen, setBarOpen] = useState(true);
  // A call can start recording while it's on. Storage full: the bar says so instead
  const startRecording = () => {
    if (readUsage().level === 'full') {
      setBarOpen(true);
      return;
    }
    setRecordChoice(recId, true);
    setPaused(false);
    setRecOn(true);
  };
  // In a call with audio on: check the microphone works, and again when another's picked
  useMicCheck({
    on: isRoom && stage === 'room' && !muted,
    micId,
    onOpen: (id) => {
      setOpenMic(id);
      setMicProblem(null);
      refreshDevices();
    },
    onProblem: (problem) => {
      setMicProblem(problem);
      setMuted(true);
    },
  });
  const togglePause = () => {
    if (paused) resumeRecording(recId);
    else pauseRecording(recId);
    setPaused((p) => !p);
  };

  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, []);

  useEffect(() => {
    document.title = webinar ? `Zoom · ${webinar.name}` : 'Zoom';
  }, [webinar]);

  // In the room with Record this session ticked: recording. Every so
  // often it says it's still there, so a tab closed without End still
  // ends its recording (at the last check). Leaving (End), closing the
  // tab or going elsewhere stops it.
  useEffect(() => {
    if (!webinar || webinar.cancelled || stage !== 'room' || !recording) return undefined;
    startSegment(recId);
    const beat = setInterval(() => heartbeat(recId), HEARTBEAT_MS);
    const stop = () => endSegment(recId);
    window.addEventListener('pagehide', stop);
    return () => {
      clearInterval(beat);
      window.removeEventListener('pagehide', stop);
      stop();
    };
  }, [webinar, recId, stage, recording]);

  // Who's here: the coach is the host while in the room, and students
  // (their own join page, JoinMeetingPage) show up as they join. A
  // webinar's people wait in the waiting room until they're admitted.
  const presenceKey = webinar?.presenceKey ?? null;
  const [, setPresenceTick] = useState(0);
  // In a call the guest also sees whether the coach's audio and video are on
  const here = useEffectEvent(() => {
    const isNew = hostHere(presenceKey, isRoom ? { muted, videoOn, sharing } : {});
    if (!isRoom) return;
    if (isNew) freshChat(presenceKey);
    if (pretendPeople > 0) fillRoom(presenceKey, pretendPeople);
  });
  useEffect(() => onPresenceChange(() => setPresenceTick((n) => n + 1)), []);
  useEffect(() => {
    if (!webinar || webinar.cancelled || stage !== 'room') return undefined;
    here();
    const beat = setInterval(here, PRESENCE_BEAT);
    const gone = () => hostLeft(presenceKey);
    window.addEventListener('pagehide', gone);
    return () => {
      clearInterval(beat);
      window.removeEventListener('pagehide', gone);
      gone();
    };
  }, [webinar, presenceKey, stage]);
  useEffect(() => {
    if (isRoom && !webinar.cancelled && stage === 'room') here();
  }, [webinar, isRoom, stage, muted, videoOn, sharing]);
  const presence = presenceKey ? presenceOf(presenceKey, now) : { hostIn: false, waiting: [], inRoom: [] };
  const { waiting, inRoom } = presence;
  // What everyone else can do (Host tools)
  const allow = presenceKey ? { ...presence.allow, chat: chatWhoOf(presenceKey) !== 'none' } : null;
  // Everyone here, for the tiles and Participants
  const people = [{ id: 'host', name: mockAccount.name, host: true, me: true, muted, videoOn, sharing }, ...inRoom];
  // The guest sharing their screen, unless the coach is (theirs then stops)
  const theirShare = inRoom.find((p) => p.sharing) ?? null;

  // The coach in the chat: the host, by their account name
  const chatMe = { id: 'host', name: mockAccount.name, host: true };
  const unread = useChatUnread(stage === 'room' ? presenceKey : null, chatMe, chatOpen);

  const myCamera = (
    <LiveCamera
      deviceId={cameraId}
      onOpen={(id) => {
        setOpenCamera(id);
        setCameraProblem(null);
        refreshDevices();
      }}
      onProblem={(problem) => {
        setCameraProblem(problem);
        setVideoOn(false);
      }}
    />
  );

  if (!webinar) {
    return (
      <div className="zm zm--center">
        <div className="zm__message">
          <h1 className="zm__message-title">This meeting doesn’t exist</h1>
          <p className="zm__message-text">
            {batchId
              ? 'Its class may have been deleted. Open it again from Live classes.'
              : bookingId
                ? 'Its booking may have been deleted. Open it again from Bookings.'
                : 'Its webinar may have been deleted. Open it again from your Webinars.'}
          </p>
          <a className="zm__primary" href={window.location.pathname}>
            {batchId ? 'Go to Live classes' : bookingId ? 'Go to Bookings' : 'Go to Webinars'}{' '}
            <ArrowRight size={16} aria-hidden="true" />
          </a>
        </div>
      </div>
    );
  }

  if (webinar.cancelled) {
    const when = webinar.whenLine ? { line: webinar.whenLine } : null;
    return (
      <div className="zm zm--center">
        <div className="zm__message">
          <h1 className="zm__message-title">This meeting was cancelled</h1>
          <p className="zm__message-text">
            The {noun}{when ? ` on ${when.line}` : ''} was cancelled, so its meeting is closed and nobody can join.
          </p>
          <div className="zm__message-actions">
            <button type="button" className="zm__secondary" onClick={closeTab}>
              Close tab
            </button>
          </div>
        </div>
      </div>
    );
  }

  const host = mockAccount.name;
  const meetingId = isCall ? callMeetingId(webinar.id) : zoomMeetingId(webinar.id);
  const session = sessionLine(webinar, now);
  const start = webinar.start;
  const early = start !== null && now < start;
  const when = webinar.whenLine ? { line: webinar.whenLine } : null;

  if (stage === 'ready') {
    // Full: not recorded, and saved as blocked rather than as their
    // choice, so a webinar's box next time starts as they'd want it
    const join = (wanted, full) => {
      setRecordChoice(recId, wanted && !full, Date.now(), { full: full && wanted });
      setRecOn(wanted && !full);
      setPaused(false);
      setCameraProblem(null);
      setMicProblem(null);
      setBarOpen(true);
      setStage('room');
    };
    if (isRoom) {
      return (
        <CoachJoinScreen
          noun={noun}
          name={webinar.name}
          when={webinar.whenLine}
          muted={muted}
          onMuted={setMuted}
          videoOn={videoOn}
          onVideoOn={setVideoOn}
          micId={micId}
          onMic={setMicId}
          cameraId={cameraId}
          onCamera={setCameraId}
          // Full: recording wasn't theirs to pick, so it counts as blocked
          onJoin={({ record: wanted, full }) => join(wanted || full, full)}
        />
      );
    }
    return (
      <JoinScreen
        name={webinar.name}
        when={webinar.whenLine}
        early={early}
        noun={noun}
        record={record}
        onRecord={setRecord}
        onJoin={({ full }) => join(record, full)}
      />
    );
  }

  if (left) {
    return (
      <div className="zm zm--center">
        <div className="zm__message">
          <h1 className="zm__message-title">{endedAll ? 'You ended the meeting for everyone' : 'You left the meeting'}</h1>
          <p className="zm__message-text">
            {endedAll
              ? `Everyone was taken out. Meeting ID ${meetingId}: start it again with Rejoin.`
              : session.live
              ? isCall
                ? `Your call is still on. ${webinar.guest} may be waiting for you.`
                : `Your ${isClass ? 'class' : 'webinar'} is still on. People who joined are waiting for you.`
              : `Meeting ID ${meetingId}. You can come back to it any time.`}
          </p>
          {recording && (
            <p className="zm__message-text zm__message-rec">
              {isRoom
                ? `Recording stopped. Rejoin with Start and record and it carries on; otherwise you'll find it ${isCall ? 'on this booking and ' : ''}in Cloud Storage, once Zoom has processed it.`
                : "Recording stopped. Rejoin with Record this session ticked and it carries on; otherwise you'll find it on this session's Recording tab and in Cloud Storage, once Zoom has processed it."}
            </p>
          )}
          {!recording && (
            <p className="zm__message-text zm__message-rec">This {noun} wasn't recorded while you were in.</p>
          )}
          <div className="zm__message-actions">
            {/* Asks about recording again */}
            <button
              type="button"
              className="zm__primary"
              onClick={() => {
                setEndedAll(false);
                if (isRoom) setVideoOn(false); // always starts off, on Rejoin too
                setStage('ready');
              }}
            >
              Rejoin
            </button>
            <button type="button" className="zm__secondary" onClick={closeTab}>
              Close tab
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className={isRoom ? 'zm zm--room' : 'zm'}>
      <header className="zm__bar">
        <span className="zm__brand">
          zoom <span className="zm__mock">Mock</span>
        </span>
        <h1 className="zm__title">{webinar.name}</h1>
        <p className="zm__meta">
          {/* A webinar always says whether it's recording, either way */}
          {recording && !paused && (
            <span className="zm__rec">
              <span className="zm__rec-dot" aria-hidden="true" />
              Recording
            </span>
          )}
          {recording && paused && (
            <span className="zm__rec zm__rec--paused">
              <Pause size={12} fill="currentColor" aria-hidden="true" />
              Recording paused
            </span>
          )}
          {!recording && (
            <span className="zm__rec zm__rec--off">
              <VideoOff size={13} aria-hidden="true" />
              Not recording
            </span>
          )}
          <span>Meeting ID {meetingId}</span>
          <span className={session.live ? 'zm__status zm__status--live' : 'zm__status'}>
            {session.live && <span className="zm__live-dot" aria-hidden="true" />}
            {session.text}
          </span>
        </p>
      </header>

      {early && when && (
        <p className="zm__notice">
          Your {isClass ? 'class' : isCall ? 'call' : 'webinar'} starts at {when.line.split(', ').at(-1)}.{' '}
          {isClass
            ? 'Members can get in from 15 minutes before.'
            : isCall
              ? `${webinar.guest} can get in from 15 minutes before.`
              : 'People who signed up can get in from 15 minutes before.'}{' '}
          Use the time to check your mic and camera.
        </p>
      )}

      {isRoom && !recording && barOpen && <NotRecordingBar noun={noun} onStart={startRecording} onClose={() => setBarOpen(false)} />}

      {share.stream && <SharingBar surface={share.surface} onStop={share.stop} />}
      {share.blocked && <ShareBlocked />}
      {micProblem && (
        <p className="zm__notice" role="status">
          <DeviceProblem kind="microphone" problem={micProblem} />
        </p>
      )}
      {cameraProblem && (
        <p className="zm__notice" role="status">
          <DeviceProblem kind="camera" problem={cameraProblem} />
        </p>
      )}

      {/* Someone's in the waiting room (webinars): as Zoom tells the host */}
      {waiting.length > 0 && !listOpen && (
        <div className="zm__alert" role="status">
          <span>
            <strong>{waiting[0].name}</strong>
            {waiting.length > 1 ? ` and ${waiting.length - 1} more` : ''} entered the waiting room.
          </span>
          <button type="button" className="zm__admit" onClick={() => admit(presenceKey, waiting[0].id)}>
            Admit
          </button>
          <button type="button" className="zm__secondary zm__alert-more" onClick={() => setPanel('people')}>
            See waiting room
          </button>
        </div>
      )}

      <main className="zm__body">
        {isRoom ? (
          <VideoStage
            people={people.map((p) => (p.me && videoOn ? { ...p, camera: myCamera } : p))}
            screen={
              sharing ? (
                <SharedScreen stream={share.stream} surface={share.surface} />
              ) : (
                theirShare && <TheirScreen name={theirShare.name} />
              )
            }
            onMore={() => setPanel('people')}
          />
        ) : (
          <section className={inRoom.length > 0 ? 'zm__stage zm__stage--grid' : 'zm__stage'} aria-label="Video">
            <div className={videoOn ? 'zm__tile zm__tile--video' : 'zm__tile'}>
              {videoOn ? (
                <p className="zm__tile-note">Your camera would show here. The prototype doesn’t use it.</p>
              ) : (
                <span className="zm__avatar" aria-hidden="true">
                  {initials(host)}
                </span>
              )}
              <span className="zm__nameplate">
                {muted ? <MicOff size={14} aria-label="Muted" /> : <Mic size={14} aria-label="Unmuted" />}
                {host} (Host, me)
              </span>
            </div>
            {/* Students in the meeting, cameras off in the mock */}
            {inRoom.map((p) => (
              <div key={p.id} className="zm__tile">
                <span className="zm__avatar zm__avatar--guest" aria-hidden="true">
                  {initials(p.name)}
                </span>
                <span className="zm__nameplate">{p.name}</span>
              </div>
            ))}
          </section>
        )}

        {listOpen && isRoom && (
          <PeoplePanel
            people={people}
            actions={(p) =>
              p.me ? null : (
                <GuestActions
                  name={p.name}
                  noun={noun}
                  muted={p.muted}
                  canTalk={allow.talk || Boolean(p.mayTalk)}
                  talkOn={allow.talk}
                  onMute={() => muteGuest(presenceKey, p.id)}
                  onLetTalk={() => letTalk(presenceKey, p.id)}
                  onRemove={() => removeGuest(presenceKey, p.id)}
                />
              )
            }
            note={
              inRoom.length > 0 ? null : isCall ? `${webinar.guest} shows here when they join.` : 'Members show here as they join.'
            }
            onClose={() => setPanel(null)}
          >
            <CopyInvite
              key={presenceKey}
              link={isCall ? callJoinLink(webinar.id) : `${window.location.origin}${classStudentHref(webinar.id)}`}
            />
          </PeoplePanel>
        )}

        {toolsOpen && (
          <HostTools
            who={isClass ? 'Members' : 'Guests'}
            allow={allow}
            onSet={(what, on) => {
              if (what === 'chat') setChatWho(presenceKey, on ? 'everyone' : 'none');
              else setAllow(presenceKey, what, on);
            }}
            onClose={() => setPanel(null)}
          />
        )}

        {listOpen && !isRoom && (
          <aside className="zm__panel" aria-labelledby="zm-panel-title">
            <div className="zm__panel-head">
              <h2 className="zm__panel-title" id="zm-panel-title">
                Participants ({1 + inRoom.length})
              </h2>
              <button type="button" className="zm__icon" onClick={() => setPanel(null)} aria-label="Close participants">
                <X size={16} aria-hidden="true" />
              </button>
            </div>
            {/* A webinar's waiting room: people wait here until admitted */}
            {waiting.length > 0 && (
              <div className="zm__waiting">
                <div className="zm__waiting-head">
                  <h3 className="zm__waiting-title">Waiting room ({waiting.length})</h3>
                  {waiting.length > 1 && (
                    <button type="button" className="zm__admit" onClick={() => admitAll(presenceKey)}>
                      Admit all
                    </button>
                  )}
                </div>
                <ul className="zm__people">
                  {waiting.map((p) => (
                    <li key={p.id} className="zm__person">
                      <span className="zm__person-avatar zm__person-avatar--guest" aria-hidden="true">
                        {initials(p.name)}
                      </span>
                      <span className="zm__person-name">{p.name}</span>
                      <button type="button" className="zm__admit" onClick={() => admit(presenceKey, p.id)}>
                        Admit
                      </button>
                    </li>
                  ))}
                </ul>
              </div>
            )}
            <h3 className="zm__waiting-title zm__in-title">In the meeting ({1 + inRoom.length})</h3>
            <ul className="zm__people">
              <li className="zm__person">
                <span className="zm__person-avatar" aria-hidden="true">
                  {initials(host)}
                </span>
                <span className="zm__person-name">
                  {host} <span className="zm__person-role">(Host, me)</span>
                </span>
                {muted ? <MicOff size={15} aria-label="Muted" /> : <Mic size={15} aria-label="Unmuted" />}
              </li>
              {inRoom.map((p) => (
                <li key={p.id} className="zm__person">
                  <span className="zm__person-avatar zm__person-avatar--guest" aria-hidden="true">
                    {initials(p.name)}
                  </span>
                  <span className="zm__person-name">{p.name}</span>
                </li>
              ))}
            </ul>
            {inRoom.length === 0 && (
              <p className="zm__panel-note">People who signed up show here as they join.</p>
            )}
          </aside>
        )}

        {chatOpen && presenceKey && (
          <MeetingChat chatKey={presenceKey} me={chatMe} hostName={host} onClose={() => setPanel(null)} />
        )}
      </main>

      <footer className="zm__tools">
        <div className="zm__tools-group">
          {isRoom ? (
            <CallAudioVideo
              devices={devices}
              onOpen={refreshDevices}
              muted={muted}
              onAudio={() => {
                setMicProblem(null);
                setMuted((m) => !m);
              }}
              videoOn={videoOn}
              onVideo={() => {
                setCameraProblem(null);
                setVideoOn((v) => !v);
              }}
              micId={micId || openMic}
              onMic={setMicId}
              speakerId={speakerId}
              onSpeaker={setSpeakerId}
              cameraId={cameraId || openCamera}
              onCamera={setCameraId}
            />
          ) : (
            <>
              <ToolButton
                icon={muted ? MicOff : Mic}
                label={muted ? 'Unmute' : 'Mute'}
                off={muted}
                menu
                onClick={() => setMuted((m) => !m)}
              />
              <ToolButton
                icon={videoOn ? Video : VideoOff}
                label={videoOn ? 'Stop Video' : 'Start Video'}
                off={!videoOn}
                menu
                onClick={() => setVideoOn((v) => !v)}
              />
            </>
          )}
        </div>
        <div className="zm__tools-group">
          {/* Only while recording: there's nothing to pause otherwise */}
          {recording && (
            <ToolButton
              icon={paused ? Circle : Pause}
              label={paused ? 'Resume recording' : 'Pause recording'}
              paused={paused}
              onClick={togglePause}
            />
          )}
          {/* A call that isn't recorded can start any time */}
          {isRoom && !recording && <ToolButton icon={Circle} label="Record" onClick={startRecording} />}
          <ToolButton
            icon={Users}
            label="Participants"
            count={1 + inRoom.length}
            pressed={listOpen}
            onClick={() => togglePanel('people')}
          />
          <ToolButton icon={MessageSquare} label="Chat" badge={unread} pressed={chatOpen} onClick={() => togglePanel('chat')} />
          {isRoom && canShareScreen() && (
            <ToolButton
              icon={share.stream ? X : MonitorUp}
              label={share.stream ? 'Stop share' : 'Share'}
              off={Boolean(share.stream)}
              onClick={share.stream ? share.stop : share.start}
            />
          )}
          {isRoom && <ToolButton icon={ShieldCheck} label="Host tools" pressed={toolsOpen} onClick={() => togglePanel('tools')} />}
        </div>
        <div className="zm__tools-group zm__tools-group--end">
          <button type="button" className="zm__end" onClick={() => setEndOpen((o) => !o)} aria-expanded={endOpen}>
            End
          </button>
          {/* Zoom asks the host which they mean */}
          {endOpen && (
            <div className="zm__end-menu" role="menu">
              <button
                type="button"
                role="menuitem"
                className="zm__end-all"
                onClick={() => {
                  setEndOpen(false);
                  setEndedAll(true);
                  share.stop();
                  setStage('left'); // the room's own effects stop the recording and say the host left
                  endForAll(presenceKey);
                  clearChat(presenceKey); // live only: the chat ends with the meeting
                  if (isRoom) freshChat(presenceKey);
                }}
              >
                End Meeting for All
              </button>
              <button
                type="button"
                role="menuitem"
                className="zm__end-leave"
                onClick={() => {
                  setEndOpen(false);
                  setEndedAll(false);
                  share.stop();
                  setStage('left');
                }}
              >
                Leave Meeting
              </button>
            </div>
          )}
        </div>
      </footer>
    </div>
  );
}

// ---------- Ready to join? ----------
// The one question before a webinar's (or a call's) room: record it or not. Ticked by
// default. Under it, how full their free storage is, since a recording
// counts toward it, and what an hour takes, so they can judge.
// The storage figures are read once, when the screen opens.
// onJoin({ full }): full says the box was locked because storage is full
// noun: 'session' or 'call', for its words
function JoinScreen({ name, when, early, noun = 'session', record, onRecord, onJoin }) {
  const [usage] = useState(readUsage);
  const sharePct = Math.round(usage.share * 100);
  const full = usage.level === 'full';
  const almost = usage.level === 'almost';
  const ticked = record && !full;

  return (
    <div className="zm jz">
      {/* Zoom's join preview, as the student's (JoinMeetingPage), with the one question for the host */}
      <header className="jz__top">
        <span className="zm__brand">
          zoom <span className="zm__mock">Mock</span>
        </span>
      </header>
      <div className="zm-join zm-join--zoom">
        <h1 className="zm-join__title">Ready to join?</h1>
        <p className="zm-join__name">{name}</p>
        {when && <p className="zm-join__when">{when}</p>}

        <div className="jz__video zm-join__video">
          <span className="jz__video-name">{mockAccount.name}</span>
        </div>

        <div
          className={['zm-join__rec', ticked && 'zm-join__rec--on', full && 'zm-join__rec--full'].filter(Boolean).join(' ')}
        >
          <label className="zm-join__check">
            <input
              type="checkbox"
              checked={ticked}
              disabled={full}
              onChange={(e) => onRecord(e.target.checked)}
              aria-describedby="zm-join-storage"
            />
            <span className="zm-join__box" aria-hidden="true">
              {ticked && <Check size={14} strokeWidth={3} />}
              {full && <Lock size={12} strokeWidth={2.5} />}
            </span>
            <span className="zm-join__label">Record this {noun}</span>
          </label>

          <div className="zm-join__storage" id="zm-join-storage">
            {full ? (
              <p className="zm-join__line zm-join__line--full">Your storage is full.</p>
            ) : (
              <p className="zm-join__line">
                {ticked
                  ? 'Recordings use your free storage.'
                  : `This ${noun} won’t be recorded. To change that later, leave and join again.`}
              </p>
            )}
            <div
              className="zm-join__bar"
              role="meter"
              aria-label="Free storage used"
              aria-valuemin={0}
              aria-valuemax={100}
              aria-valuenow={sharePct}
              aria-valuetext={`${formatBytes(usage.used)} of ${formatBytes(FREE_BYTES)} used`}
            >
              <span style={{ width: `${usage.used > 0 ? Math.max(1, usage.share * 100) : 0}%` }} />
            </div>
            <p className="zm-join__figures">
              {formatBytes(usage.used)} of {formatBytes(FREE_BYTES)} used
              {usage.over > 0
                ? ` · ${formatBytes(usage.over)} over`
                : ` · about ${formatBytes(RECORDING_BYTES_PER_HOUR)} for each hour recorded`}
            </p>
            {almost && ticked && (
              <p className="zm-join__almost">
                <AlertTriangle size={14} aria-hidden="true" />
                Almost full: {formatBytes(usage.left)} left.
              </p>
            )}
            {(full || almost) && (
              <a className="zm-join__more" href={PLANS_HREF} target="_blank" rel="noopener">
                Upgrade plan
              </a>
            )}
          </div>
        </div>

        <button type="button" className="zm__primary zm-join__go" onClick={() => onJoin({ full })}>
          Join meeting
        </button>
        {early && <p className="zm-join__early">You can join before it starts to check your mic and camera.</p>}
      </div>
    </div>
  );
}


// A toolbar button: icon over a short label, like Zoom's.
// off: shown with a red slash colour (muted, video off); pressed: a toggle that's open
// paused: the recording's button while paused, in amber like the top bar
// menu: Zoom's small ▲ beside Mic and Video (its settings menu; just the look here)
// badge: Zoom's red number (unread chat)
export function ToolButton({ icon: Icon, label, off = false, paused = false, pressed, count, badge = 0, menu = false, onClick }) {
  return (
    <button
      type="button"
      className={['zm__tool', off && 'zm__tool--off', paused && 'zm__tool--paused'].filter(Boolean).join(' ')}
      onClick={onClick}
      aria-pressed={pressed}
    >
      <span className="zm__tool-icon">
        <Icon size={20} aria-hidden="true" />
        {count !== undefined && <span className="zm__tool-count">{count}</span>}
        {badge > 0 && (
          <span className="zm__tool-badge" aria-label={`${badge} unread`}>
            {badge > 99 ? '99+' : badge}
          </span>
        )}
        {menu && <ChevronUp size={12} className="zm__tool-menu" aria-hidden="true" />}
      </span>
      <span className="zm__tool-label">{label}</span>
    </button>
  );
}

// Audio and Video in a 1:1 call's toolbar, the coach's and the guest's
// alike. Their ▲ open menus, to switch microphone, speaker or camera
// without leaving. devices, onOpen: from useDevices; the ids: what's in use
export function CallAudioVideo({
  devices,
  onOpen,
  muted,
  onAudio,
  videoOn,
  onVideo,
  micId,
  onMic,
  speakerId,
  onSpeaker,
  cameraId,
  onCamera,
}) {
  return (
    <>
      <CallDeviceMenu
        label="Audio options"
        onOpen={onOpen}
        sections={[
          {
            title: 'Select a microphone',
            items: devices.mics,
            value: micId,
            empty: 'No microphone found',
            onPick: onMic,
          },
          {
            title: 'Select a speaker',
            // Safari and Firefox don't list speakers: the computer's own setting decides
            items: devices.speakers.length > 0 ? devices.speakers : [{ id: '', label: 'Same as system' }],
            value: speakerId,
            onPick: onSpeaker,
          },
        ]}
      >
        <ToolButton
          icon={muted ? MicOff : Mic}
          label="Audio"
          off={muted}
          pressed={!muted}
          onClick={onAudio}
        />
      </CallDeviceMenu>
      <CallDeviceMenu
        label="Video options"
        onOpen={onOpen}
        sections={[
          {
            title: 'Select a camera',
            items: devices.cameras,
            value: cameraId,
            empty: 'No camera found',
            onPick: onCamera,
          },
        ]}
      >
        <ToolButton
          icon={videoOn ? Video : VideoOff}
          label="Video"
          off={!videoOn}
          pressed={videoOn}
          onClick={onVideo}
        />
      </CallDeviceMenu>
    </>
  );
}
