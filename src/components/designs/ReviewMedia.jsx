import { useEffect, useRef } from 'react';
import { X } from 'lucide-react';
import { Picture, Video } from './HeroMedia';

// ------------------------------------------------------------
// The reviews that aren't text, as cards in the landing page's one list of
// reviews (Reviews in SimpleDesign.jsx). review: { media }, from
// buildPageJson. No names: the video or picture is the whole card.
//   VideoReview    played in place. In a taller row it sits in the middle,
//                  on black
//   PictureReview  a screenshot (WhatsApp, Google…), whole, never cropped,
//                  with the card itself showing around it.
//                  onZoom(): show it larger (ReviewZoom)
// ------------------------------------------------------------
export function VideoReview({ review }) {
  return (
    <figure className="rv-card">
      <div className="rv-frame">
        <Video key={review.media.embedUrl ?? review.media.fileId} media={review.media} title="Video review" />
      </div>
    </figure>
  );
}

export function PictureReview({ review, onZoom }) {
  return (
    <figure className="rv-card">
      <button type="button" className="rv-shot" aria-label="See picture review larger" onClick={onZoom}>
        <Picture media={review.media} alt="Picture review" />
      </button>
    </figure>
  );
}

// One picture over the page. Closes on ✕, Escape or a click anywhere.
export function ReviewZoom({ review, onClose }) {
  const ref = useRef(null);
  useEffect(() => {
    ref.current?.showModal();
  }, []);
  return (
    <dialog ref={ref} className="rv-zoom" aria-label="Picture review" onClose={onClose} onClick={() => ref.current?.close()}>
      <Picture media={review.media} alt="Picture review" />
      <button type="button" className="rv-zoom-close" aria-label="Close">
        <X size={22} aria-hidden="true" />
      </button>
    </dialog>
  );
}
