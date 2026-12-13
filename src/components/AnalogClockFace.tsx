import React from 'react';
import { Heart } from 'lucide-react';
import type { ThemeId } from '../types/study';

interface AnalogClockFaceProps {
  totalSeconds: number;
  remainingSeconds: number;
  modeLabel?: string;
  formattedTime: string;
  isStopwatch?: boolean;
  theme: ThemeId;
  size?: number;
  fluid?: boolean;
}

export const AnalogClockFace: React.FC<AnalogClockFaceProps> = ({
  totalSeconds,
  remainingSeconds,
  modeLabel,
  formattedTime,
  isStopwatch = false,
  theme,
  size = 200,
  fluid = false,
}) => {
  const safeTotal = Math.max(1, totalSeconds);
  const progressFraction = isStopwatch
    ? ((remainingSeconds % 60) / 60)
    : Math.max(0, Math.min(1, remainingSeconds / safeTotal));

  const secs = remainingSeconds % 60;
  const mins = (remainingSeconds % 3600) / 60;
  const hrs = (remainingSeconds / 3600) % 12;

  const secAngle = secs * 6;
  const minAngle = mins * 6;
  const hrAngle = hrs * 30;

  const r = 84;
  const circ = 2 * Math.PI * r;
  const dashOffset = circ * (1 - progressFraction);

  const ticks = Array.from({ length: 12 }, (_, i) => i * 30);

  return (
    <div
      data-testid="analog-clock-face"
      className={`relative inline-flex flex-col items-center justify-center select-none ${
        fluid ? 'w-full h-full' : ''
      }`}
      style={fluid ? undefined : { width: size, height: size }}
    >
      <svg
        viewBox="0 0 200 200"
        className="w-full h-full overflow-visible"
        role="img"
        aria-label={`Analog clock showing ${formattedTime}`}
      >
        {/* Calm Matte Dial Surface */}
        <circle
          cx="100"
          cy="100"
          r="92"
          fill="var(--bg-surface)"
          stroke="var(--border-hairline)"
          strokeWidth="1.5"
        />

        {/* Progress Ring Track */}
        <circle
          cx="100"
          cy="100"
          r={r}
          fill="none"
          stroke="var(--bg-subtle)"
          strokeWidth="5"
        />

        {/* Active Progress Arc */}
        <circle
          cx="100"
          cy="100"
          r={r}
          fill="none"
          stroke="var(--accent)"
          strokeWidth="5"
          strokeLinecap="round"
          strokeDasharray={circ}
          strokeDashoffset={dashOffset}
          transform="rotate(-90 100 100)"
          style={{ transition: 'stroke-dashoffset 0.35s linear' }}
        />

        {/* Hour Ticks */}
        {ticks.map((deg) => (
          <line
            key={deg}
            x1="100"
            y1="22"
            x2="100"
            y2={deg % 90 === 0 ? '30' : '26'}
            stroke="var(--text-muted)"
            strokeOpacity={deg % 90 === 0 ? '0.75' : '0.4'}
            strokeWidth={deg % 90 === 0 ? '2' : '1.25'}
            strokeLinecap="round"
            transform={`rotate(${deg} 100 100)`}
          />
        ))}

        {/* Hour Hand */}
        <line
          x1="100"
          y1="100"
          x2="100"
          y2="56"
          stroke="var(--text-primary)"
          strokeWidth="3.5"
          strokeLinecap="round"
          transform={`rotate(${hrAngle} 100 100)`}
        />

        {/* Minute Hand */}
        <line
          x1="100"
          y1="100"
          x2="100"
          y2="40"
          stroke="var(--text-secondary)"
          strokeWidth="2.5"
          strokeLinecap="round"
          transform={`rotate(${minAngle} 100 100)`}
        />

        {/* Second Hand */}
        <line
          x1="100"
          y1="112"
          x2="100"
          y2="30"
          stroke="var(--accent)"
          strokeWidth="1.75"
          strokeLinecap="round"
          transform={`rotate(${secAngle} 100 100)`}
        />

        {/* Center Pivot */}
        <circle cx="100" cy="100" r="4" fill="var(--accent)" />
        <circle cx="100" cy="100" r="1.75" fill="var(--bg-canvas)" />
      </svg>

      {/* Center Digital Sub-Readout & Romantic Heart Crest */}
      <div className="absolute inset-0 flex flex-col items-center justify-end pb-[12%] pointer-events-none">
        {theme === 'romantic' && (
          <Heart className="w-3 h-3 sm:w-3.5 sm:h-3.5 ds-accent-text fill-current mb-0.5 opacity-85" />
        )}
        <span className="px-2 py-0.5 rounded-full ds-elevated text-[11px] sm:text-xs font-mono font-bold tabular-nums ds-text">
          {formattedTime}
        </span>
        {modeLabel && (
          <span className="text-[8px] sm:text-[9px] font-medium ds-text-muted mt-0.5">
            {modeLabel}
          </span>
        )}
      </div>
    </div>
  );
};
