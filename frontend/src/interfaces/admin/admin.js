// Admin Interface page (Member 4). One section per use case of the Administrator (Assignment 1, Figure 8.0):
//   Manage User Accounts (accounts and roles), Manage Activity Content (images, audio and activity
//   templates) and Manage Student Profiles (the student list, adding and editing students).
// The page only shows data and sends changes; every rule is checked by the server.

// The function that talks to the server, and the address helper.
import { api, queryString } from '../../services/apiClient.js';
// The shared page helpers.
import { el, replace, showMessage, withFeedback, formatDate, label, select, table, setupNavigation } from '../../shared/ui.js';
// The logged-in account: greeting, name and the Log out button.
import { setupAccount } from '../../shared/account.js';

// The title shown in the top bar for each section.
const VIEW_TITLES = { users: 'User accounts & roles', content: 'Learning content', students: 'Student profiles' };

// The dashboard settings from the server (roles, content types, categories...).
let settings;
// The students (needed to link child accounts to a student profile).
let students = [];
// The accounts shown in the table.
let users = [];
// The content items shown in the table.
let contentItems = [];
// The id of the content item being edited (null = adding a new one).
let editingId = null;
// Shows one section of the page (set up in init()).
let show = () => {};

// Short names for the parts of the page used often.
const usersTable = document.getElementById('users-table');
const usersMessage = document.getElementById('users-message');
const roleFilter = document.getElementById('role-filter');
const contentForm = document.getElementById('content-form');
const contentTable = document.getElementById('content-table');
const libraryMessage = document.getElementById('library-message');
const contentMessage = document.getElementById('content-message');

// The button text for each status change.
const STATUS_BUTTONS = { published: 'Publish', retired: 'Retire', draft: 'Back to draft' };

// ---------- User accounts ----------

// Loads the accounts (only the chosen role, if one is chosen) and redraws the table.
async function loadUsers() {
  // Ask the server, passing the role filter if one is chosen.
  users = await api('GET', `/users${queryString({ role: roleFilter.value })}`);
  // Redraw the table.
  renderUsers();
}

// Draws the account table.
function renderUsers() {
  // Finds a student's name by id, for child accounts.
  const studentName = (id) => students.find((s) => s.id === id)?.name || '-';
  // Draw the table.
  replace(usersTable, table([
    { header: 'Name', cell: (u) => u.name },
    { header: 'Username', cell: (u) => u.username },
    // The role can be changed straight from the table.
    { header: 'Role', cell: (u) => roleDropdown(u) },
    { header: 'Student', cell: (u) => studentName(u.studentId) },
    // The account can be switched on or off straight from the table.
    { header: 'Status', cell: (u) => activeToggle(u) },
    // Reset the password in a pop-up box.
    { header: 'Password', cell: (u) => el('button', { type: 'button', class: 'secondary', onclick: () => openPasswordDialog(u) }, 'Reset') },
  ], users, 'No accounts match this filter.'));
}

// Sends one change for an account, then reloads the table.
// If the server refuses (e.g. removing the last admin), its message is shown and the table goes back.
async function changeUser(user, changes, successText) {
  // Save, showing the result.
  await withFeedback(usersMessage, () => api('PUT', `/users/${user.id}`, changes), successText);
  // Reload so the table always shows what the server really saved.
  await loadUsers();
}

// A role dropdown for one account.
function roleDropdown(user) {
  // The dropdown with the roles from the config, showing the current role.
  const dropdown = select(settings.users.roles, user.role, { 'aria-label': `Role of ${user.name}` });
  // When a new role is chosen, save it.
  dropdown.addEventListener('change', () => changeUser(user, { role: dropdown.value }, `${user.name} is now ${label(dropdown.value).toLowerCase()}.`));
  // Give back the dropdown.
  return dropdown;
}

// An on/off checkbox for one account.
function activeToggle(user) {
  // The checkbox, ticked if the account is active.
  const checkbox = el('input', { type: 'checkbox', checked: user.active, 'aria-label': `${user.name} can log in` });
  // When it is clicked, save the new state.
  checkbox.addEventListener('change', () =>
    changeUser(user, { active: checkbox.checked }, `${user.name} ${checkbox.checked ? 'can log in again' : 'can no longer log in'}.`));
  // The checkbox with a coloured label.
  return el('label', { class: 'inline' }, checkbox, el('span', { class: `badge ${user.active ? 'active' : 'inactive'}` }, user.active ? 'Active' : 'Inactive'));
}

// Opens the pop-up box to reset one account's password.
function openPasswordDialog(user) {
  // The pop-up box and its parts.
  const dialog = document.getElementById('password-dialog');
  const form = document.getElementById('password-form');
  const message = document.getElementById('password-message');
  // Start with an empty form and no message.
  form.reset();
  message.textContent = '';
  // Show whose password is being reset.
  document.getElementById('password-title').textContent = `Reset password for ${user.name}`;
  // When the form is sent...
  form.onsubmit = (event) => {
    // ...keep the box open until the server answers...
    event.preventDefault();
    // ...save the new password...
    withFeedback(message, async () => {
      // Send it to the server.
      await api('PUT', `/users/${user.id}`, { password: new FormData(form).get('password') });
      // It worked: close the box and say so in the main page.
      dialog.close();
      showMessage(usersMessage, `Password reset for ${user.name}.`, 'ok');
    });
  };
  // Show the box.
  dialog.showModal();
}

// Fills the student dropdown with students who do not have an account yet.
function fillStudentDropdown() {
  // Students without a child account.
  const free = students.filter((s) => !users.some((u) => u.studentId === s.id));
  // One option per student, or a note if there are none.
  replace(document.getElementById('add-student'), free.length
    ? free.map((s) => el('option', { value: s.id }, `${s.name} (${s.classGroup || 'no class group'})`))
    : el('option', { value: '' }, 'Every student already has an account'));
}

// The form to add an account.
function setupAddUser() {
  // The form, its message line and the student field.
  const form = document.getElementById('add-user-form');
  const message = document.getElementById('add-user-message');
  const studentLabel = document.getElementById('add-student-label');
  // The role dropdown (from the config), with "teacher" chosen first.
  const roleSelect = select(settings.users.roles, 'teacher', { name: 'role' });
  replace(document.getElementById('add-role'), roleSelect);
  // The password length rules from the config.
  const password = document.getElementById('add-password');
  password.minLength = settings.users.passwordMinLength;
  password.maxLength = settings.users.passwordMaxLength;
  // Shows the student field only for child accounts.
  const updateStudentField = () => {
    // Is "child" chosen?
    const isChild = roleSelect.value === 'child';
    // Show or hide the student field.
    studentLabel.hidden = !isChild;
    // Fill it with the students who are still free.
    if (isChild) fillStudentDropdown();
  };
  // Update it whenever the role changes.
  roleSelect.addEventListener('change', updateStudentField);
  // When the form is sent...
  form.addEventListener('submit', (event) => {
    // ...stop the browser reloading the page...
    event.preventDefault();
    // ...read the form...
    const data = new FormData(form);
    // ...and add the account, showing "added" or the error.
    withFeedback(message, async () => {
      // Send it to the server (the student link only for child accounts).
      await api('POST', '/users', {
        name: data.get('name'),
        username: data.get('username'),
        password: data.get('password'),
        role: data.get('role'),
        studentId: data.get('role') === 'child' ? data.get('studentId') || undefined : undefined,
      });
      // Clear the form for the next account.
      form.reset();
      updateStudentField();
      // Reload the table.
      await loadUsers();
    }, 'Account added.');
  });
  // The role filter above the table: "All roles", then one option per role.
  replace(roleFilter, el('option', { value: '' }, 'All roles'), settings.users.roles.map((r) => el('option', { value: r }, label(r))));
  // Reload the table when the filter changes.
  roleFilter.addEventListener('change', () => loadUsers().catch((e) => showMessage(usersMessage, e.message, 'error')));
}

// ---------- Student profiles ----------

// Loads the students and the child accounts, then redraws the student table.
async function loadStudents() {
  // The students and every child account, at the same time.
  const [list, children] = await Promise.all([api('GET', '/students'), api('GET', `/users${queryString({ role: 'child' })}`)]);
  // Keep the students sorted by name.
  students = list.sort((a, b) => a.name.localeCompare(b.name));
  // Redraw the table, showing which students have a child login.
  renderStudents(children);
}

// Draws the student table: name, class group, the child's login, and an Edit button.
function renderStudents(children) {
  // Finds the child account linked to a student, if there is one.
  const loginOf = (id) => children.find((u) => u.studentId === id);
  // Draw the table.
  replace(document.getElementById('students-table'), table([
    { header: 'Name', cell: (s) => s.name },
    { header: 'Class group', cell: (s) => s.classGroup || '-' },
    // The child's username, or a link to create one.
    { header: 'Child login', cell: (s) => {
      // The linked account, if any.
      const login = loginOf(s.id);
      // Has one: show the username (and whether it is switched on).
      if (login) return el('span', { class: `badge ${login.active ? 'active' : 'inactive'}` }, login.username);
      // Has none: a button that opens the account form ready for this child.
      return el('button', { type: 'button', class: 'secondary', onclick: () => createLoginFor(s) }, 'Create login');
    } },
    // Edit the name and class group.
    { header: '', cell: (s) => el('button', { type: 'button', class: 'secondary', onclick: () => openStudentDialog(s) }, 'Edit profile') },
  ], students, 'No students yet. Add one above.'));
}

// Opens the account form with "child" chosen and this student picked, so the admin only types the login.
function createLoginFor(student) {
  // Go to the accounts section.
  show('users');
  // Choose the child role (this shows and fills the student dropdown).
  const roleSelect = document.querySelector('#add-user-form select[name="role"]');
  roleSelect.value = 'child';
  roleSelect.dispatchEvent(new Event('change'));
  // Pick this student.
  document.getElementById('add-student').value = student.id;
  // Fill in the name and put the cursor in the username box.
  document.querySelector('#add-user-form input[name="name"]').value = student.name;
  document.querySelector('#add-user-form input[name="username"]').focus();
}

// Opens the pop-up box to edit a student's name and class group.
function openStudentDialog(student) {
  // The box, its form and message line.
  const dialog = document.getElementById('student-dialog');
  const form = document.getElementById('student-edit-form');
  const message = document.getElementById('student-edit-message');
  // Fill in the student's current details and clear any old message.
  form.elements.name.value = student.name;
  form.elements.classGroup.value = student.classGroup || '';
  message.textContent = '';
  // When the form is sent (replacing any earlier handler)...
  form.onsubmit = (event) => {
    // ...stop the box closing straight away...
    event.preventDefault();
    // ...and save, showing the error inside the box if it fails.
    withFeedback(message, async () => {
      // Send the changes to the server.
      const updated = await api('PUT', `/students/${student.id}`, { name: form.elements.name.value, classGroup: form.elements.classGroup.value });
      // Close the box, reload the table and say it worked.
      dialog.close();
      await loadStudents();
      showMessage(document.getElementById('students-message'), `${updated.name}'s profile was saved.`, 'ok');
    });
  };
  // Show the box.
  dialog.showModal();
}

// The form to add a student, and the Cancel button of the edit box.
function setupStudents() {
  // The form and its message line.
  const form = document.getElementById('admin-student-form');
  const message = document.getElementById('admin-student-message');
  // When the form is sent...
  form.addEventListener('submit', (event) => {
    // ...stop the browser reloading the page...
    event.preventDefault();
    // ...read the form...
    const data = new FormData(form);
    // ...and add the student, showing "added" or the error.
    withFeedback(message, async () => {
      // Send it to the server.
      const added = await api('POST', '/students', { name: data.get('name'), classGroup: data.get('classGroup') });
      // Clear the form for the next student.
      form.reset();
      // Reload the table.
      await loadStudents();
      // Say it worked.
      showMessage(message, `${added.name} was added. A teacher can now assign their activities and level.`, 'ok');
    });
  });
  // Close the edit box when Cancel is clicked.
  document.getElementById('student-edit-cancel').addEventListener('click', () => document.getElementById('student-dialog').close());
}

// ---------- Learning content ----------

// The content filter dropdowns, so they can be read when loading.
const contentFilters = {};

// Loads the content (with the chosen filters) and redraws the table.
async function loadContent() {
  // Read each filter's chosen value.
  const params = Object.fromEntries(Object.entries(contentFilters).map(([key, dropdown]) => [key, dropdown.value]));
  // Ask the server.
  contentItems = await api('GET', `/content${queryString(params)}`);
  // Redraw the table.
  renderContent();
}

// Draws the content table.
function renderContent() {
  // Draw the table.
  replace(contentTable, table([
    { header: 'Title', cell: (c) => c.title },
    { header: 'Type', cell: (c) => label(c.type) },
    { header: 'Category', cell: (c) => label(c.category) },
    // The status as a coloured label.
    { header: 'Status', cell: (c) => el('span', { class: `badge ${c.status}` }, label(c.status)) },
    // The file link, or a note that it holds template settings.
    { header: 'File / settings', cell: (c) => (c.url ? c.url : 'Template settings (JSON)') },
    { header: 'Last changed', cell: (c) => formatDate(c.updatedAt) },
    // The buttons for this item.
    { header: 'Actions', cell: (c) => contentActions(c) },
  ], contentItems, 'No content matches these filters.'));
}

// The buttons for one content item: one per allowed status change, plus Edit.
function contentActions(item) {
  // The statuses this item can move to, from the config.
  const next = settings.content.statusChanges[item.status] || [];
  // One button per allowed change, e.g. "Publish" or "Retire".
  const statusButtons = next.map((status) => el('button', {
    type: 'button',
    class: status === 'retired' ? 'secondary' : '',
    // Clicking it saves the new status and reloads the table.
    onclick: async () => {
      // Save the new status, showing the result.
      await withFeedback(libraryMessage, () => api('PUT', `/content/${item.id}/status`, { status }), `"${item.title}" is now ${status}.`);
      // Reload the table.
      await loadContent();
    },
  }, STATUS_BUTTONS[status] || label(status)));
  // The status buttons and the Edit button in one row.
  return el('div', { class: 'actions' }, statusButtons, el('button', { type: 'button', class: 'secondary', onclick: () => startEditing(item) }, 'Edit'));
}

// Shows the file link field for images and audio, or the JSON field for templates.
function updateContentFields() {
  // The chosen type and its rule from the config.
  const type = contentForm.elements.type.value;
  const rule = settings.content.types[type];
  // Images and audio need a file link; templates need JSON settings.
  document.getElementById('content-url-label').hidden = !rule.needsFile;
  document.getElementById('content-data-label').hidden = rule.needsFile;
  // A hint about what is allowed.
  document.getElementById('content-hint').textContent = rule.needsFile
    ? `Allowed file types: ${rule.extensions.join(', ')}. Use a path on this site (e.g. /media/file.${rule.extensions[0]}) or an https:// link.`
    : 'Write the activity settings as JSON. The Learning Activities module decides which settings a template needs.';
}

// Fills the form with an item so it can be changed.
function startEditing(item) {
  // Remember which item is being edited.
  editingId = item.id;
  // The form's fields.
  const f = contentForm.elements;
  // Fill each field with the item's current value.
  f.title.value = item.title;
  f.type.value = item.type;
  f.category.value = item.category;
  f.description.value = item.description;
  f.url.value = item.url || '';
  // Template settings are shown as neatly spaced JSON.
  f.data.value = item.data ? JSON.stringify(item.data, null, 2) : '';
  // The type cannot be changed after the item is made.
  f.type.disabled = true;
  // Change the heading and button text to "edit" wording.
  document.getElementById('content-form-title').textContent = `Edit "${item.title}"`;
  document.getElementById('content-submit').textContent = 'Save changes';
  // Show the Cancel button.
  document.getElementById('content-cancel').hidden = false;
  // Show the right fields for the type.
  updateContentFields();
  // Clear any old message and move to the form.
  contentMessage.textContent = '';
  contentForm.scrollIntoView({ behavior: 'smooth' });
  f.title.focus();
}

// Puts the form back to "add new content".
function stopEditing() {
  // No item is being edited.
  editingId = null;
  // Empty the form.
  contentForm.reset();
  // The type can be chosen again.
  contentForm.elements.type.disabled = false;
  // Put the heading and button text back.
  document.getElementById('content-form-title').textContent = 'Add content';
  document.getElementById('content-submit').textContent = 'Add content';
  // Hide the Cancel button.
  document.getElementById('content-cancel').hidden = true;
  // Show the right fields for the type.
  updateContentFields();
}

// The content form and the filters above the content table.
function setupContent() {
  // The type and category dropdowns, built from the config.
  replace(document.getElementById('content-type'), select(Object.keys(settings.content.types), 'image', { name: 'type' }));
  replace(document.getElementById('content-category'), select(settings.content.categories, settings.content.categories[0], { name: 'category' }));
  // Show the right fields whenever the type changes, and once now.
  contentForm.elements.type.addEventListener('change', updateContentFields);
  updateContentFields();
  // The Cancel button leaves editing.
  document.getElementById('content-cancel').addEventListener('click', stopEditing);
  // When the form is sent...
  contentForm.addEventListener('submit', (event) => {
    // ...stop the browser reloading the page...
    event.preventDefault();
    // ...and save, showing the result.
    withFeedback(contentMessage, async () => {
      // The form's fields.
      const f = contentForm.elements;
      // The type's rule from the config (images/audio need a file, templates need JSON).
      const rule = settings.content.types[f.type.value];
      // The fields every type has.
      const body = { title: f.title.value, category: f.category.value, description: f.description.value };
      // Images and audio: send the file link.
      if (rule.needsFile) body.url = f.url.value.trim();
      // Templates: turn the JSON text into data, with a clear message if it is not valid JSON.
      else {
        // Try to read the JSON.
        try { body.data = JSON.parse(f.data.value); } catch { throw new Error('Template settings must be valid JSON.'); }
      }
      // Editing: send the changes to the item.
      if (editingId) await api('PUT', `/content/${editingId}`, body);
      // Adding: send the new item, including its type.
      else await api('POST', '/content', { ...body, type: f.type.value });
      // Back to an empty "add" form.
      stopEditing();
      // Reload the table.
      await loadContent();
    }, editingId ? 'Changes saved.' : 'Content added as a draft. Publish it when it is ready.');
  });

  // The filters: type, category and status, each with "All" first.
  const filterValues = {
    type: Object.keys(settings.content.types),
    category: settings.content.categories,
    status: Object.keys(settings.content.statusChanges),
  };
  // Make one dropdown per filter.
  const filterLabels = Object.entries(filterValues).map(([key, values]) => {
    // "All" plus one option per value.
    const dropdown = el('select', {}, el('option', { value: '' }, 'All'), values.map((v) => el('option', { value: v }, label(v))));
    // Remember it, so loadContent can read it.
    contentFilters[key] = dropdown;
    // Reload the table when it changes.
    dropdown.addEventListener('change', () => loadContent().catch((e) => showMessage(libraryMessage, e.message, 'error')));
    // The dropdown with its label.
    return el('label', {}, label(key), dropdown);
  });
  // Put the filters on the page.
  replace(document.getElementById('content-filters'), filterLabels);
}

// ---------- Start ----------

// Sets up the page when it opens.
async function init() {
  // Try to load everything.
  try {
    // Show who is logged in and the Log out button; stop if this page is not for their role.
    const user = await setupAccount({ slot: document.getElementById('account'), greeting: document.getElementById('greeting'), allowedRoles: ['admin'] });
    // Not logged in, or the wrong role: account.js has already dealt with it.
    if (!user) return;
    // Load the settings first, because the forms are built from them.
    settings = await api('GET', '/settings');
    // Load the students (for child accounts).
    students = await api('GET', '/students');
    // Set up the account form, the content form and the student form.
    setupAddUser();
    setupContent();
    setupStudents();
    // Close the password box when Cancel is clicked.
    document.getElementById('password-cancel').addEventListener('click', () => document.getElementById('password-dialog').close());
    // Set up the side menu: each section updates the title, and the student list reloads when opened.
    show = setupNavigation((name) => {
      // Show the section's name in the top bar.
      document.getElementById('page-title').textContent = VIEW_TITLES[name];
      // The student list always shows the latest students and child logins.
      if (name === 'students') loadStudents().catch((e) => showMessage(document.getElementById('students-message'), e.message, 'error'));
    });
    // Load both tables.
    await Promise.all([loadUsers(), loadContent()]);
    // Start on the accounts section.
    show('users');
  } catch (error) {
    // Something failed (e.g. the server is not running): explain on the page.
    showMessage(usersMessage, `Could not load the admin page: ${error.message}`, 'error');
  }
}

// Start the page.
init();
