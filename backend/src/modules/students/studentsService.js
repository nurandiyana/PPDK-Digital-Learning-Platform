// Business rules for managing students and their sensory settings.
// No Express and no database code here: the service only talks to the repository it is given,
// so it can be tested on its own and reused if the routes or the database change.
const crypto = require('node:crypto');
const defaultConfig = require('../../config/dashboardConfig');

// Every function returns { ok: true, data } or { ok: false, status, error }.
const ok = (data) => ({ ok: true, data });
const fail = (status, error) => ({ ok: false, status, error });

function defaultSensory(config = defaultConfig) {
  const result = {};
  for (const [key, rule] of Object.entries(config.sensorySettings)) result[key] = rule.default;
  return result;
}

// Checks a (partial) set of sensory changes against the rules in the config.
// Returns a list of error messages; an empty list means the changes are valid.
function validateSensory(changes, config = defaultConfig) {
  if (!changes || typeof changes !== 'object' || Array.isArray(changes)) return ['sensory settings must be an object'];
  const errors = [];
  for (const [key, value] of Object.entries(changes)) {
    const rule = config.sensorySettings[key];
    if (!rule) { errors.push(`unknown sensory setting: ${key}`); continue; }
    if (rule.type === 'boolean' && typeof value !== 'boolean') errors.push(`${key} must be true or false`);
    if (rule.type === 'number' && (typeof value !== 'number' || value < rule.min || value > rule.max)) {
      errors.push(`${key} must be a number from ${rule.min} to ${rule.max}`);
    }
    if (rule.type === 'choice' && !rule.options.includes(value)) errors.push(`${key} must be one of: ${rule.options.join(', ')}`);
  }
  return errors;
}

// Checks the student fields a teacher can enter. `partial` allows updates with only some fields.
function validateStudent(input, config = defaultConfig, partial = false) {
  if (!input || typeof input !== 'object') return ['student details must be an object'];
  const errors = [];
  const { nameMaxLength, classGroupMaxLength } = config.student;
  if (!partial || input.name !== undefined) {
    if (typeof input.name !== 'string' || input.name.trim().length === 0 || input.name.length > nameMaxLength) {
      errors.push(`name is required (at most ${nameMaxLength} characters)`);
    }
  }
  if (input.classGroup !== undefined && (typeof input.classGroup !== 'string' || input.classGroup.length > classGroupMaxLength)) {
    errors.push(`classGroup must be text (at most ${classGroupMaxLength} characters)`);
  }
  return errors;
}

// repo = { list(), get(id), save(student) }
function createStudentsService(repo, config = defaultConfig) {
  return {
    listStudents() {
      return ok(repo.list());
    },

    getStudent(id) {
      const student = repo.get(id);
      return student ? ok(student) : fail(404, 'student not found');
    },

    addStudent(input) {
      const errors = validateStudent(input, config);
      if (errors.length) return fail(400, errors.join('; '));
      const student = {
        id: crypto.randomUUID(),
        name: input.name.trim(),
        classGroup: input.classGroup || '',
        sensory: defaultSensory(config),
        createdAt: Date.now(),
      };
      return ok(repo.save(student));
    },

    updateStudent(id, input) {
      const student = repo.get(id);
      if (!student) return fail(404, 'student not found');
      const errors = validateStudent(input, config, true);
      if (errors.length) return fail(400, errors.join('; '));
      const updated = { ...student };
      if (input.name !== undefined) updated.name = input.name.trim();
      if (input.classGroup !== undefined) updated.classGroup = input.classGroup;
      return ok(repo.save(updated));
    },

    getSensory(id) {
      const student = repo.get(id);
      return student ? ok(student.sensory) : fail(404, 'student not found');
    },

    updateSensory(id, changes) {
      const student = repo.get(id);
      if (!student) return fail(404, 'student not found');
      const errors = validateSensory(changes, config);
      if (errors.length) return fail(400, errors.join('; '));
      const updated = { ...student, sensory: { ...student.sensory, ...changes } };
      return ok(repo.save(updated).sensory);
    },
  };
}

module.exports = { createStudentsService, validateSensory, validateStudent, defaultSensory };