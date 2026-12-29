// Sync Manager (client side): sends results saved on the device to the server when we are online.
import { getPending, markSynced, markRejected } from './syncQueue.js';
import { isOnline, onStatusChange } from './network.js';

let queue = Promise.resolve(); // syncs run one after another, never two at the same time
const doneListeners = new Set();

// Let other parts of the app (e.g. the child screen) know when a sync finished.
export function onSyncDone(fn) {
  doneListeners.add(fn);
  return () => doneListeners.delete(fn);
}

// Try to send everything that is waiting. Safe to call at any time.
export function syncNow() {
  queue = queue.then(sendPending).catch(() => null); // any failure: results stay saved on the device
  return queue;
}

async function sendPending() {
  if (!isOnline()) return null;
  const pending = await getPending();
  const accepted = [];
  const rejected = [];
  // The login token saved by Member 1's login page.
  const token = localStorage.getItem('ppdk_token');
  for (const record of pending) {
    const response = await fetch('/api/learning/results', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}) },
      body: JSON.stringify(record),
    });
    if (response.ok) accepted.push(record.id);
    else if (response.status === 400) rejected.push(record.id); // invalid: sending it again cannot help
    // 401/403 (logged out, or another child's result on a shared tablet) and server errors:
    // keep it and try again later.
  }
  await markSynced(accepted);
  await markRejected(rejected);
  if (rejected.length) console.warn('Server rejected invalid results:', rejected);
  const data = { accepted, rejected };
  if (pending.length) doneListeners.forEach((fn) => fn(data));
  return data;
}

// Call once when the app starts: sync when the connection returns, and retry every 30 seconds.
export function startAutoSync() {
  onStatusChange((online) => { if (online) syncNow(); });
  setInterval(syncNow, 30000);
  syncNow();
}