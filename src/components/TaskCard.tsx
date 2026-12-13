import React, { useEffect, useState } from 'react';
import {
  ArrowRight,
  Bell,
  Check,
  ChevronDown,
  ChevronRight,
  Edit3,
  Pause,
  Play,
  Plus,
  RotateCcw,
  Trash2,
} from 'lucide-react';
import type { TaskColumn, TaskItem } from '../types/study';
import { formatDurationClock, generateId } from '../utils/studyLogic';

interface TaskCardProps {
  task: TaskItem;
  readOnly?: boolean;
  onToggleComplete: (taskId: string) => void;
  onToggleSubtask: (taskId: string, subtaskId: string) => void;
  onAddSubtask: (taskId: string, title: string) => void;
  onMoveColumn: (taskId: string, target: TaskColumn) => void;
  onEditTask: (task: TaskItem) => void;
  onDeleteTask: (taskId: string) => void;
  onTaskTimerFinish: (task: TaskItem) => void;
}

export const TaskCard: React.FC<TaskCardProps> = ({
  task,
  readOnly = false,
  onToggleComplete,
  onToggleSubtask,
  onAddSubtask,
  onMoveColumn,
  onEditTask,
  onDeleteTask,
  onTaskTimerFinish,
}) => {
  const [expanded, setExpanded] = useState(false);
  const [newStep, setNewStep] = useState('');
  const [timerActive, setTimerActive] = useState(false);
  const [remainingSec, setRemainingSec] = useState((task.timerMinutes || 25) * 60);

  useEffect(() => {
    setRemainingSec((task.timerMinutes || 25) * 60);
    setTimerActive(false);
  }, [task.id, task.timerMinutes]);

  useEffect(() => {
    if (!timerActive) return;
    const id = window.setInterval(() => {
      setRemainingSec((prev) => (prev <= 1 ? 0 : prev - 1));
    }, 1000);
    return () => window.clearInterval(id);
  }, [timerActive]);

  useEffect(() => {
    if (!timerActive || remainingSec > 0) return;
    setTimerActive(false);
    onTaskTimerFinish(task);
  }, [timerActive, remainingSec, task, onTaskTimerFinish]);

  const completedSubtasks = task.subtasks.filter((s) => s.done).length;
  const subtaskPct =
    task.subtasks.length > 0 ? Math.round((completedSubtasks / task.subtasks.length) * 100) : 0;

  const handleStepSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = newStep.trim();
    if (!trimmed) return;
    onAddSubtask(task.id, trimmed);
    setNewStep('');
  };

  const canComplete = task.column !== 'tomorrow';
  const nextMoveTarget: TaskColumn =
    task.column === 'today' ? 'tomorrow' : task.column === 'tomorrow' ? 'backlog' : 'today';

  const nextMoveLabel =
    nextMoveTarget === 'tomorrow'
      ? 'Move to Tomorrow'
      : nextMoveTarget === 'backlog'
      ? 'Move to Backlog'
      : 'Move to Today';

  return (
    <div className="group py-3 px-4 border-b ds-border last:border-b-0 hover:bg-white/[0.025] transition-colors">
      <div className="flex items-start gap-3">
        {/* Tactile Checkbox (strictly omitted for Tomorrow tasks) */}
        {canComplete && (
          <button
            type="button"
            disabled={readOnly}
            onClick={() => onToggleComplete(task.id)}
            aria-label={task.completed ? `Mark "${task.title}" incomplete` : `Mark "${task.title}" complete`}
            className={`mt-0.5 w-5 h-5 rounded-full border-[1.75px] flex items-center justify-center shrink-0 transition-all ${
              task.completed
                ? 'bg-emerald-500 border-emerald-500 text-white'
                : 'ds-border hover:border-[var(--accent)] text-transparent'
            } ${readOnly ? 'opacity-70 cursor-default' : ''}`}
          >
            <Check className="w-3 h-3" strokeWidth={2.75} />
          </button>
        )}

        <div className="flex-1 min-w-0">
          {/* Line 1: Clean Title + Inline Play Timer Pill */}
          <div className="flex items-start justify-between gap-2.5">
            <p
              className={`text-[13.5px] sm:text-sm font-medium leading-snug break-words ${
                task.completed ? 'line-through ds-text-muted' : 'ds-text'
              }`}
            >
              {task.title}
            </p>

            {!readOnly && task.timerMinutes > 0 && (
              <div className="inline-flex items-center gap-1 shrink-0">
                <button
                  type="button"
                  onClick={() => {
                    if (!timerActive && remainingSec <= 0) {
                      setRemainingSec((task.timerMinutes || 25) * 60);
                    }
                    setTimerActive((v) => !v);
                  }}
                  aria-label={timerActive ? `Pause timer for "${task.title}"` : `Start timer for "${task.title}"`}
                  className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-mono tabular-nums transition-colors ${
                    timerActive
                      ? 'ds-accent-btn font-semibold'
                      : 'ds-elevated ds-text-secondary hover:ds-text'
                  }`}
                >
                  {timerActive ? <Pause className="w-2.5 h-2.5" /> : <Play className="w-2.5 h-2.5 ds-accent-text" />}
                  <span>{formatDurationClock(remainingSec)}</span>
                </button>
                {remainingSec !== task.timerMinutes * 60 && (
                  <button
                    type="button"
                    onClick={() => {
                      setTimerActive(false);
                      setRemainingSec(task.timerMinutes * 60);
                    }}
                    aria-label={`Reset timer for "${task.title}"`}
                    className="p-0.5 ds-text-muted hover:ds-text"
                  >
                    <RotateCcw className="w-3 h-3" />
                  </button>
                )}
              </div>
            )}
          </div>

          {/* Line 2: Quiet Unboxed Metadata + Subtle Actions */}
          <div className="mt-1 flex items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-x-1.5 gap-y-0.5 text-[11px] ds-text-muted min-w-0">
              <span
                className={
                  task.priority === 'high'
                    ? 'text-rose-400 font-medium capitalize'
                    : task.priority === 'medium'
                    ? 'ds-text-secondary capitalize'
                    : 'ds-text-muted capitalize'
                }
              >
                {task.priority}
              </span>
              {task.column === 'backlog' && (
                <>
                  <span aria-hidden="true">·</span>
                  <span
                    data-testid="backlog-task-status"
                    className={task.completed ? 'text-emerald-400' : 'text-amber-400'}
                  >
                    {task.completed
                      ? 'Done'
                      : task.dateStr
                      ? `Pending (${task.dateStr})`
                      : 'Pending'}
                  </span>
                </>
              )}
              {task.alarmTime && (
                <>
                  <span aria-hidden="true">·</span>
                  <span className="inline-flex items-center gap-0.5 font-mono tabular-nums ds-accent-text">
                    <Bell className="w-2.5 h-2.5" />
                    {task.alarmTime}
                  </span>
                </>
              )}
              {!readOnly && (
                <>
                  <span aria-hidden="true">·</span>
                  <button
                    type="button"
                    onClick={() => setExpanded((e) => !e)}
                    aria-expanded={expanded}
                    className="inline-flex items-center gap-0.5 ds-text-muted hover:ds-text transition-colors"
                  >
                    {expanded ? <ChevronDown className="w-3 h-3" /> : <ChevronRight className="w-3 h-3" />}
                    <span className="tabular-nums">
                      {task.subtasks.length > 0
                        ? `${completedSubtasks}/${task.subtasks.length} steps`
                        : 'Steps'}
                    </span>
                  </button>
                </>
              )}
            </div>

            {!readOnly && (
              <div className="flex items-center gap-0.5 shrink-0 opacity-60 group-hover:opacity-100 transition-opacity">
                <button
                  type="button"
                  onClick={() => onMoveColumn(task.id, nextMoveTarget)}
                  aria-label={`${nextMoveLabel} for "${task.title}"`}
                  title={nextMoveLabel}
                  className="p-1 rounded ds-text-muted hover:ds-accent-text transition-colors"
                >
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => onEditTask(task)}
                  aria-label={`Edit "${task.title}"`}
                  title="Edit task"
                  className="p-1 rounded ds-text-muted hover:ds-text transition-colors"
                >
                  <Edit3 className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => onDeleteTask(task.id)}
                  aria-label={`Delete "${task.title}"`}
                  title="Delete task"
                  className="p-1 rounded ds-text-muted hover:text-rose-500 transition-colors"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            )}
          </div>

          {/* Slim Engross Inline Progress Track when Task Has Steps */}
          {task.subtasks.length > 0 && (
            <div className="mt-2 h-1 w-full rounded-full ds-subtle overflow-hidden">
              <div
                className="h-full transition-all duration-300"
                style={{ width: `${subtaskPct}%`, backgroundColor: 'var(--accent)' }}
              />
            </div>
          )}

          {/* Expandable Subtask Breakdown Checklist */}
          {expanded && !readOnly && (
            <div className="mt-2.5 pl-1 border-t ds-border pt-2 space-y-1.5">
              {task.subtasks.map((sub) =>
                canComplete ? (
                  <label
                    key={sub.id}
                    className="flex items-center gap-2 text-xs ds-text-secondary cursor-pointer"
                  >
                    <input
                      type="checkbox"
                      checked={sub.done}
                      onChange={() => onToggleSubtask(task.id, sub.id)}
                      className="rounded ds-border accent-emerald-500"
                    />
                    <span className={sub.done ? 'line-through ds-text-muted' : ''}>
                      {sub.title}
                    </span>
                  </label>
                ) : (
                  <div
                    key={sub.id}
                    className="flex items-center gap-2 text-xs ds-text-secondary"
                  >
                    <span className="w-1.5 h-1.5 rounded-full ds-subtle border ds-border shrink-0" />
                    <span>{sub.title}</span>
                  </div>
                )
              )}
              <form onSubmit={handleStepSubmit} className="flex items-center gap-1.5 pt-1">
                <input
                  type="text"
                  value={newStep}
                  onChange={(e) => setNewStep(e.target.value)}
                  placeholder="Add step..."
                  aria-label={`Add sub-step for "${task.title}"`}
                  className="flex-1 min-w-0 px-2 py-1 text-xs rounded-lg border ds-input"
                />
                <button
                  type="submit"
                  aria-label={`Confirm sub-step for "${task.title}"`}
                  className="p-1 rounded-lg ds-accent-btn"
                >
                  <Plus className="w-3.5 h-3.5" />
                </button>
              </form>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export function createSubtaskItem(title: string) {
  return { id: generateId('sub'), title, done: false };
}
