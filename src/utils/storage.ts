import type {
  ActivityLogItem,
  AmbientSoundId,
  CalendarEvent,
  ClockStyle,
  LocalProfile,
  LocalWorkspaceState,
  MotivationPing,
  RingtonePresetId,
  RingtoneSetting,
  StudySession,
  Subtask,
  TaskColumn,
  TaskItem,
  TaskPriority,
  ThemeId,
  WallpaperPresetId,
  WallpaperSetting,
} from '../types/study';
import { STUDY_THEMES, addDaysToDateStr, toDateStr } from './studyLogic';

const STORAGE_KEY = 'duostudy_workspace_v1';
const VALID_THEMES = new Set<ThemeId>(STUDY_THEMES.map((t) => t.id));
const VALID_AMBIENT = new Set<AmbientSoundId>(['off', 'rain', 'brown', 'drone']);
const VALID_RINGTONES = new Set<RingtonePresetId>(['classic', 'crystal', 'pulse', 'harp', 'gong', 'custom']);
const VALID_WALLPAPERS = new Set<WallpaperPresetId>(['none', 'starlight', 'sunset-glow', 'botanical', 'grid', 'custom']);

function normalizeTheme(raw: unknown): ThemeId {
  if (raw === 'dark') return 'midnight';
  if (raw === 'light') return 'daylight';
  if (typeof raw === 'string' && VALID_THEMES.has(raw as ThemeId)) {
    return raw as ThemeId;
  }
  return 'midnight';
}

function normalizeClockStyle(raw: unknown): ClockStyle {
  return raw === 'analog' ? 'analog' : 'digital';
}

function normalizeAmbient(raw: unknown): AmbientSoundId {
  if (typeof raw === 'string' && VALID_AMBIENT.has(raw as AmbientSoundId)) {
    return raw as AmbientSoundId;
  }
  return 'off';
}

function normalizeRingtone(raw: unknown, fallbackPreset: RingtonePresetId): RingtoneSetting {
  if (raw && typeof raw === 'object') {
    const obj = raw as Partial<RingtoneSetting>;
    const preset =
      typeof obj.preset === 'string' && VALID_RINGTONES.has(obj.preset as RingtonePresetId)
        ? (obj.preset as RingtonePresetId)
        : fallbackPreset;
    const customAudioDataUrl =
      typeof obj.customAudioDataUrl === 'string' && obj.customAudioDataUrl.startsWith('data:audio/')
        ? obj.customAudioDataUrl
        : '';
    return {
      preset: preset === 'custom' && !customAudioDataUrl ? fallbackPreset : preset,
      customAudioDataUrl,
      customFileName: typeof obj.customFileName === 'string' ? obj.customFileName.slice(0, 80) : '',
    };
  }
  return {
    preset: fallbackPreset,
    customAudioDataUrl: '',
    customFileName: '',
  };
}

function normalizeWallpaper(raw: unknown): WallpaperSetting {
  if (raw && typeof raw === 'object') {
    const obj = raw as Partial<WallpaperSetting>;
    const preset =
      typeof obj.preset === 'string' && VALID_WALLPAPERS.has(obj.preset as WallpaperPresetId)
        ? (obj.preset as WallpaperPresetId)
        : 'none';
    const customImageDataUrl =
      typeof obj.customImageDataUrl === 'string' && obj.customImageDataUrl.startsWith('data:image/')
        ? obj.customImageDataUrl
        : '';
    const dimRaw = typeof obj.dimOpacity === 'number' && Number.isFinite(obj.dimOpacity) ? obj.dimOpacity : 55;
    return {
      preset: preset === 'custom' && !customImageDataUrl ? 'none' : preset,
      customImageDataUrl,
      dimOpacity: Math.max(0, Math.min(85, Math.round(dimRaw))),
    };
  }
  return {
    preset: 'none',
    customImageDataUrl: '',
    dimOpacity: 55,
  };
}

function normalizeProfile(raw: unknown): LocalProfile {
  if (raw && typeof raw === 'object') {
    const obj = raw as Partial<LocalProfile>;
    return {
      displayName: typeof obj.displayName === 'string' && obj.displayName.trim() ? obj.displayName.slice(0, 80) : 'Student',
      bio: typeof obj.bio === 'string' ? obj.bio.slice(0, 240) : '',
      avatarDataUrl: typeof obj.avatarDataUrl === 'string' ? obj.avatarDataUrl : '',
      bannerDataUrl: typeof obj.bannerDataUrl === 'string' ? obj.bannerDataUrl : '',
      bannerPreset: typeof obj.bannerPreset === 'string' && obj.bannerPreset.trim() ? obj.bannerPreset.slice(0, 32) : 'nebula',
    };
  }
  return {
    displayName: 'Student',
    bio: 'Focused daily revision · Building exam consistency',
    avatarDataUrl: '',
    bannerDataUrl: '',
    bannerPreset: 'nebula',
  };
}

export const LOCAL_UID = 'local_student';

export function createInitialWorkspaceState(): LocalWorkspaceState {
  const todayStr = toDateStr(new Date());
  const tomorrowStr = addDaysToDateStr(todayStr, 1);
  const yesterdayStr = addDaysToDateStr(todayStr, -1);
  const twoDaysAgoStr = addDaysToDateStr(todayStr, -2);
  const examDateStr = addDaysToDateStr(todayStr, 9);
  const paperDateStr = addDaysToDateStr(todayStr, 3);
  const now = Date.now();

  const starterTasks: TaskItem[] = [
    {
      id: 'task_seed_1',
      ownerId: LOCAL_UID,
      assignedByUid: LOCAL_UID,
      assignedByName: 'You',
      coupleCode: '',
      memberIds: [LOCAL_UID],
      title: 'Solve Physics Electrostatics Sample Paper',
      column: 'today',
      dateStr: todayStr,
      subject: 'Physics',
      priority: 'high',
      alarmTime: '20:30',
      timerMinutes: 45,
      repeatRule: 'none',
      visibility: 'shared',
      completed: true,
      subtasks: [
        { id: 'sub_1', title: 'Section A: 15 Conceptual MCQs', done: true },
        { id: 'sub_2', title: 'Section B: Gauss Law Derivations', done: true },
        { id: 'sub_3', title: 'Check solutions against marking key', done: true },
      ],
      completedAtMs: now - 3600 * 1000,
      createdAtMs: now - 7200 * 1000,
    },
    {
      id: 'task_seed_2',
      ownerId: LOCAL_UID,
      assignedByUid: LOCAL_UID,
      assignedByName: 'You',
      coupleCode: '',
      memberIds: [LOCAL_UID],
      title: 'Calculus Definite Integrals Practice Set',
      column: 'today',
      dateStr: todayStr,
      subject: 'Mathematics',
      priority: 'high',
      alarmTime: '',
      timerMinutes: 30,
      repeatRule: 'none',
      visibility: 'shared',
      completed: false,
      subtasks: [
        { id: 'sub_4', title: 'Properties of definite integrals (Q1–Q10)', done: true },
        { id: 'sub_5', title: 'Area under curves problems (Q11–Q18)', done: false },
      ],
      completedAtMs: 0,
      createdAtMs: now - 5400 * 1000,
    },
    {
      id: 'task_seed_3',
      ownerId: LOCAL_UID,
      assignedByUid: LOCAL_UID,
      assignedByName: 'You',
      coupleCode: '',
      memberIds: [LOCAL_UID],
      title: 'Organic Chemistry Named Reactions Flashcards',
      column: 'today',
      dateStr: todayStr,
      subject: 'Chemistry',
      priority: 'medium',
      alarmTime: '',
      timerMinutes: 25,
      repeatRule: 'daily',
      visibility: 'shared',
      completed: false,
      subtasks: [],
      completedAtMs: 0,
      createdAtMs: now - 4000 * 1000,
    },
    {
      id: 'task_seed_4',
      ownerId: LOCAL_UID,
      assignedByUid: LOCAL_UID,
      assignedByName: 'You',
      coupleCode: '',
      memberIds: [LOCAL_UID],
      title: 'Write Summary Notes: Electromagnetic Induction',
      column: 'tomorrow',
      dateStr: tomorrowStr,
      subject: 'Physics',
      priority: 'medium',
      alarmTime: '09:00',
      timerMinutes: 35,
      repeatRule: 'none',
      visibility: 'shared',
      completed: false,
      subtasks: [],
      completedAtMs: 0,
      createdAtMs: now - 3000 * 1000,
    },
    {
      id: 'task_seed_5',
      ownerId: LOCAL_UID,
      assignedByUid: LOCAL_UID,
      assignedByName: 'You',
      coupleCode: '',
      memberIds: [LOCAL_UID],
      title: 'Full-Length Mock Test Analysis & Error Log',
      column: 'tomorrow',
      dateStr: tomorrowStr,
      subject: 'Mock Paper',
      priority: 'high',
      alarmTime: '17:00',
      timerMinutes: 60,
      repeatRule: 'none',
      visibility: 'private',
      completed: false,
      subtasks: [],
      completedAtMs: 0,
      createdAtMs: now - 2500 * 1000,
    },
  ];

  return {
    tasks: starterTasks,
    calendarEvents: [
      {
        id: 'evt_seed_1',
        ownerId: LOCAL_UID,
        coupleCode: '',
        memberIds: [LOCAL_UID],
        title: 'Midterm Physics & Calculus Mock Exam',
        dateStr: examDateStr,
        alarmTime: '09:00',
        eventType: 'exam',
        visibility: 'shared',
      },
      {
        id: 'evt_seed_2',
        ownerId: LOCAL_UID,
        coupleCode: '',
        memberIds: [LOCAL_UID],
        title: 'Chemistry Timed Sample Paper #4',
        dateStr: paperDateStr,
        alarmTime: '16:30',
        eventType: 'paper',
        visibility: 'shared',
      },
    ],
    activities: [
      {
        id: 'act_seed_1',
        actorId: LOCAL_UID,
        actorName: 'You',
        coupleCode: '',
        memberIds: [LOCAL_UID],
        message: 'Task completed: Solve Physics Electrostatics Sample Paper',
        eventType: 'completed',
        createdAtMs: now - 3600 * 1000,
      },
      {
        id: 'act_seed_2',
        actorId: LOCAL_UID,
        actorName: 'System',
        coupleCode: '',
        memberIds: [LOCAL_UID],
        message: 'Midnight rollover synced: pending tasks organized into Backlog.',
        eventType: 'rollover',
        createdAtMs: now - 28800 * 1000,
      },
    ],
    studySessions: [
      {
        id: 'sess_seed_1',
        ownerId: LOCAL_UID,
        coupleCode: '',
        memberIds: [LOCAL_UID],
        mode: 'pomodoro',
        subject: 'Physics',
        durationMinutes: 50,
        dateStr: todayStr,
        createdAtMs: now - 5400 * 1000,
      },
      {
        id: 'sess_seed_2',
        ownerId: LOCAL_UID,
        coupleCode: '',
        memberIds: [LOCAL_UID],
        mode: 'stopwatch',
        subject: 'Mathematics',
        durationMinutes: 75,
        dateStr: yesterdayStr,
        createdAtMs: now - 86400 * 1000,
      },
      {
        id: 'sess_seed_3',
        ownerId: LOCAL_UID,
        coupleCode: '',
        memberIds: [LOCAL_UID],
        mode: 'pomodoro',
        subject: 'Chemistry',
        durationMinutes: 40,
        dateStr: twoDaysAgoStr,
        createdAtMs: now - 172800 * 1000,
      },
    ],
    pings: [],
    lastRolloverDate: todayStr,
    theme: 'midnight',
    clockStyle: 'digital',
    ambientSound: 'off',
    alarmRingtone: { preset: 'classic', customAudioDataUrl: '', customFileName: '' },
    timerRingtone: { preset: 'crystal', customAudioDataUrl: '', customFileName: '' },
    wallpaper: { preset: 'none', customImageDataUrl: '', dimOpacity: 55 },
    dataSaver: true,
    soundEnabled: true,
    hapticsEnabled: true,
    defaultVisibility: 'shared',
    completionDates: [twoDaysAgoStr, yesterdayStr, todayStr],
    unlockedMilestones: [],
    demoPartnerEnabled: false,
    profile: {
      displayName: 'Student',
      bio: 'Focused daily revision · Building exam consistency',
      avatarDataUrl: '',
      bannerDataUrl: '',
      bannerPreset: 'nebula',
    },
  };
}

function normalizeSubtasks(raw: unknown): Subtask[] {
  if (!Array.isArray(raw)) return [];
  return raw
    .filter((s): s is Partial<Subtask> => Boolean(s && typeof s === 'object'))
    .map((s, idx) => ({
      id: typeof s.id === 'string' && s.id.trim() ? s.id : `sub_${idx}`,
      title: typeof s.title === 'string' && s.title.trim() ? s.title : 'Step',
      done: Boolean(s.done),
    }));
}

function normalizeTask(raw: unknown, fallbackOwnerId: string): TaskItem | null {
  if (!raw || typeof raw !== 'object') return null;
  const obj = raw as Partial<TaskItem>;
  const col: TaskColumn =
    obj.column === 'today' || obj.column === 'tomorrow' || obj.column === 'backlog'
      ? obj.column
      : 'today';
  const priority: TaskPriority =
    obj.priority === 'low' || obj.priority === 'medium' || obj.priority === 'high'
      ? obj.priority
      : 'medium';
  const ownerId = typeof obj.ownerId === 'string' && obj.ownerId.trim() ? obj.ownerId : fallbackOwnerId;
  return {
    id: typeof obj.id === 'string' && obj.id.trim() ? obj.id : `task_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
    ownerId,
    assignedByUid: typeof obj.assignedByUid === 'string' && obj.assignedByUid.trim() ? obj.assignedByUid : ownerId,
    assignedByName: typeof obj.assignedByName === 'string' && obj.assignedByName.trim() ? obj.assignedByName : 'You',
    coupleCode: typeof obj.coupleCode === 'string' ? obj.coupleCode : '',
    memberIds: Array.isArray(obj.memberIds) ? obj.memberIds.filter((m): m is string => typeof m === 'string') : [ownerId],
    title: typeof obj.title === 'string' && obj.title.trim() ? obj.title : 'Untitled Task',
    column: col,
    dateStr: typeof obj.dateStr === 'string' ? obj.dateStr : toDateStr(new Date()),
    subject: typeof obj.subject === 'string' && obj.subject.trim() ? obj.subject : 'General',
    priority,
    alarmTime: typeof obj.alarmTime === 'string' ? obj.alarmTime : '',
    timerMinutes: typeof obj.timerMinutes === 'number' && Number.isFinite(obj.timerMinutes) ? Math.max(0, obj.timerMinutes) : 0,
    repeatRule: obj.repeatRule === 'daily' || obj.repeatRule === 'weekly' ? obj.repeatRule : 'none',
    visibility: obj.visibility === 'private' ? 'private' : 'shared',
    completed: col === 'tomorrow' ? false : Boolean(obj.completed),
    subtasks: normalizeSubtasks(obj.subtasks),
    completedAtMs: typeof obj.completedAtMs === 'number' && Number.isFinite(obj.completedAtMs) ? obj.completedAtMs : 0,
    createdAtMs: typeof obj.createdAtMs === 'number' && Number.isFinite(obj.createdAtMs) ? obj.createdAtMs : 0,
    updatedAtMs: typeof obj.updatedAtMs === 'number' && Number.isFinite(obj.updatedAtMs) ? obj.updatedAtMs : 0,
  };
}

export function normalizeWorkspaceState(raw: unknown): LocalWorkspaceState {
  const fallback = createInitialWorkspaceState();
  if (!raw || typeof raw !== 'object') return fallback;
  const parsed = raw as Partial<LocalWorkspaceState>;

  const tasks = Array.isArray(parsed.tasks)
    ? parsed.tasks
        .map((t) => normalizeTask(t, LOCAL_UID))
        .filter((t): t is TaskItem => t !== null)
    : fallback.tasks;

  const calendarEvents: CalendarEvent[] = Array.isArray(parsed.calendarEvents)
    ? parsed.calendarEvents.filter((e): e is CalendarEvent => Boolean(e && typeof e === 'object' && typeof e.id === 'string' && typeof e.title === 'string'))
    : fallback.calendarEvents;

  const activities: ActivityLogItem[] = Array.isArray(parsed.activities)
    ? parsed.activities.filter((a): a is ActivityLogItem => Boolean(a && typeof a === 'object' && typeof a.id === 'string' && typeof a.message === 'string'))
    : fallback.activities;

  const studySessions: StudySession[] = Array.isArray(parsed.studySessions)
    ? parsed.studySessions.filter((s): s is StudySession => Boolean(s && typeof s === 'object' && typeof s.id === 'string'))
    : fallback.studySessions;

  const pings: MotivationPing[] = Array.isArray(parsed.pings)
    ? parsed.pings.filter((p): p is MotivationPing => Boolean(p && typeof p === 'object' && typeof p.id === 'string'))
    : [];

  return {
    tasks,
    calendarEvents,
    activities,
    studySessions,
    pings,
    lastRolloverDate: typeof parsed.lastRolloverDate === 'string' ? parsed.lastRolloverDate : fallback.lastRolloverDate,
    theme: normalizeTheme(parsed.theme),
    clockStyle: normalizeClockStyle(parsed.clockStyle),
    ambientSound: normalizeAmbient(parsed.ambientSound),
    alarmRingtone: normalizeRingtone(parsed.alarmRingtone, 'classic'),
    timerRingtone: normalizeRingtone(parsed.timerRingtone, 'crystal'),
    wallpaper: normalizeWallpaper(parsed.wallpaper),
    dataSaver: parsed.dataSaver !== false,
    soundEnabled: parsed.soundEnabled !== false,
    hapticsEnabled: parsed.hapticsEnabled !== false,
    defaultVisibility: parsed.defaultVisibility === 'private' ? 'private' : 'shared',
    completionDates: Array.isArray(parsed.completionDates) ? parsed.completionDates.filter((d): d is string => typeof d === 'string') : fallback.completionDates,
    unlockedMilestones: Array.isArray(parsed.unlockedMilestones) ? parsed.unlockedMilestones.filter((m): m is string => typeof m === 'string') : [],
    demoPartnerEnabled: Boolean(parsed.demoPartnerEnabled),
    profile: normalizeProfile(parsed.profile),
  };
}

export function loadWorkspaceState(): LocalWorkspaceState {
  if (typeof window === 'undefined') return createInitialWorkspaceState();
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      const initial = createInitialWorkspaceState();
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(initial));
      return initial;
    }
    const parsed = JSON.parse(raw) as unknown;
    return normalizeWorkspaceState(parsed);
  } catch {
    return createInitialWorkspaceState();
  }
}

export function saveWorkspaceState(state: LocalWorkspaceState): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    // Ignore quota overflow gracefully
  }
}

export function registerOfflineServiceWorker(): void {
  if (typeof window === 'undefined' || !('serviceWorker' in navigator)) return;
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('./sw.js').catch(() => undefined);
  });
}
