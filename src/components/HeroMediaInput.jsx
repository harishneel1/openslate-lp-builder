import { Suspense, lazy, useEffect, useRef } from 'react';
import { changeHeroMedia, heroMediaOf } from '../data/heroMedia';
import './HeroMediaInput.css';

// Loaded when it's shown, not at the top: an import here would load the
// Courses screens' styles before others they must come after, and change
// how the course editor looks.
const CourseCover = lazy(() => import('../screens/CourseCover'));

// ------------------------------------------------------------
// "Add a picture" (webinar landing page, optional): the same control as a
// course's cover (CourseCover.jsx). Upload from computer, or pick from Cloud
// Storage. Saved as one answer (data/heroMedia.js).
//
// Pictures only for now. The page can already show videos (HeroMedia.jsx):
// take off imagesOnly, and change the wording, to offer them here too.
//
// onBusy(why): words for the locked Next while an upload is on its way or a
//   link isn't added yet, since moving on would lose it. null when it's fine.
// ------------------------------------------------------------
export default function HeroMediaInput({ value, onChange, onBusy }) {
  const media = value || null;
  // An upload finishes long after it started: it adds to the newest answer
  const latest = useRef(media);
  latest.current = media;
  useEffect(() => () => onBusy?.(null), []); // eslint-disable-line react-hooks/exhaustive-deps

  const { image, video } = heroMediaOf({ heroMedia: media });

  return (
    <div className="hmi">
      <Suspense fallback={null}>
        <CourseCover
          course={{ title: video?.name ?? image?.name ?? 'Video', cover: image, coverVideo: video }}
          words={{ title: null, name: 'picture', thumbHint: 'Shown before the video plays.' }}
          imagesOnly
          keepVideos
          onBusy={onBusy}
          onSave={(change) => {
            const next = changeHeroMedia(latest.current, change);
            if (next === undefined) return false;
            latest.current = next;
            onChange(next);
            return true;
          }}
        />
      </Suspense>
    </div>
  );
}
