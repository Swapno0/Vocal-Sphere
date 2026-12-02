import React from 'react';
import { Download } from 'lucide-react';

interface TopBarProps {
  hasTrack: boolean;
  onTriggerUpload: () => void;
  onLoadSample: () => void;
  onJumpToPresets: () => void;
  onResetAll: () => void;
  onOpenExport: () => void;
}

export const TopBar: React.FC<TopBarProps> = ({
  hasTrack,
  onTriggerUpload,
  onLoadSample,
  onJumpToPresets,
  onResetAll,
  onOpenExport,
}) => {
  return (
    <header className="w-full overflow-hidden border-b border-[var(--border-subtle)] bg-[var(--bg-header)] transition-colors">
      <div className="max-w-[1360px] mx-auto px-3 sm:px-6 py-3 sm:py-3.5 flex items-center justify-between gap-2 sm:gap-8">
        {/* Zone 1: Single text element wordmark */}
        <span className="font-display text-base sm:text-lg font-bold tracking-tight text-[var(--text-primary)] whitespace-nowrap shrink-0">
          VocalSphere
        </span>

        {/* Zone 2: Concise single-line text navigation actions */}
        <nav className="hidden md:flex items-center gap-7 text-sm font-medium text-[var(--text-secondary)]">
          <button
            type="button"
            onClick={onTriggerUpload}
            className="hover:text-[var(--text-primary)] hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            Open Song
          </button>
          <button
            type="button"
            onClick={onLoadSample}
            className="hover:text-[var(--text-primary)] hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            Try Sample Song
          </button>
          <button
            type="button"
            onClick={onJumpToPresets}
            className="hover:text-[var(--text-primary)] hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            Quick Moods
          </button>
          <button
            type="button"
            onClick={onResetAll}
            className="hover:text-[var(--text-primary)] hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            Reset Controls
          </button>
        </nav>

        {/* Zone 3: Single primary CTA */}
        <div className="shrink-0">
          <button
            type="button"
            disabled={!hasTrack}
            onClick={onOpenExport}
            className="inline-flex items-center gap-1.5 sm:gap-2 px-3 sm:px-4 py-1.5 sm:py-2 rounded-lg text-xs sm:text-sm font-semibold bg-[var(--accent-primary)] text-[var(--accent-primary-text)] hover:bg-[var(--accent-primary-hover)] disabled:opacity-40 disabled:cursor-not-allowed transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Download className="w-3.5 h-3.5 sm:w-4 sm:h-4 shrink-0" />
            <span className="sm:hidden">Download</span>
            <span className="hidden sm:inline">Download Audio</span>
          </button>
        </div>
      </div>
    </header>
  );
};
