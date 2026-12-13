import React from 'react';
import { Check, Clock, Palette, X } from 'lucide-react';
import type { ClockStyle, ThemeId } from '../types/study';
import { STUDY_THEMES } from '../utils/studyLogic';

interface DrawerMenuProps {
  open: boolean;
  onClose: () => void;
  theme: ThemeId;
  onSelectTheme: (theme: ThemeId) => void;
  clockStyle: ClockStyle;
  onChangeClockStyle: (style: ClockStyle) => void;
}

export const DrawerMenu: React.FC<DrawerMenuProps> = ({
  open,
  onClose,
  theme,
  onSelectTheme,
  clockStyle,
  onChangeClockStyle,
}) => {
  if (!open) return null;

  const activeThemeMeta = STUDY_THEMES.find((t) => t.id === theme) ?? STUDY_THEMES[0];

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Theme and clock settings"
      className="fixed inset-0 z-50 bg-black/60 flex justify-start"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <aside className="w-[320px] sm:w-[360px] max-w-[90vw] h-full ds-surface border-r ds-border flex flex-col overflow-hidden shadow-2xl">
        {/* Drawer Header */}
        <div className="px-4 py-3.5 border-b ds-border flex items-center justify-between gap-2 shrink-0">
          <div>
            <h2 className="text-base font-bold font-display ds-text">Appearance</h2>
            <p className="text-[11px] ds-text-muted">
              {activeThemeMeta.label} · {clockStyle === 'analog' ? 'Analog Clock' : 'Digital Clock'}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close menu drawer"
            className="p-2 rounded-lg ds-elevated border ds-border ds-text-muted hover:ds-text"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Drawer Body: STRICTLY ONLY Clock Style Toggle & Theme Selection */}
        <div className="flex-1 min-h-0 overflow-y-auto p-4 space-y-5">
          {/* Analog / Digital Clock Toggle (ONLY place in the entire app) */}
          <div className="p-3.5 rounded-xl border ds-border ds-elevated space-y-2.5">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold ds-text flex items-center gap-1.5">
                <Clock className="w-3.5 h-3.5 ds-accent-text" />
                Clock Style
              </span>
              <span className="text-[11px] ds-text-muted capitalize">{clockStyle}</span>
            </div>
            <div className="grid grid-cols-2 gap-2" role="group" aria-label="Clock display mode">
              {(['analog', 'digital'] as ClockStyle[]).map((style) => (
                <button
                  key={style}
                  type="button"
                  onClick={() => onChangeClockStyle(style)}
                  aria-pressed={clockStyle === style}
                  className={`py-2 rounded-lg border text-xs font-semibold capitalize transition-colors ${
                    clockStyle === style
                      ? 'ds-accent-soft ds-accent-text'
                      : 'ds-surface ds-border ds-text-secondary hover:ds-text'
                  }`}
                >
                  {style} Clock
                </button>
              ))}
            </div>
          </div>

          {/* Whole-App Theme Selection */}
          <div className="space-y-2.5">
            <p className="text-xs font-semibold ds-text-secondary flex items-center gap-1.5">
              <Palette className="w-3.5 h-3.5 ds-accent-text" />
              App Themes ({STUDY_THEMES.length})
            </p>
            <div className="grid grid-cols-1 gap-2">
              {STUDY_THEMES.map((t) => {
                const selected = t.id === theme;
                return (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => onSelectTheme(t.id)}
                    aria-pressed={selected}
                    className={`p-2.5 rounded-xl border flex items-center justify-between gap-3 text-left transition-all ${
                      selected
                        ? 'ds-accent-soft ds-accent-text'
                        : 'ds-elevated ds-border ds-text-secondary hover:ds-text'
                    }`}
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <span
                        className="w-6 h-6 rounded-lg border border-white/20 shrink-0 flex items-center justify-center"
                        style={{ backgroundColor: t.canvasHex }}
                      >
                        <span
                          className="w-2.5 h-2.5 rounded-full"
                          style={{ backgroundColor: t.accentHex }}
                        />
                      </span>
                      <div className="min-w-0">
                        <p className="text-xs font-semibold truncate">{t.label}</p>
                        <p className="text-[10px] ds-text-muted">
                          {t.isDark ? 'Dark palette' : 'Light palette'}
                          {t.badgeText ? ` · ${t.badgeText}` : ''}
                        </p>
                      </div>
                    </div>
                    {selected && <Check className="w-4 h-4 shrink-0" />}
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      </aside>
    </div>
  );
};
