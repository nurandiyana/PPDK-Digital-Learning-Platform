// Teacher Dashboard page (Member 4). One page per use case of the Teacher (Assignment 1, Figure 8.0):
//   Manage Student Profiles, Assign Activities and Levels, Manage Sensory Settings,
//   Track Student Progress, and View or Export Reports.
// The page only shows data and sends changes; every rule is checked by the server.
//
// The page shown is chosen by the #/... part of the address:
//   #/students              the student list            (Manage Student Profiles)
//   #/students/new          add a student               (Manage Student Profiles)
//   #/students/<id>         edit a student's profile    (Manage Student Profiles)
//   #/assign/<id>           activities and level        (Assign Activities and Levels)
//   #/sensory/<id>          sensory settings            (Manage Sensory Settings)
//   #/progress/<id>         progress and rewards        (Track Student Progress)
//   #/reports               class or student report     (View or Export Reports)
// Using the address means the browser's Back button works and every page can be bookmarked.

// The function that talks to the server, and the address helpers.
import { api, apiUrl, queryString } from '../../services/apiClient.js';
// Member 3's list of learning activities (for the activity tick-boxes and activity names).
import { loadActivities } from '../../services/activityCatalogue.js';
// The shared page helpers.
import { el, replace, showMessage, withFeedback, formatDate, percent, label, select, table, stat } from '../../shared/ui.js';
// The logged-in account: greeting, name and the account menu.
import { setupAccount } from '../../shared/account.js';

// The same icon as the child's activity card: white drawing (art.js) on a coloured circle.
function activityIcon(activity) {
  const box = el('span', { class: `activity-icon cat-${activity.category}`, 'aria-hidden': 'true' });
  // The SVG comes from our own art.js. It is parsed separately, then only the icon is added.
  const markup = window.PPDKArt?.cat(activity.category) || '';
  const icon = new DOMParser().parseFromString(markup, 'text/html').body.firstElementChild;
  if (icon) box.append(icon);
  return box;
}

// The dashboard settings from the server (difficulty levels, sensory settings, reward names...).
let settings;
// The list of students from the server.
let students = [];
// Each student's total points (from the class report), shown in the lists.
let pointsById = new Map();
// A message to show once on the next page (e.g. "Aina was added." after adding).
let flash = '';
// Whether the report has been loaded once already.
let reportLoaded = false;

// The pages that have a student chooser on the left.
const PICKER_PAGES = ['assign', 'sensory', 'progress'];

// Short names for the parts of the page used often.
const studentTable = document.getElementById('student-table');
const studentSearch = document.getElementById('student-search');
const studentClass = document.getElementById('student-class');
const studentPanel = document.getElementById('student-panel');
const reportForm = document.getElementById('report-form');
const reportKind = document.getElementById('report-kind');
const reportStudent = document.getElementById('report-student');
const reportOutput = document.getElementById('report-output');
const reportMessage = document.getElementById('report-message');

// The address of one of a student's pages, e.g. "#/progress/stu-aina".
const pageLink = (page, id) => `#/${page}/${encodeURIComponent(id)}`;
// The address of a student's profile page.
const profileLink = (id) => pageLink('students', id);

// Turns a setting name such as "colourTheme" into "Colour theme".
function settingName(key) {
  // Put a space before each capital letter, then make it all lowercase.
  const words = key.replace(/([A-Z])/g, ' $1').toLowerCase();
  // Make the first letter a capital.
  return words.charAt(0).toUpperCase() + words.slice(1);
}

// The friendly name of a reward, e.g. "⭐ Perfect star" (from the config), or a tidy version of its id.
const rewardName = (badge) => settings.progress.rewardNames[badge] || label(badge);

// Shows an error message inside a box on the page.
function showError(box, text) {
  // A paragraph for the message.
  const message = el('p');
  // Red text, read out by screen readers.
  showMessage(message, text, 'error');
  // Put it in the box.
  replace(box, message);
}

// A message line that shows the one-time message from the previous page, if there is one.
function flashLine() {
  // An empty message line.
  const note = el('p', { class: 'message' });
  // Show the waiting message once, then forget it.
  if (flash) { showMessage(note, flash, 'ok'); flash = ''; }
  // Give back the line.
  return note;
}

// ---------- Choosing the page from the address ----------

// Reads the #/... part of the address and works out which page to show.
function readAddress() {
  // e.g. "#/progress/stu-aina" -> ["progress", "stu-aina"].
  const parts = location.hash.replace(/^#\/?/, '').split('/').filter(Boolean).map(decodeURIComponent);
  // #/reports -> the reports page.
  if (parts[0] === 'reports') return { view: 'reports' };
  // #/students/new -> the add-student page.
  if (parts[0] === 'students' && parts[1] === 'new') return { view: 'add' };
  // #/students/<id> -> a student's profile.
  if (parts[0] === 'students' && parts[1]) return { view: 'student', id: parts[1] };
  // #/assign, #/sensory or #/progress, with or without a student id.
  if (PICKER_PAGES.includes(parts[0])) return { view: parts[0], id: parts[1] };
  // Anything else (including no address) -> the student list.
  return { view: 'students' };
}

// Shows one page and hides the others, and highlights its link in the side menu.
function showView(view) {
  // Show the section of this page and hide the others.
  document.querySelectorAll('main > section').forEach((s) => { s.hidden = s.id !== `view-${view}`; });
  // Adding or editing a student belongs to "Student profiles" in the menu.
  const navName = view === 'student' || view === 'add' ? 'students' : view;
  // Mark the matching link as the current page (for screen readers and styling).
  document.querySelectorAll('[data-nav]').forEach((a) => a.setAttribute('aria-current', a.dataset.nav === navName ? 'page' : 'false'));
  // Show the page's name in the top bar (the text of its menu link).
  const current = document.querySelector(`[data-nav="${navName}"]`);
  if (current) document.getElementById('page-title').textContent = current.textContent.trim();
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
    // Every page except "add" needs the students.
    if (where.view !== 'add' && (where.view === 'students' || students.length === 0)) await loadStudents();
    // The student list (with points) and the progress chooser (with points) need the points.
    if (where.view === 'students' || where.view === 'progress') await loadPoints();
    // The student list.
    if (where.view === 'students') renderStudentTable();
    // The add page: put the cursor in the name box.
    if (where.view === 'add') document.querySelector('#add-student-form input[name="name"]').focus();
    // A student's profile.
    if (where.view === 'student') renderProfile(where.id);
    // A page with a student chooser.
    if (PICKER_PAGES.includes(where.view)) await renderPickerPage(where.view, where.id);
    // The reports page: fill its dropdowns and load the report the first time.
    if (where.view === 'reports') {
      // The class dropdown needs the students' class groups.
      fillClassGroups(document.getElementById('report-class'), 'All class groups');
      // The student dropdown lists every student.
      fillStudentDropdown();
      // Load the report the first time the page is opened.
      if (!reportLoaded) runReport();
    }
  } catch (error) {
    // Loading failed: say so on the page.
    showMessage(document.getElementById('page-message'), error.message, 'error');
  }
}

// ---------- Loading ----------

// Loads the students from the server, sorted by name.
async function loadStudents() {
  // Ask the server for every student.
  students = await api('GET', '/students');
  // Sort them by name.
  students.sort((a, b) => a.name.localeCompare(b.name));
  // Keep the class group filter up to date.
  fillClassGroups(studentClass, 'All class groups');
}

// Loads every student's total points from the class report.
async function loadPoints() {
  // The class report has one row per student with their points.
  const report = await api('GET', '/reports');
  // Remember the points by student id.
  pointsById = new Map(report.students.map((r) => [r.studentId, r.points]));
}

// Saves a changed student into the list.
function updateStudentInList(updated) {
  // Replace the old copy with the new one.
  students = students.map((s) => (s.id === updated.id ? updated : s));
}

// ---------- Manage Student Profiles: the list ----------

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
    // The name opens the student's profile.
    { header: 'Name', cell: (s) => el('a', { href: profileLink(s.id) }, s.name) },
    { header: 'Class group', cell: (s) => s.classGroup || '-' },
    { header: 'Difficulty', cell: (s) => label(s.difficultyLevel) },
    { header: 'Assigned activities', cell: (s) => s.assignedActivities.length },
    { header: 'Points', cell: (s) => pointsById.get(s.id) ?? 0 },
    // A button to edit the profile.
    { header: '', cell: (s) => el('a', { class: 'button secondary', href: profileLink(s.id) }, 'Edit profile') },
  ], shown, students.length ? 'No students match the search.' : 'No students yet. Use "+ Add a student" to add one.'));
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

// ---------- Manage Student Profiles: add a student ----------

// Sets up the add-student form.
function setupAddStudent() {
  // The form and its message line.
  const form = document.getElementById('add-student-form');
  const message = document.getElementById('add-student-message');
  // When the form is sent...
  form.addEventListener('submit', (event) => {
    // ...stop the browser reloading the page...
    event.preventDefault();
    // ...read the form...
    const data = new FormData(form);
    // ...and add the student, showing the error if it fails.
    withFeedback(message, async () => {
      // Send the new student to the server (the server gives them the default level and sensory settings).
      const added = await api('POST', '/students', { name: data.get('name'), classGroup: data.get('classGroup') });
      // Clear the form and any old message for next time.
      form.reset();
      message.textContent = '';
      // Reload the students so the new one is included.
      await loadStudents();
      // Say "added" on the next page, then open the new student's activities and level.
      flash = `${added.name} was added. Now choose their activities and level.`;
      location.hash = pageLink('assign', added.id);
    });
  });
}

// ---------- Manage Student Profiles: edit a profile ----------

// Draws a student's profile: name and class group, and links to the student's other pages.
function renderProfile(id) {
  // Find the student.
  const student = students.find((s) => s.id === id);
  // Not found (e.g. an old bookmark): say so.
  if (!student) return replace(studentPanel, el('p', { class: 'empty' }, 'This student could not be found.'));
  // Where "Saved" or errors are shown.
  const message = el('p', { class: 'message' });
  // The heading, so it can change when the name is saved.
  const heading = el('h2', {}, student.name);
  // The form.
  const form = el('form', {},
    el('div', { class: 'form-grid' },
      el('label', {}, 'Name', el('input', { name: 'name', required: true, maxlength: settings.student.nameMaxLength, value: student.name })),
      el('label', {}, 'Class group', el('input', { name: 'classGroup', maxlength: settings.student.classGroupMaxLength, value: student.classGroup }))),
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
      const updated = await api('PUT', `/students/${student.id}`, { name: data.get('name'), classGroup: data.get('classGroup') });
      // Keep the saved copy in the list.
      updateStudentInList(updated);
      // Show the new name.
      heading.textContent = updated.name;
    }, 'Profile saved.');
  });
  // Draw the page.
  replace(studentPanel,
    el('p', { class: 'eyebrow-dark' }, 'Student profile'),
    heading,
    flashLine(),
    form,
    // Quick links to this student's other pages.
    el('div', { class: 'actions' },
      el('a', { class: 'button secondary', href: pageLink('assign', student.id) }, 'Activities & level →'),
      el('a', { class: 'button secondary', href: pageLink('sensory', student.id) }, 'Sensory settings →'),
      el('a', { class: 'button secondary', href: pageLink('progress', student.id) }, 'Progress →')));
}

// ---------- Pages with a student chooser ----------

// A short note next to each student in the chooser, depending on the page.
function pickerNote(view, s) {
  // Activities & levels: their difficulty level.
  if (view === 'assign') return label(s.difficultyLevel);
  // Sensory settings: their colour theme.
  if (view === 'sensory') return label(s.sensory.colourTheme ?? '');
  // Progress: their points, or "not started".
  const points = pointsById.get(s.id) ?? 0;
  return points ? `${points} pts` : 'not started';
}

// Draws a page with the student chooser on the left and the chosen student's page on the right.
async function renderPickerPage(view, id) {
  // The chooser box and the page box of this view.
  const picker = document.getElementById(`${view}-picker`);
  const panel = document.getElementById(`${view}-panel`);
  // No students yet: say so and stop.
  if (students.length === 0) {
    // Explain in the chooser, and leave the page box empty.
    replace(picker, el('p', { class: 'empty' }, 'No students yet. Add one under "Student profiles".'));
    return replace(panel);
  }
  // No student chosen yet: choose the first one (and put it in the address, so Back works).
  if (!id) { id = students[0].id; history.replaceState(null, '', pageLink(view, id)); }
  // Draw the chooser: one link per student, the chosen one highlighted.
  replace(picker,
    el('h2', {}, 'Choose a student'),
    el('ul', { class: 'pick' }, students.map((s) => el('li', {},
      el('a', { href: pageLink(view, s.id), 'aria-current': s.id === id ? 'page' : 'false' },
        el('span', {}, s.name), el('small', {}, pickerNote(view, s)))))));
  // Find the chosen student.
  const student = students.find((s) => s.id === id);
  // Not found: say so.
  if (!student) return replace(panel, el('p', { class: 'empty' }, 'This student could not be found.'));
  // Draw the page for this view.
  if (view === 'assign') await renderAssign(student, panel);
  if (view === 'sensory') renderSensory(student, panel);
  if (view === 'progress') await renderProgress(student, panel);
}

// ---------- Assign Activities and Levels ----------

// Draws the activities-and-level page: level buttons and one tick-box per activity.
async function renderAssign(student, box) {
  // Where "Saved" or errors are shown.
  const message = el('p', { class: 'message' });
  // The one-time message from the previous page (e.g. after adding the student).
  const note = flashLine();
  // Show that the activity list is loading.
  replace(box, el('h2', {}, `${student.name}'s activities and level`), note, el('p', { class: 'hint' }, 'Loading activities…'));
  // Member 3's activities (an empty list if they could not be loaded).
  const activities = await loadActivities();
  // Assigned ids that are not in the list (e.g. an activity that was removed) are still shown, so nothing is lost.
  const unknownIds = student.assignedActivities.filter((id) => !activities.some((a) => a.id === id));
  // One tick-box card per activity: icon, title and category.
  const options = [
    ...activities.map((a) => el('label', { class: 'activity-option' },
      el('input', { type: 'checkbox', name: 'activity', value: a.id, checked: student.assignedActivities.includes(a.id) }),
      activityIcon(a),
      el('span', {}, a.title, el('small', {}, label(a.category))))),
    ...unknownIds.map((id) => el('label', { class: 'activity-option' },
      el('input', { type: 'checkbox', name: 'activity', value: id, checked: true }),
      el('span', {}, id, el('small', {}, 'Not in the activity list')))),
  ];
  // One pill-shaped radio button per difficulty level from the config.
  const levels = el('fieldset', { class: 'levels' },
    el('legend', { class: 'sr-only' }, 'Difficulty level'),
    settings.difficultyLevels.map((level) => el('label', {},
      el('input', { type: 'radio', name: 'difficultyLevel', value: level, checked: level === student.difficultyLevel }), label(level))));
  // The form.
  const form = el('form', {},
    el('h3', {}, 'Difficulty level'),
    levels,
    el('p', { class: 'hint' }, `The activities open at this level for ${student.name}.`),
    el('h3', {}, 'Assigned activities'),
    activities.length ? null : el('p', { class: 'hint' }, 'The activity list could not be loaded, so only the assigned activities are shown.'),
    el('div', { class: 'activity-grid' }, options),
    el('div', { class: 'actions' }, el('button', { type: 'submit' }, 'Save activities and level'), message));
  // When the form is sent...
  form.addEventListener('submit', (event) => {
    // ...stop the browser reloading the page...
    event.preventDefault();
    // ...read the form...
    const data = new FormData(form);
    // ...and save it, showing "Saved" or the error.
    withFeedback(message, async () => {
      // Send the level and the ticked activities to the server.
      const updated = await api('PUT', `/students/${student.id}`, {
        difficultyLevel: data.get('difficultyLevel'),            // the chosen level
        assignedActivities: data.getAll('activity'),             // every ticked activity id
      });
      // Keep the saved copy in the list.
      updateStudentInList(updated);
      // Update the level shown in the chooser.
      const chosen = document.querySelector('#assign-picker a[aria-current="page"] small');
      if (chosen) chosen.textContent = label(updated.difficultyLevel);
    }, 'Activities and level saved.');
  });
  // Draw the page.
  replace(box, el('h2', {}, `${student.name}'s activities and level`), note, form);
}

// ---------- Manage Sensory Settings ----------

// Draws the sensory settings form. It is built from the settings in the config,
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
    el('div', { class: 'form-grid' }, controls),
    el('p', { class: 'hint' }, `${student.name}'s tablet uses these settings the next time they open their page.`),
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
      // Update the colour theme shown in the chooser.
      const chosen = document.querySelector('#sensory-picker a[aria-current="page"] small');
      if (chosen) chosen.textContent = label(sensory.colourTheme ?? '');
    }, 'Sensory settings saved.');
  });
  // Draw the page.
  replace(box, el('h2', {}, `${student.name}'s sensory settings`), form);
}

// ---------- Track Student Progress ----------

// The parts shared by the progress page and the student report: rewards, history and per-activity tables.
// p = a progress summary from the server; names = activity id -> activity title.
function progressDetails(p, names) {
  // The name of an activity (its title from Member 3's list, or its id).
  const nameOf = (id) => names.get(id) || id;
  // The rewards earned, e.g. "⭐ Perfect star ×2".
  const rewards = Object.entries(p.rewards || {});
  // Give back the parts.
  return [
    // Rewards earned.
    el('h3', {}, 'Rewards earned'),
    rewards.length
      ? el('div', { class: 'rewards' }, rewards.map(([badge, count]) => el('span', { class: 'reward' }, `${rewardName(badge)} ×${count}`)))
      : el('p', { class: 'empty' }, 'No rewards yet.'),
    // The activity history (newest first).
    el('h3', {}, 'Activity history'),
    el('div', { class: 'table-wrap' }, table([
      { header: 'When', cell: (r) => formatDate(r.at) },
      { header: 'Activity', cell: (r) => nameOf(r.activityId) },
      { header: 'Level', cell: (r) => r.level ?? '-' },
      { header: 'Result', cell: (r) => el('span', { class: `badge ${r.correct ? 'published' : 'draft'}` }, r.correct ? 'Finished' : 'Tried') },
      { header: 'Points', cell: (r) => r.points },
      { header: 'Reward', cell: (r) => (r.badges || []).map(rewardName).join(', ') || '-' },
    ], p.recent, 'No activities played yet.')),
    // How each activity is going.
    el('h3', {}, 'By activity'),
    el('div', { class: 'table-wrap' }, table([
      { header: 'Activity', cell: (a) => nameOf(a.activityId) },
      { header: 'Assigned', cell: (a) => (a.assigned ? 'Yes' : 'No') },
      { header: 'Times played', cell: (a) => a.plays },
      { header: 'Finished', cell: (a) => a.correct },
      { header: 'Points', cell: (a) => a.points },
      { header: 'Last played', cell: (a) => formatDate(a.lastPlayedAt) },
    ], p.activities, 'No activities assigned or played yet.')),
  ];
}

// The activity titles from Member 3's list, by id.
async function activityNames() {
  // Load the list (once) and turn it into id -> title.
  return new Map((await loadActivities()).map((a) => [a.id, a.title]));
}

// The main numbers of a progress summary as stat tiles.
const progressStats = (p) => el('div', { class: 'stats' },
  stat('Activities played', p.totals.results),
  stat('Finished correctly', percent(p.totals.accuracy)),
  stat('Points earned', p.totals.points),
  stat('Assigned done', `${p.assigned.completed} / ${p.assigned.total}`));

// Draws a student's progress, loaded fresh from the server each time.
async function renderProgress(student, box) {
  // Show that it is loading.
  replace(box, el('div', { class: 'card' }, el('p', { class: 'hint' }, 'Loading progress…')));
  // Try to load it.
  try {
    // The progress summary and the activity names, at the same time.
    const [p, names] = await Promise.all([api('GET', `/progress/${student.id}`), activityNames()]);
    // Draw it in one card.
    replace(box, el('div', { class: 'card' },
      el('h2', {}, `${student.name}'s progress`),
      progressStats(p),
      // Assigned activities never played.
      p.assigned.notStarted.length ? el('p', { class: 'hint' }, `Not started yet: ${p.assigned.notStarted.map((id) => names.get(id) || id).join(', ')}.`) : null,
      ...progressDetails(p, names)));
  } catch (error) {
    // Loading failed: show why.
    showError(box, error.message);
  }
}

// ---------- View or Export Reports ----------

// Fills the student dropdown of the reports page, keeping the current choice.
function fillStudentDropdown() {
  // Keep the current choice.
  const current = reportStudent.value;
  // One option per student.
  replace(reportStudent, students.map((s) => el('option', { value: s.id, selected: s.id === current }, s.name)));
}

// Shows the class group or the student dropdown, depending on the kind of report.
function updateReportKind() {
  // Is it a student report?
  const forStudent = reportKind.value === 'student';
  // Show the student dropdown for a student report, the class group dropdown for a class report.
  document.getElementById('report-student-label').hidden = !forStudent;
  document.getElementById('report-class-label').hidden = forStudent;
}

// Loads the chosen report and draws it.
async function runReport() {
  // The filters from the form: class group, from and to.
  const params = Object.fromEntries(new FormData(reportForm));
  // Try to load it.
  try {
    // A student report: only the dates apply.
    if (reportKind.value === 'student') {
      // The dates only.
      const dates = { from: params.from, to: params.to };
      // The report and the activity names, at the same time.
      const [report, names] = await Promise.all([api('GET', `/reports/students/${encodeURIComponent(reportStudent.value)}${queryString(dates)}`), activityNames()]);
      // Draw it.
      renderStudentReport(report, dates, names);
    } else {
      // A class report: draw it.
      renderClassReport(await api('GET', `/reports${queryString(params)}`), params);
    }
    // Remember it has been loaded once.
    reportLoaded = true;
    // Clear any old error.
    reportMessage.textContent = '';
  } catch (error) {
    // Show what went wrong.
    showMessage(reportMessage, error.message, 'error');
  }
}

// Describes the dates a report covers, e.g. "from 1 Dec 2026 · to now".
const coversDates = (f) => `${f.from ? `from ${formatDate(f.from)}` : 'from the start'} · ${f.to ? `to ${formatDate(f.to)}` : 'to now'}`;

// Draws the whole-class report.
function renderClassReport(report, params) {
  // Shortcuts to the summary and the filters.
  const s = report.summary;
  const f = report.filters;
  // Draw it.
  replace(reportOutput,
    el('div', { class: 'card' },
      el('div', { class: 'row-head' },
        el('h2', {}, `Class report · ${f.classGroup || 'All class groups'}`),
        // Export the same report as a spreadsheet file.
        el('a', { class: 'button secondary', href: apiUrl('/reports', { ...params, format: 'csv' }), download: true }, 'Export CSV')),
      el('p', { class: 'hint' }, coversDates(f)),
      // The class totals.
      el('div', { class: 'stats' },
        stat('Students', s.students),
        stat('Active students', s.activeStudents),
        stat('Activities played', s.results),
        stat('Finished correctly', percent(s.accuracy)),
        stat('Points earned', s.points)),
      // One row per student; the name opens the student's progress.
      el('div', { class: 'table-wrap' }, table([
        { header: 'Student', cell: (r) => el('a', { href: pageLink('progress', r.studentId) }, r.name) },
        { header: 'Class group', cell: (r) => r.classGroup || '-' },
        { header: 'Difficulty', cell: (r) => label(r.difficultyLevel) },
        { header: 'Played', cell: (r) => r.results },
        { header: 'Finished correctly', cell: (r) => percent(r.accuracy) },
        { header: 'Points', cell: (r) => r.points },
        { header: 'Assigned done', cell: (r) => `${r.assignedCompleted} / ${r.assignedTotal}` },
        { header: 'Last activity', cell: (r) => formatDate(r.lastActivityAt) },
      ], report.students, 'No students match these filters.'))));
}

// Draws one student's report.
function renderStudentReport(report, dates, names) {
  // Draw it.
  replace(reportOutput,
    el('div', { class: 'card' },
      el('div', { class: 'row-head' },
        el('h2', {}, `Student report · ${report.name}`),
        // Export the same report as a spreadsheet file.
        el('a', { class: 'button secondary', href: apiUrl(`/reports/students/${encodeURIComponent(report.studentId)}`, { ...dates, format: 'csv' }), download: true }, 'Export CSV')),
      el('p', { class: 'hint' }, `${report.classGroup || 'No class group'} · ${label(report.difficultyLevel)} · ${coversDates(report.filters)}`),
      progressStats(report),
      ...progressDetails(report, names)));
}

// ---------- Phone menu ----------

// Sets up the drop-down menu used on phones.
function setupMenu() {
  const sidebar = document.querySelector('.sidebar');
  const button = sidebar.querySelector('.menu-toggle');
  // Opens or closes the menu, and tells screen readers which it is.
  const setOpen = (open) => {
    sidebar.classList.toggle('open', open);
    button.setAttribute('aria-expanded', String(open));
  };
  button.addEventListener('click', () => setOpen(!sidebar.classList.contains('open')));
  // Close after choosing a page, pressing Escape, or tapping outside the menu.
  sidebar.querySelectorAll('a').forEach((a) => a.addEventListener('click', () => setOpen(false)));
  document.addEventListener('keydown', (event) => { if (event.key === 'Escape') setOpen(false); });
  document.addEventListener('click', (event) => { if (!sidebar.contains(event.target)) setOpen(false); });
}

// ---------- Start ----------

// Sets up the page when it opens.
async function init() {
  // The menu works even if loading the data fails.
  setupMenu();
  // Try to load everything.
  try {
    // Show who is logged in and the account menu; stop if this page is not for their role.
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
    // Switch between the class and student dropdowns when the kind of report changes.
    reportKind.addEventListener('change', updateReportKind);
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