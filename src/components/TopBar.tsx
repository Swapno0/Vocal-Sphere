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
    <header className="border-b border-[#222938] bg-[#0E1219]">
      <div className="max-w-[1360px] mx-auto px-6 py-3.5 flex items-center justify-between gap-8">
        {/* Zone 1: Single text element wordmark */}
        <span className="font-display text-lg font-bold tracking-tight text-[#F8FAFC] whitespace-nowrap shrink-0">
          VocalSphere
        </span>

        {/* Zone 2: Concise single-line text navigation actions */}
        <nav className="hidden md:flex items-center gap-7 text-sm font-medium text-[#94A3B8]">
          <button
            type="button"
            onClick={onTriggerUpload}
            className="hover:text-[#F8FAFC] hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            Open Song
          </button>
          <button
            type="button"
            onClick={onLoadSample}
            className="hover:text-[#F8FAFC] hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            Try Sample Song
          </button>
          <button
            type="button"
            onClick={onJumpToPresets}
            className="hover:text-[#F8FAFC] hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            Quick Moods
          </button>
          <button
            type="button"
            onClick={onResetAll}
            className="hover:text-[#F8FAFC] hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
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
            className="inline-flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-semibold bg-teal-500 text-[#071513] hover:bg-teal-400 disabled:opacity-40 disabled:cursor-not-allowed transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Download className="w-4 h-4" />
            <span>Download Audio</span>
          </button>
        </div>
      </div>
    </header>
  );
};
