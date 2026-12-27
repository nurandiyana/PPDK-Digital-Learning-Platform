// Business rules for the Progress Tracker (Teacher Dashboard).
// Turns a student's activity results into a progress summary: totals, per-activity progress,
// which assigned activities are not started yet, and the latest results.
// No Express and no database code: data comes only from the repositories it is given.

// The dashboard settings (e.g. how many recent results to show).
const defaultConfig = require('../../config/dashboardConfig');

// Every service function returns { ok: true, data } when it worked...
const ok = (data) => ({ ok: true, data });
// ...or { ok: false, status, error } when it did not (status is the HTTP status code to send).
const fail = (status, error) => ({ ok: false, status, error });

// Results come in the team's two formats (see repositories/memoryResultRepo.js):
// Member 5's synced results have id, correct and timestamp; Member 3's finished rounds have
// clientResultId, completed and finishedAt. The three helpers below read either format.

// When the result happened, in milliseconds. Uses the device's time (timestamp or finishedAt),
// or else the time the server received it. Returns null if unknown.
function resultTime(result) {
  // The first time that is there (?? means "if missing, use the next one").
  const value = result.timestamp ?? result.finishedAt ?? result.receivedAt;
  // Neither is there: the time is unknown.
  if (value === undefined || value === null) return null;
  // Numbers are already milliseconds; text such as "2026-12-01T09:00:00Z" is converted.
  const ms = typeof value === 'number' ? value : Date.parse(value);
  // If the conversion failed (not a real date), treat the time as unknown.
  return Number.isFinite(ms) ? ms : null;
}

// Was the result right? Member 5's format says so in "correct"; for Member 3's rounds it means
// the child finished every question ("completed").
const isCorrect = (result) => (typeof result.correct === 'boolean' ? result.correct : result.completed === true);

// The result's id in either format.
const resultId = (result) => result.id ?? result.clientResultId;
// The rewards (badges) a result earned: Member 3's rounds list them; other results have none.
const badgesOf = (result) => (Array.isArray(result.badges) ? result.badges.filter((b) => typeof b === 'string') : []);

// Turns milliseconds into readable date text such as "2026-12-01T09:00:00.000Z" (null stays null).
const toIso = (ms) => (ms === null ? null : new Date(ms).toISOString());
// Rounds a number to 2 decimal places, e.g. 0.6667 -> 0.67.
const round2 = (n) => Math.round(n * 100) / 100;
// Uses the number if it is a real number, otherwise 0 (protects the totals from bad data).
const num = (n) => (Number.isFinite(n) ? n : 0);

// Pure function: builds the progress summary for one student from their results.
// Also used by the Report Generator to build class reports.
function summarizeProgress(student, results, config = defaultConfig) {
  // The activities the teacher assigned (an empty list if none).
  const assigned = student.assignedActivities || [];
  // One entry per activity, kept under the activity id.
  const perActivity = new Map();
  // Gets the entry for an activity, creating an empty one the first time it is needed.
  const activityEntry = (activityId) => {
    // Not seen before: create an entry with everything at zero.
    if (!perActivity.has(activityId)) {
      // Each entry counts plays, correct answers, attempts, points and the last time played.
      perActivity.set(activityId, { activityId, plays: 0, correct: 0, attempts: 0, points: 0, lastPlayedAt: null });
    }
    // Give back the entry.
    return perActivity.get(activityId);
  };
  // Create entries for assigned activities first, so they appear even before they are played.
  assigned.forEach(activityEntry);

  // Running totals across all results (let = these values change in the loop).
  let correct = 0, attempts = 0, points = 0, last = null;
  // How many times each reward (badge) was earned, e.g. { 'perfect-star': 2 }.
  const rewards = {};
  // Go through every result once.
  for (const r of results) {
    // The entry for this result's activity.
    const entry = activityEntry(r.activityId);
    // When this result happened (or null if unknown).
    const time = resultTime(r);
    // One more play of this activity.
    entry.plays += 1;
    // Add this result's attempts to the activity.
    entry.attempts += num(r.attempts);
    // Add this result's points to the activity.
    entry.points += num(r.points);
    // A correct answer counts for the activity and for the totals.
    if (isCorrect(r)) { entry.correct += 1; correct += 1; }
    // Remember the newest time this activity was played.
    if (time !== null && (entry.lastPlayedAt === null || time > entry.lastPlayedAt)) entry.lastPlayedAt = time;
    // Add to the total attempts.
    attempts += num(r.attempts);
    // Add to the total points.
    points += num(r.points);
    // Count each reward this result earned (Member 3's results list them in "badges").
    for (const badge of badgesOf(r)) rewards[badge] = (rewards[badge] || 0) + 1;
    // Remember the newest time of any activity.
    if (time !== null && (last === null || time > last)) last = time;
  }

  // Activities the child played that were not assigned, sorted by id.
  const others = [...perActivity.keys()].filter((id) => !assigned.includes(id)).sort();
  // Assigned activities first (in the teacher's order), then the others.
  const activities = [...assigned, ...others].map((id) => {
    // The counted entry for this activity.
    const e = perActivity.get(id);
    // Add whether it was assigned, and turn the last-played time into readable text.
    return { ...e, assigned: assigned.includes(id), lastPlayedAt: toIso(e.lastPlayedAt) };
  });

  // The latest results, newest first.
  const recent = [...results]
    // Sort by time, newest first (unknown times count as 0, so they go last).
    .sort((a, b) => (resultTime(b) ?? 0) - (resultTime(a) ?? 0))
    // Keep only as many as the config says.
    .slice(0, config.progress.recentResultsLimit)
    // Keep only the fields the teacher needs, with safe values.
    .map((r) => ({
      id: resultId(r), activityId: r.activityId, correct: isCorrect(r), level: r.level ?? null,
      attempts: num(r.attempts), points: num(r.points), badges: badgesOf(r), at: toIso(resultTime(r)),
    }));

  // The full progress summary.
  return {
    studentId: student.id,                  // whose progress this is
    name: student.name,                     // the student's name
    classGroup: student.classGroup,         // the student's class group
    difficultyLevel: student.difficultyLevel, // the student's current level
    totals: {
      results: results.length,              // how many results there are
      correct,                              // how many were correct
      accuracy: results.length ? round2(correct / results.length) : null, // share correct (0-1); null = nothing played yet
      attempts,                             // total tries
      points,                               // total points earned
      lastActivityAt: toIso(last),          // when the student last played
    },
    assigned: {
      total: assigned.length,               // how many activities are assigned
      completed: assigned.filter((id) => perActivity.get(id).correct > 0).length, // assigned ones answered correctly at least once
      notStarted: assigned.filter((id) => perActivity.get(id).plays === 0),        // assigned ones never played
    },
    rewards,                                // how many times each reward was earned
    activities,                             // the per-activity progress list
    recent,                                 // the latest results
  };
}

// Creates the progress service.
// studentRepo = { get(id) }, resultRepo = { listByStudent(studentId) }
function createProgressService(studentRepo, resultRepo, config = defaultConfig) {
  // The functions the routes can call.
  return {
    // Builds the progress summary for one student.
    getProgress(studentId) {
      // Look the student up.
      const student = studentRepo.get(studentId);
      // No such student: "not found".
      if (!student) return fail(404, 'student not found');
      // Get the student's results and build the summary.
      return ok(summarizeProgress(student, resultRepo.listByStudent(studentId), config));
    },
  };
}

// Make the service and the helpers available to other files (reports) and tests.
module.exports = { createProgressService, summarizeProgress, resultTime, isCorrect, resultId };
