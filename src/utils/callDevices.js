import { useCallback, useEffect, useEffectEvent, useState } from 'react';

// ------------------------------------------------------------
// The browser's own microphones, speakers and cameras, and its screen
// sharing, for a 1:1 call: its join screen (CoachJoinScreen) and the call
// itself (ZoomMeetingPage, CallDeviceMenu, ShareScreen). Works before Zoom is connected;
// nothing is sent anywhere.
// ------------------------------------------------------------

// Why a camera or microphone didn't open: 'blocked' | 'missing' | 'busy'
export function problemOf(error) {
  if (error?.name === 'NotAllowedError' || error?.name === 'SecurityError') return 'blocked';
  if (error?.name === 'NotFoundError' || error?.name === 'OverconstrainedError') return 'missing';
  return 'busy';
}

// Opens a 'camera' or 'microphone'; deviceId '' is the browser's default
export async function openDevice(kind, deviceId) {
  // Browsers only offer these on https or localhost
  if (!navigator.mediaDevices?.getUserMedia) throw new DOMException('Unavailable', 'NotAllowedError');
  const pick = deviceId ? { deviceId: { exact: deviceId } } : true;
  return navigator.mediaDevices.getUserMedia(kind === 'camera' ? { video: pick } : { audio: pick });
}

export const stopAll = (stream) => stream.getTracks().forEach((t) => t.stop());

// One kind of device, named for a list: [{ id, label }]. Chrome's
// 'default' entry reads 'Same as system (…)', as in Zoom. Names are
// missing until the browser has allowed that kind.
const NOUN = { audioinput: 'microphone', audiooutput: 'speaker', videoinput: 'camera' };

function listOf(all, kind) {
  const found = all.filter((d) => d.kind === kind && d.deviceId !== 'communications');
  return found.map((d, i) => {
    if (!d.label) return { id: d.deviceId, label: found.length === 1 ? `Default ${NOUN[kind]}` : `${NOUN[kind]} ${i + 1}` };
    if (d.deviceId === 'default') return { id: d.deviceId, label: `Same as system (${d.label.replace(/^Default - /, '')})` };
    return { id: d.deviceId, label: d.label };
  });
}

// { mics, speakers, cameras, loaded }, kept current as things are plugged
// in and out. refresh() reads them again, once names are allowed.
export function useDevices() {
  const [devices, setDevices] = useState({ mics: [], speakers: [], cameras: [], loaded: false });
  const refresh = useCallback(async () => {
    const all = (await navigator.mediaDevices?.enumerateDevices?.().catch(() => [])) ?? [];
    setDevices({
      mics: listOf(all, 'audioinput'),
      speakers: listOf(all, 'audiooutput'),
      cameras: listOf(all, 'videoinput'),
      loaded: true,
    });
  }, []);
  useEffect(() => {
    refresh(); // eslint-disable-line react-hooks/set-state-in-effect
    navigator.mediaDevices?.addEventListener?.('devicechange', refresh);
    return () => navigator.mediaDevices?.removeEventListener?.('devicechange', refresh);
  }, [refresh]);
  return [devices, refresh];
}

// While on, checks the microphone opens, then lets it go; again whenever
// another is picked. onOpen(its id), or onProblem(why it didn't)
export function useMicCheck({ on, micId, onOpen, onProblem }) {
  const opened = useEffectEvent(onOpen);
  const failed = useEffectEvent(onProblem);
  useEffect(() => {
    if (!on) return undefined;
    let gone = false;
    openDevice('microphone', micId).then(
      (s) => {
        const id = s.getAudioTracks()[0]?.getSettings().deviceId ?? '';
        stopAll(s);
        if (!gone) opened(id);
      },
      (error) => {
        if (!gone) failed(problemOf(error));
      },
    );
    return () => {
      gone = true;
    };
  }, [on, micId]);
}

// ---------- Sharing the screen ----------
// Phones' browsers can't, so there the call has no Share button
export const canShareScreen = () => Boolean(navigator.mediaDevices?.getDisplayMedia);

// { stream, surface, blocked, start, stop }
// stream:  what's shared, or null
// surface: 'monitor' (the entire screen) | 'window' | 'browser' (a tab)
// blocked: the computer doesn't let this browser record the screen
// start() opens the browser's own picker (it can't be ours). Closing it
// without choosing changes nothing. The browser's own Stop sharing ends
// it too, as does closing the window that's shared.
export function useScreenShare() {
  const [stream, setStream] = useState(null);
  const [blocked, setBlocked] = useState(false);

  useEffect(() => {
    if (!stream) return undefined;
    const [track] = stream.getVideoTracks();
    const ended = () => setStream(null);
    track.addEventListener('ended', ended);
    return () => {
      track.removeEventListener('ended', ended);
      stopAll(stream);
    };
  }, [stream]);

  const start = async () => {
    setBlocked(false);
    try {
      // audio: lets the browser offer to share a tab's sound too
      setStream(await navigator.mediaDevices.getDisplayMedia({ video: true, audio: true, selfBrowserSurface: 'exclude' }));
    } catch (error) {
      // Both are NotAllowedError; only the computer's own refusal says so
      if (/system/i.test(error?.message ?? '')) setBlocked(true);
    }
  };

  return {
    stream,
    surface: stream?.getVideoTracks()[0]?.getSettings().displaySurface ?? null,
    blocked,
    start,
    stop: () => {
      setStream(null);
      setBlocked(false);
    },
  };
}
