import React, { useState } from 'react';
import {
  Mic,
  MicOff,
  Phone,
  PhoneCall,
  PhoneIncoming,
  PhoneOff,
  Timer,
  WifiOff,
} from 'lucide-react';
import type { TimedCallSession } from '../types/study';
import { formatDurationClock } from '../utils/studyLogic';

const CALL_DURATION_OPTIONS = [5, 15, 25, 45, 60];

interface PartnerCallPanelProps {
  partnerName: string;
  isMeOnline: boolean;
  isPartnerOnline: boolean;
  isGoogleSignedIn: boolean;
  currentUid: string;
  callSession: TimedCallSession | null;
  callRemainingSeconds: number;
  callBusy: boolean;
  isMuted: boolean;
  callError: string;
  onStartCall: (durationMinutes: number) => void;
  onAnswerCall: () => void;
  onDeclineCall: () => void;
  onEndCall: () => void;
  onToggleMute: () => void;
}

export const PartnerCallPanel: React.FC<PartnerCallPanelProps> = ({
  partnerName,
  isMeOnline,
  isPartnerOnline,
  isGoogleSignedIn,
  currentUid,
  callSession,
  callRemainingSeconds,
  callBusy,
  isMuted,
  callError,
  onStartCall,
  onAnswerCall,
  onDeclineCall,
  onEndCall,
  onToggleMute,
}) => {
  const [selectedMinutes, setSelectedMinutes] = useState<number>(25);

  const bothOnline = isMeOnline && isPartnerOnline && isGoogleSignedIn;
  const isRinging = callSession?.status === 'ringing';
  const isActive = callSession?.status === 'active';
  const isIncoming = isRinging && callSession?.calleeUid === currentUid;
  const isOutgoing = isRinging && callSession?.callerUid === currentUid;

  return (
    <section
      aria-label="Timed partner voice call"
      data-testid="partner-timed-call-panel"
      className="shrink-0 mr-12 rounded-xl border ds-border ds-surface p-2.5 sm:p-3 space-y-2"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          <PhoneCall className="w-4 h-4 ds-accent-text shrink-0" />
          <div className="min-w-0">
            <p className="text-xs font-bold ds-text truncate">
              Timed Voice Call with {partnerName}
            </p>
            <p className="text-[11px] ds-text-muted truncate">
              {isActive
                ? 'Live call active · auto-ends when timer finishes'
                : isIncoming
                ? `${callSession?.callerName || partnerName} is calling you (${Math.round(
                    (callSession?.durationSeconds ?? 900) / 60
                  )}m timer)`
                : isOutgoing
                ? `Calling ${partnerName}... waiting to answer`
                : bothOnline
                ? 'Both users online · Ready for a timed study call'
                : 'Both users must be online to call on a timer'}
            </p>
          </div>
        </div>

        {/* Online presence pills for clarity */}
        <div className="flex items-center gap-1.5 text-[10px] font-semibold">
          <span
            className={`px-2 py-0.5 rounded-md border ${
              isMeOnline
                ? 'border-emerald-500/40 bg-emerald-500/10 text-emerald-400'
                : 'border-rose-500/40 bg-rose-500/10 text-rose-400'
            }`}
          >
            You: {isMeOnline ? 'Online' : 'Offline'}
          </span>
          <span
            className={`px-2 py-0.5 rounded-md border ${
              isPartnerOnline
                ? 'border-emerald-500/40 bg-emerald-500/10 text-emerald-400'
                : 'border-amber-500/40 bg-amber-500/10 text-amber-400'
            }`}
          >
            Partner: {isPartnerOnline ? 'Online' : 'Offline'}
          </span>
        </div>
      </div>

      {/* Active Call HUD */}
      {isActive && (
        <div
          data-testid="active-timed-call-hud"
          className="flex flex-wrap items-center justify-between gap-2 p-2.5 rounded-lg border border-emerald-500/40 bg-emerald-500/10"
        >
          <div className="flex items-center gap-2">
            <Timer className="w-4 h-4 text-emerald-400 animate-pulse" />
            <span className="font-mono text-base font-bold tabular-nums text-emerald-300">
              {formatDurationClock(callRemainingSeconds, callRemainingSeconds >= 3600)}
            </span>
            <span className="text-[11px] ds-text-secondary">remaining</span>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onToggleMute}
              data-testid="call-mute-btn"
              className="px-2.5 py-1.5 rounded-lg border ds-border ds-elevated text-xs font-semibold ds-text inline-flex items-center gap-1"
            >
              {isMuted ? (
                <>
                  <MicOff className="w-3.5 h-3.5 text-rose-400" />
                  Unmute
                </>
              ) : (
                <>
                  <Mic className="w-3.5 h-3.5 text-emerald-400" />
                  Mute
                </>
              )}
            </button>
            <button
              type="button"
              onClick={onEndCall}
              data-testid="call-end-btn"
              className="px-3 py-1.5 rounded-lg bg-rose-600 hover:bg-rose-500 text-white text-xs font-semibold inline-flex items-center gap-1"
            >
              <PhoneOff className="w-3.5 h-3.5" />
              End Call
            </button>
          </div>
        </div>
      )}

      {/* Incoming Ringing Banner */}
      {isIncoming && (
        <div
          data-testid="incoming-timed-call-controls"
          className="flex flex-wrap items-center justify-between gap-2 p-2.5 rounded-lg border ds-accent-soft"
        >
          <div className="flex items-center gap-2 text-xs font-semibold ds-accent-text">
            <PhoneIncoming className="w-4 h-4 animate-bounce" />
            <span>
              Incoming {Math.round((callSession?.durationSeconds ?? 900) / 60)}m call from{' '}
              {callSession?.callerName || partnerName}
            </span>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onDeclineCall}
              data-testid="call-decline-btn"
              className="px-3 py-1.5 rounded-lg border ds-border ds-elevated text-xs font-semibold ds-text hover:text-rose-400 inline-flex items-center gap-1"
            >
              <PhoneOff className="w-3.5 h-3.5" />
              Decline
            </button>
            <button
              type="button"
              onClick={onAnswerCall}
              disabled={!bothOnline || callBusy}
              data-testid="call-answer-btn"
              className="px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold inline-flex items-center gap-1 disabled:opacity-50"
            >
              <Phone className="w-3.5 h-3.5" />
              Answer
            </button>
          </div>
        </div>
      )}

      {/* Outgoing Ringing Banner */}
      {isOutgoing && (
        <div className="flex items-center justify-between gap-2 p-2.5 rounded-lg border ds-border ds-elevated">
          <span className="text-xs ds-text-secondary">
            Ringing {partnerName} for a {Math.round((callSession?.durationSeconds ?? 900) / 60)}m timed call...
          </span>
          <button
            type="button"
            onClick={onEndCall}
            data-testid="call-cancel-btn"
            className="px-3 py-1.5 rounded-lg bg-rose-600 hover:bg-rose-500 text-white text-xs font-semibold inline-flex items-center gap-1"
          >
            <PhoneOff className="w-3.5 h-3.5" />
            Cancel
          </button>
        </div>
      )}

      {/* Idle State: Either Both Online (pick timer & call) OR Gated Offline Message */}
      {!isActive && !isIncoming && !isOutgoing && (
        bothOnline ? (
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-1">
              {CALL_DURATION_OPTIONS.map((mins) => {
                const selected = selectedMinutes === mins;
                return (
                  <button
                    key={mins}
                    type="button"
                    onClick={() => setSelectedMinutes(mins)}
                    className={`px-2 py-1 rounded-lg text-[11px] font-semibold border transition-colors ${
                      selected
                        ? 'ds-accent-soft ds-accent-text'
                        : 'ds-elevated ds-border ds-text-secondary hover:ds-text'
                    }`}
                  >
                    {mins}m
                  </button>
                );
              })}
            </div>

            <button
              type="button"
              onClick={() => onStartCall(selectedMinutes)}
              disabled={callBusy}
              data-testid="start-timed-call-btn"
              className="px-3 py-1.5 rounded-lg ds-accent-btn text-xs font-semibold inline-flex items-center gap-1.5 disabled:opacity-50"
            >
              <Phone className="w-3.5 h-3.5" />
              {callBusy ? 'Connecting...' : `Start ${selectedMinutes}m Call`}
            </button>
          </div>
        ) : (
          <div
            data-testid="call-offline-gate"
            className="flex items-center justify-between gap-2 px-3 py-2 rounded-lg border ds-border ds-elevated text-xs ds-text-muted"
          >
            <span className="inline-flex items-center gap-1.5">
              <WifiOff className="w-3.5 h-3.5 text-amber-400 shrink-0" />
              {!isGoogleSignedIn
                ? 'Sign in with Google & connect online with your partner to start a timed call.'
                : !isMeOnline
                ? 'You are offline. Reconnect to start a timed call.'
                : `${partnerName} is offline. Both users must be online to start a timed call.`}
            </span>
          </div>
        )
      )}

      {callError && (
        <p role="alert" className="text-[11px] text-rose-400">
          {callError}
        </p>
      )}
    </section>
  );
};
