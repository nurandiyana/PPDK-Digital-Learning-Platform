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

// If a token is already saved, say who is logged in and offer logout. The form is
// hidden in that state, so the login form and the logged-in chip never show together.
const savedToken = localStorage.getItem('ppdk_token');
if (savedToken) {
  authApi('/me').then((user) => {
    whoMessage.textContent = `Already logged in as ${user.name} (${user.role}).`;
    logoutButton.hidden = false;
    form.hidden = true;
  }).catch(() => { localStorage.removeItem('ppdk_token'); form.elements.username.focus(); });
} else {
  form.elements.username.focus();
}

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
  loginButton.disabled = true;
  loginLabel.textContent = 'Logging in…';
  try {
    const { token, user } = await authApi('/login', {
      username: data.get('username'),
      password: data.get('password'),
    });
    // Save the token for api()/sync requests, and the child's name for the child page greeting.
    localStorage.setItem('ppdk_token', token);
    sessionStorage.setItem('childName', user.name);
    location.assign(ROLE_HOME[user.role] || '/');
  } catch (error) {
    // Mark the password field (not colour alone) and announce the message via role=status.
    form.elements.password.setAttribute('aria-invalid', 'true');
    message.textContent = error.message === 'Failed to fetch' ? 'Cannot reach the server. Is it running?' : error.message;
  } finally {
    loginButton.disabled = false;
    loginLabel.textContent = 'Log in';
  }
});
