import { readPhoto } from '../utils/readPhoto';

// ------------------------------------------------------------
// Prototype only: pictures of images the coach uploads (a course's cover),
// so they can be seen. The prototype keeps no files, only their names
// (cloudStorage.js), so a small copy of each uploaded image is kept in
// this browser, by its Cloud Storage id, for every tab to show.
// Images over KEEP_BYTES are shrunk first (the browser's room is small).
// One that still can't be kept shows as a placeholder, as do images picked
// from Cloud Storage that were uploaded before this (the demo files).
// The real product shows the file itself, from storage.
//
// keepPreview(fileId, file, { maxSide }) → Promise of true if it was kept
//   maxSide: smaller, when the file itself is kept too (fileBlobs.js)
// previewOf(fileId) → a data URL to show, or null
// ------------------------------------------------------------

const KEY = 'pagebuilder:image-previews';
const KEEP_BYTES = 300 * 1024; // kept as it is up to here
const MAX_SIDE = 1280; // longest side of a shrunk one: sharp in the landing page's hero
const MAX_MB = 50; // bigger than this isn't opened at all

function readAll() {
  try {
    const all = JSON.parse(localStorage.getItem(KEY) ?? '{}');
    return all && typeof all === 'object' && !Array.isArray(all) ? all : {};
  } catch {
    return {};
  }
}

export function previewOf(fileId) {
  const url = readAll()[fileId];
  return typeof url === 'string' && url.startsWith('data:image/') ? url : null;
}

export async function keepPreview(fileId, file, { maxSide = MAX_SIDE } = {}) {
  if (!file || !String(file.type).startsWith('image/')) return false;
  try {
    const url = file.size > KEEP_BYTES || maxSide < MAX_SIDE ? await readPhoto(file, { maxSide, maxMb: MAX_MB }) : await asDataUrl(file);
    localStorage.setItem(KEY, JSON.stringify({ ...readAll(), [fileId]: url }));
    return true;
  } catch {
    return false; // no room, or not a picture we can read: it shows as a placeholder
  }
}

function asDataUrl(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result);
    reader.onerror = () => reject(reader.error);
    reader.readAsDataURL(file);
  });
}
