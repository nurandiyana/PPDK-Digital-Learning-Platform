// Business rules for the Report Generator (Teacher Dashboard).
// Builds class reports (one row per student) and individual reports for a date range.
// The per-student numbers are reused from the Progress Tracker (summarizeProgress), so
// progress and reports can never disagree and the calculation lives in one place.
// No Express and no database code: data comes only from the repositories it is given.

// The dashboard settings (time zone, limits...).
const defaultConfig = require('../../config/dashboardConfig');
// Reuse the progress calculation and the "when did this result happen" helper.
const { summarizeProgress, resultTime } = require('../progress/progressService');

// Every service function returns { ok: true, data } when it worked...
const ok = (data) => ({ ok: true, data });
// ...or { ok: false, status, error } when it did not (status is the HTTP status code to send).
const fail = (status, error) => ({ ok: false, status, error });
// Rounds a number to 2 decimal places, e.g. 0.6667 -> 0.67.
const round2 = (n) => Math.round(n * 100) / 100;

// Matches a plain date with no time, such as "2026-12-01".
const DATE_ONLY = /^\d{4}-\d{2}-\d{2}$/;
// One day in milliseconds (24 hours x 60 minutes x 60 seconds x 1000).
const DAY_MS = 24 * 60 * 60 * 1000;

// Reads a date from the URL. A plain date (2026-12-01) means midnight in the centre's local
// time (config.reports.utcOffsetMinutes); a full date-time is used as given. NaN if invalid.
function parseDate(value, config) {
  // Convert the text to milliseconds (a plain date is read as midnight UTC).
  const ms = Date.parse(value);
  // For a plain date, move back by the time zone offset so it means local midnight (8 hours earlier for Malaysia).
  return DATE_ONLY.test(value) ? ms - config.reports.utcOffsetMinutes * 60 * 1000 : ms;
}

// Reads the optional filters a teacher can choose. Returns { filters } or { error }.
// `to` given as a plain date (e.g. 2026-12-05) includes that whole day.
function parseFilters(query = {}, config = defaultConfig) {
  // Take the three filters out of the URL query.
  const { classGroup, from, to } = query;
  // Start with "no filter" for each (null = not set).
  const filters = { classGroup: null, from: null, to: null };
  // Each filter must be given at most once, as text (?from=a&from=b would give a list).
  for (const [key, value] of Object.entries({ classGroup, from, to })) {
    // Given but not text: reject.
    if (value !== undefined && typeof value !== 'string') return { error: `${key} must be given once, as text` };
  }
  // Class group filter, if given and not empty.
  if (classGroup !== undefined && classGroup !== '') {
    // Too long to be a real class group: reject.
    if (classGroup.length > config.student.classGroupMaxLength) return { error: 'classGroup is too long' };
    // Use it.
    filters.classGroup = classGroup;
  }
  // Start date, if given and not empty.
  if (from !== undefined && from !== '') {
    // Convert it to milliseconds.
    const ms = parseDate(from, config);
    // Not a real date: reject.
    if (!Number.isFinite(ms)) return { error: 'from must be a date, e.g. 2026-12-01' };
    // Use it.
    filters.from = ms;
  }
  // End date, if given and not empty.
  if (to !== undefined && to !== '') {
    // Convert it to milliseconds.
    const ms = parseDate(to, config);
    // Not a real date: reject.
    if (!Number.isFinite(ms)) return { error: 'to must be a date, e.g. 2026-12-31' };
    // A plain date covers the whole day, so the end is the last millisecond of that day.
    filters.to = DATE_ONLY.test(to) ? ms + DAY_MS - 1 : ms;
  }
  // The start must not be after the end.
  if (filters.from !== null && filters.to !== null && filters.from > filters.to) return { error: 'from must be before to' };
  // All good: give back the filters.
  return { filters };
}

// Keeps only results inside the date range. With a range set, results with no known time are left out.
function inRange(result, { from, to }) {
  // No date range: every result counts.
  if (from === null && to === null) return true;
  // When the result happened.
  const time = resultTime(result);
  // Unknown time: cannot be placed in the range, so leave it out.
  if (time === null) return false;
  // It counts if it is not before the start and not after the end.
  return (from === null || time >= from) && (to === null || time <= to);
}

// Turns the filters back into readable text, so the report shows what it covers.
const describeFilters = ({ classGroup, from, to }) => ({
  classGroup,                                                   // the class group, or null
  from: from === null ? null : new Date(from).toISOString(),   // the start as date text, or null
  to: to === null ? null : new Date(to).toISOString(),         // the end as date text, or null
});

// Creates the report service.
// studentRepo = { list(), get(id) }, resultRepo = { list(), listByStudent(studentId) }
function createReportService(studentRepo, resultRepo, config = defaultConfig) {
  // The functions the routes can call.
  return {
    // One row per student in the class (or all students), plus class totals.
    classReport(query) {
      // Read the filters from the URL.
      const { filters, error } = parseFilters(query, config);
      // Bad filters: reject.
      if (error) return fail(400, error);

      // The students in the report.
      const students = studentRepo.list()
        // Keep only the chosen class group (or everyone if no class group was chosen).
        .filter((s) => filters.classGroup === null || s.classGroup === filters.classGroup)
        // Sort by name so the report is easy to read.
        .sort((a, b) => a.name.localeCompare(b.name));

      // Read all results once and group them by student, instead of one query per student.
      const byStudent = new Map();
      // Go through every result.
      for (const r of resultRepo.list()) {
        // Outside the date range: skip it.
        if (!inRange(r, filters)) continue;
        // First result for this student: start an empty list.
        if (!byStudent.has(r.studentId)) byStudent.set(r.studentId, []);
        // Add the result to the student's list.
        byStudent.get(r.studentId).push(r);
      }

      // Build one row per student.
      const rows = students.map((s) => {
        // Reuse the progress calculation for this student's results.
        const p = summarizeProgress(s, byStudent.get(s.id) || [], config);
        // Keep the fields a class report needs.
        return {
          studentId: p.studentId,                             // whose row this is
          name: p.name,                                       // the student's name
          classGroup: p.classGroup,                           // the class group
          difficultyLevel: p.difficultyLevel,                 // the current level
          ...p.totals,                                        // results, correct, accuracy, attempts, points, lastActivityAt
          assignedTotal: p.assigned.total,                    // how many activities are assigned
          assignedCompleted: p.assigned.completed,            // how many assigned ones were done correctly
          assignedNotStarted: p.assigned.notStarted.length,   // how many assigned ones were never played
        };
      });

      // Total results across the class.
      const results = rows.reduce((sum, r) => sum + r.results, 0);
      // Total correct results across the class.
      const correct = rows.reduce((sum, r) => sum + r.correct, 0);
      // Send the full class report.
      return ok({
        type: 'class',                                     // which kind of report this is
        generatedAt: new Date().toISOString(),             // when it was made
        filters: describeFilters(filters),                 // what it covers
        summary: {
          students: rows.length,                           // how many students are in the report
          activeStudents: rows.filter((r) => r.results > 0).length, // how many played at least once
          results,                                         // total results
          correct,                                         // total correct
          accuracy: results ? round2(correct / results) : null, // class accuracy (0-1); null = nothing played
          points: rows.reduce((sum, r) => sum + r.points, 0),   // total points
        },
        students: rows,                                    // the per-student rows
      });
    },

    // The progress summary of one student, limited to the chosen date range.
    studentReport(studentId, query) {
      // Look the student up.
      const student = studentRepo.get(studentId);
      // No such student: "not found".
      if (!student) return fail(404, 'student not found');
      // Read only the date filters (class group does not apply to one student).
      const { filters, error } = parseFilters({ from: query?.from, to: query?.to }, config);
      // Bad filters: reject.
      if (error) return fail(400, error);
      // The student's results inside the date range.
      const results = resultRepo.listByStudent(studentId).filter((r) => inRange(r, filters));
      // Send the report: the progress summary plus what it covers.
      return ok({
        type: 'student',                                   // which kind of report this is
        generatedAt: new Date().toISOString(),             // when it was made
        filters: describeFilters(filters),                 // what it covers
        ...summarizeProgress(student, results, config),    // the progress summary for these results
      });
    },
  };
}

// Make the service and the filter reader available to other files and tests.
module.exports = { createReportService, parseFilters };
