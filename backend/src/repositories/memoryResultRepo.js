// In-memory store for activity results, used until the team chooses a database.
// Shared by the modules that write results (Learning Activity - Member 3, Sync - Member 5)
// and the modules that read them (Progress and Reports - Member 4).
// exists/save match the repo the Sync router already expects; list/listByStudent are for reading.
// Result = { id, studentId, activityId, correct, attempts, points, timestamp }

function createMemoryResultRepo(initialResults = []) {
  const store = new Map(initialResults.map((r) => [r.id, r]));
  return {
    exists: (id) => store.has(id),
    save: (result) => { store.set(result.id, result); return result; },
    list: () => Array.from(store.values()),
    listByStudent: (studentId) => Array.from(store.values()).filter((r) => r.studentId === studentId),
  };
}

module.exports = { createMemoryResultRepo };
