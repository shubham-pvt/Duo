import React, { useMemo, useState } from 'react';
import { Bell, Calendar as CalendarIcon, ChevronLeft, ChevronRight, Plus, Trash2 } from 'lucide-react';
import type { CalendarEvent, CalendarEventType, TaskItem, VisibilityMode } from '../types/study';
import { daysBetweenDateStr, toDateStr } from '../utils/studyLogic';

interface CalendarViewProps {
  events: CalendarEvent[];
  tasks: TaskItem[];
  currentUserId: string;
  readOnly?: boolean;
  defaultVisibility: VisibilityMode;
  onAddEvent: (payload: {
    title: string;
    dateStr: string;
    alarmTime: string;
    eventType: CalendarEventType;
    visibility: VisibilityMode;
  }) => void;
  onDeleteEvent: (eventId: string) => void;
  onAssignTaskOnDate: (dateStr: string) => void;
}

const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

export const CalendarView: React.FC<CalendarViewProps> = ({
  events,
  tasks,
  currentUserId,
  readOnly = false,
  defaultVisibility,
  onAddEvent,
  onDeleteEvent,
  onAssignTaskOnDate,
}) => {
  const todayStr = toDateStr(new Date());
  const [cursorDate, setCursorDate] = useState(() => {
    const now = new Date();
    return new Date(now.getFullYear(), now.getMonth(), 1);
  });
  const [selectedDateStr, setSelectedDateStr] = useState(todayStr);

  const [title, setTitle] = useState('');
  const [alarmTime, setAlarmTime] = useState('09:00');
  const [eventType, setEventType] = useState<CalendarEventType>('exam');
  const [visibility, setVisibility] = useState<VisibilityMode>(defaultVisibility);

  const year = cursorDate.getFullYear();
  const month = cursorDate.getMonth();
  const monthLabel = cursorDate.toLocaleDateString(undefined, { month: 'long', year: 'numeric' });

  const calendarCells = useMemo(() => {
    const firstDayIdx = new Date(year, month, 1).getDay();
    const daysInMonth = new Date(year, month + 1, 0).getDate();
    const cells: { dateStr: string; dayNum: number; inMonth: boolean }[] = [];

    for (let i = 0; i < firstDayIdx; i++) {
      cells.push({ dateStr: '', dayNum: 0, inMonth: false });
    }
    for (let d = 1; d <= daysInMonth; d++) {
      const mStr = String(month + 1).padStart(2, '0');
      const dStr = String(d).padStart(2, '0');
      cells.push({ dateStr: `${year}-${mStr}-${dStr}`, dayNum: d, inMonth: true });
    }
    return cells;
  }, [year, month]);

  const eventsByDate = useMemo(() => {
    const map = new Map<string, CalendarEvent[]>();
    for (const ev of events) {
      const list = map.get(ev.dateStr) ?? [];
      list.push(ev);
      map.set(ev.dateStr, list);
    }
    return map;
  }, [events]);

  const tasksByDate = useMemo(() => {
    const map = new Map<string, TaskItem[]>();
    for (const t of tasks) {
      if (t.ownerId !== currentUserId) continue;
      if (!t.dateStr) continue;
      const list = map.get(t.dateStr) ?? [];
      list.push(t);
      map.set(t.dateStr, list);
    }
    return map;
  }, [tasks, currentUserId]);

  const upcomingCountdowns = useMemo(() => {
    return events
      .filter((e) => daysBetweenDateStr(todayStr, e.dateStr) >= 0)
      .slice()
      .sort((a, b) => a.dateStr.localeCompare(b.dateStr));
  }, [events, todayStr]);

  const selectedEvents = eventsByDate.get(selectedDateStr) ?? [];
  const selectedTasks = tasksByDate.get(selectedDateStr) ?? [];

  const handleCreateEvent = (e: React.FormEvent) => {
    e.preventDefault();
    if (readOnly) return;
    const trimmed = title.trim();
    if (!trimmed) return;
    onAddEvent({
      title: trimmed,
      dateStr: selectedDateStr,
      alarmTime,
      eventType,
      visibility,
    });
    setTitle('');
  };

  return (
    <div className="h-full min-h-0 flex flex-col gap-2.5 sm:gap-3 overflow-y-auto lg:overflow-hidden ds-no-scrollbar">
      {/* Compact Upcoming Countdown Strip */}
      <div className="shrink-0 flex items-center justify-between gap-2">
        <div className="flex-1 min-w-0 flex items-center gap-2 overflow-x-auto ds-no-scrollbar">
          {upcomingCountdowns.slice(0, 4).map((ev) => {
            const daysLeft = daysBetweenDateStr(todayStr, ev.dateStr);
            return (
              <button
                key={ev.id}
                type="button"
                onClick={() => setSelectedDateStr(ev.dateStr)}
                className="shrink-0 border ds-border ds-surface rounded-lg px-3 py-1.5 flex items-center gap-2.5 text-left hover:border-[var(--accent)]"
              >
                <span className="text-xs font-semibold ds-text truncate max-w-[160px]">
                  {ev.title}
                </span>
                <span className="text-xs font-mono font-bold tabular-nums ds-accent-text">
                  {daysLeft === 0 ? 'Today' : `${daysLeft}d`}
                </span>
              </button>
            );
          })}
        </div>

        <button
          type="button"
          onClick={() => {
            const now = new Date();
            setCursorDate(new Date(now.getFullYear(), now.getMonth(), 1));
            setSelectedDateStr(todayStr);
          }}
          className="px-3 py-1.5 text-xs font-medium rounded-lg border ds-border ds-surface ds-text-secondary hover:ds-text shrink-0"
        >
          Today
        </button>
      </div>

      {/* Main Split: Month Grid + Selected Date Inspector */}
      <div className="lg:flex-1 lg:min-h-0 grid grid-cols-1 lg:grid-cols-12 gap-3 lg:overflow-hidden shrink-0 lg:shrink">
        <div className="lg:col-span-7 min-h-[270px] lg:min-h-0 border ds-border ds-surface rounded-xl p-3 flex flex-col overflow-hidden">
          <div className="shrink-0 flex items-center justify-between mb-2">
            <h3 className="text-sm font-semibold ds-text">{monthLabel}</h3>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => setCursorDate(new Date(year, month - 1, 1))}
                aria-label="Previous month"
                className="p-1.5 rounded-lg border ds-border ds-elevated ds-text-secondary hover:ds-text"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => setCursorDate(new Date(year, month + 1, 1))}
                aria-label="Next month"
                className="p-1.5 rounded-lg border ds-border ds-elevated ds-text-secondary hover:ds-text"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>
          </div>

          <div className="shrink-0 grid grid-cols-7 gap-1 text-center mb-1">
            {WEEKDAYS.map((wd) => (
              <div key={wd} className="text-[11px] font-medium ds-text-muted py-0.5">
                {wd}
              </div>
            ))}
          </div>

          <div className="flex-1 min-h-0 grid grid-cols-7 gap-1 auto-rows-fr">
            {calendarCells.map((cell, idx) => {
              if (!cell.inMonth) {
                return <div key={`empty-${idx}`} className="rounded-lg ds-elevated opacity-35" />;
              }
              const dayEvents = eventsByDate.get(cell.dateStr) ?? [];
              const dayTasks = tasksByDate.get(cell.dateStr) ?? [];
              const isSelected = cell.dateStr === selectedDateStr;
              const isToday = cell.dateStr === todayStr;

              return (
                <button
                  key={cell.dateStr}
                  type="button"
                  onClick={() => setSelectedDateStr(cell.dateStr)}
                  aria-label={`Select date ${cell.dateStr}`}
                  className={`p-1 sm:p-1.5 rounded-lg border text-left flex flex-col justify-between transition-colors overflow-hidden ${
                    isSelected
                      ? 'ds-accent-soft'
                      : isToday
                      ? 'border-sky-500/60 bg-sky-500/5'
                      : 'ds-border hover:border-[var(--accent)]'
                  }`}
                >
                  <span
                    className={`text-[11px] font-mono tabular-nums font-semibold ${
                      isSelected ? 'ds-accent-text' : isToday ? 'text-sky-400' : 'ds-text-secondary'
                    }`}
                  >
                    {cell.dayNum}
                  </span>

                  {(dayEvents.length > 0 || dayTasks.length > 0) && (
                    <div className="flex items-center gap-1">
                      {dayEvents.length > 0 && (
                        <span className="w-1.5 h-1.5 rounded-full bg-[var(--accent)]" />
                      )}
                      {dayTasks.length > 0 && (
                        <span className="w-1.5 h-1.5 rounded-full bg-emerald-400" />
                      )}
                    </div>
                  )}
                </button>
              );
            })}
          </div>
        </div>

        {/* Right Panel: Selected Date Details */}
        <div className="lg:col-span-5 min-h-[260px] lg:min-h-0 border ds-border ds-surface rounded-xl p-3 flex flex-col gap-3 overflow-hidden">
          <div className="shrink-0 flex items-center justify-between border-b ds-border pb-2">
            <div>
              <p className="text-[11px] ds-text-muted">Selected Date</p>
              <h3 className="text-sm font-semibold font-mono tabular-nums ds-text">
                {selectedDateStr}
              </h3>
            </div>
            {!readOnly && (
              <button
                type="button"
                onClick={() => onAssignTaskOnDate(selectedDateStr)}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg ds-elevated border ds-border ds-text text-xs font-semibold hover:opacity-90 whitespace-nowrap"
              >
                <Plus className="w-3.5 h-3.5 ds-accent-text" />
                Assign Task
              </button>
            )}
          </div>

          {!readOnly && (
            <form onSubmit={handleCreateEvent} className="shrink-0 space-y-2 border-b ds-border pb-3">
              <input
                type="text"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="Schedule Exam, Paper, or Alarm..."
                aria-label="Calendar event title"
                className="w-full px-3 py-1.5 text-xs rounded-lg border ds-input"
              />
              <div className="grid grid-cols-3 gap-1.5">
                <select
                  value={eventType}
                  onChange={(e) => setEventType(e.target.value as CalendarEventType)}
                  aria-label="Event type"
                  className="px-2 py-1.5 text-[11px] rounded-lg border ds-input"
                >
                  <option value="exam">Exam</option>
                  <option value="paper">Sample Paper</option>
                  <option value="deadline">Deadline</option>
                  <option value="study">Study Block</option>
                </select>
                <input
                  type="time"
                  value={alarmTime}
                  onChange={(e) => setAlarmTime(e.target.value)}
                  aria-label="Event alarm time"
                  className="px-2 py-1.5 text-[11px] font-mono rounded-lg border ds-input"
                />
                <select
                  value={visibility}
                  onChange={(e) => setVisibility(e.target.value as VisibilityMode)}
                  aria-label="Event visibility"
                  className="px-2 py-1.5 text-[11px] rounded-lg border ds-input"
                >
                  <option value="shared">Shared</option>
                  <option value="private">Private</option>
                </select>
              </div>
              <button
                type="submit"
                className="w-full py-1.5 rounded-lg ds-accent-btn font-semibold text-xs transition-colors"
              >
                Save Event & Alarm
              </button>
            </form>
          )}

          <div className="flex-1 min-h-0 overflow-y-auto space-y-3 pr-0.5">
            <div>
              <h4 className="text-[11px] font-semibold ds-text-muted mb-1">
                Events ({selectedEvents.length})
              </h4>
              {selectedEvents.length === 0 ? (
                <p className="text-xs ds-text-muted">No events on {selectedDateStr}.</p>
              ) : (
                <div className="divide-y ds-border">
                  {selectedEvents.map((ev) => (
                    <div key={ev.id} className="py-2 flex items-center justify-between gap-2">
                      <div className="min-w-0">
                        <p className="text-xs font-medium ds-text truncate">{ev.title}</p>
                        <p className="text-[11px] ds-text-muted flex items-center gap-1.5">
                          <span className="capitalize">{ev.eventType}</span>
                          {ev.alarmTime && (
                            <>
                              <span aria-hidden="true">·</span>
                              <span className="inline-flex items-center gap-1 font-mono ds-accent-text">
                                <Bell className="w-3 h-3" />
                                {ev.alarmTime}
                              </span>
                            </>
                          )}
                        </p>
                      </div>
                      {!readOnly && ev.ownerId === currentUserId && (
                        <button
                          type="button"
                          onClick={() => onDeleteEvent(ev.id)}
                          aria-label={`Delete event "${ev.title}"`}
                          className="p-1 ds-text-muted hover:text-rose-500"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="pt-2 border-t ds-border">
              <h4 className="text-[11px] font-semibold ds-text-muted mb-1">
                Tasks ({selectedTasks.length})
              </h4>
              {selectedTasks.length === 0 ? (
                <div className="flex items-center gap-1.5 text-xs ds-text-muted">
                  <CalendarIcon className="w-3.5 h-3.5" />
                  <span>No tasks on this date.</span>
                </div>
              ) : (
                <ul className="divide-y ds-border">
                  {selectedTasks.map((t) => (
                    <li key={t.id} className="py-1.5 text-xs flex items-center justify-between gap-2">
                      <span className={t.completed ? 'line-through ds-text-muted' : 'ds-text-secondary'}>
                        {t.title}
                      </span>
                      <span className="ds-text-muted shrink-0">{t.subject}</span>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
