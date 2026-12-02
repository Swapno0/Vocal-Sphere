import React from 'react';
import { Palette } from 'lucide-react';
import { THEMES, ThemeId } from '../types/theme';

interface ThemePickerProps {
  activeTheme: ThemeId;
  onSelectTheme: (id: ThemeId) => void;
}

export const ThemePicker: React.FC<ThemePickerProps> = ({ activeTheme, onSelectTheme }) => {
  return (
    <div className="min-w-0 w-full flex flex-wrap items-center justify-between gap-3 px-4 py-2.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)]">
      <div className="flex items-center gap-2 text-xs font-medium text-[var(--text-secondary)]">
        <Palette className="w-3.5 h-3.5 text-[var(--accent-primary)] shrink-0" />
        <span className="whitespace-nowrap">Look &amp; Theme</span>
      </div>

      <div className="flex flex-wrap items-center gap-1.5" role="group" aria-label="Interface themes">
        {THEMES.map((theme) => {
          const isActive = activeTheme === theme.id;
          return (
            <button
              key={theme.id}
              type="button"
              onClick={() => onSelectTheme(theme.id)}
              aria-pressed={isActive}
              className={`inline-flex items-center gap-2 px-3 py-1.5 rounded-lg text-xs font-medium border transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                isActive
                  ? 'bg-[var(--accent-primary-soft)] border-[var(--accent-primary)] text-[var(--text-primary)] font-semibold'
                  : 'bg-[var(--bg-inset)] border-[var(--border-subtle)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:border-[var(--border-strong)]'
              }`}
            >
              <span
                className="w-3 h-3 rounded-full shrink-0 border border-black/20"
                style={{
                  background: `linear-gradient(135deg, ${theme.swatchPrimary} 50%, ${theme.swatchSecondary} 50%)`,
                }}
                aria-hidden="true"
              />
              <span>{theme.label}</span>
            </button>
          );
        })}
      </div>
    </div>
  );
};
