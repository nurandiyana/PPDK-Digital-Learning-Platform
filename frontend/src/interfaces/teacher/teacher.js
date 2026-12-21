// Teacher Dashboard page (Member 4): manage students, assign activities and difficulty,
// adjust sensory settings, track progress and view or download class reports.
// The page only shows data and sends changes; every rule is checked by the server.
//
// The dashboard has separate pages, chosen by the #/... part of the address:
//   #/students                    the student list
//   #/students/new                add a student
//   #/students/<id>/<tab>         one student's profile (tab = profile, sensory or progress)
//   #/reports                     class reports
// Using the address means the browser's Back button works and every page can be bookmarked.

// The function that talks to the server, and the address helpers.
import { api, apiUrl, queryString } from '../../services/apiClient.js';
// The shared page helpers.
import { el, replace, showMessage, withFeedback, formatDate, percent, label, select, table, stat } from '../../shared/ui.js';
// The logged-in account: greeting, name and the Log out button.
import { setupAccount } from '../../shared/account.js';

// The dashboard settings from the server (difficulty levels, sensory settings...).
let settings;
// The list of students from the server.
let students = [];
// A message to show once on the next page (e.g. "Student added." after adding).
let flash = '';
// Whether the class report has been loaded once already.
let reportLoaded = false;

// The tabs of a student's profile: their name in the address and the text on the button.
const TABS = [['profile', 'Profile & activities'], ['sensory', 'Sensory settings'], ['progress', 'Progress']];

// Short names for the parts of the page used often.
const studentTable = document.getElementById('student-table');
const studentSearch = document.getElementById('student-search');
const studentClass = document.getElementById('student-class');
const studentPanel = document.getElementById('student-panel');
const reportForm = document.getElementById('report-form');
const reportOutput = document.getElementById('report-output');
const reportMessage = document.getElementById('report-message');

// The address of a student's profile page, e.g. "#/students/stu-aina/progress".
const profileLink = (id, tab = 'profile') => `#/students/${encodeURIComponent(id)}/${tab}`;

// Turns a setting name such as "colourTheme" into "Colour theme".
function settingName(key) {
  // Put a space before each capital letter, then make it all lowercase.
  const words = key.replace(/([A-Z])/g, ' $1').toLowerCase();
  // Make the first letter a capital.
  return words.charAt(0).toUpperCase() + words.slice(1);
}

// Shows an error message inside a box on the page.
function showError(box, text) {
  // A paragraph for the message.
  const message = el('p');
  // Red text, read out by screen readers.
  showMessage(message, text, 'error');
  // Put it in the box.
  replace(box, message);
}

// ---------- Choosing the page from the address ----------

// Reads the #/... part of the address and works out which page to show.
function readAddress() {
  // e.g. "#/students/stu-aina/progress" -> ["students", "stu-aina", "progress"].
  const parts = location.hash.replace(/^#\/?/, '').split('/').filter(Boolean).map(decodeURIComponent);
  // #/reports -> the reports page.
  if (parts[0] === 'reports') return { view: 'reports' };
  // #/students/new -> the add-student page.
  if (parts[0] === 'students' && parts[1] === 'new') return { view: 'add' };
  // #/students/<id>/<tab> -> a student's profile (an unknown tab opens the first one).
  if (parts[0] === 'students' && parts[1]) {
    // Is the tab in the address one of the three tabs?
    const known = TABS.some(([id]) => id === parts[2]);
    // Give back the student and the tab.
    return { view: 'student', id: parts[1], tab: known ? parts[2] : 'profile' };
  }
  // Anything else (including no address) -> the student list.
  return { view: 'students' };
}

// Shows one page and hides the others, and highlights its link in the top bar.
function showView(view) {
  // Show the section of this page and hide the others.
  document.querySelectorAll('main > section').forEach((s) => { s.hidden = s.id !== `view-${view}`; });
  // A student's profile belongs to "Students" in the top bar.
  const navName = view === 'student' ? 'students' : view;
  // Mark the matching link as the current page (for screen readers and styling).
  document.querySelectorAll('[data-nav]').forEach((a) => a.setAttribute('aria-current', a.dataset.nav === navName ? 'page' : 'false'));
  // Start each page at the top.
  window.scrollTo(0, 0);
}

// Shows the page that matches the address. Runs when the page opens and whenever the address changes.
async function route() {
  // Work out the page from the address.
  const where = readAddress();
  // Show it.
  showView(where.view);
  // Fill it in.
  try {
    // The student list: reload it so it shows the latest changes.
    if (where.view === 'students') { await loadStudents(); renderStudentTable(); }
    // The add page: put the cursor in the name box.
    if (where.view === 'add') document.querySelector('#add-student-form input[name="name"]').focus();
    // A student's profile: make sure the students are loaded, then draw it.
    if (where.view === 'student') { if (students.length === 0) await loadStudents(); renderStudentPage(where.id, where.tab); }
    // The reports page: fill the class dropdown and load the report the first time.
    if (where.view === 'reports') {
      // The class dropdown needs the students' class groups.
      if (students.length === 0) await loadStudents();
      fillClassGroups(document.getElementById('report-class'), 'All class groups');
      // Load the report the first time the page is opened.
      if (!reportLoaded) runReport();
    }
  } catch (error) {
    // Loading failed: say so on the page.
    showMessage(document.getElementById('page-message'), error.message, 'error');
  }
}

// ---------- Page 1: the student list ----------

// Loads the students from the server, sorted by name.
async function loadStudents() {
  // Ask the server for every student.
  students = await api('GET', '/students');
  // Sort them by name.
  students.sort((a, b) => a.name.localeCompare(b.name));
  // Keep the class group filter up to date.
  fillClassGroups(studentClass, 'All class groups');
}

// Draws the student table, using the search box and class group filter.
function renderStudentTable() {
  // The search text in lowercase, so "aina" finds "Aina".
  const search = studentSearch.value.trim().toLowerCase();
  // The chosen class group ("" = all).
  const group = studentClass.value;
  // Keep the students that match both filters.
  const shown = students.filter((s) => s.name.toLowerCase().includes(search) && (group === '' || s.classGroup === group));
  // Draw the table.
  replace(studentTable, table([
    // The name links to the student's profile page.
    { header: 'Name', cell: (s) => el('a', { href: profileLink(s.id) }, s.name) },
    { header: 'Class group', cell: (s) => s.classGroup || '-' },
    { header: 'Difficulty', cell: (s) => label(s.difficultyLevel) },
    { header: 'Assigned activities', cell: (s) => s.assignedActivities.length },
    // Quick links to the two most used tabs.
    { header: '', cell: (s) => el('div', { class: 'actions tight' },
      el('a', { class: 'button secondary', href: profileLink(s.id) }, 'Open profile'),
      el('a', { class: 'button secondary', href: profileLink(s.id, 'progress') }, 'Progress')) },
  ], shown, students.length ? 'No students match the search.' : 'No students yet. Use "Add student" to add one.'));
}

// Fills a class group dropdown with the groups the students are in, keeping the current choice.
function fillClassGroups(dropdown, allText) {
  // Keep the current choice.
  const current = dropdown.value;
  // The different class groups, sorted, without empty ones.
  const groups = [...new Set(students.map((s) => s.classGroup).filter(Boolean))].sort();
  // "All ..." first, then one option per group.
  replace(dropdown,
    el('option', { value: '' }, allText),
    groups.map((g) => el('option', { value: g, selected: g === current }, g)));
}

// ---------- Page 2: add a student ----------

// Sets up the add-student form.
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
    // ...and add the student, showing the error if it fails.
    withFeedback(message, async () => {
      // Send the new student to the server.
      const added = await api('POST', '/students', {
        name: data.get('name'),
        classGroup: data.get('classGroup'),
        difficultyLevel: data.get('difficultyLevel'),
      });
      // Clear the form and any old message for next time.
      form.reset();
      message.textContent = '';
      // Reload the students so the new one is included.
      await loadStudents();
      // Say "added" on the next page, then open the new student's profile.
      flash = `${added.name} was added. You can now assign activities and adjust sensory settings.`;
      location.hash = profileLink(added.id);
    });
  });
}

// ---------- Page 3: one student's profile ----------

// Draws a student's page: back link, name, tabs, and the chosen tab.
function renderStudentPage(id, tab) {
  // Find the student.
  const student = students.find((s) => s.id === id);
  // The link back to the list.
  const back = el('a', { href: '#/students', class: 'back-link' }, '← Back to students');
  // Not found (e.g. an old bookmark): say so.
  if (!student) return replace(studentPanel, back, el('p', { class: 'empty' }, 'This student could not be found.'));
  // A message from the previous page, shown once (e.g. after adding the student).
  const note = el('p', { class: 'message' });
  if (flash) { showMessage(note, flash, 'ok'); flash = ''; }
  // The box where the chosen tab is drawn.
  const body = el('div', { role: 'tabpanel' });
  // Draw the page.
  replace(studentPanel,
    back,
    el('h2', {}, student.name),
    el('p', { class: 'hint' }, `${student.classGroup || 'No class group'} · ${label(student.difficultyLevel)}`),
    note,
    // The tabs are links, so each tab has its own address.
    el('div', { class: 'tabs', role: 'tablist' }, TABS.map(([tabId, text]) =>
      el('a', { href: profileLink(student.id, tabId), role: 'tab', 'aria-selected': tabId === tab ? 'true' : 'false' }, text))),
    body);
  // Draw the chosen tab inside the box.
  if (tab === 'profile') renderProfile(student, body);
  if (tab === 'sensory') renderSensory(student, body);
  if (tab === 'progress') renderProgress(student, body);
}

// Saves a changed student into the list.
function updateStudentInList(updated) {
  // Replace the old copy with the new one.
  students = students.map((s) => (s.id === updated.id ? updated : s));
}

// Tab 1: name, class group, difficulty level and assigned activities.
function renderProfile(student, box) {
  // Where "Saved" or errors are shown.
  const message = el('p', { class: 'message' });
  // The text box for assigned activities, one id per line.
  const activitiesBox = el('textarea', { name: 'assignedActivities', rows: 5, 'aria-describedby': 'activities-hint' });
  activitiesBox.value = student.assignedActivities.join('\n');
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
      // Update the name and the line under it, in case they changed.
      studentPanel.querySelector('h2').textContent = updated.name;
      studentPanel.querySelector('h2 + .hint').textContent = `${updated.classGroup || 'No class group'} · ${label(updated.difficultyLevel)}`;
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
    showError(box, error.message);
  }
}

// ---------- Page 4: class reports ----------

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
      // One row per student; the name links to the student's progress page.
      el('div', { class: 'table-wrap' }, table([
        { header: 'Student', cell: (r) => el('a', { href: profileLink(r.studentId, 'progress') }, r.name) },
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
    // Show who is logged in and the Log out button; stop if this page is not for their role.
    const user = await setupAccount({ slot: document.getElementById('account'), greeting: document.getElementById('greeting'), allowedRoles: ['teacher', 'admin'] });
    // Not logged in, or the wrong role: account.js has already dealt with it.
    if (!user) return;
    // Load the settings first, because the forms are built from them.
    settings = await api('GET', '/settings');
    // Set up the add-student form.
    setupAddStudent();
    // Redraw the student table as the teacher types or picks a class group.
    studentSearch.addEventListener('input', renderStudentTable);
    studentClass.addEventListener('change', renderStudentTable);
    // When the report form is sent, load the report instead of reloading the page.
    reportForm.addEventListener('submit', (event) => { event.preventDefault(); runReport(); });
    // Show the right page whenever the address changes (links, Back and Forward buttons).
    window.addEventListener('hashchange', route);
    // No address yet: start on the student list.
    if (!location.hash) history.replaceState(null, '', '#/students');
    // Show the page for the current address.
    await route();
  } catch (error) {
    // Something failed (e.g. the server is not running): explain on the page.
    showMessage(document.getElementById('page-message'), `Could not load the dashboard: ${error.message}`, 'error');
  }
}

// Start the page.
init();
