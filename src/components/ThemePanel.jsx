import { useEffect, useRef } from 'react';
import { X } from 'lucide-react';
import ThemePicker from './ThemePicker';
import './ThemePanel.css';

// ------------------------------------------------------------
// "Change theme" on the landing page's edit mode (PreviewPage.jsx): a small
// panel at the bottom right. The page behind it takes on each theme they
// click, and stays usable, so they can scroll through it before saving.
//
//   answers, themeId, bestId, onChange   see ThemePicker
//   changed      the theme on show isn't the saved one
//   onSave(), onCancel()
//   error        why the last save didn't work, or null
// ------------------------------------------------------------
export default function ThemePanel({ answers, themeId, bestId, changed, onChange, onSave, onCancel, error = null }) {
  const ref = useRef(null);
  useEffect(() => ref.current?.focus({ preventScroll: true }), []);

  return (
    <aside
      ref={ref}
      className="tpanel"
      role="dialog"
      aria-label="Change theme"
      tabIndex={-1}
      onKeyDown={(e) => e.key === 'Escape' && onCancel()}
    >
      <div className="tpanel__head">
        <h2 className="tpanel__title">Change theme</h2>
        <button type="button" className="tpanel__close" aria-label="Close without saving" onClick={onCancel}>
          <X size={18} aria-hidden="true" />
        </button>
      </div>
      <p className="tpanel__text">Your words and pictures stay the same.</p>
      <div className="tpanel__list">
        <ThemePicker answers={answers} themeId={themeId} bestId={bestId} onChange={onChange} />
      </div>
      {error && (
        <p className="tpanel__error" role="alert">
          {error}
        </p>
      )}
      <div className="tpanel__actions">
        <button type="button" className="preview__close" onClick={onCancel}>
          Cancel
        </button>
        <button type="button" className="preview__edit" disabled={!changed} onClick={onSave}>
          Save
        </button>
      </div>
    </aside>
  );
}
