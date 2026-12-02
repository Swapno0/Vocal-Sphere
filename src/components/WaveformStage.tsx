import React, { useEffect, useRef, useState } from 'react';
import {
  Play,
  Pause,
  RotateCcw,
  Repeat,
  Upload,
  Music,
  Volume2,
  ArrowLeftRight,
} from 'lucide-react';
import { TrackInfo } from '../types/audio';
import { ThemeTokens } from '../types/theme';
import { MeterLevels } from '../audio/audioEngine';

interface WaveformStageProps {
  trackInfo: TrackInfo | null;
  peaks: Float32Array | null;
  theme: ThemeTokens;
  isLoading: boolean;
  errorMsg: string | null;
  isPlaying: boolean;
  currentTime: number;
  loopEnabled: boolean;
  compareOriginal: boolean;
  playbackSpeed: number;
  getMeters: () => MeterLevels;
  onFileSelected: (file: File) => void;
  onLoadSample: () => void;
  onTogglePlay: () => void;
  onRestart: () => void;
  onSeek: (timeSec: number) => void;
  onToggleLoop: () => void;
  onToggleCompare: () => void;
  onOpenPicker: () => void;
}

function formatTime(seconds: number): string {
  if (!Number.isFinite(seconds) || seconds < 0) return '00:00.0';
  const mins = Math.floor(seconds / 60);
  const secs = Math.floor(seconds % 60);
  const tenths = Math.floor((seconds % 1) * 10);
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}.${tenths}`;
}

export const WaveformStage: React.FC<WaveformStageProps> = ({
  trackInfo,
  peaks,
  theme,
  isLoading,
  errorMsg,
  isPlaying,
  currentTime,
  loopEnabled,
  compareOriginal,
  playbackSpeed,
  getMeters,
  onFileSelected,
  onLoadSample,
  onTogglePlay,
  onRestart,
  onSeek,
  onToggleLoop,
  onToggleCompare,
  onOpenPicker,
}) => {
  const [isDragging, setIsDragging] = useState(false);
  const [meterState, setMeterState] = useState<{ leftPct: number; rightPct: number }>({
    leftPct: 0,
    rightPct: 0,
  });
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const spectrumRef = useRef<Uint8Array>(new Uint8Array(64));

  useEffect(() => {
    let rafId = 0;

    const renderFrame = () => {
      const meters = getMeters();
      spectrumRef.current = meters.spectrum;
      const toPct = (db: number) => Math.max(0, Math.min(100, ((db + 54) / 54) * 100));
      setMeterState({
        leftPct: isPlaying ? toPct(meters.leftDb) : 0,
        rightPct: isPlaying ? toPct(meters.rightDb) : 0,
      });

      const canvas = canvasRef.current;
      if (canvas && peaks && trackInfo) {
        const dpr = window.devicePixelRatio || 1;
        const rect = canvas.getBoundingClientRect();
        const width = Math.max(100, Math.floor(rect.width * dpr));
        const height = Math.max(80, Math.floor(rect.height * dpr));
        if (canvas.width !== width || canvas.height !== height) {
          canvas.width = width;
          canvas.height = height;
        }

        const ctx = canvas.getContext('2d');
        if (ctx) {
          ctx.clearRect(0, 0, width, height);
          const midY = height * 0.5;
          const progress = trackInfo.duration > 0 ? currentTime / trackInfo.duration : 0;

          if (isPlaying && spectrumRef.current.length > 0) {
            const bins = 40;
            const binW = width / bins;
            for (let b = 0; b < bins; b++) {
              const val = spectrumRef.current[b] / 255;
              const barH = val * height * 0.24;
              ctx.fillStyle = compareOriginal
                ? theme.waveformInactive
                : theme.accentSecondarySoft;
              ctx.fillRect(b * binW, height - barH, Math.max(1, binW - 2 * dpr), barH);
            }
          }

          ctx.fillStyle = theme.borderSubtle;
          ctx.fillRect(0, midY - 0.5, width, dpr * 0.75);

          const barCount = peaks.length;
          const slotW = width / barCount;
          const barW = Math.max(1.5 * dpr, slotW * 0.62);

          for (let i = 0; i < barCount; i++) {
            const x = i * slotW;
            const norm = Math.max(0.04, Math.min(1, peaks[i]));
            const barH = norm * (height * 0.76);
            const barRatio = i / barCount;

            if (barRatio <= progress) {
              ctx.fillStyle = compareOriginal ? theme.textSecondary : theme.accentPrimary;
            } else {
              ctx.fillStyle = theme.waveformInactive;
            }

            ctx.fillRect(x, midY - barH * 0.5, barW, barH);
          }

          const playX = Math.max(0, Math.min(width - 2 * dpr, progress * width));
          ctx.fillStyle = compareOriginal ? theme.textPrimary : theme.accentSecondary;
          ctx.fillRect(playX, 0, 2 * dpr, height);
        }
      }

      if (isPlaying) {
        rafId = requestAnimationFrame(renderFrame);
      }
    };

    renderFrame();
    return () => {
      if (rafId) cancelAnimationFrame(rafId);
    };
  }, [peaks, trackInfo, theme, isPlaying, currentTime, compareOriginal, getMeters]);

  const handleCanvasClick = (e: React.MouseEvent<HTMLCanvasElement>) => {
    if (!trackInfo || !canvasRef.current) return;
    const rect = canvasRef.current.getBoundingClientRect();
    const ratio = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));
    onSeek(ratio * trackInfo.duration);
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
    const file = e.dataTransfer.files?.[0];
    if (file) onFileSelected(file);
  };

  return (
    <section
      onDragOver={(e) => {
        e.preventDefault();
        setIsDragging(true);
      }}
      onDragLeave={() => setIsDragging(false)}
      onDrop={handleDrop}
      className={`min-w-0 w-full rounded-xl border transition-colors ${
        isDragging
          ? 'border-[var(--accent-primary)] bg-[var(--bg-surface-hover)]'
          : 'border-[var(--border-subtle)] bg-[var(--bg-surface)]'
      }`}
    >
      {!trackInfo ? (
        <div className="p-6 sm:p-8 md:p-12 flex flex-col items-center text-center max-w-2xl mx-auto">
          <div className="w-12 h-12 rounded-xl bg-[var(--bg-elevated)] border border-[var(--border-strong)] flex items-center justify-center mb-5">
            <Music className="w-6 h-6 text-[var(--accent-primary)]" />
          </div>
          <h1 className="font-display text-2xl md:text-3xl font-bold text-[var(--text-primary)] tracking-tight text-balance">
            Drop a song to isolate the voice and add reverb
          </h1>
          <p className="mt-2.5 text-sm md:text-base text-[var(--text-secondary)] max-w-xl leading-relaxed">
            Upload any MP3, WAV, OGG, FLAC, or M4A song. Remove background music, raise or lower
            the singer&apos;s pitch, add lush studio echo, and download in your favorite format.
          </p>

          {errorMsg && (
            <p className="mt-4 text-sm text-rose-400 bg-rose-950/40 border border-rose-800/60 rounded-lg px-4 py-2">
              {errorMsg}
            </p>
          )}

          <div className="mt-7 flex flex-wrap items-center justify-center gap-3">
            <button
              type="button"
              onClick={onOpenPicker}
              disabled={isLoading}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg text-sm font-semibold bg-[var(--accent-primary)] text-[var(--accent-primary-text)] hover:bg-[var(--accent-primary-hover)] disabled:opacity-50 transition-colors whitespace-nowrap cursor-pointer"
            >
              <Upload className="w-4 h-4" />
              <span>{isLoading ? 'Loading Song...' : 'Choose Song File'}</span>
            </button>
            <button
              type="button"
              onClick={onLoadSample}
              disabled={isLoading}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg text-sm font-medium bg-[var(--bg-elevated)] text-[var(--text-primary)] border border-[var(--border-strong)] hover:bg-[var(--bg-surface-hover)] disabled:opacity-50 transition-colors whitespace-nowrap cursor-pointer"
            >
              <Volume2 className="w-4 h-4 text-[var(--accent-secondary)]" />
              <span>Try Sample Song</span>
            </button>
          </div>
          <p className="mt-4 text-xs text-[var(--text-muted)]">
            Your audio stays private on your device and never leaves your browser.
          </p>
        </div>
      ) : (
        <div className="p-4 sm:p-5 md:p-6 space-y-5 min-w-0">
          {/* Header Metadata Row */}
          <div className="flex flex-wrap items-center justify-between gap-3 sm:gap-4 min-w-0">
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1 min-w-0">
                <h2 className="font-display text-base md:text-lg font-semibold text-[var(--text-primary)] truncate max-w-full">
                  {trackInfo.name}
                </h2>
                <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-[var(--text-muted)] font-mono tabular-nums">
                  <span>{(trackInfo.sampleRate / 1000).toFixed(1)} kHz</span>
                  <span aria-hidden="true">·</span>
                  <span>{trackInfo.channels > 1 ? 'Stereo' : 'Mono'}</span>
                  <span aria-hidden="true">·</span>
                  <span>{formatTime(trackInfo.duration)}</span>
                  {playbackSpeed !== 1 && (
                    <>
                      <span aria-hidden="true">·</span>
                      <span className="text-[var(--accent-secondary)]">
                        {playbackSpeed.toFixed(2)}× speed
                      </span>
                    </>
                  )}
                </div>
              </div>
              {errorMsg && <p className="mt-1 text-xs text-rose-400">{errorMsg}</p>}
            </div>

            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={onOpenPicker}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium bg-[var(--bg-elevated)] text-[var(--text-primary)] border border-[var(--border-subtle)] hover:border-[var(--border-strong)] transition-colors whitespace-nowrap cursor-pointer"
              >
                <Upload className="w-3.5 h-3.5" />
                <span>Change Song</span>
              </button>
            </div>
          </div>

          {/* Interactive Waveform Canvas + Stereo Level Meters */}
          <div className="flex items-stretch gap-3 sm:gap-4 min-w-0">
            <div className="relative flex-1 min-w-0 h-32 md:h-36 rounded-lg bg-[var(--bg-inset)] border border-[var(--border-subtle)] overflow-hidden">
              <canvas
                ref={canvasRef}
                onClick={handleCanvasClick}
                title="Click anywhere on the waveform to jump to that part of the song"
                className="w-full h-full cursor-pointer block"
              />
              {compareOriginal && (
                <div className="absolute top-2.5 left-3 right-3 sm:right-auto text-xs font-medium text-[var(--text-primary)] bg-[var(--bg-surface)] border border-[var(--border-strong)] rounded px-2 py-0.5 pointer-events-none truncate">
                  Listening to Original Song (Unedited)
                </div>
              )}
            </div>

            {/* Dual Stereo Output Level Bars */}
            <div
              className="hidden sm:flex items-center gap-1.5 px-2.5 py-2 rounded-lg bg-[var(--bg-inset)] border border-[var(--border-subtle)] shrink-0"
              title="Live output loudness"
            >
              <div className="flex flex-col items-center gap-1 h-full">
                <div className="relative w-2 flex-1 rounded-full bg-[var(--bg-elevated)] overflow-hidden">
                  <div
                    className="absolute bottom-0 inset-x-0 rounded-full transition-[height] duration-75"
                    style={{
                      height: `${meterState.leftPct}%`,
                      background: `linear-gradient(to top, ${theme.accentPrimary}, ${theme.accentSecondary})`,
                    }}
                  />
                </div>
                <span className="font-mono text-[10px] text-[var(--text-muted)]">L</span>
              </div>
              <div className="flex flex-col items-center gap-1 h-full">
                <div className="relative w-2 flex-1 rounded-full bg-[var(--bg-elevated)] overflow-hidden">
                  <div
                    className="absolute bottom-0 inset-x-0 rounded-full transition-[height] duration-75"
                    style={{
                      height: `${meterState.rightPct}%`,
                      background: `linear-gradient(to top, ${theme.accentPrimary}, ${theme.accentSecondary})`,
                    }}
                  />
                </div>
                <span className="font-mono text-[10px] text-[var(--text-muted)]">R</span>
              </div>
            </div>
          </div>

          {/* Transport Bar */}
          <div className="flex flex-wrap items-center justify-between gap-3 pt-1 min-w-0">
            <div className="flex flex-wrap items-center gap-2 sm:gap-2.5 min-w-0">
              <button
                type="button"
                onClick={onTogglePlay}
                className="inline-flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-semibold bg-[var(--play-btn-bg)] text-[var(--play-btn-text)] hover:opacity-90 transition-opacity whitespace-nowrap shrink-0 cursor-pointer"
              >
                {isPlaying ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4" />}
                <span>{isPlaying ? 'Pause' : 'Play'}</span>
              </button>

              <button
                type="button"
                onClick={onRestart}
                title="Back to start"
                className="p-2 rounded-lg bg-[var(--bg-elevated)] text-[var(--text-primary)] border border-[var(--border-subtle)] hover:border-[var(--border-strong)] transition-colors shrink-0 cursor-pointer"
              >
                <RotateCcw className="w-4 h-4" />
              </button>

              <button
                type="button"
                onClick={onToggleLoop}
                className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-medium border transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  loopEnabled
                    ? 'bg-[var(--accent-primary-soft)] border-[var(--accent-primary)] text-[var(--text-primary)]'
                    : 'bg-[var(--bg-elevated)] border-[var(--border-subtle)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                }`}
              >
                <Repeat className="w-3.5 h-3.5" />
                <span>Repeat Song</span>
              </button>

              <div className="font-mono text-xs md:text-sm tabular-nums text-[var(--text-primary)] pl-1 sm:pl-2 whitespace-nowrap">
                <span>{formatTime(currentTime)}</span>
                <span className="text-[var(--text-muted)] mx-1.5">/</span>
                <span className="text-[var(--text-secondary)]">{formatTime(trackInfo.duration)}</span>
              </div>
            </div>

            <button
              type="button"
              onClick={onToggleCompare}
              className={`inline-flex items-center gap-2 px-3.5 py-2 rounded-lg text-xs font-semibold border transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                compareOriginal
                  ? 'bg-[var(--accent-secondary-soft)] border-[var(--accent-secondary)] text-[var(--text-primary)]'
                  : 'bg-[var(--bg-elevated)] border-[var(--border-subtle)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:border-[var(--border-strong)]'
              }`}
            >
              <ArrowLeftRight className="w-3.5 h-3.5 shrink-0" />
              <span>{compareOriginal ? 'Hearing Original' : 'Compare Original'}</span>
            </button>
          </div>
        </div>
      )}
    </section>
  );
};
