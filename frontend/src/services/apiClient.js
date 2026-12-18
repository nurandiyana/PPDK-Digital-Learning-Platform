// The one place where the pages talk to the server (the "apiClient" in the Assignment 1 design).
// Every request goes through api(), so the login token (Member 1) is added in this one
// place. The login page saves its token under 'ppdk_token' in localStorage.

// The start of every API address on the server.
const API_BASE = '/api';

// Sends a request to the server and gives back the reply.
// method = 'GET', 'POST' or 'PUT'; path = e.g. '/students'; body = data to send (optional).
// Throws an Error with the server's message if the request failed, so pages can show it.
export async function api(method, path, body) {
  // Headers: JSON when there is a body, plus the login token when logged in.
  const headers = body === undefined ? {} : { 'Content-Type': 'application/json' };
  const token = localStorage.getItem('ppdk_token');
  if (token) headers.Authorization = `Bearer ${token}`;
  // Send the request.
  const res = await fetch(API_BASE + path, {
    method,                                                                // which kind of request
    headers,
    body: body === undefined ? undefined : JSON.stringify(body),          // the data as JSON text
  });
  // Not logged in (or the token expired): forget the token and go to the login page.
  if (res.status === 401 && !location.pathname.endsWith('/login/')) {
    localStorage.removeItem('ppdk_token');
    location.assign('/src/interfaces/login/');
    throw new Error('please log in first');
  }
  // Is the reply JSON? (The server answers with JSON, but be careful anyway.)
  const isJson = (res.headers.get('content-type') || '').includes('application/json');
  // Read the reply as JSON or as plain text.
  const data = isJson ? await res.json() : await res.text();
  // A failed request: throw the server's error message (or a general one).
  if (!res.ok) throw new Error((isJson && data.error) || `Request failed (${res.status})`);
  // Give back the reply.
  return data;
}

// Builds the "?key=value&..." part of an address, skipping empty values ("" if nothing is left).
export function queryString(params = {}) {
  // URLSearchParams builds "a=1&b=2" and escapes special characters safely.
  const query = new URLSearchParams();
  // Add each value that is not empty.
  for (const [key, value] of Object.entries(params)) if (value !== undefined && value !== null && value !== '') query.set(key, value);
  // Turn it into text.
  const text = query.toString();
  // Add the "?" only if there is something to send.
  return text ? `?${text}` : '';
}

// Builds a full API address for links the browser opens directly, such as the CSV download.
// The token rides along as ?token= because a plain link cannot send an Authorization header.
// shortcut: a token in a URL can appear in browser history/logs; upgrade by downloading
// the CSV through api() instead if the team needs that level of protection.
export function apiUrl(path, params = {}) {
  // e.g. "/api/reports?format=csv&token=...".
  const token = localStorage.getItem('ppdk_token');
  return API_BASE + path + queryString(token ? { ...params, token } : params);
}
