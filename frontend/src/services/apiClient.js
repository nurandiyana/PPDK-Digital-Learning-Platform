// The one place where the pages talk to the server (the "apiClient" in the Assignment 1 design).
// Every request goes through api(), so changing session handling or server address only needs
// a change in this file.

// The start of every API address on the server.
const API_BASE = '/api';

// Sends a request to the server and gives back the reply.
// method = 'GET', 'POST' or 'PUT'; path = e.g. '/students'; body = data to send (optional).
// Throws an Error with the server's message if the request failed, so pages can show it.
export async function login(username, password) {
  return api('POST', '/auth/login', { username, password });
}

export async function logout() {
  await api('POST', '/auth/logout');
}

export async function api(method, path, body) {
  // Send the request.
  const res = await fetch(API_BASE + path, {
    method,                                                                // which kind of request
    credentials: 'same-origin',                                            // send the HttpOnly login cookie
    headers: body === undefined ? {} : { 'Content-Type': 'application/json' }, // say we are sending JSON
    body: body === undefined ? undefined : JSON.stringify(body),          // the data as JSON text
  });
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
export function apiUrl(path, params = {}) {
  // e.g. "/api/reports?format=csv".
  return API_BASE + path + queryString(params);
}
