import React, { useMemo, useRef, useState } from 'react';
import { Download, Printer, RefreshCw, Upload } from 'lucide-react';
import type {
  ActivityLogItem,
  CalendarEvent,
  CoupleSpace,
  StudySession,
  TaskItem,
} from '../types/study';
import {
  buildAnalytics,
  formatProgressReportText,
  toDateStr,
} from '../utils/studyLogic';

interface AnalyticsViewProps {
  currentUserId: string;
  userName: string;
  partnerName?: string;
  partnerId?: string;
  couple: CoupleSpace | null;
  tasks: TaskItem[];
  sessions: StudySession[];
  events: CalendarEvent[];
  activities: ActivityLogItem[];
  streak: { current: number; longest: number };
  lastRolloverDate: string;
  onTriggerRolloverNow: () => void;
  onExportBackupJson: () => void;
  onImportBackupJson: (file: File) => void;
}

export const AnalyticsView: React.FC<AnalyticsViewProps> = ({
  currentUserId,
  userName,
  partnerName,
  partnerId,
  couple,
  tasks,
  sessions,
  events,
  activities,
  streak,
  lastRolloverDate,
  onTriggerRolloverNow,
  onExportBackupJson,
  onImportBackupJson,
}) => {
  const [rangeDays, setRangeDays] = useState<7 | 30>(7);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const todayStr = toDateStr(new Date());

  const myTasks = useMemo(() => tasks.filter((t) => t.ownerId === currentUserId), [tasks, currentUserId]);
  const mySessions = useMemo(() => sessions.filter((s) => s.ownerId === currentUserId), [sessions, currentUserId]);

  const myAnalytics = useMemo(
    () => buildAnalytics(myTasks, mySessions, todayStr, rangeDays),
    [myTasks, mySessions, todayStr, rangeDays]
  );

  const partnerAnalytics = useMemo(() => {
    if (!partnerId) return null;
    const pTasks = tasks.filter((t) => t.ownerId === partnerId);
    const pSessions = sessions.filter((s) => s.ownerId === partnerId);
    return buildAnalytics(pTasks, pSessions, todayStr, rangeDays);
  }, [tasks, sessions, partnerId, todayStr, rangeDays]);

  const maxTasks = Math.max(1, ...myAnalytics.dailyPoints.map((d) => d.tasksCompleted));
  const maxMins = Math.max(15, ...myAnalytics.dailyPoints.map((d) => d.focusMinutes));

  const handleDownloadTextReport = () => {
    const report = formatProgressReportText({
      userName,
      partnerName,
      couple,
      tasks: myTasks,
      sessions: mySessions,
      events,
      activities,
      streak,
      rangeDays,
      todayStr,
    });
    const blob = new Blob([report], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `duostudy-report-${rangeDays}d-${todayStr}.txt`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const combinedTasks = myAnalytics.totalCompleted + (partnerAnalytics?.totalCompleted ?? 0);
  const combinedMinutes = myAnalytics.totalFocusMinutes + (partnerAnalytics?.totalFocusMinutes ?? 0);

  return (
    <div className="h-full min-h-0 max-w-5xl w-full mx-auto flex flex-col gap-2.5 sm:gap-3 overflow-y-auto lg:overflow-hidden ds-no-scrollbar pb-1">
      {/* Header + Range Toggle */}
      <div className="shrink-0 flex items-center justify-between gap-2">
        <p className="text-xs ds-text-muted truncate">
          Consistency, study hours & couple milestones
        </p>

        <div className="flex items-center p-0.5 rounded-lg ds-surface border ds-border shrink-0">
          <button
            type="button"
            onClick={() => setRangeDays(7)}
            className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors ${
              rangeDays === 7 ? 'ds-elevated ds-text shadow-xs' : 'ds-text-muted'
            }`}
          >
            7 Days
          </button>
          <button
            type="button"
            onClick={() => setRangeDays(30)}
            className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors ${
              rangeDays === 30 ? 'ds-elevated ds-text shadow-xs' : 'ds-text-muted'
            }`}
          >
            30 Days
          </button>
        </div>
      </div>

      {/* KPI Strip */}
      <div className="shrink-0 grid grid-cols-2 lg:grid-cols-4 gap-2.5">
        <div className="border ds-border ds-surface rounded-xl p-3">
          <p className="text-[11px] ds-text-muted">Tasks Done ({rangeDays}d)</p>
          <p className="text-xl font-bold font-mono tabular-nums ds-text mt-0.5">
            {myAnalytics.totalCompleted}
          </p>
        </div>
        <div className="border ds-border ds-surface rounded-xl p-3">
          <p className="text-[11px] ds-text-muted">Study Hours ({rangeDays}d)</p>
          <p className="text-xl font-bold font-mono tabular-nums ds-accent-text mt-0.5">
            {(myAnalytics.totalFocusMinutes / 60).toFixed(1)}h
          </p>
        </div>
        <div className="border ds-border ds-surface rounded-xl p-3">
          <p className="text-[11px] ds-text-muted">Current Streak</p>
          <p className="text-xl font-bold font-mono tabular-nums text-emerald-500 mt-0.5">
            {streak.current}d
          </p>
        </div>
        <div className="border ds-border ds-surface rounded-xl p-3">
          <p className="text-[11px] ds-text-muted">Best Streak</p>
          <p className="text-xl font-bold font-mono tabular-nums ds-text mt-0.5">
            {streak.longest}d
          </p>
        </div>
      </div>

      {/* Charts */}
      <div className="shrink-0 grid grid-cols-1 lg:grid-cols-2 gap-3">
        <section className="border ds-border ds-surface rounded-xl p-3.5">
          <div className="flex items-center justify-between mb-2">
            <h2 className="text-xs font-semibold ds-text">Tasks Completed / Day</h2>
            <span className="text-[11px] font-mono tabular-nums ds-text-muted">Peak {maxTasks}</span>
          </div>
          <div className="h-20 sm:h-24 flex items-end gap-1">
            {myAnalytics.dailyPoints.map((pt) => {
              const pct = Math.round((pt.tasksCompleted / maxTasks) * 100);
              return (
                <div key={pt.dateStr} className="flex-1 flex flex-col items-center justify-end h-full gap-1 min-w-0">
                  <div className="w-full flex-1 flex items-end">
                    <div
                      title={`${pt.dateStr}: ${pt.tasksCompleted} tasks`}
                      className="w-full rounded-t bg-emerald-500/85"
                      style={{ height: `${Math.max(pt.tasksCompleted > 0 ? 12 : 4, pct)}%` }}
                    />
                  </div>
                  {(rangeDays === 7 || myAnalytics.dailyPoints.indexOf(pt) % 5 === 0) && (
                    <span className="text-[9px] font-mono tabular-nums ds-text-muted truncate">
                      {pt.label}
                    </span>
                  )}
                </div>
              );
            })}
          </div>
        </section>

        <section className="border ds-border ds-surface rounded-xl p-3.5">
          <div className="flex items-center justify-between mb-2">
            <h2 className="text-xs font-semibold ds-text">Focus Minutes / Day</h2>
            <span className="text-[11px] font-mono tabular-nums ds-text-muted">Peak {maxMins}m</span>
          </div>
          <div className="h-20 sm:h-24 flex items-end gap-1">
            {myAnalytics.dailyPoints.map((pt) => {
              const pct = Math.round((pt.focusMinutes / maxMins) * 100);
              return (
                <div key={pt.dateStr} className="flex-1 flex flex-col items-center justify-end h-full gap-1 min-w-0">
                  <div className="w-full flex-1 flex items-end">
                    <div
                      title={`${pt.dateStr}: ${pt.focusMinutes} mins`}
                      className="w-full rounded-t"
                      style={{
                        height: `${Math.max(pt.focusMinutes > 0 ? 12 : 4, pct)}%`,
                        backgroundColor: 'var(--accent)',
                      }}
                    />
                  </div>
                  {(rangeDays === 7 || myAnalytics.dailyPoints.indexOf(pt) % 5 === 0) && (
                    <span className="text-[9px] font-mono tabular-nums ds-text-muted truncate">
                      {pt.label}
                    </span>
                  )}
                </div>
              );
            })}
          </div>
        </section>
      </div>

      {/* Bottom Split: Subject Breakdown + Export Controls */}
      <div className="lg:flex-1 lg:min-h-0 grid grid-cols-1 lg:grid-cols-2 gap-3 lg:overflow-hidden shrink-0 lg:shrink">
        <section className="min-h-[160px] lg:min-h-0 border ds-border ds-surface rounded-xl p-3.5 flex flex-col overflow-hidden">
          <h2 className="text-xs font-semibold ds-text mb-2 shrink-0">Subject Breakdown</h2>
          <div className="flex-1 min-h-0 overflow-y-auto">
            {myAnalytics.subjectBreakdown.length === 0 ? (
              <p className="text-xs ds-text-muted py-2">
                Complete tasks or focus sessions to see subject breakdown.
              </p>
            ) : (
              <table className="w-full text-xs">
                <thead>
                  <tr className="border-b ds-border ds-text-muted text-left">
                    <th className="py-1.5 font-medium">Subject</th>
                    <th className="py-1.5 font-medium text-right">Tasks</th>
                    <th className="py-1.5 font-medium text-right">Study</th>
                  </tr>
                </thead>
                <tbody className="divide-y ds-border">
                  {myAnalytics.subjectBreakdown.map((row) => (
                    <tr key={row.subject} className="h-8">
                      <td className="font-medium ds-text">{row.subject}</td>
                      <td className="text-right font-mono tabular-nums ds-text-secondary">
                        {row.tasksCompleted}
                      </td>
                      <td className="text-right font-mono tabular-nums ds-accent-text">
                        {row.focusMinutes}m
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>
        </section>

        <section className="min-h-[140px] lg:min-h-0 border ds-border ds-surface rounded-xl p-3.5 flex flex-col justify-between gap-2 overflow-hidden">
          {partnerAnalytics && (
            <div className="grid grid-cols-2 gap-3 pb-2 border-b ds-border shrink-0">
              <div>
                <p className="text-[11px] ds-text-muted">Combined Tasks</p>
                <p className="text-base font-bold font-mono tabular-nums ds-text">{combinedTasks}</p>
              </div>
              <div>
                <p className="text-[11px] ds-text-muted">Combined Hours</p>
                <p className="text-base font-bold font-mono tabular-nums ds-accent-text">
                  {(combinedMinutes / 60).toFixed(1)}h
                </p>
              </div>
            </div>
          )}

          <div className="flex items-center justify-between text-xs ds-text-muted shrink-0">
            <span className="truncate">
              12:00 AM Rollover: <strong className="font-mono ds-text">{lastRolloverDate}</strong>
            </span>
            <button
              type="button"
              onClick={onTriggerRolloverNow}
              className="inline-flex items-center gap-1 ds-accent-text font-medium hover:underline shrink-0"
            >
              <RefreshCw className="w-3 h-3" />
              Sync Now
            </button>
          </div>

          <div className="no-print flex flex-wrap items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={handleDownloadTextReport}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg ds-accent-btn text-xs font-semibold"
            >
              <Download className="w-3 h-3" />
              Report
            </button>
            <button
              type="button"
              onClick={() => window.print()}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border ds-border ds-elevated text-xs font-medium ds-text-secondary hover:ds-text"
            >
              <Printer className="w-3 h-3" />
              PDF
            </button>
            <button
              type="button"
              onClick={onExportBackupJson}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border ds-border ds-elevated text-xs font-medium ds-text-secondary hover:ds-text"
            >
              <Download className="w-3 h-3" />
              Backup
            </button>
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border ds-border ds-elevated text-xs font-medium ds-text-secondary hover:ds-text"
            >
              <Upload className="w-3 h-3" />
              Restore
            </button>
            <input
              ref={fileInputRef}
              type="file"
              accept="application/json"
              className="hidden"
              onChange={(e) => {
                const file = e.target.files?.[0];
                if (file) onImportBackupJson(file);
                e.target.value = '';
              }}
            />
          </div>
        </section>
      </div>
    </div>
  );
};
