import { useEffect, useRef, useState } from 'react';
import { Play } from 'lucide-react';
import { loadBlob } from '../../data/fileBlobs';

// ------------------------------------------------------------
// The picture or video in the landing page's hero (SimpleDesign.jsx), 16:9.
// media: from pageMediaOf (data/heroMedia.js)
//   A picture just shows. A video shows its thumbnail (an uploaded one
//   without a thumbnail, its first moment) with a ▶, and plays right there.
// Prototype: an uploaded video plays only in the browser it was uploaded
// in (fileBlobs.js). The demo files in Cloud Storage have no real file
// behind them, so a picture shows its name and a video says it can't play.
// children: anything laid over it (edit mode's button)
// ------------------------------------------------------------
export default function HeroMedia({ media, children }) {
  return (
    <div className="hero-media">
      {media.kind === 'image' ? <Picture media={media} /> : <Video key={media.embedUrl ?? media.fileId} media={media} />}
      {children}
    </div>
  );
}

function Picture({ media }) {
  return media.src ? <img src={media.src} alt="" /> : <span className="hero-media-note">{media.name}</span>;
}

function Video({ media }) {
  const [playing, setPlaying] = useState(false);
  const [broken, setBroken] = useState(false);
  const file = useVideoFile(media.fileId);
  const player = useRef(null);

  const play = () => {
    setPlaying(true);
    player.current?.play().catch(() => {});
  };

  if (playing && media.embedUrl) {
    return (
      <iframe
        src={`${media.embedUrl}${media.embedUrl.includes('?') ? '&' : '?'}autoplay=1`}
        title="Webinar video"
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
          className={playing ? 'hero-media-playing' : undefined}
          // #t: without a thumbnail, the first moment shows instead of a blank box
          src={media.poster ? file : `${file}#t=0.1`}
          poster={media.poster ?? undefined}
          controls={playing}
          playsInline
          preload="metadata"
          onError={() => setBroken(true)}
        />
      ) : (
        media.poster && <img src={media.poster} alt="" />
      )}
      {!playing && (
        <button type="button" className="hero-media-play" aria-label="Play the video" onClick={play}>
          <span>
            <Play size={28} fill="currentColor" aria-hidden="true" />
          </span>
        </button>
      )}
    </>
  );
}

// An uploaded video's address in this browser, or null
function useVideoFile(fileId) {
  const [url, setUrl] = useState(null);
  useEffect(() => {
    if (!fileId) return undefined;
    let gone = false;
    let made = null;
    loadBlob(String(fileId).replace(/^file:/, '')).then((blob) => {
      if (gone || !blob) return;
      made = URL.createObjectURL(blob);
      setUrl(made);
    });
    return () => {
      gone = true;
      if (made) URL.revokeObjectURL(made);
    };
  }, [fileId]);
  return url;
}
