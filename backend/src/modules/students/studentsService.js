// Business rules for managing students, their assigned activities and difficulty level,
// and their sensory settings.
// No Express and no database code here: the service only talks to the repository it is given,
// so it can be tested on its own and reused if the routes or the database change.

// Node's built-in crypto library, used to make unique ids.
const crypto = require('node:crypto');
// The dashboard settings (difficulty levels, sensory settings, limits...).
const defaultConfig = require('../../config/dashboardConfig');

// Every service function returns { ok: true, data } when it worked...
const ok = (data) => ({ ok: true, data });
// ...or { ok: false, status, error } when it did not (status is the HTTP status code to send).
const fail = (status, error) => ({ ok: false, status, error });

// Builds the sensory settings for a new student from the defaults in the config.
function defaultSensory(config = defaultConfig) {
  // Start with an empty object.
  const result = {};
  // For each setting in the config, copy its default value (e.g. soundOn: true).
  for (const [key, rule] of Object.entries(config.sensorySettings)) result[key] = rule.default;
  // Give back the full set of defaults.
  return result;
}

// Checks a (partial) set of sensory changes against the rules in the config.
// Returns a list of error messages; an empty list means the changes are valid.
function validateSensory(changes, config = defaultConfig) {
  // The changes must be a plain object such as { soundOn: false }.
  if (!changes || typeof changes !== 'object' || Array.isArray(changes)) return ['sensory settings must be an object'];
  // Collect every problem, so the teacher sees them all at once.
  const errors = [];
  // Check each setting that was sent.
  for (const [key, value] of Object.entries(changes)) {
    // Find the rule for this setting in the config.
    const rule = config.sensorySettings[key];
    // No rule means the setting does not exist: report it and move on to the next one.
    if (!rule) { errors.push(`unknown sensory setting: ${key}`); continue; }
    // On/off settings must be true or false.
    if (rule.type === 'boolean' && typeof value !== 'boolean') errors.push(`${key} must be true or false`);
    // Number settings must be a number inside the allowed range.
    if (rule.type === 'number' && (typeof value !== 'number' || value < rule.min || value > rule.max)) {
      // Explain the allowed range in the error.
      errors.push(`${key} must be a number from ${rule.min} to ${rule.max}`);
    }
    // Choice settings must be one of the listed options.
    if (rule.type === 'choice' && !rule.options.includes(value)) errors.push(`${key} must be one of: ${rule.options.join(', ')}`);
  }
  // Give back the list of problems (empty if none).
  return errors;
}

// Checks the student fields a teacher can enter. `partial` = true is for updates, where fields can be left out.
// Returns a list of error messages; an empty list means everything is valid.
function validateStudent(input, config = defaultConfig, partial = false) {
  // The details must be a plain object such as { name: 'Aina' }.
  if (!input || typeof input !== 'object' || Array.isArray(input)) return ['student details must be an object'];
  // Collect every problem, so the teacher sees them all at once.
  const errors = [];
  // Read the limits from the config, so changing a limit only needs a change there.
  const { nameMaxLength, classGroupMaxLength, maxAssignedActivities, activityIdMaxLength } = config.student;
  // Name: required when adding, optional when updating.
  if (!partial || input.name !== undefined) {
    // It must be text, not empty, and not too long.
    if (typeof input.name !== 'string' || input.name.trim().length === 0 || input.name.length > nameMaxLength) {
      // Explain the rule in the error.
      errors.push(`name is required (at most ${nameMaxLength} characters)`);
    }
  }
  // Class group: optional, but if given it must be text and not too long.
  if (input.classGroup !== undefined && (typeof input.classGroup !== 'string' || input.classGroup.length > classGroupMaxLength)) {
    // Explain the rule in the error.
    errors.push(`classGroup must be text (at most ${classGroupMaxLength} characters)`);
  }
  // Difficulty: optional, but must be one of the levels in the config, so adding a level needs no change here.
  if (input.difficultyLevel !== undefined && !config.difficultyLevels.includes(input.difficultyLevel)) {
    // List the allowed levels in the error.
    errors.push(`difficultyLevel must be one of: ${config.difficultyLevels.join(', ')}`);
  }
  // Assigned activities: optional, but if given must be a list of activity ids.
  if (input.assignedActivities !== undefined) {
    // A shorter name for the list.
    const list = input.assignedActivities;
    // An id is valid if it is non-empty text and not too long.
    const validId = (id) => typeof id === 'string' && id.trim().length > 0 && id.length <= activityIdMaxLength;
    // It must be a list, not too long, and every id in it must be valid.
    if (!Array.isArray(list) || list.length > maxAssignedActivities || !list.every(validId)) {
      // Explain the rule in the error.
      errors.push(`assignedActivities must be a list of at most ${maxAssignedActivities} activity ids`);
    }
  }
  // Give back the list of problems (empty if none).
  return errors;
}

// Removes repeated activity ids (e.g. a teacher assigning the same activity twice), keeping the order.
// A Set keeps only one copy of each value; spaces at the ends of each id are removed first.
const uniqueIds = (ids) => [...new Set(ids.map((id) => id.trim()))];

// Creates the students service.
// repo = { list(), get(id), save(student) }
// activities (optional) = { exists(id) } from the Learning Activity module (Member 3).
// When given, assigning an activity id that does not exist is rejected; until then any id is accepted.
function createStudentsService(repo, config = defaultConfig, { activities } = {}) {
  // Returns an error message for unknown activity ids, or null if all are known (or no catalogue is plugged in).
  function unknownActivities(ids) {
    // No catalogue plugged in yet (or no ids): nothing to check.
    if (!activities || !ids) return null;
    // Keep the ids the catalogue does not know.
    const unknown = ids.filter((id) => !activities.exists(id));
    // If any are unknown, name them in the error; otherwise null means "all fine".
    return unknown.length ? `unknown activity: ${unknown.join(', ')}` : null;
  }

  // The functions the routes can call.
  return {
    // Lists every student.
    listStudents() {
      // Ask the store for all students.
      return ok(repo.list());
    },

    // Gets one student by id.
    getStudent(id) {
      // Look the student up in the store.
      const student = repo.get(id);
      // Send the student, or "not found".
      return student ? ok(student) : fail(404, 'student not found');
    },

    // Adds a new student.
    addStudent(input) {
      // Check every field first.
      const errors = validateStudent(input, config);
      // Any problem: reject with all the messages joined together.
      if (errors.length) return fail(400, errors.join('; '));
      // Remove repeated activity ids, or start with an empty list if none were sent.
      const assigned = input.assignedActivities ? uniqueIds(input.assignedActivities) : [];
      // Check that the activities exist (only once Member 3's catalogue is plugged in).
      const unknown = unknownActivities(assigned);
      // Any unknown activity: reject.
      if (unknown) return fail(400, unknown);
      // Build the new student.
      const student = {
        id: crypto.randomUUID(),                                                          // a unique id
        name: input.name.trim(),                                                          // the name without spaces at the ends
        classGroup: input.classGroup || '',                                               // the class group, or empty
        difficultyLevel: input.difficultyLevel || config.student.defaultDifficultyLevel,  // chosen level, or the default
        assignedActivities: assigned,                                                     // the assigned activity ids
        sensory: defaultSensory(config),                                                  // default sensory settings
        createdAt: Date.now(),                                                            // when the student was added
      };
      // Save it and send it back.
      return ok(repo.save(student));
    },

    // Changes an existing student. Only the fields that were sent are changed.
    updateStudent(id, input) {
      // Find the student first.
      const student = repo.get(id);
      // No such student: "not found".
      if (!student) return fail(404, 'student not found');
      // Check the fields that were sent.
      const errors = validateStudent(input, config, true);
      // Any problem: reject with all the messages.
      if (errors.length) return fail(400, errors.join('; '));
      // Copy the student so the stored one is only replaced when saving.
      const updated = { ...student };
      // Change the name if a new one was sent.
      if (input.name !== undefined) updated.name = input.name.trim();
      // Change the class group if a new one was sent.
      if (input.classGroup !== undefined) updated.classGroup = input.classGroup;
      // Change the difficulty level if a new one was sent.
      if (input.difficultyLevel !== undefined) updated.difficultyLevel = input.difficultyLevel;
      // Replace the assigned activities if a new list was sent.
      if (input.assignedActivities !== undefined) {
        // Remove repeated ids.
        const assigned = uniqueIds(input.assignedActivities);
        // Check that the activities exist (once the catalogue is plugged in).
        const unknown = unknownActivities(assigned);
        // Any unknown activity: reject.
        if (unknown) return fail(400, unknown);
        // Use the new list.
        updated.assignedActivities = assigned;
      }
      // Save it and send it back.
      return ok(repo.save(updated));
    },

    // Gets the sensory settings of one student (used by the child interface).
    getSensory(id) {
      // Look the student up.
      const student = repo.get(id);
      // Send only the sensory settings, or "not found".
      return student ? ok(student.sensory) : fail(404, 'student not found');
    },

    // Changes some or all of a student's sensory settings.
    updateSensory(id, changes) {
      // Find the student first.
      const student = repo.get(id);
      // No such student: "not found".
      if (!student) return fail(404, 'student not found');
      // Check the changes against the rules in the config.
      const errors = validateSensory(changes, config);
      // Any problem: reject with all the messages.
      if (errors.length) return fail(400, errors.join('; '));
      // Keep the old settings and overwrite only the ones that were sent.
      const updated = { ...student, sensory: { ...student.sensory, ...changes } };
      // Save it and send back just the sensory settings.
      return ok(repo.save(updated).sensory);
    },

    // What the logged-in child's own pages need from the teacher's choices, already in the
    // formats the child interface (Member 2) and the activities (Member 3) use.
    getChildView(studentId) {
      // Find the child's student profile.
      const student = studentId ? repo.get(studentId) : null;
      // No profile linked to this account: "not found".
      if (!student) return fail(404, 'student not found');
      // Send the child's own details only.
      return ok({
        studentId: student.id,                                            // used as &student= for saved results
        name: student.name,                                               // the child's name
        difficultyLevel: student.difficultyLevel,                         // e.g. 'medium'
        level: activityLevel(student.difficultyLevel, config),            // e.g. 2, for the activities' &level=
        assignedActivities: student.assignedActivities || [],             // the activities the teacher chose
        sensory: toChildSensory(student.sensory || defaultSensory(config), config), // the child interface's format
      });
    },
  };
}

// The level number the activities (Member 3) use for a difficulty level: its place in the
// config's list (easy = 1, medium = 2, hard = 3), and never above the activities' highest level.
function activityLevel(difficultyLevel, config = defaultConfig) {
  // Where the level is in the list (0 for the first one, -1 if unknown).
  const index = config.difficultyLevels.indexOf(difficultyLevel);
  // Unknown level: start at level 1; otherwise count from 1, up to the highest allowed.
  return index < 0 ? 1 : Math.min(index + 1, config.childInterface.maxActivityLevel);
}

// Turns the teacher's sensory settings into the child interface's own settings format
// (Member 2 keeps them on the device as "ppdk_sensory": sound, volume, textSize, contrast, calm).
function toChildSensory(sensory, config = defaultConfig) {
  // The conversion rules from the config.
  const rules = config.childInterface;
  // The child interface's settings.
  return {
    sound: sensory.soundOn !== false,                                          // sound on or off
    volume: String(sensory.volume ?? 1),                                       // 0 to 1, as the child's slider stores it
    textSize: rules.textSize[sensory.fontSize] || rules.textSize.normal,       // e.g. '24px'
    contrast: rules.contrastThemes.includes(sensory.colourTheme),              // high-contrast colours
    calm: rules.calmThemes.includes(sensory.colourTheme) || rules.calmAnimations.includes(sensory.animations), // calm mode
  };
}

// Make the service and the helpers available to other files and tests.
module.exports = { createStudentsService, validateSensory, validateStudent, defaultSensory, activityLevel, toChildSensory };
