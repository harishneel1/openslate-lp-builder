import { useEffect, useRef, useState } from 'react';
import { changeHeroMedia, heroMediaOf } from '../data/heroMedia';
import './HeroMediaInput.css';

// Loaded when it's needed, not up front: see HeroMediaInput.jsx. ReviewsInput
// loads it while they choose a kind (preloadMediaInput), so it's there at once.
let CourseCover = null;
export const preloadMediaInput = () =>
  import('../screens/CourseCover').then((m) => {
    CourseCover = m.default;
  });

const WORDS = {
  video: { title: null, name: 'video', thumbHint: 'Shown before the video plays.', hint: 'MP4 or MOV' },
  picture: { title: null, name: 'picture', hint: 'A screenshot from WhatsApp, Google or Instagram' },
};

// ------------------------------------------------------------
// A video or picture review's file, in its form on "Add your reviews"
// (ReviewsInput.jsx): upload, pick from Cloud Storage or, for a video, paste a
// YouTube or Vimeo link. The same control as "Add a picture" (HeroMediaInput).
//   format  'video' | 'picture'
//   value   { image, video } as in data/heroMedia.js, or null
//   showThumb  a video's thumbnail box shows
//   onBusy(why): why they can't move on yet, or null
// ------------------------------------------------------------
export default function ReviewMediaInput({ format, value, showThumb = false, onChange, onBusy }) {
  // An upload finishes long after it started: it adds to the newest answer
  const latest = useRef(value ?? null);
  latest.current = value ?? null;
  useEffect(() => () => onBusy?.(null), []); // eslint-disable-line react-hooks/exhaustive-deps

  const [ready, setReady] = useState(CourseCover !== null);
  useEffect(() => {
    if (!ready) preloadMediaInput().then(() => setReady(true), () => {});
  }, [ready]);

  const { image, video } = heroMediaOf({ heroMedia: value });
  return (
    <div className={`hmi hmi--review hmi--${format} ${showThumb ? '' : 'hmi--nothumb'}`}>
      {ready && (
        <CourseCover
          course={{ title: video?.name ?? image?.name ?? 'Video', cover: image, coverVideo: video }}
          words={WORDS[format]}
          offers={format === 'video' ? 'videos' : 'images'}
          keepFiles
          onBusy={onBusy}
          onSave={(change) => {
            const next = changeHeroMedia(latest.current, change);
            if (next === undefined) return false;
            latest.current = next;
            onChange(next);
            return true;
          }}
        />
      )}
    </div>
  );
}
