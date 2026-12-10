import { useEffect, useRef, useState } from 'react';
import { ImagePlus, X } from 'lucide-react';
import ContractPicker from '../components/ContractPicker';
import { ROOM_NAME_MAX, createRoom, newRoomId, updateRoom } from '../data/chatRooms';
import { readPhoto } from '../utils/readPhoto';
import { say } from './communityToast';
import './ChatRoomForm.css';

// ------------------------------------------------------------
// New room, and Edit room for one that's made (Messages). A pop-up: its
// picture, its name, and the contracts whose people are in it. One room
// can cover as many contracts as you like.
//
//   New room                                       ✕
//
//   ┌┄┄┄┄┄┄┐
//   ┆  🖼+  ┆  Upload photo        the picture: optional
//   └┄┄┄┄┄┄┘
//   Name
//   [ General Discussion                          ]
//   Contracts
//   [AI Engineering Accelerator ✕]
//   [ Link more contracts                       ⌄ ]
//
//                              [ Cancel ] [ Create ]
//
// The picture: an empty dashed square with an add-picture icon, and
// "Upload photo" beside it; either picks one. With one, the square shows
// it, and beside it Change and Remove.
// Create (Save when editing) stays greyed until there's a name and at
// least one contract. Escape, Cancel and ✕ close it without saving; a
// click outside doesn't, so a half-made room isn't lost by a stray click.
//
// room: the room to change, or null for a new one
// onDone(room id) after it's saved; onCancel()
// ------------------------------------------------------------
export default function ChatRoomForm({ room = null, onDone, onCancel }) {
  const ref = useRef(null);
  const file = useRef(null);
  const [id] = useState(() => room?.id ?? newRoomId());
  const [name, setName] = useState(room?.name ?? '');
  const [photo, setPhoto] = useState(room?.photo ?? null);
  const [contractIds, setContractIds] = useState(room?.contractIds ?? []);
  const [photoProblem, setPhotoProblem] = useState('');
  const [failed, setFailed] = useState(false);
  const ready = name.trim().length > 0 && contractIds.length > 0;

  useEffect(() => {
    const dialog = ref.current;
    if (dialog && !dialog.open) dialog.showModal();
    return () => dialog?.open && dialog.close();
  }, []);

  const pick = async (e) => {
    const chosen = e.target.files?.[0];
    e.target.value = '';
    if (!chosen) return;
    try {
      setPhoto(await readPhoto(chosen));
      setPhotoProblem('');
    } catch (err) {
      setPhotoProblem(err.message);
    }
  };

  const save = () => {
    if (!ready) return;
    const fields = { name, photo, contractIds };
    const ok = room ? updateRoom(id, fields) : createRoom({ id, ...fields }) !== null;
    if (ok) {
      say(room ? 'Changes saved' : `${name.trim()} created`);
      onDone(id);
    } else setFailed(true);
  };

  return (
    <dialog
      ref={ref}
      className="crf"
      aria-labelledby="crf-title"
      onCancel={(e) => {
        e.preventDefault();
        // Escape with the contracts list open closes just the list
        if (ref.current?.querySelector('.cpk__panel')) return;
        onCancel();
      }}
    >
      <form
        className="crf__form"
        onSubmit={(e) => {
          e.preventDefault();
          save();
        }}
      >
        <header className="crf__head">
          <h2 className="crf__title" id="crf-title">
            {room ? 'Edit room' : 'New room'}
          </h2>
          <button type="button" className="crf__close" onClick={onCancel} aria-label="Close">
            <X size={18} aria-hidden="true" />
          </button>
        </header>

        <div className="crf__body">
          <div className="crf__photo">
            <button
              type="button"
              className={`crf__photo-pick ${photo ? 'crf__photo-pick--on' : ''}`}
              onClick={() => file.current?.click()}
              aria-label={photo ? 'Change photo' : 'Upload photo'}
            >
              {photo ? <img src={photo} alt="" /> : <ImagePlus size={24} strokeWidth={1.8} aria-hidden="true" />}
            </button>
            <span className="crf__photo-acts">
              <button type="button" className="crf__photo-act" onClick={() => file.current?.click()}>
                {photo ? 'Change' : 'Upload photo'}
              </button>
              {photo && (
                <button type="button" className="crf__photo-act crf__photo-act--quiet" onClick={() => setPhoto(null)}>
                  Remove
                </button>
              )}
            </span>
            <input ref={file} type="file" accept="image/*" hidden onChange={pick} />
          </div>
          {photoProblem && (
            <p className="crf__problem" role="alert">
              {photoProblem}
            </p>
          )}

          <label className="crf__label" htmlFor="crf-name">
            Name
          </label>
          <input
            id="crf-name"
            className="crf__input"
            value={name}
            maxLength={ROOM_NAME_MAX}
            autoComplete="off"
            autoFocus
            onChange={(e) => setName(e.target.value)}
          />

          <p className="crf__label" id="crf-contracts">
            Contracts
          </p>
          <div aria-labelledby="crf-contracts" role="group">
            <ContractPicker value={contractIds} onChange={setContractIds} />
          </div>

          {failed && (
            <p className="crf__problem" role="alert">
              Couldn’t save. Please try again.
            </p>
          )}
        </div>

        <footer className="crf__foot">
          <button type="button" className="crf__btn crf__btn--quiet" onClick={onCancel}>
            Cancel
          </button>
          <button type="submit" className="crf__btn crf__btn--primary" aria-disabled={!ready || undefined}>
            {room ? 'Save' : 'Create'}
          </button>
        </footer>
      </form>
    </dialog>
  );
}
