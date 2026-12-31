import { useEffect, useEffectEvent, useRef, useState } from 'react';
import {
  Hand,
  MessageCircleQuestionMark,
  MessageSquare,
  Mic,
  MicOff,
  MonitorUp,
  Pause,
  Users,
  Video,
  VideoOff,
  X,
} from 'lucide-react';
import { readMeeting } from '../data/meetings';
import { HEARTBEAT_MS, guestHere, guestLeft, onPresenceChange, presenceOf, raiseHand } from '../data/meetingPresence';
import { startWatching } from '../data/attendance';
import { onRecordingsChange, recordingOf } from '../data/recordings';
import { getBooking } from '../data/bookingsStore';
import { isRemoved, peopleOf } from '../data/webinarSignups';
import { canShareScreen, useDevices, useMicCheck, useScreenShare } from '../utils/callDevices';
import { PeoplePanel } from './CallPeople';
import VideoStage from './VideoStage';
import { TalkingBar } from './ViewerTools';
import { DevicePicker, DeviceProblem, LiveCamera, Problem } from './CoachJoinScreen';
import MeetingChat, { useChatUnread } from './MeetingChat';
import { ViewerQuestions, useNewAnswers } from './MeetingQuestions';
import { ReactButton, ReactionsLayer } from './Reactions';
import { OfferCard } from './WebinarOffer';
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
//      the host isn't in yet   "Waiting for the host to start this meeting",
//                              or a webinar's "Starting soon", until the
//                              coach goes live
//      once the host is        straight in: the host's tile and theirs, and
//                              Zoom's red "Recording" badge while the coach
//                              records. No pop-up asking them to agree.
//    A webinar's people only watch: they see the coach, or the screen the
//    coach is sharing, full size. No microphone or camera, from
//    the preview on, and no list of who else is there. They can write in
//    Chat, send questions to Q&A (MeetingQuestions), send emoji reactions
//    (Reactions), open the coach's offer (WebinarOffer) and raise their hand:
//    if the coach allows them to talk, they get an Audio button, off until
//    they press it. How long they watched is kept (data/attendance.js),
//    and shows on the session's Manage people. If the coach drops
//    out they wait ("will be right back") and go back in by themselves.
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
//   { meeting, title, recId, knownName, guestId, problem }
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
  // 1:1 calls and group classes: everyone can take part. In a webinar they only watch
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
  // turned it off) | 'wait' (someone else is sharing) | 'muted' (a webinar's
  // coach took their microphone back). Says why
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
  const qaOpen = panel === 'qa'; // a webinar's Q&A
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
    if (!key) return;
    const mutedAt = presenceOf(key).inRoom.find((p) => p.id === join.guestId)?.mutedAt ?? null;
    if (mutedAt === lastMutedAt.current) return;
    lastMutedAt.current = mutedAt;
    if (mutedAt === null) return;
    setMuted(true);
    if (isRoom) setMutedByHost(true);
    else setTried('muted');
  });
  useEffect(() => onPresenceChange(() => presenceChanged()), []);
  useEffect(() => onRecordingsChange(() => setTick((n) => n + 1)), []);

  useEffect(() => {
    document.title = meeting ? `Join · ${join.title}` : 'Join meeting';
  }, [meeting, join.title]);

  // What the coach lets them do right now (Host tools)
  const found = key ? presenceOf(key, now) : null;
  // A webinar's coach isn't in, to its viewers, until they go live
  const presence = found && !isRoom && !found.live ? { ...found, hostIn: false, away: false } : found;
  const mine = presence?.inRoom.find((p) => p.id === join.guestId) ?? null;
  const ruled = isRoom && stage === 'joined' && Boolean(presence?.hostIn);
  // A webinar's viewer can only talk while the coach lets them
  const canTalk = isRoom
    ? !ruled || presence.allow.talk || Boolean(mine?.mayTalk)
    : stage === 'joined' && Boolean(presence?.hostIn && mine?.mayTalk);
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
    guestHere(
      key,
      join.guestId,
      name.trim(),
      isRoom ? { muted: muted || !canTalk, videoOn: videoOn && canVideo, sharing } : { muted: muted || !canTalk },
    ),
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
  // The coach sees their audio and video go on and off
  useEffect(() => {
    if (key && stage === 'joined') here();
  }, [key, stage, muted, videoOn, sharing]);

  // Chat: the guest's side of it
  const chatMe = { id: join.guestId, name: name.trim(), host: false };
  const unread = useChatUnread(stage === 'joined' ? key : null, chatMe, chatOpen);
  const newAnswers = useNewAnswers(!isRoom && stage === 'joined' ? key : null, join.guestId, qaOpen);

  // The host chose End Meeting for All after they joined: they're out
  const endedAt = presence?.endedAt ?? null;
  // (a webinar's viewers aren't: webinarOver, below)
  useEffect(() => {
    if (isRoom && stage === 'joined' && endedAt !== null && joinedAt !== null && endedAt >= joinedAt) setStage('ended');
  }, [isRoom, stage, endedAt, joinedAt]);
  // A webinar the coach has ended. Ending a try-out before its start time
  // doesn't count, and starting it again brings the viewers back in
  const webinarOver =
    !isRoom && Boolean(meeting) && endedAt !== null && !presence.hostIn && (meeting.start === null || endedAt >= meeting.start);

  // The coach removed them
  const removed = Boolean(presence?.removed.includes(join.guestId));
  // A webinar: count how long they watch, while the coach is in
  const watching = !isRoom && stage === 'joined' && !removed && Boolean(presence?.hostIn);
  const startCount = useEffectEvent(() => startWatching(meeting.id, join.guestId, name.trim()));
  useEffect(() => {
    if (!watching) return undefined;
    const save = startCount();
    save();
    const beat = setInterval(() => save(), HEARTBEAT_MS);
    const stop = () => save();
    window.addEventListener('pagehide', stop);
    return () => {
      clearInterval(beat);
      window.removeEventListener('pagehide', stop);
      stop();
    };
  }, [watching]);
  // Who else is sharing their screen in a call: { name }, or null
  const theirShare =
    presence?.hostIn && presence.host.sharing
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
      (isRoom || canTalk) &&
      Boolean(meeting) &&
      !meeting.cancelled &&
      !removed &&
      !muted &&
      (stage === 'joined' || (stage === 'preview' && !ended)),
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

  if (webinarOver || (!isRoom && ended && stage !== 'joined')) {
    return (
      <Notice key="over" title="This webinar has ended">
        {join.title}
        {when ? `, ${when}` : ''}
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

          {!isRoom && (
            <div className="jz__about">
              {when && <p>{when}</p>}
              <p>Hosted by {meeting.hostName}</p>
              <p className="jz__watch">
                You’ll watch and listen, with your camera and mic off. You can chat, ask questions, or raise your hand to talk.
              </p>
            </div>
          )}

          {isRoom && (
            <>
              <div className={videoOn ? 'jz__video jz__video--on' : 'jz__video'}>
                <span className="jz__video-name">{name.trim() || 'Your name'}</span>
                {videoOn && myCamera}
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
          <h1 className="jz__wait-title">You have left the {isRoom ? 'meeting' : 'webinar'}.</h1>
          <p className="jz__wait-topic">{join.title}</p>
          <button type="button" className="jz__join jz__rejoin" onClick={enter}>
            Rejoin
          </button>
        </div>
      </div>
    );
  }

  // ---------- 2. Joined: waiting, or in ----------
  const leave = () => {
    if (isRoom) setVideoOn(false); // off on Rejoin, so nobody's seen before they mean to be
    setStage('left');
  };

  if (!presence.hostIn) {
    if (!isRoom) {
      return (
        <Waiting
          title={presence.away ? `${meeting.hostName} will be right back` : 'Starting soon'}
          name={join.title}
          when={when}
          note={`Keep this page open. You’ll go in automatically when ${meeting.hostName} ${presence.away ? 'is back' : 'starts'}.`}
          onLeave={leave}
        />
      );
    }
    return <Waiting title="Waiting for the host to start this meeting." name={join.title} when={when} onLeave={leave} />;
  }

  const rec = join.recId ? recordingOf(join.recId, now).status : 'none';
  const others = presence.inRoom.filter((p) => p.id !== join.guestId);
  const myName = name.trim();
  // Who has a tile, and is in Participants: in a webinar, only the coach
  const coach = { id: 'host', name: meeting.hostName, host: true, ...presence.host };
  const people = isRoom ? [coach, { id: join.guestId, name: myName, me: true, muted, videoOn, sharing }, ...others] : [coach];
  const why =
    tried === 'video' && !canVideo
      ? 'The host has turned off video.'
      : tried === 'share' && !canShare
        ? 'Only the host can share right now.'
        : tried === 'wait' && theirShare
          ? `Only one person can share at a time. You can share once ${theirShare.name} stops.`
          : tried === 'muted' && !canTalk
            ? 'The host muted you. To talk again, raise your hand.'
            : null;
  const talkLine = !isRoom
    ? !canTalk
      ? null
      : muted
        ? `${meeting.hostName} is letting you talk. Click Audio to turn your mic on.`
        : 'Your mic is on. Everyone can hear you.'
    : !canTalk
      ? 'The host has turned off talking.'
      : muted && !presence.allow.talk
        ? 'The host is letting you talk. Click Audio to unmute yourself.'
        : muted && mutedByHost
          ? 'The host muted you. Click Audio to unmute yourself.'
          : null;

  return (
    <div className={isRoom ? 'zm zm--room' : 'zm zm--room zm--watch'}>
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

      {/* Other viewers who are talking: the coach's tile isn't who they hear */}
      {!isRoom && <TalkingBar people={others.filter((p) => p.mayTalk)} />}

      <main className="zm__body">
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

        {listOpen && <PeoplePanel people={people} onClose={() => setPanel(null)} />}
        {qaOpen && <ViewerQuestions qaKey={key} me={chatMe} hostName={meeting.hostName} onClose={() => setPanel(null)} />}
        {chatOpen && <MeetingChat chatKey={key} me={chatMe} hostName={meeting.hostName} onClose={() => setPanel(null)} />}
        {!isRoom && <ReactionsLayer meetingKey={key} />}
        {!isRoom && <OfferCard meetingKey={key} />}
      </main>

      <footer className="zm__tools">
        <div className="zm__tools-group">
          {(isRoom || canTalk) && (
            <CallAudioVideo
              devices={devices}
              onOpen={refreshDevices}
              muted={muted}
              onAudio={toggleAudio}
              videoOn={videoOn}
              onVideo={isRoom ? toggleVideo : undefined}
              micId={micId || openMic}
              onMic={setMicId}
              speakerId={speakerId}
              onSpeaker={setSpeakerId}
              cameraId={cameraId || openCamera}
              onCamera={setCameraId}
            />
          )}
        </div>
        <div className="zm__tools-group">
          {isRoom && (
            <ToolButton
              icon={Users}
              label="Participants"
              count={2 + others.length}
              pressed={listOpen}
              onClick={() => togglePanel('people')}
            />
          )}
          <ToolButton icon={MessageSquare} label="Chat" badge={unread} pressed={chatOpen} onClick={() => togglePanel('chat')} />
          {!isRoom && (
            <ToolButton
              icon={MessageCircleQuestionMark}
              label="Q&A"
              badge={newAnswers}
              badgeWord={newAnswers === 1 ? 'new answer' : 'new answers'}
              pressed={qaOpen}
              onClick={() => togglePanel('qa')}
            />
          )}
          {!isRoom && <ReactButton meetingKey={key} from={join.guestId} />}
          {!isRoom && !canTalk && (
            <ToolButton
              icon={Hand}
              label={mine?.handAt ? 'Lower hand' : 'Raise hand'}
              pressed={Boolean(mine?.handAt)}
              onClick={() => {
                setTried(null);
                raiseHand(key, join.guestId, !mine?.handAt);
              }}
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

// Waiting for the host, as Zoom's own screen has it: its words, the topic
// and when. note: a webinar's, in place of the audio test
function Waiting({ title, name, when, note = null, onLeave }) {
  const [tested, setTested] = useState(false);
  return (
    <div className="zm jz">
      <ZoomTop onLeave={onLeave} />
      <div className="jz__wait">
        <h1 className="jz__wait-title" role="status">
          {title}
        </h1>
        <p className="jz__wait-topic">{name}</p>
        {when && <p className="jz__wait-when">{when}</p>}
        {note ? (
          <p className="jz__wait-note">{note}</p>
        ) : (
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
