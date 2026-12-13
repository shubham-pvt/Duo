export type TaskColumn = 'today' | 'tomorrow' | 'backlog';
export type TaskPriority = 'high' | 'medium' | 'low';
export type RepeatRule = 'none' | 'daily' | 'weekly';
export type VisibilityMode = 'shared' | 'private';
export type CalendarEventType = 'exam' | 'paper' | 'deadline' | 'study';
export type ActivityEventType =
  | 'completed'
  | 'alarm'
  | 'rollover'
  | 'assigned'
  | 'ping'
  | 'milestone'
  | 'pomodoro'
  | 'message';
export type PomodoroMode = 'focus' | 'shortBreak' | 'longBreak';
export type AppTab = 'board' | 'focus' | 'analytics' | 'partners';
export type ThemeId =
  | 'midnight'
  | 'neon'
  | 'romantic'
  | 'aurora'
  | 'sunset'
  | 'royal'
  | 'forest'
  | 'espresso'
  | 'twilight'
  | 'daylight'
  | 'paper';
export type ClockStyle = 'analog' | 'digital';
export type AmbientSoundId = 'off' | 'rain' | 'brown' | 'drone';
export type RingtonePresetId = 'classic' | 'crystal' | 'pulse' | 'harp' | 'gong' | 'custom';
export type WallpaperPresetId = 'none' | 'starlight' | 'sunset-glow' | 'botanical' | 'grid' | 'custom';

export interface RingtoneSetting {
  preset: RingtonePresetId;
  customAudioDataUrl: string;
  customFileName: string;
}

export interface WallpaperSetting {
  preset: WallpaperPresetId;
  customImageDataUrl: string;
  dimOpacity: number;
}

export interface Subtask {
  id: string;
  title: string;
  done: boolean;
}

export interface TaskItem {
  id: string;
  ownerId: string;
  assignedByUid: string;
  assignedByName: string;
  coupleCode: string;
  memberIds: string[];
  title: string;
  column: TaskColumn;
  dateStr: string;
  subject: string;
  priority: TaskPriority;
  alarmTime: string;
  timerMinutes: number;
  repeatRule: RepeatRule;
  visibility: VisibilityMode;
  completed: boolean;
  subtasks: Subtask[];
  completedAtMs: number;
  createdAtMs?: number;
  updatedAtMs?: number;
}

export interface CalendarEvent {
  id: string;
  ownerId: string;
  coupleCode: string;
  memberIds: string[];
  title: string;
  dateStr: string;
  alarmTime: string;
  eventType: CalendarEventType;
  visibility: VisibilityMode;
  updatedAtMs?: number;
}

export interface ActivityLogItem {
  id: string;
  actorId: string;
  actorName: string;
  coupleCode: string;
  memberIds: string[];
  message: string;
  eventType: ActivityEventType;
  createdAtMs: number;
}

export interface StudySession {
  id: string;
  ownerId: string;
  coupleCode: string;
  memberIds: string[];
  mode: 'pomodoro' | 'stopwatch' | 'duo';
  subject: string;
  durationMinutes: number;
  dateStr: string;
  createdAtMs: number;
}

export interface MotivationPing {
  id: string;
  fromUid: string;
  fromName: string;
  toUid: string;
  coupleCode: string;
  memberIds: string[];
  message: string;
  read: boolean;
  createdAtMs: number;
}

export interface SharedPomodoroState {
  mode: PomodoroMode;
  durationSeconds: number;
  remainingSeconds: number;
  isRunning: boolean;
  startedByUid: string;
  startedAtMs: number;
}

export interface LocalProfile {
  displayName: string;
  bio: string;
  avatarDataUrl: string;
  bannerDataUrl: string;
  bannerPreset?: string;
}

export interface UserProfile {
  uid: string;
  displayName: string;
  photoUrl?: string;
  bio?: string;
  avatarDataUrl?: string;
  bannerDataUrl?: string;
  bannerPreset?: string;
  isOnline?: boolean;
  lastSeenMs?: number;
  coupleCode: string;
  dailyGoalTasks: number;
  currentStreak: number;
  longestStreak: number;
  lastCompletedDate?: string;
  completionDates: string[];
  totalFocusMinutes: number;
  totalTasksCompleted: number;
}

export type CallSessionStatus = 'ringing' | 'active' | 'ended' | 'declined';

export interface TimedCallSession {
  coupleCode: string;
  callId: string;
  callerUid: string;
  callerName: string;
  calleeUid: string;
  status: CallSessionStatus;
  durationSeconds: number;
  startedAtMs: number;
  endsAtMs: number;
  offerSdp: string;
  answerSdp: string;
  endedByUid: string;
  updatedAtMs: number;
}

export interface CallIceCandidateDoc {
  id: string;
  senderUid: string;
  callId: string;
  memberIds: string[];
  candidateJson: string;
  createdAtMs: number;
}

export interface CoupleSpace {
  code: string;
  partnerAId: string;
  partnerAName: string;
  partnerBId: string;
  partnerBName: string;
  coupleStreak: number;
  longestCoupleStreak: number;
  combinedWeeklyGoalTasks: number;
  combinedWeeklyGoalMinutes: number;
  sharedPomodoro: SharedPomodoroState;
  unlockedMilestones: string[];
}

export interface MilestoneDefinition {
  id: string;
  title: string;
  description: string;
  targetLabel: string;
}

export interface ActiveAlarm {
  id: string;
  sourceId: string;
  title: string;
  subject: string;
  kind: 'task-alarm' | 'task-timer' | 'event-alarm' | 'pomodoro';
  triggeredAtMs: number;
}

export interface LocalWorkspaceState {
  tasks: TaskItem[];
  calendarEvents: CalendarEvent[];
  activities: ActivityLogItem[];
  studySessions: StudySession[];
  pings: MotivationPing[];
  lastRolloverDate: string;
  theme: ThemeId;
  clockStyle: ClockStyle;
  ambientSound: AmbientSoundId;
  alarmRingtone: RingtoneSetting;
  timerRingtone: RingtoneSetting;
  wallpaper: WallpaperSetting;
  dataSaver: boolean;
  soundEnabled: boolean;
  hapticsEnabled: boolean;
  defaultVisibility: VisibilityMode;
  completionDates: string[];
  unlockedMilestones: string[];
  demoPartnerEnabled: boolean;
  profile: LocalProfile;
}
