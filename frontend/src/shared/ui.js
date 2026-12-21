// Small helpers shared by the Teacher Dashboard and the Admin Interface.
// Text from the server is always put on the page with textContent (never innerHTML), so a name
// such as "<script>..." is shown as text and cannot run as code.

// Creates a page element, e.g. el('button', { class: 'primary', onclick: save }, 'Save').
// attrs: attributes and event handlers (names starting with "on"); children: text or other elements.
export function el(tag, attrs = {}, ...children) {
  // Make the element.
  const node = document.createElement(tag);
  // Go through each attribute.
  for (const [key, value] of Object.entries(attrs)) {
    // Skip empty values and false (e.g. checked: false means "not checked").
    if (value === undefined || value === null || value === false) continue;
    // Names starting with "on" are events, e.g. onclick -> "click".
    if (key.startsWith('on')) node.addEventListener(key.slice(2), value);
    // "class" sets the CSS class.
    else if (key === 'class') node.className = value;
    // true means an attribute with no value, e.g. required, checked, selected.
    else if (value === true) node.setAttribute(key, '');
    // Anything else is a normal attribute such as id, type or value.
    else node.setAttribute(key, value);
  }
  // Add the children (lists inside lists are flattened).
  for (const child of children.flat()) {
    // Skip empty children, so "condition && el(...)" can be used.
    if (child === undefined || child === null || child === false) continue;
    // Elements are added as they are; anything else is added as plain text.
    node.append(child instanceof Node ? child : String(child));
  }
  // Give back the finished element.
  return node;
}

// Removes everything inside an element and puts the new children in.
export function replace(parent, ...children) {
  // Clear it and add the new content in one step.
  parent.replaceChildren(...children.flat().filter((c) => c !== undefined && c !== null && c !== false));
}

// Shows a short message, e.g. "Saved" or an error. kind = 'ok' or 'error'.
export function showMessage(target, text, kind = 'ok') {
  // The message text.
  target.textContent = text;
  // Green for ok, red for errors (see dashboard.css).
  target.className = `message ${kind}`;
  // Screen readers read errors straight away, and other messages politely.
  target.setAttribute('role', kind === 'error' ? 'alert' : 'status');
}

// Runs an action and shows "Saved"-style feedback, or the error if it failed.
// Used by every Save/Add button so all buttons behave the same way.
export async function withFeedback(target, action, successText) {
  // Try the action.
  try {
    // Wait for it to finish.
    await action();
    // Show the success text if there is one.
    if (successText) showMessage(target, successText, 'ok');
  } catch (error) {
    // Show what went wrong (the server's message).
    showMessage(target, error.message, 'error');
  }
}

// Turns date text from the server into a readable Malaysian date and time, or "-" if empty.
export function formatDate(iso) {
  // No date: show a dash.
  if (!iso) return '-';
  // e.g. "06/12/2026, 9:00:00 am".
  return new Date(iso).toLocaleString('en-MY', { dateStyle: 'medium', timeStyle: 'short' });
}

// Turns accuracy (0-1) into a percentage such as "67%", or "-" if nothing was played.
export function percent(accuracy) {
  // null means nothing was played yet.
  return accuracy === null || accuracy === undefined ? '-' : `${Math.round(accuracy * 100)}%`;
}

// Turns a value such as "daily-living" into a label such as "Daily living".
export function label(value) {
  // Replace hyphens with spaces and make the first letter a capital.
  const text = String(value).replace(/-/g, ' ');
  // Give back the label.
  return text.charAt(0).toUpperCase() + text.slice(1);
}

// Makes a <select> dropdown from a list of values, with `selected` chosen.
// extra = more attributes such as { id: 'role', required: true }.
export function select(values, selected, extra = {}) {
  // One <option> per value, showing the readable label.
  return el('select', extra, values.map((v) => el('option', { value: v, selected: v === selected }, label(v))));
}

// Makes a table. columns = [{ header, cell: (row) => text or element }], rows = the data.
export function table(columns, rows, emptyText = 'Nothing to show yet.') {
  // No rows: show a friendly message instead of an empty table.
  if (rows.length === 0) return el('p', { class: 'empty' }, emptyText);
  // Build the table.
  return el('table', {},
    // The header row.
    el('thead', {}, el('tr', {}, columns.map((c) => el('th', { scope: 'col' }, c.header)))),
    // One row per item, with one cell per column.
    el('tbody', {}, rows.map((row) => el('tr', {}, columns.map((c) => el('td', {}, c.cell(row)))))));
}

// Makes a small stat card, e.g. "Points: 45".
export function stat(title, value) {
  // A box with a big value and a small title under it.
  return el('div', { class: 'stat' }, el('strong', {}, value), el('span', {}, title));
}

// Connects the top navigation buttons to the page sections.
// Each button has data-view="name" and each section has id="view-name".
export function setupNavigation(onShow) {
  // All the navigation buttons.
  const buttons = document.querySelectorAll('[data-view]');
  // Shows one section and hides the others.
  const show = (name) => {
    // Mark the chosen button as current (for screen readers and styling).
    buttons.forEach((b) => b.setAttribute('aria-current', b.dataset.view === name ? 'page' : 'false'));
    // Show the chosen section and hide the others.
    document.querySelectorAll('[id^="view-"]').forEach((s) => { s.hidden = s.id !== `view-${name}`; });
    // Let the page load data for the section if it needs to.
    if (onShow) onShow(name);
  };
  // Clicking a button shows its section.
  buttons.forEach((b) => b.addEventListener('click', () => show(b.dataset.view)));
  // Give back the function so the page can choose the first section.
  return show;
}

// Makes a round avatar for a user: their chosen picture (or first letter) on their chosen colour.
// avatarSettings = the avatar pictures and colours from the config (via /api/settings).
// The picture and colour come from the config only, never from text a user typed.
export function avatarElement(user, avatarSettings, extraClass = '') {
  // The user's choice, or the default until they pick one.
  const choice = user.avatar || avatarSettings.default;
  // The picture for that choice ('' means "use the first letter").
  const picture = avatarSettings.icons[choice.icon] || '';
  // The colour for that choice (the default colour if it is unknown).
  const colour = avatarSettings.colours[choice.colour] || avatarSettings.colours[avatarSettings.default.colour];
  // The first letter of the name.
  const initial = (user.name || '?').trim().charAt(0).toUpperCase();
  // The round avatar (decoration only: the name is always shown next to it).
  return el('span', { class: `avatar ${extraClass}`.trim(), style: `background: ${colour}`, 'aria-hidden': 'true' }, picture || initial);
}
