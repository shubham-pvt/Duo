import React, { useEffect, useState } from 'react';
import { Plus, Trash2, X } from 'lucide-react';
import type {
  Subtask,
  TaskColumn,
  TaskItem,
  TaskPriority,
} from '../types/study';
import { addDaysToDateStr, generateId, toDateStr } from '../utils/studyLogic';
import { ScrollTimePicker } from './ScrollTimePicker';

interface TaskModalProps {
  open: boolean;
  editingTask: TaskItem | null;
  defaultColumn: TaskColumn;
  defaultDateStr?: string;
  onClose: () => void;
  onSave: (payload: {
    id?: string;
    title: string;
    column: TaskColumn;
    dateStr: string;
    priority: TaskPriority;
    alarmTime: string;
    timerMinutes: number;
    subtasks: Subtask[];
  }) => void;
}

export const TaskModal: React.FC<TaskModalProps> = ({
  open,
  editingTask,
  defaultColumn,
  defaultDateStr,
  onClose,
  onSave,
}) => {
  const todayStr = toDateStr(new Date());
  const [title, setTitle] = useState('');
  const [priority, setPriority] = useState<TaskPriority>('medium');
  const [alarmTime, setAlarmTime] = useState('');
  const [timerMinutes, setTimerMinutes] = useState(25);
  const [subtasks, setSubtasks] = useState<Subtask[]>([]);
  const [stepInput, setStepInput] = useState('');

  useEffect(() => {
    if (!open) return;
    if (editingTask) {
      setTitle(editingTask.title);
      setPriority(editingTask.priority);
      setAlarmTime(editingTask.alarmTime);
      setTimerMinutes(editingTask.timerMinutes);
      setSubtasks(editingTask.subtasks);
    } else {
      setTitle('');
      setPriority('medium');
      setAlarmTime('');
      setTimerMinutes(25);
      setSubtasks([]);
    }
    setStepInput('');
  }, [open, editingTask]);

  if (!open) return null;

  const targetColumn: TaskColumn = editingTask ? editingTask.column : defaultColumn;
  const targetDateStr = editingTask
    ? editingTask.dateStr || todayStr
    : defaultDateStr ||
      (targetColumn === 'tomorrow' ? addDaysToDateStr(todayStr, 1) : todayStr);

  const handleAddSubtask = () => {
    const trimmed = stepInput.trim();
    if (!trimmed) return;
    setSubtasks((prev) => [...prev, { id: generateId('sub'), title: trimmed, done: false }]);
    setStepInput('');
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = title.trim();
    if (!trimmed) return;
    onSave({
      id: editingTask?.id,
      title: trimmed,
      column: targetColumn,
      dateStr: targetDateStr,
      priority,
      alarmTime,
      timerMinutes: Math.max(0, Math.min(600, Number(timerMinutes) || 0)),
      subtasks,
    });
    onClose();
  };

  const targetLabel =
    targetColumn === 'tomorrow'
      ? 'Tomorrow'
      : targetColumn === 'backlog'
      ? 'Backlog'
      : 'Today';

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={editingTask ? 'Edit study task' : `Create ${targetLabel} task`}
      className="fixed inset-0 z-50 bg-black/70 flex items-center justify-center p-4"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="w-full max-w-lg border ds-border ds-surface rounded-xl overflow-hidden max-h-[90dvh] flex flex-col">
        <div className="px-5 py-4 border-b ds-border flex items-center justify-between">
          <div>
            <h2 className="text-base font-semibold ds-text">
              {editingTask ? 'Edit Task' : `Add Task · ${targetLabel}`}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close task modal"
            className="p-1.5 rounded-lg ds-text-muted hover:ds-text"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-5 space-y-4 overflow-y-auto">
          {/* Title */}
          <div>
            <label htmlFor="task-title" className="block text-xs font-medium ds-text-secondary mb-1">
              Title
            </label>
            <input
              id="task-title"
              type="text"
              required
              autoFocus
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g. Complete Thermodynamics Numericals"
              className="w-full px-3 py-2 text-sm rounded-lg border ds-input"
            />
          </div>

          {/* Priority & Alarm */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label htmlFor="task-prio" className="block text-xs font-medium ds-text-secondary mb-1">
                Priority
              </label>
              <select
                id="task-prio"
                value={priority}
                onChange={(e) => setPriority(e.target.value as TaskPriority)}
                className="w-full px-2.5 py-2 text-xs rounded-lg border ds-input"
              >
                <option value="high">High priority</option>
                <option value="medium">Medium priority</option>
                <option value="low">Low priority</option>
              </select>
            </div>

            <div>
              <label htmlFor="task-alarm" className="block text-xs font-medium ds-text-secondary mb-1">
                Alarm
              </label>
              <input
                id="task-alarm"
                type="time"
                value={alarmTime}
                onChange={(e) => setAlarmTime(e.target.value)}
                className="w-full px-2.5 py-2 text-xs font-mono rounded-lg border ds-input"
              />
            </div>
          </div>

          {/* Task Countdown Timer */}
          <div className="flex flex-wrap items-center justify-between gap-3 p-3 rounded-lg border ds-border ds-elevated">
            <div>
              <p className="text-xs font-medium ds-text-secondary">
                Task Countdown Timer
              </p>
              <p className="text-[11px] ds-text-muted mt-0.5 font-mono tabular-nums">
                {String(Math.floor(timerMinutes / 60)).padStart(2, '0')}h{' '}
                {String(timerMinutes % 60).padStart(2, '0')}m ({timerMinutes} min)
              </p>
            </div>
            <ScrollTimePicker
              compact
              primaryValue={Math.floor(timerMinutes / 60)}
              secondaryValue={timerMinutes % 60}
              primaryMax={6}
              secondaryMax={59}
              primaryLabel="hr"
              secondaryLabel="min"
              ariaLabelPrefix="Task timer"
              onChange={(hrs, mins) => setTimerMinutes(Math.min(600, hrs * 60 + mins))}
            />
          </div>

          {/* Sub-tasks (Steps) */}
          <div className="pt-2 border-t ds-border space-y-2">
            <label className="block text-xs font-medium ds-text-secondary">
              Sub-tasks / Steps ({subtasks.length})
            </label>
            <div className="flex items-center gap-2">
              <input
                type="text"
                value={stepInput}
                onChange={(e) => setStepInput(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    handleAddSubtask();
                  }
                }}
                placeholder="Add step (e.g. Section A MCQs)"
                aria-label="Subtask step title"
                className="flex-1 min-w-0 px-3 py-1.5 text-xs rounded-lg border ds-input"
              />
              <button
                type="button"
                onClick={handleAddSubtask}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border ds-border ds-elevated text-xs font-medium ds-text"
              >
                <Plus className="w-3.5 h-3.5" />
                Add Step
              </button>
            </div>
            {subtasks.length > 0 && (
              <ul className="space-y-1 max-h-28 overflow-y-auto">
                {subtasks.map((s) => (
                  <li key={s.id} className="flex items-center justify-between text-xs py-1 px-2 rounded ds-elevated">
                    <span className="ds-text-secondary truncate">{s.title}</span>
                    <button
                      type="button"
                      onClick={() => setSubtasks((prev) => prev.filter((x) => x.id !== s.id))}
                      aria-label={`Remove step "${s.title}"`}
                      className="ds-text-muted hover:text-rose-500 ml-2"
                    >
                      <Trash2 className="w-3 h-3" />
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>

          <div className="pt-3 border-t ds-border flex items-center justify-end gap-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-lg border ds-border ds-elevated text-xs font-medium ds-text-secondary hover:ds-text"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="px-4 py-2 rounded-lg ds-accent-btn font-semibold text-xs transition-colors"
            >
              {editingTask ? 'Save Changes' : 'Create Task'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
