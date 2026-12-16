// Sync Manager (client side): sends results saved on the device to the server when we are online.
import { getPending, markSynced } from './syncQueue.js';
import { isOnline, onStatusChange } from './network.js';

let syncing = false; // prevents two syncs running at the same time
const doneListeners = new Set();

// Let other parts of the app (e.g. the child screen) know when a sync finished.
export function onSyncDone(fn) {
  doneListeners.add(fn);
  return () => doneListeners.delete(fn);
}

// Try to send everything that is waiting. Safe to call at any time.
export async function syncNow() {
  if (syncing || !isOnline()) return null;
  syncing = true;
  try {
    const pending = await getPending();
    if (pending.length === 0) return { accepted: [], rejected: [] };

    const response = await fetch('/api/sync', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        // The login token saved by Member 1's login page (absent when not logged in).
        ...(localStorage.getItem('ppdk_token') ? { Authorization: `Bearer ${localStorage.getItem('ppdk_token')}` } : {}),
      },
      body: JSON.stringify({ results: pending }),
    });
    if (!response.ok) return null; // server problem: keep everything, try again later

    const data = await response.json();
    await markSynced(data.accepted);
    if (data.rejected.length) console.warn('Server rejected invalid results:', data.rejected);
    doneListeners.forEach((fn) => fn(data));
    return data;
  } catch {
    return null; // network failed: results stay in the queue, nothing is lost
  } finally {
    syncing = false;
  }
}

// Call once when the app starts: sync when the connection returns, and retry every 30 seconds.
export function startAutoSync() {
  onStatusChange((online) => { if (online) syncNow(); });
  setInterval(syncNow, 30000);
  syncNow();
}