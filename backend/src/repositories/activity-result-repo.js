'use strict';
// Simple in-memory repo so the module works before the database is chosen.
// Any repo with the same three methods can replace it.
class InMemoryResultRepo {
  constructor() { this.results = []; }
  async saveResult(result) { this.results.push(result); return result; }
  async findByClientId(clientResultId) { return this.results.find((r) => r.clientResultId === clientResultId) || null; }
  async listByStudent(studentId) { return this.results.filter((r) => r.studentId === studentId); }
}
module.exports = { InMemoryResultRepo };
