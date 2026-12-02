import React, { useCallback, useEffect, useRef, useState } from 'react';
import { AudioStudioEngine } from './audio/audioEngine';
import {
  AudioSettings,
  DEFAULT_AUDIO_SETTINGS,
  QUICK_MOOD_PRESETS,
  QuickMoodPreset,
  TrackInfo,
} from './types/audio';
import { getThemeTokens, ThemeId } from './types/theme';
import { TopBar } from './components/TopBar';
import { ThemePicker } from './components/ThemePicker';
import { WaveformStage } from './components/WaveformStage';
import { VoiceControlPanel } from './components/VoiceControlPanel';
import { ReverbPanel } from './components/ReverbPanel';
import { ExportModal } from './components/ExportModal';

const THEME_STORAGE_KEY = 'vocalsphere-ui-theme';

export default function App() {
  const engineRef = useRef<AudioStudioEngine | null>(null);
  if (!engineRef.current) {
    engineRef.current = new AudioStudioEngine();
  }
  const engine = engineRef.current;

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const presetsSectionRef = useRef<HTMLElement | null>(null);

  const [themeId, setThemeId] = useState<ThemeId>(() => {
    try {
      const saved = localStorage.getItem(THEME_STORAGE_KEY) as ThemeId | null;
      if (saved && ['dark', 'rainy', 'cute', 'love', 'hot', 'cool'].includes(saved)) {
        return saved;
      }
    } catch {
      // Ignore storage failures
    }
    return 'dark';
  });

  const activeTheme = getThemeTokens(themeId);

  const [trackInfo, setTrackInfo] = useState<TrackInfo | null>(null);
  const [peaks, setPeaks] = useState<Float32Array | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const [settings, setSettings] = useState<AudioSettings>(DEFAULT_AUDIO_SETTINGS);
  const [activeMoodId, setActiveMoodId] = useState<string | null>(null);
  const [compareOriginal, setCompareOriginal] = useState(false);
  const [isPlaying, setIsPlaying] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [loopEnabled, setLoopEnabled] = useState(false);
  const [isExportOpen, setIsExportOpen] = useState(false);

  // Apply purely visual theme CSS tokens to root document
  useEffect(() => {
    const root = document.documentElement;
    root.style.colorScheme = activeTheme.colorScheme;
    root.style.setProperty('--bg-canvas', activeTheme.bgCanvas);
    root.style.setProperty('--bg-header', activeTheme.bgHeader);
    root.style.setProperty('--bg-surface', activeTheme.bgSurface);
    root.style.setProperty('--bg-surface-hover', activeTheme.bgSurfaceHover);
    root.style.setProperty('--bg-inset', activeTheme.bgInset);
    root.style.setProperty('--bg-elevated', activeTheme.bgElevated);
    root.style.setProperty('--border-subtle', activeTheme.borderSubtle);
    root.style.setProperty('--border-strong', activeTheme.borderStrong);
    root.style.setProperty('--text-primary', activeTheme.textPrimary);
    root.style.setProperty('--text-secondary', activeTheme.textSecondary);
    root.style.setProperty('--text-muted', activeTheme.textMuted);
    root.style.setProperty('--accent-primary', activeTheme.accentPrimary);
    root.style.setProperty('--accent-primary-hover', activeTheme.accentPrimaryHover);
    root.style.setProperty('--accent-primary-text', activeTheme.accentPrimaryText);
    root.style.setProperty('--accent-primary-soft', activeTheme.accentPrimarySoft);
    root.style.setProperty('--accent-secondary', activeTheme.accentSecondary);
    root.style.setProperty('--accent-secondary-soft', activeTheme.accentSecondarySoft);
    root.style.setProperty('--play-btn-bg', activeTheme.playBtnBg);
    root.style.setProperty('--play-btn-text', activeTheme.playBtnText);
    root.style.setProperty('--slider-track', activeTheme.sliderTrack);
    root.style.setProperty('--slider-thumb', activeTheme.sliderThumb);
    root.style.setProperty('--slider-thumb-border', activeTheme.sliderThumbBorder);

    try {
      localStorage.setItem(THEME_STORAGE_KEY, themeId);
    } catch {
      // Ignore storage failures
    }
  }, [activeTheme, themeId]);

  // Sync live DSP graph whenever settings or compareOriginal changes
  useEffect(() => {
    engine.updateSettings(settings, compareOriginal);
  }, [engine, settings, compareOriginal]);

  // Smooth playhead time tracking while audio is playing
  useEffect(() => {
    if (!isPlaying) return;
    let rafId = 0;

    const tick = () => {
      setCurrentTime(engine.getCurrentTime());
      setIsPlaying(engine.getIsPlaying());
      if (engine.getIsPlaying()) {
        rafId = requestAnimationFrame(tick);
      }
    };

    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [engine, isPlaying]);

  const handleTogglePlay = useCallback(async () => {
    if (!trackInfo) return;
    if (engine.getIsPlaying()) {
      engine.pause();
      setIsPlaying(false);
      setCurrentTime(engine.getCurrentTime());
    } else {
      await engine.play(settings, compareOriginal, undefined, () => {
        setIsPlaying(false);
        setCurrentTime(0);
      });
      setIsPlaying(true);
    }
  }, [engine, trackInfo, settings, compareOriginal]);

  // Spacebar play/pause and 'C' compare original shortcuts
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.isContentEditable)
      ) {
        if (target.getAttribute('type') !== 'range') return;
      }
      if (isExportOpen) return;

      if (e.code === 'Space' && trackInfo) {
        e.preventDefault();
        void handleTogglePlay();
      } else if ((e.key === 'c' || e.key === 'C') && trackInfo && !e.metaKey && !e.ctrlKey) {
        setCompareOriginal((v) => !v);
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [handleTogglePlay, isExportOpen, trackInfo]);

  const handleFileSelected = async (file: File) => {
    setIsLoading(true);
    setErrorMsg(null);
    try {
      const decoded = await engine.decodeAudioFile(file);
      setTrackInfo(decoded.info);
      setPeaks(decoded.peaks);
      setCurrentTime(0);
      setIsPlaying(false);
      setLoopEnabled(false);
      engine.setLoop(false, 0, decoded.info.duration);
    } catch {
      setErrorMsg(
        'Could not open that audio file. Please try an MP3, WAV, OGG, FLAC, or M4A song.'
      );
    } finally {
      setIsLoading(false);
    }
  };

  const handleLoadSample = async () => {
    setIsLoading(true);
    setErrorMsg(null);
    try {
      const sample = await engine.loadSampleSong();
      setTrackInfo(sample.info);
      setPeaks(sample.peaks);
      setCurrentTime(0);
      setLoopEnabled(false);
      engine.setLoop(false, 0, sample.info.duration);

      await engine.play(settings, compareOriginal, 0, () => {
        setIsPlaying(false);
        setCurrentTime(0);
      });
      setIsPlaying(true);
    } catch {
      setErrorMsg('Unable to start the browser audio engine. Click Play to retry.');
    } finally {
      setIsLoading(false);
    }
  };

  const handleSettingsPatch = (patch: Partial<AudioSettings>) => {
    setActiveMoodId(null);
    setSettings((prev) => ({ ...prev, ...patch }));
  };

  const handleApplyMood = (preset: QuickMoodPreset) => {
    setActiveMoodId(preset.id);
    setCompareOriginal(false);
    setSettings((prev) => ({ ...prev, ...preset.settings }));
  };

  const handleResetAll = () => {
    setActiveMoodId(null);
    setCompareOriginal(false);
    setSettings(DEFAULT_AUDIO_SETTINGS);
  };

  const handleRestart = () => {
    if (!trackInfo) return;
    engine.seek(0, settings, compareOriginal, () => {
      setIsPlaying(false);
      setCurrentTime(0);
    });
    setCurrentTime(0);
  };

  const handleSeek = (timeSec: number) => {
    if (!trackInfo) return;
    engine.seek(timeSec, settings, compareOriginal, () => {
      setIsPlaying(false);
      setCurrentTime(0);
    });
    setCurrentTime(timeSec);
  };

  const handleToggleLoop = () => {
    if (!trackInfo) return;
    const next = !loopEnabled;
    setLoopEnabled(next);
    engine.setLoop(next, 0, trackInfo.duration);
  };

  const handleOpenPicker = () => {
    fileInputRef.current?.click();
  };

  return (
    <div
      className="min-h-screen w-full overflow-x-hidden flex flex-col bg-[var(--bg-canvas)] text-[var(--text-primary)] transition-colors"
      style={{ backgroundImage: activeTheme.atmosphereCss }}
    >
      <input
        ref={fileInputRef}
        type="file"
        accept="audio/*,.mp3,.wav,.ogg,.flac,.m4a,.aac,.webm"
        className="hidden"
        onChange={(e) => {
          const file = e.target.files?.[0];
          if (file) void handleFileSelected(file);
          e.target.value = '';
        }}
      />

      <TopBar
        hasTrack={Boolean(trackInfo)}
        onTriggerUpload={handleOpenPicker}
        onLoadSample={() => void handleLoadSample()}
        onJumpToPresets={() =>
          presetsSectionRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' })
        }
        onResetAll={handleResetAll}
        onOpenExport={() => {
          if (engine.getIsPlaying()) {
            engine.pause();
            setIsPlaying(false);
          }
          setIsExportOpen(true);
        }}
      />

      <main className="flex-1 max-w-[1360px] w-full min-w-0 mx-auto px-4 sm:px-6 py-4 sm:py-5 space-y-5">
        {/* Visual Look & Theme Bar (purely visual, no audio effect) */}
        <ThemePicker activeTheme={themeId} onSelectTheme={setThemeId} />

        <WaveformStage
          trackInfo={trackInfo}
          peaks={peaks}
          theme={activeTheme}
          isLoading={isLoading}
          errorMsg={errorMsg}
          isPlaying={isPlaying}
          currentTime={currentTime}
          loopEnabled={loopEnabled}
          compareOriginal={compareOriginal}
          playbackSpeed={settings.playbackSpeed}
          getMeters={() => engine.getMeterLevels()}
          onFileSelected={(f) => void handleFileSelected(f)}
          onLoadSample={() => void handleLoadSample()}
          onTogglePlay={() => void handleTogglePlay()}
          onRestart={handleRestart}
          onSeek={handleSeek}
          onToggleLoop={handleToggleLoop}
          onToggleCompare={() => setCompareOriginal((v) => !v)}
          onOpenPicker={handleOpenPicker}
        />

        {/* Quick 1-Click Mood Presets */}
        <section ref={presetsSectionRef} className="space-y-2.5">
          <div className="flex items-baseline justify-between gap-4">
            <h2 className="text-xs font-semibold uppercase tracking-wider text-[var(--text-secondary)]">
              One-Click Starting Styles
            </h2>
            <button
              type="button"
              onClick={handleResetAll}
              className="text-xs text-[var(--text-muted)] hover:text-[var(--text-primary)] transition-colors cursor-pointer"
            >
              Reset all sliders
            </button>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            {QUICK_MOOD_PRESETS.map((preset) => {
              const active = activeMoodId === preset.id;
              return (
                <button
                  key={preset.id}
                  type="button"
                  onClick={() => handleApplyMood(preset)}
                  className={`p-4 rounded-xl border text-left transition-colors cursor-pointer ${
                    active
                      ? 'bg-[var(--accent-primary-soft)] border-[var(--accent-primary)]'
                      : 'bg-[var(--bg-surface)] border-[var(--border-subtle)] hover:border-[var(--border-strong)] hover:bg-[var(--bg-surface-hover)]'
                  }`}
                >
                  <div className="font-display text-sm font-semibold text-[var(--text-primary)]">
                    {preset.label}
                  </div>
                  <p className="text-xs text-[var(--text-secondary)] mt-1 leading-relaxed">
                    {preset.description}
                  </p>
                </button>
              );
            })}
          </div>
        </section>

        {/* Two-Column Console Rack */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 items-start">
          <VoiceControlPanel settings={settings} onChange={handleSettingsPatch} />
          <ReverbPanel settings={settings} theme={activeTheme} onChange={handleSettingsPatch} />
        </div>
      </main>

      <footer className="border-t border-[var(--border-subtle)] py-4 px-6 bg-[var(--bg-header)] transition-colors">
        <div className="max-w-[1360px] mx-auto flex flex-wrap items-center justify-between gap-4 text-xs text-[var(--text-muted)]">
          <span>VocalSphere · Private Browser Audio Editing</span>
          <span>Shortcuts: Space to Play or Pause · C to Compare Original</span>
        </div>
      </footer>

      <ExportModal
        isOpen={isExportOpen}
        trackInfo={trackInfo}
        settings={settings}
        engine={engine}
        onClose={() => setIsExportOpen(false)}
      />
    </div>
  );
}
