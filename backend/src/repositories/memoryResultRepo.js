// In-memory store for activity results, used until the team chooses a database.
// ONE store shared by every module that writes or reads results:
//   - Learning Activity (Member 3) writes finished rounds: saveResult / findByClientId / listByStudent
//     Result = { clientResultId, studentId, activityId, category, level, totalQuestions, solved,
//                firstTryCorrect, attempts, completed, points, badges, finishedAt, receivedAt }
//   - Sync (Member 5) writes results saved offline: exists / save
//     Result = { id, studentId, activityId, correct, attempts, points, timestamp, synced, receivedAt }
//   - Progress, Reports and the admin Overview (Member 4) read: list / listByStudent
// Member 3's module "awaits" these functions; they answer straight away, which works the same.

// The key of a result: Member 5's results have an "id", Member 3's have a "clientResultId".
const keyOf = (result) => result.id ?? result.clientResultId;

// Creates a new result store, optionally filled with some starting results.
function createMemoryResultRepo(initialResults = []) {
  // A Map keeps each result under its key, so checking for a key is fast.
  const store = new Map(initialResults.map((r) => [keyOf(r), r]));
  // Adds a new result or replaces one with the same key, then gives it back.
  const save = (result) => { store.set(keyOf(result), result); return result; };
  // Return the functions the rest of the code is allowed to use.
  return {
    // true if a result with this id is already saved (Sync uses it to avoid duplicates).
    exists: (id) => store.has(id),
    // Saves a result (Sync's name for it).
    save,
    // Saves a result (Learning Activity's name for it).
    saveResult: save,
    // Finds a result by the id the device gave it, or null (Learning Activity uses it to avoid duplicates).
    findByClientId: (clientResultId) => store.get(clientResultId) ?? null,
    // Gives back every result as a list (used for class reports).
    list: () => Array.from(store.values()),
    // Gives back only the results of one student (used for progress and student reports).
    listByStudent: (studentId) => Array.from(store.values()).filter((r) => r.studentId === studentId),
  };
}

// Make the function available to other files.
module.exports = { createMemoryResultRepo };
