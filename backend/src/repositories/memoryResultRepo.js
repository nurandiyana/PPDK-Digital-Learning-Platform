// In-memory store for activity results, used until the team chooses a database.
// Shared by the modules that write results (Learning Activity - Member 3, Sync - Member 5)
// and the modules that read them (Progress and Reports - Member 4).
// exists/save match the repo the Sync router already expects; list/listByStudent are for reading.
// Result = { id, studentId, activityId, correct, attempts, points, timestamp }

// Creates a new result store, optionally filled with some starting results.
function createMemoryResultRepo(initialResults = []) {
  // A Map keeps each result under its id, so checking for an id is fast.
  const store = new Map(initialResults.map((r) => [r.id, r]));
  // Return the four functions the rest of the code is allowed to use.
  return {
    // true if a result with this id is already saved (Sync uses it to avoid duplicates).
    exists: (id) => store.has(id),
    // Adds a new result or replaces one with the same id, then gives it back.
    save: (result) => { store.set(result.id, result); return result; },
    // Gives back every result as a list (used for class reports).
    list: () => Array.from(store.values()),
    // Gives back only the results of one student (used for progress and student reports).
    listByStudent: (studentId) => Array.from(store.values()).filter((r) => r.studentId === studentId),
  };
}

// Make the function available to other files.
module.exports = { createMemoryResultRepo };
