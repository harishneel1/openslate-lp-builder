import { useEffect, useRef, useState } from 'react';
import { ChevronDown } from 'lucide-react';
import { approveFirst, onFeedChange, setApproveFirst, setStudentsPost, studentsPost } from '../data/feed';
import { sayIf } from './communityToast';
import './ChatRoomInfo.css';

// ------------------------------------------------------------
// Who can post? The coach's, at the right of the Feed's greeting
// (CommunityPage.jsx): a pill saying "Who can post:" in grey, then the
// choice now in bold, opening the three (the same radios as Room info's
// "Who can send messages?").
//
//   Good afternoon, Harish             [Who can post: All students ▾]
//                                                ┌──────────────────────────────┐
//                                                │ Who can post?                │
//                                                │ (•) All students             │
//                                                │ ( ) All students, after I approve │
//                                                │ ( ) Only me                  │
//                                                └──────────────────────────────┘
//
// After I approve: students' new posts wait on Pending (PendingPosts.jsx).
// Picking one closes it and says so in the app's toast at the bottom
// ("✓ All students can post", communityToast.jsx). Closes on a click outside or Escape too.
// ------------------------------------------------------------

const WHO_POSTS = [
  { id: 'all', label: 'All students', saved: 'All students can post', students: true, approve: false },
  { id: 'approve', label: 'All students, after I approve', saved: 'Students’ posts now need your approval', students: true, approve: true },
  { id: 'me', label: 'Only me', saved: 'Only you can post now', students: false, approve: false },
];

const pickedNow = () => (!studentsPost() ? 'me' : approveFirst() ? 'approve' : 'all');

export default function WhoCanPost() {
  const [open, setOpen] = useState(false);
  const [picked, setPicked] = useState(pickedNow);
  const wrap = useRef(null);

  useEffect(() => onFeedChange(() => setPicked(pickedNow())), []);
  useEffect(() => {
    if (!open) return undefined;
    const outside = (e) => !wrap.current?.contains(e.target) && setOpen(false);
    const esc = (e) => e.key === 'Escape' && setOpen(false);
    document.addEventListener('pointerdown', outside);
    document.addEventListener('keydown', esc);
    return () => {
      document.removeEventListener('pointerdown', outside);
      document.removeEventListener('keydown', esc);
    };
  }, [open]);

  const pick = (o) => {
    setOpen(false);
    sayIf(setStudentsPost(o.students) && setApproveFirst(o.approve), o.saved);
  };
  const now = WHO_POSTS.find((o) => o.id === picked);

  return (
    <span className="cm-who" ref={wrap}>
      <button
        type="button"
        className="cm-who__chip"
        aria-haspopup="true"
        aria-expanded={open}
        onClick={() => setOpen((o) => !o)}
      >
        <span className="cm-who__ask">Who can post:</span>
        <span className={`cm-who__now ${picked === 'approve' ? 'cm-who__now--attn' : ''}`}>{now.label}</span>
        <ChevronDown size={15} aria-hidden="true" />
      </button>
      {open && (
        <div className="cm-who__pop">
          <fieldset className="cri__choice">
            <legend className="cri__ask">Who can post?</legend>
            {WHO_POSTS.map((o) => (
              <label key={o.id} className="cri__option">
                <input type="radio" name="cm-who-posts" checked={picked === o.id} onChange={() => pick(o)} />
                <span className="cri__radio" aria-hidden="true" />
                {o.label}
              </label>
            ))}
          </fieldset>
        </div>
      )}
    </span>
  );
}
