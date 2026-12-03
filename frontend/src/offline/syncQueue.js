// Sync queue: results always go to the device first, then to the server when possible.
import { put, getAll } from './localStore.js';

// Save a finished activity result. The id is created on the device so a retry never makes a duplicate.
export async function addResult({ studentId, activityId, correct, attempts, points }) {
  const result = {
    id: crypto.randomUUID(),
    studentId, activityId, correct, attempts, points,
    timestamp: Date.now(),
    synced: false,
  };
  await put('results', result);
  return result;
}

export async function getPending() {
  const all = await getAll('results');
  return all.filter((r) => !r.synced);
}

export async function markSynced(ids) {
  const all = await getAll('results');
  for (const r of all) {
    if (ids.includes(r.id)) await put('results', { ...r, synced: true });
  }
}