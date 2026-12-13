import test from 'node:test';
import assert from 'node:assert/strict';
import {
  STUDY_THEMES,
  buildAnalytics,
  calculateCoupleStreak,
  calculateStreak,
  calculateTodayProgress,
  checkUnlockedMilestones,
  filterVisiblePartnerTasks,
  formatCountdownToMidnight,
  formatDurationClock,
  formatStopwatchMs,
  generateBondCode,
  getMsUntilNextMidnight,
  performMidnightRollover,
} from './studyLogic';
import type { StudySession, TaskItem } from '../types/study';

function makeTask(overrides: Partial<TaskItem> = {}): TaskItem {
  return {
    id: overrides.id ?? 'task_1',
    ownerId: overrides.ownerId ?? 'user_a',
    assignedByUid: overrides.assignedByUid ?? 'user_a',
    assignedByName: overrides.assignedByName ?? 'Aarav',
    coupleCode: overrides.coupleCode ?? '',
    memberIds: overrides.memberIds ?? ['user_a'],
    title: overrides.title ?? 'Solve Physics Sample Paper',
    column: overrides.column ?? 'today',
    dateStr: overrides.dateStr ?? '2026-11-29',
    subject: overrides.subject ?? 'Physics',
    priority: overrides.priority ?? 'high',
    alarmTime: overrides.alarmTime ?? '',
    timerMinutes: overrides.timerMinutes ?? 25,
    repeatRule: overrides.repeatRule ?? 'none',
    visibility: overrides.visibility ?? 'shared',
    completed: overrides.completed ?? false,
    subtasks: overrides.subtasks ?? [],
    completedAtMs: overrides.completedAtMs ?? 0,
  };
}

test('calculateTodayProgress returns 20% when 1 of 5 today tasks is completed', () => {
  const tasks = [
    makeTask({ id: 't1', column: 'today', completed: true }),
    makeTask({ id: 't2', column: 'today', completed: false }),
    makeTask({ id: 't3', column: 'today', completed: false }),
    makeTask({ id: 't4', column: 'today', completed: false }),
    makeTask({ id: 't5', column: 'today', completed: false }),
    makeTask({ id: 't6', column: 'tomorrow', completed: true }),
  ];
  const progress = calculateTodayProgress(tasks);
  assert.equal(progress.total, 5);
  assert.equal(progress.completed, 1);
  assert.equal(progress.percentage, 20);
});

test('calculateTodayProgress increments dynamically when subtasks/steps are completed', () => {
  const tasks = [
    makeTask({ id: 't1', column: 'today', completed: true }),
    makeTask({
      id: 't2',
      column: 'today',
      completed: false,
      subtasks: [
        { id: 's1', title: 'Step 1', done: true },
        { id: 's2', title: 'Step 2', done: false },
      ],
    }),
  ];
  const halfStep = calculateTodayProgress(tasks);
  assert.equal(halfStep.percentage, 75);
  assert.equal(halfStep.completedSteps, 1);
  assert.equal(halfStep.totalSteps, 2);

  tasks[1].subtasks[1].done = true;
  const bothSteps = calculateTodayProgress(tasks);
  assert.equal(bothSteps.percentage, 100);
  assert.equal(bothSteps.completedSteps, 2);
});

test('STUDY_THEMES defines 11 whole-app themes including neon and romantic hearts', () => {
  assert.equal(STUDY_THEMES.length, 11);
  const ids = new Set(STUDY_THEMES.map((t) => t.id));
  assert.ok(ids.has('neon'));
  assert.ok(ids.has('romantic'));
  assert.ok(ids.has('aurora'));
  assert.ok(ids.has('sunset'));
  assert.ok(ids.has('royal'));
});

import { createInitialWorkspaceState, normalizeWorkspaceState } from './storage';

test('performMidnightRollover shifts Tomorrow -> Today, pending Today -> Backlog, clears completed previous-day tasks, and resets daily recurring', () => {
  const tasks: TaskItem[] = [
    makeTask({ id: 't_today_pending', column: 'today', completed: false, dateStr: '2026-11-29' }),
    makeTask({ id: 't_today_done', column: 'today', completed: true, repeatRule: 'none', dateStr: '2026-11-29' }),
    makeTask({
      id: 't_today_daily',
      column: 'today',
      completed: true,
      repeatRule: 'daily',
      subtasks: [{ id: 's1', title: 'Part 1', done: true }],
    }),
    makeTask({ id: 't_tomorrow', column: 'tomorrow', completed: false, dateStr: '2026-11-30' }),
    makeTask({ id: 't_existing_backlog', column: 'backlog', completed: false, dateStr: '2026-11-27' }),
    makeTask({ id: 't_done_backlog', column: 'backlog', completed: true, dateStr: '2026-11-26' }),
  ];

  const result = performMidnightRollover(tasks, '2026-11-30', '2026-11-29');
  assert.equal(result.movedToBacklogCount, 1);
  assert.equal(result.movedToTodayCount, 1);
  assert.equal(result.clearedCompletedCount, 2);
  assert.equal(result.recurringGeneratedCount, 1);
  assert.deepEqual(result.removedTaskIds.sort(), ['t_done_backlog', 't_today_done']);

  const byId = new Map(result.updatedTasks.map((t) => [t.id, t]));
  assert.equal(byId.get('t_today_pending')?.column, 'backlog');
  assert.equal(byId.get('t_today_pending')?.completed, false);
  assert.equal(byId.has('t_today_done'), false);
  assert.equal(byId.has('t_done_backlog'), false);
  assert.equal(byId.get('t_tomorrow')?.column, 'today');
  assert.equal(byId.get('t_tomorrow')?.completed, false);
  assert.equal(byId.get('t_existing_backlog')?.column, 'backlog');
  assert.equal(byId.get('t_existing_backlog')?.completed, false);
  assert.equal(byId.get('t_today_daily')?.column, 'today');
  assert.equal(byId.get('t_today_daily')?.completed, false);
  assert.equal(byId.get('t_today_daily')?.subtasks[0].done, false);
});

test('performMidnightRollover is idempotent when already rolled over today', () => {
  const tasks = [makeTask({ id: 't1', column: 'today' })];
  const res = performMidnightRollover(tasks, '2026-11-29', '2026-11-29');
  assert.equal(res.movedToBacklogCount, 0);
  assert.equal(res.movedToTodayCount, 0);
  assert.equal(res.removedTaskIds.length, 0);
});

test('createInitialWorkspaceState starts with empty backlog and valid ringtone/wallpaper defaults', () => {
  const initial = createInitialWorkspaceState();
  assert.equal(initial.tasks.filter((t) => t.column === 'backlog').length, 0);
  assert.equal(initial.alarmRingtone.preset, 'classic');
  assert.equal(initial.timerRingtone.preset, 'crystal');
  assert.equal(initial.wallpaper.preset, 'none');
});

test('normalizeWorkspaceState safely normalizes legacy tasks missing subtasks or tomorrow completion', () => {
  const normalized = normalizeWorkspaceState({
    tasks: [
      { id: 'legacy_1', title: 'Old task', column: 'today', completed: false },
      { id: 'legacy_2', title: 'Tomorrow task', column: 'tomorrow', completed: true },
    ],
  });
  assert.equal(normalized.tasks.length, 2);
  assert.deepEqual(normalized.tasks[0].subtasks, []);
  assert.equal(normalized.tasks[1].completed, false);
});

test('calculateStreak and calculateCoupleStreak compute consecutive days accurately', () => {
  const userDates = ['2026-11-26', '2026-11-27', '2026-11-28', '2026-11-29'];
  const partnerDates = ['2026-11-28', '2026-11-29'];
  assert.deepEqual(calculateStreak(userDates, '2026-11-29'), { current: 4, longest: 4 });
  assert.deepEqual(calculateCoupleStreak(userDates, partnerDates, '2026-11-29'), { current: 2, longest: 2 });
});

test('filterVisiblePartnerTasks strictly hides private tasks', () => {
  const tasks = [
    makeTask({ id: 'shared_1', ownerId: 'partner_1', visibility: 'shared' }),
    makeTask({ id: 'private_1', ownerId: 'partner_1', visibility: 'private' }),
    makeTask({ id: 'own_1', ownerId: 'user_a', visibility: 'shared' }),
  ];
  const visible = filterVisiblePartnerTasks(tasks, 'partner_1');
  assert.equal(visible.length, 1);
  assert.equal(visible[0].id, 'shared_1');
});

test('buildAnalytics aggregates completed tasks and study session minutes', () => {
  const tasks = [
    makeTask({
      id: 't1',
      subject: 'Mathematics',
      completed: true,
      completedAtMs: new Date(2026, 10, 29, 10, 0).getTime(),
    }),
  ];
  const sessions: StudySession[] = [
    {
      id: 's1',
      ownerId: 'user_a',
      coupleCode: '',
      memberIds: ['user_a'],
      mode: 'pomodoro',
      subject: 'Mathematics',
      durationMinutes: 50,
      dateStr: '2026-11-29',
      createdAtMs: Date.now(),
    },
  ];

  const summary = buildAnalytics(tasks, sessions, '2026-11-29', 7);
  assert.equal(summary.totalCompleted, 1);
  assert.equal(summary.totalFocusMinutes, 50);
  assert.equal(summary.subjectBreakdown[0].subject, 'Mathematics');
});

test('generateBondCode, checkUnlockedMilestones, midnight helpers, and hours clock formatters work deterministically', () => {
  assert.match(generateBondCode(), /^COUPLE-[A-Z0-9]{4}$/);
  assert.equal(formatDurationClock(1505), '25:05');
  assert.equal(formatDurationClock(1505, true), '00:25:05');
  assert.equal(formatDurationClock(3930), '01:05:30');
  assert.equal(formatStopwatchMs(3661250), '01:01:01.25');

  const lateNight = new Date(2026, 10, 29, 23, 59, 0, 0);
  assert.equal(getMsUntilNextMidnight(lateNight), 60250);
  assert.equal(formatCountdownToMidnight(lateNight), '00:01:00');

  const milestones = checkUnlockedMilestones({
    existingUnlocked: [],
    isPaired: true,
    todayCompletedCount: 5,
    currentStreak: 7,
    combinedFocusMinutes: 600,
    totalTasksCompleted: 25,
  });
  assert.equal(milestones.newlyUnlocked.length, 5);
});

import {
  computeCallRemainingSeconds,
  enqueueOpInList,
  formatGoogleAuthError,
  isPartnerCurrentlyOnline,
  mergeTasksWithPendingQueue,
  removeOpFromList,
  type PendingSyncOp,
} from './offlineSyncQueue';
import type { UserProfile } from '../types/study';

test('offline sync queue compacts duplicate entity operations, preserves isNew flag, and merges with cloud tasks', () => {
  const baseTask = makeTask({
    id: 't_offline_1',
    title: 'Draft Physics Notes',
    completed: false,
    updatedAtMs: 1000,
    createdAtMs: 1000,
  });

  let queue: PendingSyncOp[] = [];
  queue = enqueueOpInList(queue, {
    kind: 'upsertTask',
    key: 'task:t_offline_1',
    entityId: 't_offline_1',
    updatedAtMs: 1000,
    payload: baseTask,
    isNew: true,
  });

  // Subsequent offline edit to same task should compact into 1 entry while preserving isNew
  const editedTask = { ...baseTask, completed: true, title: 'Finished Physics Notes', updatedAtMs: 2500 };
  queue = enqueueOpInList(queue, {
    kind: 'upsertTask',
    key: 'task:t_offline_1',
    entityId: 't_offline_1',
    updatedAtMs: 2500,
    payload: editedTask,
  });

  // Stale update should not overwrite newer queued mutation
  queue = enqueueOpInList(queue, {
    kind: 'upsertTask',
    key: 'task:t_offline_1',
    entityId: 't_offline_1',
    updatedAtMs: 1500,
    payload: { ...baseTask, title: 'Stale', updatedAtMs: 1500 },
  });

  assert.equal(queue.length, 1);
  assert.equal(queue[0].kind, 'upsertTask');
  if (queue[0].kind === 'upsertTask') {
    assert.equal(queue[0].isNew, true);
    assert.equal(queue[0].payload.title, 'Finished Physics Notes');
  }

  // Cloud snapshot still has older partner task + stale version of t_offline_1 -> offline mutation wins
  const partnerTask = makeTask({
    id: 't_partner_1',
    ownerId: 'partner_uid',
    title: 'Partner Revision',
    updatedAtMs: 2000,
    createdAtMs: 2000,
  });
  const staleCloudTask = { ...baseTask, title: 'Old Cloud Copy', updatedAtMs: 900 };
  const merged = mergeTasksWithPendingQueue([staleCloudTask, partnerTask], [], queue);
  assert.equal(merged.length, 2);
  assert.equal(merged.find((t) => t.id === 't_offline_1')?.title, 'Finished Physics Notes');
  assert.equal(merged.find((t) => t.id === 't_partner_1')?.title, 'Partner Revision');

  // Offline delete removes task even if stale cloud snapshot still has it
  const withDelete = enqueueOpInList(queue, {
    kind: 'deleteTask',
    key: 'task:t_offline_1',
    entityId: 't_offline_1',
    updatedAtMs: 3000,
  });
  const mergedAfterDelete = mergeTasksWithPendingQueue([staleCloudTask, partnerTask], [], withDelete);
  assert.deepEqual(
    mergedAfterDelete.map((t) => t.id),
    ['t_partner_1']
  );

  assert.equal(removeOpFromList(withDelete, 'task:t_offline_1').length, 0);
});

test('isPartnerCurrentlyOnline enforces isOnline flag and 120s heartbeat TTL', () => {
  const now = 1_700_000_000_000;
  const partnerBase: UserProfile = {
    uid: 'p1',
    displayName: 'Meera',
    bio: '',
    coupleCode: 'COUPLE-1234',
    dailyGoalTasks: 5,
    currentStreak: 2,
    longestStreak: 4,
    completionDates: [],
    totalFocusMinutes: 120,
    totalTasksCompleted: 10,
    isOnline: true,
    lastSeenMs: now - 30_000,
  };

  assert.equal(isPartnerCurrentlyOnline(partnerBase, now), true);
  assert.equal(isPartnerCurrentlyOnline({ ...partnerBase, isOnline: false }, now), false);
  assert.equal(isPartnerCurrentlyOnline({ ...partnerBase, lastSeenMs: now - 130_000 }, now), false);
  assert.equal(isPartnerCurrentlyOnline(null, now), false);
});

test('computeCallRemainingSeconds and formatGoogleAuthError return accurate values', () => {
  const now = 1_700_000_000_000;
  assert.equal(
    computeCallRemainingSeconds({ status: 'ringing', durationSeconds: 900, endsAtMs: 0 }, now),
    900
  );
  assert.equal(
    computeCallRemainingSeconds({ status: 'active', durationSeconds: 900, endsAtMs: now + 45_200 }, now),
    46
  );
  assert.equal(
    computeCallRemainingSeconds({ status: 'ended', durationSeconds: 900, endsAtMs: now + 45_200 }, now),
    0
  );

  const authMsg = formatGoogleAuthError(
    new Error('Firebase: Error (auth/unauthorized-domain).'),
    'duostudy.github.io'
  );
  assert.match(authMsg, /duostudy\.github\.io/);
  assert.match(authMsg, /green-climate-b4cnq/);
  assert.match(authMsg, /Authorized domains/);
});

