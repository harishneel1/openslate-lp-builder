import { useEffect, useEffectEvent, useState } from 'react';
import {
  ArrowRight,
  ChevronUp,
  Circle,
  MessageCircleQuestionMark,
  MessageSquare,
  Mic,
  MicOff,
  MonitorUp,
  Pause,
  ShieldCheck,
  Tag,
  Users,
  Video,
  VideoOff,
  X,
} from 'lucide-react';
import { mockAccount } from '../data/myPage';
import {
  HEARTBEAT_MS,
  endSegment,
  heartbeat,
  pauseRecording,
  resumeRecording,
  setRecordChoice,
  startSegment,
} from '../data/recordings';
import { assetsOf, usageOf } from '../data/cloudStorage';
import { studentMeetingHref, zoomMeetingId } from '../data/webinar';
import { callJoinLink, callMeetingId } from '../data/callMeetings';
import { readMeeting } from '../data/meetings';
import { classStudentHref } from '../data/batches';
import { chatWhoOf, clearChat, setChatWho } from '../data/meetingChat';
import { clearQuestions } from '../data/meetingQuestions';
import { hideOffer } from '../data/webinarExtras';
import { markHeld, voidAttendance } from '../data/attendance';
import MeetingChat, { useChatUnread } from './MeetingChat';
import { HostQuestions, useOpenCount } from './MeetingQuestions';
import CoachJoinScreen, { DeviceProblem, LiveCamera, NotRecordingBar } from './CoachJoinScreen';
import CallDeviceMenu from './CallDeviceMenu';
import { CopyInvite, GuestActions, PeoplePanel } from './CallPeople';
import HostTools from './HostTools';
import PracticeBar from './PracticeBar';
import { ReactionsLayer } from './Reactions';
import { OfferPanel, useOffer } from './WebinarOffer';
import { HandsBar, TalkingBar, ViewerActions, sortViewers } from './ViewerTools';
import VideoStage from './VideoStage';
import { ShareBlocked, SharedScreen, SharingBar, TheirScreen } from './ShareScreen';
import {
  HEARTBEAT_MS as PRESENCE_BEAT,
  endForAll,
  fillRoom,
  goLive,
  hostHere,
  hostLeft,
  letTalk,
  liveSince,
  muteGuest,
  onPresenceChange,
  presenceOf,
  raiseHand,
  removeGuest,
  setAllow,
} from '../data/meetingPresence';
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
// Before the room, the coach's join screen, laid out like Zoom's preview
// (CoachJoinScreen): their real camera, microphone and camera pickers,
// then Start and record or Start without recording. It's asked every time
// they join (Rejoin too), and what they choose carries into the room.
//
// Recording starts when they're in the room and stops when they End (or
// close the tab). The top bar always says "Recording" or "Not recording",
// and while it isn't, a bar offers Start recording. A webinar's recording
// then shows on the session's Recording tab and in Cloud Storage
// (data/recordings.js).
//
// In a webinar the coach presents and everyone else watches: no tiles for
// the viewers, and they've no microphone or camera. It opens in practice:
// the coach is alone, and viewers wait until they press Go live
// (PracticeBar), which is also when recording starts. There's no waiting
// room to let people in from. They can
// write in Chat, send questions to Q&A (MeetingQuestions), and raise
// their hand: Allow to talk gives that one a microphone (ViewerTools).
// They can also send emoji reactions, which the coach sees counted
// (Reactions), and the coach can show them an offer (WebinarOffer).
// Who came is kept for the session's Manage people (data/attendance.js).
//
// While recording, Pause recording in the toolbar stops it for a while
// and Resume recording carries on, in the same recording: paused time is
// left out of it, and of its size. The top bar's red "Recording" turns
// to an amber "Recording paused" meanwhile. End while paused just leaves;
// Rejoin starts unpaused (asked on "Ready to join?" as always).
//
// When their storage is full, the join screen only offers Start without
// recording, so a full account never stops a live session. Upgrade plan
// opens the plans page in a new tab (PLANS_HREF). A recording under way
// is never stopped for being over: it's kept (data/cloudStorage.js).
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
// own Zoom meeting (data/callMeetings.js). Its recording is kept
// under the booking's id (data/recordings.js), as a session's is under
// the webinar's. Only the coach sees it; the guest never gets it from us.
// A cancelled booking's meeting is closed, as a cancelled session's is.
//
// All three are the same room: CoachJoinScreen, VideoStage (the tiles),
// Participants (CallPeople, with Copy invite link), Chat and sharing
// (ShareScreen). Calls and classes also have Host tools (HostTools). In a
// class, members join muted and only the coach shares at first.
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
// liveAt: when a webinar's coach went live, or null
function sessionLine(meeting, now, liveAt) {
  const { start, end } = meeting;
  if (liveAt !== null) return { live: true, text: `Live ${elapsed(now - liveAt)}` };
  if (start === null) return { live: false, text: 'No date set' };
  if (now >= start && now < end && meeting.kind === 'webinar') return { live: false, text: 'Not live yet' };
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

// A new meeting in a room starts with an empty chat, open to everyone, no questions and no offer showing
function freshChat(key) {
  clearChat(key);
  clearQuestions(key);
  setChatWho(key, 'everyone');
  hideOffer(key);
}

// Prototype only: &people=11 at the end of the address fills the room
// with 11 pretend members (or viewers)
const pretendPeople = Math.min(300, Math.max(0, Number(new URLSearchParams(window.location.search).get('people')) || 0));

export default function ZoomMeetingPage({ webinarId, batchId = null, bookingId = null }) {
  const [webinar] = useState(() => readMeeting(webinarId, batchId, bookingId));
  const isClass = webinar?.kind === 'batch';
  const isCall = webinar?.kind === 'call';
  // Everyone but the coach only watches
  const isWebinar = webinar?.kind === 'webinar';
  // What's recorded, and the id its recording is kept under (recordings.js)
  const noun = isCall ? 'call' : isClass ? 'class' : 'webinar';
  const recId = webinar?.recId ?? null;
  const [now, setNow] = useState(() => Date.now());
  // Audio starts on, as in Zoom's preview. Video always starts off
  const [muted, setMuted] = useState(false);
  const [videoOn, setVideoOn] = useState(false);
  // The microphone and camera, picked on its join screen ('' = the default)
  const [micId, setMicId] = useState('');
  const [cameraId, setCameraId] = useState('');
  const [speakerId, setSpeakerId] = useState('');
  // In the room: what won't open, and what did when nothing was picked (the menus tick it)
  const [cameraProblem, setCameraProblem] = useState(null);
  const [micProblem, setMicProblem] = useState(null);
  const [openMic, setOpenMic] = useState('');
  const [openCamera, setOpenCamera] = useState('');
  const [devices, refreshDevices] = useDevices();
  // The coach's screen, shared
  const share = useScreenShare();
  const sharing = Boolean(share.stream);
  // The side panel: 'people' (Participants), 'chat', 'tools' (Host tools) or none, one at a time as in Zoom
  const [panel, setPanel] = useState(null);
  const listOpen = panel === 'people';
  const chatOpen = panel === 'chat';
  const toolsOpen = panel === 'tools';
  const qaOpen = panel === 'qa'; // a webinar's Q&A
  const offerOpen = panel === 'offer'; // and its offer
  const togglePanel = (name) => setPanel((p) => (p === name ? null : name));
  // End: Zoom's two choices; endedAll says which they took
  const [endOpen, setEndOpen] = useState(false);
  const [endedAll, setEndedAll] = useState(false);
  // Starts on the join screen. 'ready' | 'room' | 'left'
  const [stage, setStage] = useState('ready');
  const left = stage === 'left';
  // Whether this time in the room records: their choice, unless storage
  // was full when they joined. Set on Start.
  const [recOn, setRecOn] = useState(false);
  // A webinar: when they went live, or null while in practice
  const [liveAt, setLiveAt] = useState(null);
  const practice = isWebinar && liveAt === null;
  const recording = recOn && !practice; // practice is never recorded
  // Recording paused from the toolbar; never paused on joining
  const [paused, setPaused] = useState(false);
  // The "This call isn't being recorded" bar, until they close it
  const [barOpen, setBarOpen] = useState(true);
  // They can start recording once they're in. Storage full: the bar says so instead
  const startRecording = () => {
    if (readUsage().level === 'full') {
      setBarOpen(true);
      return;
    }
    setRecordChoice(recId, true);
    setPaused(false);
    setRecOn(true);
  };
  // In the room with audio on: check the microphone works, and again when another's picked
  useMicCheck({
    on: stage === 'room' && !muted,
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

  // In the room, and they chose to record: recording. Every so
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
  // (their own join page, JoinMeetingPage) show up as they join.
  const presenceKey = webinar?.presenceKey ?? null;
  const [, setPresenceTick] = useState(0);
  // The others also see whether the coach's audio and video are on
  const here = useEffectEvent(() => {
    const isNew = hostHere(presenceKey, { muted, videoOn, sharing });
    if (isNew) freshChat(presenceKey);
    if (pretendPeople > 0) fillRoom(presenceKey, pretendPeople);
    if (isWebinar && !practice && webinar.start !== null && Date.now() >= webinar.start) markHeld(webinar.id);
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
    if (webinar && !webinar.cancelled && stage === 'room') here();
  }, [webinar, stage, muted, videoOn, sharing, liveAt]);
  const presence = presenceKey ? presenceOf(presenceKey, now) : { hostIn: false, inRoom: [] };
  const { inRoom } = presence;
  // What everyone else can do (Host tools)
  const allow = presenceKey ? { ...presence.allow, chat: chatWhoOf(presenceKey) !== 'none' } : null;
  // Everyone here, for Participants; in a webinar, the viewers. Only the ones who can talk have a mic to show
  const me = { id: 'host', name: mockAccount.name, host: true, me: true, muted, videoOn, sharing };
  const viewers = isWebinar
    ? sortViewers(inRoom).map((p) => ({
        ...p,
        muted: p.mayTalk ? p.muted : undefined,
        videoOn: undefined,
        handAt: practice ? undefined : p.handAt,
      }))
    : [];
  const people = isWebinar ? viewers : [me, ...inRoom];
  // Who has a tile: in a webinar, only the coach
  const onStage = isWebinar ? [me] : people;
  // The guest sharing their screen, unless the coach is (theirs then stops)
  const theirShare = onStage.find((p) => p.sharing && !p.me) ?? null;

  // The coach in the chat: the host, by their account name
  const chatMe = { id: 'host', name: mockAccount.name, host: true };
  const unread = useChatUnread(stage === 'room' ? presenceKey : null, chatMe, chatOpen);
  const openQuestions = useOpenCount(isWebinar ? presenceKey : null);
  const offer = useOffer(isWebinar ? presenceKey : null);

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
            The {noun}
            {when ? ` on ${when.line}` : ''} was cancelled, so its meeting is closed and nobody can join.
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
  const session = sessionLine(webinar, now, liveAt);
  const start = webinar.start;
  const early = start !== null && now < start;
  const when = webinar.whenLine ? { line: webinar.whenLine } : null;

  if (stage === 'ready') {
    // Full: not recorded, and saved as blocked rather than as their
    // choice (recordings.js)
    const join = (wanted, full) => {
      setRecordChoice(recId, wanted && !full, Date.now(), { full: full && wanted });
      setRecOn(wanted && !full);
      setLiveAt(isWebinar ? liveSince(presenceKey) : null); // back in one that's live: no practice
      setPaused(false);
      setCameraProblem(null);
      setMicProblem(null);
      setBarOpen(true);
      setStage('room');
    };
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

  if (left) {
    return (
      <div className="zm zm--center">
        <div className="zm__message">
          <h1 className="zm__message-title">{endedAll ? 'You ended the meeting for everyone' : 'You left the meeting'}</h1>
          <p className="zm__message-text">
            {endedAll
              ? `Everyone was taken out. Meeting ID ${meetingId}: start it again with Rejoin.`
              : practice
                ? 'You haven’t gone live yet. Viewers will wait until you do.'
                : session.live
                  ? isCall
                    ? `Your call is still on. ${webinar.guest} may be waiting for you.`
                    : `Your ${noun} is still on. People who joined are waiting for you.`
                  : `Meeting ID ${meetingId}. You can come back to it any time.`}
          </p>
          {recording && (
            <p className="zm__message-text zm__message-rec">
              {`Recording stopped. Rejoin with Start and record and it carries on; otherwise you'll find it ${
                isCall ? 'on this booking and ' : isWebinar ? "on this session's Recording tab and " : ''
              }in Cloud Storage, once Zoom has processed it.`}
            </p>
          )}
          {!recording && <p className="zm__message-text zm__message-rec">This {noun} wasn't recorded while you were in.</p>}
          <div className="zm__message-actions">
            {/* Asks about recording again */}
            <button
              type="button"
              className="zm__primary"
              onClick={() => {
                setEndedAll(false);
                setVideoOn(false); // always starts off, on Rejoin too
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
    <div className="zm zm--room">
      <header className="zm__bar">
        <span className="zm__brand">
          zoom <span className="zm__mock">Mock</span>
        </span>
        <h1 className="zm__title">{webinar.name}</h1>
        <p className="zm__meta">
          {/* Always says whether it's recording, either way */}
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
              {practice && recOn ? 'Not recording yet' : 'Not recording'}
            </span>
          )}
          <span>Meeting ID {meetingId}</span>
          <span className={session.live ? 'zm__status zm__status--live' : 'zm__status'}>
            {session.live && <span className="zm__live-dot" aria-hidden="true" />}
            {session.text}
          </span>
        </p>
      </header>

      {practice && (
        <PracticeBar
          waiting={inRoom.length}
          onGoLive={() => {
            // Whatever they tried in practice isn't for the viewers
            clearChat(presenceKey);
            clearQuestions(presenceKey);
            goLive(presenceKey);
            setLiveAt(Date.now());
          }}
        />
      )}

      {early && when && !isWebinar && (
        <p className="zm__notice">
          Your {noun} starts at {when.line.split(', ').at(-1)}. {isClass ? 'Members' : webinar.guest} can get in from 15 minutes
          before. Use the time to check your mic and camera.
        </p>
      )}

      {!recording && !practice && barOpen && (
        <NotRecordingBar noun={noun} onStart={startRecording} onClose={() => setBarOpen(false)} />
      )}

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

      {isWebinar && !listOpen && (
        <HandsBar
          hands={viewers.filter((p) => p.handAt)}
          onAllow={(id) => letTalk(presenceKey, id)}
          onSeeAll={() => setPanel('people')}
        />
      )}
      {isWebinar && <TalkingBar people={viewers.filter((p) => p.mayTalk)} onMute={(id) => muteGuest(presenceKey, id)} />}

      <main className="zm__body">
        <VideoStage
          people={onStage.map((p) => (p.me && videoOn ? { ...p, camera: myCamera } : p))}
          screen={
            sharing ? (
              <SharedScreen stream={share.stream} surface={share.surface} />
            ) : (
              theirShare && <TheirScreen name={theirShare.name} />
            )
          }
          onMore={() => setPanel('people')}
        />

        {listOpen && (
          <PeoplePanel
            people={people}
            noun={isWebinar ? 'viewer' : undefined}
            actions={(p) =>
              p.me ? null : isWebinar ? (
                <ViewerActions
                  viewer={p}
                  onAllow={practice ? null : () => letTalk(presenceKey, p.id)}
                  onMute={() => muteGuest(presenceKey, p.id)}
                  onLower={() => raiseHand(presenceKey, p.id, false)}
                  onRemove={() => removeGuest(presenceKey, p.id)}
                />
              ) : (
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
              inRoom.length > 0
                ? practice
                  ? 'Waiting for you to go live.'
                  : null
                : isCall
                  ? `${webinar.guest} shows here when they join.`
                  : `${isClass ? 'Members' : 'Viewers'} show here as they join.`
            }
            onClose={() => setPanel(null)}
          >
            {/* A webinar's is nobody's own: whoever opens it types their name */}
            <CopyInvite
              key={presenceKey}
              link={
                isCall
                  ? callJoinLink(webinar.id)
                  : `${window.location.origin}${isClass ? classStudentHref(webinar.id) : studentMeetingHref(webinar.id)}`
              }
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

        {qaOpen && <HostQuestions qaKey={presenceKey} hostName={host} onClose={() => setPanel(null)} />}

        {chatOpen && presenceKey && (
          <MeetingChat chatKey={presenceKey} me={chatMe} hostName={host} onClose={() => setPanel(null)} />
        )}

        {offerOpen && <OfferPanel meetingKey={presenceKey} practice={practice} onClose={() => setPanel(null)} />}
        {isWebinar && <ReactionsLayer meetingKey={presenceKey} counts />}
      </main>

      <footer className="zm__tools">
        <div className="zm__tools-group">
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
          {/* If it isn't recording, they can start any time */}
          {!recording && !practice && <ToolButton icon={Circle} label="Record" onClick={startRecording} />}
          <ToolButton
            icon={Users}
            label={isWebinar ? 'Viewers' : 'Participants'}
            count={people.length}
            pressed={listOpen}
            onClick={() => togglePanel('people')}
          />
          <ToolButton icon={MessageSquare} label="Chat" badge={unread} pressed={chatOpen} onClick={() => togglePanel('chat')} />
          {isWebinar && (
            <ToolButton
              icon={MessageCircleQuestionMark}
              label="Q&A"
              badge={openQuestions}
              badgeWord="waiting"
              pressed={qaOpen}
              onClick={() => togglePanel('qa')}
            />
          )}
          {isWebinar && (
            <ToolButton
              icon={Tag}
              label={offer.shownAt === null ? 'Offer' : 'Offer on'}
              pressed={offerOpen}
              onClick={() => togglePanel('offer')}
            />
          )}
          {canShareScreen() && (
            <ToolButton
              icon={share.stream ? X : MonitorUp}
              label={share.stream ? 'Stop share' : 'Share'}
              off={Boolean(share.stream)}
              onClick={share.stream ? share.stop : share.start}
            />
          )}
          {/* A webinar's viewers can't do any of it unless they're let, so there's nothing to switch off */}
          {!isWebinar && (
            <ToolButton icon={ShieldCheck} label="Host tools" pressed={toolsOpen} onClick={() => togglePanel('tools')} />
          )}
        </div>
        <div className="zm__tools-group zm__tools-group--end">
          {practice ? (
            // Nothing to end yet
            <button
              type="button"
              className="zm__end"
              onClick={() => {
                share.stop();
                setStage('left');
              }}
            >
              Leave
            </button>
          ) : (
            <button type="button" className="zm__end" onClick={() => setEndOpen((o) => !o)} aria-expanded={endOpen}>
              End
            </button>
          )}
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
                  if (isWebinar && early) voidAttendance(webinar.id); // only a try-out
                  endForAll(presenceKey);
                  freshChat(presenceKey); // live only: the chat and Q&A end with the meeting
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

// A toolbar button: icon over a short label, like Zoom's.
// off: shown with a red slash colour (muted, video off); pressed: a toggle that's open
// paused: the recording's button while paused, in amber like the top bar
// menu: Zoom's small ▲ beside Mic and Video (its settings menu; just the look here)
// badge: Zoom's red number (unread chat, or waiting questions: badgeWord says which)
export function ToolButton({
  icon: Icon,
  label,
  off = false,
  paused = false,
  pressed,
  count,
  badge = 0,
  badgeWord = 'unread',
  menu = false,
  onClick,
}) {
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
          <span className="zm__tool-badge" aria-label={`${badge} ${badgeWord}`}>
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
// without leaving. devices, onOpen: from useDevices; the ids: what's in use.
// Without onVideo, only Audio (a webinar's viewer who's let talk)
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
        <ToolButton icon={muted ? MicOff : Mic} label="Audio" off={muted} pressed={!muted} onClick={onAudio} />
      </CallDeviceMenu>
      {onVideo && (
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
          <ToolButton icon={videoOn ? Video : VideoOff} label="Video" off={!videoOn} pressed={videoOn} onClick={onVideo} />
        </CallDeviceMenu>
      )}
    </>
  );
}
