// Evidence for Maintainability: the Progress Tracker only depends on two small repository
// interfaces (studentRepo.get, resultRepo.listByStudent), so it is tested here with plain
// in-memory data, without Express, a database, or the Learning Activity and Sync modules.

// Node's built-in test runner.
const test = require('node:test');
// Node's built-in assertions.
const assert = require('node:assert/strict');
// The code being tested.
const { createProgressService, summarizeProgress } = require('../backend/src/modules/progress/progressService');
// In-memory stores used instead of a database.
const { createMemoryStudentRepo } = require('../backend/src/repositories/memoryStudentRepo');
const { createMemoryResultRepo } = require('../backend/src/repositories/memoryResultRepo');
// The dashboard settings.
const dashboardConfig = require('../backend/src/config/dashboardConfig');

// One student with three assigned activities, used by every test.
const student = {
  id: 's1', name: 'Aina', classGroup: 'Morning', difficultyLevel: 'easy',
  assignedActivities: ['numeracy-counting', 'literacy-letters', 'cognitive-matching'],
};
// A counter so every result gets a different id.
let n = 0;
// Makes a result for student s1. A correct answer took 1 attempt, a wrong one 2.
const result = (activityId, correct, points, timestamp, extra = {}) => ({
  id: `r${++n}`, studentId: 's1', activityId, correct, attempts: correct ? 1 : 2, points, timestamp, ...extra,
});

// Builds a service with the student and the given results, and asks for s1's progress.
function setup(results) {
  // The service with in-memory stores.
  const service = createProgressService(createMemoryStudentRepo([student]), createMemoryResultRepo(results));
  // The progress of s1.
  return service.getProgress('s1');
}

test('a student with no results has an empty progress summary', () => {
  // No results at all.
  const res = setup([]);
  // It still works.
  assert.equal(res.ok, true);
  // Zero results.
  assert.equal(res.data.totals.results, 0);
  // Accuracy is null because nothing was played (not 0%).
  assert.equal(res.data.totals.accuracy, null);
  // Every assigned activity is "not started".
  assert.deepEqual(res.data.assigned.notStarted, student.assignedActivities);
  // All three assigned activities are listed anyway.
  assert.equal(res.data.activities.length, 3);
});

test('totals, accuracy and points are calculated from the results', () => {
  // Counting: one right, one wrong. Letters: one right.
  const res = setup([
    result('numeracy-counting', true, 10, '2026-12-01T09:00:00Z'),
    result('numeracy-counting', false, 0, '2026-12-01T09:05:00Z'),
    result('literacy-letters', true, 15, '2026-12-02T09:00:00Z'),
  ]);
  // Take out the parts to check.
  const { totals, assigned, activities } = res.data;
  // 3 results, 2 correct.
  assert.equal(totals.results, 3);
  assert.equal(totals.correct, 2);
  // 2 out of 3 = 0.67.
  assert.equal(totals.accuracy, 0.67);
  // 10 + 0 + 15 points.
  assert.equal(totals.points, 25);
  // 1 + 2 + 1 attempts.
  assert.equal(totals.attempts, 4);
  // The newest result was on 2 December.
  assert.equal(totals.lastActivityAt, '2026-12-02T09:00:00.000Z');
  // Two assigned activities were done correctly.
  assert.equal(assigned.completed, 2);
  // Matching was never played.
  assert.deepEqual(assigned.notStarted, ['cognitive-matching']);
  // The counting activity's own numbers.
  const counting = activities.find((a) => a.activityId === 'numeracy-counting');
  // Played twice, right once, 10 points.
  assert.deepEqual(
    { plays: counting.plays, correct: counting.correct, points: counting.points },
    { plays: 2, correct: 1, points: 10 },
  );
});

test('activities played but not assigned are still shown, after the assigned ones', () => {
  // A result for an activity the teacher did not assign.
  const res = setup([result('social-greetings', true, 5, '2026-12-01T09:00:00Z')]);
  // The activity ids in the order shown.
  const ids = res.data.activities.map((a) => a.activityId);
  // The assigned ones first, then the extra one.
  assert.deepEqual(ids, [...student.assignedActivities, 'social-greetings']);
  // The extra one is marked as not assigned.
  assert.equal(res.data.activities[3].assigned, false);
});

test('results synced from offline without a timestamp use the time they were received', () => {
  // The time the server received the result.
  const received = Date.parse('2026-12-03T10:00:00Z');
  // Shape the Sync module (Member 5) saves: no timestamp, but receivedAt and synced: true.
  const res = setup([result('numeracy-counting', true, 10, undefined, { receivedAt: received, synced: true })]);
  // The received time is used as the last activity time...
  assert.equal(res.data.totals.lastActivityAt, '2026-12-03T10:00:00.000Z');
  // ...and as the time of the recent result.
  assert.equal(res.data.recent[0].at, '2026-12-03T10:00:00.000Z');
});

test('recent results are newest first and limited by the config', () => {
  // One result per day for 15 days.
  const results = [];
  for (let day = 1; day <= 15; day++) {
    // Make the date text, e.g. "2026-11-01T09:00:00Z".
    results.push(result('numeracy-counting', true, 1, `2026-11-${String(day).padStart(2, '0')}T09:00:00Z`));
  }
  // Get the progress.
  const res = setup(results);
  // Only as many as the config allows (10).
  assert.equal(res.data.recent.length, dashboardConfig.progress.recentResultsLimit);
  // The newest (15 November) comes first.
  assert.equal(res.data.recent[0].at, '2026-11-15T09:00:00.000Z');

  // With a config that allows only 3, the same code shows 3.
  const smaller = { ...dashboardConfig, progress: { recentResultsLimit: 3 } };
  assert.equal(summarizeProgress(student, results, smaller).recent.length, 3);
});

test('an unknown student gets 404', () => {
  // A service with empty stores.
  const service = createProgressService(createMemoryStudentRepo(), createMemoryResultRepo());
  // Ask for a student that does not exist.
  const res = service.getProgress('nobody');
  // Not found.
  assert.equal(res.ok, false);
  assert.equal(res.status, 404);
});

test('any result store with listByStudent works, so the database can be swapped', () => {
  // A stand-in for a future database repository: only listByStudent is needed.
  const fakeDbRepo = { listByStudent: (id) => (id === 's1' ? [result('literacy-letters', true, 15, 1764666000000)] : []) };
  // The same service code, with the other store.
  const service = createProgressService(createMemoryStudentRepo([student]), fakeDbRepo);
  // It reads the result from the stand-in store.
  assert.equal(service.getProgress('s1').data.totals.points, 15);
});

test('rewards earned in Member 3 rounds are counted, and both result formats work together', () => {
  // Two finished rounds from Member 3 (with badges) and one synced result from Member 5 (no badges).
  const results = [
    { clientResultId: 'r1', studentId: 's1', activityId: 'numeracy-counting', completed: true, points: 60, badges: ['perfect-star'], finishedAt: '2026-12-01T01:00:00Z' },
    { clientResultId: 'r2', studentId: 's1', activityId: 'numeracy-counting', completed: true, points: 45, badges: ['never-give-up'], finishedAt: '2026-12-02T01:00:00Z' },
    { id: 'x1', studentId: 's1', activityId: 'numeracy-counting', correct: true, points: 10, timestamp: '2026-12-03T01:00:00Z' },
  ];
  // Build the summary.
  const p = summarizeProgress(student, results, dashboardConfig);
  // Each reward is counted once per round that earned it.
  assert.deepEqual(p.rewards, { 'perfect-star': 1, 'never-give-up': 1 });
  // All three results count as correct (Member 3's "completed" and Member 5's "correct").
  assert.equal(p.totals.correct, 3);
  // The newest result (the synced one) has no badges; the round before it has its badge.
  assert.deepEqual(p.recent.map((r) => r.badges), [[], ['never-give-up'], ['perfect-star']]);
  // Every reward Member 3 gives has a name for the teacher in the config.
  for (const badge of Object.keys(p.rewards)) assert.ok(dashboardConfig.progress.rewardNames[badge]);
});
