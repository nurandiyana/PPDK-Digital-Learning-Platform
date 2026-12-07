import { login } from '../../services/apiClient.js';

const form = document.getElementById('login-form');
const message = document.getElementById('login-message');

function destination(role) {
  if (role === 'admin') return '/src/interfaces/admin/';
  if (role === 'teacher') return '/src/interfaces/teacher/';
  return '/';
}

form.addEventListener('submit', async (event) => {
  event.preventDefault();
  message.textContent = '';
  const data = new FormData(form);
  try {
    const result = await login(data.get('username'), data.get('password'));
    location.href = destination(result.role);
  } catch (error) {
    message.textContent = error.message;
  }
});
