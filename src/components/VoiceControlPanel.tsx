import React, { useState } from 'react';
import { ChevronDown, ChevronUp } from 'lucide-react';
import { AudioSettings, SoundMode } from '../types/audio';
import { SliderControl } from './SliderControl';

interface VoiceControlPanelProps {
  settings: AudioSettings;
  onChange: (patch: Partial<AudioSettings>) => void;
}

const SOUND_MODES: Array<{
  id: SoundMode;
  label: string;
  defaultRemoval: number;
  defaultCleanup: number;
}> = [
  { id: 'vocals-only', label: 'Vocals Only', defaultRemoval: 100, defaultCleanup: 72 },
  { id: 'balanced', label: 'Balanced Voice', defaultRemoval: 72, defaultCleanup: 45 },
  { id: 'full', label: 'Full Song', defaultRemoval: 0, defaultCleanup: 0 },
  { id: 'karaoke', label: 'Music Only', defaultRemoval: 90, defaultCleanup: 40 },
];

export const VoiceControlPanel: React.FC<VoiceControlPanelProps> = ({ settings, onChange }) => {
  const [showRangeTune, setShowRangeTune] = useState(false);

  const isKaraoke = settings.soundMode === 'karaoke';

  const handleModeClick = (mode: SoundMode, defaultRemoval: number, defaultCleanup: number) => {
    onChange({
      soundMode: mode,
      musicRemoval: defaultRemoval,
      bleedCleanup: defaultCleanup,
      voiceVolumeDb: mode === 'vocals-only' ? 2.5 : mode === 'balanced' ? 1.5 : 0,
      lowCutHz: mode === 'vocals-only' ? 145 : mode === 'karaoke' ? 40 : 120,
      highCutHz: mode === 'vocals-only' ? 9200 : 13500,
    });
  };

  const formatPitch = (val: number) => {
    if (Math.abs(val) < 0.05) return 'Normal (0)';
    return val > 0 ? `+${val.toFixed(1)} Higher` : `${val.toFixed(1)} Deeper`;
  };

  const formatDb = (val: number) => {
    if (Math.abs(val) < 0.05) return '0.0 dB';
    return `${val > 0 ? '+' : ''}${val.toFixed(1)} dB`;
  };

  return (
    <section className="min-w-0 w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4 sm:p-5 md:p-6 space-y-6 transition-colors">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <div className="min-w-0">
          <h2 className="font-display text-lg font-semibold text-[var(--text-primary)]">
            01. Voice &amp; Background Music
          </h2>
          <p className="text-xs text-[var(--text-muted)] mt-0.5">
            Remove instruments to hear the singer clearly, or adjust voice pitch and tone.
          </p>
        </div>
      </div>

      {/* Sound Mode Segmented Control */}
      <div className="space-y-2 min-w-0">
        <span className="text-xs font-medium text-[var(--text-secondary)]">Quick Sound Mode</span>
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5 p-1 rounded-lg bg-[var(--bg-inset)] border border-[var(--border-subtle)]">
          {SOUND_MODES.map((m) => {
            const active = settings.soundMode === m.id;
            return (
              <button
                key={m.id}
                type="button"
                onClick={() => handleModeClick(m.id, m.defaultRemoval, m.defaultCleanup)}
                className={`min-w-0 px-2.5 py-2 rounded-md text-xs font-medium transition-colors whitespace-nowrap truncate cursor-pointer ${
                  active
                    ? 'bg-[var(--accent-primary)] text-[var(--accent-primary-text)] font-semibold'
                    : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-elevated)]'
                }`}
              >
                {m.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* Primary Voice & Removal Sliders */}
      <div className="space-y-5">
        <SliderControl
          label={isKaraoke ? 'Remove Singer Voice' : 'Remove Background Music'}
          hint={
            isKaraoke
              ? 'Slide right to fade out the singer and keep the instruments.'
              : 'Slide to 100% to strip away stereo instruments while keeping the singer.'
          }
          value={settings.musicRemoval}
          min={0}
          max={100}
          step={1}
          defaultValue={72}
          displayValue={`${Math.round(settings.musicRemoval)}%`}
          accent="teal"
          onChange={(musicRemoval) => onChange({ musicRemoval })}
        />

        {!isKaraoke && (
          <SliderControl
            label="Clean Up Quiet Background Bleed"
            hint="Silences stubborn faint instruments and background noise between singing lines."
            value={settings.bleedCleanup}
            min={0}
            max={100}
            step={1}
            defaultValue={45}
            displayValue={`${Math.round(settings.bleedCleanup)}%`}
            accent="teal"
            onChange={(bleedCleanup) => onChange({ bleedCleanup })}
          />
        )}

        {!isKaraoke && (
          <SliderControl
            label="Singer Voice Volume"
            hint="Make the isolated vocals louder or softer in the mix."
            value={settings.voiceVolumeDb}
            min={-12}
            max={12}
            step={0.5}
            defaultValue={1.5}
            displayValue={formatDb(settings.voiceVolumeDb)}
            accent="teal"
            bipolar
            onChange={(voiceVolumeDb) => onChange({ voiceVolumeDb })}
          />
        )}

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-5 pt-1">
          <SliderControl
            label="Voice Pitch"
            hint="Deepen or raise the voice without changing song speed."
            value={settings.pitchSemitones}
            min={-6}
            max={6}
            step={0.5}
            defaultValue={0}
            displayValue={formatPitch(settings.pitchSemitones)}
            accent="teal"
            bipolar
            onChange={(pitchSemitones) => onChange({ pitchSemitones })}
          />

          <SliderControl
            label="Song Speed"
            hint="Slow down for a dreamy feel or speed up the tempo."
            value={settings.playbackSpeed}
            min={0.75}
            max={1.25}
            step={0.01}
            defaultValue={1}
            displayValue={`${settings.playbackSpeed.toFixed(2)}×`}
            accent="neutral"
            onChange={(playbackSpeed) => onChange({ playbackSpeed })}
          />
        </div>
      </div>

      {/* Voice Tone & Loudness Shaping */}
      <div className="pt-5 border-t border-[var(--border-subtle)] space-y-4">
        <div className="flex items-baseline justify-between">
          <h3 className="text-sm font-semibold text-[var(--text-primary)]">Shape the Voice</h3>
          <span className="text-xs text-[var(--text-muted)]">Double-click any label to reset</span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-4">
          <SliderControl
            label="Voice Warmth"
            hint="Adds fullness and depth to thin vocals."
            value={settings.voiceWarmthDb}
            min={-8}
            max={8}
            step={0.5}
            defaultValue={0.5}
            displayValue={formatDb(settings.voiceWarmthDb)}
            accent="teal"
            bipolar
            onChange={(voiceWarmthDb) => onChange({ voiceWarmthDb })}
          />

          <SliderControl
            label="Voice Clarity"
            hint="Helps lyrics stand out clearly."
            value={settings.voiceClarityDb}
            min={-8}
            max={8}
            step={0.5}
            defaultValue={2}
            displayValue={formatDb(settings.voiceClarityDb)}
            accent="teal"
            bipolar
            onChange={(voiceClarityDb) => onChange({ voiceClarityDb })}
          />

          <SliderControl
            label="Crisp Air"
            hint="Adds soft brightness and breathiness."
            value={settings.voiceAirDb}
            min={-8}
            max={8}
            step={0.5}
            defaultValue={1}
            displayValue={formatDb(settings.voiceAirDb)}
            accent="teal"
            bipolar
            onChange={(voiceAirDb) => onChange({ voiceAirDb })}
          />

          <SliderControl
            label="Smooth Voice Loudness"
            hint="Evens out quiet whispers and loud notes."
            value={settings.smoothLoudness}
            min={0}
            max={100}
            step={1}
            defaultValue={35}
            displayValue={`${Math.round(settings.smoothLoudness)}%`}
            accent="neutral"
            onChange={(smoothLoudness) => onChange({ smoothLoudness })}
          />
        </div>
      </div>

      {/* Optional Collapsible Range Fine-Tuning */}
      <div className="pt-3 border-t border-[var(--border-subtle)]">
        <button
          type="button"
          onClick={() => setShowRangeTune((v) => !v)}
          className="flex items-center justify-between w-full py-1 text-xs font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)] transition-colors cursor-pointer"
        >
          <span>Fine-Tune Voice Frequency Range (Optional)</span>
          {showRangeTune ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
        </button>

        {showRangeTune && (
          <div className="mt-4 grid grid-cols-1 sm:grid-cols-2 gap-5">
            <SliderControl
              label="Trim Low Bass Rumble"
              hint="Cuts deep kick drums below the singer's voice."
              value={settings.lowCutHz}
              min={40}
              max={320}
              step={5}
              defaultValue={120}
              displayValue={`${Math.round(settings.lowCutHz)} Hz`}
              accent="neutral"
              onChange={(lowCutHz) => onChange({ lowCutHz })}
            />
            <SliderControl
              label="Trim Sharp High Hiss"
              hint="Softens harsh cymbals or hiss above the voice."
              value={settings.highCutHz}
              min={5000}
              max={18000}
              step={250}
              defaultValue={13500}
              displayValue={`${(settings.highCutHz / 1000).toFixed(1)} kHz`}
              accent="neutral"
              onChange={(highCutHz) => onChange({ highCutHz })}
            />
          </div>
        )}
      </div>
    </section>
  );
};
