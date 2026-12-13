import type {
  ActivityLogItem,
  CalendarEvent,
  StudySession,
  TaskItem,
  TimedCallSession,
  UserProfile,
} from '../types/study';

export function computeCallRemainingSeconds(
  session: Pick<TimedCallSession, 'status' | 'durationSeconds' | 'endsAtMs'> | null,
  nowMs: number = Date.now()
): number {
  if (!session) return 0;
  if (session.status === 'ringing') return session.durationSeconds;
  if (session.status !== 'active' || session.endsAtMs <= 0) return 0;
  return Math.max(0, Math.ceil((session.endsAtMs - nowMs) / 1000));
}

export type PendingSyncOp =
  | {
      kind: 'upsertTask';
      key: string;
      entityId: string;
      updatedAtMs: number;
      payload: TaskItem;
      isNew?: boolean;
    }
  | {
      kind: 'deleteTask';
      key: string;
      entityId: string;
      updatedAtMs: number;
    }
  | {
      kind: 'upsertEvent';
      key: string;
      entityId: string;
      updatedAtMs: number;
      payload: CalendarEvent;
    }
  | {
      kind: 'deleteEvent';
      key: string;
      entityId: string;
      updatedAtMs: number;
    }
  | {
      kind: 'createSession';
      key: string;
      entityId: string;
      updatedAtMs: number;
      payload: StudySession;
    }
  | {
      kind: 'createActivity';
      key: string;
      entityId: string;
      updatedAtMs: number;
      payload: ActivityLogItem;
    }
  | {
      kind: 'updateProfile';
      key: string;
      entityId: string;
      updatedAtMs: number;
      payload: UserProfile;
    }
  | {
      kind: 'markPingRead';
      key: string;
      entityId: string;
      updatedAtMs: number;
    };

export interface SyncMirrorSnapshot {
  uid: string;
  tasks: TaskItem[];
  events: CalendarEvent[];
  activities: ActivityLogItem[];
  sessions: StudySession[];
  lastSyncedAtMs: number;
}

const QUEUE_LS_KEY = 'duostudy_pending_sync_queue_v1';
const MIRROR_LS_KEY = 'duostudy_cloud_mirror_v1';
const IDB_NAME = 'duostudy_sync_db';
const IDB_STORE = 'kv';
const IDB_QUEUE_KEY = 'pending_queue';
const IDB_MIRROR_KEY = 'cloud_mirror';

export const PARTNER_ONLINE_TTL_MS = 120_000;

export function enqueueOpInList(
  queue: PendingSyncOp[],
  incomingOp: PendingSyncOp
): PendingSyncOp[] {
  const existingIdx = queue.findIndex((item) => item.key === incomingOp.key);
  if (existingIdx === -1) {
    return [...queue, incomingOp].sort((a, b) => a.updatedAtMs - b.updatedAtMs);
  }

  const prev = queue[existingIdx];
  if (incomingOp.updatedAtMs < prev.updatedAtMs) {
    return queue;
  }

  let mergedOp = incomingOp;
  if (
    prev.kind === 'upsertTask' &&
    incomingOp.kind === 'upsertTask' &&
    prev.isNew
  ) {
    mergedOp = { ...incomingOp, isNew: true };
  }

  const next = queue.slice();
  next[existingIdx] = mergedOp;
  return next.sort((a, b) => a.updatedAtMs - b.updatedAtMs);
}

export function removeOpFromList(queue: PendingSyncOp[], key: string): PendingSyncOp[] {
  return queue.filter((op) => op.key !== key);
}

export function mergeTasksWithPendingQueue(
  cloudTasks: TaskItem[],
  localMirrorTasks: TaskItem[],
  pendingQueue: PendingSyncOp[]
): TaskItem[] {
  const byId = new Map<string, TaskItem>();

  for (const t of localMirrorTasks) {
    byId.set(t.id, t);
  }

  for (const cloudTask of cloudTasks) {
    const existing = byId.get(cloudTask.id);
    if (!existing) {
      byId.set(cloudTask.id, cloudTask);
    } else {
      const cloudTs = cloudTask.updatedAtMs ?? 0;
      const localTs = existing.updatedAtMs ?? 0;
      if (cloudTs >= localTs) {
        byId.set(cloudTask.id, cloudTask);
      }
    }
  }

  for (const op of pendingQueue) {
    if (op.kind === 'deleteTask') {
      byId.delete(op.entityId);
    } else if (op.kind === 'upsertTask') {
      const curr = byId.get(op.entityId);
      const currTs = curr?.updatedAtMs ?? 0;
      if (!curr || op.updatedAtMs >= currTs) {
        byId.set(op.entityId, {
          ...op.payload,
          updatedAtMs: op.updatedAtMs,
        });
      }
    }
  }

  return Array.from(byId.values()).sort(
    (a, b) => (b.createdAtMs ?? 0) - (a.createdAtMs ?? 0)
  );
}

export function mergeEventsWithPendingQueue(
  cloudEvents: CalendarEvent[],
  localMirrorEvents: CalendarEvent[],
  pendingQueue: PendingSyncOp[]
): CalendarEvent[] {
  const byId = new Map<string, CalendarEvent>();

  for (const e of localMirrorEvents) {
    byId.set(e.id, e);
  }

  for (const cloudEv of cloudEvents) {
    const existing = byId.get(cloudEv.id);
    if (!existing || (cloudEv.updatedAtMs ?? 0) >= (existing.updatedAtMs ?? 0)) {
      byId.set(cloudEv.id, cloudEv);
    }
  }

  for (const op of pendingQueue) {
    if (op.kind === 'deleteEvent') {
      byId.delete(op.entityId);
    } else if (op.kind === 'upsertEvent') {
      const curr = byId.get(op.entityId);
      if (!curr || op.updatedAtMs >= (curr.updatedAtMs ?? 0)) {
        byId.set(op.entityId, {
          ...op.payload,
          updatedAtMs: op.updatedAtMs,
        });
      }
    }
  }

  return Array.from(byId.values());
}

export function isPartnerCurrentlyOnline(
  partnerProfile: UserProfile | null,
  nowMs: number = Date.now()
): boolean {
  if (!partnerProfile) return false;
  if (partnerProfile.isOnline !== true) return false;
  if (typeof partnerProfile.lastSeenMs !== 'number' || partnerProfile.lastSeenMs <= 0) {
    return false;
  }
  return nowMs - partnerProfile.lastSeenMs < PARTNER_ONLINE_TTL_MS;
}

export function formatGoogleAuthError(
  error: unknown,
  hostname: string = typeof window !== 'undefined' ? window.location.hostname : 'localhost'
): string {
  const raw = error instanceof Error ? error.message : String(error ?? '');
  if (raw.includes('auth/unauthorized-domain')) {
    return `Unauthorised domain "${hostname}" for Google Sign-In. Add "${hostname}" in Firebase Console -> Authentication -> Settings -> Authorized domains (project green-climate-b4cnq), or continue working offline locally.`;
  }
  if (raw.includes('auth/popup-blocked')) {
    return 'Browser blocked the Google sign-in popup. Please allow popups for this site and try again.';
  }
  if (raw.includes('auth/popup-closed-by-user')) {
    return 'Google sign-in popup was closed before completing login.';
  }
  if (raw.includes('auth/network-request-failed')) {
    return 'Cannot reach Google Sign-In while offline. Keep working offline and sign in once internet returns.';
  }
  return raw || 'Google sign-in failed.';
}

function openSyncDb(): Promise<IDBDatabase | null> {
  if (typeof window === 'undefined' || !('indexedDB' in window)) {
    return Promise.resolve(null);
  }
  return new Promise((resolve) => {
    try {
      const req = window.indexedDB.open(IDB_NAME, 1);
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains(IDB_STORE)) {
          db.createObjectStore(IDB_STORE);
        }
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}

async function idbGet<T>(key: string): Promise<T | null> {
  const db = await openSyncDb();
  if (!db) return null;
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(IDB_STORE, 'readonly');
      const store = tx.objectStore(IDB_STORE);
      const req = store.get(key);
      req.onsuccess = () => resolve((req.result as T) ?? null);
      req.onerror = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}

async function idbSet<T>(key: string, value: T): Promise<void> {
  const db = await openSyncDb();
  if (!db) return;
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(IDB_STORE, 'readwrite');
      const store = tx.objectStore(IDB_STORE);
      store.put(value, key);
      tx.oncomplete = () => resolve();
      tx.onerror = () => resolve();
    } catch {
      resolve();
    }
  });
}

export async function loadPendingSyncQueue(): Promise<PendingSyncOp[]> {
  if (typeof window === 'undefined') return [];
  const fromIdb = await idbGet<PendingSyncOp[]>(IDB_QUEUE_KEY);
  if (Array.isArray(fromIdb)) return fromIdb;
  try {
    const raw = window.localStorage.getItem(QUEUE_LS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as PendingSyncOp[]) : [];
  } catch {
    return [];
  }
}

export async function savePendingSyncQueue(queue: PendingSyncOp[]): Promise<void> {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(QUEUE_LS_KEY, JSON.stringify(queue));
  } catch {
    // ignore storage quota errors
  }
  await idbSet(IDB_QUEUE_KEY, queue);
}

export async function loadSyncMirrorSnapshot(uid: string): Promise<SyncMirrorSnapshot | null> {
  if (typeof window === 'undefined' || !uid) return null;
  const fromIdb = await idbGet<SyncMirrorSnapshot>(`${IDB_MIRROR_KEY}_${uid}`);
  if (fromIdb && fromIdb.uid === uid) return fromIdb;
  try {
    const raw = window.localStorage.getItem(`${MIRROR_LS_KEY}_${uid}`);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as SyncMirrorSnapshot;
    return parsed && parsed.uid === uid ? parsed : null;
  } catch {
    return null;
  }
}

export async function saveSyncMirrorSnapshot(snapshot: SyncMirrorSnapshot): Promise<void> {
  if (typeof window === 'undefined' || !snapshot.uid) return;
  try {
    window.localStorage.setItem(`${MIRROR_LS_KEY}_${snapshot.uid}`, JSON.stringify(snapshot));
  } catch {
    // ignore quota errors
  }
  await idbSet(`${IDB_MIRROR_KEY}_${snapshot.uid}`, snapshot);
}
