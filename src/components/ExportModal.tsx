import React, { useEffect, useState } from 'react';
import { X, Download, CheckCircle2, AlertCircle } from 'lucide-react';
import { AudioSettings, ExportFormat, ExportQuality, TrackInfo } from '../types/audio';
import { AudioStudioEngine } from '../audio/audioEngine';
import {
  detectExportCapabilities,
  estimateFileSizeMb,
  exportAudioBuffer,
  FormatCapabilities,
} from '../audio/encoders';

interface ExportModalProps {
  isOpen: boolean;
  trackInfo: TrackInfo | null;
  settings: AudioSettings;
  engine: AudioStudioEngine;
  onClose: () => void;
}

const FORMAT_OPTIONS: Array<{
  id: ExportFormat;
  title: string;
  subtitle: string;
}> = [
  { id: 'mp3', title: 'MP3', subtitle: 'Works everywhere · Easy sharing' },
  { id: 'wav', title: 'WAV', subtitle: 'Lossless studio quality · Largest file' },
  { id: 'ogg', title: 'OGG', subtitle: 'Compact high quality · Open audio' },
  { id: 'm4a', title: 'M4A', subtitle: 'Apple & mobile friendly AAC' },
  { id: 'webm', title: 'WebM', subtitle: 'Modern web Opus audio' },
];

const QUALITY_OPTIONS: Array<{
  id: ExportQuality;
  label: string;
  detail: string;
}> = [
  { id: 'standard', label: 'Standard', detail: 'Smaller download (192 kbps / 16-bit)' },
  { id: 'high', label: 'High Quality', detail: 'Crisp balance (256 kbps / 16-bit)' },
  { id: 'studio', label: 'Studio Best', detail: 'Maximum detail (320 kbps / 24-bit WAV)' },
];

export const ExportModal: React.FC<ExportModalProps> = ({
  isOpen,
  trackInfo,
  settings,
  engine,
  onClose,
}) => {
  const [format, setFormat] = useState<ExportFormat>('mp3');
  const [quality, setQuality] = useState<ExportQuality>('studio');
  const [normalize, setNormalize] = useState(true);
  const [capabilities, setCapabilities] = useState<FormatCapabilities>({
    aacM4a: true,
    opusWebm: true,
  });

  const [isExporting, setIsExporting] = useState(false);
  const [progress, setProgress] = useState(0);
  const [statusLabel, setStatusLabel] = useState('');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [doneName, setDoneName] = useState<string | null>(null);

  useEffect(() => {
    if (isOpen) {
      setErrorMsg(null);
      setDoneName(null);
      setProgress(0);
      void detectExportCapabilities().then(setCapabilities);
    }
  }, [isOpen]);

  if (!isOpen || !trackInfo) return null;

  const estimatedDuration =
    trackInfo.duration / settings.playbackSpeed +
    (settings.reverbAmount > 1 ? Math.min(4.5, settings.echoLengthSec * 0.75) : 0);

  const estimatedSize = estimateFileSizeMb(
    estimatedDuration,
    format,
    quality,
    trackInfo.sampleRate
  );

  const m4aNote =
    format === 'm4a' && !capabilities.aacM4a
      ? capabilities.opusWebm
        ? 'Your browser does not include an AAC encoder, so this will save cleanly as WebM (Opus).'
        : 'Your browser will save this cleanly as OGG Vorbis.'
      : null;

  const handleDownload = async () => {
    setIsExporting(true);
    setErrorMsg(null);
    setDoneName(null);
    setProgress(5);
    setStatusLabel('Applying voice isolation, pitch, and reverb...');

    try {
      const rendered = await engine.renderOfflineMix(settings, normalize, (pct) => {
        setProgress(pct);
        if (pct >= 76) {
          setStatusLabel(`Encoding ${format.toUpperCase()} file...`);
        }
      });

      const { blob, extension } = await exportAudioBuffer(rendered, format, quality, (pct) => {
        setProgress(pct);
      });

      const baseName = trackInfo.name.replace(/\.[^/.]+$/, '');
      const fileName = `${baseName}-vocalsphere.${extension}`;

      const url = URL.createObjectURL(blob);
      const anchor = document.createElement('a');
      anchor.href = url;
      anchor.download = fileName;
      document.body.appendChild(anchor);
      anchor.click();
      anchor.remove();
      setTimeout(() => URL.revokeObjectURL(url), 4000);

      setDoneName(fileName);
      setStatusLabel('Download started.');
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : 'Something went wrong while exporting the audio.'
      );
    } finally {
      setIsExporting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-black/70 backdrop-blur-xs overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-labelledby="export-modal-title"
    >
      <div className="w-full max-w-xl rounded-xl border border-[var(--border-strong)] bg-[var(--bg-surface)] shadow-2xl overflow-hidden my-auto">
        <div className="flex items-center justify-between gap-3 px-4 sm:px-6 py-4 border-b border-[var(--border-subtle)]">
          <div className="min-w-0 flex-1">
            <h2
              id="export-modal-title"
              className="font-display text-lg font-semibold text-[var(--text-primary)]"
            >
              Download Edited Audio
            </h2>
            <p className="text-xs text-[var(--text-muted)] mt-0.5 truncate max-w-full">
              {trackInfo.name}
            </p>
          </div>
          <button
            type="button"
            disabled={isExporting}
            onClick={onClose}
            aria-label="Close download modal"
            className="p-1.5 rounded-lg text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-elevated)] disabled:opacity-40 transition-colors shrink-0 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-4 sm:p-6 space-y-6">
          {/* Format Selection */}
          <div className="space-y-2.5">
            <span className="text-xs font-medium text-[var(--text-secondary)]">
              1. Choose File Format
            </span>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
              {FORMAT_OPTIONS.map((opt) => {
                const active = format === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    disabled={isExporting}
                    onClick={() => setFormat(opt.id)}
                    className={`p-3 rounded-lg border text-left transition-colors cursor-pointer ${
                      active
                        ? 'bg-[var(--accent-primary-soft)] border-[var(--accent-primary)] text-[var(--text-primary)]'
                        : 'bg-[var(--bg-inset)] border-[var(--border-subtle)] text-[var(--text-secondary)] hover:border-[var(--border-strong)] hover:text-[var(--text-primary)]'
                    }`}
                  >
                    <div className="font-display text-sm font-semibold">{opt.title}</div>
                    <div className="text-[11px] text-[var(--text-muted)] mt-0.5 leading-snug">
                      {opt.subtitle}
                    </div>
                  </button>
                );
              })}
            </div>
            {m4aNote && <p className="text-xs text-[var(--accent-secondary)]">{m4aNote}</p>}
          </div>

          {/* Quality Selection */}
          <div className="space-y-2.5">
            <span className="text-xs font-medium text-[var(--text-secondary)]">
              2. Audio Quality
            </span>
            <div className="grid grid-cols-3 gap-2 p-1 rounded-lg bg-[var(--bg-inset)] border border-[var(--border-subtle)]">
              {QUALITY_OPTIONS.map((q) => {
                const active = quality === q.id;
                return (
                  <button
                    key={q.id}
                    type="button"
                    disabled={isExporting}
                    onClick={() => setQuality(q.id)}
                    className={`px-3 py-2 rounded-md text-xs font-medium transition-colors cursor-pointer ${
                      active
                        ? 'bg-[var(--bg-elevated)] text-[var(--text-primary)] font-semibold'
                        : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                    }`}
                  >
                    {q.label}
                  </button>
                );
              })}
            </div>
            <p className="text-xs text-[var(--text-muted)]">
              {QUALITY_OPTIONS.find((q) => q.id === quality)?.detail}
              <span aria-hidden="true"> · </span>
              Estimated size:{' '}
              <span className="font-mono tabular-nums text-[var(--text-primary)]">
                {estimatedSize}
              </span>
            </p>
          </div>

          {/* Auto Volume Balance Toggle */}
          <label className="flex items-start gap-3 p-3.5 rounded-lg bg-[var(--bg-inset)] border border-[var(--border-subtle)] cursor-pointer">
            <input
              type="checkbox"
              checked={normalize}
              disabled={isExporting}
              onChange={(e) => setNormalize(e.target.checked)}
              className="mt-0.5 h-4 w-4 rounded border-[var(--border-strong)] bg-[var(--bg-surface)]"
              style={{ accentColor: 'var(--accent-primary)' }}
            />
            <div>
              <div className="text-sm font-medium text-[var(--text-primary)]">
                Balance Final Volume Automatically
              </div>
              <div className="text-xs text-[var(--text-muted)]">
                Makes sure the downloaded song plays at a full, clear volume without distortion.
              </div>
            </div>
          </label>

          {/* Progress & Feedback */}
          {(isExporting || doneName || errorMsg) && (
            <div className="space-y-2">
              {isExporting && (
                <>
                  <div className="flex items-center justify-between text-xs text-[var(--text-primary)]">
                    <span>{statusLabel}</span>
                    <span className="font-mono tabular-nums">{progress}%</span>
                  </div>
                  <div className="h-2 rounded-full bg-[var(--bg-inset)] overflow-hidden">
                    <div
                      className="h-full bg-[var(--accent-primary)] transition-[width] duration-150"
                      style={{ width: `${progress}%` }}
                    />
                  </div>
                </>
              )}

              {doneName && !isExporting && (
                <div className="flex items-center gap-2 text-xs text-[var(--text-primary)] bg-[var(--accent-primary-soft)] border border-[var(--accent-primary)] rounded-lg px-3.5 py-2.5">
                  <CheckCircle2 className="w-4 h-4 shrink-0 text-[var(--accent-primary)]" />
                  <span>Saved {doneName} to your downloads folder.</span>
                </div>
              )}

              {errorMsg && (
                <div className="flex items-center gap-2 text-xs text-rose-300 bg-rose-950/40 border border-rose-800/60 rounded-lg px-3.5 py-2.5">
                  <AlertCircle className="w-4 h-4 shrink-0" />
                  <span>{errorMsg}</span>
                </div>
              )}
            </div>
          )}
        </div>

        <div className="flex items-center justify-end gap-2.5 sm:gap-3 px-4 sm:px-6 py-4 border-t border-[var(--border-subtle)] bg-[var(--bg-header)]">
          <button
            type="button"
            disabled={isExporting}
            onClick={onClose}
            className="px-3 sm:px-4 py-2 rounded-lg text-xs sm:text-sm font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)] disabled:opacity-40 transition-colors cursor-pointer"
          >
            Close
          </button>
          <button
            type="button"
            disabled={isExporting}
            onClick={handleDownload}
            className="inline-flex items-center gap-2 px-4 sm:px-5 py-2 rounded-lg text-xs sm:text-sm font-semibold bg-[var(--accent-primary)] text-[var(--accent-primary-text)] hover:bg-[var(--accent-primary-hover)] disabled:opacity-50 transition-colors whitespace-nowrap cursor-pointer"
          >
            <Download className="w-4 h-4 shrink-0" />
            <span>{isExporting ? 'Preparing File...' : `Save ${format.toUpperCase()}`}</span>
          </button>
        </div>
      </div>
    </div>
  );
};
