import React from 'react';
import { AlarmClock, Award, BellOff, Heart, X } from 'lucide-react';
import type { ActiveAlarm, MilestoneDefinition, MotivationPing } from '../types/study';

interface AlarmBannerProps {
  activeAlarm: ActiveAlarm | null;
  celebrationMilestones: MilestoneDefinition[];
  latestPing: MotivationPing | null;
  onSnooze: (minutes: 5 | 10) => void;
  onDismissAlarm: () => void;
  onCloseCelebration: () => void;
  onAcknowledgePing: (pingId: string) => void;
}

export const AlarmBanner: React.FC<AlarmBannerProps> = ({
  activeAlarm,
  celebrationMilestones,
  latestPing,
  onSnooze,
  onDismissAlarm,
  onCloseCelebration,
  onAcknowledgePing,
}) => {
  return (
    <>
      {/* Active Alarm Modal with 5m / 10m Snooze */}
      {activeAlarm && (
        <div
          role="alertdialog"
          aria-modal="true"
          aria-label="Study alarm notification"
          className="fixed bottom-20 md:bottom-5 right-5 z-50 w-[calc(100%-2.5rem)] max-w-sm border ds-border ds-surface rounded-xl p-4 shadow-xl space-y-3"
        >
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-center gap-2.5 ds-accent-text">
              <AlarmClock className="w-5 h-5 shrink-0" />
              <div>
                <p className="text-xs font-semibold uppercase tracking-wide">
                  {activeAlarm.kind === 'pomodoro'
                    ? 'Focus Session Complete'
                    : activeAlarm.kind === 'task-timer'
                    ? 'Task Timer Complete'
                    : 'Scheduled Study Alarm'}
                </p>
                <p className="text-sm font-semibold ds-text mt-0.5">
                  {activeAlarm.title}
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={onDismissAlarm}
              aria-label="Dismiss alarm"
              className="ds-text-muted hover:ds-text"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => onSnooze(5)}
              className="flex-1 py-1.5 rounded-lg border ds-border ds-elevated text-xs font-medium ds-text-secondary hover:ds-text"
            >
              Snooze 5m
            </button>
            <button
              type="button"
              onClick={() => onSnooze(10)}
              className="flex-1 py-1.5 rounded-lg border ds-border ds-elevated text-xs font-medium ds-text-secondary hover:ds-text"
            >
              Snooze 10m
            </button>
            <button
              type="button"
              onClick={onDismissAlarm}
              className="inline-flex items-center justify-center gap-1 flex-1 py-1.5 rounded-lg ds-accent-btn text-xs font-semibold"
            >
              <BellOff className="w-3.5 h-3.5" />
              Dismiss
            </button>
          </div>
        </div>
      )}

      {/* Partner Motivation Ping Toast */}
      {latestPing && !activeAlarm && (
        <div
          role="status"
          className="fixed bottom-20 md:bottom-5 left-5 z-50 w-[calc(100%-2.5rem)] max-w-sm border border-sky-500/50 ds-surface rounded-xl p-4 shadow-xl flex items-start justify-between gap-3"
        >
          <div className="flex items-start gap-2.5">
            <Heart className="w-4 h-4 text-rose-500 mt-0.5 shrink-0" />
            <div>
              <p className="text-xs font-semibold text-sky-500">
                Nudge from {latestPing.fromName}
              </p>
              <p className="text-sm ds-text mt-0.5">{latestPing.message}</p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => onAcknowledgePing(latestPing.id)}
            className="text-xs font-medium ds-accent-text hover:underline shrink-0"
          >
            Got it
          </button>
        </div>
      )}

      {/* Shared Milestone Celebration Modal */}
      {celebrationMilestones.length > 0 && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Milestone unlocked celebration"
          className="fixed inset-0 z-50 bg-black/75 flex items-center justify-center p-4"
        >
          <div className="relative w-full max-w-md border ds-border ds-surface rounded-xl p-6 text-center space-y-4 overflow-hidden">
            <div className="pointer-events-none flex justify-center gap-3 ds-accent-text">
              <Award className="w-10 h-10" />
            </div>
            <div>
              <p className="text-xs font-semibold uppercase tracking-wider ds-accent-text">
                Milestone Unlocked
              </p>
              <h2 className="text-xl font-bold ds-text mt-1 font-display">
                {celebrationMilestones.map((m) => m.title).join(' & ')}
              </h2>
              <p className="text-sm ds-text-muted mt-2 leading-relaxed">
                {celebrationMilestones[0].description}
              </p>
            </div>
            <button
              type="button"
              onClick={onCloseCelebration}
              className="w-full py-2.5 rounded-lg ds-accent-btn font-semibold text-sm transition-colors"
            >
              Keep Studying
            </button>
          </div>
        </div>
      )}
    </>
  );
};
