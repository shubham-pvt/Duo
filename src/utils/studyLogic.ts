import type {
  ActivityLogItem,
  CalendarEvent,
  CoupleSpace,
  MilestoneDefinition,
  StudySession,
  TaskItem,
  ThemeId,
} from '../types/study';

export interface ThemeMeta {
  id: ThemeId;
  label: string;
  isDark: boolean;
  canvasHex: string;
  surfaceHex: string;
  accentHex: string;
  badgeText?: string;
}

export const STUDY_THEMES: ThemeMeta[] = [
  {
    id: 'midnight',
    label: 'Midnight Slate',
    isDark: true,
    canvasHex: '#0B0F17',
    surfaceHex: '#121826',
    accentHex: '#F59E0B',
  },
  {
    id: 'neon',
    label: 'Neon Cyber',
    isDark: true,
    canvasHex: '#050510',
    surfaceHex: '#0B0E21',
    accentHex: '#00F5D4',
    badgeText: 'Glow',
  },
  {
    id: 'romantic',
    label: 'Romantic Hearts',
    isDark: true,
    canvasHex: '#160711',
    surfaceHex: '#240C1B',
    accentHex: '#FF4D8D',
    badgeText: 'Hearts',
  },
  {
    id: 'aurora',
    label: 'Northern Aurora',
    isDark: true,
    canvasHex: '#051319',
    surfaceHex: '#0A1E26',
    accentHex: '#2DD4BF',
    badgeText: 'Aurora',
  },
  {
    id: 'sunset',
    label: 'Sunset Synth',
    isDark: true,
    canvasHex: '#170C17',
    surfaceHex: '#241223',
    accentHex: '#FB7185',
    badgeText: 'Dusk',
  },
  {
    id: 'royal',
    label: 'Royal Obsidian',
    isDark: true,
    canvasHex: '#0C0B0E',
    surfaceHex: '#16141A',
    accentHex: '#EAB308',
    badgeText: 'Gold',
  },
  {
    id: 'forest',
    label: 'Pine Forest',
    isDark: true,
    canvasHex: '#07110D',
    surfaceHex: '#0F1F18',
    accentHex: '#34D399',
  },
  {
    id: 'espresso',
    label: 'Warm Espresso',
    isDark: true,
    canvasHex: '#130D0A',
    surfaceHex: '#1E1511',
    accentHex: '#FBBF24',
  },
  {
    id: 'twilight',
    label: 'Indigo Twilight',
    isDark: true,
    canvasHex: '#0B0C18',
    surfaceHex: '#15172D',
    accentHex: '#818CF8',
  },
  {
    id: 'daylight',
    label: 'Crisp Daylight',
    isDark: false,
    canvasHex: '#F3F6FB',
    surfaceHex: '#FFFFFF',
    accentHex: '#D97706',
  },
  {
    id: 'paper',
    label: 'Warm Paper',
    isDark: false,
    canvasHex: '#F4EEE1',
    surfaceHex: '#FFFDF7',
    accentHex: '#B45309',
  },
];

export const PROFILE_BANNER_PRESETS: { id: string; label: string; gradient: string }[] = [
  { id: 'nebula', label: 'Midnight Nebula', gradient: 'linear-gradient(135deg, #0f172a 0%, #312e81 55%, #f59e0b 100%)' },
  { id: 'cyber', label: 'Neon Pulse', gradient: 'linear-gradient(135deg, #050510 0%, #0ea5e9 50%, #ec4899 100%)' },
  { id: 'hearts', label: 'Velvet Rose', gradient: 'linear-gradient(135deg, #2b091c 0%, #9d174d 55%, #fb7185 100%)' },
  { id: 'aurora', label: 'Aurora Pine', gradient: 'linear-gradient(135deg, #042f2e 0%, #0f766e 50%, #34d399 100%)' },
  { id: 'royal', label: 'Imperial Gold', gradient: 'linear-gradient(135deg, #18181b 0%, #3f3f46 55%, #eab308 100%)' },
];

export const SUBJECT_OPTIONS = [
  'Mathematics',
  'Physics',
  'Chemistry',
  'Biology',
  'Computer Science',
  'English',
  'Mock Paper',
  'General',
] as const;

export const MILESTONES: MilestoneDefinition[] = [
  {
    id: 'first_sync',
    title: 'First Bond Synced',
    description: 'Linked two study profiles with a secret Bond Code.',
    targetLabel: '1 Bond Link',
  },
  {
    id: 'five_tasks_day',
    title: 'Daily Momentum',
    description: 'Completed 5 or more tasks in a single study day.',
    targetLabel: '5 Tasks / Day',
  },
  {
    id: 'streak_7',
    title: '7-Day Consistency',
    description: 'Maintained a 7-day active study streak.',
    targetLabel: '7-Day Streak',
  },
  {
    id: 'duo_hours_10',
    title: '10-Hour Focus Duo',
    description: 'Logged 600+ combined focus minutes together.',
    targetLabel: '10 Hours Focus',
  },
  {
    id: 'tasks_25',
    title: '25 Tasks Mastered',
    description: 'Checked off 25 total tasks across study sessions.',
    targetLabel: '25 Tasks Done',
  },
];

export function toDateStr(date: Date = new Date()): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function addDaysToDateStr(dateStr: string, days: number): string {
  const [y, m, d] = dateStr.split('-').map(Number);
  const dt = new Date(y, (m || 1) - 1, d || 1);
  dt.setDate(dt.getDate() + days);
  return toDateStr(dt);
}

export function daysBetweenDateStr(fromDateStr: string, toTargetDateStr: string): number {
  const [y1, m1, d1] = fromDateStr.split('-').map(Number);
  const [y2, m2, d2] = toTargetDateStr.split('-').map(Number);
  const utc1 = Date.UTC(y1, (m1 || 1) - 1, d1 || 1);
  const utc2 = Date.UTC(y2, (m2 || 1) - 1, d2 || 1);
  return Math.round((utc2 - utc1) / (1000 * 60 * 60 * 24));
}

export function generateId(prefix = 'id'): string {
  const rand = Math.random().toString(36).slice(2, 8);
  return `${prefix}_${Date.now().toString(36)}_${rand}`.replace(/[^a-zA-Z0-9_-]/g, '');
}

export function generateBondCode(): string {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let suffix = '';
  for (let i = 0; i < 4; i++) {
    suffix += chars[Math.floor(Math.random() * chars.length)];
  }
  return `COUPLE-${suffix}`;
}

export interface ProgressStats {
  total: number;
  completed: number;
  percentage: number;
  completedUnits: number;
  totalSteps: number;
  completedSteps: number;
}

export function calculateTodayProgress(tasks: TaskItem[]): ProgressStats {
  const todayTasks = tasks.filter((t) => t.column === 'today');
  const total = todayTasks.length;
  if (total === 0) {
    return {
      total: 0,
      completed: 0,
      percentage: 0,
      completedUnits: 0,
      totalSteps: 0,
      completedSteps: 0,
    };
  }

  let completed = 0;
  let completedUnits = 0;
  let totalSteps = 0;
  let completedSteps = 0;

  for (const t of todayTasks) {
    const stepsCount = t.subtasks?.length ?? 0;
    const doneSteps = t.subtasks ? t.subtasks.filter((s) => s.done).length : 0;
    totalSteps += stepsCount;

    if (t.completed) {
      completed += 1;
      completedUnits += 1;
      completedSteps += stepsCount;
    } else if (stepsCount > 0) {
      completedUnits += doneSteps / stepsCount;
      completedSteps += doneSteps;
    }
  }

  const percentage = Math.min(100, Math.round((completedUnits / total) * 100));
  return {
    total,
    completed,
    percentage,
    completedUnits: Number(completedUnits.toFixed(2)),
    totalSteps,
    completedSteps,
  };
}

export interface RolloverResult {
  updatedTasks: TaskItem[];
  removedTaskIds: string[];
  clearedCompletedCount: number;
  movedToBacklogCount: number;
  movedToTodayCount: number;
  recurringGeneratedCount: number;
  rolloverDate: string;
}

export function performMidnightRollover(
  tasks: TaskItem[],
  currentDateStr: string,
  lastRolloverDate: string
): RolloverResult {
  if (lastRolloverDate === currentDateStr) {
    return {
      updatedTasks: tasks,
      removedTaskIds: [],
      clearedCompletedCount: 0,
      movedToBacklogCount: 0,
      movedToTodayCount: 0,
      recurringGeneratedCount: 0,
      rolloverDate: currentDateStr,
    };
  }

  let clearedCompletedCount = 0;
  let movedToBacklogCount = 0;
  let movedToTodayCount = 0;
  let recurringGeneratedCount = 0;
  const tomorrowStr = addDaysToDateStr(currentDateStr, 1);

  const nextTasks: TaskItem[] = [];
  const removedTaskIds: string[] = [];

  for (const task of tasks) {
    if (task.column === 'today') {
      if (!task.completed) {
        movedToBacklogCount += 1;
        nextTasks.push({
          ...task,
          column: 'backlog',
        });
      } else {
        if (task.repeatRule === 'daily') {
          recurringGeneratedCount += 1;
          nextTasks.push({
            ...task,
            completed: false,
            completedAtMs: 0,
            column: 'today',
            dateStr: currentDateStr,
            subtasks: task.subtasks.map((s) => ({ ...s, done: false })),
          });
        } else if (task.repeatRule === 'weekly') {
          recurringGeneratedCount += 1;
          nextTasks.push({
            ...task,
            completed: false,
            completedAtMs: 0,
            column: 'backlog',
            dateStr: addDaysToDateStr(currentDateStr, 7),
            subtasks: task.subtasks.map((s) => ({ ...s, done: false })),
          });
        } else {
          // Rule 1: Completed tasks from previous day automatically vanish/clear out
          clearedCompletedCount += 1;
          removedTaskIds.push(task.id);
        }
      }
    } else if (task.column === 'tomorrow') {
      // Rule 2: All Tomorrow tasks shift up into Today, making Tomorrow empty
      movedToTodayCount += 1;
      nextTasks.push({
        ...task,
        column: 'today',
        completed: false,
        completedAtMs: 0,
        dateStr: currentDateStr,
      });
    } else {
      if (task.completed) {
        // Clear completed backlog tasks from previous day so only pending backlog remains
        clearedCompletedCount += 1;
        removedTaskIds.push(task.id);
      } else if (task.dateStr === currentDateStr) {
        movedToTodayCount += 1;
        nextTasks.push({
          ...task,
          column: 'today',
        });
      } else if (task.dateStr === tomorrowStr) {
        nextTasks.push({
          ...task,
          column: 'tomorrow',
        });
      } else {
        nextTasks.push(task);
      }
    }
  }

  return {
    updatedTasks: nextTasks,
    removedTaskIds,
    clearedCompletedCount,
    movedToBacklogCount,
    movedToTodayCount,
    recurringGeneratedCount,
    rolloverDate: currentDateStr,
  };
}

export function calculateStreak(completionDates: string[], todayStr: string): { current: number; longest: number } {
  const uniqueSorted = Array.from(new Set(completionDates)).sort();
  if (uniqueSorted.length === 0) {
    return { current: 0, longest: 0 };
  }

  let longest = 1;
  let run = 1;
  for (let i = 1; i < uniqueSorted.length; i++) {
    const diff = daysBetweenDateStr(uniqueSorted[i - 1], uniqueSorted[i]);
    if (diff === 1) {
      run += 1;
      if (run > longest) longest = run;
    } else if (diff > 1) {
      run = 1;
    }
  }

  const set = new Set(uniqueSorted);
  const yesterdayStr = addDaysToDateStr(todayStr, -1);
  let cursor = set.has(todayStr) ? todayStr : set.has(yesterdayStr) ? yesterdayStr : '';
  if (!cursor) {
    return { current: 0, longest };
  }

  let current = 0;
  while (set.has(cursor)) {
    current += 1;
    cursor = addDaysToDateStr(cursor, -1);
  }

  return { current, longest: Math.max(longest, current) };
}

export function calculateCoupleStreak(
  userDates: string[],
  partnerDates: string[],
  todayStr: string
): { current: number; longest: number } {
  const partnerSet = new Set(partnerDates);
  const sharedDates = userDates.filter((d) => partnerSet.has(d));
  return calculateStreak(sharedDates, todayStr);
}

export function filterVisiblePartnerTasks(tasks: TaskItem[], partnerUid: string): TaskItem[] {
  return tasks.filter((t) => t.ownerId === partnerUid && t.visibility === 'shared');
}

export interface DailyMetricPoint {
  dateStr: string;
  label: string;
  tasksCompleted: number;
  focusMinutes: number;
}

export interface SubjectBreakdownPoint {
  subject: string;
  tasksCompleted: number;
  focusMinutes: number;
}

export interface AnalyticsSummary {
  dailyPoints: DailyMetricPoint[];
  subjectBreakdown: SubjectBreakdownPoint[];
  totalCompleted: number;
  totalFocusMinutes: number;
}

export function buildAnalytics(
  tasks: TaskItem[],
  sessions: StudySession[],
  referenceDateStr: string,
  daysCount: 7 | 30 = 7
): AnalyticsSummary {
  const dailyPoints: DailyMetricPoint[] = [];
  const dateIndex = new Map<string, DailyMetricPoint>();

  for (let i = daysCount - 1; i >= 0; i--) {
    const dateStr = addDaysToDateStr(referenceDateStr, -i);
    const [, m, d] = dateStr.split('-');
    const point: DailyMetricPoint = {
      dateStr,
      label: `${m}/${d}`,
      tasksCompleted: 0,
      focusMinutes: 0,
    };
    dailyPoints.push(point);
    dateIndex.set(dateStr, point);
  }

  const subjectMap = new Map<string, SubjectBreakdownPoint>();
  const ensureSubject = (subj: string) => {
    const key = subj || 'General';
    let entry = subjectMap.get(key);
    if (!entry) {
      entry = { subject: key, tasksCompleted: 0, focusMinutes: 0 };
      subjectMap.set(key, entry);
    }
    return entry;
  };

  let totalCompleted = 0;
  let totalFocusMinutes = 0;

  for (const t of tasks) {
    if (t.completed && t.completedAtMs > 0) {
      const completedDate = toDateStr(new Date(t.completedAtMs));
      const point = dateIndex.get(completedDate);
      if (point) {
        point.tasksCompleted += 1;
        totalCompleted += 1;
        ensureSubject(t.subject).tasksCompleted += 1;
      }
    }
  }

  for (const s of sessions) {
    const point = dateIndex.get(s.dateStr);
    if (point) {
      point.focusMinutes += s.durationMinutes;
      totalFocusMinutes += s.durationMinutes;
      ensureSubject(s.subject).focusMinutes += s.durationMinutes;
    }
  }

  const subjectBreakdown = Array.from(subjectMap.values()).sort(
    (a, b) => b.tasksCompleted + b.focusMinutes / 30 - (a.tasksCompleted + a.focusMinutes / 30)
  );

  return {
    dailyPoints,
    subjectBreakdown,
    totalCompleted,
    totalFocusMinutes,
  };
}

export function checkUnlockedMilestones(params: {
  existingUnlocked: string[];
  isPaired: boolean;
  todayCompletedCount: number;
  currentStreak: number;
  combinedFocusMinutes: number;
  totalTasksCompleted: number;
}): { allUnlocked: string[]; newlyUnlocked: MilestoneDefinition[] } {
  const unlockedSet = new Set(params.existingUnlocked);
  const newlyUnlocked: MilestoneDefinition[] = [];

  const check = (id: string, condition: boolean) => {
    if (condition && !unlockedSet.has(id)) {
      unlockedSet.add(id);
      const def = MILESTONES.find((m) => m.id === id);
      if (def) newlyUnlocked.push(def);
    }
  };

  check('first_sync', params.isPaired);
  check('five_tasks_day', params.todayCompletedCount >= 5);
  check('streak_7', params.currentStreak >= 7);
  check('duo_hours_10', params.combinedFocusMinutes >= 600);
  check('tasks_25', params.totalTasksCompleted >= 25);

  return {
    allUnlocked: Array.from(unlockedSet),
    newlyUnlocked,
  };
}

export function formatDurationClock(totalSeconds: number, forceHours = false): string {
  const safe = Math.max(0, Math.floor(totalSeconds));
  const hrs = Math.floor(safe / 3600);
  const mins = Math.floor((safe % 3600) / 60);
  const secs = safe % 60;
  if (hrs > 0 || forceHours) {
    return `${String(hrs).padStart(2, '0')}:${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
  }
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

export function formatStopwatchMs(ms: number): string {
  const safe = Math.max(0, Math.floor(ms));
  const totalSeconds = Math.floor(safe / 1000);
  const centis = Math.floor((safe % 1000) / 10);
  const hrs = Math.floor(totalSeconds / 3600);
  const mins = Math.floor((totalSeconds % 3600) / 60);
  const secs = totalSeconds % 60;
  return `${String(hrs).padStart(2, '0')}:${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}.${String(centis).padStart(2, '0')}`;
}

export function getMsUntilNextMidnight(now: Date = new Date()): number {
  const next = new Date(
    now.getFullYear(),
    now.getMonth(),
    now.getDate() + 1,
    0,
    0,
    0,
    250
  );
  return Math.max(250, next.getTime() - now.getTime());
}

export function formatCountdownToMidnight(now: Date = new Date()): string {
  const secs = Math.max(0, Math.floor(getMsUntilNextMidnight(now) / 1000));
  const hrs = Math.floor(secs / 3600);
  const mins = Math.floor((secs % 3600) / 60);
  const remSecs = secs % 60;
  return `${String(hrs).padStart(2, '0')}:${String(mins).padStart(2, '0')}:${String(remSecs).padStart(2, '0')}`;
}

export function formatProgressReportText(params: {
  userName: string;
  partnerName?: string;
  couple?: CoupleSpace | null;
  tasks: TaskItem[];
  sessions: StudySession[];
  events: CalendarEvent[];
  activities: ActivityLogItem[];
  streak: { current: number; longest: number };
  rangeDays: 7 | 30;
  todayStr: string;
}): string {
  const analytics = buildAnalytics(params.tasks, params.sessions, params.todayStr, params.rangeDays);
  const hours = (analytics.totalFocusMinutes / 60).toFixed(1);
  const lines: string[] = [
    `DUOSTUDY PROGRESS REPORT (${params.rangeDays}-DAY SUMMARY)`,
    `Generated: ${params.todayStr}`,
    `Student: ${params.userName}`,
    ...(params.partnerName ? [`Partner: ${params.partnerName} (Bond: ${params.couple?.code ?? 'Linked'})`] : []),
    ``,
    `--- SUMMARY METRICS ---`,
    `Tasks Completed (${params.rangeDays}d): ${analytics.totalCompleted}`,
    `Focus Study Time (${params.rangeDays}d): ${hours} hrs (${analytics.totalFocusMinutes} mins)`,
    `Active Study Streak: ${params.streak.current} days (Best: ${params.streak.longest} days)`,
    ...(params.couple ? [`Couple Streak: ${params.couple.coupleStreak} days`] : []),
    ``,
    `--- SUBJECT BREAKDOWN ---`,
    ...(analytics.subjectBreakdown.length > 0
      ? analytics.subjectBreakdown.map(
          (s) => `- ${s.subject}: ${s.tasksCompleted} tasks · ${s.focusMinutes} mins`
        )
      : [`- No completed study sessions recorded in this window.`]),
    ``,
    `--- UPCOMING DEADLINES & EXAMS ---`,
    ...(params.events.length > 0
      ? params.events
          .slice()
          .sort((a, b) => a.dateStr.localeCompare(b.dateStr))
          .slice(0, 10)
          .map((e) => `- ${e.dateStr}${e.alarmTime ? ` (${e.alarmTime})` : ''}: ${e.title} [${e.eventType}]`)
      : [`- No upcoming calendar deadlines.`]),
    ``,
    `--- RECENT COMPLETED TASKS ---`,
    ...params.tasks
      .filter((t) => t.completed)
      .slice(0, 15)
      .map((t) => `- [x] ${t.title} (${t.subject} · ${t.priority})`),
  ];

  return lines.join('\n');
}
