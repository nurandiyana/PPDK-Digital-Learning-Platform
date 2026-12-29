// Sync queue: results always go to the device first, then to the server when possible.
import { put, getAll } from './localStore.js';

// Save a finished activity round (the full result from the activity page). Its clientResultId was
// created on the device, so sending it again never makes a duplicate on the server.
export async function addResult(result) {
  const record = { ...result, id: result.clientResultId, synced: false };
  await put('results', record);
  return record;
}

export async function getPending() {
  const all = await getAll('results');
  return all.filter((r) => !r.synced && !r.rejected);
}

export async function markSynced(ids) {
  const all = await getAll('results');
  for (const r of all) {
    if (ids.includes(r.id)) await put('results', { ...r, synced: true });
  }
}

// Records the server refused as invalid: kept on the device as evidence, but not sent again.
export async function markRejected(ids) {
  const all = await getAll('results');
  for (const r of all) {
    if (ids.includes(r.id)) await put('results', { ...r, rejected: true });
  }
}