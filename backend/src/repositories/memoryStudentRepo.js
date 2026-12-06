// In-memory student repository, used until the team chooses a database.
// Any real database repository only needs the same three functions: list, get, save.

// Creates a new student store, optionally filled with some starting students.
function createMemoryStudentRepo(initialStudents = []) {
  // A Map keeps each student under its id, so finding a student by id is fast.
  const store = new Map(initialStudents.map((s) => [s.id, s]));
  // Return the three functions the rest of the code is allowed to use.
  return {
    // Gives back every student as a list.
    list: () => Array.from(store.values()),
    // Gives back one student by id, or null if there is no such student.
    get: (id) => store.get(id) || null,
    // Adds a new student or replaces an existing one with the same id, then gives it back.
    save: (student) => { store.set(student.id, student); return student; },
  };
}

// Make the function available to other files.
module.exports = { createMemoryStudentRepo };
