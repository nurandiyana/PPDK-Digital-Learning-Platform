// Evidence for Maintainability: the Progress Tracker only depends on two small repository
// interfaces (studentRepo.get, resultRepo.listByStudent), so it is tested here with plain
// in-memory data, without Express, a database, or the Learning Activity and Sync modules.
const test = require('node:test');
const assert = require('node:assert/strict');
const { createProgressService, summarizeProgress } = require('../backend/src/modules/progress/progressService');
const { createMemoryStudentRepo } = require('../backend/src/repositories/memoryStudentRepo');
const { createMemoryResultRepo } = require('../backend/src/repositories/memoryResultRepo');
const dashboardConfig = require('../backend/src/config/dashboardConfig');

const student = {
  id: 's1', name: 'Aina', classGroup: 'Morning', difficultyLevel: 'easy',
  assignedActivities: ['numeracy-counting', 'literacy-letters', 'cognitive-matching'],
};
let n = 0;
const result = (activityId, correct, points, timestamp, extra = {}) => ({
  id: `r${++n}`, studentId: 's1', activityId, correct, attempts: correct ? 1 : 2, points, timestamp, ...extra,
});

function setup(results) {
  const service = createProgressService(createMemoryStudentRepo([student]), createMemoryResultRepo(results));
  return service.getProgress('s1');
}

test('a student with no results has an empty progress summary', () => {
  const res = setup([]);
  assert.equal(res.ok, true);
  assert.equal(res.data.totals.results, 0);
  assert.equal(res.data.totals.accuracy, null);
  assert.deepEqual(res.data.assigned.notStarted, student.assignedActivities);
  assert.equal(res.data.activities.length, 3);
});

test('totals, accuracy and points are calculated from the results', () => {
  const res = setup([
    result('numeracy-counting', true, 10, '2026-12-01T09:00:00Z'),
    result('numeracy-counting', false, 0, '2026-12-01T09:05:00Z'),
    result('literacy-letters', true, 15, '2026-12-02T09:00:00Z'),
  ]);
  const { totals, assigned, activities } = res.data;
  assert.equal(totals.results, 3);
  assert.equal(totals.correct, 2);
  assert.equal(totals.accuracy, 0.67);
  assert.equal(totals.points, 25);
  assert.equal(totals.attempts, 4);
  assert.equal(totals.lastActivityAt, '2026-12-02T09:00:00.000Z');
  assert.equal(assigned.completed, 2);
  assert.deepEqual(assigned.notStarted, ['cognitive-matching']);
  const counting = activities.find((a) => a.activityId === 'numeracy-counting');
  assert.deepEqual(
    { plays: counting.plays, correct: counting.correct, points: counting.points },
    { plays: 2, correct: 1, points: 10 },
  );
});

test('activities played but not assigned are still shown, after the assigned ones', () => {
  const res = setup([result('social-greetings', true, 5, '2026-12-01T09:00:00Z')]);
  const ids = res.data.activities.map((a) => a.activityId);
  assert.deepEqual(ids, [...student.assignedActivities, 'social-greetings']);
  assert.equal(res.data.activities[3].assigned, false);
});

test('results synced from offline without a timestamp use the time they were received', () => {
  // Shape the Sync module (Member 5) saves: no timestamp, but receivedAt and synced: true.
  const received = Date.parse('2026-12-03T10:00:00Z');
  const res = setup([result('numeracy-counting', true, 10, undefined, { receivedAt: received, synced: true })]);
  assert.equal(res.data.totals.lastActivityAt, '2026-12-03T10:00:00.000Z');
  assert.equal(res.data.recent[0].at, '2026-12-03T10:00:00.000Z');
});

test('recent results are newest first and limited by the config', () => {
  const results = [];
  for (let day = 1; day <= 15; day++) {
    results.push(result('numeracy-counting', true, 1, `2026-11-${String(day).padStart(2, '0')}T09:00:00Z`));
  }
  const res = setup(results);
  assert.equal(res.data.recent.length, dashboardConfig.progress.recentResultsLimit);
  assert.equal(res.data.recent[0].at, '2026-11-15T09:00:00.000Z');

  const smaller = { ...dashboardConfig, progress: { recentResultsLimit: 3 } };
  assert.equal(summarizeProgress(student, results, smaller).recent.length, 3);
});

test('an unknown student gets 404', () => {
  const service = createProgressService(createMemoryStudentRepo(), createMemoryResultRepo());
  const res = service.getProgress('nobody');
  assert.equal(res.ok, false);
  assert.equal(res.status, 404);
});

test('any result store with listByStudent works, so the database can be swapped', () => {
  // A stand-in for a future database repository: only listByStudent is needed.
  const fakeDbRepo = { listByStudent: (id) => (id === 's1' ? [result('literacy-letters', true, 15, 1764666000000)] : []) };
  const service = createProgressService(createMemoryStudentRepo([student]), fakeDbRepo);
  assert.equal(service.getProgress('s1').data.totals.points, 15);
});
