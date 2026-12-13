import {
  collection,
  doc,
  getDoc,
  limit,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  type Unsubscribe,
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../firebase';
import type { CallIceCandidateDoc, CallSessionStatus, TimedCallSession } from '../types/study';

export const RTC_ICE_SERVERS: RTCConfiguration = {
  iceServers: [
    { urls: 'stun:stun.l.google.com:19302' },
    { urls: 'stun:stun1.l.google.com:19302' },
  ],
};

export { computeCallRemainingSeconds } from './offlineSyncQueue';

function sanitizeId(id: string): string {
  const cleaned = id.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 128);
  return cleaned || 'id_1';
}

export function subscribeCoupleCallSession(
  coupleCode: string,
  onSession: (session: TimedCallSession | null) => void
): Unsubscribe {
  if (!coupleCode || coupleCode === 'COUPLE-DEMO') {
    onSession(null);
    return () => undefined;
  }
  return onSnapshot(
    doc(db, 'calls', coupleCode),
    (snap) => {
      if (!snap.exists()) {
        onSession(null);
        return;
      }
      const d = snap.data();
      onSession({
        coupleCode: String(d.coupleCode || coupleCode),
        callId: String(d.callId || ''),
        callerUid: String(d.callerUid || ''),
        callerName: String(d.callerName || 'Partner'),
        calleeUid: String(d.calleeUid || ''),
        status: (d.status as CallSessionStatus) || 'ended',
        durationSeconds: Number(d.durationSeconds || 900),
        startedAtMs: Number(d.startedAtMs || 0),
        endsAtMs: Number(d.endsAtMs || 0),
        offerSdp: String(d.offerSdp || ''),
        answerSdp: String(d.answerSdp || ''),
        endedByUid: String(d.endedByUid || ''),
        updatedAtMs: Number(d.updatedAtMs || 0),
      });
    },
    (err) => handleFirestoreError(err, OperationType.GET, `calls/${coupleCode}`)
  );
}

export function subscribeCallCandidates(
  coupleCode: string,
  myUid: string,
  callId: string,
  onCandidate: (docItem: CallIceCandidateDoc) => void
): Unsubscribe {
  if (!coupleCode || !myUid || !callId || coupleCode === 'COUPLE-DEMO') {
    return () => undefined;
  }
  const safeUid = sanitizeId(myUid);
  const q = query(
    collection(db, 'calls', coupleCode, 'candidates'),
    where('memberIds', 'array-contains', safeUid),
    limit(50)
  );
  return onSnapshot(
    q,
    (snap) => {
      snap.docChanges().forEach((chg) => {
        if (chg.type !== 'added') return;
        const d = chg.doc.data();
        if (String(d.callId || '') !== callId) return;
        if (String(d.senderUid || '') === safeUid) return;
        onCandidate({
          id: String(d.id),
          senderUid: String(d.senderUid),
          callId: String(d.callId),
          memberIds: Array.isArray(d.memberIds) ? (d.memberIds as string[]) : [safeUid],
          candidateJson: String(d.candidateJson || ''),
          createdAtMs: Number(d.createdAtMs || 0),
        });
      });
    },
    (err) => handleFirestoreError(err, OperationType.LIST, `calls/${coupleCode}/candidates`)
  );
}

export async function startTimedCallInFirestore(params: {
  coupleCode: string;
  callId: string;
  callerUid: string;
  callerName: string;
  calleeUid: string;
  durationSeconds: number;
  offerSdp: string;
}): Promise<void> {
  const path = `calls/${params.coupleCode}`;
  const now = Date.now();
  const safeDuration = Math.max(60, Math.min(7200, Math.round(params.durationSeconds)));
  const callRef = doc(db, 'calls', params.coupleCode);
  const payload = {
    coupleCode: params.coupleCode,
    callId: sanitizeId(params.callId),
    callerUid: sanitizeId(params.callerUid),
    callerName: params.callerName.trim().slice(0, 80) || 'Partner',
    calleeUid: sanitizeId(params.calleeUid),
    status: 'ringing' as const,
    durationSeconds: safeDuration,
    startedAtMs: 0,
    endsAtMs: 0,
    offerSdp: params.offerSdp.slice(0, 32000),
    answerSdp: '',
    endedByUid: '',
    updatedAtMs: now,
    updatedAt: serverTimestamp(),
  };

  try {
    const snap = await getDoc(callRef);
    if (!snap.exists()) {
      await setDoc(callRef, {
        ...payload,
        createdAt: serverTimestamp(),
      });
    } else {
      await updateDoc(callRef, payload);
    }
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, path);
  }
}

export async function answerTimedCallInFirestore(params: {
  coupleCode: string;
  answerSdp: string;
  durationSeconds: number;
}): Promise<void> {
  const now = Date.now();
  const safeDuration = Math.max(60, Math.min(7200, Math.round(params.durationSeconds)));
  try {
    await updateDoc(doc(db, 'calls', params.coupleCode), {
      status: 'active',
      answerSdp: params.answerSdp.slice(0, 32000),
      startedAtMs: now,
      endsAtMs: now + safeDuration * 1000,
      updatedAtMs: now,
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `calls/${params.coupleCode}`);
  }
}

export async function endOrDeclineTimedCallInFirestore(params: {
  coupleCode: string;
  status: 'ended' | 'declined';
  endedByUid: string;
}): Promise<void> {
  try {
    await updateDoc(doc(db, 'calls', params.coupleCode), {
      status: params.status,
      endedByUid: sanitizeId(params.endedByUid),
      updatedAtMs: Date.now(),
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `calls/${params.coupleCode}`);
  }
}

export async function addIceCandidateInFirestore(params: {
  coupleCode: string;
  id: string;
  senderUid: string;
  partnerUid: string;
  callId: string;
  candidateJson: string;
}): Promise<void> {
  const id = sanitizeId(params.id);
  const safeSender = sanitizeId(params.senderUid);
  const safePartner = sanitizeId(params.partnerUid);
  if (params.candidateJson.length > 4000 || safeSender === safePartner) return;
  try {
    await setDoc(doc(db, 'calls', params.coupleCode, 'candidates', id), {
      id,
      senderUid: safeSender,
      callId: sanitizeId(params.callId),
      memberIds: [safeSender, safePartner],
      candidateJson: params.candidateJson,
      createdAtMs: Date.now(),
      createdAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, `calls/${params.coupleCode}/candidates/${id}`);
  }
}
