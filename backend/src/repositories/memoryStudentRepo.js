// In-memory student repository, used until the team chooses a database.
// Any real database repository only needs the same three functions: list, get, save.

function createMemoryStudentRepo(initialStudents = []) {
  const store = new Map(initialStudents.map((s) => [s.id, s]));
  return {
    list: () => Array.from(store.values()),
    get: (id) => store.get(id) || null,
    save: (student) => { store.set(student.id, student); return student; },
  };
}

module.exports = { createMemoryStudentRepo };