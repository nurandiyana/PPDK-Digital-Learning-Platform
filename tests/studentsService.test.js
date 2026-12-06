// Evidence for Maintainability: student rules are driven by one config file and the service
// is tested without Express or a database (runs with plain `node --test`, nothing to install).
const test = require('node:test');
const assert = require('node:assert/strict');
const { createStudentsService, validateSensory, defaultSensory } = require('../backend/src/modules/students/studentsService');
const { createMemoryStudentRepo } = require('../backend/src/repositories/memoryStudentRepo');
const dashboardConfig = require('../backend/src/config/dashboardConfig');

test('a new student gets the default sensory settings from the config', () => {
  const service = createStudentsService(createMemoryStudentRepo());
  const res = service.addStudent({ name: 'Aina', classGroup: 'Morning' });
  assert.equal(res.ok, true);
  assert.equal(typeof res.data.id, 'string');
  assert.deepEqual(res.data.sensory, defaultSensory());
});

test('a student without a name is rejected', () => {
  const service = createStudentsService(createMemoryStudentRepo());
  const res = service.addStudent({ name: '   ' });
  assert.equal(res.ok, false);
  assert.equal(res.status, 400);
});

test('sensory values outside the config rules are rejected', () => {
  assert.deepEqual(validateSensory({ volume: 0.3, fontSize: 'large' }), []);
  assert.equal(validateSensory({ volume: 5 }).length, 1);
  assert.equal(validateSensory({ fontSize: 'tiny' }).length, 1);
  assert.equal(validateSensory({ unknownSetting: true }).length, 1);
});

test('a new student starts at the default difficulty with no assigned activities', () => {
  const service = createStudentsService(createMemoryStudentRepo());
  const res = service.addStudent({ name: 'Aina' });
  assert.equal(res.data.difficultyLevel, dashboardConfig.student.defaultDifficultyLevel);
  assert.deepEqual(res.data.assignedActivities, []);
});

test('teacher can set difficulty and assign activities; repeated ids are kept once', () => {
  const service = createStudentsService(createMemoryStudentRepo());
  const { data: student } = service.addStudent({ name: 'Aina' });
  const res = service.updateStudent(student.id, {
    difficultyLevel: 'medium',
    assignedActivities: ['numeracy-counting', 'literacy-letters', 'numeracy-counting'],
  });
  assert.equal(res.ok, true);
  assert.equal(res.data.difficultyLevel, 'medium');
  assert.deepEqual(res.data.assignedActivities, ['numeracy-counting', 'literacy-letters']);
  assert.equal(res.data.name, 'Aina'); // fields not sent are unchanged
});

test('invalid difficulty or activity list is rejected', () => {
  const service = createStudentsService(createMemoryStudentRepo());
  const { data: student } = service.addStudent({ name: 'Aina' });
  assert.equal(service.updateStudent(student.id, { difficultyLevel: 'expert' }).status, 400);
  assert.equal(service.updateStudent(student.id, { assignedActivities: 'numeracy-counting' }).status, 400);
  assert.equal(service.updateStudent(student.id, { assignedActivities: [''] }).status, 400);
  assert.equal(service.addStudent([]).status, 400);
});

test('when an activity catalogue is plugged in, unknown activities are rejected', () => {
  // Stand-in for Member 3's activity registry: the service only needs exists(id).
  const activities = { exists: (id) => ['numeracy-counting', 'literacy-letters'].includes(id) };
  const service = createStudentsService(createMemoryStudentRepo(), dashboardConfig, { activities });
  const { data: student } = service.addStudent({ name: 'Aina', assignedActivities: ['literacy-letters'] });
  assert.deepEqual(student.assignedActivities, ['literacy-letters']);
  const res = service.updateStudent(student.id, { assignedActivities: ['literacy-letters', 'made-up'] });
  assert.equal(res.status, 400);
  assert.match(res.error, /made-up/);
});

test('adding a difficulty level only needs a change in the config', () => {
  const extended = JSON.parse(JSON.stringify(dashboardConfig));
  extended.difficultyLevels.push('challenge');
  const service = createStudentsService(createMemoryStudentRepo(), extended);
  const { data: student } = service.addStudent({ name: 'Aina' });
  assert.equal(service.updateStudent(student.id, { difficultyLevel: 'challenge' }).ok, true);
});

test('adding a sensory option only needs a change in the config', () => {
  // Same service code, new config with one extra choice: the new value is accepted.
  const extended = JSON.parse(JSON.stringify(dashboardConfig));
  extended.sensorySettings.colourTheme.options.push('dark');
  assert.equal(validateSensory({ colourTheme: 'dark' }).length, 1);
  assert.deepEqual(validateSensory({ colourTheme: 'dark' }, extended), []);
});