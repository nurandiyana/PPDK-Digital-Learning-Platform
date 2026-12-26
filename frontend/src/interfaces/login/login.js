// Login page (Member 1, Security): asks the server to check username + password,
// saves the token it returns, and sends each role to its own interface.
const form = document.getElementById('login-form');
const loginButton = document.getElementById('login-button');
const loginLabel = loginButton.querySelector('.primary-label');

// Honour the child's saved sensory settings on this device (text size + high contrast),
// so a shared tablet does not jump sizes between login and the child screen.
try {
  const saved = JSON.parse(localStorage.getItem('ppdk_sensory'));
  if (saved) {
    if (/^\d+px$/.test(saved.textSize || '')) document.documentElement.style.fontSize = saved.textSize;
    document.body.classList.toggle('contrast', !!saved.contrast);
  }
} catch { /* storage unavailable: use defaults */ }
const message = document.getElementById('login-message');
const whoMessage = document.getElementById('who-message');
const logoutButton = document.getElementById('logout-button');
const showPasswordButton = document.getElementById('show-password');

// The banner owl reacts like the child page's owl: cheer (hop) on tap/success, oops (tilt) on error.
// Pure decoration: every message still comes through the text above, and CSS turns all
// of this off under reduced-motion/high-contrast, so class changes alone are harmless.
const owl = document.querySelector('#login-owl .owl');
function owlReact(state) {
  if (!owl) return;
  owl.classList.remove('cheer', 'oops');
  void owl.getBoundingClientRect(); // restart the animation
  if (state) owl.classList.add(state);
}
document.getElementById('login-owl')?.addEventListener('click', () => owlReact('cheer'));

// Each role lands on its own page after logging in.
const ROLE_HOME = {
  child: '/src/interfaces/child/',
  teacher: '/src/interfaces/teacher/',
  admin: '/src/interfaces/admin/',
};

// Sends a request to /api/auth. Throws an Error with the server's message on failure.
async function authApi(path, body) {
  const token = localStorage.getItem('ppdk_token');
  const res = await fetch(`/api/auth${path}`, {
    // Identity answers must never come from a cache: always ask the server who this token is.
    cache: 'no-store',
    method: body === undefined ? 'GET' : 'POST',
    headers: {
      ...(body === undefined ? {} : { 'Content-Type': 'application/json' }),
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || `Request failed (${res.status})`);
  return data;
}

// Who is logged in right now? Checked on load AND every time this page is shown again
// (browser Back/Forward can restore a frozen copy of this page from an earlier account's
// visit without re-running this script, and another tab may have switched the account).
// The stale name/state is cleared synchronously first, then the current token is
// revalidated with the server; a reply is applied only if the token it checked is
// still the saved one, so a slow earlier reply can never overwrite a newer login.
let loginInFlight = false;
function refreshWho() {
  if (loginInFlight) return; // a login attempt is running: do not reset its button/label
  whoMessage.textContent = '';
  logoutButton.hidden = true;
  form.hidden = false;
  form.elements.password.value = '';
  form.elements.password.removeAttribute('aria-invalid');
  form.elements.password.type = 'password';
  showPasswordButton.setAttribute('aria-pressed', 'false');
  showPasswordButton.textContent = 'Show';
  message.textContent = '';
  loginButton.disabled = false;
  loginLabel.textContent = 'Log in';
  const token = localStorage.getItem('ppdk_token');
  if (!token) { form.elements.username.focus(); return; }
  authApi('/me').then((user) => {
    if (localStorage.getItem('ppdk_token') !== token) return; // account switched meanwhile: stale reply
    whoMessage.textContent = `Already logged in as ${user.name} (${user.role}).`;
    logoutButton.hidden = false;
    form.hidden = true;
  }).catch(() => {
    if (localStorage.getItem('ppdk_token') !== token) return;
    localStorage.removeItem('ppdk_token');
    form.elements.username.focus();
  });
}
refreshWho();
addEventListener('pageshow', refreshWho);
document.addEventListener('visibilitychange', () => { if (!document.hidden) refreshWho(); });

logoutButton.addEventListener('click', async () => {
  await authApi('/logout').catch(() => {});
  localStorage.removeItem('ppdk_token');
  sessionStorage.removeItem('childName');
  location.reload();
});

// Show/hide the password so a mistyped character can be spotted before submitting.
showPasswordButton.addEventListener('click', () => {
  const showing = form.elements.password.type === 'text';
  form.elements.password.type = showing ? 'password' : 'text';
  showPasswordButton.setAttribute('aria-pressed', String(!showing));
  showPasswordButton.textContent = showing ? 'Show' : 'Hide';
});

form.addEventListener('submit', async (event) => {
  event.preventDefault();
  form.elements.password.removeAttribute('aria-invalid');
  message.textContent = '';
  const data = new FormData(form);
  loginInFlight = true;
  loginButton.disabled = true;
  loginLabel.textContent = 'Logging in…';
  let redirected = false;
  try {
    const { token, user } = await authApi('/login', {
      username: data.get('username'),
      password: data.get('password'),
    });
    // Save the token for api()/sync requests, and the child's name for the child page greeting.
    localStorage.setItem('ppdk_token', token);
    sessionStorage.setItem('childName', user.name);
    // Let the owl's cheer hop play first, unless motion is turned off for this user.
    const still = matchMedia('(prefers-reduced-motion: reduce)').matches || document.body.classList.contains('contrast');
    owlReact('cheer');
    redirected = true;
    setTimeout(() => location.assign(ROLE_HOME[user.role] || '/'), still ? 0 : 650);
  } catch (error) {
    // Mark the password field (not colour alone) and announce the message via role=status.
    form.elements.password.setAttribute('aria-invalid', 'true');
    message.textContent = error.message === 'Failed to fetch' ? 'Cannot reach the server. Is it running?' : error.message;
    owlReact('oops');
  } finally {
    loginInFlight = false;
    // On success the button stays disabled (label keeps pulsing) until the page changes.
    if (!redirected) {
      loginButton.disabled = false;
      loginLabel.textContent = 'Log in';
    }
  }
});
