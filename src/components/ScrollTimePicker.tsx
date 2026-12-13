import React, { useEffect, useMemo, useRef } from 'react';

interface ScrollDrumProps {
  values: number[];
  value: number;
  unitLabel: string;
  ariaLabel: string;
  disabled?: boolean;
  compact?: boolean;
  onChange: (next: number) => void;
}

const ScrollDrum: React.FC<ScrollDrumProps> = ({
  values,
  value,
  unitLabel,
  ariaLabel,
  disabled = false,
  compact = false,
  onChange,
}) => {
  const listRef = useRef<HTMLDivElement | null>(null);
  const programmaticRef = useRef(false);
  const scrollTimerRef = useRef<number | null>(null);

  const itemHeight = compact ? 32 : 36;
  const visibleRows = compact ? 3 : 5;
  const padRows = Math.floor(visibleRows / 2);
  const containerHeight = itemHeight * visibleRows;

  useEffect(() => {
    const el = listRef.current;
    if (!el) return;
    const idx = Math.max(0, values.indexOf(value));
    const targetTop = idx * itemHeight;
    if (Math.abs(el.scrollTop - targetTop) > 2) {
      programmaticRef.current = true;
      el.scrollTo({ top: targetTop, behavior: 'auto' });
      window.setTimeout(() => {
        programmaticRef.current = false;
      }, 80);
    }
  }, [value, values, itemHeight]);

  useEffect(() => {
    return () => {
      if (scrollTimerRef.current) {
        window.clearTimeout(scrollTimerRef.current);
      }
    };
  }, []);

  const commitScrollIndex = (el: HTMLDivElement) => {
    const idx = Math.max(0, Math.min(values.length - 1, Math.round(el.scrollTop / itemHeight)));
    const nextVal = values[idx];
    if (nextVal !== undefined && nextVal !== value) {
      onChange(nextVal);
    }
  };

  const handleScroll = () => {
    if (disabled || programmaticRef.current) return;
    const el = listRef.current;
    if (!el) return;
    commitScrollIndex(el);
    if (scrollTimerRef.current) window.clearTimeout(scrollTimerRef.current);
    scrollTimerRef.current = window.setTimeout(() => {
      if (!listRef.current) return;
      const idx = Math.max(
        0,
        Math.min(values.length - 1, Math.round(listRef.current.scrollTop / itemHeight))
      );
      programmaticRef.current = true;
      listRef.current.scrollTo({ top: idx * itemHeight, behavior: 'smooth' });
      window.setTimeout(() => {
        programmaticRef.current = false;
      }, 120);
    }, 90);
  };

  const handleSelectIndex = (idx: number) => {
    if (disabled) return;
    const clamped = Math.max(0, Math.min(values.length - 1, idx));
    const el = listRef.current;
    if (el) {
      programmaticRef.current = true;
      el.scrollTo({ top: clamped * itemHeight, behavior: 'smooth' });
      window.setTimeout(() => {
        programmaticRef.current = false;
      }, 160);
    }
    onChange(values[clamped]);
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (disabled) return;
    const idx = Math.max(0, values.indexOf(value));
    if (e.key === 'ArrowUp') {
      e.preventDefault();
      handleSelectIndex(idx - 1);
    } else if (e.key === 'ArrowDown') {
      e.preventDefault();
      handleSelectIndex(idx + 1);
    }
  };

  return (
    <div className="flex flex-col items-center gap-1">
      <div
        className={`relative rounded-2xl border ds-border ds-surface overflow-hidden select-none ${
          compact ? 'w-14 sm:w-16' : 'w-16 sm:w-20'
        } ${disabled ? 'opacity-45 pointer-events-none' : ''}`}
        style={{ height: `${containerHeight}px` }}
      >
        <div
          aria-hidden="true"
          className="pointer-events-none absolute left-1 right-1 rounded-xl ds-accent-soft z-10"
          style={{
            top: `${padRows * itemHeight}px`,
            height: `${itemHeight}px`,
          }}
        />

        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 top-0 z-20"
          style={{
            height: `${padRows * itemHeight}px`,
            background: 'linear-gradient(to bottom, var(--bg-surface) 10%, transparent 100%)',
          }}
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 bottom-0 z-20"
          style={{
            height: `${padRows * itemHeight}px`,
            background: 'linear-gradient(to top, var(--bg-surface) 10%, transparent 100%)',
          }}
        />

        <div
          ref={listRef}
          role="spinbutton"
          tabIndex={disabled ? -1 : 0}
          aria-label={ariaLabel}
          aria-valuenow={value}
          aria-valuemin={values[0]}
          aria-valuemax={values[values.length - 1]}
          onScroll={handleScroll}
          onKeyDown={handleKeyDown}
          className="h-full w-full overflow-y-auto snap-y snap-mandatory ds-no-scrollbar focus:outline-none relative z-10"
        >
          <div style={{ height: `${padRows * itemHeight}px` }} />
          {values.map((v, idx) => {
            const active = v === value;
            return (
              <button
                key={v}
                type="button"
                tabIndex={-1}
                onClick={() => handleSelectIndex(idx)}
                style={{ height: `${itemHeight}px` }}
                className={`w-full snap-center flex items-center justify-center font-mono tabular-nums transition-all ${
                  active
                    ? compact
                      ? 'text-base font-bold ds-text'
                      : 'text-lg sm:text-xl font-bold ds-text'
                    : compact
                    ? 'text-xs ds-text-muted opacity-70 hover:opacity-100'
                    : 'text-xs sm:text-sm ds-text-muted opacity-70 hover:opacity-100'
                }`}
              >
                {String(v).padStart(2, '0')}
              </button>
            );
          })}
          <div style={{ height: `${padRows * itemHeight}px` }} />
        </div>
      </div>

      <span className="text-[11px] font-medium ds-text-muted">{unitLabel}</span>
    </div>
  );
};

interface ScrollTimePickerProps {
  showHours?: boolean;
  hoursValue?: number;
  hoursMax?: number;
  hoursLabel?: string;
  primaryValue: number;
  secondaryValue: number;
  primaryMax?: number;
  secondaryMax?: number;
  primaryLabel?: string;
  secondaryLabel?: string;
  compact?: boolean;
  disabled?: boolean;
  ariaLabelPrefix?: string;
  onChange: (primary: number, secondary: number) => void;
  onChangeHMS?: (hours: number, minutes: number, seconds: number) => void;
}

export const ScrollTimePicker: React.FC<ScrollTimePickerProps> = ({
  showHours = false,
  hoursValue = 0,
  hoursMax = 23,
  hoursLabel = 'hr',
  primaryValue,
  secondaryValue,
  primaryMax = 59,
  secondaryMax = 59,
  primaryLabel = 'min',
  secondaryLabel = 'sec',
  compact = false,
  disabled = false,
  ariaLabelPrefix = 'Timer',
  onChange,
  onChangeHMS,
}) => {
  const hoursValues = useMemo(
    () => Array.from({ length: hoursMax + 1 }, (_, i) => i),
    [hoursMax]
  );
  const primaryValues = useMemo(
    () => Array.from({ length: primaryMax + 1 }, (_, i) => i),
    [primaryMax]
  );
  const secondaryValues = useMemo(
    () => Array.from({ length: secondaryMax + 1 }, (_, i) => i),
    [secondaryMax]
  );

  const clampedH = Math.max(0, Math.min(hoursMax, hoursValue));
  const clampedM = Math.max(0, Math.min(primaryMax, primaryValue));
  const clampedS = Math.max(0, Math.min(secondaryMax, secondaryValue));

  const emit = (h: number, m: number, s: number) => {
    if (onChangeHMS) {
      onChangeHMS(h, m, s);
    } else {
      onChange(m, s);
    }
  };

  return (
    <div
      data-testid="scroll-time-picker"
      className="inline-flex items-center gap-1.5 sm:gap-2.5"
    >
      {showHours && (
        <>
          <ScrollDrum
            values={hoursValues}
            value={clampedH}
            unitLabel={hoursLabel}
            ariaLabel={`${ariaLabelPrefix} ${hoursLabel}`}
            compact={compact}
            disabled={disabled}
            onChange={(nextH) => emit(nextH, clampedM, clampedS)}
          />
          <span
            aria-hidden="true"
            className={`font-mono font-bold ds-text-muted pb-5 ${
              compact ? 'text-base' : 'text-xl sm:text-2xl'
            }`}
          >
            :
          </span>
        </>
      )}

      <ScrollDrum
        values={primaryValues}
        value={clampedM}
        unitLabel={primaryLabel}
        ariaLabel={`${ariaLabelPrefix} ${primaryLabel}`}
        compact={compact}
        disabled={disabled}
        onChange={(nextM) => emit(clampedH, nextM, clampedS)}
      />

      <span
        aria-hidden="true"
        className={`font-mono font-bold ds-text-muted pb-5 ${
          compact ? 'text-base' : 'text-xl sm:text-2xl'
        }`}
      >
        :
      </span>

      <ScrollDrum
        values={secondaryValues}
        value={clampedS}
        unitLabel={secondaryLabel}
        ariaLabel={`${ariaLabelPrefix} ${secondaryLabel}`}
        compact={compact}
        disabled={disabled}
        onChange={(nextS) => emit(clampedH, clampedM, nextS)}
      />
    </div>
  );
};
