import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { onAuthStateChanged, signInWithPopup, signOut, type User } from 'firebase/auth';
import { doc, getDoc } from 'firebase/firestore';
import { auth, db, googleProvider, handleFirestoreError, OperationType } from './firebase';
import { AlarmBanner } from './components/AlarmBanner';
import { AnalyticsView } from './components/AnalyticsView';
import { AppShell } from './components/AppShell';
import { BoardView } from './components/BoardView';
import { FocusView } from './components/FocusView';
import { PartnersView } from './components/PartnersView';
import { TaskModal } from './components/TaskModal';
import { CalendarModal, NotificationsModal } from './components/TopBarModals';
import {
  createActivityInFirestore,
  createCoupleBond,
  createStudySessionInFirestore,
  deleteCalendarEventInFirestore,
  deleteTaskInFirestore,
  ensureUserProfileInFirestore,
  joinCoupleBond,
  markPingReadInFirestore,
  subscribeCoupleWorkspace,
  updateCoupleStatsInFirestore,
  updateDuoPomodoroInFirestore,
  updateUserProfileStats,
  upsertCalendarEventInFirestore,
  upsertTaskInFirestore,
} from './services/firestoreSync';
import type {
  ActiveAlarm,
  ActivityLogItem,
  AppTab,
  CalendarEvent,
  CalendarEventType,
  CoupleSpace,
  LocalProfile,
  LocalWorkspaceState,
  MilestoneDefinition,
  MotivationPing,
  PomodoroMode,
  SharedPomodoroState,
  StudySession,
  Subtask,
  TaskColumn,
  TaskItem,
  TaskPriority,
  UserProfile,
  VisibilityMode,
} from './types/study';
import { playTone } from './utils/sound';
import {
  LOCAL_UID,
  loadWorkspaceState,
  normalizeWorkspaceState,
  saveWorkspaceState,
} from './utils/storage';
import {
  STUDY_THEMES,
  addDaysToDateStr,
  calculateCoupleStreak,
  calculateStreak,
  checkUnlockedMilestones,
  generateId,
  getMsUntilNextMidnight,
  performMidnightRollover,
  toDateStr,
} from './utils/studyLogic';

const DEMO_PARTNER_UID = 'demo_partner_ananya';

function readInitialBondCode(): string {
  if (typeof window === 'undefined') return '';
  const code = new URLSearchParams(window.location.search).get('bond') || '';
  return code.trim().toUpperCase().replace(/[^A-Z0-9-]/g, '').slice(0, 24);
}

export default function App() {
  const [initialBondCode] = useState<string>(() => readInitialBondCode());
  const [localState, setLocalState] = useState<LocalWorkspaceState>(() => loadWorkspaceState());
  const [activeTab, setActiveTab] = useState<AppTab>('board');
  const [isOnline, setIsOnline] = useState(() => (typeof navigator !== 'undefined' ? navigator.onLine : true));

  // Top-Bar & Partner Modal States
  const [calendarModalOpen, setCalendarModalOpen] = useState(false);
  const [notificationsModalOpen, setNotificationsModalOpen] = useState(false);
  const [partnerCalendarOpen, setPartnerCalendarOpen] = useState(false);
  const [partnerNotificationsOpen, setPartnerNotificationsOpen] = useState(false);
  const [lastSeenNotificationsMs, setLastSeenNotificationsMs] = useState(0);

  // Firebase Auth & Firestore Live State
  const [firebaseUser, setFirebaseUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [authError, setAuthError] = useState('');
  const [userProfile, setUserProfile] = useState<UserProfile | null>(null);
  const [partnerProfile, setPartnerProfile] = useState<UserProfile | null>(null);
  const [couple, setCouple] = useState<CoupleSpace | null>(null);

  const [fsTasks, setFsTasks] = useState<TaskItem[]>([]);
  const [fsTasksLoaded, setFsTasksLoaded] = useState(false);
  const [fsEvents, setFsEvents] = useState<CalendarEvent[]>([]);
  const [fsActivities, setFsActivities] = useState<ActivityLogItem[]>([]);
  const [fsSessions, setFsSessions] = useState<StudySession[]>([]);
  const [fsPings, setFsPings] = useState<MotivationPing[]>([]);

  // Task Modal & Alarm State
  const [taskModalOpen, setTaskModalOpen] = useState(false);
  const [editingTask, setEditingTask] = useState<TaskItem | null>(null);
  const [modalDefaultColumn, setModalDefaultColumn] = useState<TaskColumn>('today');
  const [modalDefaultDateStr, setModalDefaultDateStr] = useState<string | undefined>(undefined);

  const [activeAlarm, setActiveAlarm] = useState<ActiveAlarm | null>(null);
  const [celebrationMilestones, setCelebrationMilestones] = useState<MilestoneDefinition[]>([]);
  const firedAlarmsRef = useRef<Set<string>>(new Set());
  const snoozeTimeoutsRef = useRef<number[]>([]);
  const loadedPartnerUidRef = useRef<string>('');

  // Persist localState
  useEffect(() => {
    saveWorkspaceState(localState);
  }, [localState]);

  // Apply Whole-App Theme CSS attribute + dark class
  useEffect(() => {
    const root = document.documentElement;
    const meta = STUDY_THEMES.find((t) => t.id === localState.theme) ?? STUDY_THEMES[0];
    root.setAttribute('data-theme', meta.id);
    if (meta.isDark) {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
  }, [localState.theme]);

  // Online / Offline listeners
  useEffect(() => {
    const handleOn = () => setIsOnline(true);
    const handleOff = () => setIsOnline(false);
    window.addEventListener('online', handleOn);
    window.addEventListener('offline', handleOff);
    return () => {
      window.removeEventListener('online', handleOn);
      window.removeEventListener('offline', handleOff);
    };
  }, []);

  useEffect(() => {
    return () => {
      snoozeTimeoutsRef.current.forEach((id) => window.clearTimeout(id));
    };
  }, []);

  // Firebase Auth listener
  useEffect(() => {
    const unsub = onAuthStateChanged(auth, async (user) => {
      setFirebaseUser(user);
      setAuthReady(true);
      if (user) {
        try {
          const prof = await ensureUserProfileInFirestore(user);
          setUserProfile(prof);
          setLocalState((prev) => ({
            ...prev,
            profile: {
              displayName: prof.displayName || prev.profile.displayName,
              bio: prof.bio ?? prev.profile.bio,
              avatarDataUrl: prof.avatarDataUrl || prof.photoUrl || prev.profile.avatarDataUrl,
              bannerDataUrl: prof.bannerDataUrl ?? prev.profile.bannerDataUrl,
            },
          }));
          setAuthError('');
        } catch (err) {
          setAuthError(err instanceof Error ? err.message : 'Failed to initialize profile.');
        }
      } else {
        setUserProfile(null);
        setPartnerProfile(null);
        loadedPartnerUidRef.current = '';
        setCouple(null);
        setFsTasks([]);
        setFsTasksLoaded(false);
      }
    });
    return () => unsub();
  }, []);

  // Attach Firestore listeners (dataSaver controls doc cap!)
  useEffect(() => {
    if (!authReady || !firebaseUser || !userProfile) {
      setFsTasksLoaded(false);
      return;
    }
    setFsTasksLoaded(false);
    return subscribeCoupleWorkspace(
      firebaseUser.uid,
      userProfile.coupleCode,
      {
        onTasks: (items) => {
          setFsTasks(items);
          setFsTasksLoaded(true);
        },
        onEvents: setFsEvents,
        onActivities: setFsActivities,
        onSessions: setFsSessions,
        onPings: setFsPings,
        onCouple: setCouple,
      },
      localState.dataSaver
    );
  }, [authReady, firebaseUser, userProfile, localState.dataSaver]);

  // Fetch partner profile (cached by uid when dataSaver is on)
  useEffect(() => {
    if (!firebaseUser || !couple) {
      setPartnerProfile(null);
      loadedPartnerUidRef.current = '';
      return;
    }
    const partnerUid =
      couple.partnerAId === firebaseUser.uid ? couple.partnerBId : couple.partnerAId;
    if (!partnerUid) {
      setPartnerProfile(null);
      loadedPartnerUidRef.current = '';
      return;
    }
    if (localState.dataSaver && loadedPartnerUidRef.current === partnerUid && partnerProfile) {
      return;
    }

    getDoc(doc(db, 'users', partnerUid))
      .then((snap) => {
        if (!snap.exists()) return;
        const d = snap.data();
        loadedPartnerUidRef.current = partnerUid;
        setPartnerProfile({
          uid: String(d.uid),
          displayName: String(d.displayName || 'Partner'),
          photoUrl: typeof d.photoUrl === 'string' ? d.photoUrl : undefined,
          bio: typeof d.bio === 'string' ? d.bio : '',
          avatarDataUrl: typeof d.avatarDataUrl === 'string' ? d.avatarDataUrl : '',
          bannerDataUrl: typeof d.bannerDataUrl === 'string' ? d.bannerDataUrl : '',
          coupleCode: String(d.coupleCode || couple.code),
          dailyGoalTasks: Number(d.dailyGoalTasks || 5),
          currentStreak: Number(d.currentStreak || 0),
          longestStreak: Number(d.longestStreak || 0),
          lastCompletedDate: typeof d.lastCompletedDate === 'string' ? d.lastCompletedDate : undefined,
          completionDates: Array.isArray(d.completionDates) ? d.completionDates : [],
          totalFocusMinutes: Number(d.totalFocusMinutes || 0),
          totalTasksCompleted: Number(d.totalTasksCompleted || 0),
        });
      })
      .catch((err) => handleFirestoreError(err, OperationType.GET, `users/${partnerUid}`));
  }, [firebaseUser, couple, localState.dataSaver, partnerProfile]);

  const isSignedIn = Boolean(firebaseUser && userProfile);
  const currentUserId = isSignedIn && userProfile ? userProfile.uid : LOCAL_UID;
  const effectiveProfile: LocalProfile = useMemo(() => {
    if (isSignedIn && userProfile) {
      return {
        displayName: userProfile.displayName || localState.profile.displayName,
        bio: userProfile.bio ?? localState.profile.bio,
        avatarDataUrl: userProfile.avatarDataUrl || userProfile.photoUrl || localState.profile.avatarDataUrl,
        bannerDataUrl: userProfile.bannerDataUrl ?? localState.profile.bannerDataUrl,
      };
    }
    return localState.profile;
  }, [isSignedIn, userProfile, localState.profile]);

  const currentUserName = effectiveProfile.displayName || 'Student';
  const currentCoupleCode = isSignedIn && userProfile ? userProfile.coupleCode : '';

  // Local Demo Partner fallback when testing offline
  const demoPartnerProfile: UserProfile | null = useMemo(() => {
    if (isSignedIn || !localState.demoPartnerEnabled) return null;
    const todayStr = toDateStr(new Date());
    return {
      uid: DEMO_PARTNER_UID,
      displayName: 'Ananya (Preview)',
      bio: 'Preparing Physics & Calculus · 4h daily sprint',
      coupleCode: 'COUPLE-DEMO',
      dailyGoalTasks: 5,
      currentStreak: 4,
      longestStreak: 6,
      lastCompletedDate: todayStr,
      completionDates: [addDaysToDateStr(todayStr, -1), todayStr],
      totalFocusMinutes: 185,
      totalTasksCompleted: 14,
    };
  }, [isSignedIn, localState.demoPartnerEnabled]);

  const effectivePartnerProfile = isSignedIn ? partnerProfile : demoPartnerProfile;
  const effectivePartnerUid = effectivePartnerProfile?.uid;

  const demoPartnerTasks: TaskItem[] = useMemo(() => {
    if (isSignedIn || !localState.demoPartnerEnabled) return [];
    const todayStr = toDateStr(new Date());
    const tomorrowStr = addDaysToDateStr(todayStr, 1);
    const yesterdayStr = addDaysToDateStr(todayStr, -1);
    return [
      {
        id: 'demo_p_1',
        ownerId: DEMO_PARTNER_UID,
        assignedByUid: DEMO_PARTNER_UID,
        assignedByName: 'Ananya',
        coupleCode: 'COUPLE-DEMO',
        memberIds: [LOCAL_UID, DEMO_PARTNER_UID],
        title: 'Revise Organic Chemistry Mechanisms',
        column: 'today',
        dateStr: todayStr,
        subject: 'Chemistry',
        priority: 'high',
        alarmTime: '',
        timerMinutes: 30,
        repeatRule: 'none',
        visibility: 'shared',
        completed: true,
        subtasks: [],
        completedAtMs: Date.now() - 1800 * 1000,
      },
      {
        id: 'demo_p_2',
        ownerId: DEMO_PARTNER_UID,
        assignedByUid: DEMO_PARTNER_UID,
        assignedByName: 'Ananya',
        coupleCode: 'COUPLE-DEMO',
        memberIds: [LOCAL_UID, DEMO_PARTNER_UID],
        title: 'Solve 20 Calculus Integration Problems',
        column: 'today',
        dateStr: todayStr,
        subject: 'Mathematics',
        priority: 'medium',
        alarmTime: '',
        timerMinutes: 40,
        repeatRule: 'none',
        visibility: 'shared',
        completed: false,
        subtasks: [],
        completedAtMs: 0,
      },
      {
        id: 'demo_p_3',
        ownerId: DEMO_PARTNER_UID,
        assignedByUid: DEMO_PARTNER_UID,
        assignedByName: 'Ananya',
        coupleCode: 'COUPLE-DEMO',
        memberIds: [LOCAL_UID, DEMO_PARTNER_UID],
        title: 'Biology Genetics Flashcard Deck',
        column: 'tomorrow',
        dateStr: tomorrowStr,
        subject: 'Biology',
        priority: 'low',
        alarmTime: '',
        timerMinutes: 25,
        repeatRule: 'none',
        visibility: 'shared',
        completed: false,
        subtasks: [],
        completedAtMs: 0,
      },
      {
        id: 'demo_p_4',
        ownerId: DEMO_PARTNER_UID,
        assignedByUid: DEMO_PARTNER_UID,
        assignedByName: 'Ananya',
        coupleCode: 'COUPLE-DEMO',
        memberIds: [LOCAL_UID, DEMO_PARTNER_UID],
        title: 'Physics Wave Optics Derivation Notes',
        column: 'backlog',
        dateStr: yesterdayStr,
        subject: 'Physics',
        priority: 'medium',
        alarmTime: '',
        timerMinutes: 35,
        repeatRule: 'none',
        visibility: 'shared',
        completed: false,
        subtasks: [],
        completedAtMs: 0,
      },
    ];
  }, [isSignedIn, localState.demoPartnerEnabled]);

  const demoPartnerEvents: CalendarEvent[] = useMemo(() => {
    if (isSignedIn || !localState.demoPartnerEnabled) return [];
    const todayStr = toDateStr(new Date());
    return [
      {
        id: 'demo_pevt_1',
        ownerId: DEMO_PARTNER_UID,
        coupleCode: 'COUPLE-DEMO',
        memberIds: [LOCAL_UID, DEMO_PARTNER_UID],
        title: 'Ananya Chemistry Mock Test',
        dateStr: addDaysToDateStr(todayStr, 4),
        alarmTime: '10:00',
        eventType: 'exam',
        visibility: 'shared',
      },
    ];
  }, [isSignedIn, localState.demoPartnerEnabled]);

  const demoPartnerActivities: ActivityLogItem[] = useMemo(() => {
    if (isSignedIn || !localState.demoPartnerEnabled) return [];
    return [
      {
        id: 'demo_pact_1',
        actorId: DEMO_PARTNER_UID,
        actorName: 'Ananya (Preview)',
        coupleCode: 'COUPLE-DEMO',
        memberIds: [LOCAL_UID, DEMO_PARTNER_UID],
        message: 'Completed: Revise Organic Chemistry Mechanisms',
        eventType: 'completed',
        createdAtMs: Date.now() - 1800 * 1000,
      },
    ];
  }, [isSignedIn, localState.demoPartnerEnabled]);

  const allTasks = isSignedIn ? fsTasks : [...localState.tasks, ...demoPartnerTasks];
  const ownTasks = useMemo(
    () => allTasks.filter((t) => t.ownerId === currentUserId),
    [allTasks, currentUserId]
  );
  const events = isSignedIn ? fsEvents : [...localState.calendarEvents, ...demoPartnerEvents];
  const activities = isSignedIn
    ? fsActivities
    : [...localState.activities, ...demoPartnerActivities].sort((a, b) => b.createdAtMs - a.createdAtMs);
  const sessions = isSignedIn ? fsSessions : localState.studySessions;
  const pings = isSignedIn ? fsPings : localState.pings;

  const partnerCalendarEvents = useMemo(() => {
    if (!effectivePartnerUid) return [];
    return events.filter(
      (e) => e.ownerId === effectivePartnerUid && e.visibility === 'shared'
    );
  }, [events, effectivePartnerUid]);

  const partnerTasksList = useMemo(() => {
    if (!effectivePartnerUid) return [];
    return allTasks.filter(
      (t) => t.ownerId === effectivePartnerUid && t.visibility === 'shared'
    );
  }, [allTasks, effectivePartnerUid]);

  const partnerActivities = useMemo(() => {
    if (!effectivePartnerUid) return [];
    return activities.filter((a) => a.actorId === effectivePartnerUid);
  }, [activities, effectivePartnerUid]);

  const todayStr = toDateStr(new Date());
  const completionDates = isSignedIn && userProfile ? userProfile.completionDates : localState.completionDates;
  const streak = useMemo(() => calculateStreak(completionDates, todayStr), [completionDates, todayStr]);

  const coupleStreak = useMemo(() => {
    if (!effectivePartnerProfile) return { current: 0, longest: 0 };
    return calculateCoupleStreak(completionDates, effectivePartnerProfile.completionDates, todayStr);
  }, [completionDates, effectivePartnerProfile, todayStr]);

  const effectiveCouple: CoupleSpace | null = useMemo(() => {
    if (isSignedIn) return couple;
    if (!localState.demoPartnerEnabled) return null;
    return {
      code: 'COUPLE-DEMO',
      partnerAId: LOCAL_UID,
      partnerAName: currentUserName,
      partnerBId: DEMO_PARTNER_UID,
      partnerBName: 'Ananya (Preview)',
      coupleStreak: coupleStreak.current,
      longestCoupleStreak: coupleStreak.longest,
      combinedWeeklyGoalTasks: 30,
      combinedWeeklyGoalMinutes: 600,
      sharedPomodoro: {
        mode: 'focus',
        durationSeconds: 1500,
        remainingSeconds: 1500,
        isRunning: false,
        startedByUid: LOCAL_UID,
        startedAtMs: 0,
      },
      unlockedMilestones: localState.unlockedMilestones,
    };
  }, [isSignedIn, couple, localState.demoPartnerEnabled, localState.unlockedMilestones, coupleStreak, currentUserName]);

  const unlockedMilestones = isSignedIn && couple ? couple.unlockedMilestones : localState.unlockedMilestones;

  const logActivity = useCallback(
    (message: string, eventType: ActivityLogItem['eventType']) => {
      const act: ActivityLogItem = {
        id: generateId('act'),
        actorId: currentUserId,
        actorName: currentUserName,
        coupleCode: currentCoupleCode,
        memberIds: effectivePartnerUid ? [currentUserId, effectivePartnerUid] : [currentUserId],
        message,
        eventType,
        createdAtMs: Date.now(),
      };
      if (isSignedIn) {
        createActivityInFirestore(act, currentCoupleCode, effectivePartnerUid).catch(() => undefined);
      } else {
        setLocalState((prev) => ({
          ...prev,
          activities: [act, ...prev.activities].slice(0, 60),
        }));
      }
    },
    [currentUserId, currentUserName, currentCoupleCode, effectivePartnerUid, isSignedIn]
  );

  const evaluateMilestones = useCallback(
    (extraCompletedToday = 0, extraFocusMinutes = 0) => {
      const todayDoneCount =
        ownTasks.filter((t) => t.column === 'today' && t.completed).length + extraCompletedToday;
      const totalDone = ownTasks.filter((t) => t.completed).length + extraCompletedToday;
      const totalMins = sessions.reduce((acc, s) => acc + s.durationMinutes, 0) + extraFocusMinutes;

      const res = checkUnlockedMilestones({
        existingUnlocked: unlockedMilestones,
        isPaired: Boolean(effectiveCouple),
        todayCompletedCount: todayDoneCount,
        currentStreak: streak.current,
        combinedFocusMinutes: totalMins,
        totalTasksCompleted: totalDone,
      });

      if (res.newlyUnlocked.length > 0) {
        playTone('milestone', localState.soundEnabled, localState.hapticsEnabled);
        setCelebrationMilestones(res.newlyUnlocked);
        logActivity(
          `Milestone unlocked: ${res.newlyUnlocked.map((m) => m.title).join(', ')}`,
          'milestone'
        );
        if (isSignedIn && couple) {
          updateCoupleStatsInFirestore(couple.code, {
            coupleStreak: coupleStreak.current,
            longestCoupleStreak: Math.max(couple.longestCoupleStreak, coupleStreak.longest),
            combinedWeeklyGoalTasks: couple.combinedWeeklyGoalTasks,
            combinedWeeklyGoalMinutes: couple.combinedWeeklyGoalMinutes,
            unlockedMilestones: res.allUnlocked,
          }).catch(() => undefined);
        } else {
          setLocalState((prev) => ({ ...prev, unlockedMilestones: res.allUnlocked }));
        }
      }
    },
    [
      ownTasks,
      sessions,
      unlockedMilestones,
      effectiveCouple,
      streak.current,
      localState.soundEnabled,
      localState.hapticsEnabled,
      logActivity,
      isSignedIn,
      couple,
      coupleStreak,
    ]
  );

  // Automated Midnight Rollover Engine
  const executeRollover = useCallback(
    (forceManual = false) => {
      if (!forceManual && isSignedIn && !fsTasksLoaded) return;

      const nowDate = toDateStr(new Date());
      const prevMarker = forceManual
        ? addDaysToDateStr(nowDate, -1)
        : localState.lastRolloverDate;
      if (!forceManual && prevMarker === nowDate) return;

      const res = performMidnightRollover(ownTasks, nowDate, prevMarker);
      if (
        res.movedToBacklogCount === 0 &&
        res.movedToTodayCount === 0 &&
        res.recurringGeneratedCount === 0 &&
        res.removedTaskIds.length === 0 &&
        !forceManual
      ) {
        setLocalState((prev) => ({ ...prev, lastRolloverDate: nowDate }));
        return;
      }

      if (isSignedIn) {
        res.updatedTasks.forEach((t) => {
          upsertTaskInFirestore(t, currentCoupleCode, effectivePartnerUid, false).catch(() => undefined);
        });
        res.removedTaskIds.forEach((id) => {
          deleteTaskInFirestore(id).catch(() => undefined);
        });
      } else {
        setLocalState((prev) => ({
          ...prev,
          tasks: res.updatedTasks,
          lastRolloverDate: nowDate,
        }));
      }

      setLocalState((prev) => ({ ...prev, lastRolloverDate: nowDate }));
      logActivity(
        `Midnight rollover synced: ${res.movedToTodayCount} moved to Today, ${res.movedToBacklogCount} pending shifted to Backlog, ${res.clearedCompletedCount} completed cleared.`,
        'rollover'
      );
    },
    [
      ownTasks,
      localState.lastRolloverDate,
      isSignedIn,
      fsTasksLoaded,
      currentCoupleCode,
      effectivePartnerUid,
      logActivity,
    ]
  );

  useEffect(() => {
    executeRollover(false);

    let midnightTimeoutId = 0;
    const armMidnightTimer = () => {
      window.clearTimeout(midnightTimeoutId);
      const waitMs = Math.max(250, getMsUntilNextMidnight(new Date()) + 50);
      midnightTimeoutId = window.setTimeout(() => {
        executeRollover(false);
        armMidnightTimer();
      }, waitMs);
    };
    armMidnightTimer();

    const intervalId = window.setInterval(() => executeRollover(false), 30000);
    const handleWake = () => {
      if (document.visibilityState === 'visible') {
        executeRollover(false);
      }
    };
    window.addEventListener('focus', handleWake);
    document.addEventListener('visibilitychange', handleWake);

    return () => {
      window.clearTimeout(midnightTimeoutId);
      window.clearInterval(intervalId);
      window.removeEventListener('focus', handleWake);
      document.removeEventListener('visibilitychange', handleWake);
    };
  }, [executeRollover]);

  // Task & Event Alarm Checker
  useEffect(() => {
    const checkAlarms = () => {
      const now = new Date();
      const nowDate = toDateStr(now);
      const hh = String(now.getHours()).padStart(2, '0');
      const mm = String(now.getMinutes()).padStart(2, '0');
      const hhmm = `${hh}:${mm}`;

      for (const task of ownTasks) {
        if (!task.completed && task.alarmTime === hhmm && (task.dateStr === nowDate || task.column === 'today')) {
          const key = `task_${task.id}_${nowDate}_${hhmm}`;
          if (!firedAlarmsRef.current.has(key)) {
            firedAlarmsRef.current.add(key);
            playTone('alarm', localState.soundEnabled, localState.hapticsEnabled, localState.alarmRingtone);
            setActiveAlarm({
              id: key,
              sourceId: task.id,
              title: task.title,
              subject: task.subject,
              kind: 'task-alarm',
              triggeredAtMs: Date.now(),
            });
            logActivity(`Alarm rang for task: ${task.title} (${hhmm})`, 'alarm');
            break;
          }
        }
      }

      for (const ev of events) {
        if (ev.ownerId === currentUserId && ev.dateStr === nowDate && ev.alarmTime === hhmm) {
          const key = `evt_${ev.id}_${nowDate}_${hhmm}`;
          if (!firedAlarmsRef.current.has(key)) {
            firedAlarmsRef.current.add(key);
            playTone('alarm', localState.soundEnabled, localState.hapticsEnabled, localState.alarmRingtone);
            setActiveAlarm({
              id: key,
              sourceId: ev.id,
              title: ev.title,
              subject: ev.eventType,
              kind: 'event-alarm',
              triggeredAtMs: Date.now(),
            });
            logActivity(`Calendar reminder: ${ev.title} (${hhmm})`, 'alarm');
            break;
          }
        }
      }
    };

    checkAlarms();
    const id = window.setInterval(checkAlarms, 15000);
    return () => window.clearInterval(id);
  }, [ownTasks, events, currentUserId, localState.soundEnabled, localState.hapticsEnabled, localState.alarmRingtone, logActivity]);

  // Auth & Profile Handlers
  const handleGoogleSignIn = async () => {
    setAuthError('');
    try {
      await signInWithPopup(auth, googleProvider);
    } catch (err) {
      setAuthError(err instanceof Error ? err.message : 'Google sign-in popup closed or blocked.');
    }
  };

  const handleSignOut = async () => {
    await signOut(auth);
  };

  const handleSaveProfile = async (nextProfile: LocalProfile) => {
    setLocalState((prev) => ({
      ...prev,
      profile: nextProfile,
    }));
    if (isSignedIn && userProfile) {
      const updated: UserProfile = {
        ...userProfile,
        displayName: nextProfile.displayName,
        bio: nextProfile.bio,
        avatarDataUrl: nextProfile.avatarDataUrl.startsWith('data:image/')
          ? nextProfile.avatarDataUrl
          : userProfile.avatarDataUrl || '',
        bannerDataUrl: nextProfile.bannerDataUrl.startsWith('data:image/')
          ? nextProfile.bannerDataUrl
          : userProfile.bannerDataUrl || '',
      };
      setUserProfile(updated);
      await updateUserProfileStats(updated);
    }
  };

  const handleSaveTaskModal = (payload: {
    id?: string;
    title: string;
    column: TaskColumn;
    dateStr: string;
    priority: TaskPriority;
    alarmTime: string;
    timerMinutes: number;
    subtasks: Subtask[];
  }) => {
    const existing = payload.id ? allTasks.find((t) => t.id === payload.id) : null;
    const targetOwnerId = existing?.ownerId || currentUserId;
    const vis: VisibilityMode = existing?.visibility || 'shared';
    const memberIds =
      vis === 'shared' && effectivePartnerUid
        ? Array.from(new Set([targetOwnerId, currentUserId, effectivePartnerUid])).slice(0, 2)
        : [targetOwnerId];

    const task: TaskItem = {
      id: existing?.id || generateId('task'),
      ownerId: targetOwnerId,
      assignedByUid: existing?.assignedByUid || currentUserId,
      assignedByName: existing?.assignedByName || currentUserName,
      coupleCode: vis === 'shared' ? currentCoupleCode : '',
      memberIds,
      title: payload.title,
      column: payload.column,
      dateStr: payload.dateStr,
      subject: existing?.subject || 'General',
      priority: payload.priority,
      alarmTime: payload.alarmTime,
      timerMinutes: payload.timerMinutes,
      repeatRule: existing?.repeatRule || 'none',
      visibility: vis,
      completed: existing?.completed ?? false,
      subtasks: payload.subtasks,
      completedAtMs: existing?.completedAtMs ?? 0,
      createdAtMs: existing?.createdAtMs ?? Date.now(),
    };

    if (isSignedIn) {
      upsertTaskInFirestore(task, currentCoupleCode, effectivePartnerUid, !existing).catch(() => undefined);
    } else {
      setLocalState((prev) => ({
        ...prev,
        tasks: existing
          ? prev.tasks.map((t) => (t.id === existing.id ? task : t))
          : [task, ...prev.tasks],
      }));
    }
  };

  const handleToggleComplete = (taskId: string) => {
    const target = ownTasks.find((t) => t.id === taskId);
    if (!target || target.column === 'tomorrow') return;
    const nextCompleted = !target.completed;
    const updated: TaskItem = {
      ...target,
      completed: nextCompleted,
      completedAtMs: nextCompleted ? Date.now() : 0,
    };

    if (nextCompleted) {
      playTone('check', localState.soundEnabled, localState.hapticsEnabled);
      logActivity(`${currentUserName} completed: ${target.title}`, 'completed');

      const nextDates = Array.from(new Set([...completionDates, todayStr])).slice(-365);
      const nextStreak = calculateStreak(nextDates, todayStr);

      if (isSignedIn && userProfile) {
        const nextProf: UserProfile = {
          ...userProfile,
          completionDates: nextDates,
          lastCompletedDate: todayStr,
          currentStreak: nextStreak.current,
          longestStreak: Math.max(userProfile.longestStreak, nextStreak.longest),
          totalTasksCompleted: userProfile.totalTasksCompleted + 1,
        };
        setUserProfile(nextProf);
        updateUserProfileStats(nextProf).catch(() => undefined);
      } else {
        setLocalState((prev) => ({ ...prev, completionDates: nextDates }));
      }
      evaluateMilestones(1, 0);
    }

    if (isSignedIn) {
      upsertTaskInFirestore(updated, currentCoupleCode, effectivePartnerUid, false).catch(() => undefined);
    } else {
      setLocalState((prev) => ({
        ...prev,
        tasks: prev.tasks.map((t) => (t.id === taskId ? updated : t)),
      }));
    }
  };

  const handleToggleSubtask = (taskId: string, subtaskId: string) => {
    const target = ownTasks.find((t) => t.id === taskId);
    if (!target || target.column === 'tomorrow') return;
    const subBefore = target.subtasks.find((s) => s.id === subtaskId);
    const becomingDone = Boolean(subBefore && !subBefore.done);

    const updated: TaskItem = {
      ...target,
      subtasks: target.subtasks.map((s) => (s.id === subtaskId ? { ...s, done: !s.done } : s)),
    };
    if (becomingDone) {
      playTone('check', localState.soundEnabled, localState.hapticsEnabled);
    }
    if (isSignedIn) {
      upsertTaskInFirestore(updated, currentCoupleCode, effectivePartnerUid, false).catch(() => undefined);
    } else {
      setLocalState((prev) => ({
        ...prev,
        tasks: prev.tasks.map((t) => (t.id === taskId ? updated : t)),
      }));
    }
  };

  const handleAddSubtask = (taskId: string, title: string) => {
    const target = ownTasks.find((t) => t.id === taskId);
    if (!target) return;
    const updated: TaskItem = {
      ...target,
      subtasks: [...target.subtasks, { id: generateId('sub'), title, done: false }].slice(0, 20),
    };
    if (isSignedIn) {
      upsertTaskInFirestore(updated, currentCoupleCode, effectivePartnerUid, false).catch(() => undefined);
    } else {
      setLocalState((prev) => ({
        ...prev,
        tasks: prev.tasks.map((t) => (t.id === taskId ? updated : t)),
      }));
    }
  };

  const handleMoveColumn = (taskId: string, column: TaskColumn) => {
    const target = ownTasks.find((t) => t.id === taskId);
    if (!target) return;
    const updated: TaskItem = {
      ...target,
      column,
      dateStr:
        column === 'today'
          ? todayStr
          : column === 'tomorrow'
          ? addDaysToDateStr(todayStr, 1)
          : target.dateStr,
    };
    if (isSignedIn) {
      upsertTaskInFirestore(updated, currentCoupleCode, effectivePartnerUid, false).catch(() => undefined);
    } else {
      setLocalState((prev) => ({
        ...prev,
        tasks: prev.tasks.map((t) => (t.id === taskId ? updated : t)),
      }));
    }
  };

  const handleDeleteTask = (taskId: string) => {
    if (isSignedIn) {
      deleteTaskInFirestore(taskId).catch(() => undefined);
    } else {
      setLocalState((prev) => ({
        ...prev,
        tasks: prev.tasks.filter((t) => t.id !== taskId),
      }));
    }
  };

  const handleTaskTimerFinish = useCallback(
    (task: TaskItem) => {
      playTone('alarm', localState.soundEnabled, localState.hapticsEnabled, localState.alarmRingtone);
      setActiveAlarm({
        id: generateId('al'),
        sourceId: task.id,
        title: `${task.title} (${task.timerMinutes}m timer finished)`,
        subject: task.subject,
        kind: 'task-timer',
        triggeredAtMs: Date.now(),
      });
      logActivity(`Task countdown finished: ${task.title}`, 'alarm');
    },
    [localState.soundEnabled, localState.hapticsEnabled, localState.alarmRingtone, logActivity]
  );

  const handleAddEvent = (payload: {
    title: string;
    dateStr: string;
    alarmTime: string;
    eventType: CalendarEventType;
    visibility: VisibilityMode;
  }) => {
    const ev: CalendarEvent = {
      id: generateId('evt'),
      ownerId: currentUserId,
      coupleCode: payload.visibility === 'shared' ? currentCoupleCode : '',
      memberIds:
        payload.visibility === 'shared' && effectivePartnerUid
          ? [currentUserId, effectivePartnerUid]
          : [currentUserId],
      title: payload.title,
      dateStr: payload.dateStr,
      alarmTime: payload.alarmTime,
      eventType: payload.eventType,
      visibility: payload.visibility,
    };

    if (isSignedIn) {
      upsertCalendarEventInFirestore(ev, currentCoupleCode, effectivePartnerUid).catch(() => undefined);
    } else {
      setLocalState((prev) => ({
        ...prev,
        calendarEvents: [...prev.calendarEvents, ev],
      }));
    }
    logActivity(`Scheduled ${payload.eventType}: ${payload.title} (${payload.dateStr})`, 'alarm');
  };

  const handleDeleteEvent = (eventId: string) => {
    if (isSignedIn) {
      deleteCalendarEventInFirestore(eventId).catch(() => undefined);
    } else {
      setLocalState((prev) => ({
        ...prev,
        calendarEvents: prev.calendarEvents.filter((e) => e.id !== eventId),
      }));
    }
  };

  const handleLogStudySession = useCallback(
    (payload: { mode: 'pomodoro' | 'stopwatch' | 'duo'; subject: string; durationMinutes: number }) => {
      const sess: StudySession = {
        id: generateId('sess'),
        ownerId: currentUserId,
        coupleCode: currentCoupleCode,
        memberIds: effectivePartnerUid ? [currentUserId, effectivePartnerUid] : [currentUserId],
        mode: payload.mode,
        subject: payload.subject,
        durationMinutes: Math.max(1, payload.durationMinutes),
        dateStr: toDateStr(new Date()),
        createdAtMs: Date.now(),
      };
      if (isSignedIn) {
        createStudySessionInFirestore(sess, currentCoupleCode, effectivePartnerUid).catch(() => undefined);
        if (userProfile) {
          const nextProf = {
            ...userProfile,
            totalFocusMinutes: userProfile.totalFocusMinutes + sess.durationMinutes,
          };
          setUserProfile(nextProf);
          updateUserProfileStats(nextProf).catch(() => undefined);
        }
      } else {
        setLocalState((prev) => ({
          ...prev,
          studySessions: [sess, ...prev.studySessions],
        }));
      }
      logActivity(`Logged ${sess.durationMinutes}m ${payload.mode} session (${payload.subject})`, 'pomodoro');
      evaluateMilestones(0, sess.durationMinutes);
    },
    [currentUserId, currentCoupleCode, effectivePartnerUid, isSignedIn, userProfile, logActivity, evaluateMilestones]
  );

  const handlePomodoroFinish = useCallback(
    (mode: PomodoroMode, isDuo: boolean) => {
      playTone('pomodoro', localState.soundEnabled, localState.hapticsEnabled, localState.timerRingtone);
      setActiveAlarm({
        id: generateId('pomo'),
        sourceId: 'pomodoro',
        title:
          mode === 'focus'
            ? `${isDuo ? 'Duo ' : ''}Focus sprint complete! Time for a break.`
            : 'Break finished — ready for your next focus sprint.',
        subject: 'Focus Timer',
        kind: 'pomodoro',
        triggeredAtMs: Date.now(),
      });
    },
    [localState.soundEnabled, localState.hapticsEnabled, localState.timerRingtone]
  );

  const handleSyncDuoPomodoro = (sharedPomodoro: SharedPomodoroState) => {
    if (isSignedIn && couple) {
      updateDuoPomodoroInFirestore(couple.code, sharedPomodoro).catch(() => undefined);
    }
  };

  const handleSnoozeAlarm = (minutes: 5 | 10) => {
    if (!activeAlarm) return;
    const snoozed = { ...activeAlarm };
    setActiveAlarm(null);
    const timeoutId = window.setTimeout(() => {
      playTone('alarm', localState.soundEnabled, localState.hapticsEnabled, localState.alarmRingtone);
      setActiveAlarm({ ...snoozed, triggeredAtMs: Date.now() });
    }, minutes * 60 * 1000);
    snoozeTimeoutsRef.current.push(timeoutId);
  };

  const handleCreateBondCode = async () => {
    if (!userProfile) return;
    const created = await createCoupleBond(userProfile);
    setCouple(created);
    setUserProfile((p) => (p ? { ...p, coupleCode: created.code } : p));
  };

  const handleJoinBondCode = async (code: string) => {
    if (!userProfile) return;
    const joined = await joinCoupleBond(userProfile, code);
    setCouple(joined);
    setUserProfile((p) => (p ? { ...p, coupleCode: joined.code } : p));
    playTone('milestone', localState.soundEnabled, localState.hapticsEnabled);
  };

  const handleMarkPingRead = (pingId: string) => {
    if (isSignedIn) {
      markPingReadInFirestore(pingId).catch(() => undefined);
    } else {
      setLocalState((prev) => ({
        ...prev,
        pings: prev.pings.map((p) => (p.id === pingId ? { ...p, read: true } : p)),
      }));
    }
  };

  const handleExportBackupJson = () => {
    const payload = {
      exportedAt: new Date().toISOString(),
      workspace: localState,
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `duostudy-backup-${todayStr}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleImportBackupJson = async (file: File) => {
    try {
      const text = await file.text();
      const parsed = JSON.parse(text) as { workspace?: unknown };
      if (parsed.workspace && typeof parsed.workspace === 'object' && Array.isArray((parsed.workspace as Partial<LocalWorkspaceState>).tasks)) {
        setLocalState(normalizeWorkspaceState(parsed.workspace));
        logActivity('Restored study workspace from JSON backup.', 'rollover');
      } else {
        setAuthError('Invalid backup JSON file.');
      }
    } catch {
      setAuthError('Invalid backup JSON file.');
    }
  };

  const unreadPings = pings.filter((p) => !p.read && p.toUid === currentUserId);
  const latestPing = unreadPings[0] ?? null;
  const unreadNotificationsCount = activities.filter(
    (a) => a.createdAtMs > lastSeenNotificationsMs
  ).length;

  return (
    <>
      <AppShell
        activeTab={activeTab}
        onSelectTab={setActiveTab}
        onOpenCalendarModal={() => setCalendarModalOpen(true)}
        onOpenNotificationsModal={() => {
          setNotificationsModalOpen(true);
          setLastSeenNotificationsMs(Date.now());
        }}
        unreadNotificationsCount={unreadNotificationsCount}
        profile={effectiveProfile}
        onSaveProfile={handleSaveProfile}
        theme={localState.theme}
        onSelectTheme={(themeId) =>
          setLocalState((prev) => ({ ...prev, theme: themeId }))
        }
        clockStyle={localState.clockStyle}
        onChangeClockStyle={(clockStyle) =>
          setLocalState((prev) => ({ ...prev, clockStyle }))
        }
        soundEnabled={localState.soundEnabled}
        onToggleSound={() =>
          setLocalState((prev) => ({
            ...prev,
            soundEnabled: !prev.soundEnabled,
            hapticsEnabled: !prev.soundEnabled,
          }))
        }
        ambientSound={localState.ambientSound}
        onChangeAmbientSound={(ambientSound) =>
          setLocalState((prev) => ({ ...prev, ambientSound }))
        }
        alarmRingtone={localState.alarmRingtone}
        onChangeAlarmRingtone={(alarmRingtone) =>
          setLocalState((prev) => ({ ...prev, alarmRingtone }))
        }
        timerRingtone={localState.timerRingtone}
        onChangeTimerRingtone={(timerRingtone) =>
          setLocalState((prev) => ({ ...prev, timerRingtone }))
        }
        wallpaper={localState.wallpaper}
        onChangeWallpaper={(wallpaper) =>
          setLocalState((prev) => ({ ...prev, wallpaper }))
        }
        dataSaver={localState.dataSaver}
        onToggleDataSaver={() =>
          setLocalState((prev) => ({ ...prev, dataSaver: !prev.dataSaver }))
        }
        currentStreak={streak.current}
        couple={effectiveCouple}
        isGoogleSignedIn={isSignedIn}
        isOnline={isOnline}
        onSignInGoogle={handleGoogleSignIn}
        onSignOut={handleSignOut}
        authError={authError}
      >
        {activeTab === 'board' && (
          <BoardView
            tasks={ownTasks}
            onOpenNewTaskModal={(col) => {
              setEditingTask(null);
              setModalDefaultColumn(col);
              setModalDefaultDateStr(undefined);
              setTaskModalOpen(true);
            }}
            onToggleComplete={handleToggleComplete}
            onToggleSubtask={handleToggleSubtask}
            onAddSubtask={handleAddSubtask}
            onMoveColumn={handleMoveColumn}
            onEditTask={(task) => {
              setEditingTask(task);
              setTaskModalOpen(true);
            }}
            onDeleteTask={handleDeleteTask}
            onTaskTimerFinish={handleTaskTimerFinish}
          />
        )}

        {activeTab === 'focus' && (
          <FocusView
            currentUserId={currentUserId}
            couple={effectiveCouple}
            demoPartnerEnabled={localState.demoPartnerEnabled}
            clockStyle={localState.clockStyle}
            theme={localState.theme}
            ambientSound={localState.ambientSound}
            soundEnabled={localState.soundEnabled}
            onChangeAmbientSound={(ambientSound) =>
              setLocalState((prev) => ({ ...prev, ambientSound }))
            }
            onLogStudySession={handleLogStudySession}
            onSyncDuoPomodoro={handleSyncDuoPomodoro}
            onPomodoroFinish={handlePomodoroFinish}
          />
        )}

        {activeTab === 'analytics' && (
          <AnalyticsView
            currentUserId={currentUserId}
            userName={currentUserName}
            partnerName={effectivePartnerProfile?.displayName}
            partnerId={effectivePartnerUid}
            couple={effectiveCouple}
            tasks={allTasks}
            sessions={sessions}
            events={events}
            activities={activities}
            streak={streak}
            lastRolloverDate={localState.lastRolloverDate}
            onTriggerRolloverNow={() => executeRollover(true)}
            onExportBackupJson={handleExportBackupJson}
            onImportBackupJson={handleImportBackupJson}
          />
        )}

        {activeTab === 'partners' && (
          <PartnersView
            allTasks={allTasks}
            couple={effectiveCouple}
            partnerProfile={effectivePartnerProfile}
            isGoogleSignedIn={isSignedIn}
            demoPartnerEnabled={localState.demoPartnerEnabled}
            initialBondCode={initialBondCode}
            onSignInGoogle={handleGoogleSignIn}
            onCreateBondCode={handleCreateBondCode}
            onJoinBondCode={handleJoinBondCode}
            onToggleDemoPartner={() =>
              setLocalState((prev) => ({
                ...prev,
                demoPartnerEnabled: !prev.demoPartnerEnabled,
              }))
            }
            onOpenPartnerCalendar={() => setPartnerCalendarOpen(true)}
            onOpenPartnerNotifications={() => setPartnerNotificationsOpen(true)}
          />
        )}
      </AppShell>

      {/* Top-Bar Calendar Modal */}
      <CalendarModal
        open={calendarModalOpen}
        title="Study Calendar & Exam Reminders"
        events={events}
        tasks={ownTasks}
        ownerId={currentUserId}
        defaultVisibility={localState.defaultVisibility}
        onAddEvent={handleAddEvent}
        onDeleteEvent={handleDeleteEvent}
        onAssignTaskOnDate={(dateStr) => {
          setEditingTask(null);
          setModalDefaultColumn(
            dateStr === todayStr
              ? 'today'
              : dateStr === addDaysToDateStr(todayStr, 1)
              ? 'tomorrow'
              : 'backlog'
          );
          setModalDefaultDateStr(dateStr);
          setTaskModalOpen(true);
        }}
        onClose={() => setCalendarModalOpen(false)}
      />

      {/* Top-Bar Notifications Modal */}
      <NotificationsModal
        open={notificationsModalOpen}
        title="Notifications & Activity"
        subtitle="Task completions, alarms & midnight sync updates"
        activities={activities}
        onClose={() => setNotificationsModalOpen(false)}
      />

      {/* Partner's Calendar Modal (from Partner floating icon) */}
      <CalendarModal
        open={partnerCalendarOpen}
        title={
          effectivePartnerProfile
            ? `${effectivePartnerProfile.displayName}'s Shared Calendar`
            : "Partner's Calendar"
        }
        readOnly
        events={partnerCalendarEvents}
        tasks={partnerTasksList}
        ownerId={effectivePartnerUid || ''}
        defaultVisibility="shared"
        onAddEvent={() => undefined}
        onDeleteEvent={() => undefined}
        onAssignTaskOnDate={() => undefined}
        onClose={() => setPartnerCalendarOpen(false)}
      />

      {/* Partner's Notifications Modal (from Partner floating icon) */}
      <NotificationsModal
        open={partnerNotificationsOpen}
        title={
          effectivePartnerProfile
            ? `${effectivePartnerProfile.displayName}'s Notifications`
            : "Partner's Notifications"
        }
        subtitle="Shared partner task & milestone activity"
        activities={partnerActivities}
        onClose={() => setPartnerNotificationsOpen(false)}
      />

      <TaskModal
        open={taskModalOpen}
        editingTask={editingTask}
        defaultColumn={modalDefaultColumn}
        defaultDateStr={modalDefaultDateStr}
        onClose={() => setTaskModalOpen(false)}
        onSave={handleSaveTaskModal}
      />

      <AlarmBanner
        activeAlarm={activeAlarm}
        celebrationMilestones={celebrationMilestones}
        latestPing={latestPing}
        onSnooze={handleSnoozeAlarm}
        onDismissAlarm={() => setActiveAlarm(null)}
        onCloseCelebration={() => setCelebrationMilestones([])}
        onAcknowledgePing={handleMarkPingRead}
      />
    </>
  );
}
