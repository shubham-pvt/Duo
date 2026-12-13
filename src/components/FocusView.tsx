import React, { useEffect, useRef, useState } from 'react';
import {
  Check,
  Clock,
  Flag,
  Maximize2,
  Minimize2,
  Pause,
  Play,
  RotateCcw,
  Save,
  Timer,
  Users,
  Volume2,
  Watch,
  X,
} from 'lucide-react';
import type {
  AmbientSoundId,
  ClockStyle,
  CoupleSpace,
  PomodoroMode,
  SharedPomodoroState,
  ThemeId,
} from '../types/study';
import { setAmbientSoundscape } from '../utils/sound';
import {
  SUBJECT_OPTIONS,
  formatDurationClock,
  formatStopwatchMs,
} from '../utils/studyLogic';
import { AnalogClockFace } from './AnalogClockFace';
import { ScrollTimePicker } from './ScrollTimePicker';

interface FocusViewProps {
  currentUserId: string;
  couple: CoupleSpace | null;
  demoPartnerEnabled: boolean;
  clockStyle: ClockStyle;
  theme: ThemeId;
  ambientSound: AmbientSoundId;
  soundEnabled: boolean;
  onChangeAmbientSound: (sound: AmbientSoundId) => void;
  onLogStudySession: (payload: {
    mode: 'pomodoro' | 'stopwatch' | 'duo';
    subject: string;
    durationMinutes: number;
  }) => void;
  onSyncDuoPomodoro: (state: SharedPomodoroState) => void;
  onPomodoroFinish: (mode: PomodoroMode, isDuo: boolean) => void;
}

const TIMER_PRESETS: { label: string; seconds: number }[] = [
  { label: '15 mins', seconds: 15 * 60 },
  { label: '30 mins', seconds: 30 * 60 },
  { label: '45 mins', seconds: 45 * 60 },
  { label: '1 Hour', seconds: 60 * 60 },
];

const AMBIENT_OPTIONS: { id: AmbientSoundId; label: string }[] = [
  { id: 'off', label: 'Quiet' },
  { id: 'rain', label: 'Rain (0KB)' },
  { id: 'brown', label: 'Deep Focus' },
  { id: 'drone', label: 'Alpha Tone' },
];

export const FocusView: React.FC<FocusViewProps> = ({
  currentUserId,
  couple,
  demoPartnerEnabled,
  clockStyle,
  theme,
  ambientSound,
  soundEnabled,
  onChangeAmbientSound,
  onLogStudySession,
  onSyncDuoPomodoro,
  onPomodoroFinish,
}) => {
  const [focusTab, setFocusTab] = useState<'timer' | 'stopwatch'>('timer');
  const [zenOpen, setZenOpen] = useState(false);
  const [subject, setSubject] = useState<string>('Physics');
  const [duoEnabled, setDuoEnabled] = useState(false);

  // Timer state supporting Hours : Minutes : Seconds
  const [mode, setMode] = useState<PomodoroMode>('focus');
  const [customSeconds, setCustomSeconds] = useState(30 * 60);
  const [secondsLeft, setSecondsLeft] = useState(30 * 60);
  const [pomoRunning, setPomoRunning] = useState(false);

  // Tap-on-clock duration adjuster modal state
  const [adjustOpen, setAdjustOpen] = useState(false);
  const [draftHrs, setDraftHrs] = useState(0);
  const [draftMins, setDraftMins] = useState(30);
  const [draftSecs, setDraftSecs] = useState(0);

  // Stopwatch state (preserved unchanged)
  const [swElapsedMs, setSwElapsedMs] = useState(0);
  const [swRunning, setSwRunning] = useState(false);
  const [laps, setLaps] = useState<{ lap: number; splitMs: number; totalMs: number }[]>([]);
  const swLastTickRef = useRef<number>(0);

  const canUseDuo = Boolean(couple || demoPartnerEnabled);

  // Sync Duo Pomodoro
  useEffect(() => {
    if (!duoEnabled || !couple?.sharedPomodoro) return;
    const sp = couple.sharedPomodoro;
    setMode(sp.mode);
    setCustomSeconds(Math.max(60, sp.durationSeconds || 1500));
    if (sp.isRunning && sp.startedAtMs > 0) {
      const elapsedSec = Math.floor((Date.now() - sp.startedAtMs) / 1000);
      const remaining = Math.max(0, sp.remainingSeconds - elapsedSec);
      setSecondsLeft(remaining);
      setPomoRunning(remaining > 0);
    } else {
      setSecondsLeft(sp.remainingSeconds);
      setPomoRunning(false);
    }
  }, [duoEnabled, couple?.sharedPomodoro]);

  // Countdown tick (pure state updater; completion handled in effect below)
  useEffect(() => {
    if (!pomoRunning) return;
    const id = window.setInterval(() => {
      setSecondsLeft((prev) => (prev <= 1 ? 0 : prev - 1));
    }, 1000);
    return () => window.clearInterval(id);
  }, [pomoRunning]);

  // Handle countdown completion cleanly outside render/state-updater phase
  useEffect(() => {
    if (!pomoRunning || secondsLeft > 0) return;
    setPomoRunning(false);
    onLogStudySession({
      mode: duoEnabled ? 'duo' : 'pomodoro',
      subject,
      durationMinutes: Math.max(1, Math.round(customSeconds / 60)),
    });
    onPomodoroFinish(mode, duoEnabled);
  }, [
    pomoRunning,
    secondsLeft,
    mode,
    customSeconds,
    duoEnabled,
    subject,
    onLogStudySession,
    onPomodoroFinish,
  ]);

  // Stopwatch tick
  useEffect(() => {
    if (!swRunning) return;
    swLastTickRef.current = performance.now();
    const id = window.setInterval(() => {
      const now = performance.now();
      const delta = now - swLastTickRef.current;
      swLastTickRef.current = now;
      setSwElapsedMs((prev) => prev + delta);
    }, 50);
    return () => window.clearInterval(id);
  }, [swRunning]);

  // Ambient soundscape lifecycle
  useEffect(() => {
    setAmbientSoundscape(ambientSound, soundEnabled);
    return () => setAmbientSoundscape('off', false);
  }, [ambientSound, soundEnabled]);

  const applyTimerDuration = (totalSec: number) => {
    const safeSec = Math.max(5, Math.min(23 * 3600 + 59 * 60 + 59, totalSec));
    setMode('focus');
    setCustomSeconds(safeSec);
    setSecondsLeft(safeSec);
    setPomoRunning(false);
    if (duoEnabled) {
      onSyncDuoPomodoro({
        mode: 'focus',
        durationSeconds: Math.max(60, Math.min(7200, safeSec)),
        remainingSeconds: Math.min(7200, safeSec),
        isRunning: false,
        startedByUid: currentUserId,
        startedAtMs: 0,
      });
    }
  };

  const startTimer = () => {
    const nextRemaining = secondsLeft <= 0 ? customSeconds : secondsLeft;
    if (secondsLeft <= 0) {
      setSecondsLeft(customSeconds);
    }
    setPomoRunning(true);
    if (duoEnabled) {
      onSyncDuoPomodoro({
        mode,
        durationSeconds: Math.max(60, Math.min(7200, customSeconds)),
        remainingSeconds: Math.min(7200, nextRemaining),
        isRunning: true,
        startedByUid: currentUserId,
        startedAtMs: Date.now(),
      });
    }
  };

  const pauseTimer = () => {
    setPomoRunning(false);
    if (duoEnabled) {
      onSyncDuoPomodoro({
        mode,
        durationSeconds: Math.max(60, Math.min(7200, customSeconds)),
        remainingSeconds: Math.min(7200, secondsLeft),
        isRunning: false,
        startedByUid: currentUserId,
        startedAtMs: 0,
      });
    }
  };

  const resetTimer = () => {
    setPomoRunning(false);
    setSecondsLeft(customSeconds);
    if (duoEnabled) {
      onSyncDuoPomodoro({
        mode,
        durationSeconds: Math.max(60, Math.min(7200, customSeconds)),
        remainingSeconds: Math.min(7200, customSeconds),
        isRunning: false,
        startedByUid: currentUserId,
        startedAtMs: 0,
      });
    }
  };

  const openClockAdjuster = () => {
    const baseSec = pomoRunning ? secondsLeft : customSeconds;
    setDraftHrs(Math.floor(baseSec / 3600));
    setDraftMins(Math.floor((baseSec % 3600) / 60));
    setDraftSecs(baseSec % 60);
    setAdjustOpen(true);
  };

  const applyClockAdjuster = (e: React.FormEvent) => {
    e.preventDefault();
    const total = draftHrs * 3600 + draftMins * 60 + draftSecs;
    applyTimerDuration(Math.max(5, total));
    setAdjustOpen(false);
  };

  const handleLap = () => {
    const prevTotal = laps.length > 0 ? laps[0].totalMs : 0;
    setLaps((prev) => [
      { lap: prev.length + 1, splitMs: swElapsedMs - prevTotal, totalMs: swElapsedMs },
      ...prev,
    ]);
  };

  const handleSaveStopwatch = () => {
    const mins = Math.max(1, Math.round(swElapsedMs / 60000));
    onLogStudySession({
      mode: 'stopwatch',
      subject,
      durationMinutes: mins,
    });
    setSwRunning(false);
    setSwElapsedMs(0);
    setLaps([]);
  };

  const totalSec = customSeconds || 1;
  const remainingFraction = Math.max(0, Math.min(1, secondsLeft / totalSec));
  const selectedHrs = Math.floor(customSeconds / 3600);
  const formattedTimer = formatDurationClock(secondsLeft, selectedHrs > 0 || secondsLeft >= 3600);
  const swTotalSeconds = Math.floor(swElapsedMs / 1000);

  const ringRadius = 104;
  const ringCircumference = 2 * Math.PI * ringRadius;
  const ringOffset = ringCircumference * (1 - remainingFraction);

  return (
    <div className="h-full min-h-0 max-w-4xl w-full mx-auto flex flex-col gap-1.5 sm:gap-2 overflow-hidden">
      {/* Slim Top Controls: Timer / Stopwatch Tabs + Subject + Soundscape + Zen (NO Clock Style Toggle here) */}
      <div className="shrink-0 flex items-center justify-between gap-1.5 sm:gap-2 pb-1.5 sm:pb-2 border-b ds-border">
        <div
          role="tablist"
          aria-label="Timer and Stopwatch tabs"
          className="inline-flex items-center p-0.5 sm:p-1 rounded-full ds-surface border ds-border shrink-0"
        >
          <button
            type="button"
            role="tab"
            aria-selected={focusTab === 'timer'}
            onClick={() => setFocusTab('timer')}
            className={`inline-flex items-center gap-1 sm:gap-1.5 px-2.5 sm:px-4 py-1 sm:py-1.5 text-[11px] sm:text-xs font-semibold rounded-full transition-colors whitespace-nowrap ${
              focusTab === 'timer' ? 'ds-accent-btn' : 'ds-text-muted hover:ds-text'
            }`}
          >
            <Timer className="w-3.5 h-3.5" />
            Timer
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={focusTab === 'stopwatch'}
            onClick={() => setFocusTab('stopwatch')}
            className={`inline-flex items-center gap-1 sm:gap-1.5 px-2.5 sm:px-4 py-1 sm:py-1.5 text-[11px] sm:text-xs font-semibold rounded-full transition-colors whitespace-nowrap ${
              focusTab === 'stopwatch' ? 'ds-accent-btn' : 'ds-text-muted hover:ds-text'
            }`}
          >
            <Watch className="w-3.5 h-3.5" />
            Stopwatch
          </button>
        </div>

        <div className="flex items-center gap-1.5 sm:gap-2 min-w-0">
          <select
            id="focus-subject"
            aria-label="Focus subject"
            value={subject}
            onChange={(e) => setSubject(e.target.value)}
            className="max-w-[104px] sm:max-w-none truncate px-2 sm:px-3 py-1 sm:py-1.5 text-[11px] sm:text-xs font-medium rounded-full border ds-border ds-surface ds-text focus:outline-none"
          >
            {SUBJECT_OPTIONS.map((s) => (
              <option key={s} value={s}>{s}</option>
            ))}
          </select>

          <div className="hidden sm:inline-flex items-center gap-1 px-3 py-1.5 rounded-full ds-surface border ds-border">
            <Volume2 className="w-3.5 h-3.5 ds-text-muted shrink-0" />
            <select
              aria-label="Offline focus soundscape"
              value={ambientSound}
              onChange={(e) => onChangeAmbientSound(e.target.value as AmbientSoundId)}
              className="bg-transparent text-xs ds-text focus:outline-none"
            >
              {AMBIENT_OPTIONS.map((opt) => (
                <option key={opt.id} value={opt.id} className="ds-surface ds-text">
                  {opt.label}
                </option>
              ))}
            </select>
          </div>

          <button
            type="button"
            onClick={() => setZenOpen(true)}
            aria-label="Open Zen fullscreen study clock"
            className="inline-flex items-center gap-1.5 px-2 sm:px-3 py-1 sm:py-1.5 rounded-full border ds-border ds-surface text-xs font-medium ds-text-secondary hover:ds-text shrink-0"
          >
            <Maximize2 className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Zen</span>
          </button>
        </div>
      </div>

      {/* Main Active Focus Workspace */}
      {focusTab === 'timer' ? (
        <section
          aria-label="Timer Workspace"
          className="flex-1 min-h-0 overflow-y-auto ds-no-scrollbar py-1 sm:py-2"
        >
          <div className="min-h-full w-full flex flex-col items-center justify-evenly gap-2 sm:gap-5 px-1">
            {/* Left Presets + Central Interactive Circular Clock */}
            <div className="w-full flex items-center justify-center gap-3 sm:gap-10 px-1 sm:px-2 shrink-0">
              {/* Left Side Visual Presets: 15 mins, 30 mins, 45 mins, 1 Hour */}
              <div
                aria-label="Timer duration presets"
                data-testid="timer-left-presets"
                className="flex flex-col [@media(max-height:480px)]:grid [@media(max-height:480px)]:grid-cols-2 gap-1.5 sm:gap-2 shrink-0"
              >
                {TIMER_PRESETS.map((preset) => {
                  const active = customSeconds === preset.seconds;
                  return (
                    <button
                      key={preset.label}
                      type="button"
                      onClick={() => applyTimerDuration(preset.seconds)}
                      className={`px-2.5 sm:px-4 py-1.5 sm:py-2 rounded-xl border text-[11px] sm:text-xs font-semibold transition-all text-left whitespace-nowrap ${
                        active
                          ? 'ds-accent-soft ds-accent-text shadow-xs'
                          : 'ds-surface ds-border ds-text-secondary hover:ds-text'
                      }`}
                    >
                      {preset.label}
                    </button>
                  );
                })}
              </div>

              {/* Central Circular Clock Interface (Tap to Adjust Duration Directly) */}
              <div className="relative flex flex-col items-center justify-center shrink-0">
                <button
                  type="button"
                  onClick={openClockAdjuster}
                  data-testid="clock-dial-trigger"
                  aria-label="Tap central clock to adjust timer duration"
                  title="Tap clock to set Hours, Minutes & Seconds"
                  className="group relative rounded-full focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)] transition-transform active:scale-[0.98]"
                >
                  <div className="relative inline-flex items-center justify-center w-[clamp(112px,min(42vw,33dvh),248px)] h-[clamp(112px,min(42vw,33dvh),248px)] select-none">
                    {clockStyle === 'analog' ? (
                      <AnalogClockFace
                        totalSeconds={totalSec}
                        remainingSeconds={secondsLeft}
                        formattedTime={formattedTimer}
                        modeLabel={duoEnabled ? 'Duo · Tap to set' : 'Tap to set'}
                        theme={theme}
                        fluid
                      />
                    ) : (
                      <>
                        <svg viewBox="0 0 232 232" className="w-full h-full">
                          <circle
                            cx="116"
                            cy="116"
                            r={ringRadius}
                            fill="var(--bg-surface)"
                            stroke="var(--border-hairline)"
                            strokeWidth="1"
                          />
                          <circle
                            cx="116"
                            cy="116"
                            r={ringRadius}
                            fill="none"
                            stroke="var(--bg-subtle)"
                            strokeWidth="6"
                          />
                          <circle
                            cx="116"
                            cy="116"
                            r={ringRadius}
                            fill="none"
                            stroke="var(--accent)"
                            strokeWidth="6"
                            strokeLinecap="round"
                            strokeDasharray={ringCircumference}
                            strokeDashoffset={ringOffset}
                            transform="rotate(-90 116 116)"
                            style={{ transition: 'stroke-dashoffset 0.35s linear' }}
                          />
                        </svg>

                        <div className="absolute inset-0 flex flex-col items-center justify-center text-center px-3 sm:px-4">
                          <span className="text-[10px] sm:text-[11px] font-medium ds-text-muted mb-0.5 sm:mb-1 truncate max-w-full">
                            {subject}
                          </span>
                          <div
                            data-testid="pomodoro-clock"
                            className="text-[clamp(1.15rem,min(6vw,4.5dvh),2.75rem)] font-bold font-mono tabular-nums tracking-tight ds-text leading-none"
                          >
                            {formattedTimer}
                          </div>
                          <span className="mt-1 sm:mt-1.5 text-[9px] sm:text-[10px] font-medium ds-text-muted group-hover:ds-accent-text transition-colors">
                            {duoEnabled ? 'Duo Sync · Tap dial' : 'Tap dial to adjust'}
                          </span>
                        </div>
                      </>
                    )}
                  </div>
                </button>
              </div>
            </div>

            {/* Bottom Controls: Start, Pause, Reset + Duo Timer */}
            <div className="flex flex-wrap items-center justify-center gap-2 sm:gap-2.5 shrink-0">
              <button
                type="button"
                onClick={startTimer}
                disabled={pomoRunning}
                data-testid="timer-start-btn"
                className="inline-flex items-center gap-1.5 px-4 sm:px-6 py-2 sm:py-2.5 rounded-full ds-accent-btn font-semibold text-xs sm:text-sm shadow-md transition-transform active:scale-95 disabled:opacity-45 disabled:cursor-default"
              >
                <Play className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
                Start
              </button>

              <button
                type="button"
                onClick={pauseTimer}
                disabled={!pomoRunning}
                data-testid="timer-pause-btn"
                className="inline-flex items-center gap-1.5 px-3.5 sm:px-5 py-2 sm:py-2.5 rounded-full border ds-border ds-surface ds-text font-semibold text-xs sm:text-sm hover:ds-elevated transition-colors disabled:opacity-45 disabled:cursor-default"
              >
                <Pause className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
                Pause
              </button>

              <button
                type="button"
                onClick={resetTimer}
                data-testid="timer-reset-btn"
                className="inline-flex items-center gap-1.5 px-3.5 sm:px-5 py-2 sm:py-2.5 rounded-full border ds-border ds-surface ds-text-secondary hover:ds-text hover:ds-elevated font-semibold text-xs sm:text-sm transition-colors"
              >
                <RotateCcw className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
                Reset
              </button>

              <button
                type="button"
                onClick={() => canUseDuo && setDuoEnabled((v) => !v)}
                disabled={!canUseDuo}
                title={canUseDuo ? 'Sync Duo Timer with partner' : 'Pair with a partner to enable Duo Timer'}
                aria-label="Toggle Duo Sync"
                data-testid="duo-timer-btn"
                className={`inline-flex items-center gap-1.5 px-3.5 sm:px-4 py-2 sm:py-2.5 rounded-full border text-xs font-semibold transition-colors ${
                  duoEnabled
                    ? 'ds-accent-soft ds-accent-text'
                    : 'ds-border ds-surface ds-text-muted disabled:opacity-45'
                }`}
              >
                <Users className="w-3.5 h-3.5" />
                <span>{duoEnabled ? 'Duo Timer On' : 'Duo Timer'}</span>
              </button>
            </div>
          </div>
        </section>
      ) : (
        /* Stopwatch Tab */
        <section
          aria-label="Study Stopwatch"
          className="flex-1 min-h-0 overflow-y-auto ds-no-scrollbar py-1 sm:py-2"
        >
          <div className="min-h-full w-full flex flex-col items-center justify-evenly gap-2.5 sm:gap-5 px-1">
            <div className="flex items-center gap-2 text-xs ds-text-muted shrink-0">
              <Clock className="w-3.5 h-3.5 ds-accent-text" />
              <span>Study Hours Stopwatch · {subject}</span>
            </div>

            {clockStyle === 'analog' ? (
              <div className="w-[clamp(140px,min(46vw,36dvh),248px)] h-[clamp(140px,min(46vw,36dvh),248px)] shrink-0">
                <AnalogClockFace
                  totalSeconds={60}
                  remainingSeconds={swTotalSeconds}
                  formattedTime={formatStopwatchMs(swElapsedMs)}
                  modeLabel="Stopwatch"
                  isStopwatch
                  theme={theme}
                  fluid
                />
              </div>
            ) : (
              <div
                data-testid="stopwatch-clock"
                className="text-[clamp(2rem,min(10.5vw,9dvh),4.5rem)] font-bold font-mono tabular-nums tracking-tight ds-text leading-none"
              >
                {formatStopwatchMs(swElapsedMs)}
              </div>
            )}

            {laps.length > 0 && (
              <div className="w-full max-w-md min-h-[60px] max-h-[clamp(64px,20dvh,160px)] overflow-y-auto border ds-border rounded-xl ds-surface divide-y ds-border px-3 sm:px-4 shrink-0">
                {laps.map((l) => (
                  <div key={l.lap} className="py-1.5 sm:py-2 flex items-center justify-between text-xs font-mono tabular-nums">
                    <span className="ds-text-muted">Lap {l.lap}</span>
                    <span className="ds-text-secondary">+{formatStopwatchMs(l.splitMs)}</span>
                    <span className="ds-text">{formatStopwatchMs(l.totalMs)}</span>
                  </div>
                ))}
              </div>
            )}

            <div className="flex flex-wrap items-center justify-center gap-2 sm:gap-2.5 shrink-0">
              <button
                type="button"
                onClick={() => setSwRunning((v) => !v)}
                className="inline-flex items-center gap-1.5 sm:gap-2 px-5 sm:px-7 py-2.5 sm:py-3 rounded-full ds-accent-btn font-semibold text-xs sm:text-sm shadow-lg"
              >
                {swRunning ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4" />}
                {swRunning ? 'Pause' : 'Start Stopwatch'}
              </button>

              <button
                type="button"
                disabled={swElapsedMs === 0}
                onClick={handleLap}
                className="inline-flex items-center gap-1.5 px-3.5 sm:px-4 py-2.5 sm:py-3 rounded-full border ds-border ds-surface text-xs font-medium ds-text-secondary disabled:opacity-40"
              >
                <Flag className="w-3.5 h-3.5" />
                Lap
              </button>

              <button
                type="button"
                disabled={swElapsedMs === 0 && !swRunning}
                onClick={() => {
                  setSwRunning(false);
                  setSwElapsedMs(0);
                  setLaps([]);
                }}
                aria-label="Reset stopwatch"
                className="w-10 h-10 sm:w-11 sm:h-11 rounded-full border ds-border ds-surface ds-text-secondary inline-flex items-center justify-center disabled:opacity-40"
              >
                <RotateCcw className="w-4 h-4" />
              </button>

              <button
                type="button"
                disabled={swElapsedMs < 1000}
                onClick={handleSaveStopwatch}
                className="inline-flex items-center gap-1.5 px-3.5 sm:px-4 py-2.5 sm:py-3 rounded-full border ds-border ds-surface text-emerald-400 text-xs font-semibold hover:ds-elevated disabled:opacity-40"
              >
                <Save className="w-3.5 h-3.5" />
                Save Hours
              </button>
            </div>
          </div>
        </section>
      )}

      {/* Direct Clock Tap Duration Adjuster Dialog */}
      {adjustOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Adjust timer duration"
          className="fixed inset-0 z-50 bg-black/65 flex items-center justify-center p-4"
          onClick={(e) => {
            if (e.target === e.currentTarget) setAdjustOpen(false);
          }}
        >
          <form
            onSubmit={applyClockAdjuster}
            className="w-full max-w-sm border ds-border ds-surface rounded-2xl p-5 space-y-4 shadow-2xl"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-bold ds-text">Adjust Timer Duration</h3>
              <button
                type="button"
                onClick={() => setAdjustOpen(false)}
                aria-label="Close duration adjuster"
                className="p-1.5 rounded-lg ds-elevated ds-text-muted hover:ds-text"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="flex justify-center py-2">
              <ScrollTimePicker
                showHours
                hoursValue={draftHrs}
                primaryValue={draftMins}
                secondaryValue={draftSecs}
                hoursMax={23}
                primaryMax={59}
                secondaryMax={59}
                hoursLabel="hr"
                primaryLabel="min"
                secondaryLabel="sec"
                ariaLabelPrefix="Dial duration"
                onChange={(m, s) => {
                  setDraftMins(m);
                  setDraftSecs(s);
                }}
                onChangeHMS={(h, m, s) => {
                  setDraftHrs(h);
                  setDraftMins(m);
                  setDraftSecs(s);
                }}
              />
            </div>

            <div className="flex items-center justify-end gap-2 pt-2 border-t ds-border">
              <button
                type="button"
                onClick={() => setAdjustOpen(false)}
                className="px-4 py-2 rounded-lg border ds-border ds-elevated text-xs font-medium ds-text-secondary"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg ds-accent-btn text-xs font-semibold"
              >
                <Check className="w-3.5 h-3.5" />
                Set Clock
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Zen Fullscreen Desk Clock Overlay */}
      {zenOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Zen Desk Clock"
          className="fixed inset-0 z-50 h-[100dvh] ds-canvas flex flex-col items-center justify-between p-4 sm:p-6 overflow-y-auto ds-no-scrollbar gap-4"
        >
          <div className="w-full max-w-2xl flex items-center justify-between shrink-0">
            <span className="text-xs font-mono uppercase tracking-widest ds-text-muted">
              Zen Focus · {subject}
            </span>
            <button
              type="button"
              onClick={() => setZenOpen(false)}
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full border ds-border ds-surface text-xs font-medium ds-text"
            >
              <Minimize2 className="w-3.5 h-3.5 ds-accent-text" />
              Exit Zen
            </button>
          </div>

          <div className="flex flex-col items-center justify-center gap-4 sm:gap-6 my-auto shrink-0">
            {clockStyle === 'analog' ? (
              <div className="w-[clamp(170px,min(56vw,44dvh),290px)] h-[clamp(170px,min(56vw,44dvh),290px)]">
                <AnalogClockFace
                  totalSeconds={focusTab === 'timer' ? totalSec : 60}
                  remainingSeconds={focusTab === 'timer' ? secondsLeft : swTotalSeconds}
                  formattedTime={focusTab === 'timer' ? formattedTimer : formatStopwatchMs(swElapsedMs)}
                  modeLabel={focusTab === 'timer' ? 'Focus Timer' : 'Stopwatch'}
                  isStopwatch={focusTab === 'stopwatch'}
                  theme={theme}
                  fluid
                />
              </div>
            ) : (
              <div className="text-center space-y-2 sm:space-y-3">
                <p className="text-xs sm:text-sm font-medium ds-text-muted">
                  {focusTab === 'timer' ? 'Focus Timer' : 'Stopwatch'}
                </p>
                <div className="text-[clamp(2.5rem,11vw,6rem)] font-bold font-mono tabular-nums ds-text tracking-tight leading-none">
                  {focusTab === 'timer' ? formattedTimer : formatStopwatchMs(swElapsedMs)}
                </div>
              </div>
            )}

            <div className="flex flex-wrap items-center justify-center gap-2.5 sm:gap-3">
              <button
                type="button"
                onClick={
                  focusTab === 'timer'
                    ? pomoRunning
                      ? pauseTimer
                      : startTimer
                    : () => setSwRunning((v) => !v)
                }
                className="inline-flex items-center gap-2 px-6 sm:px-7 py-2.5 sm:py-3 rounded-full ds-accent-btn font-semibold text-sm shadow-lg"
              >
                {(focusTab === 'timer' ? pomoRunning : swRunning) ? (
                  <>
                    <Pause className="w-4 h-4" /> Pause
                  </>
                ) : (
                  <>
                    <Play className="w-4 h-4" /> Start
                  </>
                )}
              </button>
              <select
                aria-label="Zen ambient sound"
                value={ambientSound}
                onChange={(e) => onChangeAmbientSound(e.target.value as AmbientSoundId)}
                className="px-4 py-2.5 sm:py-3 rounded-full border ds-border ds-surface text-xs ds-text"
              >
                {AMBIENT_OPTIONS.map((opt) => (
                  <option key={opt.id} value={opt.id}>
                    {opt.label}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <p className="text-xs ds-text-muted text-center shrink-0">
            Offline precision study timer &amp; zero-data ambient audio
          </p>
        </div>
      )}
    </div>
  );
};
