import React, { useEffect, useState } from 'react';
import {
  Bell,
  CalendarClock,
  CalendarDays,
  Check,
  CheckCircle2,
  Copy,
  HeartHandshake,
  KeyRound,
  Link2,
  LogIn,
  RefreshCw,
  WifiOff,
} from 'lucide-react';
import type { CoupleSpace, TaskItem, TimedCallSession, UserProfile } from '../types/study';
import { calculateTodayProgress, filterVisiblePartnerTasks } from '../utils/studyLogic';
import { PartnerCallPanel } from './PartnerCallPanel';
import { TaskCard } from './TaskCard';

interface PartnersViewProps {
  allTasks: TaskItem[];
  couple: CoupleSpace | null;
  partnerProfile: UserProfile | null;
  currentUid: string;
  isGoogleSignedIn: boolean;
  isMeOnline: boolean;
  isPartnerOnline: boolean;
  demoPartnerEnabled: boolean;
  initialBondCode?: string;
  authError?: string;
  pendingSyncCount: number;
  syncingNow: boolean;
  onSyncNow: () => void;
  onSignInGoogle: () => void;
  onCreateBondCode: () => Promise<void>;
  onJoinBondCode: (code: string) => Promise<void>;
  onToggleDemoPartner: () => void;
  onOpenPartnerCalendar: () => void;
  onOpenPartnerNotifications: () => void;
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

export const PartnersView: React.FC<PartnersViewProps> = ({
  allTasks,
  couple,
  partnerProfile,
  currentUid,
  isGoogleSignedIn,
  isMeOnline,
  isPartnerOnline,
  demoPartnerEnabled,
  initialBondCode = '',
  authError = '',
  pendingSyncCount,
  syncingNow,
  onSyncNow,
  onSignInGoogle,
  onCreateBondCode,
  onJoinBondCode,
  onToggleDemoPartner,
  onOpenPartnerCalendar,
  onOpenPartnerNotifications,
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
  const [partnerDayTab, setPartnerDayTab] = useState<'today' | 'tomorrow'>('today');
  const [joinCodeInput, setJoinCodeInput] = useState(initialBondCode);
  const [bondBusy, setBondBusy] = useState(false);
  const [bondError, setBondError] = useState('');
  const [copiedCode, setCopiedCode] = useState(false);
  const [showGeneratePanel, setShowGeneratePanel] = useState(Boolean(couple));

  useEffect(() => {
    if (initialBondCode) {
      setJoinCodeInput((prev) => prev || initialBondCode);
    }
  }, [initialBondCode]);

  useEffect(() => {
    if (couple && !partnerProfile) {
      setShowGeneratePanel(true);
    }
  }, [couple, partnerProfile]);

  const handleGenerateClick = async () => {
    setShowGeneratePanel(true);
    setBondError('');
    if (!isGoogleSignedIn || couple) return;
    setBondBusy(true);
    try {
      await onCreateBondCode();
    } catch (err) {
      setBondError(err instanceof Error ? err.message : 'Could not generate pairing code.');
    } finally {
      setBondBusy(false);
    }
  };

  const handleCopyCode = () => {
    if (!couple?.code) return;
    navigator.clipboard?.writeText(couple.code).catch(() => undefined);
    setCopiedCode(true);
    window.setTimeout(() => setCopiedCode(false), 1800);
  };

  const handlePairSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!joinCodeInput.trim()) return;
    setBondError('');
    if (!isGoogleSignedIn) {
      setBondError('Sign in with Google first to pair with your partner.');
      return;
    }
    setBondBusy(true);
    try {
      await onJoinBondCode(joinCodeInput);
      setJoinCodeInput('');
    } catch (err) {
      setBondError(err instanceof Error ? err.message : 'Could not pair with that code.');
    } finally {
      setBondBusy(false);
    }
  };

  // PAIRED STATE: Online-only Partner Board + Online-only Timed Voice Call
  if (partnerProfile) {
    const bothOnline = isMeOnline && isPartnerOnline;
    const partnerTasks = filterVisiblePartnerTasks(allTasks, partnerProfile.uid);
    const todayAll = partnerTasks.filter((t) => t.column === 'today');
    const todayActive = todayAll.filter((t) => !t.completed);
    const todayCompleted = todayAll.filter((t) => t.completed);

    const tomorrowTasks = partnerTasks.filter((t) => t.column === 'tomorrow');
    const backlogTasks = partnerTasks
      .filter((t) => t.column === 'backlog')
      .slice()
      .sort((a, b) => Number(a.completed) - Number(b.completed));
    const partnerProgress = calculateTodayProgress(partnerTasks);

    const noop = () => undefined;

    return (
      <div
        data-testid="partner-paired-board"
        className="h-full min-h-0 max-w-5xl w-full mx-auto flex flex-col gap-2.5 sm:gap-3 overflow-hidden relative"
      >
        {/* Two Vertical Floating Options on Top-Right: Partner Notifications & Partner Calendar (Only active when both online) */}
        <div
          aria-label="Partner quick controls"
          className="absolute right-0 top-0 z-30 flex flex-col gap-2"
        >
          <button
            type="button"
            onClick={onOpenPartnerNotifications}
            disabled={!bothOnline}
            aria-label="Partner's Notifications"
            data-testid="partner-notifications-btn"
            title={bothOnline ? "Partner's Notifications" : 'Both users must be online'}
            className="w-10 h-10 rounded-full border ds-border ds-surface ds-text shadow-lg inline-flex items-center justify-center hover:ds-elevated transition-colors disabled:opacity-40 disabled:cursor-not-allowed"
          >
            <Bell className="w-4 h-4 ds-accent-text" />
          </button>
          <button
            type="button"
            onClick={onOpenPartnerCalendar}
            disabled={!bothOnline}
            aria-label="Partner's Calendar"
            data-testid="partner-calendar-btn"
            title={bothOnline ? "Partner's Calendar" : 'Both users must be online'}
            className="w-10 h-10 rounded-full border ds-border ds-surface ds-text shadow-lg inline-flex items-center justify-center hover:ds-elevated transition-colors disabled:opacity-40 disabled:cursor-not-allowed"
          >
            <CalendarDays className="w-4 h-4 ds-accent-text" />
          </button>
        </div>

        {/* Online-Only Timed Voice Call Panel */}
        <PartnerCallPanel
          partnerName={partnerProfile.displayName}
          isMeOnline={isMeOnline}
          isPartnerOnline={isPartnerOnline}
          isGoogleSignedIn={isGoogleSignedIn}
          currentUid={currentUid}
          callSession={callSession}
          callRemainingSeconds={callRemainingSeconds}
          callBusy={callBusy}
          isMuted={isMuted}
          callError={callError}
          onStartCall={onStartCall}
          onAnswerCall={onAnswerCall}
          onDeclineCall={onDeclineCall}
          onEndCall={onEndCall}
          onToggleMute={onToggleMute}
        />

        {/* Strict Both-Users-Online Gate for Partner Board */}
        {!bothOnline ? (
          <section
            aria-label="Partner board offline gate"
            data-testid="partner-board-offline-gate"
            className="flex-1 min-h-0 mr-12 border ds-border ds-surface rounded-xl p-6 flex flex-col items-center justify-center text-center gap-3 overflow-y-auto"
          >
            <div className="w-12 h-12 rounded-2xl border ds-border ds-elevated flex items-center justify-center">
              <WifiOff className="w-6 h-6 text-amber-400" />
            </div>
            <div className="space-y-1 max-w-sm">
              <h3 className="text-sm sm:text-base font-bold ds-text">
                Both users must be online to view your partner&apos;s board
              </h3>
              <p className="text-xs ds-text-muted leading-relaxed">
                {!isMeOnline && !isPartnerOnline
                  ? `You and ${partnerProfile.displayName} are currently offline.`
                  : !isMeOnline
                  ? 'Your device is currently offline. Keep editing your own tasks offline—they will sync automatically when you reconnect.'
                  : `${partnerProfile.displayName} is currently offline. Their board and live updates will appear as soon as both of you are online.`}
              </p>
            </div>
            {isMeOnline && isGoogleSignedIn && (
              <button
                type="button"
                onClick={onSyncNow}
                disabled={syncingNow}
                data-testid="partner-gate-sync-btn"
                className="px-4 py-2 rounded-xl ds-accent-btn text-xs font-semibold inline-flex items-center gap-1.5 disabled:opacity-50"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${syncingNow ? 'animate-spin' : ''}`} />
                {syncingNow ? 'Syncing...' : `Sync Now${pendingSyncCount > 0 ? ` (${pendingSyncCount})` : ''}`}
              </button>
            )}
            {demoPartnerEnabled && !isGoogleSignedIn && (
              <button
                type="button"
                onClick={onToggleDemoPartner}
                className="text-xs ds-text-muted hover:ds-accent-text underline"
              >
                Exit Demo Preview
              </button>
            )}
          </section>
        ) : (
          <>
            {/* Partner Board Day Tabs (Today & Tomorrow) */}
            <div
              role="tablist"
              aria-label="Partner board tabs"
              className="shrink-0 mr-12 grid grid-cols-2 gap-1.5 p-1 rounded-xl ds-surface border ds-border"
            >
              <button
                type="button"
                role="tab"
                aria-selected={partnerDayTab === 'today'}
                data-testid="partner-tab-today"
                onClick={() => setPartnerDayTab('today')}
                className={`py-2 text-xs sm:text-sm font-semibold rounded-lg transition-colors ${
                  partnerDayTab === 'today' ? 'ds-accent-btn' : 'ds-text-muted hover:ds-text'
                }`}
              >
                Today ({todayActive.length})
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={partnerDayTab === 'tomorrow'}
                data-testid="partner-tab-tomorrow"
                onClick={() => setPartnerDayTab('tomorrow')}
                className={`py-2 text-xs sm:text-sm font-semibold rounded-lg transition-colors ${
                  partnerDayTab === 'tomorrow' ? 'ds-accent-btn' : 'ds-text-muted hover:ds-text'
                }`}
              >
                Tomorrow ({tomorrowTasks.length})
              </button>
            </div>

            {/* Partner Board Content */}
            {partnerDayTab === 'today' ? (
              <section
                aria-label="Partner Today list"
                className="flex-1 min-h-0 mr-12 border ds-border ds-surface rounded-xl overflow-hidden flex flex-col"
              >
                <div className="flex-1 min-h-0 overflow-y-auto">
                  {todayAll.length === 0 ? (
                    <div className="p-10 text-center space-y-2">
                      <CheckCircle2 className="w-7 h-7 ds-text-muted mx-auto" />
                      <p className="text-xs ds-text-muted">No shared Today tasks from partner yet.</p>
                    </div>
                  ) : (
                    <>
                      {todayActive.length === 0 ? (
                        <div className="px-4 py-6 text-center">
                          <p className="text-xs ds-text-muted">Partner completed all Today tasks!</p>
                        </div>
                      ) : (
                        todayActive.map((task) => (
                          <TaskCard
                            key={task.id}
                            task={task}
                            readOnly
                            onToggleComplete={noop}
                            onToggleSubtask={noop}
                            onAddSubtask={noop}
                            onMoveColumn={noop}
                            onEditTask={noop}
                            onDeleteTask={noop}
                            onTaskTimerFinish={noop}
                          />
                        ))
                      )}

                      {todayCompleted.length > 0 && (
                        <div data-testid="partner-completed-section" className="mt-1">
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
                              readOnly
                              onToggleComplete={noop}
                              onToggleSubtask={noop}
                              onAddSubtask={noop}
                              onMoveColumn={noop}
                              onEditTask={noop}
                              onDeleteTask={noop}
                              onTaskTimerFinish={noop}
                            />
                          ))}
                        </div>
                      )}
                    </>
                  )}
                </div>

                <div className="shrink-0 px-4 py-3 border-t ds-border ds-elevated">
                  <div className="flex items-center justify-between text-xs mb-1.5 gap-2">
                    <span className="font-medium ds-text-secondary">Partner Daily Progress</span>
                    <span className="font-mono tabular-nums font-semibold ds-text">
                      {partnerProgress.completed}/{partnerProgress.total} tasks · {partnerProgress.percentage}%
                    </span>
                  </div>
                  <div className="w-full h-2 rounded-full ds-subtle overflow-hidden">
                    <div
                      className="h-full bg-emerald-500 transition-all duration-300"
                      style={{ width: `${partnerProgress.percentage}%` }}
                    />
                  </div>
                </div>
              </section>
            ) : (
              <section
                aria-label="Partner Tomorrow and Backlog list"
                className="flex-1 min-h-0 mr-12 border ds-border ds-surface rounded-xl overflow-hidden flex flex-col"
              >
                <div className="flex-1 min-h-0 overflow-y-auto">
                  <div>
                    {tomorrowTasks.length === 0 ? (
                      <div className="p-8 text-center space-y-1.5">
                        <CalendarClock className="w-6 h-6 ds-text-muted mx-auto" />
                        <p className="text-xs ds-text-muted">Partner has no tasks in Tomorrow yet.</p>
                      </div>
                    ) : (
                      tomorrowTasks.map((task) => (
                        <TaskCard
                          key={task.id}
                          task={task}
                          readOnly
                          onToggleComplete={noop}
                          onToggleSubtask={noop}
                          onAddSubtask={noop}
                          onMoveColumn={noop}
                          onEditTask={noop}
                          onDeleteTask={noop}
                          onTaskTimerFinish={noop}
                        />
                      ))
                    )}
                  </div>

                  {backlogTasks.length > 0 && (
                    <>
                      <div
                        data-testid="partner-backlog-section"
                        className="sticky top-0 z-10 px-4 py-2 border-t-2 border-b ds-border ds-elevated flex items-center justify-between"
                      >
                        <span className="text-xs font-bold uppercase tracking-wider ds-accent-text">
                          Backlog
                        </span>
                        <span className="text-[11px] ds-text-muted tabular-nums">
                          {backlogTasks.length} items
                        </span>
                      </div>

                      <div>
                        {backlogTasks.map((task) => (
                          <TaskCard
                            key={task.id}
                            task={task}
                            readOnly
                            onToggleComplete={noop}
                            onToggleSubtask={noop}
                            onAddSubtask={noop}
                            onMoveColumn={noop}
                            onEditTask={noop}
                            onDeleteTask={noop}
                            onTaskTimerFinish={noop}
                          />
                        ))}
                      </div>
                    </>
                  )}
                </div>
              </section>
            )}
          </>
        )}
      </div>
    );
  }

  // UNPAIRED STATE: Two Main Options (1. Generate Pairing Code + Copy Code | 2. Use Partner's Pairing Code + Input + Pair)
  return (
    <div
      data-testid="partner-unpaired-view"
      className="h-full min-h-0 max-w-2xl w-full mx-auto flex flex-col overflow-y-auto ds-no-scrollbar py-2 px-1"
    >
      <div className="my-auto w-full space-y-4 py-1">
        <div className="text-center space-y-1">
          <HeartHandshake className="w-8 h-8 ds-accent-text mx-auto" />
          <h2 className="text-base font-bold font-display ds-text">Connect with Study Partner</h2>
          <p className="text-xs ds-text-muted">
            Pair two devices to share live tasks, timed voice calls, Calendar &amp; Duo Timer when both are online.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
          {/* Option 1: Generate Pairing Code -> Copy Code right below */}
          <div className="border ds-border ds-surface rounded-2xl p-4 space-y-3 flex flex-col justify-between">
            <div className="space-y-2.5">
              <button
                type="button"
                onClick={handleGenerateClick}
                disabled={bondBusy}
                data-testid="generate-pair-code-btn"
                className="w-full py-2.5 px-3 rounded-xl ds-accent-btn text-xs font-semibold inline-flex items-center justify-center gap-2 transition-opacity disabled:opacity-50"
              >
                <Link2 className="w-4 h-4" />
                Generate Pairing Code
              </button>

              {showGeneratePanel && (
                <div className="p-3 rounded-xl border ds-border ds-elevated space-y-2.5">
                  {!isGoogleSignedIn ? (
                    <>
                      <p className="text-[11px] ds-text-muted leading-relaxed">
                        Sign in with Google to generate a live cloud Pairing Code.
                      </p>
                      <button
                        type="button"
                        onClick={onSignInGoogle}
                        className="w-full py-2 rounded-lg border ds-border ds-surface text-xs font-semibold ds-text inline-flex items-center justify-center gap-1.5 hover:opacity-90"
                      >
                        <LogIn className="w-3.5 h-3.5 ds-accent-text" />
                        Sign in with Google
                      </button>
                    </>
                  ) : couple ? (
                    <>
                      <div
                        data-testid="generated-pairing-code"
                        className="px-3 py-2.5 rounded-lg border ds-accent-soft font-mono text-sm font-bold ds-accent-text text-center"
                      >
                        {couple.code}
                      </div>
                      <button
                        type="button"
                        onClick={handleCopyCode}
                        data-testid="copy-pair-code-btn"
                        className="w-full py-2 rounded-lg border ds-border ds-surface text-xs font-semibold ds-text inline-flex items-center justify-center gap-1.5 hover:opacity-90"
                      >
                        {copiedCode ? (
                          <>
                            <Check className="w-3.5 h-3.5 text-emerald-500" />
                            Copied
                          </>
                        ) : (
                          <>
                            <Copy className="w-3.5 h-3.5" />
                            Copy Code
                          </>
                        )}
                      </button>
                    </>
                  ) : (
                    <p className="text-xs ds-text-muted text-center">Generating pairing code...</p>
                  )}
                </div>
              )}
            </div>
          </div>

          {/* Option 2: Use Partner's Pairing Code -> Input + Pair button */}
          <form
            onSubmit={handlePairSubmit}
            className="border ds-border ds-surface rounded-2xl p-4 space-y-3 flex flex-col justify-between"
          >
            <div className="space-y-2.5">
              <div className="flex items-center gap-2 text-xs font-semibold ds-text">
                <KeyRound className="w-4 h-4 ds-accent-text shrink-0" />
                <span>Use Partner&apos;s Pairing Code</span>
              </div>
              <input
                id="partner-code-input"
                type="text"
                value={joinCodeInput}
                onChange={(e) => setJoinCodeInput(e.target.value.toUpperCase())}
                placeholder="Paste pairing code (e.g. COUPLE-9821)"
                aria-label="Partner pairing code"
                className="w-full px-3 py-2 text-xs font-mono uppercase rounded-xl border ds-input"
              />
            </div>

            <button
              type="submit"
              disabled={bondBusy || !joinCodeInput.trim()}
              data-testid="pair-partner-btn"
              className="w-full py-2.5 rounded-xl ds-accent-btn text-xs font-semibold disabled:opacity-50"
            >
              {bondBusy ? 'Pairing...' : 'Pair'}
            </button>
            {!isGoogleSignedIn && (
              <button
                type="button"
                onClick={onSignInGoogle}
                className="w-full py-1.5 text-[11px] ds-text-muted hover:ds-accent-text inline-flex items-center justify-center gap-1"
              >
                <LogIn className="w-3 h-3" />
                Sign in with Google for live pairing
              </button>
            )}
          </form>
        </div>

        {(bondError || authError) && (
          <p role="alert" className="text-xs text-rose-400 text-center">
            {bondError || authError}
          </p>
        )}

        {!isGoogleSignedIn && (
          <div className="text-center pt-1">
            <button
              type="button"
              onClick={onToggleDemoPartner}
              data-testid="preview-partner-demo-btn"
              className="text-xs ds-text-muted hover:ds-accent-text underline"
            >
              {demoPartnerEnabled
                ? 'Close Demo Partner Board'
                : 'Preview Partner Board & Offline Gate'}
            </button>
          </div>
        )}
      </div>
    </div>
  );
};
