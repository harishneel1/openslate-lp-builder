import { useEffect, useRef } from 'react';
import { X } from 'lucide-react';
import QuestionFlow from '../screens/QuestionFlow';
import './EditPanel.css';

// ------------------------------------------------------------
// The panel beside the landing page in edit mode (PreviewPage.jsx): the
// setup screen (or two, for the price) behind the section they clicked,
// with the answers they gave. Not a pop-up over the page: the page stays
// in view next to it and follows as they type.
//
//   questions     the screens (editGroup in utils/editScreens.js)
//   answers       as they are now, unsaved changes included
//   onAnswer      (id, value)
//   onSave()      the last screen's Save. onCancel(): Cancel and ✕
//   onTyped()     they changed something in here (not just opened it)
//   error         why the last save didn't work, or null
// ------------------------------------------------------------
export default function EditPanel({ label, questions, answers, onAnswer, onSave, onCancel, onTyped, error = null }) {
  const ref = useRef(null);

  // Focus moves in with it, unless a box inside took it already
  useEffect(() => {
    if (!ref.current?.contains(document.activeElement)) ref.current?.focus({ preventScroll: true });
  }, []);

  return (
    <aside
      ref={ref}
      className="epanel"
      tabIndex={-1}
      role="dialog"
      aria-label={label}
      onInput={onTyped}
      onClick={(e) => e.target.closest('button, label, input') && !e.target.closest('.epanel__close, .flow__nav') && onTyped()}
    >
      <button type="button" className="epanel__close" aria-label="Close without saving" onClick={onCancel}>
        <X size={18} aria-hidden="true" />
      </button>
      <QuestionFlow
        questions={questions}
        answers={answers}
        onAnswer={onAnswer}
        hideProgress
        exitLabel="Cancel"
        finishLabel="Save"
        onExit={onCancel}
        onComplete={onSave}
      />
      {error && (
        <p className="epanel__error" role="alert">
          {error}
        </p>
      )}
    </aside>
  );
}
