import { useEffect, useId, useRef, useState } from 'react';
import { AlertTriangle, Check, ChevronDown, Cloud, FileText, Link2, PlayCircle, Plus, Trash2, Upload } from 'lucide-react';
import { addFile, assetsOf, fileById, formatBytes, formatOf, onStorageChange, uniqueName, usageOf } from '../data/cloudStorage';
import { keepPreview, previewOf } from '../data/imagePreviews';
import { loadBlob, saveBlob } from '../data/fileBlobs';
import { readLink, readVideoLink, LINK_MAX } from '../data/courses';
import { coverVideoOf } from '../data/courseExtras';
import { servicePrice } from '../data/mockServices';
import CoverArt from '../components/CoverArt';
import CloudPicker from './CloudPicker';
import './CourseExtras.css';

// ------------------------------------------------------------
// Two parts of a course's page (CoursePage.jsx):
//   CourseCover (the default): the cover, on the Landing page step. An
//     image or a video.
//   CourseAccess: a list of linked contracts, with Link contracts and
//     Remove (kept from before; not shown on any step now).
//
// Kept short on purpose: a heading, one line, the picture, one button.
//
//   Cover (optional)
//   An image or a video for your landing page.
//   ┌──────────────┐   [+ Add cover ▾]             (nothing yet)
//   │    cover     │     ⇪ Upload from computer
//   │      ▶       │     ☁ Pick from Cloud Storage
//   └──────────────┘     ▶ Paste a YouTube or Vimeo link
//                        16:9 works best
//
//   ┌──────────────┐   course-intro.mp4 · Video      (set)
//   │    cover     │   [Change ▾]   (the same menu, then 🗑 Remove)
//   └──────────────┘
//   Thumbnail (optional)                            (with a video only)
//   Shown on course cards and before the video plays.
//   [+ Add thumbnail ▾]   /   thumb.jpg  [Change ▾]
//
// Upload from computer: an image (JPG, PNG, WEBP) or a video (MP4, MOV).
//   It goes into Cloud Storage first, with its progress here (it shows
//   there, and counts towards the 20 GB). The file rules only show when
//   a file doesn't fit them, as the reason it wasn't added.
// Pick from Cloud Storage: their images and videos (CloudPicker, 'cover').
// Paste a YouTube or Vimeo link: a box for the link, checked as it's
//   pasted, as for a lesson's embedded video.
// Remove takes the cover off the course (the video and its thumbnail);
//   files stay in Cloud Storage.
// No "No cover yet" sentence: the orange picture already says it.
//
// How it's saved (courseExtras.js): an image cover is course.cover. A
// video cover is course.coverVideo, and course.cover is then its
// thumbnail. So picking a video keeps an image that was the cover as the
// video's thumbnail; picking an image in place of a video takes the video
// off.
// Which picture shows (CoverArt.jsx): the thumbnail, else YouTube's own,
// else our orange with the title. (Vimeo's own needs the server: the real
// product fetches it; the prototype shows the orange.)
//
// CourseCover: course, onSave(change) → true if it saved (CoursePage.jsx's
//   save: says "Saved")
//   Also the webinar landing page's picture (HeroMediaInput.jsx) and its
//   video and picture reviews (ReviewMediaInput.jsx):
//   words: { title (null: no heading), name, thumbHint, hint } in place of the cover's
//   offers: 'both' | 'images' | 'videos', what they can add
//   keepFiles: the prototype keeps an uploaded file itself, so the page can show it
//   onBusy(why): why they can't move on yet (uploading, a link not added), or null
// CourseAccess: contracts (to list), counts (sign-ups per contract),
//   onLink(): open Link contracts; onUnlink(contractId);
//   title, sub, empty: its heading, the line under it, and what it says
//   with none
// ------------------------------------------------------------

const COVER_ACCEPT = '.jpg,.jpeg,.png,.webp,.mp4,.mov';
const IMAGE_ACCEPT = '.jpg,.jpeg,.png,.webp';
const VIDEO_ACCEPT = '.mp4,.mov';
const OFFERS = {
  both: { accept: COVER_ACCEPT, kinds: ['image', 'video'], only: 'cover' },
  images: { accept: IMAGE_ACCEPT, kinds: ['image'], only: 'image' },
  videos: { accept: VIDEO_ACCEPT, kinds: ['video'], only: 'video' },
};
// The copy kept for lists and boxes when the file itself is kept too
const SMALL_SIDE = 640;

// What the prototype keeps of a file, by its Cloud Storage id
const blobId = (assetId) => assetId.replace(/^file:/, '');
const keepSmall = (assetId, file) => keepPreview(assetId, file, { maxSide: SMALL_SIDE });
const PROVIDER = { youtube: 'YouTube', vimeo: 'Vimeo' };

// Made-up upload speed, as on Cloud Storage
const UPLOAD_BYTES_PER_SEC = 60 * 1024 * 1024;
const UPLOAD_MIN_MS = 1200;
const UPLOAD_MAX_MS = 8000;
const TICK_MS = 120;

const plural = (n, word) => `${n.toLocaleString('en-IN')} ${word}${n === 1 ? '' : 's'}`;

export function CourseAccess({
  contracts,
  counts,
  onLink,
  onUnlink,
  title = 'Who gets this course',
  sub = 'People who sign up on any of these contracts get the course, including everyone who already has.',
  empty = 'No contracts linked yet, so no one can get this course.',
}) {
  return (
    <div className="cst">
      <section className="cst__part" aria-labelledby="cst-access">
        <div className="cst__head">
          <div>
            <h3 className="cst__title" id="cst-access">
              {title}
            </h3>
            <p className="cst__sub">{sub}</p>
          </div>
          <button type="button" className="crs-btn crs-btn--quiet crs-btn--small" onClick={onLink}>
            <Link2 size={16} aria-hidden="true" />
            Link contracts
          </button>
        </div>

        {contracts.length === 0 ? (
          <p className="cpg__nothing">{empty}</p>
        ) : (
          <ul className="cpg__contracts">
            {contracts.map((c) => {
              const n = counts[c.id] ?? 0;
              return (
                <li key={c.id} className="cpg__contract">
                  <span className="cpg__contract-icon" aria-hidden="true">
                    <FileText size={18} />
                  </span>
                  <span className="cpg__contract-text">
                    <span className="cpg__contract-title">{c.title}</span>
                    <span className="cpg__contract-meta">
                      {servicePrice(c)} · {n === 0 ? 'No sign-ups yet' : plural(n, 'sign-up')}
                    </span>
                  </span>
                  <button type="button" className="crs-btn crs-btn--quiet crs-btn--small" onClick={() => onUnlink(c.id)}>
                    Remove<span className="sr-only"> {c.title}</span>
                  </button>
                </li>
              );
            })}
          </ul>
        )}
      </section>
    </div>
  );
}

// An image or a video from the computer, into Cloud Storage, then then(asset, 'image' | 'video')
function useUpload(keepFiles = false) {
  const [upload, setUpload] = useState(null); // { name, bytes, sent, rate, file, kind, then }
  const [problem, setProblem] = useState(null);

  const start = (file, kinds, then) => {
    setProblem(null);
    if (!file) return;
    const format = formatOf(file.name);
    const isImage = format?.type === 'image' && format.ext !== 'GIF';
    const isVideo = format?.type === 'video';
    const kind = isImage ? 'image' : isVideo ? 'video' : null;
    if (!kind || !kinds.includes(kind)) {
      setProblem(
        kinds.length === 1 && kinds[0] === 'video'
          ? `“${file.name}” isn’t an MP4 or MOV video. You can pick one of those instead.`
          : kinds.includes('video')
          ? `“${file.name}” isn’t an image (JPG, PNG, WEBP) or a video (MP4, MOV). You can pick one of those instead.`
          : `“${file.name}” isn’t a JPG, PNG or WEBP image. You can pick one of those instead.`,
      );
      return;
    }
    const usage = usageOf(assetsOf());
    if (usage.level === 'full') {
      setProblem('Your Cloud Storage is full, so nothing more can be uploaded. You can free up space in Cloud Storage.');
      return;
    }
    if (file.size > usage.left) {
      setProblem(`“${file.name}” is ${formatBytes(file.size)}, and you have ${formatBytes(usage.left)} left in Cloud Storage.`);
      return;
    }
    const ms = Math.min(UPLOAD_MAX_MS, Math.max(UPLOAD_MIN_MS, (file.size / UPLOAD_BYTES_PER_SEC) * 1000));
    setUpload({ name: uniqueName(file.name), bytes: file.size, sent: 0, rate: Math.max(1, file.size) / ms, file, kind, then });
  };

  // Moves the upload on; once it's all there, it's stored and handed on
  const going = Boolean(upload);
  useEffect(() => {
    if (!going) return undefined;
    const id = setInterval(() => setUpload((u) => (u ? { ...u, sent: Math.min(u.bytes, u.sent + u.rate * TICK_MS) } : u)), TICK_MS);
    return () => clearInterval(id);
  }, [going]);

  useEffect(() => {
    if (!upload || upload.sent < upload.bytes) return;
    const { name, bytes, file, kind, then } = upload;
    setUpload(null);
    const asset = addFile({ name, bytes });
    if (!asset) {
      setProblem('We couldn’t upload that just now. Try again.');
      return;
    }
    // Kept first, then handed on, so it's there as soon as the page looks for it
    Promise.all([
      keepFiles && saveBlob(blobId(asset.id), file),
      kind === 'image' && (keepFiles ? keepSmall(asset.id, file) : keepPreview(asset.id, file)),
    ]).then(() => then(asset, kind));
  }, [upload]); // eslint-disable-line react-hooks/exhaustive-deps

  return { upload, problem, setProblem, start, cancel: () => setUpload(null) };
}

// What kind a Cloud Storage file is here: 'image', 'video', or null
const kindOfAsset = (a) => (a?.type === 'image' ? 'image' : a?.type === 'video' ? 'video' : null);
const asImage = (a) => ({ fileId: a.id, name: a.name, ext: a.ext, bytes: a.bytes });

// ---------- The cover ----------
const COVER_WORDS = {
  title: 'Cover',
  name: 'cover',
  thumbHint: 'Shown on course cards and before the video plays.',
};

export default function CourseCover({ course, onSave, words = COVER_WORDS, offers = 'both', keepFiles = false, onBusy }) {
  const image = course.cover ?? null;
  const video = coverVideoOf(course);
  const [linking, setLinking] = useState(false);
  const [picking, setPicking] = useState(null); // 'cover' | 'thumb'
  const [, setTick] = useState(0);
  const main = useUpload(keepFiles);
  const thumbUp = useUpload(keepFiles);
  const offer = OFFERS[offers];
  const coverInput = useRef(null);
  const thumbInput = useRef(null);
  useEffect(() => onStorageChange(() => setTick((n) => n + 1)), []);

  const has = Boolean(image || video);

  const busy =
    main.upload || thumbUp.upload
      ? 'Wait for the upload to finish to continue'
      : linking
        ? 'Press “Use this video” to add your link, or Cancel'
        : null;
  useEffect(() => onBusy?.(busy), [busy]); // eslint-disable-line react-hooks/exhaustive-deps

  // An image as the cover: takes a video off. A video as the cover: an
  // image that was the cover stays, as its thumbnail.
  const setAsCover = (asset, kind) => {
    setLinking(false);
    if (kind === 'image') onSave({ cover: asImage(asset), coverVideo: null });
    else onSave({ coverVideo: { kind: 'video', fileId: asset.id, name: asset.name, ext: asset.ext, bytes: asset.bytes } });
  };
  const setLink = (url) => {
    const ok = onSave({ coverVideo: { kind: 'embed', url } });
    if (ok) setLinking(false);
    return ok;
  };
  const setAsThumb = (asset) => onSave({ cover: asImage(asset) });

  const imageMissing = image && !image.src && !fileById(image.fileId);
  const videoMissing = video?.kind === 'video' && !fileById(video.fileId);
  const pct = (u) => Math.floor((u.sent / Math.max(1, u.bytes)) * 100);

  const coverItems = [
    { id: 'upload', icon: Upload, label: 'Upload from computer', onPick: () => coverInput.current?.click() },
    { id: 'cloud', icon: Cloud, label: 'Pick from Cloud Storage', onPick: () => setPicking('cover') },
    offer.kinds.includes('video') && { id: 'link', icon: PlayCircle, label: 'Paste a YouTube or Vimeo link', onPick: () => setLinking(true) },
    has && { id: 'remove', icon: Trash2, label: `Remove ${words.name}`, danger: true, onPick: () => onSave({ cover: null, coverVideo: null }) },
  ].filter(Boolean);

  const thumbItems = [
    { id: 'upload', icon: Upload, label: 'Upload from computer', onPick: () => thumbInput.current?.click() },
    { id: 'cloud', icon: Cloud, label: 'Pick from Cloud Storage', onPick: () => setPicking('thumb') },
    image && { id: 'remove', icon: Trash2, label: 'Remove thumbnail', danger: true, onPick: () => onSave({ cover: null }) },
  ].filter(Boolean);

  return (
    <section className="cst__part" aria-label={words.title ?? words.name}>
      {words.title && (
        <>
          <h3 className="cst__title">
            {words.title} <span className="crs-field__optional">(optional)</span>
          </h3>
          <p className="cst__sub">An image or a video for your landing page.</p>
        </>
      )}

      <div className="cst__cover">
        {/* Without a heading there's no course to picture, so nothing shows until it's added */}
        {(has || words.title) && (
          <div className="cst__cover-art">
            <CoverArt course={course} play />
          </div>
        )}

        <div className="cst__cover-side">
          {main.upload ? (
            <Uploading upload={main.upload} pct={pct(main.upload)} onCancel={main.cancel} />
          ) : linking ? (
            <LinkForm initial={video?.kind === 'embed' ? video.url : ''} onSave={setLink} onCancel={() => setLinking(false)} />
          ) : (
            <>
              {has && (
                <p className={`cst__file ${imageMissing || videoMissing ? 'cst__file--missing' : ''}`}>
                  {video?.kind === 'embed' && <strong>{PROVIDER[video.provider]} video</strong>}
                  {video?.kind === 'video' &&
                    (videoMissing ? (
                      <>
                        <AlertTriangle size={15} aria-hidden="true" /> <strong>{video.name}</strong> was deleted from your Cloud
                        Storage.
                      </>
                    ) : (
                      <>
                        <strong>{video.name}</strong> · Video
                      </>
                    ))}
                  {!video &&
                    (imageMissing ? (
                      <>
                        <AlertTriangle size={15} aria-hidden="true" /> <strong>{image.name}</strong> was deleted from your Cloud
                        Storage.
                      </>
                    ) : (
                      <>
                        <strong>{image.name}</strong> · Image
                      </>
                    ))}
                </p>
              )}
              <ChoiceMenu
                label={has ? 'Change' : `Add ${words.name}`}
                adding={!has}
                items={coverItems}
                hint={words.hint ?? '16:9 works best'}
                name={has ? words.name : ''}
              />
            </>
          )}
          {main.problem && (
            <p className="lp__problem" role="alert">
              <AlertTriangle size={16} aria-hidden="true" /> {main.problem}
            </p>
          )}
        </div>
      </div>

      {/* With a video: its thumbnail, for cards and before it plays */}
      {video && (
        <div className="cvx__thumb">
          <p className="cvx__thumb-title">
            Thumbnail <span className="crs-field__optional">(optional)</span>
          </p>
          <p className="cst__hint">{words.thumbHint}</p>
          {thumbUp.upload ? (
            <Uploading upload={thumbUp.upload} pct={pct(thumbUp.upload)} onCancel={thumbUp.cancel} />
          ) : (
            <div className="cvx__thumb-row">
              {image && (
                <p className="cst__file">
                  <strong>{image.name}</strong>
                </p>
              )}
              <ChoiceMenu
                label={image ? 'Change' : 'Add thumbnail'}
                adding={!image}
                items={thumbItems}
                hint="16:9 works best"
                name="thumbnail"
              />
            </div>
          )}
          {thumbUp.problem && (
            <p className="lp__problem" role="alert">
              <AlertTriangle size={16} aria-hidden="true" /> {thumbUp.problem}
            </p>
          )}
        </div>
      )}

      <input
        ref={coverInput}
        type="file"
        accept={offer.accept}
        hidden
        onChange={(e) => {
          main.start(e.target.files?.[0], offer.kinds, setAsCover);
          e.target.value = '';
        }}
      />
      <input
        ref={thumbInput}
        type="file"
        accept={IMAGE_ACCEPT}
        hidden
        onChange={(e) => {
          thumbUp.start(e.target.files?.[0], ['image'], setAsThumb);
          e.target.value = '';
        }}
      />

      {picking && (
        <CloudPicker
          only={picking === 'cover' ? offer.only : 'image'}
          name={words.name}
          onCancel={() => setPicking(null)}
          onPick={(asset) => {
            const slot = picking;
            setPicking(null);
            main.setProblem(null);
            thumbUp.setProblem(null);
            const use = () => (slot === 'thumb' ? setAsThumb(asset) : setAsCover(asset, kindOfAsset(asset)));
            // An image uploaded on Cloud Storage has no small copy yet
            if (keepFiles && kindOfAsset(asset) === 'image' && !previewOf(asset.id)) {
              loadBlob(blobId(asset.id))
                .then((file) => file && keepSmall(asset.id, file))
                .then(use);
            } else use();
          }}
        />
      )}
    </section>
  );
}

// One button, its choices in a small menu under it: "+ Add cover ▾" while
// there's nothing, "Change ▾" once there is. The hint sits at the menu's
// foot. Closes on a click outside or Escape; ↑ ↓ move between choices.
// label, adding (shows +), items: [{ id, icon, label, onPick, danger }],
// hint, name (for screen readers: "cover", "thumbnail")
function ChoiceMenu({ label, adding, items, hint, name }) {
  const [open, setOpen] = useState(false);
  const wrap = useRef(null);
  const button = useRef(null);

  useEffect(() => {
    if (!open) return undefined;
    const onDown = (e) => {
      if (!wrap.current?.contains(e.target)) setOpen(false);
    };
    const onKey = (e) => {
      if (e.key === 'Escape') {
        setOpen(false);
        button.current?.focus();
      }
    };
    document.addEventListener('mousedown', onDown);
    document.addEventListener('keydown', onKey);
    wrap.current?.querySelector('[role="menuitem"]')?.focus();
    return () => {
      document.removeEventListener('mousedown', onDown);
      document.removeEventListener('keydown', onKey);
    };
  }, [open]);

  const onMenuKey = (e) => {
    if (e.key !== 'ArrowDown' && e.key !== 'ArrowUp') return;
    e.preventDefault();
    const list = [...wrap.current.querySelectorAll('[role="menuitem"]')];
    const at = list.indexOf(document.activeElement);
    list[(at + (e.key === 'ArrowDown' ? 1 : -1) + list.length) % list.length]?.focus();
  };

  const removeAt = items.findIndex((x) => x.danger);

  return (
    <div className={`crs-menu cvx__menu ${open ? 'crs-menu--open' : ''}`} ref={wrap}>
      <button
        ref={button}
        type="button"
        className="crs-btn crs-btn--quiet crs-btn--small"
        aria-haspopup="menu"
        aria-expanded={open}
        onClick={() => setOpen((o) => !o)}
      >
        {adding && <Plus size={16} aria-hidden="true" />}
        {label}
        <span className="sr-only"> {name}</span>
        <ChevronDown size={15} aria-hidden="true" />
      </button>
      {open && (
        <div className="crs-menu__list" role="menu" aria-label={`${label} ${name}`} onKeyDown={onMenuKey}>
          {items.map(({ id, icon: Icon, label: itemLabel, onPick, danger }, i) => (
            <div key={id}>
              {i === removeAt && i > 0 && <div className="crs-menu__divider" role="separator" />}
              <button
                type="button"
                role="menuitem"
                className={`crs-menu__item ${danger ? 'crs-menu__item--danger' : ''}`}
                onClick={() => {
                  setOpen(false);
                  onPick();
                }}
              >
                <Icon size={16} aria-hidden="true" />
                {itemLabel}
              </button>
            </div>
          ))}
          {hint && <p className="cvx__menu-hint">{hint}</p>}
        </div>
      )}
    </div>
  );
}

// A file on its way to Cloud Storage: its name, how far along, Cancel
function Uploading({ upload, pct, onCancel }) {
  return (
    <div className="cst__uploading">
      <p className="cst__file">
        <strong>{upload.name}</strong> · Uploading · {pct}%
      </p>
      <span className="lp__bar" role="progressbar" aria-label={`Uploading ${upload.name}`} aria-valuemin={0} aria-valuemax={100} aria-valuenow={pct}>
        <span className="cst__bar-fill" style={{ width: `${pct}%` }} />
      </span>
      <button type="button" className="crs-btn crs-btn--quiet crs-btn--small" onClick={onCancel}>
        Cancel
      </button>
    </div>
  );
}

// Paste a YouTube or Vimeo link: one box, checked as it's pasted
function LinkForm({ initial, onSave, onCancel }) {
  const id = useId(); // several can be open at once, on the reviews step
  const [text, setText] = useState(initial);
  const [tried, setTried] = useState(false);
  const video = readVideoLink(text);
  const error =
    !video && (tried || (text.trim() && readLink(text)))
      ? readLink(text)
        ? 'This only works with YouTube or Vimeo links for now.'
        : 'That doesn’t look like a link. You can copy it from the address bar, or the Share button on the video.'
      : null;

  const submit = (e) => {
    e.preventDefault();
    setTried(true);
    if (video) onSave(video.url);
  };

  return (
    <form className="lp__form" onSubmit={submit} noValidate>
      <label className="crs-field__label" htmlFor={id}>
        Video link
      </label>
      <input
        id={id}
        className="crs-input"
        type="url"
        inputMode="url"
        value={text}
        maxLength={LINK_MAX}
        placeholder="https://youtube.com/watch?v=…"
        autoComplete="off"
        autoFocus // eslint-disable-line jsx-a11y/no-autofocus
        aria-describedby={`${id}-said`}
        aria-invalid={Boolean(error) || undefined}
        onChange={(e) => {
          setText(e.target.value);
          setTried(false);
        }}
      />
      <p id={`${id}-said`} className={video ? 'lp__ok' : 'lp__error'} aria-live="polite">
        {video ? (
          <>
            <Check size={15} strokeWidth={3} aria-hidden="true" /> {PROVIDER[video.provider]} video
          </>
        ) : (
          error
        )}
      </p>
      <div className="cst__actions">
        <button type="button" className="crs-btn crs-btn--quiet crs-btn--small" onClick={onCancel}>
          Cancel
        </button>
        <button type="submit" className="crs-btn crs-btn--primary crs-btn--small" disabled={!text.trim()}>
          Use this video
        </button>
      </div>
    </form>
  );
}