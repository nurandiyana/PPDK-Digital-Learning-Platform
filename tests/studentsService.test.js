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

test('adding a sensory option only needs a change in the config', () => {
  // Same service code, new config with one extra choice: the new value is accepted.
  const extended = JSON.parse(JSON.stringify(dashboardConfig));
  extended.sensorySettings.colourTheme.options.push('dark');
  assert.equal(validateSensory({ colourTheme: 'dark' }).length, 1);
  assert.deepEqual(validateSensory({ colourTheme: 'dark' }, extended), []);
});