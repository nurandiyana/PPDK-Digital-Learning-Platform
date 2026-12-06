// Turns reports into CSV files that teachers can open in Excel or Google Sheets.
// Each report's columns are listed once below: to add or rename a column, change only its list.

// Puts one value into a CSV cell safely.
// - Text with commas, quotes or line breaks is wrapped in quotes.
// - Text starting with = + - @ is prefixed with ' so a spreadsheet does not run it as a formula
//   (a student name typed as "=HYPERLINK(...)" would otherwise become a live formula).
function cell(value) {
  if (value === null || value === undefined) return '';
  if (typeof value === 'number' || typeof value === 'boolean') return String(value);
  let text = String(value);
  if (/^[=+\-@\t\r]/.test(text)) text = `'${text}`;
  return /[",\r\n]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
}

function toCsv(columns, rows) {
  const lines = [columns.map((c) => cell(c.header)).join(',')];
  for (const row of rows) lines.push(columns.map((c) => cell(c.value(row))).join(','));
  return lines.join('\r\n') + '\r\n';
}

const percent = (accuracy) => (accuracy === null ? '' : Math.round(accuracy * 100));

const classColumns = [
  { header: 'Student', value: (r) => r.name },
  { header: 'Class group', value: (r) => r.classGroup },
  { header: 'Difficulty', value: (r) => r.difficultyLevel },
  { header: 'Activities played', value: (r) => r.results },
  { header: 'Correct', value: (r) => r.correct },
  { header: 'Accuracy (%)', value: (r) => percent(r.accuracy) },
  { header: 'Points', value: (r) => r.points },
  { header: 'Assigned', value: (r) => r.assignedTotal },
  { header: 'Assigned completed', value: (r) => r.assignedCompleted },
  { header: 'Assigned not started', value: (r) => r.assignedNotStarted },
  { header: 'Last activity', value: (r) => r.lastActivityAt },
];

const studentColumns = [
  { header: 'Activity', value: (a) => a.activityId },
  { header: 'Assigned', value: (a) => (a.assigned ? 'yes' : 'no') },
  { header: 'Times played', value: (a) => a.plays },
  { header: 'Correct', value: (a) => a.correct },
  { header: 'Attempts', value: (a) => a.attempts },
  { header: 'Points', value: (a) => a.points },
  { header: 'Last played', value: (a) => a.lastPlayedAt },
];

const classReportCsv = (report) => toCsv(classColumns, report.students);
const studentReportCsv = (report) => toCsv(studentColumns, report.activities);

module.exports = { classReportCsv, studentReportCsv, toCsv, cell };
