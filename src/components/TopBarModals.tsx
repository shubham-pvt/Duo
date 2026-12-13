import React from 'react';
import { Bell, CalendarDays, X } from 'lucide-react';
import type {
  ActivityLogItem,
  CalendarEvent,
  CalendarEventType,
  TaskItem,
  VisibilityMode,
} from '../types/study';
import { CalendarView } from './CalendarView';

interface NotificationsModalProps {
  open: boolean;
  title: string;
  subtitle?: string;
  activities: ActivityLogItem[];
  onClose: () => void;
}

export const NotificationsModal: React.FC<NotificationsModalProps> = ({
  open,
  title,
  subtitle,
  activities,
  onClose,
}) => {
  if (!open) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={title}
      className="fixed inset-0 z-50 bg-black/65 flex items-center justify-center p-3 sm:p-4"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="w-full max-w-md h-[80dvh] max-h-[80dvh] border ds-border ds-surface rounded-2xl overflow-hidden flex flex-col shadow-2xl">
        <div className="px-4 py-3.5 border-b ds-border flex items-center justify-between gap-2 shrink-0">
          <div className="flex items-center gap-2 min-w-0">
            <Bell className="w-4 h-4 ds-accent-text shrink-0" />
            <div className="min-w-0">
              <h2 className="text-sm font-bold ds-text truncate">{title}</h2>
              {subtitle && <p className="text-[11px] ds-text-muted truncate">{subtitle}</p>}
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close notifications"
            className="p-1.5 rounded-lg ds-elevated ds-text-muted hover:ds-text"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="flex-1 min-h-0 overflow-y-auto divide-y ds-border">
          {activities.length === 0 ? (
            <div className="p-10 text-center space-y-2">
              <Bell className="w-6 h-6 ds-text-muted mx-auto" />
              <p className="text-xs ds-text-muted">No notifications recorded yet.</p>
            </div>
          ) : (
            activities.slice(0, 40).map((item) => {
              const timeLabel = new Date(item.createdAtMs).toLocaleTimeString([], {
                hour: '2-digit',
                minute: '2-digit',
              });
              return (
                <div key={item.id} className="px-4 py-3 space-y-1">
                  <p className="text-xs font-medium ds-text leading-relaxed">{item.message}</p>
                  <div className="flex items-center gap-2 text-[11px] ds-text-muted">
                    <span>{item.actorName}</span>
                    <span aria-hidden="true">·</span>
                    <span className="capitalize">{item.eventType}</span>
                    <span aria-hidden="true">·</span>
                    <span className="font-mono tabular-nums">{timeLabel}</span>
                  </div>
                </div>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
};

interface CalendarModalProps {
  open: boolean;
  title: string;
  readOnly?: boolean;
  events: CalendarEvent[];
  tasks: TaskItem[];
  ownerId: string;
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
  onClose: () => void;
}

export const CalendarModal: React.FC<CalendarModalProps> = ({
  open,
  title,
  readOnly = false,
  events,
  tasks,
  ownerId,
  defaultVisibility,
  onAddEvent,
  onDeleteEvent,
  onAssignTaskOnDate,
  onClose,
}) => {
  if (!open) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={title}
      className="fixed inset-0 z-50 bg-black/65 flex items-center justify-center p-2.5 sm:p-4"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="w-full max-w-5xl h-[88dvh] max-h-[88dvh] border ds-border ds-surface rounded-2xl overflow-hidden flex flex-col shadow-2xl">
        <div className="px-4 py-3 border-b ds-border flex items-center justify-between gap-2 shrink-0">
          <div className="flex items-center gap-2 min-w-0">
            <CalendarDays className="w-4 h-4 ds-accent-text shrink-0" />
            <h2 className="text-sm font-bold ds-text truncate">{title}</h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close calendar"
            className="p-1.5 rounded-lg ds-elevated ds-text-muted hover:ds-text"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="flex-1 min-h-0 overflow-hidden p-3 sm:p-4 ds-canvas">
          <CalendarView
            events={events}
            tasks={tasks}
            currentUserId={ownerId}
            readOnly={readOnly}
            defaultVisibility={defaultVisibility}
            onAddEvent={onAddEvent}
            onDeleteEvent={onDeleteEvent}
            onAssignTaskOnDate={(d) => {
              onClose();
              onAssignTaskOnDate(d);
            }}
          />
        </div>
      </div>
    </div>
  );
};
