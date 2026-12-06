// Business rules for the Progress Tracker (Teacher Dashboard).
// Turns a student's activity results into a progress summary: totals, per-activity progress,
// which assigned activities are not started yet, and the latest results.
// No Express and no database code: data comes only from the repositories it is given.
const defaultConfig = require('../../config/dashboardConfig');

const ok = (data) => ({ ok: true, data });
const fail = (status, error) => ({ ok: false, status, error });

// When the result happened, in milliseconds. Results sent through offline sync may have no
// timestamp, so the time the server received them is used instead. Returns null if unknown.
function resultTime(result) {
  const value = result.timestamp ?? result.receivedAt;
  if (value === undefined || value === null) return null;
  const ms = typeof value === 'number' ? value : Date.parse(value);
  return Number.isFinite(ms) ? ms : null;
}

const toIso = (ms) => (ms === null ? null : new Date(ms).toISOString());
const round2 = (n) => Math.round(n * 100) / 100;
const num = (n) => (Number.isFinite(n) ? n : 0);

// Pure function: builds the progress summary for one student from their results.
// Also used by the Report Generator to build class reports.
function summarizeProgress(student, results, config = defaultConfig) {
  const assigned = student.assignedActivities || [];
  const perActivity = new Map();
  const activityEntry = (activityId) => {
    if (!perActivity.has(activityId)) {
      perActivity.set(activityId, { activityId, plays: 0, correct: 0, attempts: 0, points: 0, lastPlayedAt: null });
    }
    return perActivity.get(activityId);
  };
  assigned.forEach(activityEntry); // assigned activities appear even before they are played

  let correct = 0, attempts = 0, points = 0, last = null;
  for (const r of results) {
    const entry = activityEntry(r.activityId);
    const time = resultTime(r);
    entry.plays += 1;
    entry.attempts += num(r.attempts);
    entry.points += num(r.points);
    if (r.correct === true) { entry.correct += 1; correct += 1; }
    if (time !== null && (entry.lastPlayedAt === null || time > entry.lastPlayedAt)) entry.lastPlayedAt = time;
    attempts += num(r.attempts);
    points += num(r.points);
    if (time !== null && (last === null || time > last)) last = time;
  }

  // Assigned activities first (in the teacher's order), then any others the child played.
  const others = [...perActivity.keys()].filter((id) => !assigned.includes(id)).sort();
  const activities = [...assigned, ...others].map((id) => {
    const e = perActivity.get(id);
    return { ...e, assigned: assigned.includes(id), lastPlayedAt: toIso(e.lastPlayedAt) };
  });

  const recent = [...results]
    .sort((a, b) => (resultTime(b) ?? 0) - (resultTime(a) ?? 0))
    .slice(0, config.progress.recentResultsLimit)
    .map((r) => ({
      id: r.id, activityId: r.activityId, correct: r.correct === true,
      attempts: num(r.attempts), points: num(r.points), at: toIso(resultTime(r)),
    }));

  return {
    studentId: student.id,
    name: student.name,
    classGroup: student.classGroup,
    difficultyLevel: student.difficultyLevel,
    totals: {
      results: results.length,
      correct,
      accuracy: results.length ? round2(correct / results.length) : null, // null = nothing played yet
      attempts,
      points,
      lastActivityAt: toIso(last),
    },
    assigned: {
      total: assigned.length,
      completed: assigned.filter((id) => perActivity.get(id).correct > 0).length,
      notStarted: assigned.filter((id) => perActivity.get(id).plays === 0),
    },
    activities,
    recent,
  };
}

// studentRepo = { get(id) }, resultRepo = { listByStudent(studentId) }
function createProgressService(studentRepo, resultRepo, config = defaultConfig) {
  return {
    getProgress(studentId) {
      const student = studentRepo.get(studentId);
      if (!student) return fail(404, 'student not found');
      return ok(summarizeProgress(student, resultRepo.listByStudent(studentId), config));
    },
  };
}

module.exports = { createProgressService, summarizeProgress, resultTime };
