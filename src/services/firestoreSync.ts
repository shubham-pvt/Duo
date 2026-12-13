import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocFromServer,
  getDocsFromServer,
  limit,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  type Unsubscribe,
} from 'firebase/firestore';
import type { User } from 'firebase/auth';
import { db, handleFirestoreError, OperationType } from '../firebase';
import type {
  ActivityLogItem,
  CalendarEvent,
  CoupleSpace,
  MotivationPing,
  SharedPomodoroState,
  StudySession,
  TaskItem,
  UserProfile,
} from '../types/study';
import { generateBondCode } from '../utils/studyLogic';

function clampStr(val: string | undefined, max: number, fallback = ''): string {
  const s = (val ?? fallback).trim();
  return s.length > max ? s.slice(0, max) : s;
}

function clampDataImage(val: string | undefined, max: number): string {
  if (!val) return '';
  if (val.length > max) return '';
  return /^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/.test(val) ? val : '';
}

function clampInt(val: number | undefined, min: number, max: number, fallback = min): number {
  const n = Math.round(Number.isFinite(val) ? Number(val) : fallback);
  return Math.max(min, Math.min(max, n));
}

function sanitizeId(id: string): string {
  const cleaned = id.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 128);
  return cleaned || 'id_1';
}

function buildMemberIds(ownerId: string, visibility: 'shared' | 'private', partnerUid?: string): string[] {
  const safeOwner = sanitizeId(ownerId);
  if (visibility === 'shared' && partnerUid && partnerUid !== safeOwner) {
    return [safeOwner, sanitizeId(partnerUid)];
  }
  return [safeOwner];
}

export async function ensureUserProfileInFirestore(user: User): Promise<UserProfile> {
  const uid = sanitizeId(user.uid);
  const userPath = `users/${uid}`;
  const privatePath = `users/${uid}/private/info`;

  let existingProfile: UserProfile | null = null;
  try {
    const snap = await getDoc(doc(db, 'users', uid));
    if (snap.exists()) {
      const d = snap.data();
      existingProfile = {
        uid,
        displayName: String(d.displayName || user.displayName || 'Student'),
        photoUrl: typeof d.photoUrl === 'string' ? d.photoUrl : undefined,
        bio: typeof d.bio === 'string' ? d.bio : '',
        avatarDataUrl: typeof d.avatarDataUrl === 'string' ? d.avatarDataUrl : '',
        bannerDataUrl: typeof d.bannerDataUrl === 'string' ? d.bannerDataUrl : '',
        bannerPreset: typeof d.bannerPreset === 'string' ? d.bannerPreset : 'nebula',
        isOnline: typeof d.isOnline === 'boolean' ? d.isOnline : false,
        lastSeenMs: Number(d.lastSeenMs || 0),
        coupleCode: String(d.coupleCode || ''),
        dailyGoalTasks: Number(d.dailyGoalTasks || 5),
        currentStreak: Number(d.currentStreak || 0),
        longestStreak: Number(d.longestStreak || 0),
        lastCompletedDate: typeof d.lastCompletedDate === 'string' ? d.lastCompletedDate : undefined,
        completionDates: Array.isArray(d.completionDates) ? d.completionDates : [],
        totalFocusMinutes: Number(d.totalFocusMinutes || 0),
        totalTasksCompleted: Number(d.totalTasksCompleted || 0),
      };
    }
  } catch (err) {
    handleFirestoreError(err, OperationType.GET, userPath);
  }

  try {
    const privSnap = await getDoc(doc(db, 'users', uid, 'private', 'info'));
    if (!privSnap.exists()) {
      await setDoc(doc(db, 'users', uid, 'private', 'info'), {
        uid,
        email: clampStr(user.email ?? 'student@gmail.com', 200, 'student@gmail.com'),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } else {
      await updateDoc(doc(db, 'users', uid, 'private', 'info'), {
        email: clampStr(user.email ?? 'student@gmail.com', 200, 'student@gmail.com'),
        updatedAt: serverTimestamp(),
      });
    }
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, privatePath);
  }

  if (existingProfile) {
    return existingProfile;
  }

  const newProfile: UserProfile = {
    uid,
    displayName: clampStr(user.displayName ?? user.email?.split('@')[0] ?? 'Student', 80, 'Student'),
    photoUrl: clampStr(user.photoURL ?? '', 500),
    bio: '',
    avatarDataUrl: '',
    bannerDataUrl: '',
    bannerPreset: 'nebula',
    isOnline: typeof navigator !== 'undefined' ? navigator.onLine : true,
    lastSeenMs: Date.now(),
    coupleCode: '',
    dailyGoalTasks: 5,
    currentStreak: 0,
    longestStreak: 0,
    lastCompletedDate: '',
    completionDates: [],
    totalFocusMinutes: 0,
    totalTasksCompleted: 0,
  };

  try {
    await setDoc(doc(db, 'users', uid), {
      uid: newProfile.uid,
      displayName: newProfile.displayName,
      photoUrl: newProfile.photoUrl ?? '',
      bio: '',
      avatarDataUrl: '',
      bannerDataUrl: '',
      bannerPreset: 'nebula',
      isOnline: Boolean(newProfile.isOnline),
      lastSeenMs: Date.now(),
      coupleCode: '',
      dailyGoalTasks: newProfile.dailyGoalTasks,
      currentStreak: 0,
      longestStreak: 0,
      lastCompletedDate: '',
      completionDates: [],
      totalFocusMinutes: 0,
      totalTasksCompleted: 0,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, userPath);
  }

  return newProfile;
}

export async function updateUserProfileStats(profile: UserProfile): Promise<void> {
  const uid = sanitizeId(profile.uid);
  try {
    await updateDoc(doc(db, 'users', uid), {
      displayName: clampStr(profile.displayName, 80, 'Student'),
      photoUrl: clampStr(profile.photoUrl, 500),
      bio: clampStr(profile.bio, 240),
      avatarDataUrl: clampDataImage(profile.avatarDataUrl, 70000),
      bannerDataUrl: clampDataImage(profile.bannerDataUrl, 150000),
      bannerPreset: clampStr(profile.bannerPreset, 32, 'nebula'),
      coupleCode: clampStr(profile.coupleCode, 32),
      dailyGoalTasks: clampInt(profile.dailyGoalTasks, 1, 50, 5),
      currentStreak: clampInt(profile.currentStreak, 0, 5000, 0),
      longestStreak: clampInt(profile.longestStreak, 0, 5000, 0),
      lastCompletedDate: clampStr(profile.lastCompletedDate, 16),
      completionDates: profile.completionDates.slice(-365).map((d) => clampStr(d, 16)),
      totalFocusMinutes: clampInt(profile.totalFocusMinutes, 0, 1000000, 0),
      totalTasksCompleted: clampInt(profile.totalTasksCompleted, 0, 1000000, 0),
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `users/${uid}`);
  }
}

export async function updateUserPresenceInFirestore(
  uid: string,
  isOnline: boolean
): Promise<void> {
  const safeUid = sanitizeId(uid);
  try {
    await updateDoc(doc(db, 'users', safeUid), {
      isOnline: Boolean(isOnline),
      lastSeenMs: Date.now(),
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `users/${safeUid}`);
  }
}

export async function createCoupleBond(profile: UserProfile): Promise<CoupleSpace> {
  const code = generateBondCode();
  const couplePath = `couples/${code}`;
  const defaultPomo: SharedPomodoroState = {
    mode: 'focus',
    durationSeconds: 1500,
    remainingSeconds: 1500,
    isRunning: false,
    startedByUid: profile.uid,
    startedAtMs: 0,
  };

  const space: CoupleSpace = {
    code,
    partnerAId: sanitizeId(profile.uid),
    partnerAName: clampStr(profile.displayName, 80, 'Partner A'),
    partnerBId: '',
    partnerBName: '',
    coupleStreak: 0,
    longestCoupleStreak: 0,
    combinedWeeklyGoalTasks: 30,
    combinedWeeklyGoalMinutes: 600,
    sharedPomodoro: defaultPomo,
    unlockedMilestones: ['first_sync'],
  };

  try {
    await setDoc(doc(db, 'couples', code), {
      ...space,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    await updateDoc(doc(db, 'users', sanitizeId(profile.uid)), {
      coupleCode: code,
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, couplePath);
  }

  return space;
}

export async function joinCoupleBond(profile: UserProfile, rawCode: string): Promise<CoupleSpace> {
  const code = rawCode.trim().toUpperCase();
  if (!/^COUPLE-[A-Z0-9]{4,8}$/.test(code)) {
    throw new Error('Invalid Bond Code format. Expected format like COUPLE-9821.');
  }
  const couplePath = `couples/${code}`;

  let snapData: Record<string, unknown> | null = null;
  try {
    const snap = await getDoc(doc(db, 'couples', code));
    if (!snap.exists()) {
      throw new Error('No couple workspace found for that Bond Code.');
    }
    snapData = snap.data();
  } catch (err) {
    if (err instanceof Error && err.message.includes('No couple workspace')) throw err;
    handleFirestoreError(err, OperationType.GET, couplePath);
  }

  if (!snapData) throw new Error('Bond Code lookup failed.');

  const partnerAId = String(snapData.partnerAId || '');
  const partnerBId = String(snapData.partnerBId || '');
  if (partnerAId === profile.uid) {
    throw new Error('You already created this Bond Code. Share it with your partner to join.');
  }
  if (partnerBId && partnerBId !== profile.uid) {
    throw new Error('This Bond Code is already paired with two partners.');
  }

  try {
    if (!partnerBId) {
      await updateDoc(doc(db, 'couples', code), {
        partnerBId: sanitizeId(profile.uid),
        partnerBName: clampStr(profile.displayName, 80, 'Partner B'),
        updatedAt: serverTimestamp(),
      });
    }
    await updateDoc(doc(db, 'users', sanitizeId(profile.uid)), {
      coupleCode: code,
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, couplePath);
  }

  return {
    code,
    partnerAId,
    partnerAName: String(snapData.partnerAName || 'Partner A'),
    partnerBId: sanitizeId(profile.uid),
    partnerBName: clampStr(profile.displayName, 80, 'Partner B'),
    coupleStreak: Number(snapData.coupleStreak || 0),
    longestCoupleStreak: Number(snapData.longestCoupleStreak || 0),
    combinedWeeklyGoalTasks: Number(snapData.combinedWeeklyGoalTasks || 30),
    combinedWeeklyGoalMinutes: Number(snapData.combinedWeeklyGoalMinutes || 600),
    sharedPomodoro: snapData.sharedPomodoro as SharedPomodoroState,
    unlockedMilestones: Array.isArray(snapData.unlockedMilestones) ? (snapData.unlockedMilestones as string[]) : [],
  };
}

export async function upsertTaskInFirestore(
  task: TaskItem,
  coupleCode: string,
  partnerUid?: string,
  isNew = false
): Promise<void> {
  const id = sanitizeId(task.id);
  const path = `tasks/${id}`;
  const memberIds = buildMemberIds(task.ownerId, task.visibility, partnerUid);
  const payload = {
    id,
    ownerId: sanitizeId(task.ownerId),
    assignedByUid: sanitizeId(task.assignedByUid),
    assignedByName: clampStr(task.assignedByName, 80, 'Student'),
    coupleCode: task.visibility === 'shared' ? clampStr(coupleCode, 32) : '',
    memberIds,
    title: clampStr(task.title, 240, 'Untitled Task'),
    column: task.column,
    dateStr: clampStr(task.dateStr, 16),
    subject: clampStr(task.subject, 40, 'General'),
    priority: task.priority,
    alarmTime: clampStr(task.alarmTime, 10),
    timerMinutes: clampInt(task.timerMinutes, 0, 600, 0),
    repeatRule: task.repeatRule,
    visibility: task.visibility,
    completed: Boolean(task.completed),
    subtasks: task.subtasks.slice(0, 20).map((s) => ({
      id: clampStr(s.id, 64, 'sub'),
      title: clampStr(s.title, 160, 'Step'),
      done: Boolean(s.done),
    })),
    completedAtMs: clampInt(task.completedAtMs, 0, Number.MAX_SAFE_INTEGER, 0),
    updatedAtMs: clampInt(task.updatedAtMs ?? Date.now(), 0, Number.MAX_SAFE_INTEGER, Date.now()),
    updatedAt: serverTimestamp(),
  };

  try {
    if (isNew) {
      await setDoc(doc(db, 'tasks', id), {
        ...payload,
        createdAt: serverTimestamp(),
      });
    } else {
      const existingSnap = await getDoc(doc(db, 'tasks', id));
      if (!existingSnap.exists()) {
        await setDoc(doc(db, 'tasks', id), {
          ...payload,
          createdAt: serverTimestamp(),
        });
      } else {
        await updateDoc(doc(db, 'tasks', id), payload);
      }
    }
  } catch (err) {
    handleFirestoreError(err, isNew ? OperationType.CREATE : OperationType.UPDATE, path);
  }
}

export async function deleteTaskInFirestore(taskId: string): Promise<void> {
  const id = sanitizeId(taskId);
  try {
    await deleteDoc(doc(db, 'tasks', id));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, `tasks/${id}`);
  }
}

export async function upsertCalendarEventInFirestore(
  evt: CalendarEvent,
  coupleCode: string,
  partnerUid?: string
): Promise<void> {
  const id = sanitizeId(evt.id);
  const path = `calendarEvents/${id}`;
  const memberIds = buildMemberIds(evt.ownerId, evt.visibility, partnerUid);
  const payload = {
    id,
    ownerId: sanitizeId(evt.ownerId),
    coupleCode: evt.visibility === 'shared' ? clampStr(coupleCode, 32) : '',
    memberIds,
    title: clampStr(evt.title, 200, 'Exam'),
    dateStr: clampStr(evt.dateStr, 10),
    alarmTime: clampStr(evt.alarmTime, 10),
    eventType: evt.eventType,
    visibility: evt.visibility,
    updatedAtMs: clampInt(evt.updatedAtMs ?? Date.now(), 0, Number.MAX_SAFE_INTEGER, Date.now()),
    updatedAt: serverTimestamp(),
  };

  try {
    const snap = await getDoc(doc(db, 'calendarEvents', id));
    if (!snap.exists()) {
      await setDoc(doc(db, 'calendarEvents', id), {
        ...payload,
        createdAt: serverTimestamp(),
      });
    } else {
      await updateDoc(doc(db, 'calendarEvents', id), payload);
    }
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, path);
  }
}

export async function deleteCalendarEventInFirestore(eventId: string): Promise<void> {
  const id = sanitizeId(eventId);
  try {
    await deleteDoc(doc(db, 'calendarEvents', id));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, `calendarEvents/${id}`);
  }
}

export async function createActivityInFirestore(
  act: ActivityLogItem,
  coupleCode: string,
  partnerUid?: string
): Promise<void> {
  const id = sanitizeId(act.id);
  const path = `activities/${id}`;
  const memberIds = buildMemberIds(act.actorId, coupleCode && partnerUid ? 'shared' : 'private', partnerUid);
  try {
    await setDoc(doc(db, 'activities', id), {
      id,
      actorId: sanitizeId(act.actorId),
      actorName: clampStr(act.actorName, 80, 'Student'),
      coupleCode: partnerUid ? clampStr(coupleCode, 32) : '',
      memberIds,
      message: clampStr(act.message, 300, 'Activity logged'),
      eventType: act.eventType,
      createdAtMs: clampInt(act.createdAtMs, 0, Number.MAX_SAFE_INTEGER, Date.now()),
      createdAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, path);
  }
}

export async function createStudySessionInFirestore(
  sess: StudySession,
  coupleCode: string,
  partnerUid?: string
): Promise<void> {
  const id = sanitizeId(sess.id);
  const path = `studySessions/${id}`;
  const memberIds = buildMemberIds(sess.ownerId, coupleCode && partnerUid ? 'shared' : 'private', partnerUid);
  try {
    await setDoc(doc(db, 'studySessions', id), {
      id,
      ownerId: sanitizeId(sess.ownerId),
      coupleCode: partnerUid ? clampStr(coupleCode, 32) : '',
      memberIds,
      mode: sess.mode,
      subject: clampStr(sess.subject, 40, 'General'),
      durationMinutes: clampInt(sess.durationMinutes, 1, 1440, 25),
      dateStr: clampStr(sess.dateStr, 10),
      createdAtMs: clampInt(sess.createdAtMs, 0, Number.MAX_SAFE_INTEGER, Date.now()),
      createdAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, path);
  }
}

export async function markPingReadInFirestore(pingId: string): Promise<void> {
  const id = sanitizeId(pingId);
  try {
    await updateDoc(doc(db, 'pings', id), { read: true });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `pings/${id}`);
  }
}

export async function updateDuoPomodoroInFirestore(
  coupleCode: string,
  sharedPomodoro: SharedPomodoroState
): Promise<void> {
  try {
    await updateDoc(doc(db, 'couples', coupleCode), {
      sharedPomodoro: {
        mode: sharedPomodoro.mode,
        durationSeconds: clampInt(sharedPomodoro.durationSeconds, 60, 7200, 1500),
        remainingSeconds: clampInt(sharedPomodoro.remainingSeconds, 0, 7200, 1500),
        isRunning: Boolean(sharedPomodoro.isRunning),
        startedByUid: clampStr(sharedPomodoro.startedByUid, 128),
        startedAtMs: clampInt(sharedPomodoro.startedAtMs, 0, Number.MAX_SAFE_INTEGER, 0),
      },
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `couples/${coupleCode}`);
  }
}

export async function updateCoupleStatsInFirestore(
  coupleCode: string,
  updates: Pick<
    CoupleSpace,
    | 'coupleStreak'
    | 'longestCoupleStreak'
    | 'combinedWeeklyGoalTasks'
    | 'combinedWeeklyGoalMinutes'
    | 'unlockedMilestones'
  >
): Promise<void> {
  try {
    await updateDoc(doc(db, 'couples', coupleCode), {
      coupleStreak: clampInt(updates.coupleStreak, 0, 5000, 0),
      longestCoupleStreak: clampInt(updates.longestCoupleStreak, 0, 5000, 0),
      combinedWeeklyGoalTasks: clampInt(updates.combinedWeeklyGoalTasks, 1, 500, 30),
      combinedWeeklyGoalMinutes: clampInt(updates.combinedWeeklyGoalMinutes, 10, 10000, 600),
      unlockedMilestones: updates.unlockedMilestones.slice(0, 20),
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `couples/${coupleCode}`);
  }
}

export function subscribeCoupleWorkspace(
  uid: string,
  coupleCode: string,
  callbacks: {
    onTasks: (tasks: TaskItem[]) => void;
    onEvents: (events: CalendarEvent[]) => void;
    onActivities: (activities: ActivityLogItem[]) => void;
    onSessions: (sessions: StudySession[]) => void;
    onPings: (pings: MotivationPing[]) => void;
    onCouple: (couple: CoupleSpace | null) => void;
  },
  dataSaver = false
): Unsubscribe {
  const unsubs: Unsubscribe[] = [];
  const docCap = dataSaver ? 25 : 40;

  const tasksQ = query(
    collection(db, 'tasks'),
    where('memberIds', 'array-contains', uid),
    limit(60)
  );
  unsubs.push(
    onSnapshot(
      tasksQ,
      (snap) => {
        const items = snap.docs.map((d) => {
          const data = d.data();
          return {
            id: String(data.id),
            ownerId: String(data.ownerId),
            assignedByUid: String(data.assignedByUid),
            assignedByName: String(data.assignedByName || ''),
            coupleCode: String(data.coupleCode || ''),
            memberIds: Array.isArray(data.memberIds) ? data.memberIds : [uid],
            title: String(data.title || ''),
            column: data.column as TaskItem['column'],
            dateStr: String(data.dateStr || ''),
            subject: String(data.subject || 'General'),
            priority: data.priority as TaskItem['priority'],
            alarmTime: String(data.alarmTime || ''),
            timerMinutes: Number(data.timerMinutes || 0),
            repeatRule: data.repeatRule as TaskItem['repeatRule'],
            visibility: data.visibility as TaskItem['visibility'],
            completed: Boolean(data.completed),
            subtasks: Array.isArray(data.subtasks) ? data.subtasks : [],
            completedAtMs: Number(data.completedAtMs || 0),
            updatedAtMs: Number(data.updatedAtMs || data.completedAtMs || 0),
          } satisfies TaskItem;
        });
        callbacks.onTasks(items);
      },
      (err) => handleFirestoreError(err, OperationType.LIST, 'tasks')
    )
  );

  const eventsQ = query(
    collection(db, 'calendarEvents'),
    where('memberIds', 'array-contains', uid),
    limit(docCap)
  );
  unsubs.push(
    onSnapshot(
      eventsQ,
      (snap) => {
        const items = snap.docs.map((d) => {
          const data = d.data();
          return {
            id: String(data.id),
            ownerId: String(data.ownerId),
            coupleCode: String(data.coupleCode || ''),
            memberIds: Array.isArray(data.memberIds) ? data.memberIds : [uid],
            title: String(data.title || ''),
            dateStr: String(data.dateStr || ''),
            alarmTime: String(data.alarmTime || ''),
            eventType: data.eventType as CalendarEvent['eventType'],
            visibility: data.visibility as CalendarEvent['visibility'],
            updatedAtMs: Number(data.updatedAtMs || 0),
          } satisfies CalendarEvent;
        });
        callbacks.onEvents(items);
      },
      (err) => handleFirestoreError(err, OperationType.LIST, 'calendarEvents')
    )
  );

  const actQ = query(
    collection(db, 'activities'),
    where('memberIds', 'array-contains', uid),
    limit(docCap)
  );
  unsubs.push(
    onSnapshot(
      actQ,
      (snap) => {
        const items = snap.docs
          .map((d) => {
            const data = d.data();
            return {
              id: String(data.id),
              actorId: String(data.actorId),
              actorName: String(data.actorName || 'Student'),
              coupleCode: String(data.coupleCode || ''),
              memberIds: Array.isArray(data.memberIds) ? data.memberIds : [uid],
              message: String(data.message || ''),
              eventType: data.eventType as ActivityLogItem['eventType'],
              createdAtMs: Number(data.createdAtMs || 0),
            } satisfies ActivityLogItem;
          })
          .sort((a, b) => b.createdAtMs - a.createdAtMs);
        callbacks.onActivities(items);
      },
      (err) => handleFirestoreError(err, OperationType.LIST, 'activities')
    )
  );

  const sessQ = query(
    collection(db, 'studySessions'),
    where('memberIds', 'array-contains', uid),
    limit(docCap)
  );
  unsubs.push(
    onSnapshot(
      sessQ,
      (snap) => {
        const items = snap.docs.map((d) => {
          const data = d.data();
          return {
            id: String(data.id),
            ownerId: String(data.ownerId),
            coupleCode: String(data.coupleCode || ''),
            memberIds: Array.isArray(data.memberIds) ? data.memberIds : [uid],
            mode: data.mode as StudySession['mode'],
            subject: String(data.subject || 'General'),
            durationMinutes: Number(data.durationMinutes || 0),
            dateStr: String(data.dateStr || ''),
            createdAtMs: Number(data.createdAtMs || 0),
          } satisfies StudySession;
        });
        callbacks.onSessions(items);
      },
      (err) => handleFirestoreError(err, OperationType.LIST, 'studySessions')
    )
  );

  const pingQ = query(
    collection(db, 'pings'),
    where('memberIds', 'array-contains', uid),
    limit(15)
  );
  unsubs.push(
    onSnapshot(
      pingQ,
      (snap) => {
        const items = snap.docs
          .map((d) => {
            const data = d.data();
            return {
              id: String(data.id),
              fromUid: String(data.fromUid),
              fromName: String(data.fromName || 'Partner'),
              toUid: String(data.toUid),
              coupleCode: String(data.coupleCode || ''),
              memberIds: Array.isArray(data.memberIds) ? data.memberIds : [uid],
              message: String(data.message || ''),
              read: Boolean(data.read),
              createdAtMs: Number(data.createdAtMs || 0),
            } satisfies MotivationPing;
          })
          .sort((a, b) => b.createdAtMs - a.createdAtMs);
        callbacks.onPings(items);
      },
      (err) => handleFirestoreError(err, OperationType.LIST, 'pings')
    )
  );

  if (coupleCode) {
    unsubs.push(
      onSnapshot(
        doc(db, 'couples', coupleCode),
        (snap) => {
          if (!snap.exists()) {
            callbacks.onCouple(null);
            return;
          }
          const d = snap.data();
          callbacks.onCouple({
            code: String(d.code),
            partnerAId: String(d.partnerAId),
            partnerAName: String(d.partnerAName || 'Partner A'),
            partnerBId: String(d.partnerBId || ''),
            partnerBName: String(d.partnerBName || ''),
            coupleStreak: Number(d.coupleStreak || 0),
            longestCoupleStreak: Number(d.longestCoupleStreak || 0),
            combinedWeeklyGoalTasks: Number(d.combinedWeeklyGoalTasks || 30),
            combinedWeeklyGoalMinutes: Number(d.combinedWeeklyGoalMinutes || 600),
            sharedPomodoro: d.sharedPomodoro as SharedPomodoroState,
            unlockedMilestones: Array.isArray(d.unlockedMilestones) ? d.unlockedMilestones : [],
          });
        },
        (err) => handleFirestoreError(err, OperationType.GET, `couples/${coupleCode}`)
      )
    );
  } else {
    callbacks.onCouple(null);
  }

  return () => {
    unsubs.forEach((u) => u());
  };
}

function mapDocToUserProfile(d: Record<string, unknown>, fallbackCoupleCode: string): UserProfile {
  return {
    uid: String(d.uid),
    displayName: String(d.displayName || 'Partner'),
    photoUrl: typeof d.photoUrl === 'string' ? d.photoUrl : undefined,
    bio: typeof d.bio === 'string' ? d.bio : '',
    avatarDataUrl: typeof d.avatarDataUrl === 'string' ? d.avatarDataUrl : '',
    bannerDataUrl: typeof d.bannerDataUrl === 'string' ? d.bannerDataUrl : '',
    bannerPreset: typeof d.bannerPreset === 'string' ? d.bannerPreset : 'nebula',
    isOnline: typeof d.isOnline === 'boolean' ? d.isOnline : false,
    lastSeenMs: Number(d.lastSeenMs || 0),
    coupleCode: String(d.coupleCode || fallbackCoupleCode),
    dailyGoalTasks: Number(d.dailyGoalTasks || 5),
    currentStreak: Number(d.currentStreak || 0),
    longestStreak: Number(d.longestStreak || 0),
    lastCompletedDate: typeof d.lastCompletedDate === 'string' ? d.lastCompletedDate : undefined,
    completionDates: Array.isArray(d.completionDates) ? (d.completionDates as string[]) : [],
    totalFocusMinutes: Number(d.totalFocusMinutes || 0),
    totalTasksCompleted: Number(d.totalTasksCompleted || 0),
  };
}

export function subscribePartnerProfile(
  partnerUid: string,
  coupleCode: string,
  onProfile: (profile: UserProfile | null) => void
): Unsubscribe {
  const safeUid = sanitizeId(partnerUid);
  return onSnapshot(
    doc(db, 'users', safeUid),
    (snap) => {
      if (!snap.exists()) {
        onProfile(null);
        return;
      }
      onProfile(mapDocToUserProfile(snap.data(), coupleCode));
    },
    (err) => handleFirestoreError(err, OperationType.GET, `users/${safeUid}`)
  );
}

export async function pullLatestFromServer(
  uid: string,
  coupleCode: string,
  partnerUid?: string
): Promise<{
  tasks: TaskItem[];
  events: CalendarEvent[];
  partnerProfile: UserProfile | null;
}> {
  const safeUid = sanitizeId(uid);
  const tasksSnap = await getDocsFromServer(
    query(collection(db, 'tasks'), where('memberIds', 'array-contains', safeUid), limit(60))
  );
  const tasks: TaskItem[] = tasksSnap.docs.map((d) => {
    const data = d.data();
    return {
      id: String(data.id),
      ownerId: String(data.ownerId),
      assignedByUid: String(data.assignedByUid),
      assignedByName: String(data.assignedByName || ''),
      coupleCode: String(data.coupleCode || ''),
      memberIds: Array.isArray(data.memberIds) ? data.memberIds : [safeUid],
      title: String(data.title || ''),
      column: data.column as TaskItem['column'],
      dateStr: String(data.dateStr || ''),
      subject: String(data.subject || 'General'),
      priority: data.priority as TaskItem['priority'],
      alarmTime: String(data.alarmTime || ''),
      timerMinutes: Number(data.timerMinutes || 0),
      repeatRule: data.repeatRule as TaskItem['repeatRule'],
      visibility: data.visibility as TaskItem['visibility'],
      completed: Boolean(data.completed),
      subtasks: Array.isArray(data.subtasks) ? data.subtasks : [],
      completedAtMs: Number(data.completedAtMs || 0),
      updatedAtMs: Number(data.updatedAtMs || data.completedAtMs || 0),
    } satisfies TaskItem;
  });

  const eventsSnap = await getDocsFromServer(
    query(collection(db, 'calendarEvents'), where('memberIds', 'array-contains', safeUid), limit(40))
  );
  const events: CalendarEvent[] = eventsSnap.docs.map((d) => {
    const data = d.data();
    return {
      id: String(data.id),
      ownerId: String(data.ownerId),
      coupleCode: String(data.coupleCode || ''),
      memberIds: Array.isArray(data.memberIds) ? data.memberIds : [safeUid],
      title: String(data.title || ''),
      dateStr: String(data.dateStr || ''),
      alarmTime: String(data.alarmTime || ''),
      eventType: data.eventType as CalendarEvent['eventType'],
      visibility: data.visibility as CalendarEvent['visibility'],
      updatedAtMs: Number(data.updatedAtMs || 0),
    } satisfies CalendarEvent;
  });

  let partnerProfile: UserProfile | null = null;
  if (partnerUid) {
    const partnerSnap = await getDocFromServer(doc(db, 'users', sanitizeId(partnerUid)));
    if (partnerSnap.exists()) {
      partnerProfile = mapDocToUserProfile(partnerSnap.data(), coupleCode);
    }
  }

  return { tasks, events, partnerProfile };
}

