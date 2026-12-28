import { useRef, useState } from 'react';
import { Play } from 'lucide-react';
import useStoredFile from '../../utils/useStoredFile';

// ------------------------------------------------------------
// Pictures and videos on the landing page (SimpleDesign.jsx): the one in the
// hero (HeroMedia), and the ones in the reviews (ReviewMedia.jsx).
// media: from pageMediaOf (data/heroMedia.js)
//   A picture just shows. A video shows its thumbnail (an uploaded one
//   without a thumbnail, its first moment) with a ▶, and plays right there.
// Prototype: an uploaded file shows only in the browser it was uploaded in
// (fileBlobs.js). The demo files in Cloud Storage have no real file behind
// them, so a picture shows its name and a video says it can't play.
// ------------------------------------------------------------

// children: anything laid over it (edit mode's button)
export default function HeroMedia({ media, children }) {
  return (
    <div className="hero-media">
      {media.kind === 'image' ? <Picture media={media} /> : <Video key={media.embedUrl ?? media.fileId} media={media} />}
      {children}
    </div>
  );
}

// The file itself once it's loaded; until then the small copy, if there's one
export function Picture({ media, alt = '' }) {
  const file = useStoredFile(media.fileId);
  const src = file ?? media.src;
  return src ? <img src={src} alt={alt} /> : <span className="hero-media-note">{media.name}</span>;
}

export function Video({ media, title = 'Webinar video' }) {
  const [playing, setPlaying] = useState(false);
  const [broken, setBroken] = useState(false);
  const [upright, setUpright] = useState(false); // filmed upright: shown whole, not cropped to 16:9
  const file = useStoredFile(media.fileId);
  const ownPoster = useStoredFile(media.posterId);
  const poster = ownPoster ?? media.poster;
  const player = useRef(null);

  const play = () => {
    setPlaying(true);
    player.current?.play().catch(() => {});
  };

  if (playing && media.embedUrl) {
    return (
      <iframe
        src={`${media.embedUrl}${media.embedUrl.includes('?') ? '&' : '?'}autoplay=1`}
        title={title}
        allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; fullscreen"
        allowFullScreen
        referrerPolicy="strict-origin-when-cross-origin"
      />
    );
  }
  if (playing && (broken || !file)) {
    return (
      <span className="hero-media-note">
        {broken ? 'This browser can’t play this video.' : 'This video can’t play in the prototype.'}
      </span>
    );
  }
  return (
    <>
      {file && !broken ? (
        <video
          ref={player}
          className={playing || upright ? 'hero-media-playing' : undefined}
          // #t: without a thumbnail, the first moment shows instead of a blank box
          src={poster ? file : `${file}#t=0.1`}
          poster={poster ?? undefined}
          controls={playing}
          playsInline
          preload="metadata"
          onLoadedMetadata={(e) => setUpright(!poster && e.currentTarget.videoHeight > e.currentTarget.videoWidth)}
          onError={() => setBroken(true)}
        />
      ) : (
        poster && <img src={poster} alt="" />
      )}
      {!playing && (
        <button type="button" className="hero-media-play" aria-label={`Play: ${title}`} onClick={play}>
          <span>
            <Play size={28} fill="currentColor" aria-hidden="true" />
          </span>
        </button>
      )}
    </>
  );
}
