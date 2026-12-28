import { fileById } from './cloudStorage';
import { cleanCoverVideo } from './courseExtras';
import { readVideoLink } from './courses';
import { previewOf } from './imagePreviews';

// ------------------------------------------------------------
// The picture or video at the top of a webinar's landing page (optional).
// Saved as one answer, heroMedia, the same way as a course's cover
// (courseExtras.js):
//   null    none: the page keeps its centred hero
//   { image: null | { fileId ('file:f-…'), name, ext, bytes },
//     video: null | { kind: 'embed', url, provider }
//                 | { kind: 'video', fileId, name, ext, bytes } }
// With a video, the image is its thumbnail, shown before it plays.
// image.src: a picture's own address (the sample webinar's).
//
// heroMediaOf(answers) → { image, video }, each null when there's none
// changeHeroMedia(now, { cover, coverVideo }) → the answer after a change
//   from CourseCover, or undefined when it isn't a video we can use
// pageMediaOf(answers) → what the page shows, or null:
//   { kind: 'image', src, fileId, name }
//   { kind: 'video', embedUrl or fileId, poster, posterId, name }
//   src and poster are the small copies; the files (fileId, posterId) take
//   over once they've loaded (HeroMedia.jsx)
//   A file since deleted from Cloud Storage counts as none, so visitors
//   never see an empty box.
// ------------------------------------------------------------

// Reviews keep a video or picture the same way (videoMedia, pictureMedia on
// the review, buildPageJson.js).
export function heroMediaOf(answers) {
  const media = answers?.heroMedia;
  return { image: media?.image ?? null, video: cleanCoverVideo(media?.video ?? null) ?? null };
}

export function changeHeroMedia(now, change) {
  const next = { ...heroMediaOf({ heroMedia: now }) };
  if ('cover' in change) next.image = change.cover;
  if ('coverVideo' in change) {
    const video = cleanCoverVideo(change.coverVideo);
    if (video === undefined) return undefined;
    next.video = video;
  }
  return next.image || next.video ? next : null;
}

export function pageMediaOf(answers) {
  const { image, video } = heroMediaOf(answers);
  const picture = image ? image.src ?? previewOf(image.fileId) : null;

  const pictureId = image?.fileId && fileById(image.fileId) ? image.fileId : null;

  if (video?.kind === 'embed') {
    const link = readVideoLink(video.url);
    if (!link) return null;
    const own = link.provider === 'youtube' ? `https://i.ytimg.com/vi/${link.id}/hqdefault.jpg` : null;
    return { kind: 'video', embedUrl: link.embedUrl, poster: picture ?? own, posterId: pictureId, name: 'Video' };
  }
  if (video) {
    return fileById(video.fileId) ? { kind: 'video', fileId: video.fileId, poster: picture, posterId: pictureId, name: video.name } : null;
  }
  if (!image || (!image.src && !pictureId)) return null;
  return { kind: 'image', src: picture, fileId: pictureId, name: image.name };
}
