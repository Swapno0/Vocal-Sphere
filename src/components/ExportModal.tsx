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
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-labelledby="export-modal-title"
    >
      <div className="w-full max-w-xl rounded-xl border border-[#283142] bg-[#12161E] shadow-2xl overflow-hidden">
        <div className="flex items-center justify-between px-6 py-4 border-b border-[#222938]">
          <div>
            <h2 id="export-modal-title" className="font-display text-lg font-semibold text-[#F8FAFC]">
              Download Edited Audio
            </h2>
            <p className="text-xs text-[#8C98AB] mt-0.5 truncate max-w-md">{trackInfo.name}</p>
          </div>
          <button
            type="button"
            disabled={isExporting}
            onClick={onClose}
            aria-label="Close download modal"
            className="p-1.5 rounded-lg text-[#94A3B8] hover:text-white hover:bg-[#1E2430] disabled:opacity-40 transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-6 space-y-6">
          {/* Format Selection */}
          <div className="space-y-2.5">
            <span className="text-xs font-medium text-[#94A3B8]">1. Choose File Format</span>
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
                        ? 'bg-teal-500/12 border-teal-400 text-[#F8FAFC]'
                        : 'bg-[#0B0D11] border-[#1E2430] text-[#94A3B8] hover:border-[#2F394D] hover:text-[#E2E8F0]'
                    }`}
                  >
                    <div className="font-display text-sm font-semibold">{opt.title}</div>
                    <div className="text-[11px] text-[#7B879B] mt-0.5 leading-snug">
                      {opt.subtitle}
                    </div>
                  </button>
                );
              })}
            </div>
            {m4aNote && <p className="text-xs text-amber-300">{m4aNote}</p>}
          </div>

          {/* Quality Selection */}
          <div className="space-y-2.5">
            <span className="text-xs font-medium text-[#94A3B8]">2. Audio Quality</span>
            <div className="grid grid-cols-3 gap-2 p-1 rounded-lg bg-[#0B0D11] border border-[#1E2430]">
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
                        ? 'bg-[#1D2533] text-[#F8FAFC] font-semibold'
                        : 'text-[#8C98AB] hover:text-[#E2E8F0]'
                    }`}
                  >
                    {q.label}
                  </button>
                );
              })}
            </div>
            <p className="text-xs text-[#7B879B]">
              {QUALITY_OPTIONS.find((q) => q.id === quality)?.detail}
              <span aria-hidden="true"> · </span>
              Estimated size: <span className="font-mono tabular-nums text-[#CBD5E1]">{estimatedSize}</span>
            </p>
          </div>

          {/* Auto Volume Balance Toggle */}
          <label className="flex items-start gap-3 p-3.5 rounded-lg bg-[#0B0D11] border border-[#1E2430] cursor-pointer">
            <input
              type="checkbox"
              checked={normalize}
              disabled={isExporting}
              onChange={(e) => setNormalize(e.target.checked)}
              className="mt-0.5 h-4 w-4 rounded border-[#334155] bg-[#12161E] accent-teal-500"
            />
            <div>
              <div className="text-sm font-medium text-[#E2E8F0]">
                Balance Final Volume Automatically
              </div>
              <div className="text-xs text-[#7B879B]">
                Makes sure the downloaded song plays at a full, clear volume without distortion.
              </div>
            </div>
          </label>

          {/* Progress & Feedback */}
          {(isExporting || doneName || errorMsg) && (
            <div className="space-y-2">
              {isExporting && (
                <>
                  <div className="flex items-center justify-between text-xs text-[#CBD5E1]">
                    <span>{statusLabel}</span>
                    <span className="font-mono tabular-nums">{progress}%</span>
                  </div>
                  <div className="h-2 rounded-full bg-[#1E2430] overflow-hidden">
                    <div
                      className="h-full bg-teal-400 transition-[width] duration-150"
                      style={{ width: `${progress}%` }}
                    />
                  </div>
                </>
              )}

              {doneName && !isExporting && (
                <div className="flex items-center gap-2 text-xs text-teal-300 bg-teal-950/35 border border-teal-800/60 rounded-lg px-3.5 py-2.5">
                  <CheckCircle2 className="w-4 h-4 shrink-0" />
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

        <div className="flex items-center justify-end gap-3 px-6 py-4 border-t border-[#222938] bg-[#0E1219]">
          <button
            type="button"
            disabled={isExporting}
            onClick={onClose}
            className="px-4 py-2 rounded-lg text-sm font-medium text-[#94A3B8] hover:text-white disabled:opacity-40 transition-colors cursor-pointer"
          >
            Close
          </button>
          <button
            type="button"
            disabled={isExporting}
            onClick={handleDownload}
            className="inline-flex items-center gap-2 px-5 py-2 rounded-lg text-sm font-semibold bg-teal-500 text-[#071513] hover:bg-teal-400 disabled:opacity-50 transition-colors cursor-pointer"
          >
            <Download className="w-4 h-4" />
            <span>{isExporting ? 'Preparing File...' : `Save ${format.toUpperCase()}`}</span>
          </button>
        </div>
      </div>
    </div>
  );
};
