// Teacher Dashboard page (Member 4): manage students, assign activities and difficulty,
// adjust sensory settings, track progress and view or download class reports.
// The page only shows data and sends changes; every rule is checked by the server.

// The function that talks to the server, and the address helpers.
import { api, apiUrl, queryString } from '../../services/apiClient.js';
// The shared page helpers.
import { el, replace, showMessage, withFeedback, formatDate, percent, label, select, table, stat, setupNavigation } from '../../shared/ui.js';

// The dashboard settings from the server (difficulty levels, sensory settings...).
let settings;
// The list of students from the server.
let students = [];
// The id of the student being shown on the right (null = none).
let selectedId = null;
// Which tab of the student panel is open.
let panelTab = 'profile';
// Whether the class report has been loaded once already.
let reportLoaded = false;

// Short names for the parts of the page used often.
const studentList = document.getElementById('student-list');
const studentPanel = document.getElementById('student-panel');
const reportForm = document.getElementById('report-form');
const reportOutput = document.getElementById('report-output');
const reportMessage = document.getElementById('report-message');

// Turns a setting name such as "colourTheme" into "Colour theme".
function settingName(key) {
  // Put a space before each capital letter, then make it all lowercase.
  const words = key.replace(/([A-Z])/g, ' $1').toLowerCase();
  // Make the first letter a capital.
  return words.charAt(0).toUpperCase() + words.slice(1);
}

// ---------- Students ----------

// Loads the students from the server and redraws the list.
async function loadStudents() {
  // Ask the server for every student.
  students = await api('GET', '/students');
  // Sort them by name.
  students.sort((a, b) => a.name.localeCompare(b.name));
  // Redraw the list.
  renderStudentList();
}

// Draws the student list on the left.
function renderStudentList() {
  // No students yet: show a hint.
  if (students.length === 0) return replace(studentList, el('li', { class: 'empty' }, 'No students yet. Add one below.'));
  // One button per student, showing the name, class group and difficulty.
  replace(studentList, students.map((s) => el('li', {},
    el('button', { type: 'button', 'aria-current': s.id === selectedId ? 'true' : 'false', onclick: () => selectStudent(s.id) },
      s.name,
      el('small', {}, `${s.classGroup || 'No class group'} · ${label(s.difficultyLevel)}`)))));
}

// Shows one student on the right.
function selectStudent(id) {
  // Remember which student is chosen.
  selectedId = id;
  // Redraw the list so the chosen student is highlighted.
  renderStudentList();
  // Draw the student's panel.
  renderPanel();
}

// Draws the chosen student's panel: name, tabs, and the open tab.
function renderPanel() {
  // Find the chosen student.
  const student = students.find((s) => s.id === selectedId);
  // None chosen: show a hint.
  if (!student) return replace(studentPanel, el('p', { class: 'empty' }, 'Choose a student from the list.'));
  // The three tabs: their id and the text on the button.
  const tabs = [['profile', 'Profile & activities'], ['sensory', 'Sensory settings'], ['progress', 'Progress']];
  // The box where the open tab is drawn.
  const body = el('div', { role: 'tabpanel' });
  // Draw the header, the tab buttons and the box.
  replace(studentPanel,
    el('h2', {}, student.name),
    el('div', { class: 'tabs', role: 'tablist' }, tabs.map(([id, text]) =>
      // Clicking a tab remembers it and redraws the panel.
      el('button', { type: 'button', role: 'tab', 'aria-selected': id === panelTab ? 'true' : 'false', onclick: () => { panelTab = id; renderPanel(); } }, text))),
    body);
  // Draw the open tab inside the box.
  if (panelTab === 'profile') renderProfile(student, body);
  if (panelTab === 'sensory') renderSensory(student, body);
  if (panelTab === 'progress') renderProgress(student, body);
}

// Saves a changed student into the list and redraws the list.
function updateStudentInList(updated) {
  // Replace the old copy with the new one.
  students = students.map((s) => (s.id === updated.id ? updated : s));
  // Redraw the list (the name or class group may have changed).
  renderStudentList();
}

// Tab 1: name, class group, difficulty level and assigned activities.
function renderProfile(student, box) {
  // Where "Saved" or errors are shown.
  const message = el('p', { class: 'message' });
  // The activity ids, one per line, for the text box.
  const activitiesText = student.assignedActivities.join('\n');
  // The text box for assigned activities (filled with the current ones).
  const activitiesBox = el('textarea', { name: 'assignedActivities', rows: 5, 'aria-describedby': 'activities-hint' });
  activitiesBox.value = activitiesText;
  // The form.
  const form = el('form', {},
    el('div', { class: 'form-grid' },
      el('label', {}, 'Name', el('input', { name: 'name', required: true, maxlength: settings.student.nameMaxLength, value: student.name })),
      el('label', {}, 'Class group', el('input', { name: 'classGroup', maxlength: settings.student.classGroupMaxLength, value: student.classGroup })),
      // The difficulty dropdown is built from the levels in the config.
      el('label', {}, 'Difficulty level', select(settings.difficultyLevels, student.difficultyLevel, { name: 'difficultyLevel' }))),
    el('h3', {}, 'Assigned activities'),
    el('label', {}, 'Activity ids, one per line', activitiesBox),
    el('p', { id: 'activities-hint', class: 'hint' }, 'Use the activity ids from the Learning Activities module, e.g. numeracy-counting.'),
    el('div', { class: 'actions' }, el('button', { type: 'submit' }, 'Save profile'), message));
  // When the form is sent...
  form.addEventListener('submit', (event) => {
    // ...stop the browser reloading the page...
    event.preventDefault();
    // ...read the form...
    const data = new FormData(form);
    // ...and save it, showing "Saved" or the error.
    withFeedback(message, async () => {
      // Send the changes to the server.
      const updated = await api('PUT', `/students/${student.id}`, {
        name: data.get('name'),
        classGroup: data.get('classGroup'),
        difficultyLevel: data.get('difficultyLevel'),
        // Split the text box into ids (by line or comma), trim spaces and drop empty lines.
        assignedActivities: data.get('assignedActivities').split(/[\n,]/).map((id) => id.trim()).filter(Boolean),
      });
      // Keep the saved copy in the list.
      updateStudentInList(updated);
      // Show the activity list as the server saved it (e.g. with repeats removed).
      activitiesBox.value = updated.assignedActivities.join('\n');
    }, 'Profile saved.');
  });
  // Put the form on the page.
  replace(box, form);
}

// Tab 2: sensory settings. The form is built from the settings in the config,
// so a new setting added there appears here without changing this file.
function renderSensory(student, box) {
  // Where "Saved" or errors are shown.
  const message = el('p', { class: 'message' });
  // Functions that read each control's current value, by setting name.
  const readers = {};
  // One control per setting.
  const controls = Object.entries(settings.sensorySettings).map(([key, rule]) => {
    // The student's current value for this setting.
    const value = student.sensory[key];
    // On/off setting: a checkbox.
    if (rule.type === 'boolean') {
      // The checkbox, ticked if the setting is on.
      const checkbox = el('input', { type: 'checkbox', checked: value === true });
      // Reading it gives true or false.
      readers[key] = () => checkbox.checked;
      // The checkbox with its label.
      return el('label', { class: 'inline' }, checkbox, settingName(key));
    }
    // Number setting: a slider with the value shown next to it.
    if (rule.type === 'number') {
      // The slider, from the config's minimum to maximum.
      const slider = el('input', { type: 'range', min: rule.min, max: rule.max, step: 0.1, value });
      // Shows the number while sliding.
      const shown = el('output', {}, String(value));
      // Update the shown number when the slider moves.
      slider.addEventListener('input', () => { shown.textContent = slider.value; });
      // Reading it gives a number.
      readers[key] = () => Number(slider.value);
      // The slider with its label and number.
      return el('label', {}, settingName(key), el('span', {}, slider, ' ', shown));
    }
    // Choice setting: a dropdown with the options from the config.
    const dropdown = select(rule.options, value);
    // Reading it gives the chosen option.
    readers[key] = () => dropdown.value;
    // The dropdown with its label.
    return el('label', {}, settingName(key), dropdown);
  });
  // The form with all the controls and a Save button.
  const form = el('form', {},
    el('p', { class: 'hint' }, 'These settings change how the child interface looks and sounds for this student.'),
    el('div', { class: 'form-grid' }, controls),
    el('div', { class: 'actions' }, el('button', { type: 'submit' }, 'Save sensory settings'), message));
  // When the form is sent...
  form.addEventListener('submit', (event) => {
    // ...stop the browser reloading the page...
    event.preventDefault();
    // ...collect every setting's value...
    const changes = Object.fromEntries(Object.entries(readers).map(([key, read]) => [key, read()]));
    // ...and save them, showing "Saved" or the error.
    withFeedback(message, async () => {
      // Send them to the server; it answers with the saved settings.
      const sensory = await api('PUT', `/students/${student.id}/sensory`, changes);
      // Keep the saved settings in the list.
      updateStudentInList({ ...student, sensory });
    }, 'Sensory settings saved.');
  });
  // Put the form on the page.
  replace(box, form);
}

// Tab 3: progress, loaded fresh from the server each time the tab opens.
async function renderProgress(student, box) {
  // Show that it is loading.
  replace(box, el('p', { class: 'hint' }, 'Loading progress…'));
  // Try to load it.
  try {
    // Ask the server for this student's progress.
    const p = await api('GET', `/progress/${student.id}`);
    // Draw it.
    replace(box,
      // The main numbers.
      el('div', { class: 'stats' },
        stat('Activities played', p.totals.results),
        stat('Accuracy', percent(p.totals.accuracy)),
        stat('Points', p.totals.points),
        stat('Last activity', formatDate(p.totals.lastActivityAt))),
      // How the assigned activities are going.
      el('p', {}, `${p.assigned.completed} of ${p.assigned.total} assigned activities completed.`,
        p.assigned.notStarted.length ? ` Not started yet: ${p.assigned.notStarted.join(', ')}.` : ''),
      // One row per activity.
      el('h3', {}, 'By activity'),
      el('div', { class: 'table-wrap' }, table([
        { header: 'Activity', cell: (a) => a.activityId },
        { header: 'Assigned', cell: (a) => (a.assigned ? 'Yes' : 'No') },
        { header: 'Times played', cell: (a) => a.plays },
        { header: 'Correct', cell: (a) => a.correct },
        { header: 'Points', cell: (a) => a.points },
        { header: 'Last played', cell: (a) => formatDate(a.lastPlayedAt) },
      ], p.activities, 'No activities assigned or played yet.')),
      // The latest results.
      el('h3', {}, 'Latest results'),
      el('div', { class: 'table-wrap' }, table([
        { header: 'When', cell: (r) => formatDate(r.at) },
        { header: 'Activity', cell: (r) => r.activityId },
        { header: 'Result', cell: (r) => (r.correct ? 'Correct' : 'Not yet') },
        { header: 'Attempts', cell: (r) => r.attempts },
        { header: 'Points', cell: (r) => r.points },
      ], p.recent, 'No results yet.')),
      // A link to download this student's report as a spreadsheet.
      el('div', { class: 'actions' },
        el('a', { class: 'button secondary', href: apiUrl(`/reports/students/${student.id}`, { format: 'csv' }), download: true }, 'Download student report (CSV)')));
  } catch (error) {
    // Loading failed: show why.
    const message = el('p');
    showMessage(message, error.message, 'error');
    replace(box, message);
  }
}

// The form to add a student.
function setupAddStudent() {
  // The form and its message line.
  const form = document.getElementById('add-student-form');
  const message = document.getElementById('add-student-message');
  // Put the difficulty dropdown (built from the config) into the form.
  replace(document.getElementById('add-difficulty'), select(settings.difficultyLevels, settings.student.defaultDifficultyLevel, { name: 'difficultyLevel' }));
  // When the form is sent...
  form.addEventListener('submit', (event) => {
    // ...stop the browser reloading the page...
    event.preventDefault();
    // ...read the form...
    const data = new FormData(form);
    // ...and add the student, showing "added" or the error.
    withFeedback(message, async () => {
      // Send the new student to the server.
      const added = await api('POST', '/students', {
        name: data.get('name'),
        classGroup: data.get('classGroup'),
        difficultyLevel: data.get('difficultyLevel'),
      });
      // Clear the form for the next student.
      form.reset();
      // Reload the list and show the new student.
      await loadStudents();
      panelTab = 'profile';
      selectStudent(added.id);
    }, 'Student added.');
  });
}

// ---------- Class reports ----------

// Fills the class group dropdown with the groups the students are in.
function fillClassGroups() {
  // The dropdown.
  const dropdown = document.getElementById('report-class');
  // Keep the current choice.
  const current = dropdown.value;
  // The different class groups, sorted, without empty ones.
  const groups = [...new Set(students.map((s) => s.classGroup).filter(Boolean))].sort();
  // "All class groups" first, then one option per group.
  replace(dropdown,
    el('option', { value: '' }, 'All class groups'),
    groups.map((g) => el('option', { value: g, selected: g === current }, g)));
}

// Loads the class report with the chosen filters and draws it.
async function runReport() {
  // The chosen filters: class group, from and to.
  const params = Object.fromEntries(new FormData(reportForm));
  // Try to load it.
  try {
    // Ask the server for the report.
    const report = await api('GET', `/reports${queryString(params)}`);
    // Remember it has been loaded once.
    reportLoaded = true;
    // Clear any old error.
    reportMessage.textContent = '';
    // Draw it.
    renderReport(report, params);
  } catch (error) {
    // Show what went wrong.
    showMessage(reportMessage, error.message, 'error');
  }
}

// Draws the class report.
function renderReport(report, params) {
  // Shortcuts to the summary and the filters.
  const s = report.summary;
  const f = report.filters;
  // Describe what the report covers.
  const covers = `${f.classGroup || 'All class groups'} · ${f.from ? `from ${formatDate(f.from)}` : 'from the start'} · ${f.to ? `to ${formatDate(f.to)}` : 'to now'}`;
  // Draw it.
  replace(reportOutput,
    el('div', { class: 'card' },
      el('p', { class: 'hint' }, covers),
      // The class totals.
      el('div', { class: 'stats' },
        stat('Students', s.students),
        stat('Active students', s.activeStudents),
        stat('Activities played', s.results),
        stat('Accuracy', percent(s.accuracy)),
        stat('Points', s.points)),
      // One row per student.
      el('div', { class: 'table-wrap' }, table([
        { header: 'Student', cell: (r) => r.name },
        { header: 'Class group', cell: (r) => r.classGroup || '-' },
        { header: 'Difficulty', cell: (r) => label(r.difficultyLevel) },
        { header: 'Played', cell: (r) => r.results },
        { header: 'Accuracy', cell: (r) => percent(r.accuracy) },
        { header: 'Points', cell: (r) => r.points },
        { header: 'Assigned done', cell: (r) => `${r.assignedCompleted} / ${r.assignedTotal}` },
        { header: 'Not started', cell: (r) => r.assignedNotStarted },
        { header: 'Last activity', cell: (r) => formatDate(r.lastActivityAt) },
      ], report.students, 'No students match these filters.')),
      // A link to download the same report as a spreadsheet.
      el('div', { class: 'actions' },
        el('a', { class: 'button secondary', href: apiUrl('/reports', { ...params, format: 'csv' }), download: true }, 'Download class report (CSV)'))));
}

// ---------- Start ----------

// Sets up the page when it opens.
async function init() {
  // Try to load everything.
  try {
    // Load the settings first, because the forms are built from them.
    settings = await api('GET', '/settings');
    // Set up the add-student form.
    setupAddStudent();
    // When the report form is sent, load the report instead of reloading the page.
    reportForm.addEventListener('submit', (event) => { event.preventDefault(); runReport(); });
    // Set up the top navigation; opening the reports section fills the dropdown and loads the report once.
    const show = setupNavigation((view) => {
      // Only the reports section needs extra work.
      if (view !== 'reports') return;
      // Fill the class group dropdown.
      fillClassGroups();
      // Load the report the first time the section is opened.
      if (!reportLoaded) runReport();
    });
    // Load the students.
    await loadStudents();
    // Start on the students section.
    show('students');
  } catch (error) {
    // Something failed (e.g. the server is not running): explain on the page.
    const message = el('p');
    showMessage(message, `Could not load the dashboard: ${error.message}`, 'error');
    replace(studentPanel, message);
  }
}

// Start the page.
init();
