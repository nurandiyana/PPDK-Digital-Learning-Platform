// Business rules for managing students, their assigned activities and difficulty level,
// and their sensory settings.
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
  if (!input || typeof input !== 'object' || Array.isArray(input)) return ['student details must be an object'];
  const errors = [];
  const { nameMaxLength, classGroupMaxLength, maxAssignedActivities, activityIdMaxLength } = config.student;
  if (!partial || input.name !== undefined) {
    if (typeof input.name !== 'string' || input.name.trim().length === 0 || input.name.length > nameMaxLength) {
      errors.push(`name is required (at most ${nameMaxLength} characters)`);
    }
  }
  if (input.classGroup !== undefined && (typeof input.classGroup !== 'string' || input.classGroup.length > classGroupMaxLength)) {
    errors.push(`classGroup must be text (at most ${classGroupMaxLength} characters)`);
  }
  // Difficulty levels come from the config, so adding a level needs no change here.
  if (input.difficultyLevel !== undefined && !config.difficultyLevels.includes(input.difficultyLevel)) {
    errors.push(`difficultyLevel must be one of: ${config.difficultyLevels.join(', ')}`);
  }
  if (input.assignedActivities !== undefined) {
    const list = input.assignedActivities;
    const validId = (id) => typeof id === 'string' && id.trim().length > 0 && id.length <= activityIdMaxLength;
    if (!Array.isArray(list) || list.length > maxAssignedActivities || !list.every(validId)) {
      errors.push(`assignedActivities must be a list of at most ${maxAssignedActivities} activity ids`);
    }
  }
  return errors;
}

// Removes repeated activity ids (e.g. a teacher assigning the same activity twice), keeping the order.
const uniqueIds = (ids) => [...new Set(ids.map((id) => id.trim()))];

// repo = { list(), get(id), save(student) }
// activities (optional) = { exists(id) } from the Learning Activity module (Member 3).
// When given, assigning an activity id that does not exist is rejected; until then any id is accepted.
function createStudentsService(repo, config = defaultConfig, { activities } = {}) {
  // Returns an error message for unknown activity ids, or null if all are known (or no catalogue is plugged in).
  function unknownActivities(ids) {
    if (!activities || !ids) return null;
    const unknown = ids.filter((id) => !activities.exists(id));
    return unknown.length ? `unknown activity: ${unknown.join(', ')}` : null;
  }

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
      const assigned = input.assignedActivities ? uniqueIds(input.assignedActivities) : [];
      const unknown = unknownActivities(assigned);
      if (unknown) return fail(400, unknown);
      const student = {
        id: crypto.randomUUID(),
        name: input.name.trim(),
        classGroup: input.classGroup || '',
        difficultyLevel: input.difficultyLevel || config.student.defaultDifficultyLevel,
        assignedActivities: assigned,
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
      if (input.difficultyLevel !== undefined) updated.difficultyLevel = input.difficultyLevel;
      if (input.assignedActivities !== undefined) {
        const assigned = uniqueIds(input.assignedActivities);
        const unknown = unknownActivities(assigned);
        if (unknown) return fail(400, unknown);
        updated.assignedActivities = assigned;
      }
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