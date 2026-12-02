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
import { MeterLevels } from '../audio/audioEngine';

interface WaveformStageProps {
  trackInfo: TrackInfo | null;
  peaks: Float32Array | null;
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

  // Animate waveform playhead + live spectrum + stereo level bars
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
        const width = Math.max(300, Math.floor(rect.width * dpr));
        const height = Math.max(120, Math.floor(rect.height * dpr));
        if (canvas.width !== width || canvas.height !== height) {
          canvas.width = width;
          canvas.height = height;
        }

        const ctx = canvas.getContext('2d');
        if (ctx) {
          ctx.clearRect(0, 0, width, height);
          const midY = height * 0.5;
          const progress = trackInfo.duration > 0 ? currentTime / trackInfo.duration : 0;

          // Subtle live frequency glow behind baseline when playing
          if (isPlaying && spectrumRef.current.length > 0) {
            const bins = 40;
            const binW = width / bins;
            for (let b = 0; b < bins; b++) {
              const val = spectrumRef.current[b] / 255;
              const barH = val * height * 0.24;
              ctx.fillStyle = compareOriginal
                ? 'rgba(148, 163, 184, 0.14)'
                : 'rgba(245, 158, 11, 0.14)';
              ctx.fillRect(b * binW, height - barH, Math.max(1, binW - 2 * dpr), barH);
            }
          }

          // Center hairline
          ctx.fillStyle = 'rgba(148, 163, 184, 0.15)';
          ctx.fillRect(0, midY - 0.5, width, dpr * 0.75);

          // Waveform bars
          const barCount = peaks.length;
          const slotW = width / barCount;
          const barW = Math.max(1.5 * dpr, slotW * 0.62);

          for (let i = 0; i < barCount; i++) {
            const x = i * slotW;
            const norm = Math.max(0.04, Math.min(1, peaks[i]));
            const barH = norm * (height * 0.76);
            const barRatio = i / barCount;

            if (barRatio <= progress) {
              ctx.fillStyle = compareOriginal ? '#94A3B8' : '#14B8A6';
            } else {
              ctx.fillStyle = '#2B3445';
            }

            ctx.fillRect(x, midY - barH * 0.5, barW, barH);
          }

          // Playhead needle
          const playX = Math.max(0, Math.min(width - 2 * dpr, progress * width));
          ctx.fillStyle = compareOriginal ? '#E2E8F0' : '#F59E0B';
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
  }, [peaks, trackInfo, isPlaying, currentTime, compareOriginal, getMeters]);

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
      className={`rounded-xl border transition-colors bg-[#12161E] ${
        isDragging ? 'border-teal-400 bg-[#152028]' : 'border-[#222938]'
      }`}
    >
      {!trackInfo ? (
        <div className="p-8 md:p-12 flex flex-col items-center text-center max-w-2xl mx-auto">
          <div className="w-12 h-12 rounded-xl bg-[#1A212E] border border-[#2B3445] flex items-center justify-center mb-5">
            <Music className="w-6 h-6 text-teal-400" />
          </div>
          <h1 className="font-display text-2xl md:text-3xl font-bold text-[#F8FAFC] tracking-tight text-balance">
            Drop a song to isolate the voice and add reverb
          </h1>
          <p className="mt-2.5 text-sm md:text-base text-[#94A3B8] max-w-xl leading-relaxed">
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
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg text-sm font-semibold bg-teal-500 text-[#071513] hover:bg-teal-400 disabled:opacity-50 transition-colors whitespace-nowrap cursor-pointer"
            >
              <Upload className="w-4 h-4" />
              <span>{isLoading ? 'Loading Song...' : 'Choose Song File'}</span>
            </button>
            <button
              type="button"
              onClick={onLoadSample}
              disabled={isLoading}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg text-sm font-medium bg-[#1A212E] text-[#E2E8F0] border border-[#2B3445] hover:bg-[#222A3A] disabled:opacity-50 transition-colors whitespace-nowrap cursor-pointer"
            >
              <Volume2 className="w-4 h-4 text-amber-400" />
              <span>Try Sample Song</span>
            </button>
          </div>
          <p className="mt-4 text-xs text-[#64748B]">
            Your audio stays private on your device and never leaves your browser.
          </p>
        </div>
      ) : (
        <div className="p-5 md:p-6 space-y-5">
          {/* Header Metadata Row (Clean Unboxed Typography) */}
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div className="min-w-0">
              <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
                <h2 className="font-display text-base md:text-lg font-semibold text-[#F8FAFC] truncate max-w-md">
                  {trackInfo.name}
                </h2>
                <div className="flex items-center gap-2 text-xs text-[#8C98AB] font-mono tabular-nums">
                  <span>{(trackInfo.sampleRate / 1000).toFixed(1)} kHz</span>
                  <span aria-hidden="true">·</span>
                  <span>{trackInfo.channels > 1 ? 'Stereo' : 'Mono'}</span>
                  <span aria-hidden="true">·</span>
                  <span>{formatTime(trackInfo.duration)}</span>
                  {playbackSpeed !== 1 && (
                    <>
                      <span aria-hidden="true">·</span>
                      <span className="text-amber-400">{playbackSpeed.toFixed(2)}× speed</span>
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
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium bg-[#1A212E] text-[#CBD5E1] border border-[#2B3445] hover:bg-[#222A3A] hover:text-white transition-colors whitespace-nowrap cursor-pointer"
              >
                <Upload className="w-3.5 h-3.5" />
                <span>Change Song</span>
              </button>
            </div>
          </div>

          {/* Interactive Waveform Canvas + Stereo Level Meters */}
          <div className="flex items-stretch gap-4">
            <div className="relative flex-1 h-32 md:h-36 rounded-lg bg-[#0B0D11] border border-[#1E2430] overflow-hidden">
              <canvas
                ref={canvasRef}
                onClick={handleCanvasClick}
                title="Click anywhere on the waveform to jump to that part of the song"
                className="w-full h-full cursor-pointer block"
              />
              {compareOriginal && (
                <div className="absolute top-2.5 left-3 text-xs font-medium text-[#E2E8F0] bg-[#1E2533]/90 border border-[#334155] rounded px-2 py-0.5 pointer-events-none">
                  Listening to Original Song (Unedited)
                </div>
              )}
            </div>

            {/* Dual Stereo Output Level Bars */}
            <div
              className="hidden sm:flex items-center gap-1.5 px-2.5 py-2 rounded-lg bg-[#0B0D11] border border-[#1E2430]"
              title="Live output loudness"
            >
              <div className="flex flex-col items-center gap-1 h-full">
                <div className="relative w-2 flex-1 rounded-full bg-[#1E2533] overflow-hidden">
                  <div
                    className="absolute bottom-0 inset-x-0 rounded-full bg-gradient-to-t from-teal-500 via-teal-400 to-amber-400 transition-[height] duration-75"
                    style={{ height: `${meterState.leftPct}%` }}
                  />
                </div>
                <span className="font-mono text-[10px] text-[#64748B]">L</span>
              </div>
              <div className="flex flex-col items-center gap-1 h-full">
                <div className="relative w-2 flex-1 rounded-full bg-[#1E2533] overflow-hidden">
                  <div
                    className="absolute bottom-0 inset-x-0 rounded-full bg-gradient-to-t from-teal-500 via-teal-400 to-amber-400 transition-[height] duration-75"
                    style={{ height: `${meterState.rightPct}%` }}
                  />
                </div>
                <span className="font-mono text-[10px] text-[#64748B]">R</span>
              </div>
            </div>
          </div>

          {/* Transport Bar */}
          <div className="flex flex-wrap items-center justify-between gap-4 pt-1">
            <div className="flex items-center gap-2.5">
              <button
                type="button"
                onClick={onTogglePlay}
                className="inline-flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-semibold bg-[#F8FAFC] text-[#0B0D11] hover:bg-teal-400 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                {isPlaying ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4" />}
                <span>{isPlaying ? 'Pause' : 'Play'}</span>
              </button>

              <button
                type="button"
                onClick={onRestart}
                title="Back to start"
                className="p-2 rounded-lg bg-[#1A212E] text-[#CBD5E1] border border-[#2B3445] hover:bg-[#232C3D] hover:text-white transition-colors cursor-pointer"
              >
                <RotateCcw className="w-4 h-4" />
              </button>

              <button
                type="button"
                onClick={onToggleLoop}
                className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-medium border transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  loopEnabled
                    ? 'bg-teal-500/15 border-teal-500/50 text-teal-300'
                    : 'bg-[#1A212E] border-[#2B3445] text-[#94A3B8] hover:text-[#E2E8F0]'
                }`}
              >
                <Repeat className="w-3.5 h-3.5" />
                <span>Repeat Song</span>
              </button>

              <div className="font-mono text-xs md:text-sm tabular-nums text-[#CBD5E1] pl-2">
                <span>{formatTime(currentTime)}</span>
                <span className="text-[#475569] mx-1.5">/</span>
                <span className="text-[#7B879B]">{formatTime(trackInfo.duration)}</span>
              </div>
            </div>

            <button
              type="button"
              onClick={onToggleCompare}
              className={`inline-flex items-center gap-2 px-3.5 py-2 rounded-lg text-xs font-semibold border transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                compareOriginal
                  ? 'bg-amber-500/15 border-amber-400/60 text-amber-300'
                  : 'bg-[#1A212E] border-[#2B3445] text-[#CBD5E1] hover:bg-[#232C3D] hover:text-white'
              }`}
            >
              <ArrowLeftRight className="w-3.5 h-3.5" />
              <span>{compareOriginal ? 'Hearing Original — Switch to Edited' : 'Compare Original'}</span>
            </button>
          </div>
        </div>
      )}
    </section>
  );
};
