// Business rules for the Report Generator (Teacher Dashboard).
// Builds class reports (one row per student) and individual reports for a date range.
// The per-student numbers are reused from the Progress Tracker (summarizeProgress), so
// progress and reports can never disagree and the calculation lives in one place.
// No Express and no database code: data comes only from the repositories it is given.
const defaultConfig = require('../../config/dashboardConfig');
const { summarizeProgress, resultTime } = require('../progress/progressService');

const ok = (data) => ({ ok: true, data });
const fail = (status, error) => ({ ok: false, status, error });
const round2 = (n) => Math.round(n * 100) / 100;

const DATE_ONLY = /^\d{4}-\d{2}-\d{2}$/;
const DAY_MS = 24 * 60 * 60 * 1000;

// Reads a date from the URL. A plain date (2026-12-01) means midnight in the centre's local
// time (config.reports.utcOffsetMinutes); a full date-time is used as given. NaN if invalid.
function parseDate(value, config) {
  const ms = Date.parse(value);
  return DATE_ONLY.test(value) ? ms - config.reports.utcOffsetMinutes * 60 * 1000 : ms;
}

// Reads the optional filters a teacher can choose. Returns { filters } or { error }.
// `to` given as a plain date (e.g. 2026-12-05) includes that whole day.
function parseFilters(query = {}, config = defaultConfig) {
  const { classGroup, from, to } = query;
  const filters = { classGroup: null, from: null, to: null };
  for (const [key, value] of Object.entries({ classGroup, from, to })) {
    if (value !== undefined && typeof value !== 'string') return { error: `${key} must be given once, as text` };
  }
  if (classGroup !== undefined && classGroup !== '') {
    if (classGroup.length > config.student.classGroupMaxLength) return { error: 'classGroup is too long' };
    filters.classGroup = classGroup;
  }
  if (from !== undefined && from !== '') {
    const ms = parseDate(from, config);
    if (!Number.isFinite(ms)) return { error: 'from must be a date, e.g. 2026-12-01' };
    filters.from = ms;
  }
  if (to !== undefined && to !== '') {
    const ms = parseDate(to, config);
    if (!Number.isFinite(ms)) return { error: 'to must be a date, e.g. 2026-12-31' };
    filters.to = DATE_ONLY.test(to) ? ms + DAY_MS - 1 : ms;
  }
  if (filters.from !== null && filters.to !== null && filters.from > filters.to) return { error: 'from must be before to' };
  return { filters };
}

// Keeps only results inside the date range. With a range set, results with no known time are left out.
function inRange(result, { from, to }) {
  if (from === null && to === null) return true;
  const time = resultTime(result);
  if (time === null) return false;
  return (from === null || time >= from) && (to === null || time <= to);
}

const describeFilters = ({ classGroup, from, to }) => ({
  classGroup,
  from: from === null ? null : new Date(from).toISOString(),
  to: to === null ? null : new Date(to).toISOString(),
});

// studentRepo = { list(), get(id) }, resultRepo = { list(), listByStudent(studentId) }
function createReportService(studentRepo, resultRepo, config = defaultConfig) {
  return {
    // One row per student in the class (or all students), plus class totals.
    classReport(query) {
      const { filters, error } = parseFilters(query, config);
      if (error) return fail(400, error);

      const students = studentRepo.list()
        .filter((s) => filters.classGroup === null || s.classGroup === filters.classGroup)
        .sort((a, b) => a.name.localeCompare(b.name));

      // Read all results once and group them by student, instead of one query per student.
      const byStudent = new Map();
      for (const r of resultRepo.list()) {
        if (!inRange(r, filters)) continue;
        if (!byStudent.has(r.studentId)) byStudent.set(r.studentId, []);
        byStudent.get(r.studentId).push(r);
      }

      const rows = students.map((s) => {
        const p = summarizeProgress(s, byStudent.get(s.id) || [], config);
        return {
          studentId: p.studentId,
          name: p.name,
          classGroup: p.classGroup,
          difficultyLevel: p.difficultyLevel,
          ...p.totals,
          assignedTotal: p.assigned.total,
          assignedCompleted: p.assigned.completed,
          assignedNotStarted: p.assigned.notStarted.length,
        };
      });

      const results = rows.reduce((sum, r) => sum + r.results, 0);
      const correct = rows.reduce((sum, r) => sum + r.correct, 0);
      return ok({
        type: 'class',
        generatedAt: new Date().toISOString(),
        filters: describeFilters(filters),
        summary: {
          students: rows.length,
          activeStudents: rows.filter((r) => r.results > 0).length,
          results,
          correct,
          accuracy: results ? round2(correct / results) : null,
          points: rows.reduce((sum, r) => sum + r.points, 0),
        },
        students: rows,
      });
    },

    // The progress summary of one student, limited to the chosen date range.
    studentReport(studentId, query) {
      const student = studentRepo.get(studentId);
      if (!student) return fail(404, 'student not found');
      const { filters, error } = parseFilters({ from: query?.from, to: query?.to }, config);
      if (error) return fail(400, error);
      const results = resultRepo.listByStudent(studentId).filter((r) => inRange(r, filters));
      return ok({
        type: 'student',
        generatedAt: new Date().toISOString(),
        filters: describeFilters(filters),
        ...summarizeProgress(student, results, config),
      });
    },
  };
}

module.exports = { createReportService, parseFilters };
