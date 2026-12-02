import React from 'react';
import { AudioSettings, REVERB_SPACE_META, ReverbSpace } from '../types/audio';
import { ThemeTokens } from '../types/theme';
import { SliderControl } from './SliderControl';

interface ReverbPanelProps {
  settings: AudioSettings;
  theme: ThemeTokens;
  onChange: (patch: Partial<AudioSettings>) => void;
}

const SPACES: ReverbSpace[] = [
  'studio-room',
  'concert-hall',
  'cathedral',
  'warm-plate',
  'dreamy-space',
];

export const ReverbPanel: React.FC<ReverbPanelProps> = ({ settings, theme, onChange }) => {
  const handleSpaceChange = (space: ReverbSpace) => {
    const meta = REVERB_SPACE_META[space];
    onChange({
      spaceStyle: space,
      echoLengthSec: meta.defaultLength,
      softenEchoHz: meta.defaultSoftenHz,
      delayBeforeEchoMs: meta.defaultDelayMs,
    });
  };

  const decayNorm = Math.min(1, settings.echoLengthSec / 8.0);
  const wetNorm = settings.reverbAmount / 100;
  const preDelayX = 14 + (settings.delayBeforeEchoMs / 120) * 32;
  const tailEndX = preDelayX + 70 + decayNorm * 195;

  const pathD = `M 10 74 L 10 18 L 14 74 M ${preDelayX} 74 L ${preDelayX + 6} ${
    74 - wetNorm * 52
  } Q ${preDelayX + (tailEndX - preDelayX) * 0.32} ${
    74 - wetNorm * 22
  }, ${tailEndX} 74`;

  return (
    <section className="min-w-0 w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4 sm:p-5 md:p-6 space-y-6 transition-colors">
      <div>
        <h2 className="font-display text-lg font-semibold text-[var(--text-primary)]">
          02. Reverb &amp; Space
        </h2>
        <p className="text-xs text-[var(--text-muted)] mt-0.5">
          Place the voice inside a natural room, concert hall, or dreamy echo space.
        </p>
      </div>

      {/* Space Preset Selector */}
      <div className="space-y-2 min-w-0">
        <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
          <span className="text-xs font-medium text-[var(--text-secondary)]">
            Choose a Room or Space
          </span>
          <span className="text-xs font-medium text-[var(--accent-secondary)]">
            {REVERB_SPACE_META[settings.spaceStyle].hint}
          </span>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
          {SPACES.map((space) => {
            const active = settings.spaceStyle === space;
            return (
              <button
                key={space}
                type="button"
                onClick={() => handleSpaceChange(space)}
                className={`min-w-0 px-3 py-2 rounded-lg text-xs font-medium border text-left transition-colors whitespace-nowrap truncate cursor-pointer ${
                  active
                    ? 'bg-[var(--accent-secondary-soft)] border-[var(--accent-secondary)] text-[var(--text-primary)] font-semibold'
                    : 'bg-[var(--bg-inset)] border-[var(--border-subtle)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:border-[var(--border-strong)]'
                }`}
              >
                {REVERB_SPACE_META[space].label}
              </button>
            );
          })}
        </div>
      </div>

      {/* Live Echo Tail Visualizer */}
      <div className="rounded-lg bg-[var(--bg-inset)] border border-[var(--border-subtle)] p-3.5">
        <div className="flex items-center justify-between text-[11px] text-[var(--text-muted)] mb-1.5 font-mono tabular-nums">
          <span>Dry Voice · Echo Tail Shape</span>
          <span>
            {settings.echoLengthSec.toFixed(1)}s tail · {Math.round(settings.delayBeforeEchoMs)} ms gap
          </span>
        </div>
        <svg viewBox="0 0 320 82" className="w-full h-16 block" aria-hidden="true">
          <line x1="8" y1="74" x2="312" y2="74" stroke={theme.borderSubtle} strokeWidth="1" />
          <path
            d={pathD}
            fill="none"
            stroke={theme.accentSecondary}
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
            opacity={Math.max(0.3, wetNorm)}
          />
          <line
            x1="10"
            y1="16"
            x2="10"
            y2="74"
            stroke={theme.accentPrimary}
            strokeWidth="2.5"
            strokeLinecap="round"
          />
        </svg>
      </div>

      {/* Reverb Controls */}
      <div className="space-y-5">
        <SliderControl
          label="Reverb Amount"
          hint="How much room echo is blended with the voice (0% = dry, 100% = very spacious)."
          value={settings.reverbAmount}
          min={0}
          max={100}
          step={1}
          defaultValue={32}
          displayValue={`${Math.round(settings.reverbAmount)}%`}
          accent="amber"
          onChange={(reverbAmount) => onChange({ reverbAmount })}
        />

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
          <SliderControl
            label="Echo Length"
            hint="How long the reverb tail rings out."
            value={settings.echoLengthSec}
            min={0.4}
            max={8.0}
            step={0.1}
            defaultValue={2.4}
            displayValue={`${settings.echoLengthSec.toFixed(1)} sec`}
            accent="amber"
            onChange={(echoLengthSec) => onChange({ echoLengthSec })}
          />

          <SliderControl
            label="Soften Echo Brightness"
            hint="Lower for warm, mellow reverb; higher for crisp echo."
            value={settings.softenEchoHz}
            min={1800}
            max={14000}
            step={200}
            defaultValue={6800}
            displayValue={`${(settings.softenEchoHz / 1000).toFixed(1)} kHz`}
            accent="amber"
            onChange={(softenEchoHz) => onChange({ softenEchoHz })}
          />

          <SliderControl
            label="Gap Before Echo"
            hint="Tiny pause before reverb starts so words stay clear."
            value={settings.delayBeforeEchoMs}
            min={0}
            max={120}
            step={2}
            defaultValue={22}
            displayValue={`${Math.round(settings.delayBeforeEchoMs)} ms`}
            accent="neutral"
            onChange={(delayBeforeEchoMs) => onChange({ delayBeforeEchoMs })}
          />

          <SliderControl
            label="Stereo Surround Width"
            hint="Spreads the echo across left and right headphones."
            value={settings.stereoWidth}
            min={0}
            max={150}
            step={5}
            defaultValue={110}
            displayValue={`${Math.round(settings.stereoWidth)}%`}
            accent="neutral"
            onChange={(stereoWidth) => onChange({ stereoWidth })}
          />
        </div>
      </div>

      {/* Master Output Volume */}
      <div className="pt-5 border-t border-[var(--border-subtle)]">
        <SliderControl
          label="Final Output Volume"
          hint="Overall loudness of your edited song (built-in safety limiter prevents clipping)."
          value={settings.outputVolumeDb}
          min={-12}
          max={6}
          step={0.5}
          defaultValue={0}
          displayValue={`${settings.outputVolumeDb > 0 ? '+' : ''}${settings.outputVolumeDb.toFixed(1)} dB`}
          accent="neutral"
          bipolar
          onChange={(outputVolumeDb) => onChange({ outputVolumeDb })}
        />
      </div>
    </section>
  );
};
