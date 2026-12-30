import { useEffect, useEffectEvent, useRef, useState } from 'react';
import { MessageSquare, Mic, MicOff, MonitorUp, Pause, Users, Video, VideoOff, X } from 'lucide-react';
import { readMeeting } from '../data/meetings';
import { HEARTBEAT_MS, guestHere, guestLeft, onPresenceChange, presenceOf } from '../data/meetingPresence';
import { onRecordingsChange, recordingOf } from '../data/recordings';
import { getBooking } from '../data/bookingsStore';
import { isRemoved, peopleOf } from '../data/webinarSignups';
import { initials } from '../utils/initials';
import { canShareScreen, useDevices, useMicCheck, useScreenShare } from '../utils/callDevices';
import { PeoplePanel } from './CallPeople';
import VideoStage from './VideoStage';
import { DevicePicker, DeviceProblem, LiveCamera, Problem } from './CoachJoinScreen';
import MeetingChat, { useChatUnread } from './MeetingChat';
import { ShareBlocked, SharedScreen, SharingBar, TheirScreen } from './ShareScreen';
import { CallAudioVideo, ToolButton } from './ZoomMeetingPage';
import './ZoomMeetingPage.css';
import './JoinMeetingPage.css'; // Zoom's join preview, waiting screens and dialogs

// ------------------------------------------------------------
// The students' way into a meeting: the link in their emails, WhatsApp,
// booked page and Community. No login with us and no Zoom account: a
// name is enough. In the real product this page is ours and the meeting
// in it is the Zoom Meeting SDK, joined as an attendee (never as host,
// whatever the link says); here it's a mock beside the coach's room
// (ZoomMeetingPage), and the two see each other through
// data/meetingPresence.js.
//
//   /join/call/<booking id>                 a 1:1 video call
//   /join/webinar/<session id>?person=<id>  a webinar session, as that person
//   /join/class/<batch id>?name=<name>      a batch's live classes
//
// 1. Preview (our page, light): what it is and when, who's hosting,
//    their name (filled in when we know it), mic and camera, Join.
// 2. Then, in the meeting's own dark view:
//      the host isn't in yet   "Waiting for the host to start this meeting"
//      webinar, host in        the waiting room, until the coach admits them
//      otherwise               the meeting: the host's tile and theirs, and
//                              Zoom's red "Recording" badge while the coach
//                              records. No pop-up asking them to agree.
//    1:1 calls and group classes are the same room, with Chat (MeetingChat),
//    Participants and tiles for everyone (VideoStage). The coach's Host
//    tools decide whether they can talk, start video, chat and share.
//    The guest's camera, microphone and pickers there are the browser's own,
//    from the preview on, as the coach's are (CoachJoinScreen). The coach
//    can mute them (they unmute themselves) or remove them. Either can
//    share their screen (ShareScreen), and the other sees who's sharing.
//    Leave, then Rejoin straight back (no preview again).
// Cancelled, ended and broken links each say so instead.
// ------------------------------------------------------------

const ENDED_AFTER_MS = 30 * 60_000; // past its end by this long, with no host: over

// This tab's own id in the meeting, kept while the tab is open
function tabGuestId(key) {
  const k = `pagebuilder:guest-id:${key}`;
  try {
    const saved = sessionStorage.getItem(k);
    if (saved) return saved;
    const made = `g_${Math.random().toString(36).slice(2, 9)}`;
    sessionStorage.setItem(k, made);
    return made;
  } catch {
    return `g_${Math.random().toString(36).slice(2, 9)}`;
  }
}

// The meeting from the address, with what this student needs:
//   { meeting, title, recId, waitingRoom, knownName, guestId, problem }
// problem: 'missing' | 'removed' | null
function readJoin(kind, id, params) {
  const meeting =
    kind === 'call'
      ? readMeeting(null, null, id)
      : kind === 'webinar'
        ? readMeeting(id)
        : kind === 'class'
          ? readMeeting(null, id)
          : null;
  if (!meeting) return { problem: 'missing' };

  let knownName = '';
  let guestId = null;
  let problem = null;
  if (kind === 'call') {
    knownName = getBooking(id)?.guest?.name ?? '';
  } else if (kind === 'webinar') {
    const personId = params.get('person');
    const person = personId ? peopleOf(id).find((p) => p.id === personId) : null;
    if (person && isRemoved(person)) problem = 'removed';
    if (person) {
      knownName = person.name ?? '';
      guestId = `p_${person.id}`;
    }
  } else {
    knownName = params.get('name') ?? '';
  }

  return {
    meeting,
    // A call is with the coach, from the student's side
    title: kind === 'call' ? `${getBooking(id)?.title ?? 'Your call'} with ${meeting.hostName}` : meeting.name,
    recId: meeting.recId,
    waitingRoom: kind === 'webinar',
    knownName: knownName.trim(),
    guestId: guestId ?? tabGuestId(meeting.presenceKey),
    problem,
  };
}

export default function JoinMeetingPage({ kind, id, params }) {
  const [join] = useState(() => readJoin(kind, id, params));
  const { meeting } = join;
  const key = meeting?.presenceKey ?? null;
  const [now, setNow] = useState(() => Date.now());
  const [name, setName] = useState(() => join.knownName || rememberedName());
  const [remember, setRemember] = useState(() => rememberedName() !== '');
  // 1:1 calls and group classes are the same room; webinars have their own
  const isRoom = kind === 'call' || kind === 'class';
  // A call starts as the coach's does, with audio on. In a class they join
  // muted, so ten people don't bring ten rooms' noise. Video starts off
  const [muted, setMuted] = useState(kind !== 'call');
  const [videoOn, setVideoOn] = useState(false);
  // A call's microphone, speaker and camera ('' = the default), what the
  // browser opened when nothing was picked, and why one wouldn't open
  const [devices, refreshDevices] = useDevices();
  const [micId, setMicId] = useState('');
  const [speakerId, setSpeakerId] = useState('');
  const [cameraId, setCameraId] = useState('');
  const [openMic, setOpenMic] = useState('');
  const [openCamera, setOpenCamera] = useState('');
  const [micProblem, setMicProblem] = useState(null);
  const [cameraProblem, setCameraProblem] = useState(null);
  // Their screen, shared
  const share = useScreenShare();
  const sharing = Boolean(share.stream);
  // They tried what they can't do right now: 'video' | 'share' (the coach
  // turned it off) | 'wait' (someone else is sharing). Says why
  const [tried, setTried] = useState(null);
  useEffect(() => {
    if (!tried) return undefined;
    const timer = setTimeout(() => setTried(null), 6000); // long enough to read
    return () => clearTimeout(timer);
  }, [tried]);
  // The coach muted them, until they unmute
  const [mutedByHost, setMutedByHost] = useState(false);
  const lastMutedAt = useRef(null);
  // The side panel: 'people' (Participants), 'chat' or none, one at a time as in Zoom
  const [panel, setPanel] = useState(null);
  const listOpen = panel === 'people';
  const chatOpen = panel === 'chat';
  const togglePanel = (which) => setPanel((p) => (p === which ? null : which));
  // 'preview' | 'joined' | 'left' | 'ended' (the host ended it for all while they were in)
  const [stage, setStage] = useState('preview');
  const [joinedAt, setJoinedAt] = useState(null);
  const enter = () => {
    setJoinedAt(Date.now());
    setStage('joined');
  };
  const [, setTick] = useState(0);

  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, []);
  const presenceChanged = useEffectEvent(() => {
    setTick((n) => n + 1);
    if (!isRoom || !key) return;
    const mutedAt = presenceOf(key).inRoom.find((p) => p.id === join.guestId)?.mutedAt ?? null;
    if (mutedAt === lastMutedAt.current) return;
    lastMutedAt.current = mutedAt;
    if (mutedAt === null) return;
    setMuted(true);
    setMutedByHost(true);
  });
  useEffect(() => onPresenceChange(() => presenceChanged()), []);
  useEffect(() => onRecordingsChange(() => setTick((n) => n + 1)), []);

  useEffect(() => {
    document.title = meeting ? `Join · ${join.title}` : 'Join meeting';
  }, [meeting, join.title]);

  // What the coach lets them do right now (Host tools)
  const presence = key ? presenceOf(key, now) : null;
  const mine = presence?.inRoom.find((p) => p.id === join.guestId) ?? null;
  const ruled = isRoom && stage === 'joined' && Boolean(presence?.hostIn);
  const canTalk = !ruled || presence.allow.talk || Boolean(mine?.mayTalk);
  const canVideo = !ruled || presence.allow.video;
  const canShare = !ruled || presence.allow.share;
  // Off: their audio or camera goes off, and stays off when it's allowed again
  const obey = useEffectEvent(() => {
    if (!canTalk) setMuted(true);
    if (!canVideo && videoOn) {
      setVideoOn(false);
      setTried('video');
    }
  });
  useEffect(() => obey(), [canTalk, canVideo]); // eslint-disable-line react-hooks/set-state-in-effect

  const here = useEffectEvent(() =>
    guestHere(key, join.guestId, name.trim(), { waitingRoom: join.waitingRoom, ...(isRoom ? { muted: muted || !canTalk, videoOn: videoOn && canVideo, sharing } : {}) }),
  );
  // Joined: say they're here every few seconds; leaving or closing the tab takes them out
  useEffect(() => {
    if (!key || stage !== 'joined') return undefined;
    here();
    const beat = setInterval(here, HEARTBEAT_MS);
    const gone = () => guestLeft(key, join.guestId);
    window.addEventListener('pagehide', gone);
    return () => {
      clearInterval(beat);
      window.removeEventListener('pagehide', gone);
      gone();
    };
  }, [key, stage, join.guestId]);
  // In a call, the coach sees their audio and video go on and off
  useEffect(() => {
    if (isRoom && key && stage === 'joined') here();
  }, [isRoom, key, stage, muted, videoOn, sharing]);

  // Chat, in a 1:1 call: the guest's side of it
  const chatMe = { id: join.guestId, name: name.trim(), host: false };
  const unread = useChatUnread(isRoom && stage === 'joined' ? key : null, chatMe, chatOpen);

  // The host chose End Meeting for All after they joined: they're out
  const endedAt = presence?.endedAt ?? null;
  useEffect(() => {
    if (stage === 'joined' && endedAt !== null && joinedAt !== null && endedAt >= joinedAt) setStage('ended');
  }, [stage, endedAt, joinedAt]);

  // The coach removed them from this call
  const removed = isRoom && Boolean(presence?.removed.includes(join.guestId));
  // Who else is sharing their screen in a call: { name }, or null
  const theirShare =
    isRoom && presence?.hostIn && presence.host.sharing
      ? { name: meeting.hostName }
      : (presence?.inRoom.find((p) => p.sharing && p.id !== join.guestId) ?? null);
  // Their own sharing stops when they're out of the room, or the coach starts sharing
  const stopSharing =
    sharing && (!canShare || stage !== 'joined' || removed || !presence?.hostIn || Boolean(presence.host.sharing));
  const stopShare = useEffectEvent(() => {
    share.stop();
    if (!canShare) setTried('share');
  });
  useEffect(() => {
    if (stopSharing) stopShare(); // eslint-disable-line react-hooks/set-state-in-effect
  }, [stopSharing]);
  const ended = Boolean(meeting) && meeting.end !== null && now > meeting.end + ENDED_AFTER_MS && !presence.hostIn;

  // A call with audio on: check the microphone works, and again when another's picked
  useMicCheck({
    on:
      isRoom && Boolean(meeting) && !meeting.cancelled && !removed && !muted && (stage === 'joined' || (stage === 'preview' && !ended)),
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
  const toggleAudio = () => {
    if (!canTalk) return; // the bar above the tiles says why
    setMicProblem(null);
    setMutedByHost(false);
    setMuted((m) => !m);
  };
  const toggleVideo = () => {
    setTried(canVideo ? null : 'video');
    if (!canVideo) return;
    setCameraProblem(null);
    setVideoOn((v) => !v);
  };
  // Their own camera, in a call: the preview's, then their tile's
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

  // ---------- Links that can't be joined ----------
  if (join.problem === 'missing') {
    return (
      <Notice title="Invalid meeting ID">
        This meeting link is not valid. Please check the link in your email or WhatsApp message, or ask your host for a new one.
      </Notice>
    );
  }
  if (join.problem === 'removed' || removed) {
    return <Notice title="You can’t join this meeting">You have been removed from this meeting by the host.</Notice>;
  }
  // Times on the student's own clock (their device's), with its zone
  const when = studentWhen(meeting.start);

  if (meeting.cancelled) {
    return (
      <Notice title="This meeting has been cancelled">
        {join.title}
        {when ? `, ${when}` : ''}, was cancelled by the host.
      </Notice>
    );
  }

  if (stage === 'ended') {
    return (
      <Notice title="This meeting has been ended by host">
        {join.title}
        {when ? `, ${when}` : ''}
      </Notice>
    );
  }

  if (ended && stage !== 'joined') {
    return (
      <Notice title="This meeting has been ended by host">
        {join.title}
        {when ? `, ${when}` : ''}
      </Notice>
    );
  }

  // ---------- 1. Preview: Zoom's own join preview ----------
  if (stage === 'preview') {
    const ready = name.trim() !== '';
    return (
      <div className="zm jz">
        <ZoomTop />
        <form
          className="jz__preview"
          onSubmit={(e) => {
            e.preventDefault();
            if (ready) {
              rememberName(name.trim(), remember);
              enter();
            }
          }}
        >
          <h1 className="jz__topic">{join.title}</h1>

          <div className={videoOn ? 'jz__video jz__video--on' : 'jz__video'}>
            {videoOn && !isRoom ? (
              <p className="jz__video-note">Your camera would show here. The prototype doesn’t use it.</p>
            ) : (
              <span className="jz__video-name">{name.trim() || 'Your name'}</span>
            )}
            {videoOn && isRoom && myCamera}
          </div>

          <div className="jz__av">
            <button
              type="button"
              className={muted ? 'jz__av-btn jz__av-btn--off' : 'jz__av-btn'}
              onClick={toggleAudio}
              aria-pressed={!muted}
            >
              <span className="jz__av-icon">
                {muted ? <MicOff size={20} aria-hidden="true" /> : <Mic size={20} aria-hidden="true" />}
              </span>
              {muted ? 'Unmute' : 'Mute'}
            </button>
            <button
              type="button"
              className={videoOn ? 'jz__av-btn' : 'jz__av-btn jz__av-btn--off'}
              onClick={toggleVideo}
              aria-pressed={videoOn}
            >
              <span className="jz__av-icon">
                {videoOn ? <Video size={20} aria-hidden="true" /> : <VideoOff size={20} aria-hidden="true" />}
              </span>
              {videoOn ? 'Stop Video' : 'Start Video'}
            </button>
          </div>

          {isRoom && (
            <>
              <div className="jz__devices">
                <DevicePicker
                  icon={Mic}
                  kind="microphone"
                  devices={devices.mics}
                  loaded={devices.loaded}
                  value={micId || openMic}
                  onPick={setMicId}
                />
                <DevicePicker
                  icon={Video}
                  kind="camera"
                  devices={devices.cameras}
                  loaded={devices.loaded}
                  value={cameraId || openCamera}
                  onPick={setCameraId}
                />
              </div>
              <div className="jz__problems" role="status">
                {micProblem && <Problem kind="microphone" problem={micProblem} />}
                {cameraProblem && <Problem kind="camera" problem={cameraProblem} />}
              </div>
            </>
          )}

          <label className="jz__label" htmlFor="jm-name">
            Your Name
          </label>
          <input
            id="jm-name"
            className="jz__input"
            value={name}
            onChange={(e) => setName(e.target.value)}
            autoComplete="name"
            maxLength={60}
          />
          <label className="jz__remember">
            <input type="checkbox" checked={remember} onChange={(e) => setRemember(e.target.checked)} />
            Remember my name for future meetings
          </label>

          <button type="submit" className="jz__join" disabled={!ready}>
            Join
          </button>
          <p className="jz__legal">
            By clicking "Join", you agree to our <span className="jz__link">Terms of Service</span> and{' '}
            <span className="jz__link">Privacy Statement</span>
          </p>
        </form>
      </div>
    );
  }

  // ---------- Left ----------
  if (stage === 'left') {
    return (
      <div className="zm jz">
        <ZoomTop />
        <div className="jz__wait">
          <h1 className="jz__wait-title">You have left the meeting.</h1>
          <p className="jz__wait-topic">{join.title}</p>
          <button type="button" className="jz__join jz__rejoin" onClick={enter}>
            Rejoin
          </button>
        </div>
      </div>
    );
  }

  // ---------- 2. Joined: waiting, or in ----------
  const me = [...presence.inRoom, ...presence.waiting].find((p) => p.id === join.guestId) ?? null;
  const leave = () => {
    if (isRoom) setVideoOn(false); // off on Rejoin, so nobody's seen before they mean to be
    setStage('left');
  };

  if (!presence.hostIn) {
    return (
      <Waiting title="Waiting for the host to start this meeting." name={join.title} when={when} onLeave={leave} />
    );
  }
  if (me?.state === 'waiting' || (!me && join.waitingRoom)) {
    return (
      <Waiting title="Please wait, the meeting host will let you in soon." name={join.title} when={when} room onLeave={leave} />
    );
  }

  const rec = join.recId ? recordingOf(join.recId, now).status : 'none';
  const others = presence.inRoom.filter((p) => p.id !== join.guestId);
  const myName = name.trim();
  // Everyone here, for the tiles and Participants
  const people = [
    { id: 'host', name: meeting.hostName, host: true, ...presence.host },
    { id: join.guestId, name: myName, me: true, muted, videoOn, sharing },
    ...others,
  ];
  const why =
    tried === 'video' && !canVideo
      ? 'The host has turned off video.'
      : tried === 'share' && !canShare
        ? 'Only the host can share right now.'
        : tried === 'wait' && theirShare
          ? `Only one person can share at a time. You can share once ${theirShare.name} stops.`
          : null;
  const talkLine = !isRoom
    ? null
    : !canTalk
      ? 'The host has turned off talking.'
      : muted && !presence.allow.talk
        ? 'The host is letting you talk. Click Audio to unmute yourself.'
        : muted && mutedByHost
          ? 'The host muted you. Click Audio to unmute yourself.'
          : null;

  return (
    <div className={isRoom ? 'zm zm--room' : 'zm'}>
      <header className="zm__bar">
        <span className="zm__brand">
          zoom <span className="zm__mock">Mock</span>
        </span>
        <h1 className="zm__title">{join.title}</h1>
        <p className="zm__meta">
          {/* Zoom always shows everyone that it's recording; no pop-up to agree to */}
          {rec === 'recording' && (
            <span className="zm__rec">
              <span className="zm__rec-dot" aria-hidden="true" />
              Recording
            </span>
          )}
          {rec === 'paused' && (
            <span className="zm__rec zm__rec--paused">
              <Pause size={12} fill="currentColor" aria-hidden="true" />
              Recording paused
            </span>
          )}
        </p>
      </header>

      {sharing && <SharingBar surface={share.surface} onStop={share.stop} />}
      {share.blocked && <ShareBlocked />}
      {why && (
        <p className="zm__notice" role="status">
          {why}
        </p>
      )}
      {talkLine && (
        <p className="zm__notice" role="status">
          {talkLine}
        </p>
      )}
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
          <section className="zm__stage zm__stage--grid" aria-label="Video">
            <div className="zm__tile">
              <span className="zm__avatar" aria-hidden="true">
                {initials(meeting.hostName)}
              </span>
              <span className="zm__nameplate">{meeting.hostName} (Host)</span>
            </div>
            {others.map((p) => (
              <div key={p.id} className="zm__tile">
                <span className="zm__avatar zm__avatar--guest" aria-hidden="true">
                  {initials(p.name)}
                </span>
                <span className="zm__nameplate">{p.name}</span>
              </div>
            ))}
            <div className={videoOn ? 'zm__tile zm__tile--video' : 'zm__tile'}>
              {videoOn ? (
                <p className="zm__tile-note">Your camera would show here. The prototype doesn’t use it.</p>
              ) : (
                <span className="zm__avatar zm__avatar--guest" aria-hidden="true">
                  {initials(myName)}
                </span>
              )}
              <span className="zm__nameplate">
                {muted ? <MicOff size={14} aria-label="Muted" /> : <Mic size={14} aria-label="Unmuted" />}
                {myName} (me)
              </span>
            </div>
          </section>
        )}

        {listOpen && isRoom && <PeoplePanel people={people} onClose={() => setPanel(null)} />}
        {listOpen && !isRoom && (
          <aside className="zm__panel" aria-label="Participants">
            <h2 className="zm__panel-title jm__panel-title">Participants ({2 + others.length})</h2>
            <ul className="zm__people">
              <li className="zm__person">
                <span className="zm__person-avatar" aria-hidden="true">
                  {initials(meeting.hostName)}
                </span>
                <span className="zm__person-name">
                  {meeting.hostName} <span className="zm__person-role">(Host)</span>
                </span>
              </li>
              {others.map((p) => (
                <li key={p.id} className="zm__person">
                  <span className="zm__person-avatar zm__person-avatar--guest" aria-hidden="true">
                    {initials(p.name)}
                  </span>
                  <span className="zm__person-name">{p.name}</span>
                </li>
              ))}
              <li className="zm__person">
                <span className="zm__person-avatar zm__person-avatar--guest" aria-hidden="true">
                  {initials(myName)}
                </span>
                <span className="zm__person-name">
                  {myName} <span className="zm__person-role">(me)</span>
                </span>
              </li>
            </ul>
          </aside>
        )}

        {isRoom && chatOpen && (
          <MeetingChat chatKey={key} me={chatMe} hostName={meeting.hostName} onClose={() => setPanel(null)} />
        )}
      </main>

      <footer className="zm__tools">
        <div className="zm__tools-group">
          {isRoom ? (
            <CallAudioVideo
              devices={devices}
              onOpen={refreshDevices}
              muted={muted}
              onAudio={toggleAudio}
              videoOn={videoOn}
              onVideo={toggleVideo}
              micId={micId || openMic}
              onMic={setMicId}
              speakerId={speakerId}
              onSpeaker={setSpeakerId}
              cameraId={cameraId || openCamera}
              onCamera={setCameraId}
            />
          ) : (
            <>
              <ToolButton icon={muted ? MicOff : Mic} label={muted ? 'Unmute' : 'Mute'} off={muted} menu onClick={toggleAudio} />
              <ToolButton
                icon={videoOn ? Video : VideoOff}
                label={videoOn ? 'Stop Video' : 'Start Video'}
                menu
                off={!videoOn}
                onClick={toggleVideo}
              />
            </>
          )}
        </div>
        <div className="zm__tools-group">
          <ToolButton
            icon={Users}
            label="Participants"
            count={2 + others.length}
            pressed={listOpen}
            onClick={() => togglePanel('people')}
          />
          {isRoom && (
            <ToolButton
              icon={MessageSquare}
              label="Chat"
              badge={unread}
              pressed={chatOpen}
              onClick={() => togglePanel('chat')}
            />
          )}
          {isRoom && canShareScreen() && (
            <ToolButton
              icon={sharing ? X : MonitorUp}
              label={sharing ? 'Stop share' : 'Share'}
              off={sharing}
              onClick={() => {
                if (sharing) share.stop();
                else if (!canShare) setTried('share');
                else if (theirShare) setTried('wait');
                else share.start();
              }}
            />
          )}
        </div>
        <div className="zm__tools-group zm__tools-group--end">
          <button type="button" className="zm__end" onClick={leave}>
            Leave
          </button>
        </div>
      </footer>
    </div>
  );
}

// Waiting for the host, or in the waiting room: Zoom's own screens, as
// the Meeting SDK shows them: its words, the topic and when, nothing else
function Waiting({ title, name, when, room = false, onLeave }) {
  const [tested, setTested] = useState(false);
  return (
    <div className="zm jz">
      <ZoomTop onLeave={onLeave} />
      <div className="jz__wait">
        <h1 className="jz__wait-title">{title}</h1>
        <p className="jz__wait-topic">{name}</p>
        {when && <p className="jz__wait-when">{when}</p>}
        {!room && (
          <button type="button" className="jz__test" onClick={() => setTested(true)}>
            {tested ? 'Speaker and microphone look good' : 'Test Computer Audio'}
          </button>
        )}
      </div>
    </div>
  );
}

// Zoom's top strip: its wordmark (and Leave, once they've joined)
function ZoomTop({ onLeave = null }) {
  return (
    <header className="jz__top">
      <span className="zm__brand">
        zoom <span className="zm__mock">Mock</span>
      </span>
      {onLeave && (
        <button type="button" className="jz__top-leave" onClick={onLeave}>
          Leave
        </button>
      )}
    </header>
  );
}

// A link that can't be joined: Zoom's dialog, with OK
function Notice({ title, children }) {
  const [closed, setClosed] = useState(false);
  return (
    <div className="zm jz">
      <ZoomTop />
      {!closed && (
        <div className="jz__dialog" role="alertdialog" aria-labelledby="jz-dialog-title">
          <h1 className="jz__dialog-title" id="jz-dialog-title">
            {title}
          </h1>
          <p className="jz__dialog-text">{children}</p>
          <div className="jz__dialog-actions">
            <button type="button" className="jz__ok" onClick={() => setClosed(true)}>
              OK
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

// 'Mon 14 Dec, 9:15 am IST' (or 'GMT+1' and so on): a start on the
// student's own clock, since they may be anywhere. null with no time.
function studentWhen(ms) {
  if (!Number.isFinite(ms)) return null;
  const d = new Date(ms);
  const day = d.toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short' });
  const time = d.toLocaleTimeString('en-IN', { hour: 'numeric', minute: '2-digit', timeZoneName: 'short' });
  return `${day}, ${time.replace(/\b(AM|PM)\b/g, (m) => m.toLowerCase())}`;
}

// "Remember my name for future meetings", in this browser
const NAME_KEY = 'pagebuilder:zoom-remembered-name';
function rememberedName() {
  try {
    return localStorage.getItem(NAME_KEY) ?? '';
  } catch {
    return '';
  }
}
function rememberName(name, keep) {
  try {
    if (keep) localStorage.setItem(NAME_KEY, name);
    else localStorage.removeItem(NAME_KEY);
  } catch {
    // Not remembered: they type it next time
  }
}
