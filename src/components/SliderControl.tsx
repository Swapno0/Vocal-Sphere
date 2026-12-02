import React from 'react';

interface SliderControlProps {
  label: string;
  hint?: string;
  value: number;
  min: number;
  max: number;
  step: number;
  defaultValue?: number;
  displayValue: string;
  accent?: 'teal' | 'amber' | 'neutral';
  bipolar?: boolean;
  onChange: (value: number) => void;
}

export const SliderControl: React.FC<SliderControlProps> = ({
  label,
  hint,
  value,
  min,
  max,
  step,
  defaultValue,
  displayValue,
  accent = 'teal',
  bipolar = false,
  onChange,
}) => {
  const pct = ((value - min) / (max - min)) * 100;
  const zeroPct = ((0 - min) / (max - min)) * 100;

  const fillColor =
    accent === 'amber' ? '#f59e0b' : accent === 'teal' ? '#14b8a6' : '#94a3b8';

  const fillStyle: React.CSSProperties = bipolar
    ? {
        left: `${Math.min(zeroPct, pct)}%`,
        width: `${Math.abs(pct - zeroPct)}%`,
        backgroundColor: fillColor,
      }
    : {
        left: '0%',
        width: `${pct}%`,
        backgroundColor: fillColor,
      };

  const handleReset = () => {
    if (defaultValue !== undefined) {
      onChange(defaultValue);
    }
  };

  return (
    <div className="space-y-1.5">
      <div className="flex items-baseline justify-between gap-4">
        <div className="min-w-0">
          <label
            onDoubleClick={handleReset}
            title={defaultValue !== undefined ? 'Double-click to reset' : undefined}
            className="text-sm font-medium text-[#E2E8F0] select-none cursor-default"
          >
            {label}
          </label>
          {hint && <p className="text-xs text-[#7B879B] leading-snug mt-0.5">{hint}</p>}
        </div>
        <div className="flex items-center gap-2 shrink-0">
          <span
            className={`font-mono text-xs tabular-nums ${
              accent === 'amber'
                ? 'text-amber-400'
                : accent === 'teal'
                ? 'text-teal-300'
                : 'text-slate-300'
            }`}
          >
            {displayValue}
          </span>
          {defaultValue !== undefined && Math.abs(value - defaultValue) > step * 0.5 && (
            <button
              type="button"
              onClick={handleReset}
              className="text-[11px] text-[#7B879B] hover:text-[#E2E8F0] transition-colors whitespace-nowrap"
              title="Reset slider"
            >
              Reset
            </button>
          )}
        </div>
      </div>

      <div className="relative flex items-center h-7">
        {/* Track background */}
        <div className="absolute inset-x-0 h-1.5 rounded-full bg-[#242B38] pointer-events-none overflow-hidden">
          <div className="absolute top-0 bottom-0 rounded-full transition-[width,left] duration-75" style={fillStyle} />
        </div>
        {bipolar && (
          <div
            className="absolute top-1/2 -translate-y-1/2 w-px h-3 bg-[#475569] pointer-events-none"
            style={{ left: `${zeroPct}%` }}
          />
        )}
        <input
          type="range"
          min={min}
          max={max}
          step={step}
          value={value}
          onChange={(e) => onChange(parseFloat(e.target.value))}
          onDoubleClick={handleReset}
          aria-label={label}
          className="console-slider relative z-10"
        />
      </div>
    </div>
  );
};
