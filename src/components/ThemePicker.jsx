import { Check } from 'lucide-react';
import PageThumbnail from './PageThumbnail';
import { themes, getTheme } from '../data/themes';
import './ThemePicker.css';

// The themes as cards, each with a small picture of their own page in it.
// Used under Change theme in the landing page's edit mode (ThemePanel). A
// theme added to data/themes.js shows up here.
//
//   answers    for the pictures
//   themeId    the one that's picked
//   bestId     the one that suits their topic (marked "Best match")
//   onChange   (id)
export default function ThemePicker({ answers, themeId, bestId, onChange }) {
  const pickedId = getTheme(themeId).id;
  // Best match first, the rest in their usual order
  const ordered = [getTheme(bestId), ...themes.filter((t) => t.id !== getTheme(bestId).id)];

  return (
    <div className="themes" role="group" aria-label="Themes">
      {ordered.map((t) => {
        const picked = t.id === pickedId;
        return (
          <button
            key={t.id}
            type="button"
            className={`themes__card ${picked ? 'themes__card--picked' : ''}`}
            aria-pressed={picked}
            onClick={() => !picked && onChange(t.id)}
          >
            <span className="themes__shot">
              <PageThumbnail answers={answers} themeId={t.id} />
              {picked && (
                <span className="themes__check" aria-hidden="true">
                  <Check size={14} strokeWidth={3} />
                </span>
              )}
            </span>
            <span className="themes__body">
              <span className="themes__name">{t.name}</span>
              <span className="themes__desc">{t.description}</span>
              {t.id === bestId && <span className="themes__tag">Best match</span>}
            </span>
          </button>
        );
      })}
    </div>
  );
}
