import { useEffect, useState } from 'react';
import { loadBlob } from '../data/fileBlobs';

// An uploaded file's address in this browser (fileBlobs.js), to show or play
// it, or null: still loading, or the prototype has no real file behind it
// (the demo files in Cloud Storage).
// fileId: its Cloud Storage id ('file:f-…'), or null for none
export default function useStoredFile(fileId) {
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
      setUrl(null);
    };
  }, [fileId]);
  return url;
}
