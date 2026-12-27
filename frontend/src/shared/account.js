// The logged-in account on the staff pages (Teacher Dashboard and Admin Interface):
// shows who is logged in, the greeting, and an account menu with "My profile" and Log out.
// It uses Member 1's login (/api/auth/me and /api/auth/logout) through apiClient only,
// so both pages get the same behaviour from one file.

// The one place that talks to the server (it adds the login token for us).
import { api } from '../services/apiClient.js';
// The shared helpers for building page elements safely (text only, never HTML).
import { el, replace, label, avatarElement } from './ui.js';
// The "My profile" pop-up box.
import { openProfile } from './profile.js';

// Where the login page is (the same address Member 1's apiClient code uses).
const LOGIN_PAGE = '/src/interfaces/login/';
// Each role's own page, so a user on the wrong page can be sent to the right one.
const ROLE_HOME = {
  teacher: { href: '/src/interfaces/teacher/', name: 'Teacher Dashboard' }, // teachers
  admin: { href: '/src/interfaces/admin/', name: 'Admin Interface' },       // admins
  child: { href: '/src/interfaces/child/', name: 'Child Interface' },       // children
};

// The switch that removes the account menu's page-wide listeners (set each time the menu is drawn).
let menuListeners;

// Picks "Good morning", "Good afternoon" or "Good evening" from the time on this computer.
export function greetingFor(date = new Date()) {
  // The hour, 0-23.
  const hour = date.getHours();
  // Before 12 noon.
  if (hour < 12) return 'Good morning';
  // Before 7 pm.
  if (hour < 19) return 'Good afternoon';
  // Later than that.
  return 'Good evening';
}

// Logs out: the server forgets the token, the browser forgets it too, then go to the login page.
export async function logOut() {
  // Tell the server (if it fails, e.g. the token already expired, log out anyway).
  await api('POST', '/auth/logout', {}).catch(() => {});
  // Forget the saved token.
  localStorage.removeItem('ppdk_token');
  // Go to the login page.
  location.assign(LOGIN_PAGE);
}

// Makes the account button (avatar, name and role) and the menu it opens.
// The menu opens and closes with a click, and also closes with Escape or a click elsewhere.
// onProfile = what to do when "My profile" is chosen.
function accountMenu(user, avatarSettings, onProfile) {
  // The menu under the button (hidden until the button is clicked).
  const menu = el('div', { class: 'account-menu', id: 'account-menu', hidden: true },
    // Who is logged in, repeated with the username, so it is clear which account this is.
    el('p', { class: 'account-menu-who' }, el('strong', {}, user.name), el('small', {}, `@${user.username} · ${label(user.role)}`)),
    // Open "My profile" (and close the menu).
    el('button', { type: 'button', class: 'menu-item', onclick: () => { setOpen(false); onProfile(); } }, 'My profile'),
    // The Log out button.
    el('button', { type: 'button', class: 'secondary', onclick: logOut }, 'Log out'));
  // The button in the top bar: avatar, name and role, plus a small arrow.
  const button = el('button', { type: 'button', class: 'account-button', 'aria-expanded': 'false', 'aria-controls': 'account-menu', 'aria-label': `Account menu for ${user.name}` },
    // The round avatar with the user's picture or first letter.
    avatarElement(user, avatarSettings),
    // The name, with the role under it.
    el('span', { class: 'who' }, el('strong', {}, user.name), el('small', {}, label(user.role))),
    // The small arrow that shows there is a menu (decoration only).
    el('span', { class: 'caret', 'aria-hidden': 'true' }, '▾'));
  // Opens or closes the menu (open = true or false).
  function setOpen(open) {
    // Show or hide the menu.
    menu.hidden = !open;
    // Tell screen readers whether the menu is open.
    button.setAttribute('aria-expanded', String(open));
  }
  // Clicking the button opens the menu, or closes it if it is already open.
  button.addEventListener('click', () => setOpen(menu.hidden));
  // The button and its menu, kept together so the menu can sit just under the button.
  const wrapper = el('div', { class: 'account-wrap' }, button, menu);
  // Remove the page-wide listeners of the previous menu (the menu is redrawn after a profile change).
  menuListeners?.abort();
  // A new switch that can remove this menu's page-wide listeners later.
  menuListeners = new AbortController();
  // A click anywhere outside the account area closes the menu.
  document.addEventListener('click', (event) => { if (!wrapper.contains(event.target)) setOpen(false); }, { signal: menuListeners.signal });
  // The Escape key closes the menu and puts the keyboard back on the button.
  document.addEventListener('keydown', (event) => { if (event.key === 'Escape' && !menu.hidden) { setOpen(false); button.focus(); } }, { signal: menuListeners.signal });
  // Give back the finished account area.
  return wrapper;
}

// Sets up the account area for a page and gives back the logged-in user, or null if the
// page is not for this user's role (a friendly notice is shown instead of the page).
// slot = where the account button goes; greeting = the hero heading;
// allowedRoles = the roles this page is for, e.g. ['teacher', 'admin'].
export async function setupAccount({ slot, greeting, allowedRoles }) {
  // Not logged in at all: go straight to the login page (no request needed).
  if (!localStorage.getItem('ppdk_token')) { location.assign(LOGIN_PAGE); return null; }
  // Ask the server who is logged in (apiClient sends us to the login page if the token is bad).
  const user = await api('GET', '/auth/me');
  // This page is not for the user's role: show the notice and stop.
  if (!allowedRoles.includes(user.role)) return wrongPage(user, slot, greeting, allowedRoles);
  // The avatar pictures and colours (from the config, via the settings route).
  const avatarSettings = (await api('GET', '/settings')).users.avatar;
  // Draws the account button and greeting for the current user details.
  const draw = (current) => {
    // Put the account button and its menu in the top bar.
    replace(slot, accountMenu(current, avatarSettings, () => openProfile(current, avatarSettings, draw)));
    // Greet the user by name in the hero, e.g. "Good evening, Cikgu Siti!".
    greeting.textContent = `${greetingFor()}, ${current.name}!`;
  };
  // Draw it now (and again whenever "My profile" saves a new name or avatar).
  draw(user);
  // This page is for the user's role: carry on.
  return user;
}

// Shows a friendly notice when the page is not for the user's role, with a way out.
// Always gives back null, so the page knows not to load its data.
function wrongPage(user, slot, greeting, allowedRoles) {
  // Just the name and Log out in the top bar (no avatar settings: staff settings are not for this role).
  replace(slot, el('button', { type: 'button', class: 'account-button', onclick: logOut }, `Log out (${user.name})`));
  // Greet the user by name.
  greeting.textContent = `${greetingFor()}, ${user.name}!`;
  // Hide this page's navigation, because its sections cannot be used.
  document.querySelectorAll('.topbar nav, .sidebar nav').forEach((nav) => { nav.hidden = true; });
  // The user's own page.
  const home = ROLE_HOME[user.role];
  // Replace the page content with a friendly notice and a link to the right page.
  replace(document.querySelector('main'),
    el('div', { class: 'card notice' },
      // What happened.
      el('h2', {}, 'This page is not for your account'),
      // Why.
      el('p', {}, `You are logged in as ${label(user.role)}. This page is for ${allowedRoles.map(label).join(' and ')} accounts.`),
      // Where to go instead, plus a way to switch account.
      el('div', { class: 'actions' },
        home ? el('a', { class: 'button', href: home.href }, `Go to the ${home.name}`) : null,
        el('button', { type: 'button', class: 'secondary', onclick: logOut }, 'Log in as someone else'))));
  // Tell the page not to load its data.
  return null;
}
