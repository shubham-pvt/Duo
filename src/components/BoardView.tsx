import React, { useState } from 'react';
import { CalendarClock, CheckCircle2, Plus } from 'lucide-react';
import type { TaskColumn, TaskItem } from '../types/study';
import { calculateTodayProgress } from '../utils/studyLogic';
import { TaskCard } from './TaskCard';

interface BoardViewProps {
  tasks: TaskItem[];
  onOpenNewTaskModal: (defaultColumn: TaskColumn) => void;
  onToggleComplete: (taskId: string) => void;
  onToggleSubtask: (taskId: string, subtaskId: string) => void;
  onAddSubtask: (taskId: string, title: string) => void;
  onMoveColumn: (taskId: string, target: TaskColumn) => void;
  onEditTask: (task: TaskItem) => void;
  onDeleteTask: (taskId: string) => void;
  onTaskTimerFinish: (task: TaskItem) => void;
}

export const BoardView: React.FC<BoardViewProps> = ({
  tasks,
  onOpenNewTaskModal,
  onToggleComplete,
  onToggleSubtask,
  onAddSubtask,
  onMoveColumn,
  onEditTask,
  onDeleteTask,
  onTaskTimerFinish,
}) => {
  const [boardTab, setBoardTab] = useState<'today' | 'tomorrow'>('today');
  const [backlogFilter, setBacklogFilter] = useState<'all' | 'pending' | 'completed'>('all');

  const todayAll = tasks.filter((t) => t.column === 'today');
  const todayActive = todayAll.filter((t) => !t.completed);
  const todayCompleted = todayAll.filter((t) => t.completed);

  const tomorrowTasks = tasks.filter((t) => t.column === 'tomorrow');
  const allBacklogTasks = tasks
    .filter((t) => t.column === 'backlog')
    .slice()
    .sort((a, b) => Number(a.completed) - Number(b.completed));

  const pendingBacklogCount = allBacklogTasks.filter((t) => !t.completed).length;
  const doneBacklogCount = allBacklogTasks.filter((t) => t.completed).length;

  const visibleBacklogTasks =
    backlogFilter === 'pending'
      ? allBacklogTasks.filter((t) => !t.completed)
      : backlogFilter === 'completed'
      ? allBacklogTasks.filter((t) => t.completed)
      : allBacklogTasks;

  const todayProgress = calculateTodayProgress(tasks);

  return (
    <div
      data-testid="board-view"
      className="h-full min-h-0 max-w-5xl w-full mx-auto flex flex-col gap-2.5 sm:gap-3 overflow-hidden relative"
    >
      {/* Two Board Tabs ONLY: Today & Tomorrow (No search bar, no 'Today' header text, no top '+') */}
      <div
        role="tablist"
        aria-label="Board day tabs"
        className="shrink-0 grid grid-cols-2 gap-1.5 p-1 rounded-xl ds-surface border ds-border"
      >
        <button
          type="button"
          role="tab"
          aria-selected={boardTab === 'today'}
          data-testid="board-tab-today"
          onClick={() => setBoardTab('today')}
          className={`py-2 text-xs sm:text-sm font-semibold rounded-lg transition-colors ${
            boardTab === 'today' ? 'ds-accent-btn' : 'ds-text-muted hover:ds-text'
          }`}
        >
          Today ({todayActive.length})
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={boardTab === 'tomorrow'}
          data-testid="board-tab-tomorrow"
          onClick={() => setBoardTab('tomorrow')}
          className={`py-2 text-xs sm:text-sm font-semibold rounded-lg transition-colors ${
            boardTab === 'tomorrow' ? 'ds-accent-btn' : 'ds-text-muted hover:ds-text'
          }`}
        >
          Tomorrow ({tomorrowTasks.length})
        </button>
      </div>

      {/* Active Tab Panel */}
      {boardTab === 'today' ? (
        <section
          aria-label="Today task list"
          data-testid="column-today"
          className="flex-1 min-h-0 border ds-border ds-surface rounded-xl overflow-hidden flex flex-col relative"
        >
          <div className="flex-1 min-h-0 overflow-y-auto pb-20">
            {todayAll.length === 0 ? (
              <div className="p-10 text-center space-y-2">
                <CheckCircle2 className="w-7 h-7 ds-text-muted mx-auto" />
                <p className="text-xs ds-text-muted">No tasks in Today yet.</p>
              </div>
            ) : (
              <>
                {/* Active Today Tasks */}
                <div data-testid="today-active-list">
                  {todayActive.length === 0 ? (
                    <div className="px-4 py-6 text-center">
                      <p className="text-xs ds-text-muted">All active Today tasks completed!</p>
                    </div>
                  ) : (
                    todayActive.map((task) => (
                      <TaskCard
                        key={task.id}
                        task={task}
                        onToggleComplete={onToggleComplete}
                        onToggleSubtask={onToggleSubtask}
                        onAddSubtask={onAddSubtask}
                        onMoveColumn={onMoveColumn}
                        onEditTask={onEditTask}
                        onDeleteTask={onDeleteTask}
                        onTaskTimerFinish={onTaskTimerFinish}
                      />
                    ))
                  )}
                </div>

                {/* Clearly Separated Completed Section at the Bottom of Today */}
                {todayCompleted.length > 0 && (
                  <div data-testid="today-completed-section" className="mt-1">
                    <div className="sticky top-0 z-10 px-4 py-2 border-t border-b ds-border ds-elevated flex items-center justify-between">
                      <span className="text-xs font-bold uppercase tracking-wider text-emerald-400">
                        Completed
                      </span>
                      <span className="text-[11px] font-mono tabular-nums ds-text-muted">
                        {todayCompleted.length}
                      </span>
                    </div>
                    {todayCompleted.map((task) => (
                      <TaskCard
                        key={task.id}
                        task={task}
                        onToggleComplete={onToggleComplete}
                        onToggleSubtask={onToggleSubtask}
                        onAddSubtask={onAddSubtask}
                        onMoveColumn={onMoveColumn}
                        onEditTask={onEditTask}
                        onDeleteTask={onDeleteTask}
                        onTaskTimerFinish={onTaskTimerFinish}
                      />
                    ))}
                  </div>
                )}
              </>
            )}
          </div>

          {/* Single Board Add Task Button inside Today */}
          <button
            type="button"
            onClick={() => onOpenNewTaskModal('today')}
            data-testid="board-add-task-btn"
            aria-label="Add task to Today"
            className="absolute bottom-[66px] sm:bottom-[74px] right-3 sm:right-4 z-20 h-10 sm:h-11 px-3.5 sm:px-4 rounded-full ds-accent-btn shadow-lg font-semibold text-xs sm:text-sm inline-flex items-center gap-1.5 hover:scale-[1.03] active:scale-95 transition-transform"
          >
            <Plus className="w-4 h-4" />
            <span>Add Task</span>
          </button>

          {/* Dynamic Progress Bar */}
          <div
            data-testid="today-progress-panel"
            className="shrink-0 px-3.5 sm:px-4 py-2 sm:py-3 border-t ds-border ds-elevated"
          >
            <div className="flex items-center justify-between text-xs mb-1.5 gap-2">
              <span className="font-medium ds-text-secondary">Daily Progress</span>
              <span
                data-testid="today-progress-text"
                className="font-mono tabular-nums font-semibold ds-text text-right"
              >
                {todayProgress.completed}/{todayProgress.total} tasks
                {todayProgress.totalSteps > 0
                  ? ` · ${todayProgress.completedSteps}/${todayProgress.totalSteps} steps`
                  : ''}{' '}
                · {todayProgress.percentage}%
              </span>
            </div>
            <div
              role="progressbar"
              aria-valuenow={todayProgress.percentage}
              aria-valuemin={0}
              aria-valuemax={100}
              aria-label="Today task and subtask completion percentage"
              className="w-full h-2 rounded-full ds-subtle overflow-hidden"
            >
              <div
                className="h-full bg-emerald-500 transition-all duration-300"
                style={{ width: `${todayProgress.percentage}%` }}
              />
            </div>
          </div>
        </section>
      ) : (
        <section
          aria-label="Tomorrow and Backlog task list"
          data-testid="column-tomorrow"
          className="flex-1 min-h-0 border ds-border ds-surface rounded-xl overflow-hidden flex flex-col relative"
        >
          <div className="flex-1 min-h-0 overflow-y-auto pb-20">
            {/* Upper: Tomorrow Tasks */}
            <div data-testid="tomorrow-active-list">
              {tomorrowTasks.length === 0 ? (
                <div className="p-8 text-center space-y-1.5">
                  <CalendarClock className="w-6 h-6 ds-text-muted mx-auto" />
                  <p className="text-xs ds-text-muted">
                    No tasks scheduled for tomorrow. Ready for new tasks.
                  </p>
                </div>
              ) : (
                tomorrowTasks.map((task) => (
                  <TaskCard
                    key={task.id}
                    task={task}
                    onToggleComplete={onToggleComplete}
                    onToggleSubtask={onToggleSubtask}
                    onAddSubtask={onAddSubtask}
                    onMoveColumn={onMoveColumn}
                    onEditTask={onEditTask}
                    onDeleteTask={onDeleteTask}
                    onTaskTimerFinish={onTaskTimerFinish}
                  />
                ))
              )}
            </div>

            {/* Labeled Dividing Line + Tasks: BACKLOG (only rendered when backlog tasks exist) */}
            {allBacklogTasks.length > 0 && (
              <>
                <div
                  data-testid="column-backlog"
                  className="sticky top-0 z-10 px-4 py-2 border-t-2 border-b ds-border ds-elevated flex items-center justify-between gap-2"
                >
                  <div className="flex items-center gap-2 min-w-0">
                    <span className="text-xs font-bold uppercase tracking-wider ds-accent-text">
                      Backlog
                    </span>
                    <span className="text-[11px] ds-text-muted tabular-nums truncate">
                      {pendingBacklogCount} pending · {doneBacklogCount} done
                    </span>
                  </div>

                  <div className="flex items-center gap-1 shrink-0">
                    {(['all', 'pending', 'completed'] as const).map((status) => (
                      <button
                        key={status}
                        type="button"
                        onClick={() => setBacklogFilter(status)}
                        className={`px-1.5 py-0.5 text-[10px] rounded capitalize transition-colors ${
                          backlogFilter === status
                            ? 'ds-accent-btn font-semibold'
                            : 'ds-text-muted hover:ds-text'
                        }`}
                      >
                        {status === 'completed' ? 'Done' : status}
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  {visibleBacklogTasks.length === 0 ? (
                    <div className="p-6 text-center">
                      <p className="text-xs ds-text-muted">
                        {backlogFilter === 'pending'
                          ? 'No pending tasks in Backlog.'
                          : 'No completed tasks in Backlog.'}
                      </p>
                    </div>
                  ) : (
                    visibleBacklogTasks.map((task) => (
                      <TaskCard
                        key={task.id}
                        task={task}
                        onToggleComplete={onToggleComplete}
                        onToggleSubtask={onToggleSubtask}
                        onAddSubtask={onAddSubtask}
                        onMoveColumn={onMoveColumn}
                        onEditTask={onEditTask}
                        onDeleteTask={onDeleteTask}
                        onTaskTimerFinish={onTaskTimerFinish}
                      />
                    ))
                  )}
                </div>
              </>
            )}
          </div>

          {/* Single Board Add Task Button inside Tomorrow */}
          <button
            type="button"
            onClick={() => onOpenNewTaskModal('tomorrow')}
            data-testid="board-add-task-btn"
            aria-label="Add task to Tomorrow"
            className="absolute bottom-3 sm:bottom-4 right-3 sm:right-4 z-20 h-10 sm:h-11 px-3.5 sm:px-4 rounded-full ds-accent-btn shadow-lg font-semibold text-xs sm:text-sm inline-flex items-center gap-1.5 hover:scale-[1.03] active:scale-95 transition-transform"
          >
            <Plus className="w-4 h-4" />
            <span>Add Task</span>
          </button>
        </section>
      )}
    </div>
  );
};
