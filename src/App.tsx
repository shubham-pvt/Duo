import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { onAuthStateChanged, signInWithPopup, signOut, type User } from 'firebase/auth';
import { Phone, PhoneIncoming, PhoneOff } from 'lucide-react';
import { auth, googleProvider } from './firebase';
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
  pullLatestFromServer,
  subscribeCoupleWorkspace,
  subscribePartnerProfile,
  updateCoupleStatsInFirestore,
  updateDuoPomodoroInFirestore,
  updateUserPresenceInFirestore,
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
  TimedCallSession,
  UserProfile,
  VisibilityMode,
} from './types/study';
import {
  enqueueOpInList,
  formatGoogleAuthError,
  isPartnerCurrentlyOnline,
  loadPendingSyncQueue,
  loadSyncMirrorSnapshot,
  mergeEventsWithPendingQueue,
  mergeTasksWithPendingQueue,
  removeOpFromList,
  savePendingSyncQueue,
  saveSyncMirrorSnapshot,
  type PendingSyncOp,
} from './utils/offlineSyncQueue';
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
import {
  RTC_ICE_SERVERS,
  addIceCandidateInFirestore,
  answerTimedCallInFirestore,
  computeCallRemainingSeconds,
  endOrDeclineTimedCallInFirestore,
  startTimedCallInFirestore,
  subscribeCallCandidates,
  subscribeCoupleCallSession,
} from './utils/webrtcCall';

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

  // Offline-First Sync Queue & Cloud Mirror State
  const [pendingQueue, setPendingQueue] = useState<PendingSyncOp[]>([]);
  const [queueHydrated, setQueueHydrated] = useState(false);
  const [cloudMirrorTasks, setCloudMirrorTasks] = useState<TaskItem[]>([]);
  const [cloudMirrorEvents, setCloudMirrorEvents] = useState<CalendarEvent[]>([]);
  const [syncingNow, setSyncingNow] = useState(false);
  const [presenceNowMs, setPresenceNowMs] = useState(() => Date.now());

  // WebRTC Timed Partner Call State
  const [callSession, setCallSession] = useState<TimedCallSession | null>(null);
  const [callRemainingSeconds, setCallRemainingSeconds] = useState(0);
  const [callBusy, setCallBusy] = useState(false);
  const [isMuted, setIsMuted] = useState(false);
  const [callError, setCallError] = useState('');

  // Task Modal & Alarm State
  const [taskModalOpen, setTaskModalOpen] = useState(false);
  const [editingTask, setEditingTask] = useState<TaskItem | null>(null);
  const [modalDefaultColumn, setModalDefaultColumn] = useState<TaskColumn>('today');
  const [modalDefaultDateStr, setModalDefaultDateStr] = useState<string | undefined>(undefined);

  const [activeAlarm, setActiveAlarm] = useState<ActiveAlarm | null>(null);
  const [celebrationMilestones, setCelebrationMilestones] = useState<MilestoneDefinition[]>([]);
  const firedAlarmsRef = useRef<Set<string>>(new Set());
  const snoozeTimeoutsRef = useRef<number[]>([]);
  const pendingQueueRef = useRef<PendingSyncOp[]>([]);
  const syncingRef = useRef(false);

  // WebRTC Refs
  const pcRef = useRef<RTCPeerConnection | null>(null);
  const localStreamRef = useRef<MediaStream | null>(null);
  const remoteAudioRef = useRef<HTMLAudioElement | null>(null);
  const bufferedIceCandidatesRef = useRef<RTCIceCandidateInit[]>([]);
  const handledAnswerCallIdRef = useRef<string>('');
  const notifiedRingCallIdRef = useRef<string>('');

  useEffect(() => {
    pendingQueueRef.current = pendingQueue;
  }, [pendingQueue]);

  // Persist localState
  useEffect(() => {
    saveWorkspaceState(localState);
  }, [localState]);

  // Load persisted pending sync queue from IndexedDB / localStorage
  useEffect(() => {
    loadPendingSyncQueue().then((ops) => {
      setPendingQueue(ops);
      setQueueHydrated(true);
    });
  }, []);

  useEffect(() => {
    if (!queueHydrated) return;
    savePendingSyncQueue(pendingQueue).catch(() => undefined);
  }, [pendingQueue, queueHydrated]);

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

  // Online / Offline listeners + presence clock
  useEffect(() => {
    const handleOn = () => {
      setIsOnline(true);
      setPresenceNowMs(Date.now());
    };
    const handleOff = () => {
      setIsOnline(false);
    };
    window.addEventListener('online', handleOn);
    window.addEventListener('offline', handleOff);
    const presenceTick = window.setInterval(() => setPresenceNowMs(Date.now()), 20000);
    return () => {
      window.removeEventListener('online', handleOn);
      window.removeEventListener('offline', handleOff);
      window.clearInterval(presenceTick);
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
              bannerPreset: prof.bannerPreset || prev.profile.bannerPreset || 'nebula',
            },
          }));
          const mirror = await loadSyncMirrorSnapshot(prof.uid);
          if (mirror) {
            setCloudMirrorTasks(mirror.tasks);
            setCloudMirrorEvents(mirror.events);
          }
          setAuthError('');
        } catch (err) {
          setAuthError(formatGoogleAuthError(err));
        }
      } else {
        setUserProfile(null);
        setPartnerProfile(null);
        setCouple(null);
        setFsTasks([]);
        setFsTasksLoaded(false);
        setCloudMirrorTasks([]);
        setCloudMirrorEvents([]);
        setCallSession(null);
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
          setCloudMirrorTasks(items);
        },
        onEvents: (evts) => {
          setFsEvents(evts);
          setCloudMirrorEvents(evts);
        },
        onActivities: setFsActivities,
        onSessions: setFsSessions,
        onPings: setFsPings,
        onCouple: setCouple,
      },
      localState.dataSaver
    );
  }, [authReady, firebaseUser, userProfile?.uid, userProfile?.coupleCode, localState.dataSaver]);

  // Persist cloud mirror snapshot locally whenever cloud tasks/events update while signed in
  useEffect(() => {
    if (!firebaseUser || !userProfile || !fsTasksLoaded) return;
    saveSyncMirrorSnapshot({
      uid: userProfile.uid,
      tasks: fsTasks,
      events: fsEvents,
      activities: fsActivities,
      sessions: fsSessions,
      lastSyncedAtMs: Date.now(),
    }).catch(() => undefined);
  }, [firebaseUser, userProfile, fsTasksLoaded, fsTasks, fsEvents, fsActivities, fsSessions]);

  // Real-Time Own Presence Writer (Online/Offline + Heartbeat)
  useEffect(() => {
    if (!authReady || !firebaseUser || !userProfile) return;
    const uid = userProfile.uid;
    const pushPresence = (online: boolean) => {
      updateUserPresenceInFirestore(uid, online).catch(() => undefined);
    };
    pushPresence(isOnline);

    const heartbeatId = window.setInterval(() => {
      if (navigator.onLine && document.visibilityState === 'visible') {
        pushPresence(true);
      }
    }, 45000);

    const onVisibility = () => {
      if (document.visibilityState === 'visible' && navigator.onLine) {
        pushPresence(true);
      }
    };
    const onPageHide = () => {
      pushPresence(false);
    };

    document.addEventListener('visibilitychange', onVisibility);
    window.addEventListener('pagehide', onPageHide);
    return () => {
      window.clearInterval(heartbeatId);
      document.removeEventListener('visibilitychange', onVisibility);
      window.removeEventListener('pagehide', onPageHide);
    };
  }, [authReady, firebaseUser, userProfile?.uid, isOnline]);

  // Real-Time Partner Profile & Presence Listener (onSnapshot on users/{partnerUid})
  useEffect(() => {
    if (!firebaseUser || !couple) {
      setPartnerProfile(null);
      return;
    }
    const partnerUid =
      couple.partnerAId === firebaseUser.uid ? couple.partnerBId : couple.partnerAId;
    if (!partnerUid) {
      setPartnerProfile(null);
      return;
    }

    return subscribePartnerProfile(partnerUid, couple.code, (prof) => {
      setPartnerProfile(prof);
      setPresenceNowMs(Date.now());
    });
  }, [firebaseUser, couple]);

  const isSignedIn = Boolean(firebaseUser && userProfile);
  const currentUserId = isSignedIn && userProfile ? userProfile.uid : LOCAL_UID;
  const effectiveProfile: LocalProfile = useMemo(() => {
    if (isSignedIn && userProfile) {
      return {
        displayName: userProfile.displayName || localState.profile.displayName,
        bio: userProfile.bio ?? localState.profile.bio,
        avatarDataUrl: userProfile.avatarDataUrl || userProfile.photoUrl || localState.profile.avatarDataUrl,
        bannerDataUrl: userProfile.bannerDataUrl ?? localState.profile.bannerDataUrl,
        bannerPreset: userProfile.bannerPreset || localState.profile.bannerPreset || 'nebula',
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
      isOnline: isOnline,
      lastSeenMs: Date.now(),
      coupleCode: 'COUPLE-DEMO',
      dailyGoalTasks: 5,
      currentStreak: 4,
      longestStreak: 6,
      lastCompletedDate: todayStr,
      completionDates: [addDaysToDateStr(todayStr, -1), todayStr],
      totalFocusMinutes: 185,
      totalTasksCompleted: 14,
    };
  }, [isSignedIn, localState.demoPartnerEnabled, isOnline]);

  const effectivePartnerProfile = isSignedIn ? partnerProfile : demoPartnerProfile;
  const effectivePartnerUid = effectivePartnerProfile?.uid;
  const isPartnerOnline = isSignedIn
    ? isPartnerCurrentlyOnline(partnerProfile, presenceNowMs)
    : Boolean(localState.demoPartnerEnabled && isOnline);
  const bothUsersOnline = isOnline && isPartnerOnline;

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

  const allTasks = useMemo(() => {
    if (isSignedIn) {
      return mergeTasksWithPendingQueue(fsTasks, cloudMirrorTasks, pendingQueue);
    }
    return [...localState.tasks, ...demoPartnerTasks];
  }, [isSignedIn, fsTasks, cloudMirrorTasks, pendingQueue, localState.tasks, demoPartnerTasks]);

  const ownTasks = useMemo(
    () => allTasks.filter((t) => t.ownerId === currentUserId),
    [allTasks, currentUserId]
  );

  const events = useMemo(() => {
    if (isSignedIn) {
      return mergeEventsWithPendingQueue(fsEvents, cloudMirrorEvents, pendingQueue);
    }
    return [...localState.calendarEvents, ...demoPartnerEvents];
  }, [isSignedIn, fsEvents, cloudMirrorEvents, pendingQueue, localState.calendarEvents, demoPartnerEvents]);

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

  // Offline Sync Flush & Pull Reconciliation Engine
  const executePendingOp = useCallback(
    async (op: PendingSyncOp): Promise<void> => {
      if (op.kind === 'upsertTask') {
        await upsertTaskInFirestore(op.payload, currentCoupleCode, effectivePartnerUid, Boolean(op.isNew));
      } else if (op.kind === 'deleteTask') {
        await deleteTaskInFirestore(op.entityId);
      } else if (op.kind === 'upsertEvent') {
        await upsertCalendarEventInFirestore(op.payload, currentCoupleCode, effectivePartnerUid);
      } else if (op.kind === 'deleteEvent') {
        await deleteCalendarEventInFirestore(op.entityId);
      } else if (op.kind === 'createSession') {
        await createStudySessionInFirestore(op.payload, currentCoupleCode, effectivePartnerUid);
      } else if (op.kind === 'createActivity') {
        await createActivityInFirestore(op.payload, currentCoupleCode, effectivePartnerUid);
      } else if (op.kind === 'updateProfile') {
        await updateUserProfileStats(op.payload);
      } else if (op.kind === 'markPingRead') {
        await markPingReadInFirestore(op.entityId);
      }
    },
    [currentCoupleCode, effectivePartnerUid]
  );

  const enqueueAndSyncOp = useCallback(
    (op: PendingSyncOp) => {
      setPendingQueue((prev) => enqueueOpInList(prev, op));
      if (!isSignedIn || !isOnline) return;
      executePendingOp(op)
        .then(() => {
          setPendingQueue((prev) => removeOpFromList(prev, op.key));
        })
        .catch(() => {
          // Remains queued in IndexedDB/localStorage until next reconnect or manual Sync Now
        });
    },
    [isSignedIn, isOnline, executePendingOp]
  );

  const handleSyncNow = useCallback(async () => {
    if (!isSignedIn || !firebaseUser || !userProfile || !isOnline || syncingRef.current) {
      return;
    }
    syncingRef.current = true;
    setSyncingNow(true);
    try {
      const snapshotOps = [...pendingQueueRef.current].sort((a, b) => a.updatedAtMs - b.updatedAtMs);
      for (const op of snapshotOps) {
        try {
          await executePendingOp(op);
          setPendingQueue((prev) => removeOpFromList(prev, op.key));
        } catch {
          // Stop flushing further ops if connectivity dropped mid-sync
          break;
        }
      }

      const partnerUid =
        couple && couple.partnerAId === firebaseUser.uid
          ? couple.partnerBId
          : couple?.partnerAId;
      const fresh = await pullLatestFromServer(firebaseUser.uid, userProfile.coupleCode, partnerUid || undefined);
      setFsTasks(fresh.tasks);
      setCloudMirrorTasks(fresh.tasks);
      setFsEvents(fresh.events);
      setCloudMirrorEvents(fresh.events);
      if (fresh.partnerProfile) {
        setPartnerProfile(fresh.partnerProfile);
        setPresenceNowMs(Date.now());
      }
      await updateUserPresenceInFirestore(firebaseUser.uid, true).catch(() => undefined);
    } finally {
      syncingRef.current = false;
      setSyncingNow(false);
    }
  }, [isSignedIn, firebaseUser, userProfile, couple, isOnline, executePendingOp]);

  // Automatically flush queued offline writes + pull partner changes when coming back online
  useEffect(() => {
    if (isSignedIn && isOnline && queueHydrated) {
      handleSyncNow().catch(() => undefined);
    }
  }, [isSignedIn, isOnline, queueHydrated, handleSyncNow]);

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
        enqueueAndSyncOp({
          kind: 'createActivity',
          key: `act:${act.id}`,
          entityId: act.id,
          updatedAtMs: act.createdAtMs,
          payload: act,
        });
      } else {
        setLocalState((prev) => ({
          ...prev,
          activities: [act, ...prev.activities].slice(0, 60),
        }));
      }
    },
    [currentUserId, currentUserName, currentCoupleCode, effectivePartnerUid, isSignedIn, enqueueAndSyncOp]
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
        const nowTs = Date.now();
        res.updatedTasks.forEach((t) => {
          enqueueAndSyncOp({
            kind: 'upsertTask',
            key: `task:${t.id}`,
            entityId: t.id,
            updatedAtMs: nowTs,
            payload: { ...t, updatedAtMs: nowTs },
            isNew: false,
          });
        });
        res.removedTaskIds.forEach((id) => {
          enqueueAndSyncOp({
            kind: 'deleteTask',
            key: `task:${id}`,
            entityId: id,
            updatedAtMs: nowTs,
          });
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

  // WebRTC Timed Partner Call Engine
  const cleanupWebRTC = useCallback(() => {
    if (pcRef.current) {
      try {
        pcRef.current.close();
      } catch {
        // ignore
      }
      pcRef.current = null;
    }
    if (localStreamRef.current) {
      localStreamRef.current.getTracks().forEach((tr) => tr.stop());
      localStreamRef.current = null;
    }
    if (remoteAudioRef.current) {
      remoteAudioRef.current.srcObject = null;
    }
    bufferedIceCandidatesRef.current = [];
    setIsMuted(false);
  }, []);

  useEffect(() => {
    if (!isSignedIn || !currentCoupleCode) {
      setCallSession(null);
      cleanupWebRTC();
      return;
    }
    return subscribeCoupleCallSession(currentCoupleCode, setCallSession);
  }, [isSignedIn, currentCoupleCode, cleanupWebRTC]);

  // Subscribe ICE candidates when call is ringing/active
  useEffect(() => {
    if (!isSignedIn || !currentCoupleCode || !callSession?.callId) return;
    if (callSession.status !== 'ringing' && callSession.status !== 'active') return;
    return subscribeCallCandidates(currentCoupleCode, currentUserId, callSession.callId, async (docItem) => {
      try {
        const init = JSON.parse(docItem.candidateJson) as RTCIceCandidateInit;
        const pc = pcRef.current;
        if (pc && pc.remoteDescription) {
          await pc.addIceCandidate(new RTCIceCandidate(init)).catch(() => undefined);
        } else {
          bufferedIceCandidatesRef.current.push(init);
        }
      } catch {
        // ignore malformed candidate
      }
    });
  }, [isSignedIn, currentCoupleCode, currentUserId, callSession?.callId, callSession?.status]);

  // Apply remote SDP answer on caller side + play ring alert on incoming call
  useEffect(() => {
    if (!callSession) {
      cleanupWebRTC();
      setCallRemainingSeconds(0);
      return;
    }

    if (callSession.status === 'ended' || callSession.status === 'declined') {
      cleanupWebRTC();
      setCallRemainingSeconds(0);
      return;
    }

    if (
      callSession.status === 'ringing' &&
      callSession.calleeUid === currentUserId &&
      notifiedRingCallIdRef.current !== callSession.callId
    ) {
      notifiedRingCallIdRef.current = callSession.callId;
      playTone('ping', localState.soundEnabled, localState.hapticsEnabled, localState.timerRingtone);
    }

    if (
      callSession.status === 'active' &&
      callSession.callerUid === currentUserId &&
      callSession.answerSdp &&
      handledAnswerCallIdRef.current !== callSession.callId &&
      pcRef.current
    ) {
      handledAnswerCallIdRef.current = callSession.callId;
      pcRef.current
        .setRemoteDescription(new RTCSessionDescription({ type: 'answer', sdp: callSession.answerSdp }))
        .then(async () => {
          const pc = pcRef.current;
          if (!pc) return;
          for (const ice of bufferedIceCandidatesRef.current) {
            await pc.addIceCandidate(new RTCIceCandidate(ice)).catch(() => undefined);
          }
          bufferedIceCandidatesRef.current = [];
        })
        .catch(() => undefined);
    }
  }, [callSession, currentUserId, cleanupWebRTC, localState.soundEnabled, localState.hapticsEnabled, localState.timerRingtone]);

  const handleEndCall = useCallback(async () => {
    cleanupWebRTC();
    if (!isSignedIn || !currentCoupleCode) return;
    try {
      await endOrDeclineTimedCallInFirestore({
        coupleCode: currentCoupleCode,
        status: 'ended',
        endedByUid: currentUserId,
      });
    } catch {
      // ignore if already ended
    }
  }, [cleanupWebRTC, isSignedIn, currentCoupleCode, currentUserId]);

  const handleDeclineCall = useCallback(async () => {
    cleanupWebRTC();
    if (!isSignedIn || !currentCoupleCode) return;
    try {
      await endOrDeclineTimedCallInFirestore({
        coupleCode: currentCoupleCode,
        status: 'declined',
        endedByUid: currentUserId,
      });
    } catch {
      // ignore
    }
  }, [cleanupWebRTC, isSignedIn, currentCoupleCode, currentUserId]);

  // Countdown tick for active timed call (auto-ends at 00:00 or when offline)
  useEffect(() => {
    if (!callSession || callSession.status !== 'active') {
      setCallRemainingSeconds(callSession?.status === 'ringing' ? callSession.durationSeconds : 0);
      return;
    }
    const updateTick = () => {
      const rem = computeCallRemainingSeconds(callSession, Date.now());
      setCallRemainingSeconds(rem);
      if (rem <= 0) {
        playTone('pomodoro', localState.soundEnabled, localState.hapticsEnabled, localState.timerRingtone);
        handleEndCall().catch(() => undefined);
      }
    };
    updateTick();
    const id = window.setInterval(updateTick, 1000);
    return () => window.clearInterval(id);
  }, [callSession, localState.soundEnabled, localState.hapticsEnabled, localState.timerRingtone, handleEndCall]);

  // Safety offline auto-hangup: timed calls only run when both users are online
  useEffect(() => {
    if (
      callSession &&
      (callSession.status === 'active' || callSession.status === 'ringing') &&
      (!isOnline || !isPartnerOnline)
    ) {
      cleanupWebRTC();
    }
  }, [callSession, isOnline, isPartnerOnline, cleanupWebRTC]);

  const setupPeerConnection = useCallback(
    async (callId: string, partnerUid: string) => {
      cleanupWebRTC();
      if (!navigator.mediaDevices?.getUserMedia) {
        throw new Error('Voice microphone access is unavailable in this browser.');
      }
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true, video: false });
      localStreamRef.current = stream;

      const pc = new RTCPeerConnection(RTC_ICE_SERVERS);
      pcRef.current = pc;

      stream.getTracks().forEach((tr) => pc.addTrack(tr, stream));

      pc.ontrack = (evt) => {
        const remoteStream = evt.streams[0];
        if (remoteAudioRef.current && remoteStream) {
          remoteAudioRef.current.srcObject = remoteStream;
          remoteAudioRef.current.play().catch(() => undefined);
        }
      };

      pc.onicecandidate = (evt) => {
        if (!evt.candidate || !currentCoupleCode) return;
        addIceCandidateInFirestore({
          coupleCode: currentCoupleCode,
          id: generateId('ice'),
          senderUid: currentUserId,
          partnerUid,
          callId,
          candidateJson: JSON.stringify(evt.candidate.toJSON()),
        }).catch(() => undefined);
      };

      return pc;
    },
    [cleanupWebRTC, currentCoupleCode, currentUserId]
  );

  const handleStartCall = useCallback(
    async (durationMinutes: number) => {
      setCallError('');
      if (!isSignedIn || !currentCoupleCode || !effectivePartnerUid) {
        setCallError('Pair with your partner using Google Sign-In first.');
        return;
      }
      if (!isOnline || !isPartnerOnline) {
        setCallError('Both users must be online to call each other on a timer.');
        return;
      }
      setCallBusy(true);
      try {
        const callId = generateId('call');
        const pc = await setupPeerConnection(callId, effectivePartnerUid);
        const offer = await pc.createOffer();
        await pc.setLocalDescription(offer);
        await startTimedCallInFirestore({
          coupleCode: currentCoupleCode,
          callId,
          callerUid: currentUserId,
          callerName: currentUserName,
          calleeUid: effectivePartnerUid,
          durationSeconds: durationMinutes * 60,
          offerSdp: offer.sdp || '',
        });
      } catch (err) {
        cleanupWebRTC();
        setCallError(err instanceof Error ? err.message : 'Could not start timed call.');
      } finally {
        setCallBusy(false);
      }
    },
    [
      isSignedIn,
      currentCoupleCode,
      effectivePartnerUid,
      isOnline,
      isPartnerOnline,
      setupPeerConnection,
      currentUserId,
      currentUserName,
      cleanupWebRTC,
    ]
  );

  const handleAnswerCall = useCallback(async () => {
    setCallError('');
    if (!callSession || !currentCoupleCode || !effectivePartnerUid) return;
    if (!isOnline || !isPartnerOnline) {
      setCallError('Both users must be online to answer this call.');
      return;
    }
    setCallBusy(true);
    try {
      const pc = await setupPeerConnection(callSession.callId, effectivePartnerUid);
      await pc.setRemoteDescription(new RTCSessionDescription({ type: 'offer', sdp: callSession.offerSdp }));
      for (const ice of bufferedIceCandidatesRef.current) {
        await pc.addIceCandidate(new RTCIceCandidate(ice)).catch(() => undefined);
      }
      bufferedIceCandidatesRef.current = [];
      const answer = await pc.createAnswer();
      await pc.setLocalDescription(answer);
      await answerTimedCallInFirestore({
        coupleCode: currentCoupleCode,
        answerSdp: answer.sdp || '',
        durationSeconds: callSession.durationSeconds,
      });
    } catch (err) {
      cleanupWebRTC();
      setCallError(err instanceof Error ? err.message : 'Could not connect microphone for call.');
    } finally {
      setCallBusy(false);
    }
  }, [callSession, currentCoupleCode, effectivePartnerUid, isOnline, isPartnerOnline, setupPeerConnection, cleanupWebRTC]);

  const handleToggleMute = useCallback(() => {
    if (!localStreamRef.current) return;
    const nextMuted = !isMuted;
    localStreamRef.current.getAudioTracks().forEach((tr) => {
      tr.enabled = !nextMuted;
    });
    setIsMuted(nextMuted);
  }, [isMuted]);

  // Auth & Profile Handlers
  const handleGoogleSignIn = async () => {
    setAuthError('');
    try {
      await signInWithPopup(auth, googleProvider);
    } catch (err) {
      setAuthError(formatGoogleAuthError(err));
    }
  };

  const handleSignOut = async () => {
    if (firebaseUser) {
      await updateUserPresenceInFirestore(firebaseUser.uid, false).catch(() => undefined);
    }
    cleanupWebRTC();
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
          : '',
        bannerDataUrl: nextProfile.bannerDataUrl.startsWith('data:image/')
          ? nextProfile.bannerDataUrl
          : '',
        bannerPreset: nextProfile.bannerPreset || 'nebula',
      };
      setUserProfile(updated);
      enqueueAndSyncOp({
        kind: 'updateProfile',
        key: 'profile:me',
        entityId: updated.uid,
        updatedAtMs: Date.now(),
        payload: updated,
      });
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
    const nowTs = Date.now();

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
      completed: payload.column === 'tomorrow' ? false : existing?.completed ?? false,
      subtasks: payload.subtasks,
      completedAtMs: payload.column === 'tomorrow' ? 0 : existing?.completedAtMs ?? 0,
      createdAtMs: existing?.createdAtMs ?? nowTs,
      updatedAtMs: nowTs,
    };

    if (isSignedIn) {
      enqueueAndSyncOp({
        kind: 'upsertTask',
        key: `task:${task.id}`,
        entityId: task.id,
        updatedAtMs: nowTs,
        payload: task,
        isNew: !existing,
      });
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
    const nowTs = Date.now();
    const nextCompleted = !target.completed;
    const updated: TaskItem = {
      ...target,
      completed: nextCompleted,
      completedAtMs: nextCompleted ? nowTs : 0,
      updatedAtMs: nowTs,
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
        enqueueAndSyncOp({
          kind: 'updateProfile',
          key: 'profile:me',
          entityId: nextProf.uid,
          updatedAtMs: nowTs,
          payload: nextProf,
        });
      } else {
        setLocalState((prev) => ({ ...prev, completionDates: nextDates }));
      }
      evaluateMilestones(1, 0);
    }

    if (isSignedIn) {
      enqueueAndSyncOp({
        kind: 'upsertTask',
        key: `task:${updated.id}`,
        entityId: updated.id,
        updatedAtMs: nowTs,
        payload: updated,
        isNew: false,
      });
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
    const nowTs = Date.now();

    const updated: TaskItem = {
      ...target,
      subtasks: target.subtasks.map((s) => (s.id === subtaskId ? { ...s, done: !s.done } : s)),
      updatedAtMs: nowTs,
    };
    if (becomingDone) {
      playTone('check', localState.soundEnabled, localState.hapticsEnabled);
    }
    if (isSignedIn) {
      enqueueAndSyncOp({
        kind: 'upsertTask',
        key: `task:${updated.id}`,
        entityId: updated.id,
        updatedAtMs: nowTs,
        payload: updated,
        isNew: false,
      });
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
    const nowTs = Date.now();
    const updated: TaskItem = {
      ...target,
      subtasks: [...target.subtasks, { id: generateId('sub'), title, done: false }].slice(0, 20),
      updatedAtMs: nowTs,
    };
    if (isSignedIn) {
      enqueueAndSyncOp({
        kind: 'upsertTask',
        key: `task:${updated.id}`,
        entityId: updated.id,
        updatedAtMs: nowTs,
        payload: updated,
        isNew: false,
      });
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
    const nowTs = Date.now();
    const updated: TaskItem = {
      ...target,
      column,
      completed: column === 'tomorrow' ? false : target.completed,
      completedAtMs: column === 'tomorrow' ? 0 : target.completedAtMs,
      dateStr:
        column === 'today'
          ? todayStr
          : column === 'tomorrow'
          ? addDaysToDateStr(todayStr, 1)
          : target.dateStr,
      updatedAtMs: nowTs,
    };
    if (isSignedIn) {
      enqueueAndSyncOp({
        kind: 'upsertTask',
        key: `task:${updated.id}`,
        entityId: updated.id,
        updatedAtMs: nowTs,
        payload: updated,
        isNew: false,
      });
    } else {
      setLocalState((prev) => ({
        ...prev,
        tasks: prev.tasks.map((t) => (t.id === taskId ? updated : t)),
      }));
    }
  };

  const handleDeleteTask = (taskId: string) => {
    const nowTs = Date.now();
    if (isSignedIn) {
      enqueueAndSyncOp({
        kind: 'deleteTask',
        key: `task:${taskId}`,
        entityId: taskId,
        updatedAtMs: nowTs,
      });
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
    const nowTs = Date.now();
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
      updatedAtMs: nowTs,
    };

    if (isSignedIn) {
      enqueueAndSyncOp({
        kind: 'upsertEvent',
        key: `evt:${ev.id}`,
        entityId: ev.id,
        updatedAtMs: nowTs,
        payload: ev,
      });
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
      enqueueAndSyncOp({
        kind: 'deleteEvent',
        key: `evt:${eventId}`,
        entityId: eventId,
        updatedAtMs: Date.now(),
      });
    } else {
      setLocalState((prev) => ({
        ...prev,
        calendarEvents: prev.calendarEvents.filter((e) => e.id !== eventId),
      }));
    }
  };

  const handleLogStudySession = useCallback(
    (payload: { mode: 'pomodoro' | 'stopwatch' | 'duo'; subject: string; durationMinutes: number }) => {
      const nowTs = Date.now();
      const sess: StudySession = {
        id: generateId('sess'),
        ownerId: currentUserId,
        coupleCode: currentCoupleCode,
        memberIds: effectivePartnerUid ? [currentUserId, effectivePartnerUid] : [currentUserId],
        mode: payload.mode,
        subject: payload.subject,
        durationMinutes: Math.max(1, payload.durationMinutes),
        dateStr: toDateStr(new Date()),
        createdAtMs: nowTs,
      };
      if (isSignedIn) {
        enqueueAndSyncOp({
          kind: 'createSession',
          key: `sess:${sess.id}`,
          entityId: sess.id,
          updatedAtMs: nowTs,
          payload: sess,
        });
        if (userProfile) {
          const nextProf = {
            ...userProfile,
            totalFocusMinutes: userProfile.totalFocusMinutes + sess.durationMinutes,
          };
          setUserProfile(nextProf);
          enqueueAndSyncOp({
            kind: 'updateProfile',
            key: 'profile:me',
            entityId: nextProf.uid,
            updatedAtMs: nowTs,
            payload: nextProf,
          });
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
    [currentUserId, currentCoupleCode, effectivePartnerUid, isSignedIn, userProfile, enqueueAndSyncOp, logActivity, evaluateMilestones]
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
      enqueueAndSyncOp({
        kind: 'markPingRead',
        key: `ping:${pingId}`,
        entityId: pingId,
        updatedAtMs: Date.now(),
      });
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
        pendingSyncCount={pendingQueue.length}
        syncingNow={syncingNow}
        onSyncNow={handleSyncNow}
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
            currentUid={currentUserId}
            isGoogleSignedIn={isSignedIn}
            isMeOnline={isOnline}
            isPartnerOnline={isPartnerOnline}
            demoPartnerEnabled={localState.demoPartnerEnabled}
            initialBondCode={initialBondCode}
            authError={authError}
            pendingSyncCount={pendingQueue.length}
            syncingNow={syncingNow}
            onSyncNow={handleSyncNow}
            onSignInGoogle={handleGoogleSignIn}
            onCreateBondCode={handleCreateBondCode}
            onJoinBondCode={handleJoinBondCode}
            onToggleDemoPartner={() =>
              setLocalState((prev) => ({
                ...prev,
                demoPartnerEnabled: !prev.demoPartnerEnabled,
              }))
            }
            onOpenPartnerCalendar={() => {
              if (bothUsersOnline) setPartnerCalendarOpen(true);
            }}
            onOpenPartnerNotifications={() => {
              if (bothUsersOnline) setPartnerNotificationsOpen(true);
            }}
            callSession={callSession}
            callRemainingSeconds={callRemainingSeconds}
            callBusy={callBusy}
            isMuted={isMuted}
            callError={callError}
            onStartCall={handleStartCall}
            onAnswerCall={handleAnswerCall}
            onDeclineCall={handleDeclineCall}
            onEndCall={handleEndCall}
            onToggleMute={handleToggleMute}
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

      {/* Hidden WebRTC Remote Audio Output */}
      <audio ref={remoteAudioRef} autoPlay playsInline className="hidden" />

      {/* Global Incoming Call Overlay when user is on another tab */}
      {callSession?.status === 'ringing' &&
        callSession.calleeUid === currentUserId &&
        activeTab !== 'partners' && (
          <div
            role="alertdialog"
            aria-label="Incoming partner timed call"
            className="fixed top-16 right-4 z-50 w-[calc(100%-2rem)] max-w-xs rounded-xl border ds-accent-soft ds-surface p-3.5 shadow-2xl space-y-2.5"
          >
            <div className="flex items-center gap-2 text-xs font-bold ds-accent-text">
              <PhoneIncoming className="w-4 h-4 animate-bounce shrink-0" />
              <span className="truncate">
                {callSession.callerName} · {Math.round(callSession.durationSeconds / 60)}m Call
              </span>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={handleDeclineCall}
                className="flex-1 py-1.5 rounded-lg border ds-border ds-elevated text-xs font-semibold ds-text hover:text-rose-400 inline-flex items-center justify-center gap-1"
              >
                <PhoneOff className="w-3.5 h-3.5" />
                Decline
              </button>
              <button
                type="button"
                onClick={() => {
                  setActiveTab('partners');
                  handleAnswerCall().catch(() => undefined);
                }}
                disabled={!bothUsersOnline || callBusy}
                className="flex-1 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold inline-flex items-center justify-center gap-1 disabled:opacity-50"
              >
                <Phone className="w-3.5 h-3.5" />
                Answer
              </button>
            </div>
          </div>
        )}
    </>
  );
}
