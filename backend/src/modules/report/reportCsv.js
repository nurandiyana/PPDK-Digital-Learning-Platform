// Turns reports into CSV files that teachers can open in Excel or Google Sheets.
// Each report's columns are listed once below: to add or rename a column, change only its list.

// Puts one value into a CSV cell safely.
// - Text with commas, quotes or line breaks is wrapped in quotes.
// - Text starting with = + - @ is prefixed with ' so a spreadsheet does not run it as a formula
//   (a student name typed as "=HYPERLINK(...)" would otherwise become a live formula).
function cell(value) {
  // Missing values become an empty cell.
  if (value === null || value === undefined) return '';
  // Numbers and true/false are safe as they are.
  if (typeof value === 'number' || typeof value === 'boolean') return String(value);
  // Everything else is treated as text.
  let text = String(value);
  // Text that a spreadsheet could run as a formula gets a ' in front, so it stays plain text.
  if (/^[=+\-@\t\r]/.test(text)) text = `'${text}`;
  // Text with a comma, quote or line break is wrapped in quotes, and quotes inside are doubled.
  return /[",\r\n]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
}

// Builds the whole CSV text: a header line, then one line per row.
function toCsv(columns, rows) {
  // The first line holds the column headers.
  const lines = [columns.map((c) => cell(c.header)).join(',')];
  // Each row becomes one line, with its values in column order.
  for (const row of rows) lines.push(columns.map((c) => cell(c.value(row))).join(','));
  // Lines are joined with Windows-style line breaks, which Excel reads best.
  return lines.join('\r\n') + '\r\n';
}

// Turns accuracy (0-1) into a whole percentage (e.g. 0.67 -> 67), or empty if nothing was played.
const percent = (accuracy) => (accuracy === null ? '' : Math.round(accuracy * 100));

// The columns of the class report: a header and how to get the value from a student row.
const classColumns = [
  { header: 'Student', value: (r) => r.name },                              // student name
  { header: 'Class group', value: (r) => r.classGroup },                    // class group
  { header: 'Difficulty', value: (r) => r.difficultyLevel },                // difficulty level
  { header: 'Activities played', value: (r) => r.results },                 // number of results
  { header: 'Correct', value: (r) => r.correct },                           // number correct
  { header: 'Accuracy (%)', value: (r) => percent(r.accuracy) },            // percentage correct
  { header: 'Points', value: (r) => r.points },                             // points earned
  { header: 'Assigned', value: (r) => r.assignedTotal },                    // activities assigned
  { header: 'Assigned completed', value: (r) => r.assignedCompleted },      // assigned and done correctly
  { header: 'Assigned not started', value: (r) => r.assignedNotStarted },   // assigned but never played
  { header: 'Last activity', value: (r) => r.lastActivityAt },              // when last played
];

// The columns of the student report: one line per activity.
const studentColumns = [
  { header: 'Activity', value: (a) => a.activityId },                       // activity id
  { header: 'Assigned', value: (a) => (a.assigned ? 'yes' : 'no') },        // was it assigned
  { header: 'Times played', value: (a) => a.plays },                        // number of plays
  { header: 'Correct', value: (a) => a.correct },                           // number correct
  { header: 'Attempts', value: (a) => a.attempts },                         // total tries
  { header: 'Points', value: (a) => a.points },                             // points earned
  { header: 'Last played', value: (a) => a.lastPlayedAt },                  // when last played
];

// Class report -> CSV text (one line per student).
const classReportCsv = (report) => toCsv(classColumns, report.students);
// Student report -> CSV text (one line per activity).
const studentReportCsv = (report) => toCsv(studentColumns, report.activities);

// Make the functions available to other files and tests.
module.exports = { classReportCsv, studentReportCsv, toCsv, cell };
