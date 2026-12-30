import { allClassesOf, classDay, classTime, loadBatches } from './batches';
import { recordingOf } from './recordings';

// ------------------------------------------------------------
// Recordings of group classes. The coach records a class from its Zoom
// meeting, as they do a 1:1 call. A batch has one meeting for all its
// classes, so each class's recording is kept under its own id here
// (recordings.js). Only the coach sees it, in Cloud Storage
// (cloudStorage.js), where it counts in their storage.
// ------------------------------------------------------------

// sessionId: the class's; missing when the room was opened with none scheduled
export const classRecId = (batchId, sessionId) => `class:${batchId}:${sessionId ?? 'open'}`;

// Every class recording that's ready to watch:
//   [{ batchId, recId, rec (recordingOf), name, when }]
export function readyClassRecordings(now = Date.now()) {
  return loadBatches().flatMap((batch) =>
    [...allClassesOf(batch), null]
      .map((c) => {
        const recId = classRecId(batch.id, c?.id);
        return {
          batchId: batch.id,
          recId,
          rec: recordingOf(recId, now),
          name: batch.title,
          when: c ? `${classDay(c.date, null)}, ${classTime(c, batch)}` : null,
        };
      })
      .filter(({ rec }) => rec.status === 'ready'),
  );
}
